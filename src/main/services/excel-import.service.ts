import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AuditSeverity, InventoryLogType, PriceCurrency } from '@prisma/client';
import * as XLSX from 'xlsx';
import { getPrisma } from '../db/prisma';
import { excelRowSchema } from '../../shared/schemas';
import { logAudit } from './audit.service';
import { getOrCreateAppConfig } from './config.service';
import { convertBsToUsd, convertUsdToBs, toExact2 } from './finance.service';
import type {
  ExcelImportSummary,
  ParsedExcelRowDTO,
  ParsedExcelWorkbookDTO,
  SessionUser,
} from '../../shared/types';

function pickField(row: Record<string, unknown>, keys: string[]): unknown {
  const normalizedMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    normalizedMap.set(k.trim().toLowerCase(), v);
  }
  for (const key of keys) {
    const val = normalizedMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

function parseOptionalNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || String(val).trim() === '') return undefined;
  const cleaned = String(val).replace(',', '.').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Lee un libro Excel/CSV multi-pestaña para vista previa en el modal de importación.
 */
export function parseExcelWorkbookFile(filePath: string): ParsedExcelWorkbookDTO {
  if (!fs.existsSync(filePath)) {
    throw new Error('El archivo Excel especificado no existe.');
  }

  const workbook = XLSX.readFile(filePath);
  if (workbook.SheetNames.length === 0) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  const sheets: Record<string, ParsedExcelRowDTO[]> = {};

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    const parsedRows: ParsedExcelRowDTO[] = [];

    rawRows.forEach((raw, idx) => {
      const skuRaw = pickField(raw, ['sku', 'codigo', 'código', 'code']);
      const nameRaw = pickField(raw, ['name', 'nombre', 'producto', 'descripcion', 'descripción']);
      const brandRaw = pickField(raw, ['brand', 'marca']);
      const categoryRaw = pickField(raw, ['category', 'categoria', 'categoría']);
      const stockRaw = pickField(raw, ['stock', 'cantidad', 'qty', 'unidades']);
      const costRaw = pickField(raw, ['realcostusd', 'costo_usd', 'costo', 'cost', 'costo_divisa']);
      const priceBsRaw = pickField(raw, ['manualpricebs', 'precio_bs', 'precio_bcv']);
      const priceUsdRaw = pickField(raw, ['manualpriceusd', 'precio_usd', 'precio', 'price']);

      const sku = skuRaw !== undefined ? String(skuRaw).trim() : `${sheetName.slice(0, 3).toUpperCase()}-${idx + 1}`;
      const name = nameRaw !== undefined ? String(nameRaw).trim() : '';
      if (!name) return;

      const stockVal = parseOptionalNumber(stockRaw);
      const costVal = parseOptionalNumber(costRaw);
      const priceBsVal = parseOptionalNumber(priceBsRaw);
      const priceUsdVal = parseOptionalNumber(priceUsdRaw);

      parsedRows.push({
        sku,
        name,
        brand: brandRaw !== undefined ? String(brandRaw).trim() : sheetName,
        category: categoryRaw !== undefined ? String(categoryRaw).trim() : 'Rostro',
        stock: stockVal !== undefined && !Number.isNaN(stockVal) ? Math.max(0, Math.trunc(stockVal)) : 0,
        realCostUsd: costVal !== undefined && !Number.isNaN(costVal) ? toExact2(Math.max(0, costVal)) : 0,
        manualPriceBs:
          priceBsVal !== undefined && !Number.isNaN(priceBsVal) && priceBsVal > 0
            ? toExact2(priceBsVal)
            : undefined,
        manualPriceUsd:
          priceUsdVal !== undefined && !Number.isNaN(priceUsdVal) && priceUsdVal > 0
            ? toExact2(priceUsdVal)
            : undefined,
      });
    });

    if (parsedRows.length > 0) {
      sheets[sheetName] = parsedRows;
    }
  }

  return {
    fileName: path.basename(filePath),
    sheets,
  };
}

export interface ImportRowInput {
  sku: string;
  name: string;
  brand?: string;
  barcode?: string;
  category?: string;
  stock: number;
  realCostUsd: number;
  manualPriceBs?: number;
  manualPriceUsd?: number;
}

/**
 * Ejecuta la importación transaccional de filas validadas:
 *  - Si el producto (SKU) ya existe: SUMA el stock nuevo al existente
 *    y REEMPLAZA el costo anterior por el costo actual del nuevo lote para todas las unidades.
 *  - No calcula precios automáticos; conserva o guarda precios manuales (prioridad BS_BCV).
 */
