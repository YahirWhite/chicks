import { useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { formatBs, formatUsd } from '../data/initialData';
import type { PaymentMethodId, ShiftPaymentRow } from '../types';

interface CashClosingViewProps {
  tasaBcv: number;
  cashierName: string;
  rows: ShiftPaymentRow[];
  onUpdateDeclared: (id: PaymentMethodId, value: string) => void;
}

export function CashClosingView({
  tasaBcv,
  cashierName,
  rows,
  onUpdateDeclared,
}: CashClosingViewProps) {
  const [notes, setNotes] = useState(
    'Entrega de fondo de caja completo y lotes de punto de venta cerrados.'
  );
  const [exportStatus, setExportStatus] = useState('');

  const totalExpectedUsd = rows.reduce((s, r) => s + r.amountUsd, 0);
  const totalExpectedBs = rows.reduce((s, r) => s + r.amountBs, 0);
  const totalDeclaredUsd = rows.reduce(
    (s, r) => s + (parseFloat(r.declaredUsd) || 0),
    0
  );
  const totalOps = rows.reduce((s, r) => s + r.txCount, 0);
  const diffUsd = totalDeclaredUsd - totalExpectedUsd;

  const handleCloseAndExportCsv = () => {
    const header = [
      'Metodo de Pago',
      'Operaciones',
      'Total Bs',
      'Equiv. USD',
      'Declarado USD',
      'Diferencia USD',
    ];
    const csvRows = rows.map((r) => {
      const dec = parseFloat(r.declaredUsd) || 0;
      const diff = dec - r.amountUsd;
      return [
        `"${r.method}"`,
        r.txCount,
        r.amountBs.toFixed(2),
        r.amountUsd.toFixed(2),
        dec.toFixed(2),
        diff.toFixed(2),
      ].join(',');
    });
    const footer = [
      '"TOTAL TURNO"',
      totalOps,
      totalExpectedBs.toFixed(2),
      totalExpectedUsd.toFixed(2),
      totalDeclaredUsd.toFixed(2),
      diffUsd.toFixed(2),
    ].join(',');

    const csvContent = [header.join(','), ...csvRows, footer].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `cierre_caja_chiks_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportStatus(
      `Turno cerrado por ${cashierName}. Reporte Excel/CSV descargado (${formatUsd(totalExpectedUsd)}).`
    );
  };

  const handlePrintClosingReceipt = () => {
    setExportStatus('Comprobante de cierre de caja enviado a impresión / PDF.');
    window.print();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl font-semibold text-on-surface tracking-tight">
            Cierre de Caja y Exportación
          </h1>
          <p className="text-xs text-on-surface-muted tabular-nums mt-0.5">
            Turno Activo · {totalOps} operaciones registradas · Tasa BCV de referencia{' '}
            {tasaBcv.toFixed(2)} Bs/$
          </p>
        </div>

        <div className="rounded border border-border-subtle bg-surface px-4 py-2.5 text-right tabular-nums shrink-0">
          <div className="text-[11px] font-medium uppercase text-on-surface-muted">
            Total Cobrado en Turno
          </div>
          <div className="font-headline text-lg font-semibold text-primary">
            {formatBs(totalExpectedBs)} · {formatUsd(totalExpectedUsd)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tabla de los 6 Métodos de Pago */}
        <section className="lg:col-span-7 rounded-md border border-border-subtle bg-surface overflow-hidden">
          <header className="px-5 py-4 border-b border-border-subtle">
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Desglose por Método de Pago
            </h2>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface">
                  <th
                    scope="col"
                    className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-on-surface-muted"
                  >
                    Método
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-on-surface-muted"
                  >
                    Ops.
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-on-surface-muted"
                  >
                    Total en Bs
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-on-surface-muted"
                  >
                    Equiv. Divisas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-surface-elevated transition-colors duration-100"
                  >
                    <td className="px-4 py-3 text-sm text-white font-bold">
                      {r.method}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-white tabular-nums">
                      {r.txCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-white tabular-nums">
                      {formatBs(r.amountBs)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm text-primary font-bold tabular-nums">
                      {formatUsd(r.amountUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bloque de Conteo Físico / Declaración de Caja */}
        <section className="lg:col-span-5 rounded-md border border-border-subtle bg-surface p-5 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Conteo Físico / Declaración
            </h2>
            <p className="text-xs text-on-surface-muted mt-0.5">
              Confirma el monto real entregado por cada método al finalizar el turno.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {rows.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded border border-border-subtle bg-background px-3 py-2"
              >
                <span className="text-xs text-on-surface">{r.method}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-on-surface-muted font-mono">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={r.declaredUsd}
                    onChange={(e) => onUpdateDeclared(r.id, e.target.value)}
                    className="w-24 rounded border border-border-subtle bg-surface px-2.5 py-1 text-right font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded border border-border-subtle bg-background px-4 py-3 flex items-center justify-between tabular-nums">
            <span className="text-xs text-on-surface-muted">Diferencia de Cuadre</span>
            <span
              className={`font-mono text-[15px] font-semibold ${
                Math.abs(diffUsd) < 0.01 ? 'text-success' : 'text-danger'
              }`}
            >
              {Math.abs(diffUsd) < 0.01
                ? 'Cuadrado ($ 0.00)'
                : `${diffUsd > 0 ? '+' : ''}${formatUsd(diffUsd)}`}
            </span>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Observaciones del Turno
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded border border-border-subtle bg-background px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          {exportStatus && (
            <div className="rounded border border-primary bg-primary-tint px-3 py-2 text-xs text-primary">
              {exportStatus}
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1 no-print">
            <button
              type="button"
              onClick={handleCloseAndExportCsv}
              className="inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-3 text-[13px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cerrar Turno y Exportar Reporte (Excel / CSV)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintClosingReceipt}
              className="inline-flex w-full items-center justify-center gap-2 rounded border border-border-subtle bg-background px-4 py-2.5 text-[13px] font-semibold text-on-surface hover:bg-surface-elevated transition-colors duration-100 whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Imprimir / Guardar Comprobante PDF</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
