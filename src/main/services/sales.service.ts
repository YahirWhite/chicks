import {
  AuditSeverity,
  InventoryLogType,
  PaymentCurrency,
  PaymentMethod,
  SaleStatus,
} from '@prisma/client';
import Decimal from 'decimal.js';
import { getPrisma } from '../db/prisma';
import { logAudit } from './audit.service';
import { getOrCreateAppConfig } from './config.service';
import {
  calculateBaseCostBcvUsd,
  convertBsToUsd,
  convertUsdToBs,
  toExact2,
} from './finance.service';
import type { SessionUser } from '../../shared/types';

export interface CreateSaleInput {
  customerName?: string;
  customerDoc?: string;
  customerPhone?: string;
  discountUsd: number;
  applyWholesale: boolean;
  notes?: string;
  items: Array<{
    productId: string;
    quantity: number;
    customUnitPriceBs?: number;
    customUnitPriceUsd?: number;
  }>;
  payments: Array<{
    method: PaymentMethod;
    currency: PaymentCurrency;
    amountOriginal: number;
    reference?: string;
  }>;
}

export async function createSale(input: CreateSaleInput, actor: SessionUser) {
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  if (config.bcvRate <= 0 || config.parallelRate <= 0) {
    throw new Error(
      'Debe configurar la tasa BCV y la tasa paralela de reposición antes de registrar ventas.',
    );
  }

  if (input.applyWholesale && !config.wholesaleEnabled) {
    throw new Error(
      'La Venta al Mayor está desactivada en la configuración del sistema. Actívela desde el panel de Admin.',
    );
  }

  const bcvRate = config.bcvRate;
  const parallelRate = config.parallelRate;

  return db.$transaction(async (tx) => {
    const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      include: {
        comboItems: {
          include: { componentProduct: true },
        },
      },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    // Verificar existencia y calcular unidades totales para umbrales al mayor
    let totalUnits = 0;
    for (const item of input.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new Error(`Producto no encontrado o inactivo: ${item.productId}`);
      }
      totalUnits += item.quantity;
    }

    // Evaluar si cumple umbrales al mayor cuando está habilitado
    let isWholesale = false;
    if (input.applyWholesale && config.wholesaleEnabled) {
      const prelimSubtotal = input.items.reduce((acc, item) => {
        const p = productMap.get(item.productId)!;
        const unitUsd =
          p.priceCurrency === 'BS_BCV' && p.manualPriceBs != null
            ? convertBsToUsd(p.manualPriceBs.toString(), bcvRate)
            : Number(p.manualPriceUsd ?? 0);
        return acc.plus(new Decimal(unitUsd).mul(item.quantity));
      }, new Decimal(0));

      const meetsUnits =
        config.wholesaleMinUnits <= 0 || totalUnits >= config.wholesaleMinUnits;
      const meetsAmount =
        config.wholesaleMinAmountUsd <= 0 ||
        prelimSubtotal.gte(config.wholesaleMinAmountUsd);

      isWholesale = config.wholesaleRequireBoth
        ? meetsUnits && meetsAmount
        : meetsUnits || meetsAmount;

      if (!isWholesale) {
        throw new Error(
          'La factura no cumple con los umbrales configurados para aplicar Venta al Mayor.',
        );
      }
    }

    // Preparar líneas de venta y deducciones de stock (incluyendo componentes de combos)
    const saleItemsData: Array<{
      productId: string;
      productName: string;
      sku: string;
      quantity: number;
      unitPriceUsd: number;
      unitPriceBs: number;
      unitRealCostUsd: number;
      unitBcvCostUsd: number;
      lineTotalUsd: number;
      lineTotalBs: number;
    }> = [];

    const stockDeductions = new Map<string, number>();

    let subtotalUsdDec = new Decimal(0);
    let totalCostRealUsdDec = new Decimal(0);
    let totalCostBcvUsdDec = new Decimal(0);

    for (const item of input.items) {
      const product = productMap.get(item.productId)!;

      let unitPriceBs: number | null = null;
      let unitPriceUsd: number | null = null;

      if (item.customUnitPriceBs != null) {
        unitPriceBs = toExact2(item.customUnitPriceBs);
        unitPriceUsd = convertBsToUsd(unitPriceBs, bcvRate);
      } else if (item.customUnitPriceUsd != null) {
        unitPriceUsd = toExact2(item.customUnitPriceUsd);
        unitPriceBs = convertUsdToBs(unitPriceUsd, bcvRate);
      } else if (isWholesale && (product.wholesalePriceBs != null || product.wholesalePriceUsd != null)) {
        if (product.priceCurrency === 'BS_BCV' && product.wholesalePriceBs != null) {
          unitPriceBs = toExact2(product.wholesalePriceBs.toString());
          unitPriceUsd = convertBsToUsd(unitPriceBs, bcvRate);
        } else if (product.wholesalePriceUsd != null) {
          unitPriceUsd = toExact2(product.wholesalePriceUsd.toString());
          unitPriceBs = convertUsdToBs(unitPriceUsd, bcvRate);
        }
      }

      if (unitPriceBs == null || unitPriceUsd == null) {
        if (product.priceCurrency === 'BS_BCV' && product.manualPriceBs != null) {
          unitPriceBs = toExact2(product.manualPriceBs.toString());
          unitPriceUsd = convertBsToUsd(unitPriceBs, bcvRate);
        } else if (product.manualPriceUsd != null) {
          unitPriceUsd = toExact2(product.manualPriceUsd.toString());
          unitPriceBs = convertUsdToBs(unitPriceUsd, bcvRate);
        } else {
          throw new Error(
            `El producto "${product.name}" (${product.sku}) no tiene un precio de venta manual fijado.`,
          );
        }
      }

      let unitRealCostUsd = toExact2(product.realCostUsd.toString());
      if (product.isCombo && product.comboItems.length > 0) {
        // Si es combo, sumar el costo real de sus componentes si realCostUsd es 0
        if (unitRealCostUsd === 0) {
          const comboCost = product.comboItems.reduce(
            (sum, ci) =>
              sum.plus(new Decimal(ci.componentProduct.realCostUsd.toString()).mul(ci.quantity)),
            new Decimal(0),
          );
          unitRealCostUsd = toExact2(comboCost);
        }

        for (const ci of product.comboItems) {
          const needed = ci.quantity * item.quantity;
          stockDeductions.set(
            ci.componentProductId,
            (stockDeductions.get(ci.componentProductId) ?? 0) + needed,
          );
        }
      } else {
        stockDeductions.set(
          product.id,
          (stockDeductions.get(product.id) ?? 0) + item.quantity,
        );
      }

      const unitBcvCostUsd = calculateBaseCostBcvUsd(unitRealCostUsd, parallelRate, bcvRate);
      const lineTotalUsd = toExact2(new Decimal(unitPriceUsd).mul(item.quantity));
      const lineTotalBs = toExact2(new Decimal(unitPriceBs).mul(item.quantity));

      subtotalUsdDec = subtotalUsdDec.plus(lineTotalUsd);
      totalCostRealUsdDec = totalCostRealUsdDec.plus(
        new Decimal(unitRealCostUsd).mul(item.quantity),
      );
      totalCostBcvUsdDec = totalCostBcvUsdDec.plus(
        new Decimal(unitBcvCostUsd).mul(item.quantity),
      );

      saleItemsData.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantity: item.quantity,
        unitPriceUsd,
        unitPriceBs,
        unitRealCostUsd,
        unitBcvCostUsd,
        lineTotalUsd,
        lineTotalBs,
      });
    }

    const subtotalUsd = toExact2(subtotalUsdDec);
    const discountUsd = toExact2(input.discountUsd);
    if (discountUsd > subtotalUsd) {
      throw new Error('El descuento no puede superar el subtotal de la venta.');
    }

    const totalUsd = toExact2(new Decimal(subtotalUsd).sub(discountUsd));
    const totalBs = convertUsdToBs(totalUsd, bcvRate);
    const totalCostRealUsd = toExact2(totalCostRealUsdDec);
    const totalCostBcvUsd = toExact2(totalCostBcvUsdDec);
    const netProfitUsd = toExact2(new Decimal(totalUsd).sub(totalCostBcvUsd));

    // Procesar pagos mixtos congelando la tasa de cambio vigente en cada línea
    let totalPaidUsdDec = new Decimal(0);
    const paymentsData = input.payments.map((p) => {
      const original = toExact2(p.amountOriginal);
      const amountUsd = p.currency === 'USD' ? original : convertBsToUsd(original, bcvRate);
      const amountBs = p.currency === 'BS' ? original : convertUsdToBs(original, bcvRate);

      totalPaidUsdDec = totalPaidUsdDec.plus(amountUsd);

      return {
        method: p.method,
        currency: p.currency,
        amountOriginal: original,
        amountUsd,
        amountBs,
        exchangeRateAtPayment: bcvRate,
        reference: p.reference ?? null,
      };
    });

    const totalPaidUsd = toExact2(totalPaidUsdDec);
    // Tolerancia de 0.01 USD para diferencias de conversión exacta a 2 decimales entre Bs y USD
    if (new Decimal(totalPaidUsd).plus(0.01).lt(totalUsd)) {
      throw new Error(
        `Monto pagado insuficiente: pagado $${totalPaidUsd.toFixed(2)} USD, requerido $${totalUsd.toFixed(2)} USD.`,
      );
    }

    // Generar número correlativo de Nota de Entrega
    const salesCount = await tx.sale.count();
    const invoiceNumber = `NE-${String(salesCount + 1).padStart(6, '0')}`;

    const sale = await tx.sale.create({
      data: {
        invoiceNumber,
        userId: actor.id,
        customerName: input.customerName ?? null,
        customerDoc: input.customerDoc ?? null,
        customerPhone: input.customerPhone ?? null,
        isWholesale,
        status: SaleStatus.COMPLETED,
        bcvRateAtSale: bcvRate,
        parallelRateAtSale: parallelRate,
        subtotalUsd,
        discountUsd,
        totalUsd,
        totalBs,
        totalCostRealUsd,
        totalCostBcvUsd,
        netProfitUsd,
        notes: input.notes ?? null,
        items: { create: saleItemsData },
        payments: { create: paymentsData },
      },
      include: {
        items: true,
        payments: true,
      },
    });

    // Descontar inventario y registrar InventoryLog dentro de la misma transacción
    for (const [prodId, qtyToDeduct] of stockDeductions.entries()) {
      const targetProduct = await tx.product.findUnique({ where: { id: prodId } });
      if (!targetProduct) {
        throw new Error(`Producto componente no encontrado: ${prodId}`);
      }
      if (targetProduct.stock < qtyToDeduct) {
        throw new Error(
          `Stock insuficiente para "${targetProduct.name}" (${targetProduct.sku}). Disponible: ${targetProduct.stock}, requerido: ${qtyToDeduct}.`,
        );
      }

      const previousStock = targetProduct.stock;
      const newStock = previousStock - qtyToDeduct;

      await tx.product.update({
        where: { id: prodId },
        data: { stock: newStock },
      });

      await tx.inventoryLog.create({
        data: {
          productId: prodId,
          userId: actor.id,
          type: InventoryLogType.SALE,
          quantityDelta: -qtyToDeduct,
          previousStock,
          newStock,
          previousCostUsd: targetProduct.realCostUsd,
          newCostUsd: targetProduct.realCostUsd,
          referenceId: sale.id,
          reason: `Venta ${sale.invoiceNumber}`,
        },
      });
    }

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'SALE_CREATED',
        entity: 'Sale',
        entityId: sale.id,
        details: {
          invoiceNumber: sale.invoiceNumber,
          totalUsd,
          totalBs,
          bcvRateAtSale: bcvRate,
          parallelRateAtSale: parallelRate,
          paymentCount: paymentsData.length,
          isWholesale,
        },
        severity: AuditSeverity.INFO,
      },
      tx,
    );

    return sale;
  });
}

