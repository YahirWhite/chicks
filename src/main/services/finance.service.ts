import Decimal from 'decimal.js';
import type { PriceCurrency, ProductPricingPreview } from '../../shared/types';

Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
});

/**
 * Precisión exacta a 2 decimales sin redondeos especiales a 0.50 ni al entero superior.
 */
export function toExact2(value: Decimal.Value): number {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function toDecimal(value: Decimal.Value): Decimal {
  return new Decimal(value);
}

/**
 * Costo base BCV = (costo_divisa * tasa_paralela) / tasa_bcv
 */
export function calculateBaseCostBcvUsd(
  realCostUsd: Decimal.Value,
  parallelRate: Decimal.Value,
  bcvRate: Decimal.Value,
): number {
  const bcv = new Decimal(bcvRate);
  if (bcv.lte(0)) {
    throw new Error('La tasa BCV debe ser mayor que 0 para calcular el costo base BCV.');
  }
  const result = new Decimal(realCostUsd).mul(parallelRate).div(bcv);
  return toExact2(result);
}

/**
 * Costo de reposición en Bolívares = costo_divisa * tasa_paralela
 */
export function calculateBaseCostBs(
  realCostUsd: Decimal.Value,
  parallelRate: Decimal.Value,
): number {
  return toExact2(new Decimal(realCostUsd).mul(parallelRate));
}

export function convertUsdToBs(amountUsd: Decimal.Value, rate: Decimal.Value): number {
  return toExact2(new Decimal(amountUsd).mul(rate));
}

export function convertBsToUsd(amountBs: Decimal.Value, rate: Decimal.Value): number {
  const r = new Decimal(rate);
  if (r.lte(0)) {
    throw new Error('La tasa de cambio debe ser mayor que 0.');
  }
  return toExact2(new Decimal(amountBs).div(r));
}

/**
 * Calcula vista previa de costos indexados y ganancia neta en tiempo real.
 * NO calcula precios automáticos: solo evalúa el precio manual suministrado por el admin.
 */
export function previewProductPricing(params: {
  realCostUsd: number;
  bcvRate: number;
  parallelRate: number;
  priceCurrency?: PriceCurrency;
  manualPriceBs?: number | null;
  manualPriceUsd?: number | null;
}): ProductPricingPreview {
  const { realCostUsd, bcvRate, parallelRate } = params;
  const priceCurrency: PriceCurrency = params.priceCurrency ?? 'BS_BCV';

  const baseCostBcvUsd = bcvRate > 0 ? calculateBaseCostBcvUsd(realCostUsd, parallelRate, bcvRate) : 0;
  const baseCostBs = calculateBaseCostBs(realCostUsd, parallelRate);

  let salePriceBs: number | null = null;
  let salePriceUsdBcv: number | null = null;
  let salePriceUsdReal: number | null = null;

  if (priceCurrency === 'BS_BCV' && params.manualPriceBs != null && params.manualPriceBs > 0) {
    salePriceBs = toExact2(params.manualPriceBs);
    salePriceUsdBcv = bcvRate > 0 ? convertBsToUsd(salePriceBs, bcvRate) : null;
    salePriceUsdReal = parallelRate > 0 ? convertBsToUsd(salePriceBs, parallelRate) : null;
  } else if (params.manualPriceUsd != null && params.manualPriceUsd > 0) {
    salePriceUsdBcv = toExact2(params.manualPriceUsd);
    salePriceBs = bcvRate > 0 ? convertUsdToBs(salePriceUsdBcv, bcvRate) : null;
    salePriceUsdReal =
      salePriceBs != null && parallelRate > 0 ? convertBsToUsd(salePriceBs, parallelRate) : null;
  } else if (params.manualPriceBs != null && params.manualPriceBs > 0) {
    salePriceBs = toExact2(params.manualPriceBs);
    salePriceUsdBcv = bcvRate > 0 ? convertBsToUsd(salePriceBs, bcvRate) : null;
    salePriceUsdReal = parallelRate > 0 ? convertBsToUsd(salePriceBs, parallelRate) : null;
  }

  const netProfitBs =
    salePriceBs != null ? toExact2(new Decimal(salePriceBs).sub(baseCostBs)) : null;
  const netProfitBcvUsd =
    salePriceUsdBcv != null ? toExact2(new Decimal(salePriceUsdBcv).sub(baseCostBcvUsd)) : null;
  const netProfitRealUsd =
    salePriceUsdReal != null ? toExact2(new Decimal(salePriceUsdReal).sub(realCostUsd)) : null;
  const marginPercentBcv =
    salePriceUsdBcv != null && salePriceUsdBcv > 0 && netProfitBcvUsd != null
      ? toExact2(new Decimal(netProfitBcvUsd).div(salePriceUsdBcv).mul(100))
      : null;

  return {
    realCostUsd: toExact2(realCostUsd),
    bcvRate: toExact2(bcvRate),
    parallelRate: toExact2(parallelRate),
    baseCostBcvUsd,
    baseCostBs,
    salePriceBs,
    salePriceUsdBcv,
    salePriceUsdReal,
    netProfitBs,
    netProfitBcvUsd,
    netProfitRealUsd,
    marginPercentBcv,
  };
}
