import { AuditSeverity, PaymentMethod, SaleStatus } from '@prisma/client';
import Decimal from 'decimal.js';
import { getPrisma } from '../db/prisma';
import { logAudit } from './audit.service';
import { getOrCreateAppConfig } from './config.service';
import { toExact2 } from './finance.service';
import type { OpenCashClosingSummaryDTO, SessionUser } from '../../shared/types';

const ALL_METHODS: PaymentMethod[] = [
  'EFECTIVO',
  'BINANCE',
  'PAGO_MOVIL',
  'PUNTO_DE_VENTA',
  'CREDITO',
  'BIOPAGO',
];

export async function getOpenCashClosingSummary(): Promise<OpenCashClosingSummaryDTO> {
  const db = getPrisma();
  const openSales = await db.sale.findMany({
    where: {
      status: SaleStatus.COMPLETED,
      cashClosingId: null,
    },
    include: { payments: true },
  });

  let totalSalesUsd = new Decimal(0);
  let totalSalesBs = new Decimal(0);

  const buckets = new Map<
    PaymentMethod,
    { txCount: number; amountUsd: Decimal; amountBs: Decimal }
  >();
  for (const m of ALL_METHODS) {
    buckets.set(m, { txCount: 0, amountUsd: new Decimal(0), amountBs: new Decimal(0) });
  }

  for (const sale of openSales) {
    totalSalesUsd = totalSalesUsd.plus(sale.totalUsd.toString());
    totalSalesBs = totalSalesBs.plus(sale.totalBs.toString());

    const seenInSale = new Set<PaymentMethod>();
    for (const p of sale.payments) {
      const b = buckets.get(p.method)!;
      if (!seenInSale.has(p.method)) {
        b.txCount += 1;
        seenInSale.add(p.method);
      }
      b.amountUsd = b.amountUsd.plus(p.amountUsd.toString());
      b.amountBs = b.amountBs.plus(p.amountBs.toString());
    }
  }

  return {
    salesCount: openSales.length,
    totalSalesUsd: toExact2(totalSalesUsd),
    totalSalesBs: toExact2(totalSalesBs),
    byMethod: ALL_METHODS.map((method) => {
      const b = buckets.get(method)!;
      return {
        method,
        txCount: b.txCount,
        amountUsd: toExact2(b.amountUsd),
        amountBs: toExact2(b.amountBs),
      };
    }),
  };
}

export async function createCashClosing(
  input: {
    declaredCashUsd: number;
    declaredCashBs: number;
    notes?: string;
  },
  actor: SessionUser,
) {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  return db.$transaction(async (tx) => {
    const openSales = await tx.sale.findMany({
      where: {
        status: SaleStatus.COMPLETED,
        cashClosingId: null,
      },
      include: { payments: true },
      orderBy: { createdAt: 'asc' },
    });

    const openedAt = openSales.length > 0 ? openSales[0].createdAt : new Date();

    let totalSalesUsd = new Decimal(0);
    let totalSalesBs = new Decimal(0);

    let totalEfectivoUsd = new Decimal(0);
    let totalEfectivoBs = new Decimal(0);
    let totalBinanceUsd = new Decimal(0);
    let totalPagoMovilBs = new Decimal(0);
    let totalPuntoVentaBs = new Decimal(0);
    let totalCreditoUsd = new Decimal(0);
    let totalBiopagoBs = new Decimal(0);

    for (const sale of openSales) {
      totalSalesUsd = totalSalesUsd.plus(sale.totalUsd.toString());
      totalSalesBs = totalSalesBs.plus(sale.totalBs.toString());

      for (const payment of sale.payments) {
        switch (payment.method) {
          case 'EFECTIVO':
            if (payment.currency === 'USD') {
              totalEfectivoUsd = totalEfectivoUsd.plus(payment.amountOriginal.toString());
            } else {
              totalEfectivoBs = totalEfectivoBs.plus(payment.amountOriginal.toString());
            }
            break;
          case 'BINANCE':
            totalBinanceUsd = totalBinanceUsd.plus(payment.amountUsd.toString());
            break;
          case 'PAGO_MOVIL':
            totalPagoMovilBs = totalPagoMovilBs.plus(payment.amountBs.toString());
            break;
          case 'PUNTO_DE_VENTA':
            totalPuntoVentaBs = totalPuntoVentaBs.plus(payment.amountBs.toString());
            break;
          case 'CREDITO':
            totalCreditoUsd = totalCreditoUsd.plus(payment.amountUsd.toString());
            break;
          case 'BIOPAGO':
            totalBiopagoBs = totalBiopagoBs.plus(payment.amountBs.toString());
            break;
        }
      }
    }

    const declaredCashUsd = toExact2(input.declaredCashUsd);
    const declaredCashBs = toExact2(input.declaredCashBs);

    const expectedCashUsd = toExact2(totalEfectivoUsd);
    const expectedCashBs = toExact2(totalEfectivoBs);

    const differenceUsd = toExact2(new Decimal(declaredCashUsd).sub(expectedCashUsd));
    const differenceBs = toExact2(new Decimal(declaredCashBs).sub(expectedCashBs));

    const closing = await tx.cashClosing.create({
      data: {
        userId: actor.id,
        openedAt,
        bcvRateAtClosing: config.bcvRate,
        parallelRateAtClosing: config.parallelRate,
        salesCount: openSales.length,
        totalSalesUsd: toExact2(totalSalesUsd),
        totalSalesBs: toExact2(totalSalesBs),
        totalEfectivoUsd: expectedCashUsd,
        totalEfectivoBs: expectedCashBs,
        totalBinanceUsd: toExact2(totalBinanceUsd),
        totalPagoMovilBs: toExact2(totalPagoMovilBs),
        totalPuntoVentaBs: toExact2(totalPuntoVentaBs),
        totalCreditoUsd: toExact2(totalCreditoUsd),
        totalBiopagoBs: toExact2(totalBiopagoBs),
        declaredCashUsd,
        declaredCashBs,
        differenceUsd,
        differenceBs,
        notes: input.notes ?? null,
      },
    });

    if (openSales.length > 0) {
      await tx.sale.updateMany({
        where: { id: { in: openSales.map((s) => s.id) } },
        data: { cashClosingId: closing.id },
      });
    }

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'CASH_CLOSING_CREATED',
        entity: 'CashClosing',
        entityId: closing.id,
        details: {
          salesCount: openSales.length,
          totalSalesUsd: toExact2(totalSalesUsd),
          differenceUsd,
          differenceBs,
        },
        severity:
          differenceUsd !== 0 || differenceBs !== 0
            ? AuditSeverity.WARNING
            : AuditSeverity.INFO,
      },
      tx,
    );

    return closing;
  });
}

export async function listCashClosings(limit = 30) {
  const db = getPrisma();
  return db.cashClosing.findMany({
    orderBy: { closedAt: 'desc' },
    take: limit,
    include: {
      user: { select: { id: true, username: true, fullName: true } },
    },
  });
}
