import { useMemo, useState } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import type { InventoryValuationReport } from '../../shared/types';
import type { UiProduct } from '../ui-types';
import { formatBs, formatUsd } from '../utils/formatters';

interface InventoryViewProps {
  products: UiProduct[];
  tasaBcv: number;
  tasaParalela: number;
  valuation: InventoryValuationReport | null;
  onOpenExcelModal: () => void;
  onOpenNewProductModal: () => void;
}

export function InventoryView({
  products,
  tasaBcv,
  tasaParalela,
  valuation,
  onOpenExcelModal,
  onOpenNewProductModal,
}: InventoryViewProps) {
  const [filter, setFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('Todas');

  const brands = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.brand)));
    return ['Todas', ...unique];
  }, [products]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return products.filter((p) => {
      const matchBrand = brandFilter === 'Todas' || p.brand === brandFilter;
      const matchQuery =
        !q ||
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      return matchBrand && matchQuery;
    });
  }, [products, filter, brandFilter]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-semibold text-on-surface tracking-tight">
            Inventario y Valorización
          </h1>
          <p className="text-xs text-on-surface-muted tabular-nums mt-0.5">
            {rows.length} SKUs activos · BCV {tasaBcv.toFixed(2)} Bs/$ · Paralela{' '}
            {tasaParalela.toFixed(2)} Bs/$
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenExcelModal}
            className="inline-flex items-center gap-2 rounded border border-border-subtle bg-surface px-4 py-2.5 text-[13px] font-semibold text-on-surface transition-colors duration-100 hover:bg-surface-elevated whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Importar Excel</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewProductModal}
            className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2.5 text-[13px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Nueva Mercancía</span>
          </button>
        </div>
      </div>

      {/* 3 Métricas de Valorización de Inventario en USD */}
      {valuation && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <article className="rounded-md border border-border-subtle bg-surface p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Inventario a Costo Real Pagado (USD)
            </div>
            <div className="font-headline text-2xl font-semibold text-on-surface tabular-nums mt-2">
              {formatUsd(valuation.realPaidCostUsd)}
            </div>
            <div className="text-xs text-on-surface-muted tabular-nums mt-1">
              {valuation.totalUnitsInStock.toLocaleString('en-US')} unidades físicas activas
            </div>
          </article>

          <article className="rounded-md border border-border-subtle bg-surface p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Inventario a Costo Base BCV (USD)
            </div>
            <div className="font-headline text-2xl font-semibold text-on-surface tabular-nums mt-2">
              {formatUsd(valuation.bcvBaseCostUsd)}
            </div>
            <div className="text-xs text-on-surface-muted tabular-nums mt-1">
              Indexado: (Costo × {valuation.parallelRate.toFixed(2)}) / {valuation.bcvRate.toFixed(2)}
            </div>
          </article>

          <article className="rounded-md border border-primary/50 bg-surface p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-primary">
              Inventario a Venta Proyectada (USD)
            </div>
            <div className="font-headline text-2xl font-semibold text-primary tabular-nums mt-2">
              {formatUsd(valuation.projectedSaleValueUsd)}
            </div>
            <div className="text-xs text-success tabular-nums mt-1">
              Ganancia est. s/BCV: {formatUsd(valuation.projectedProfitOverBcvUsd)}
            </div>
          </article>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative flex items-center w-full max-w-md">
          <Search
            className="pointer-events-none absolute left-3 w-4 h-4 text-on-surface-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar inventario por SKU, producto o marca..."
            className="w-full rounded border border-border-subtle bg-surface py-2 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {brands.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBrandFilter(b)}
              className={`rounded px-3 py-1.5 text-[11px] font-medium transition-colors duration-100 whitespace-nowrap ${
                brandFilter === b
                  ? 'bg-primary text-on-primary font-semibold'
                  : 'border border-border-subtle bg-surface text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-md border border-border-subtle bg-surface">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle bg-surface">
              <th scope="col" className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                SKU
              </th>
              <th scope="col" className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Producto
              </th>
              <th scope="col" className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Marca
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Stock
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Costo Divisa
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Costo Base BCV
              </th>
              <th scope="col" className="px-4 py-3 text-center text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Moneda Base
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Precio Detal
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
                Margen BCV
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-on-surface-muted">
                  No hay productos que coincidan con el filtro seleccionado.
                </td>
              </tr>
            ) : (
              rows.map((p) => {
                const costUsd = p.costUsd ?? 0;
                const costBcvUsd =
                  p.baseCostBcvUsd ??
                  (tasaBcv > 0 ? Number(((costUsd * tasaParalela) / tasaBcv).toFixed(2)) : 0);
                const marginPct =
                  p.marginPercentBcv ??
                  (p.priceUsd > 0 ? ((p.priceUsd - costBcvUsd) / p.priceUsd) * 100 : 0);
                const lowStock = p.stock < 3;
                return (
                  <tr
                    key={p.id}
                    className="transition-colors duration-100 hover:bg-surface-elevated"
                  >
                    <td className="px-4 py-3 font-mono text-[13px] font-medium text-on-surface-muted tabular-nums whitespace-nowrap">
                      {p.sku}
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-muted whitespace-nowrap">
                      {p.brand}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                        lowStock ? 'text-danger font-semibold' : 'text-on-surface'
                      }`}
                    >
                      {p.stock}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-on-surface tabular-nums whitespace-nowrap">
                      {formatUsd(costUsd)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                      {formatUsd(costBcvUsd)}
                      <span className="block text-[11px]">{formatBs(costUsd * tasaParalela)}</span>
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-[11px] font-medium text-on-surface-muted whitespace-nowrap">
                      {p.priceCurrency}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-on-surface font-semibold tabular-nums whitespace-nowrap">
                      {formatUsd(p.priceUsd)}
                      <span className="block text-[11px] text-primary">
                        {formatBs(p.priceBs)}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        marginPct >= 0 ? 'text-primary' : 'text-danger'
                      }`}
                    >
                      {marginPct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
