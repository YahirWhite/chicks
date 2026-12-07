import type { ExcelPreviewRow, PaymentMethodMeta } from '../ui-types';

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  { id: 'EFECTIVO', label: 'Efectivo ($)', currency: 'USD' },
  { id: 'BINANCE', label: 'Binance (USDT)', currency: 'USD' },
  { id: 'PAGO_MOVIL', label: 'Pago Móvil (Bs.)', currency: 'BS' },
  { id: 'PUNTO_DE_VENTA', label: 'Punto de Venta (Bs.)', currency: 'BS' },
  { id: 'BIOPAGO', label: 'Biopago BDV (Bs.)', currency: 'BS' },
  { id: 'CREDITO', label: 'Crédito / Cashea ($)', currency: 'USD' },
];

export const DEFAULT_EXCEL_TEMPLATE_SHEETS: Record<string, ExcelPreviewRow[]> = {
  Mombray: [
    { id: 'm1', sku: 'MOM-101', name: 'Labial Líquido Matte #04 Terracota', brand: 'Mombray', category: 'Labiales', costUsd: 4.8, qty: 24, sellPriceUsd: 9.5 },
    { id: 'm2', sku: 'MOM-102', name: 'Delineador Plumón Ultra Black', brand: 'Mombray', category: 'Ojos', costUsd: 3.4, qty: 30, sellPriceUsd: 7.0 },
    { id: 'm3', sku: 'MOM-103', name: 'Máscara Volumen Extremo 12ml', brand: 'Mombray', category: 'Ojos', costUsd: 5.2, qty: 18, sellPriceUsd: 10.5 },
  ],
  Tiffany: [
    { id: 't1', sku: 'TIF-201', name: 'Base Cobertura Total Porcelain #110', brand: 'Tiffany', category: 'Rostro', costUsd: 9.6, qty: 15, sellPriceUsd: 18.0 },
    { id: 't2', sku: 'TIF-202', name: 'Polvo Suelto Banana Baking 30g', brand: 'Tiffany', category: 'Rostro', costUsd: 7.1, qty: 20, sellPriceUsd: 14.0 },
    { id: 't3', sku: 'TIF-203', name: 'Primer Poros Invisibles Silk', brand: 'Tiffany', category: 'Rostro', costUsd: 8.3, qty: 12, sellPriceUsd: 16.5 },
  ],
  Maxglow: [
    { id: 'x1', sku: 'MAX-301', name: 'Iluminador Líquido Champagne Drop', brand: 'Maxglow', category: 'Rostro', costUsd: 6.5, qty: 16, sellPriceUsd: 13.0 },
    { id: 'x2', sku: 'MAX-302', name: 'Sérum Vitamina C + Ácido Hialurónico', brand: 'Maxglow', category: 'Skincare', costUsd: 7.8, qty: 14, sellPriceUsd: 15.5 },
    { id: 'x3', sku: 'MAX-303', name: 'Brillo Labial Voluminizador Gold', brand: 'Maxglow', category: 'Labiales', costUsd: 4.1, qty: 28, sellPriceUsd: 8.5 },
  ],
};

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
