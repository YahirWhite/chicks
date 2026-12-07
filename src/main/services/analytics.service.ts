import { SaleStatus } from '@prisma/client';
import Decimal from 'decimal.js';
import { getPrisma } from '../db/prisma';
import { toExact2 } from './finance.service';
import { getInventoryValuation } from './inventory.service';
import type { AnalyticsDashboardDTO } from '../../shared/types';

const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export async function getAnalyticsDashboard(): Promise<AnalyticsDashboardDTO> {
  const db = getPrisma();
  const valuation = await getInventoryValuation();

  const now = new Date();
  const startOfWindow = new Date(now);
  startOfWindow.setHours(0, 0, 0, 0);
  startOfWindow.setDate(startOfWindow.getDate() - 6);

  const recentSales = await db.sale.findMany({
    where: {
      status: SaleStatus.COMPLETED,
      createdAt: { gte: startOfWindow },
    },
    include: {
      items: {
        include: {
          product: {
            select: { brand: true, category: true, isCombo: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  // Evolución diaria últimos 7 días
  const dayBuckets: Array<{ key: string; label: string; usd: Decimal; profit: Decimal }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = i === 0 ? 'Hoy' : DAY_LABELS[d.getDay()];
    dayBuckets.push({ key, label, usd: new Decimal(0), profit: new Decimal(0) });
  }
  const dayMap = new Map(dayBuckets.map((b) => [b.key, b]));

  let weeklySalesUsd = new Decimal(0);
  let weeklyProfitUsd = new Decimal(0);
  const brandTotals = new Map<string, Decimal>();

  for (const sale of recentSales) {
    const key = sale.createdAt.toISOString().slice(0, 10);
    const bucket = dayMap.get(key);
    const saleUsd = new Decimal(sale.totalUsd.toString());
    const saleProfit = new Decimal(sale.netProfitUsd.toString());

    weeklySalesUsd = weeklySalesUsd.plus(saleUsd);
    weeklyProfitUsd = weeklyProfitUsd.plus(saleProfit);

    if (bucket) {
      bucket.usd = bucket.usd.plus(saleUsd);
      bucket.profit = bucket.profit.plus(saleProfit);
    }

    for (const item of sale.items) {
      const brandName = item.product.isCombo
        ? 'Combos Chiks'
        : item.product.brand?.trim() || 'Otras Marcas';
      const prev = brandTotals.get(brandName) ?? new Decimal(0);
      brandTotals.set(brandName, prev.plus(item.lineTotalUsd.toString()));
    }
  }

  // Si aún no hay ventas en la semana, proyectar distribución desde el inventario real por marca
  if (brandTotals.size === 0) {
    const activeProducts = await db.product.findMany({
      where: { isActive: true, isCombo: false, stock: { gt: 0 } },
    });
    for (const p of activeProducts) {
      const brandName = p.brand?.trim() || 'Otras Marcas';
      const unitUsd = Number(p.manualPriceUsd ?? 0);
      const prev = brandTotals.get(brandName) ?? new Decimal(0);
      brandTotals.set(brandName, prev.plus(new Decimal(unitUsd).mul(p.stock)));
    }
  }

  const grandBrandTotal = Array.from(brandTotals.values()).reduce(
    (s, v) => s.plus(v),
    new Decimal(0),
  );

  const brandDistribution = Array.from(brandTotals.entries())
    .sort((a, b) => b[1].comparedTo(a[1]))
    .slice(0, 5)
    .map(([name, amountDec]) => {
      const amountUsd = toExact2(amountDec);
      const share = grandBrandTotal.gt(0)
        ? Math.round(amountDec.div(grandBrandTotal).mul(100).toNumber())
        : 0;
      return { name, share, amountUsd };
    });

  return {
    valuation,
    weeklySalesUsd: toExact2(weeklySalesUsd),
    weeklyProfitUsd: toExact2(weeklyProfitUsd),
    salesEvolution: dayBuckets.map((b) => ({
      day: b.label,
      usd: toExact2(b.usd),
      profit: toExact2(b.profit),
    })),
    brandDistribution,
  };
}
