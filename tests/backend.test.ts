import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { setPrismaClient } from '../src/main/db/prisma';
import {
  AuthError,
  clearCurrentSession,
  login,
  MAX_FAILED_ATTEMPTS,
} from '../src/main/services/auth.service';
import { createCashClosing } from '../src/main/services/cash-closing.service';
import {
  getOrCreateAppConfig,
  setParallelRate,
  syncOfficialBcvRate,
} from '../src/main/services/config.service';
import { importProductsFromExcel } from '../src/main/services/excel-import.service';
import {
  calculateBaseCostBcvUsd,
  previewProductPricing,
  toExact2,
} from '../src/main/services/finance.service';
import {
  createProduct,
  getInventoryValuation,
  updateProductPricing,
} from '../src/main/services/inventory.service';
import { generateDeliveryNotePdf } from '../src/main/services/pdf.service';
import { createSale } from '../src/main/services/sales.service';

const testDbPath = path.join(os.tmpdir(), `chiks-pos-test-${Date.now()}.db`);
let testPrisma: PrismaClient;

beforeAll(async () => {
  // Clonar el esquema ya migrado desde prisma/dev.db para aislar las pruebas
  const baseDbPath = path.resolve(process.cwd(), 'prisma', 'dev.db');
  fs.copyFileSync(baseDbPath, testDbPath);

  testPrisma = new PrismaClient({
    datasources: { db: { url: `file:${testDbPath}` } },
  });
  setPrismaClient(testPrisma);

  // Limpiar datos de prueba y crear un admin limpio
  await testPrisma.payment.deleteMany();
  await testPrisma.saleItem.deleteMany();
  await testPrisma.sale.deleteMany();
  await testPrisma.cashClosing.deleteMany();
  await testPrisma.inventoryLog.deleteMany();
  await testPrisma.comboItem.deleteMany();
  await testPrisma.product.deleteMany();
  await testPrisma.auditLog.deleteMany();
  await testPrisma.user.deleteMany();
  await testPrisma.appConfig.deleteMany();

  await testPrisma.user.create({
    data: {
      username: 'admin_test',
      fullName: 'Admin Pruebas',
      passwordHash: await bcrypt.hash('TestPass2026!', 10),
      role: UserRole.ADMIN,
    },
  });

  await testPrisma.user.create({
    data: {
      username: 'lock_test',
      fullName: 'Usuario Bloqueo',
      passwordHash: await bcrypt.hash('CorrectPass123!', 10),
      role: UserRole.CASHIER,
    },
  });
});

afterAll(async () => {
  clearCurrentSession();
  await testPrisma.$disconnect();
  if (fs.existsSync(testDbPath)) {
    fs.unlinkSync(testDbPath);
  }
});

