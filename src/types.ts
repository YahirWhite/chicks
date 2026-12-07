export type UserRole = 'ADMIN' | 'CAJERO';

export type ViewId = 'pos' | 'inventory' | 'combos' | 'dashboard' | 'closing';

export interface UserSession {
  name: string;
  role: UserRole;
  title: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  stock: number;
  costUsd: number;
  baseCurrency: 'USD' | 'BS';
  priceUsd: number;
  wholesaleUsd?: number;
  promoTag?: string | null;
}

export interface CartItem extends Product {
  qty: number;
}

export type PaymentMethodId =
  | 'Efectivo'
  | 'Binance'
  | 'Pago Móvil'
  | 'Punto'
  | 'Biopago'
  | 'Crédito';

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  label: string;
  currency: 'USD' | 'BS';
}

export interface PaymentLine {
  id: number;
  method: PaymentMethodId;
  amount: string;
  reference: string;
}

export interface CheckoutTotals {
  subtotalUsd: number;
  discountUsd: number;
  ivaUsd: number;
  totalUsd: number;
  totalBs: number;
}

export interface InvoiceRecord {
  number: string;
  dateStr: string;
  tasaBcv: number;
  cashierName: string;
  items: CartItem[];
  totals: CheckoutTotals;
  payments: PaymentLine[];
}

export interface ExcelImportRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  costUsd: number;
  qty: number;
  sellPriceUsd: number;
}

export type ExcelSheetName = 'Mombray' | 'Tiffany' | 'Maxglow';

export interface ShiftPaymentRow {
  id: PaymentMethodId;
  method: string;
  txCount: number;
  amountUsd: number;
  amountBs: number;
  declaredUsd: string;
}

export interface SalesEvolutionPoint {
  day: string;
  usd: number;
  profit: number;
}

export interface BrandDistributionItem {
  name: string;
  share: number;
  amountUsd: number;
  strokeClass: string;
}
