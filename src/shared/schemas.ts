import { z } from 'zod';

const nonNegativeMoney = z.number().finite().min(0);
const positiveMoney = z.number().finite().positive();

export const loginSchema = z.object({
  username: z.string().trim().min(2).max(64),
  password: z.string().min(4).max(128),
});

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, números y . _ -'),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(128),
  role: z.enum(['ADMIN', 'CASHIER']),
});

export const updateConfigSchema = z.object({
  companyName: z.string().trim().min(2).max(160).optional(),
  rif: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().min(3).max(250).optional(),
  phone: z.string().trim().min(5).max(40).optional(),
  instagram: z.string().trim().max(64).nullable().optional(),
  bcvRate: positiveMoney.optional(),
  parallelRate: positiveMoney.optional(),
  wholesaleEnabled: z.boolean().optional(),
  wholesaleMinUnits: z.number().int().min(0).optional(),
  wholesaleMinAmountUsd: nonNegativeMoney.optional(),
  wholesaleRequireBoth: z.boolean().optional(),
});

export const setParallelRateSchema = z.object({
  parallelRate: positiveMoney,
});

export const comboComponentInputSchema = z.object({
  componentProductId: z.string().min(1),
  quantity: z.number().int().positive(),
});

export const createProductSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  barcode: z.string().trim().min(1).max(64).nullable().optional(),
  name: z.string().trim().min(1).max(160),
  brand: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
  promoTag: z.string().trim().max(60).nullable().optional(),
  isCombo: z.boolean().default(false),
  stock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(0),
  realCostUsd: nonNegativeMoney,
  priceCurrency: z.enum(['BS_BCV', 'USD']).default('BS_BCV'),
  manualPriceBs: positiveMoney.nullable().optional(),
  manualPriceUsd: positiveMoney.nullable().optional(),
  wholesalePriceBs: positiveMoney.nullable().optional(),
  wholesalePriceUsd: positiveMoney.nullable().optional(),
  comboItems: z.array(comboComponentInputSchema).optional(),
});

export const updateProductPricingSchema = z
  .object({
    productId: z.string().min(1),
    realCostUsd: nonNegativeMoney.optional(),
    priceCurrency: z.enum(['BS_BCV', 'USD']).default('BS_BCV'),
    manualPriceBs: positiveMoney.nullable().optional(),
    manualPriceUsd: positiveMoney.nullable().optional(),
    wholesalePriceBs: positiveMoney.nullable().optional(),
    wholesalePriceUsd: positiveMoney.nullable().optional(),
  })
  .refine(
    (data) =>
      data.manualPriceBs !== undefined ||
      data.manualPriceUsd !== undefined ||
      data.realCostUsd !== undefined ||
      data.wholesalePriceBs !== undefined ||
      data.wholesalePriceUsd !== undefined,
    { message: 'Debe proporcionar al menos un campo de costo o precio para actualizar.' },
  );

export const previewPricingSchema = z.object({
  realCostUsd: nonNegativeMoney,
  priceCurrency: z.enum(['BS_BCV', 'USD']).default('BS_BCV'),
  manualPriceBs: positiveMoney.optional(),
  manualPriceUsd: positiveMoney.optional(),
});

export const adjustStockSchema = z.object({
  productId: z.string().min(1),
  quantityDelta: z.number().int().refine((v) => v !== 0, 'El ajuste debe ser distinto de 0'),
  reason: z.string().trim().min(3).max(250),
});

export const listProductsSchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    includeInactive: z.boolean().optional(),
  })
  .optional();

export const importExcelSchema = z.object({
  filePath: z.string().trim().min(1),
});

export const excelRowSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  brand: z.string().trim().max(80).optional(),
  barcode: z.string().trim().max(64).optional(),
  category: z.string().trim().max(80).optional(),
  stock: z.number().int().min(0),
  realCostUsd: nonNegativeMoney,
  manualPriceBs: positiveMoney.optional(),
  manualPriceUsd: positiveMoney.optional(),
});

export const importExcelRowsSchema = z.object({
  rows: z.array(excelRowSchema).min(1, 'Debe enviar al menos un producto para importar'),
});

export const saleItemInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  customUnitPriceBs: positiveMoney.optional(),
  customUnitPriceUsd: positiveMoney.optional(),
});

export const paymentInputSchema = z.object({
  method: z.enum([
    'EFECTIVO',
    'BINANCE',
    'PAGO_MOVIL',
    'PUNTO_DE_VENTA',
    'CREDITO',
    'BIOPAGO',
  ]),
  currency: z.enum(['USD', 'BS']),
  amountOriginal: positiveMoney,
  reference: z.string().trim().max(120).optional(),
});

export const createSaleSchema = z.object({
  customerName: z.string().trim().max(160).optional(),
  customerDoc: z.string().trim().max(40).optional(),
  customerPhone: z.string().trim().max(40).optional(),
  discountUsd: nonNegativeMoney.default(0),
  applyWholesale: z.boolean().default(false),
  notes: z.string().trim().max(500).optional(),
  items: z.array(saleItemInputSchema).min(1, 'La venta debe tener al menos un producto'),
  payments: z.array(paymentInputSchema).min(1, 'La venta debe tener al menos un método de pago'),
});

export const listSalesSchema = z
  .object({
    limit: z.number().int().min(1).max(200).optional(),
    status: z.enum(['COMPLETED', 'VOIDED']).optional(),
  })
  .optional();

export const saleIdSchema = z.object({
  saleId: z.string().min(1),
});

export const voidSaleSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().trim().min(3).max(250),
});

export const generatePdfSchema = z.object({
  saleId: z.string().min(1),
  outputPath: z.string().trim().min(1).optional(),
  openAfterGenerate: z.boolean().optional(),
});

export const createCashClosingSchema = z.object({
  declaredCashUsd: nonNegativeMoney,
  declaredCashBs: nonNegativeMoney,
  notes: z.string().trim().max(500).optional(),
});

export const listLimitSchema = z
  .object({
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();

export const listInventoryLogsSchema = z
  .object({
    productId: z.string().min(1).optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();