describe('Chiks POS — Backend, Finanzas y Ciberseguridad', () => {
  it('1. Precisión exacta a 2 decimales sin redondeos especiales y cálculo de Costo Base BCV', () => {
    expect(toExact2(12.344)).toBe(12.34);
    expect(toExact2(12.345)).toBe(12.35);
    expect(toExact2(10.01)).toBe(10.01); // Sin redondeo a 0.50 ni al entero superior

    // (10 * 60) / 50 = 12.00
    expect(calculateBaseCostBcvUsd(10, 60, 50)).toBe(12);

    const preview = previewProductPricing({
      realCostUsd: 10,
      bcvRate: 50,
      parallelRate: 60,
      priceCurrency: 'BS_BCV',
      manualPriceBs: 800,
    });

    expect(preview.baseCostBcvUsd).toBe(12);
    expect(preview.baseCostBs).toBe(600);
    expect(preview.salePriceBs).toBe(800);
    expect(preview.salePriceUsdBcv).toBe(16);
    expect(preview.netProfitBs).toBe(200);
    expect(preview.netProfitBcvUsd).toBe(4);
    expect(preview.netProfitRealUsd).toBe(3.33);
  });

  it('2. Bloqueo de cuenta por 5 minutos tras 5 intentos fallidos y registro en AuditLog', async () => {
    for (let i = 1; i < MAX_FAILED_ATTEMPTS; i++) {
      await expect(login('lock_test', 'WrongPass!')).rejects.toThrow(AuthError);
    }

    // 5to intento debe bloquear la cuenta
    await expect(login('lock_test', 'WrongPass!')).rejects.toMatchObject({
      code: 'ACCOUNT_LOCKED',
    });

    // Incluso con la contraseña correcta debe permanecer bloqueado
    await expect(login('lock_test', 'CorrectPass123!')).rejects.toMatchObject({
      code: 'ACCOUNT_LOCKED',
    });

    const lockLogs = await testPrisma.auditLog.findMany({
      where: { username: 'lock_test', action: 'ACCOUNT_LOCKED' },
    });
    expect(lockLogs.length).toBe(1);
  });

  it('3. Configuración inicial Grupo Chiks 2026, sincronización BCV y tasa paralela', async () => {
    const admin = await login('admin_test', 'TestPass2026!');
    expect(admin.role).toBe('ADMIN');

    const cfg = await getOrCreateAppConfig();
    expect(cfg.companyName).toBe('Grupo Chiks 2026, C.A.');
    expect(cfg.rif).toBeNull();
    expect(cfg.address).toBe('Edificio Normand Piso 1 local 109');
    expect(cfg.phone).toBe('+58 4223334226');
    expect(cfg.wholesaleEnabled).toBe(false);

    // Simular respuesta de ve.dolarapi.com
    const mockFetch = (async () =>
      new Response(JSON.stringify({ promedio: 50.0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const synced = await syncOfficialBcvRate(admin, mockFetch);
    expect(synced.bcvRate).toBe(50);

    const updatedCfg = await setParallelRate(60, admin);
    expect(updatedCfg.bcvRate).toBe(50);
    expect(updatedCfg.parallelRate).toBe(60);
  });

  it('4. Importador Excel suma stock existente y reemplaza costo por el del nuevo lote', async () => {
    const admin = await login('admin_test', 'TestPass2026!');

    const tmpFile1 = path.join(os.tmpdir(), `chiks-batch1-${Date.now()}.xlsx`);
    const tmpFile2 = path.join(os.tmpdir(), `chiks-batch2-${Date.now()}.xlsx`);

    const wb1 = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet([
      {
        sku: 'CHK-001',
        nombre: 'Franela Chiks Básica',
        stock: 10,
        costo_usd: 5.0,
        precio_bs: 500.0,
      },
    ]);
    XLSX.utils.book_append_sheet(wb1, ws1, 'Inventario');
    XLSX.writeFile(wb1, tmpFile1);

    const res1 = await importProductsFromExcel(tmpFile1, admin);
    expect(res1.createdCount).toBe(1);
    expect(res1.updatedCount).toBe(0);

    // Segundo lote: +5 unidades y nuevo costo $7.50 (debe sumar stock -> 15 y reemplazar costo -> 7.50)
    const wb2 = XLSX.utils.book_new();
    const ws2 = XLSX.utils.json_to_sheet([
      {
        sku: 'CHK-001',
        nombre: 'Franela Chiks Básica',
        stock: 5,
        costo_usd: 7.5,
      },
    ]);
    XLSX.utils.book_append_sheet(wb2, ws2, 'Inventario');
    XLSX.writeFile(wb2, tmpFile2);

    const res2 = await importProductsFromExcel(tmpFile2, admin);
    expect(res2.createdCount).toBe(0);
    expect(res2.updatedCount).toBe(1);

    const prod = await testPrisma.product.findUniqueOrThrow({ where: { sku: 'CHK-001' } });
    expect(prod.stock).toBe(15);
    expect(Number(prod.realCostUsd)).toBe(7.5);
    expect(Number(prod.manualPriceBs)).toBe(500);

    fs.unlinkSync(tmpFile1);
    fs.unlinkSync(tmpFile2);
  });

  it('5. Valorización de inventario (3 métricas), venta transaccional con pagos mixtos, PDF y cierre de caja', async () => {
    const admin = await login('admin_test', 'TestPass2026!');

    const p2 = await createProduct(
      {
        sku: 'CHK-002',
        name: 'Gorra Chiks',
        isCombo: false,
        stock: 10,
        minStock: 2,
        realCostUsd: 4.0,
        priceCurrency: 'BS_BCV',
        manualPriceBs: 400.0,
      },
      admin,
    );

    // Actualizar precio manual en BS_BCV y confirmar ganancia neta
    const pricingUpdate = await updateProductPricing(
      {
        productId: p2.id,
        priceCurrency: 'BS_BCV',
        manualPriceBs: 450.0,
      },
      admin,
    );
    expect(pricingUpdate.pricing.salePriceBs).toBe(450);
    expect(pricingUpdate.pricing.salePriceUsdBcv).toBe(9); // 450 / 50

    // Valorización:
    // CHK-001: 15 u, realCost=7.50 -> real=112.50, bcvCost=(7.5*60/50)=9.00 -> bcv=135.00, saleUsd=(500/50)=10 -> sale=150.00
    // CHK-002: 10 u, realCost=4.00 -> real=40.00,  bcvCost=(4*60/50)=4.80  -> bcv=48.00,  saleUsd=(450/50)=9  -> sale=90.00
    const valuation = await getInventoryValuation();
    expect(valuation.realPaidCostUsd).toBe(152.5);
    expect(valuation.bcvBaseCostUsd).toBe(183);
    expect(valuation.projectedSaleValueUsd).toBe(240);

    const p1 = await testPrisma.product.findUniqueOrThrow({ where: { sku: 'CHK-001' } });

    // Venta al mayor debe fallar porque está desactivada por defecto
    await expect(
      createSale(
        {
          discountUsd: 0,
          applyWholesale: true,
          items: [{ productId: p1.id, quantity: 2 }],
          payments: [{ method: 'EFECTIVO', currency: 'USD', amountOriginal: 20 }],
        },
        admin,
      ),
    ).rejects.toThrow(/Venta al Mayor está desactivada/);

    // Venta mixta: 2x CHK-001 ($20) + 1x CHK-002 ($9) = $29.00 USD / Bs. 1450.00
    // Pagos: $10 Efectivo USD + Bs. 500 Pago Móvil ($10) + $9 Binance USD
    const sale = await createSale(
      {
        customerName: 'Cliente Prueba',
        discountUsd: 0,
        applyWholesale: false,
        items: [
          { productId: p1.id, quantity: 2 },
          { productId: p2.id, quantity: 1 },
        ],
        payments: [
          { method: 'EFECTIVO', currency: 'USD', amountOriginal: 10 },
          { method: 'PAGO_MOVIL', currency: 'BS', amountOriginal: 500, reference: 'PM-9988' },
          { method: 'BINANCE', currency: 'USD', amountOriginal: 9, reference: 'BIN-1234' },
        ],
      },
      admin,
    );

    expect(Number(sale.totalUsd)).toBe(29);
    expect(Number(sale.totalBs)).toBe(1450);
    expect(Number(sale.bcvRateAtSale)).toBe(50);
    expect(sale.payments).toHaveLength(3);

    // Stock descontado en la misma transacción
    const p1After = await testPrisma.product.findUniqueOrThrow({ where: { id: p1.id } });
    const p2After = await testPrisma.product.findUniqueOrThrow({ where: { id: p2.id } });
    expect(p1After.stock).toBe(13);
    expect(p2After.stock).toBe(9);

    // Generar PDF Nota de Entrega
    const pdfOut = path.join(os.tmpdir(), `nota-test-${Date.now()}.pdf`);
    const pdfResult = await generateDeliveryNotePdf(sale.id, pdfOut);
    expect(fs.existsSync(pdfResult.filePath)).toBe(true);
    expect(fs.statSync(pdfResult.filePath).size).toBeGreaterThan(500);
    fs.unlinkSync(pdfResult.filePath);

    // Cierre de caja
    const closing = await createCashClosing(
      { declaredCashUsd: 10, declaredCashBs: 0, notes: 'Cierre diario OK' },
      admin,
    );
    expect(closing.salesCount).toBe(1);
    expect(Number(closing.totalEfectivoUsd)).toBe(10);
    expect(Number(closing.totalPagoMovilBs)).toBe(500);
    expect(Number(closing.totalBinanceUsd)).toBe(9);
    expect(Number(closing.differenceUsd)).toBe(0);
  });
});