export async function importProductRows(
  rows: ImportRowInput[],
  actor: SessionUser,
  errors: Array<{ row: number; sku?: string; message: string }> = [],
): Promise<ExcelImportSummary> {
  const batchId = `IMP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const db = getPrisma();
  const config = await getOrCreateAppConfig();

  let createdCount = 0;
  let updatedCount = 0;
  let totalUnitsAdded = 0;

  await db.$transaction(async (tx) => {
    for (const row of rows) {
      const existing = await tx.product.findUnique({ where: { sku: row.sku } });
      const cleanCost = toExact2(row.realCostUsd);

      const resolvedPriceBs =
        row.manualPriceBs !== undefined
          ? toExact2(row.manualPriceBs)
          : row.manualPriceUsd !== undefined && config.bcvRate > 0
            ? convertUsdToBs(row.manualPriceUsd, config.bcvRate)
            : undefined;

      const resolvedPriceUsd =
        row.manualPriceUsd !== undefined
          ? toExact2(row.manualPriceUsd)
          : row.manualPriceBs !== undefined && config.bcvRate > 0
            ? convertBsToUsd(row.manualPriceBs, config.bcvRate)
            : undefined;

      if (existing) {
        const previousStock = existing.stock;
        const newStock = previousStock + row.stock;
        const previousCostUsd = Number(existing.realCostUsd);

        await tx.product.update({
          where: { id: existing.id },
          data: {
            name: row.name || existing.name,
            brand: row.brand ?? existing.brand,
            category: row.category ?? existing.category,
            barcode: row.barcode ?? existing.barcode,
            stock: newStock,
            realCostUsd: cleanCost,
            manualPriceBs:
              resolvedPriceBs !== undefined
                ? resolvedPriceBs
                : existing.manualPriceBs != null
                  ? Number(existing.manualPriceBs)
                  : null,
            manualPriceUsd:
              resolvedPriceUsd !== undefined
                ? resolvedPriceUsd
                : existing.manualPriceUsd != null
                  ? Number(existing.manualPriceUsd)
                  : null,
          },
        });

        await tx.inventoryLog.create({
          data: {
            productId: existing.id,
            userId: actor.id,
            type: InventoryLogType.EXCEL_IMPORT,
            quantityDelta: row.stock,
            previousStock,
            newStock,
            previousCostUsd,
            newCostUsd: cleanCost,
            referenceId: batchId,
            reason: `Importación Excel (${batchId}): suma stock y actualiza costo a nuevo lote`,
          },
        });

        updatedCount += 1;
        totalUnitsAdded += row.stock;
      } else {
        const created = await tx.product.create({
          data: {
            sku: row.sku,
            name: row.name,
            brand: row.brand ?? null,
            barcode: row.barcode ?? null,
            category: row.category ?? null,
            stock: row.stock,
            realCostUsd: cleanCost,
            priceCurrency: PriceCurrency.BS_BCV,
            manualPriceBs: resolvedPriceBs ?? null,
            manualPriceUsd: resolvedPriceUsd ?? null,
          },
        });

        await tx.inventoryLog.create({
          data: {
            productId: created.id,
            userId: actor.id,
            type: InventoryLogType.EXCEL_IMPORT,
            quantityDelta: row.stock,
            previousStock: 0,
            newStock: row.stock,
            previousCostUsd: null,
            newCostUsd: cleanCost,
            referenceId: batchId,
            reason: `Importación Excel (${batchId}): creación de producto`,
          },
        });

        createdCount += 1;
        totalUnitsAdded += row.stock;
      }
    }

    await logAudit(
      {
        userId: actor.id,
        username: actor.username,
        action: 'EXCEL_IMPORT',
        entity: 'Product',
        entityId: batchId,
        details: {
          batchId,
          createdCount,
          updatedCount,
          totalUnitsAdded,
          errorCount: errors.length,
        },
        severity: AuditSeverity.INFO,
      },
      tx,
    );
  });

  return {
    batchId,
    createdCount,
    updatedCount,
    totalUnitsAdded,
    errors,
  };
}

/**
 * Importador directo desde archivo Excel (conservado para flujos batch y tests).
 */
export async function importProductsFromExcel(
  filePath: string,
  actor: SessionUser,
): Promise<ExcelImportSummary> {
  if (!fs.existsSync(filePath)) {
    throw new Error('El archivo Excel especificado no existe.');
  }

  const workbook = XLSX.readFile(filePath);
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const validRows: ImportRowInput[] = [];
  const errors: Array<{ row: number; sku?: string; message: string }> = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const skuRaw = pickField(raw, ['sku', 'codigo', 'código', 'code']);
    const nameRaw = pickField(raw, ['name', 'nombre', 'producto', 'descripcion', 'descripción']);
    const brandRaw = pickField(raw, ['brand', 'marca']);
    const barcodeRaw = pickField(raw, ['barcode', 'codigo_barras', 'código_barras', 'ean']);
    const categoryRaw = pickField(raw, ['category', 'categoria', 'categoría']);
    const stockRaw = pickField(raw, ['stock', 'cantidad', 'qty', 'unidades']);
    const costRaw = pickField(raw, ['realcostusd', 'costo_usd', 'costo', 'cost', 'costo_divisa']);
    const priceBsRaw = pickField(raw, ['manualpricebs', 'precio_bs', 'precio_bcv']);
    const priceUsdRaw = pickField(raw, ['manualpriceusd', 'precio_usd']);

    const candidate = {
      sku: skuRaw !== undefined ? String(skuRaw).trim() : '',
      name: nameRaw !== undefined ? String(nameRaw).trim() : '',
      brand: brandRaw !== undefined ? String(brandRaw).trim() : undefined,
      barcode: barcodeRaw !== undefined ? String(barcodeRaw).trim() : undefined,
      category: categoryRaw !== undefined ? String(categoryRaw).trim() : undefined,
      stock: parseOptionalNumber(stockRaw),
      realCostUsd: parseOptionalNumber(costRaw),
      manualPriceBs: parseOptionalNumber(priceBsRaw),
      manualPriceUsd: parseOptionalNumber(priceUsdRaw),
    };

    const parsed = excelRowSchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push({
        row: rowNumber,
        sku: candidate.sku || undefined,
        message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      });
      return;
    }

    validRows.push(parsed.data);
  });

  return importProductRows(validRows, actor, errors);
}
