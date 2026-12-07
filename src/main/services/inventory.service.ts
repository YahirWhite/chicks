import { AuditSeverity, InventoryLogType, PriceCurrency } from '@prisma/client';
import Decimal from 'decimal.js';
import { getPrisma } from '../db/prisma';
import { logAudit } from './audit.service';
import { getOrCreateAppConfig } from './config.service';
import {
  calculateBaseCostBcvUsd,
  convertBsToUsd,
  convertUsdToBs,
  previewProductPricing,
  toExact2,
} from './finance.service';
import type { InventoryValuationReport, SessionUser } from '../../shared/types';

export async function listProducts(
  options?: { search?: string; includeInactive?: boolean },
  actorRole: 'ADMIN' | 'CASHIER' = 'ADMIN',
) {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();
  const search = options?.search?.trim();
  const hideCosts = actorRole === 'CASHIER';

  const products = await db.product.findMany({
    where: {
      ...(options?.includeInactive ? {} : { isActive: true }),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
              { brand: { contains: search } },
              { barcode: { contains: search } },
              { category: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      comboItems: {
        include: {
          componentProduct: {
            select: { id: true, sku: true, name: true, stock: true, realCostUsd: true },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return products.map((p) => {
    const pricing = hideCosts
      ? null
      : previewProductPricing({
          realCostUsd: Number(p.realCostUsd),
          bcvRate: config.bcvRate,
          parallelRate: config.parallelRate,
          priceCurrency: p.priceCurrency,
          manualPriceBs: p.manualPriceBs != null ? Number(p.manualPriceBs) : null,
          manualPriceUsd: p.manualPriceUsd != null ? Number(p.manualPriceUsd) : null,
        });

    const effectiveStock =
      p.isCombo && p.comboItems.length > 0
        ? Math.min(...p.comboItems.map((ci) => Math.floor(ci.componentProduct.stock / ci.quantity)))
        : p.stock;

    return {
      ...p,
      stock: effectiveStock,
      realCostUsd: hideCosts ? null : toExact2(Number(p.realCostUsd)),
      manualPriceBs: p.manualPriceBs != null ? toExact2(Number(p.manualPriceBs)) : null,
      manualPriceUsd: p.manualPriceUsd != null ? toExact2(Number(p.manualPriceUsd)) : null,
      wholesalePriceBs: p.wholesalePriceBs != null ? toExact2(Number(p.wholesalePriceBs)) : null,
      wholesalePriceUsd:
        p.wholesalePriceUsd != null ? toExact2(Number(p.wholesalePriceUsd)) : null,
      comboItems: p.comboItems.map((ci) => ({
        ...ci,
        componentProduct: {
          ...ci.componentProduct,
          realCostUsd: hideCosts ? null : toExact2(Number(ci.componentProduct.realCostUsd)),
        },
      })),
      pricing,
    };
  });
}

export async function createProduct(
  input: {
    sku: string;
    barcode?: string | null;
    name: string;
    brand?: string | null;
    description?: string | null;
    category?: string | null;
    promoTag?: string | null;
    isCombo: boolean;
    stock: number;
    minStock: number;
    realCostUsd: number;
    priceCurrency: PriceCurrency;
    manualPriceBs?: number | null;
    manualPriceUsd?: number | null;
    wholesalePriceBs?: number | null;
    wholesalePriceUsd?: number | null;
    comboItems?: Array<{ componentProductId: string; quantity: number }>;
  },
  actor: SessionUser,
) {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  // Prioridad de guardado en BS_BCV cuando el admin fija precio manual
  let manualPriceBs = input.manualPriceBs != null ? toExact2(input.manualPriceBs) : null;
  let manualPriceUsd = input.manualPriceUsd != null ? toExact2(input.manualPriceUsd) : null;

  if (input.priceCurrency === 'BS_BCV' && manualPriceBs != null && config.bcvRate > 0) {
    manualPriceUsd = convertBsToUsd(manualPriceBs, config.bcvRate);
  } else if (input.priceCurrency === 'USD' && manualPriceUsd != null && config.bcvRate > 0) {
    manualPriceBs = convertUsdToBs(manualPriceUsd, config.bcvRate);
  }

  return db.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        sku: input.sku,
        barcode: input.barcode ?? null,
        name: input.name,
        brand: input.brand ?? null,
        description: input.description ?? null,
        category: input.category ?? null,
        promoTag: input.promoTag ?? null,
        isCombo: input.isCombo,
        stock: input.isCombo ? 0 : input.stock,
        minStock: input.minStock,
        realCostUsd: toExact2(input.realCostUsd),
        priceCurrency: input.priceCurrency,
        manualPriceBs,
        manualPriceUsd,
        wholesalePriceBs:
          input.wholesalePriceBs != null ? toExact2(input.wholesalePriceBs) : null,
        wholesalePriceUsd:
          input.wholesalePriceUsd != null ? toExact2(input.wholesalePriceUsd) : null,
        comboItems:
          input.isCombo && input.comboItems?.length
            ? {
                create: input.comboItems.map((item) => ({
                  componentProductId: item.componentProductId,
                  quantity: item.quantity,
                })),
              }
            : undefined,
      },
      include: { comboItems: true },
    });

    if (!input.isCombo && input.stock > 0) {
      await tx.inventoryLog.create({
        data: {
          productId: created.id,
          userId: actor.id,
          type: InventoryLogType.INITIAL_STOCK,
          quantityDelta: input.stock,
          previousStock: 0,
          newStock: input.stock,
          previousCostUsd: null,
          newCostUsd: toExact2(input.realCostUsd),
          reason: 'Stock inicial al crear producto',
        },
      });
    }

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'PRODUCT_CREATED',
        entity: 'Product',
        entityId: created.id,
        details: { sku: created.sku, name: created.name, isCombo: created.isCombo },
        severity: AuditSeverity.INFO,
      },
      tx,
    );

    return created;
  });
}