export async function voidSale(saleId: string, reason: string, actor: SessionUser) {
  const db = getPrisma();

  return db.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: {
        items: {
          include: {
            product: {
              include: { comboItems: true },
            },
          },
        },
      },
    });

    if (!sale) {
      throw new Error('Venta no encontrada.');
    }
    if (sale.status === SaleStatus.VOIDED) {
      throw new Error('La venta ya se encuentra anulada.');
    }
    if (sale.cashClosingId) {
      throw new Error('No se puede anular una venta incluida en un cierre de caja ya cerrado.');
    }

    // Reintegrar inventario
    const stockRestorations = new Map<string, number>();
    for (const item of sale.items) {
      if (item.product.isCombo && item.product.comboItems.length > 0) {
        for (const ci of item.product.comboItems) {
          const qty = ci.quantity * item.quantity;
          stockRestorations.set(
            ci.componentProductId,
            (stockRestorations.get(ci.componentProductId) ?? 0) + qty,
          );
        }
      } else {
        stockRestorations.set(
          item.productId,
          (stockRestorations.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }

    for (const [prodId, qtyToRestore] of stockRestorations.entries()) {
      const target = await tx.product.findUnique({ where: { id: prodId } });
      if (!target) continue;

      const previousStock = target.stock;
      const newStock = previousStock + qtyToRestore;

      await tx.product.update({
        where: { id: prodId },
        data: { stock: newStock },
      });

      await tx.inventoryLog.create({
        data: {
          productId: prodId,
          userId: actor.id,
          type: InventoryLogType.SALE_VOID,
          quantityDelta: qtyToRestore,
          previousStock,
          newStock,
          previousCostUsd: target.realCostUsd,
          newCostUsd: target.realCostUsd,
          referenceId: sale.id,
          reason: `Anulación de venta ${sale.invoiceNumber}: ${reason}`,
        },
      });
    }

    const updated = await tx.sale.update({
      where: { id: sale.id },
      data: {
        status: SaleStatus.VOIDED,
        notes: sale.notes ? `${sale.notes} | ANULADA: ${reason}` : `ANULADA: ${reason}`,
      },
    });

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'SALE_VOIDED',
        entity: 'Sale',
        entityId: sale.id,
        details: { invoiceNumber: sale.invoiceNumber, reason },
        severity: AuditSeverity.WARNING,
      },
      tx,
    );

    return updated;
  });
}

export async function listSales(options?: { limit?: number; status?: SaleStatus }) {
  const db = getPrisma();
  return db.sale.findMany({
    where: options?.status ? { status: options.status } : undefined,
    orderBy: { createdAt: 'desc' },
    take: options?.limit ?? 50,
    include: {
      user: { select: { id: true, username: true, fullName: true } },
      items: true,
      payments: true,
    },
  });
}

export async function getSaleById(saleId: string) {
  const db = getPrisma();
  const sale = await db.sale.findUnique({
    where: { id: saleId },
    include: {
      user: { select: { id: true, username: true, fullName: true } },
      items: true,
      payments: true,
    },
  });
  if (!sale) {
    throw new Error('Venta no encontrada.');
  }
  return sale;
}
