import type {
  BrandDistributionItem,
  ExcelImportRow,
  ExcelSheetName,
  PaymentMethodMeta,
  Product,
  SalesEvolutionPoint,
  ShiftPaymentRow,
  UserSession,
} from '../types';

export const SYSTEM_USERS: UserSession[] = [
  { role: 'ADMIN', name: 'Yahir', title: 'Gerencia · Control Total' },
  { role: 'CAJERO', name: 'Sofía', title: 'Caja 01 · Facturación' },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'p1',
    sku: 'CHK-0014',
    name: 'Labial Matte Velvet Ruby',
    brand: 'Mombray',
    category: 'Labiales',
    stock: 18,
    costUsd: 7.20,
    baseCurrency: 'USD',
    priceUsd: 14.00,
    wholesaleUsd: 11.90,
    promoTag: 'Mayor 3+ uds',
  },
  {
    id: 'p2',
    sku: 'CHK-0082',
    name: 'Base Líquida Fit Me #220',
    brand: 'Tiffany',
    category: 'Rostro',
    stock: 2,
    costUsd: 10.50,
    baseCurrency: 'USD',
    priceUsd: 18.50,
    wholesaleUsd: 15.80,
    promoTag: null,
  },
  {
    id: 'p3',
    sku: 'CHK-0105',
    name: 'Polvo Compacto Translúcido',
    brand: 'Maxglow',
    category: 'Rostro',
    stock: 14,
    costUsd: 8.80,
    baseCurrency: 'USD',
    priceUsd: 16.00,
    wholesaleUsd: 13.60,
    promoTag: 'Promo $13.60',
  },
  {
    id: 'p4',
    sku: 'CHK-0119',
    name: 'Máscara Lash Sensational',
    brand: 'Mombray',
    category: 'Ojos',
    stock: 9,
    costUsd: 6.40,
    baseCurrency: 'USD',
    priceUsd: 12.50,
    wholesaleUsd: 10.60,
    promoTag: null,
  },
  {
    id: 'p5',
    sku: 'CHK-0142',
    name: 'Sérum Niacinamida 10% + Zinc',
    brand: 'Maxglow',
    category: 'Skincare',
    stock: 1,
    costUsd: 8.10,
    baseCurrency: 'USD',
    priceUsd: 15.80,
    wholesaleUsd: 13.40,
    promoTag: null,
  },
  {
    id: 'p6',
    sku: 'CHK-0168',
    name: 'Paleta Sombras Nude Gold 12T',
    brand: 'Tiffany',
    category: 'Ojos',
    stock: 7,
    costUsd: 12.00,
    baseCurrency: 'USD',
    priceUsd: 24.00,
    wholesaleUsd: 20.40,
    promoTag: 'Promo $20.40',
  },
  {
    id: 'p7',
    sku: 'CHK-0193',
    name: 'Delineador Líquido Waterproof',
    brand: 'Mombray',
    category: 'Ojos',
    stock: 22,
    costUsd: 4.50,
    baseCurrency: 'USD',
    priceUsd: 9.50,
    wholesaleUsd: 8.10,
    promoTag: 'Mayor 3+ uds',
  },
  {
    id: 'p8',
    sku: 'CHK-0210',
    name: 'Primer Hidratante Silk Touch',
    brand: 'Tiffany',
    category: 'Rostro',
    stock: 11,
    costUsd: 9.20,
    baseCurrency: 'USD',
    priceUsd: 17.50,
    wholesaleUsd: 14.90,
    promoTag: null,
  },
  {
    id: 'p9',
    sku: 'CHK-0234',
    name: 'Brillo Labial Gloss Cristal',
    brand: 'Maxglow',
    category: 'Labiales',
    stock: 2,
    costUsd: 5.90,
    baseCurrency: 'USD',
    priceUsd: 11.80,
    wholesaleUsd: 10.00,
    promoTag: null,
  },
  {
    id: 'p10',
    sku: 'CHK-0251',
    name: 'Agua Micelar Bifásica 400ml',
    brand: 'Tiffany',
    category: 'Skincare',
    stock: 16,
    costUsd: 6.00,
    baseCurrency: 'USD',
    priceUsd: 11.50,
    wholesaleUsd: 9.80,
    promoTag: null,
  },
  {
    id: 'p11',
    sku: 'CMB-0001',
    name: 'Combo Glow La Candelaria',
    brand: 'Chiks Combos',
    category: 'Combos',
    stock: 6,
    costUsd: 21.50,
    baseCurrency: 'USD',
    priceUsd: 38.00,
    wholesaleUsd: 34.00,
    promoTag: 'Combo Ahorro',
  },
  {
    id: 'p12',
    sku: 'CHK-0278',
    name: 'Corrector Alta Cobertura #03',
    brand: 'Mombray',
    category: 'Rostro',
    stock: 19,
    costUsd: 3.80,
    baseCurrency: 'USD',
    priceUsd: 7.50,
    wholesaleUsd: 6.40,
    promoTag: null,
  },
];

