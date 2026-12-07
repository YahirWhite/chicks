import { PriceCurrency, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const INITIAL_BCV = 46.8;
const INITIAL_PARALLEL = 54.2;

const SEED_PRODUCTS = [
  { sku: 'CHK-0014', name: 'Labial Matte Velvet Ruby', brand: 'Mombray', category: 'Labiales', stock: 18, realCostUsd: 7.2, priceUsd: 14.0, wholesaleUsd: 11.9, promoTag: 'Mayor 3+ uds' },
  { sku: 'CHK-0082', name: 'Base Líquida Fit Me #220', brand: 'Tiffany', category: 'Rostro', stock: 2, realCostUsd: 10.5, priceUsd: 18.5, wholesaleUsd: 15.8, promoTag: null },
  { sku: 'CHK-0105', name: 'Polvo Compacto Translúcido', brand: 'Maxglow', category: 'Rostro', stock: 14, realCostUsd: 8.8, priceUsd: 16.0, wholesaleUsd: 13.6, promoTag: 'Promo $13.60' },
  { sku: 'CHK-0119', name: 'Máscara Lash Sensational', brand: 'Mombray', category: 'Ojos', stock: 9, realCostUsd: 6.4, priceUsd: 12.5, wholesaleUsd: 10.6, promoTag: null },
  { sku: 'CHK-0142', name: 'Sérum Niacinamida 10% + Zinc', brand: 'Maxglow', category: 'Skincare', stock: 1, realCostUsd: 8.1, priceUsd: 15.8, wholesaleUsd: 13.4, promoTag: null },
  { sku: 'CHK-0168', name: 'Paleta Sombras Nude Gold 12T', brand: 'Tiffany', category: 'Ojos', stock: 7, realCostUsd: 12.0, priceUsd: 24.0, wholesaleUsd: 20.4, promoTag: 'Promo $20.40' },
  { sku: 'CHK-0193', name: 'Delineador Líquido Waterproof', brand: 'Mombray', category: 'Ojos', stock: 22, realCostUsd: 4.5, priceUsd: 9.5, wholesaleUsd: 8.1, promoTag: 'Mayor 3+ uds' },
  { sku: 'CHK-0210', name: 'Primer Hidratante Silk Touch', brand: 'Tiffany', category: 'Rostro', stock: 11, realCostUsd: 9.2, priceUsd: 17.5, wholesaleUsd: 14.9, promoTag: null },
  { sku: 'CHK-0234', name: 'Brillo Labial Gloss Cristal', brand: 'Maxglow', category: 'Labiales', stock: 2, realCostUsd: 5.9, priceUsd: 11.8, wholesaleUsd: 10.0, promoTag: null },
  { sku: 'CHK-0251', name: 'Agua Micelar Bifásica 400ml', brand: 'Tiffany', category: 'Skincare', stock: 16, realCostUsd: 6.0, priceUsd: 11.5, wholesaleUsd: 9.8, promoTag: null },
  { sku: 'CHK-0278', name: 'Corrector Alta Cobertura #03', brand: 'Mombray', category: 'Rostro', stock: 19, realCostUsd: 3.8, priceUsd: 7.5, wholesaleUsd: 6.4, promoTag: null },
];

async function main() {
  const existingCfg = await prisma.appConfig.findUnique({ where: { key: 'DEFAULT' } });
  if (!existingCfg) {
    await prisma.appConfig.create({
      data: {
        key: 'DEFAULT',
        companyName: 'Grupo Chiks 2026, C.A.',
        rif: null,
        address: 'Edificio Normand Piso 1 local 109',
        phone: '+58 4223334226',
        instagram: null,
        bcvRate: INITIAL_BCV,
        bcvRateUpdatedAt: new Date(),
        parallelRate: INITIAL_PARALLEL,
        parallelRateUpdatedAt: new Date(),
        wholesaleEnabled: false,
        wholesaleMinUnits: 0,
        wholesaleMinAmountUsd: 0,
        wholesaleRequireBoth: false,
      },
    });
  } else if (Number(existingCfg.bcvRate) === 0 || Number(existingCfg.parallelRate) === 0) {
    await prisma.appConfig.update({
      where: { key: 'DEFAULT' },
      data: {
        bcvRate: Number(existingCfg.bcvRate) || INITIAL_BCV,
        parallelRate: Number(existingCfg.parallelRate) || INITIAL_PARALLEL,
      },
    });
  }

  const adminPasswordHash = await bcrypt.hash('ChiksAdmin2026!', 12);
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      fullName: 'Administrador Chiks',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const cashierPasswordHash = await bcrypt.hash('ChiksCaja2026!', 12);
  await prisma.user.upsert({
    where: { username: 'caja1' },
    update: {},
    create: {
      username: 'caja1',
      fullName: 'Caja Principal',
      passwordHash: cashierPasswordHash,
      role: UserRole.CASHIER,
      isActive: true,
    },
  });

  const existingProductCount = await prisma.product.count();
  if (existingProductCount === 0) {
    for (const item of SEED_PRODUCTS) {
      await prisma.product.create({
        data: {
          sku: item.sku,
          name: item.name,
          brand: item.brand,
          category: item.category,
          promoTag: item.promoTag,
          isCombo: false,
          stock: item.stock,
          minStock: 3,
          realCostUsd: item.realCostUsd,
          priceCurrency: PriceCurrency.BS_BCV,
          manualPriceBs: Number((item.priceUsd * INITIAL_BCV).toFixed(2)),
          manualPriceUsd: item.priceUsd,
          wholesalePriceUsd: item.wholesaleUsd,
          wholesalePriceBs: Number((item.wholesaleUsd * INITIAL_BCV).toFixed(2)),
        },
      });
    }
  }

  console.log('Seed completado: AppConfig, usuarios (admin, caja1) y catálogo inicial listos.');
}

main()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
