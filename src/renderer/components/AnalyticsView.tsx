import { useState } from 'react';
import type { AnalyticsDashboardDTO } from '../../shared/types';
import { formatBs, formatUsd } from '../utils/formatters';

interface AnalyticsViewProps {
  dashboard: AnalyticsDashboardDTO | null;
  tasaBcv: number;
}

const STROKE_CLASSES = [
  'stroke-primary',
  'stroke-primary-hover',
  'stroke-on-surface',
  'stroke-on-surface-muted',
  'stroke-success',
];

export function AnalyticsView({ dashboard, tasaBcv }: AnalyticsViewProps) {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  if (!dashboard) {
    return (
      <div className="rounded-md border border-border-subtle bg-surface p-10 text-center text-sm text-on-surface-muted">
        Cargando métricas en tiempo real desde SQLite...
      </div>
    );
  }

  const { valuation, weeklySalesUsd, weeklyProfitUsd, salesEvolution, brandDistribution } =
    dashboard;

  const projectedMarginPct =
    valuation.projectedSaleValueUsd > 0
      ? ((valuation.projectedSaleValueUsd - valuation.bcvBaseCostUsd) /
          valuation.projectedSaleValueUsd) *
        100
      : 0;

  const totalBrandUsd = brandDistribution.reduce((s, b) => s + b.amountUsd, 0);

  const kpis = [
    {
      label: 'Inventario (Costo Real Pagado)',
      value: formatUsd(valuation.realPaidCostUsd),
      sub: `${valuation.totalUnitsInStock.toLocaleString('en-US')} unidades en stock activo`,
      delta: `${valuation.totalActiveSkus} SKUs`,
      deltaClass: 'text-primary',
    },
    {
      label: 'Inventario (Costo Base BCV USD)',
      value: formatUsd(valuation.bcvBaseCostUsd),
      sub: `BCV ${valuation.bcvRate.toFixed(2)} · Par. ${valuation.parallelRate.toFixed(2)}`,
      delta: 'Indexado',
      deltaClass: 'text-on-surface-muted',
    },
    {
      label: 'Venta Proyectada (USD)',
      value: formatUsd(valuation.projectedSaleValueUsd),
      sub: formatBs(valuation.projectedSaleValueUsd * tasaBcv),
      delta: `+${projectedMarginPct.toFixed(1)}% Margen`,
      deltaClass: 'text-primary',
    },
    {
      label: 'Ganancia Neta (7 días)',
      value: formatUsd(weeklyProfitUsd),
      sub: `Ventas 7 días: ${formatUsd(weeklySalesUsd)}`,
      delta: 'SQLite Live',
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
          Valorización en tiempo real del inventario en 3 métricas, ventas semanales y rentabilidad neta desde SQLite.
        </p>
      </div>

      {/* Fila superior: 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <article key={kpi.label} className="rounded-md border border-border-subtle bg-surface p-5">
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
            <div className="text-xs text-on-surface-muted tabular-nums mt-1">{kpi.sub}</div>
          </article>
        ))}
      </div>

      {/* Fila inferior: Gráfico de barras agrupadas + Gráfico circular */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
                <strong className="text-on-surface font-mono">{formatUsd(weeklySalesUsd)}</strong>
              </span>
              <span className="text-on-surface-muted">
                Ganancia:{' '}
                <strong className="text-primary font-mono">{formatUsd(weeklyProfitUsd)}</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-60 pt-6 border-b border-border-subtle pb-3">
            {salesEvolution.map((item, idx) => {
              const saleH = item.usd > 0 ? Math.max(8, Math.round((item.usd / maxSale) * 100)) : 4;
              const profitH =
                item.profit > 0 ? Math.max(5, Math.round((item.profit / maxSale) * 100)) : 2;
              const isToday = idx === salesEvolution.length - 1;
              const isHovered = hoveredDay === item.day;
              return (
                <div
                  key={`${item.day}-${idx}`}
                  onMouseEnter={() => setHoveredDay(item.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex flex-col items-center justify-end h-full gap-2 cursor-default"
                >
                  <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                    {isHovered ? `+$${item.profit.toFixed(0)}` : `$${item.usd.toFixed(0)}`}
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
                      isToday ? 'text-primary font-semibold' : 'text-on-surface-muted'
                    }`}
                  >
                    {item.day}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-md border border-border-subtle bg-surface p-6 flex flex-col justify-between">
          <div className="mb-4">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Distribución por Marca
            </h2>
            <p className="text-xs text-on-surface-muted">Mombray · Tiffany · Maxglow · Combos</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
            <div className="relative h-44 w-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                {brandDistribution.map((seg, idx) => {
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
                      className={STROKE_CLASSES[idx % STROKE_CLASSES.length]}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] text-on-surface-muted">Total</span>
                <span className="font-headline text-[15px] font-semibold text-on-surface tabular-nums">
                  {totalBrandUsd >= 1000
                    ? `$ ${(totalBrandUsd / 1000).toFixed(2)}K`
                    : formatUsd(totalBrandUsd)}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full flex flex-col gap-3">
              {brandDistribution.length === 0 ? (
                <p className="text-xs text-on-surface-muted">Sin datos de marcas aún.</p>
              ) : (
                brandDistribution.map((seg) => (
                  <div key={seg.name} className="flex items-center justify-between text-xs">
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
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