/**
 * Permite al administrador fijar el precio manualmente (prioridad BS_BCV)
 * sin cálculo automático, devolviendo el desglose de ganancia neta en tiempo real.
 */
export async function updateProductPricing(
  input: {
    productId: string;
    realCostUsd?: number;
    priceCurrency: PriceCurrency;
    manualPriceBs?: number | null;
    manualPriceUsd?: number | null;
    wholesalePriceBs?: number | null;
    wholesalePriceUsd?: number | null;
  },
  actor: SessionUser,
) {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  const existing = await db.product.findUnique({ where: { id: input.productId } });
  if (!existing) {
    throw new Error('Producto no encontrado.');
  }

  const nextRealCostUsd =
    input.realCostUsd !== undefined ? toExact2(input.realCostUsd) : Number(existing.realCostUsd);

  let nextPriceBs =
    input.manualPriceBs !== undefined
      ? input.manualPriceBs != null
        ? toExact2(input.manualPriceBs)
        : null
      : existing.manualPriceBs != null
        ? Number(existing.manualPriceBs)
        : null;

  let nextPriceUsd =
    input.manualPriceUsd !== undefined
      ? input.manualPriceUsd != null
        ? toExact2(input.manualPriceUsd)
        : null
      : existing.manualPriceUsd != null
        ? Number(existing.manualPriceUsd)
        : null;

  if (input.priceCurrency === 'BS_BCV' && nextPriceBs != null && config.bcvRate > 0) {
    nextPriceUsd = convertBsToUsd(nextPriceBs, config.bcvRate);
  } else if (input.priceCurrency === 'USD' && nextPriceUsd != null && config.bcvRate > 0) {
    nextPriceBs = convertUsdToBs(nextPriceUsd, config.bcvRate);
  }

  const updated = await db.product.update({
    where: { id: existing.id },
    data: {
      realCostUsd: nextRealCostUsd,
      priceCurrency: input.priceCurrency,
      manualPriceBs: nextPriceBs,
      manualPriceUsd: nextPriceUsd,
      ...(input.wholesalePriceBs !== undefined
        ? {
            wholesalePriceBs:
              input.wholesalePriceBs != null ? toExact2(input.wholesalePriceBs) : null,
          }
        : {}),
      ...(input.wholesalePriceUsd !== undefined
        ? {
            wholesalePriceUsd:
              input.wholesalePriceUsd != null ? toExact2(input.wholesalePriceUsd) : null,
          }
        : {}),
    },
  });

  await logAudit({
    userId: actor.id,
    username: actor.username,
    action: 'PRODUCT_PRICE_UPDATED',
    entity: 'Product',
    entityId: updated.id,
    details: {
      sku: updated.sku,
      priceCurrency: updated.priceCurrency,
      realCostUsd: nextRealCostUsd,
      manualPriceBs: nextPriceBs,
      manualPriceUsd: nextPriceUsd,
    },
    severity: AuditSeverity.INFO,
  });

  const pricing = previewProductPricing({
    realCostUsd: nextRealCostUsd,
    bcvRate: config.bcvRate,
    parallelRate: config.parallelRate,
    priceCurrency: updated.priceCurrency,
    manualPriceBs: nextPriceBs,
    manualPriceUsd: nextPriceUsd,
  });

  return {
    product: updated,
    pricing,
  };
}

