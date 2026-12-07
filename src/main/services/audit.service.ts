import { AuditSeverity, Prisma, PrismaClient } from '@prisma/client';
import { getPrisma } from '../db/prisma';

export interface AuditEntryInput {
  userId?: string | null;
  username?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  details?: Record<string, unknown>;
  severity?: AuditSeverity;
}

export async function logAudit(
  entry: AuditEntryInput,
  client?: PrismaClient | Prisma.TransactionClient,
): Promise<void> {
  const db = client ?? getPrisma();
  await db.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      username: entry.username ?? null,
      action: entry.action,
      entity: entry.entity ?? null,
      entityId: entry.entityId ?? null,
      details: entry.details ? JSON.stringify(entry.details) : null,
      severity: entry.severity ?? AuditSeverity.INFO,
    },
  });
}

export async function listAuditLogs(limit = 100) {
  const db = getPrisma();
  return db.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      user: {
        select: { id: true, username: true, fullName: true, role: true },
      },
    },
  });
}
