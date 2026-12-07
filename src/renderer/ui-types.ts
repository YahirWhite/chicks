import type {
  AppConfigDTO,
  PaymentCurrency,
  PaymentMethod,
  ProductDTO,
  SessionUser,
} from '../shared/types';

export type ViewId = 'pos' | 'inventory' | 'combos' | 'dashboard' | 'closing';

export interface UiProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  promoTag: string | null;
  isCombo: boolean;
  stock: number;
  costUsd: number | null;
  baseCostBcvUsd: number | null;
  baseCostBs: number | null;
  priceCurrency: 'BS_BCV' | 'USD';
  priceBs: number;
  priceUsd: number;
  wholesaleUsd: number | null;
  marginPercentBcv: number | null;
}

export interface CartItem extends UiProduct {
  qty: number;
}

export interface PaymentMethodMeta {
  id: PaymentMethod;
  label: string;
  currency: PaymentCurrency;
}

export interface PaymentLine {
  id: number;
  method: PaymentMethod;
  currency: PaymentCurrency;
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
  saleId: string;
  number: string;
  dateStr: string;
  tasaBcv: number;
  cashierName: string;
  items: CartItem[];
  totals: CheckoutTotals;
  payments: PaymentLine[];
}

export interface ExcelPreviewRow {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  costUsd: number;
  qty: number;
  sellPriceUsd: number;
}

export interface ShiftPaymentRow {
  id: PaymentMethod;
  method: string;
  txCount: number;
  amountUsd: number;
  amountBs: number;
  declaredUsd: string;
}

export function mapProductDtoToUi(dto: ProductDTO, tasaBcv: number): UiProduct {
  const safeBcv = tasaBcv > 0 ? tasaBcv : 1;
  const priceBs =
    dto.manualPriceBs != null
      ? dto.manualPriceBs
      : dto.manualPriceUsd != null
        ? Number((dto.manualPriceUsd * safeBcv).toFixed(2))
        : 0;
  const priceUsd =
    dto.priceCurrency === 'BS_BCV' && dto.manualPriceBs != null && tasaBcv > 0
      ? Number((dto.manualPriceBs / tasaBcv).toFixed(2))
      : dto.manualPriceUsd != null
        ? dto.manualPriceUsd
        : Number((priceBs / safeBcv).toFixed(2));

  return {
    id: dto.id,
    sku: dto.sku,
    name: dto.name,
    brand: dto.brand || (dto.isCombo ? 'Chiks Combos' : 'Chiks'),
    category: dto.category || (dto.isCombo ? 'Combos' : 'General'),
    promoTag: dto.promoTag,
    isCombo: dto.isCombo,
    stock: dto.stock,
    costUsd: dto.realCostUsd,
    baseCostBcvUsd: dto.pricing?.baseCostBcvUsd ?? null,
    baseCostBs: dto.pricing?.baseCostBs ?? null,
    priceCurrency: dto.priceCurrency,
    priceBs,
    priceUsd,
    wholesaleUsd: dto.wholesalePriceUsd,
    marginPercentBcv: dto.pricing?.marginPercentBcv ?? null,
  };
}

export type { AppConfigDTO, SessionUser };
