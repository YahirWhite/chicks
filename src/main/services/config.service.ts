import { AuditSeverity } from '@prisma/client';
import { z } from 'zod';
import { getPrisma } from '../db/prisma';
import { logAudit } from './audit.service';
import { toExact2 } from './finance.service';
import type { AppConfigDTO, SessionUser } from '../../shared/types';

const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
const BCV_FETCH_TIMEOUT_MS = 4000;

const dolarApiResponseSchema = z.object({
  promedio: z.number().finite().positive(),
  fechaActualizacion: z.string().optional(),
});

function mapConfigToDTO(config: {
  id: string;
  companyName: string;
  rif: string | null;
  address: string;
  phone: string;
  instagram: string | null;
  bcvRate: unknown;
  bcvRateUpdatedAt: Date | null;
  parallelRate: unknown;
  parallelRateUpdatedAt: Date | null;
  wholesaleEnabled: boolean;
  wholesaleMinUnits: number;
  wholesaleMinAmountUsd: unknown;
  wholesaleRequireBoth: boolean;
}): AppConfigDTO {
  return {
    id: config.id,
    companyName: config.companyName,
    rif: config.rif,
    address: config.address,
    phone: config.phone,
    instagram: config.instagram,
    bcvRate: toExact2(Number(config.bcvRate)),
    bcvRateUpdatedAt: config.bcvRateUpdatedAt ? config.bcvRateUpdatedAt.toISOString() : null,
    parallelRate: toExact2(Number(config.parallelRate)),
    parallelRateUpdatedAt: config.parallelRateUpdatedAt
      ? config.parallelRateUpdatedAt.toISOString()
      : null,
    wholesaleEnabled: config.wholesaleEnabled,
    wholesaleMinUnits: config.wholesaleMinUnits,
    wholesaleMinAmountUsd: toExact2(Number(config.wholesaleMinAmountUsd)),
    wholesaleRequireBoth: config.wholesaleRequireBoth,
  };
}

export async function getOrCreateAppConfig(): Promise<AppConfigDTO> {
  const db = getPrisma();
  const config = await db.appConfig.upsert({
    where: { key: 'DEFAULT' },
    update: {},
    create: {
      key: 'DEFAULT',
      companyName: 'Grupo Chiks 2026, C.A.',
      rif: null,
      address: 'Edificio Normand Piso 1 local 109',
      phone: '+58 4223334226',
      instagram: null,
      bcvRate: 0,
      parallelRate: 0,
      wholesaleEnabled: false,
      wholesaleMinUnits: 0,
      wholesaleMinAmountUsd: 0,
      wholesaleRequireBoth: false,
    },
  });
  return mapConfigToDTO(config);
}

export async function updateAppConfig(
  payload: Partial<{
    companyName: string;
    rif: string | null;
    address: string;
    phone: string;
    instagram: string | null;
    bcvRate: number;
    parallelRate: number;
    wholesaleEnabled: boolean;
    wholesaleMinUnits: number;
    wholesaleMinAmountUsd: number;
    wholesaleRequireBoth: boolean;
  }>,
  actor: SessionUser,
): Promise<AppConfigDTO> {
  const db = getPrisma();
  await getOrCreateAppConfig();

  const now = new Date();
  const updated = await db.appConfig.update({
    where: { key: 'DEFAULT' },
    data: {
      ...(payload.companyName !== undefined ? { companyName: payload.companyName } : {}),
      ...(payload.rif !== undefined ? { rif: payload.rif || null } : {}),
      ...(payload.address !== undefined ? { address: payload.address } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.instagram !== undefined ? { instagram: payload.instagram || null } : {}),
      ...(payload.bcvRate !== undefined
        ? { bcvRate: toExact2(payload.bcvRate), bcvRateUpdatedAt: now }
        : {}),
      ...(payload.parallelRate !== undefined
        ? { parallelRate: toExact2(payload.parallelRate), parallelRateUpdatedAt: now }
        : {}),
      ...(payload.wholesaleEnabled !== undefined
        ? { wholesaleEnabled: payload.wholesaleEnabled }
        : {}),
      ...(payload.wholesaleMinUnits !== undefined
        ? { wholesaleMinUnits: payload.wholesaleMinUnits }
        : {}),
      ...(payload.wholesaleMinAmountUsd !== undefined
        ? { wholesaleMinAmountUsd: toExact2(payload.wholesaleMinAmountUsd) }
        : {}),
      ...(payload.wholesaleRequireBoth !== undefined
        ? { wholesaleRequireBoth: payload.wholesaleRequireBoth }
        : {}),
    },
  });

  await logAudit({
    userId: actor.id,
    username: actor.username,
    action: 'CONFIG_UPDATED',
    entity: 'AppConfig',
    entityId: updated.id,
    details: payload as Record<string, unknown>,
    severity: AuditSeverity.INFO,
  });

  return mapConfigToDTO(updated);
}

export async function setParallelRate(
  parallelRate: number,
  actor: SessionUser,
): Promise<AppConfigDTO> {
  return updateAppConfig({ parallelRate }, actor);
}

/**
 * Obtiene la tasa BCV oficial desde ve.dolarapi.com con timeout estricto de 4 segundos.
 */
export async function syncOfficialBcvRate(
  actor?: SessionUser,
  fetchImpl: typeof fetch = fetch,
): Promise<{ bcvRate: number; updatedAt: string }> {
  const response = await fetchImpl(BCV_API_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(BCV_FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Error consultando API BCV (HTTP ${response.status}).`);
  }

  const rawJson: unknown = await response.json();
  const parsed = dolarApiResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error('Respuesta inválida de ve.dolarapi.com al consultar la tasa BCV.');
  }

  const bcvRate = toExact2(parsed.data.promedio);
  const now = new Date();
  const db = getPrisma();

  await getOrCreateAppConfig();
  const updated = await db.appConfig.update({
    where: { key: 'DEFAULT' },
    data: {
      bcvRate,
      bcvRateUpdatedAt: now,
    },
  });

  await logAudit({
    userId: actor?.id ?? null,
    username: actor?.username ?? 'SYSTEM',
    action: 'BCV_RATE_SYNCED',
    entity: 'AppConfig',
    entityId: updated.id,
    details: { bcvRate, source: BCV_API_URL },
    severity: AuditSeverity.INFO,
  });

  return { bcvRate, updatedAt: now.toISOString() };
}