export async function adjustProductStock(
  input: { productId: string; quantityDelta: number; reason: string },
  actor: SessionUser,
) {
  const db = getPrisma();

  return db.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: input.productId } });
    if (!product) {
      throw new Error('Producto no encontrado.');
    }
    if (product.isCombo) {
      throw new Error('No se puede ajustar stock directo de un combo; ajuste sus componentes.');
    }

    const nextStock = product.stock + input.quantityDelta;
    if (nextStock < 0) {
      throw new Error(`Stock insuficiente para realizar el ajuste (actual: ${product.stock}).`);
    }

    const updated = await tx.product.update({
      where: { id: product.id },
      data: { stock: nextStock },
    });

    await tx.inventoryLog.create({
      data: {
        productId: product.id,
        userId: actor.id,
        type: InventoryLogType.MANUAL_ADJUSTMENT,
        quantityDelta: input.quantityDelta,
        previousStock: product.stock,
        newStock: nextStock,
        previousCostUsd: product.realCostUsd,
        newCostUsd: product.realCostUsd,
        reason: input.reason,
      },
    });

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'INVENTORY_ADJUSTED',
        entity: 'Product',
        entityId: product.id,
        details: {
          sku: product.sku,
          previousStock: product.stock,
          newStock: nextStock,
          delta: input.quantityDelta,
          reason: input.reason,
        },
        severity: AuditSeverity.INFO,
      },
      tx,
    );

    return updated;
  });
}

/**
 * Valorización de Inventario (Panel Admin):
 * Devuelve el capital inmovilizado en tienda desglosado en:
 *  a) Inventario a Costo Real Pagado (USD)
 *  b) Inventario a Costo Base BCV convertido a USD
 *  c) Inventario a Precio de Venta Proyectado (USD)
 */
export async function getInventoryValuation(): Promise<InventoryValuationReport> {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  if (config.bcvRate <= 0 || config.parallelRate <= 0) {
    throw new Error(
      'Configure la tasa BCV y la tasa paralela de reposición antes de calcular la valorización de inventario.',
    );
  }

  const products = await db.product.findMany({
    where: { isActive: true, isCombo: false },
  });

  let totalUnitsInStock = 0;
  let realPaidCostUsd = new Decimal(0);
  let bcvBaseCostUsd = new Decimal(0);
  let projectedSaleValueUsd = new Decimal(0);

  for (const product of products) {
    if (product.stock <= 0) continue;

    const qty = new Decimal(product.stock);
    totalUnitsInStock += product.stock;

    const unitRealCost = new Decimal(product.realCostUsd.toString());
    realPaidCostUsd = realPaidCostUsd.plus(unitRealCost.mul(qty));

    const unitBcvCost = new Decimal(
      calculateBaseCostBcvUsd(unitRealCost, config.parallelRate, config.bcvRate),
    );
    bcvBaseCostUsd = bcvBaseCostUsd.plus(unitBcvCost.mul(qty));

    let unitProjectedSaleUsd = new Decimal(0);
    if (product.priceCurrency === 'BS_BCV' && product.manualPriceBs != null) {
      unitProjectedSaleUsd = new Decimal(
        convertBsToUsd(product.manualPriceBs.toString(), config.bcvRate),
      );
    } else if (product.manualPriceUsd != null) {
      unitProjectedSaleUsd = new Decimal(product.manualPriceUsd.toString());
    } else if (product.manualPriceBs != null) {
      unitProjectedSaleUsd = new Decimal(
        convertBsToUsd(product.manualPriceBs.toString(), config.bcvRate),
      );
    }

    projectedSaleValueUsd = projectedSaleValueUsd.plus(unitProjectedSaleUsd.mul(qty));
  }

  const realPaid = toExact2(realPaidCostUsd);
  const bcvBase = toExact2(bcvBaseCostUsd);
  const projectedSale = toExact2(projectedSaleValueUsd);

  return {
    generatedAt: new Date().toISOString(),
    bcvRate: config.bcvRate,
    parallelRate: config.parallelRate,
    totalActiveSkus: products.length,
    totalUnitsInStock,
    realPaidCostUsd: realPaid,
    bcvBaseCostUsd: bcvBase,
    projectedSaleValueUsd: projectedSale,
    projectedProfitOverBcvUsd: toExact2(new Decimal(projectedSale).sub(bcvBase)),
    projectedProfitOverRealUsd: toExact2(new Decimal(projectedSale).sub(realPaid)),
  };
}

export async function listInventoryLogs(options?: { productId?: string; limit?: number }) {
  const db = getPrisma();
  return db.inventoryLog.findMany({
    where: options?.productId ? { productId: options.productId } : undefined,
    orderBy: { createdAt: 'desc' },
    take: options?.limit ?? 100,
    include: {
      product: { select: { id: true, sku: true, name: true } },
      user: { select: { id: true, username: true, fullName: true } },
    },
  });
}