export const INITIAL_EXCEL_SHEETS: Record<ExcelSheetName, ExcelImportRow[]> = {
  Mombray: [
    { id: 'm1', sku: 'MOM-101', name: 'Labial Líquido Matte #04 Terracota', category: 'Labiales', costUsd: 4.80, qty: 24, sellPriceUsd: 9.50 },
    { id: 'm2', sku: 'MOM-102', name: 'Delineador Plumón Ultra Black', category: 'Ojos', costUsd: 3.40, qty: 30, sellPriceUsd: 7.00 },
    { id: 'm3', sku: 'MOM-103', name: 'Máscara Volumen Extremo 12ml', category: 'Ojos', costUsd: 5.20, qty: 18, sellPriceUsd: 10.50 },
  ],
  Tiffany: [
    { id: 't1', sku: 'TIF-201', name: 'Base Cobertura Total Porcelain #110', category: 'Rostro', costUsd: 9.60, qty: 15, sellPriceUsd: 18.00 },
    { id: 't2', sku: 'TIF-202', name: 'Polvo Suelto Banana Baking 30g', category: 'Rostro', costUsd: 7.10, qty: 20, sellPriceUsd: 14.00 },
    { id: 't3', sku: 'TIF-203', name: 'Primer Poros Invisibles Silk', category: 'Rostro', costUsd: 8.30, qty: 12, sellPriceUsd: 16.50 },
  ],
  Maxglow: [
    { id: 'x1', sku: 'MAX-301', name: 'Iluminador Líquido Champagne Drop', category: 'Rostro', costUsd: 6.50, qty: 16, sellPriceUsd: 13.00 },
    { id: 'x2', sku: 'MAX-302', name: 'Sérum Vitamina C + Ácido Hialurónico', category: 'Skincare', costUsd: 7.80, qty: 14, sellPriceUsd: 15.50 },
    { id: 'x3', sku: 'MAX-303', name: 'Brillo Labial Voluminizador Gold', category: 'Labiales', costUsd: 4.10, qty: 28, sellPriceUsd: 8.50 },
  ],
};

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  { id: 'Efectivo', label: 'Efectivo ($)', currency: 'USD' },
  { id: 'Binance', label: 'Binance (USDT)', currency: 'USD' },
  { id: 'Pago Móvil', label: 'Pago Móvil (Bs.)', currency: 'BS' },
  { id: 'Punto', label: 'Punto de Venta (Bs.)', currency: 'BS' },
  { id: 'Biopago', label: 'Biopago BDV (Bs.)', currency: 'BS' },
  { id: 'Crédito', label: 'Crédito / Cashea ($)', currency: 'USD' },
];

export const INITIAL_SHIFT_PAYMENTS: ShiftPaymentRow[] = [
  { id: 'Efectivo', method: 'Efectivo ($)', txCount: 14, amountUsd: 485.00, amountBs: 22698.00, declaredUsd: '485.00' },
  { id: 'Binance', method: 'Binance (USDT)', txCount: 8, amountUsd: 312.50, amountBs: 14625.00, declaredUsd: '312.50' },
  { id: 'Pago Móvil', method: 'Pago Móvil (Bs.)', txCount: 19, amountUsd: 420.00, amountBs: 19656.00, declaredUsd: '420.00' },
  { id: 'Punto', method: 'Punto de Venta (Bs.)', txCount: 11, amountUsd: 295.00, amountBs: 13806.00, declaredUsd: '295.00' },
  { id: 'Crédito', method: 'Crédito / Cashea', txCount: 4, amountUsd: 180.00, amountBs: 8424.00, declaredUsd: '180.00' },
  { id: 'Biopago', method: 'Biopago BDV (Bs.)', txCount: 6, amountUsd: 150.00, amountBs: 7020.00, declaredUsd: '150.00' },
];

export const INITIAL_SALES_EVOLUTION: SalesEvolutionPoint[] = [
  { day: 'Lun', usd: 1120, profit: 420 },
  { day: 'Mar', usd: 1340, profit: 510 },
  { day: 'Mié', usd: 980, profit: 365 },
  { day: 'Jue', usd: 1590, profit: 605 },
  { day: 'Vie', usd: 2140, profit: 830 },
  { day: 'Sáb', usd: 2480, profit: 960 },
  { day: 'Hoy', usd: 1842.5, profit: 715 },
];

export const INITIAL_SALES_BY_BRAND: BrandDistributionItem[] = [
  { name: 'Mombray', share: 38, amountUsd: 4365.00, strokeClass: 'stroke-primary' },
  { name: 'Tiffany', share: 29, amountUsd: 3332.00, strokeClass: 'stroke-primary-hover' },
  { name: 'Maxglow', share: 21, amountUsd: 2412.00, strokeClass: 'stroke-on-surface' },
  { name: 'Combos Chiks', share: 12, amountUsd: 1383.50, strokeClass: 'stroke-on-surface-muted' },
];

export const formatBs = (val: number): string => {
  return (
    'Bs. ' +
    Number(val || 0).toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
};

export const formatUsd = (val: number): string => {
  return (
    '$ ' +
    Number(val || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
};
