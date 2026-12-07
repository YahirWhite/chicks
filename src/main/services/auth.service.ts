import bcrypt from 'bcryptjs';
import { AuditSeverity, UserRole } from '@prisma/client';
import { getPrisma } from '../db/prisma';
import { logAudit } from './audit.service';
import type { SessionUser } from '../../shared/types';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutos exactos
const BCRYPT_ROUNDS = 12;

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

let currentSession: SessionUser | null = null;

export function getCurrentSession(): SessionUser | null {
  return currentSession;
}

export function clearCurrentSession(): void {
  currentSession = null;
}

export function requireAuth(allowedRoles?: UserRole[]): SessionUser {
  if (!currentSession) {
    throw new AuthError('Sesión no autenticada. Inicie sesión primero.', 'UNAUTHORIZED');
  }
  if (allowedRoles && !allowedRoles.includes(currentSession.role)) {
    throw new AuthError('No tiene permisos suficientes para esta operación.', 'FORBIDDEN');
  }
  return currentSession;
}

export async function login(username: string, password: string): Promise<SessionUser> {
  const db = getPrisma();
  const normalizedUsername = username.trim().toLowerCase();

  const user = await db.user.findUnique({
    where: { username: normalizedUsername },
  });

  if (!user) {
    await logAudit({
      username: normalizedUsername,
      action: 'LOGIN_FAILED',
      entity: 'User',
      details: { reason: 'USER_NOT_FOUND' },
      severity: AuditSeverity.WARNING,
    });
    throw new AuthError('Credenciales inválidas.', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    await logAudit({
      userId: user.id,
      username: user.username,
      action: 'LOGIN_FAILED',
      entity: 'User',
      entityId: user.id,
      details: { reason: 'USER_INACTIVE' },
      severity: AuditSeverity.WARNING,
    });
    throw new AuthError('La cuenta está desactivada. Contacte al administrador.', 'ACCOUNT_INACTIVE');
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const remainingSeconds = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000);
    await logAudit({
      userId: user.id,
      username: user.username,
      action: 'LOGIN_BLOCKED_LOCKED_ACCOUNT',
      entity: 'User',
      entityId: user.id,
      details: { remainingSeconds, lockedUntil: user.lockedUntil.toISOString() },
      severity: AuditSeverity.WARNING,
    });
    throw new AuthError(
      `Cuenta bloqueada temporalmente por intentos fallidos. Intente de nuevo en ${remainingSeconds} segundos.`,
      'ACCOUNT_LOCKED',
    );
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    const nextAttempts = user.failedLoginAttempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
    const lockedUntil = shouldLock ? new Date(now.getTime() + LOCKOUT_DURATION_MS) : null;

    await db.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil,
      },
    });

    await logAudit({
      userId: user.id,
      username: user.username,
      action: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      entity: 'User',
      entityId: user.id,
      details: {
        failedAttempts: nextAttempts,
        lockedUntil: lockedUntil?.toISOString() ?? null,
      },
      severity: shouldLock ? AuditSeverity.CRITICAL : AuditSeverity.WARNING,
    });

    if (shouldLock) {
      throw new AuthError(
        'Cuenta bloqueada por 5 minutos tras 5 intentos fallidos.',
        'ACCOUNT_LOCKED',
      );
    }

    throw new AuthError('Credenciales inválidas.', 'INVALID_CREDENTIALS');
  }

  // Login exitoso: reiniciar contador de intentos y limpiar bloqueo
  await db.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: now,
    },
  });

  const session: SessionUser = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
  };
  currentSession = session;

  await logAudit({
    userId: user.id,
    username: user.username,
    action: 'LOGIN_SUCCESS',
    entity: 'User',
    entityId: user.id,
    details: { role: user.role },
    severity: AuditSeverity.INFO,
  });

  return session;
}

export async function logout(): Promise<void> {
  if (currentSession) {
    const prev = currentSession;
    currentSession = null;
    await logAudit({
      userId: prev.id,
      username: prev.username,
      action: 'LOGOUT',
      entity: 'User',
      entityId: prev.id,
      severity: AuditSeverity.INFO,
    });
  }
}

export async function createUser(
  input: {
    username: string;
    fullName: string;
    password: string;
    role: UserRole;
  },
  actor: SessionUser,
): Promise<SessionUser> {
  const db = getPrisma();
  const normalizedUsername = input.username.trim().toLowerCase();

  const existing = await db.user.findUnique({ where: { username: normalizedUsername } });
  if (existing) {
    throw new AuthError('El nombre de usuario ya existe.', 'USERNAME_TAKEN');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const created = await db.user.create({
    data: {
      username: normalizedUsername,
      fullName: input.fullName.trim(),
      passwordHash,
      role: input.role,
    },
  });

  await logAudit({
    userId: actor.id,
    username: actor.username,
    action: 'USER_CREATED',
    entity: 'User',
    entityId: created.id,
    details: { createdUsername: created.username, role: created.role },
    severity: AuditSeverity.INFO,
  });

  return {
    id: created.id,
    username: created.username,
    fullName: created.fullName,
    role: created.role,
  };
}

export async function listUsers(): Promise<SessionUser[]> {
  const db = getPrisma();
  const users = await db.user.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      username: true,
      fullName: true,
      role: true,
    },
  });
  return users;
}
