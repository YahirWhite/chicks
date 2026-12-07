import { useState } from 'react';
import { formatBs, formatUsd } from '../data/initialData';
import type { BrandDistributionItem, Product, SalesEvolutionPoint } from '../types';

interface AnalyticsViewProps {
  products: Product[];
  tasaBcv: number;
  salesEvolution: SalesEvolutionPoint[];
  brandDistribution: BrandDistributionItem[];
}

export function AnalyticsView({
  products,
  tasaBcv,
  salesEvolution,
  brandDistribution,
}: AnalyticsViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const totalCostUsd = products.reduce((s, p) => s + p.costUsd * p.stock, 0);
  const totalRetailUsd = products.reduce((s, p) => s + p.priceUsd * p.stock, 0);
  const totalUnits = products.reduce((s, p) => s + p.stock, 0);
  const projectedMarginPct =
    totalRetailUsd > 0 ? ((totalRetailUsd - totalCostUsd) / totalRetailUsd) * 100 : 0;

  const weeklySalesUsd = salesEvolution.reduce((s, d) => s + d.usd, 0);
  const weeklyProfitUsd = salesEvolution.reduce((s, d) => s + d.profit, 0);

  const totalBrandUsd = brandDistribution.reduce((s, b) => s + b.amountUsd, 0);

  const kpis = [
    {
      label: 'Inventario Restante (Costo Real)',
      value: formatUsd(totalCostUsd),
      sub: `${totalUnits.toLocaleString('en-US')} unidades en stock activo`,
      delta: '+3.1%',
      deltaClass: 'text-primary',
    },
    {
      label: 'Costo Base BCV (Valorizado)',
      value: formatBs(totalCostUsd * tasaBcv),
      sub: `Calculado a Tasa BCV ${tasaBcv.toFixed(2)}`,
      delta: 'BCV Live',
      deltaClass: 'text-on-surface-muted',
    },
    {
      label: 'Venta Proyectada (Detal)',
      value: formatUsd(totalRetailUsd),
      sub: formatBs(totalRetailUsd * tasaBcv),
      delta: `+${projectedMarginPct.toFixed(1)}% Margen`,
      deltaClass: 'text-primary',
    },
    {
      label: 'Ganancia Neta (Semana)',
      value: formatUsd(weeklyProfitUsd),
      sub: `Ventas semana: ${formatUsd(weeklySalesUsd)}`,
      delta: '+12.4%',
      deltaClass: 'text-success',
    },
  ];

  const maxSale = Math.max(1, ...salesEvolution.map((d) => d.usd));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-2xl font-semibold text-on-surface tracking-tight">
          Panel Ejecutivo de Analítica
        </h1>
        <p className="text-xs text-on-surface-muted mt-0.5">
          Valorización en tiempo real del inventario restante, base BCV, venta proyectada y rentabilidad neta.
        </p>
      </div>

      {/* Fila superior: 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <article
            key={kpi.label}
            className="rounded-md border border-border-subtle bg-surface p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                {kpi.label}
              </span>
              <span
                className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${kpi.deltaClass}`}
              >
                {kpi.delta}
              </span>
            </div>
            <div className="font-headline text-2xl font-semibold text-on-surface tabular-nums">
              {kpi.value}
            </div>
            <div className="text-xs text-on-surface-muted tabular-nums mt-1">
              {kpi.sub}
            </div>
          </article>
        ))}
      </div>

      {/* Fila inferior: Gráfico de barras agrupadas + Gráfico circular */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Ventas vs. Ganancia Neta */}
        <section className="lg:col-span-7 rounded-md border border-border-subtle bg-surface p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                Ventas vs. Ganancia Neta
              </h2>
              <p className="text-xs text-on-surface-muted">Últimos 7 días (USD)</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] tabular-nums">
              <span className="text-on-surface-muted">
                Ventas:{' '}
                <strong className="text-on-surface font-mono">
                  {formatUsd(weeklySalesUsd)}
                </strong>
              </span>
              <span className="text-on-surface-muted">
                Ganancia:{' '}
                <strong className="text-primary font-mono">
                  {formatUsd(weeklyProfitUsd)}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-60 pt-6 border-b border-border-subtle pb-3">
            {salesEvolution.map((item, idx) => {
              const saleH = Math.max(8, Math.round((item.usd / maxSale) * 100));
              const profitH = Math.max(5, Math.round((item.profit / maxSale) * 100));
              const isToday = idx === salesEvolution.length - 1;
              const isHovered = hoveredDay === item.day;
              return (
                <div
                  key={item.day}
                  onMouseEnter={() => setHoveredDay(item.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex flex-col items-center justify-end h-full gap-2 cursor-default"
                >
                  <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                    {isHovered
                      ? `+$${Math.round(item.profit)}`
                      : `$${Math.round(item.usd)}`}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end justify-center gap-1">
                    <div
                      style={{ height: `${saleH}%` }}
                      title={`${item.day}: Ventas ${formatUsd(item.usd)}`}
                      className={`w-3.5 sm:w-4 rounded-t transition-opacity duration-100 ${
                        isToday ? 'bg-on-surface' : 'bg-on-surface-muted'
                      } ${isHovered ? 'opacity-100' : 'opacity-90'}`}
                    />
                    <div
                      style={{ height: `${profitH}%` }}
                      title={`${item.day}: Ganancia ${formatUsd(item.profit)}`}
                      className="w-3.5 sm:w-4 rounded-t bg-primary"
                    />
                  </div>
                  <span
                    className={`text-[11px] ${
                      isToday
                        ? 'text-primary font-semibold'
                        : 'text-on-surface-muted'
                    }`}
                  >
                    {item.day}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Distribución por Marca */}
        <section className="lg:col-span-5 rounded-md border border-border-subtle bg-surface p-6 flex flex-col justify-between">
          <div className="mb-4">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Distribución por Marca
            </h2>
            <p className="text-xs text-on-surface-muted">
              Mombray · Tiffany · Maxglow · Combos
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <div className="relative h-44 w-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                {brandDistribution.map((seg) => {
                  const dash = (seg.share / 100) * circumference;
                  const offset = -(cumulativePct / 100) * circumference;
                  cumulativePct += seg.share;
                  return (
                    <circle
                      key={seg.name}
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="transparent"
                      strokeWidth="12"
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                      className={seg.strokeClass}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] text-on-surface-muted">Total</span>
                <span className="font-headline text-[15px] font-semibold text-on-surface tabular-nums">
                  $ {(totalBrandUsd / 1000).toFixed(2)}K
                </span>
              </div>
            </div>

            <div className="flex-1 w-full flex flex-col gap-3">
              {brandDistribution.map((seg) => (
                <div
                  key={seg.name}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-on-surface font-medium">{seg.name}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-on-surface-muted font-mono">
                      {formatUsd(seg.amountUsd)}
                    </span>
                    <span className="font-mono text-primary font-semibold w-10 text-right">
                      {seg.share}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
