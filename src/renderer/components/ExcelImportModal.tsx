import { useState } from 'react';
import { Check, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { ExcelPreviewRow } from '../ui-types';
import {
  DEFAULT_EXCEL_TEMPLATE_SHEETS,
  formatBs,
  formatUsd,
} from '../utils/formatters';

interface ExcelImportModalProps {
  tasaBcv: number;
  tasaParalela: number;
  onClose: () => void;
  onImported: () => Promise<void>;
}

export function ExcelImportModal({
  tasaBcv,
  tasaParalela,
  onClose,
  onImported,
}: ExcelImportModalProps) {
  const [sheets, setSheets] = useState<Record<string, ExcelPreviewRow[]>>(
    DEFAULT_EXCEL_TEMPLATE_SHEETS,
  );
  const sheetNames = Object.keys(sheets);
  const [activeSheet, setActiveSheet] = useState<string>(sheetNames[0] ?? 'Mombray');
  const [fileName, setFileName] = useState('plantilla_proveedores_2026.xlsx');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const currentRows = sheets[activeSheet] || [];

  const updatePrice = (id: string, val: string) => {
    const num = parseFloat(val);
    setSheets((prev) => ({
      ...prev,
      [activeSheet]: prev[activeSheet].map((r) =>
        r.id === id ? { ...r, sellPriceUsd: Number.isNaN(num) ? 0 : num } : r,
      ),
    }));
  };

  const handlePickExcelFile = async () => {
    setError('');
    const res = await window.chiksApi.products.pickAndParseExcel();
    if (!res.ok) {
      setError(res.error ?? 'Error leyendo el archivo Excel.');
      return;
    }
    if (!res.data) return;

    const loadedSheets: Record<string, ExcelPreviewRow[]> = {};
    for (const [name, rows] of Object.entries(res.data.sheets)) {
      loadedSheets[name] = rows.map((r, idx) => ({
        id: `${name}-${idx}-${r.sku}`,
        sku: r.sku,
        name: r.name,
        brand: r.brand || name,
        category: r.category || 'Rostro',
        costUsd: r.realCostUsd,
        qty: r.stock,
        sellPriceUsd:
          r.manualPriceUsd ??
          (r.manualPriceBs && tasaBcv > 0
            ? Number((r.manualPriceBs / tasaBcv).toFixed(2))
            : 0),
      }));
    }

    const keys = Object.keys(loadedSheets);
    if (keys.length === 0) {
      setError('El archivo no contiene filas válidas para importar.');
      return;
    }

    setFileName(res.data.fileName);
    setSheets(loadedSheets);
    setActiveSheet(keys[0]);
  };

  const totalUnits = Object.values(sheets)
    .flat()
    .reduce((s, r) => s + r.qty, 0);

  const handleImportAll = async () => {
    setImporting(true);
    setError('');
    try {
      const payloadRows = Object.entries(sheets).flatMap(([sheetName, rows]) =>
        rows.map((r) => ({
          sku: r.sku,
          name: r.name,
          brand: r.brand || sheetName,
          category: r.category,
          stock: r.qty,
          realCostUsd: Number(r.costUsd.toFixed(2)),
          manualPriceUsd: r.sellPriceUsd > 0 ? Number(r.sellPriceUsd.toFixed(2)) : undefined,
          manualPriceBs:
            r.sellPriceUsd > 0 && tasaBcv > 0
              ? Number((r.sellPriceUsd * tasaBcv).toFixed(2))
              : undefined,
        })),
      );

      const res = await window.chiksApi.products.importRows({ rows: payloadRows });
      if (!res.ok) {
        setError(res.error ?? 'Error al importar el inventario.');
        return;
      }

      await onImported();
      onClose();
    } catch {
      setError('Error de conexión durante la importación.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Importador de Excel Multi-Pestaña"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-md border border-border-subtle bg-surface overflow-hidden my-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                Importador de Excel Multi-Pestaña
              </h2>
              <p className="text-xs text-on-surface-muted tabular-nums">
                Archivo: <span className="font-mono text-on-surface">{fileName}</span> ·{' '}
                {totalUnits} unidades en {sheetNames.length} hojas (suma stock y actualiza costo)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handlePickExcelFile()}
              className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-background px-3 py-1.5 text-[11px] font-medium text-on-surface hover:bg-surface-elevated whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Cargar Excel / CSV</span>
            </button>

            <button
              type="button"
              aria-label="Cerrar importador"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-background text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Selector Multi-Pestaña */}
        <div className="px-6 pt-3 border-b border-border-subtle bg-background flex items-center gap-2 overflow-x-auto">
          {sheetNames.map((sheet) => {
            const active = activeSheet === sheet;
            return (
              <button
                key={sheet}
                type="button"
                onClick={() => setActiveSheet(sheet)}
                className={`px-4 py-2.5 text-[13px] font-semibold border-b-2 transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'border-primary text-primary bg-surface'
                    : 'border-transparent text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Hoja: {sheet} ({sheets[sheet].length})
              </button>
            );
          })}
        </div>

        <div className="p-6 flex flex-col gap-3">
          {error && (
            <div className="rounded border border-danger/50 bg-danger/10 px-4 py-2.5 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="w-full overflow-x-auto rounded border border-border-subtle bg-background max-h-[360px] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface">
                  <th scope="col" className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    SKU
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Nombre del Producto
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Costo USD
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Cantidad
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Costo Base BCV
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Precio Manual ($)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Margen BCV
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {currentRows.map((row) => {
                  const baseCostBcvUsd =
                    tasaBcv > 0 ? Number(((row.costUsd * tasaParalela) / tasaBcv).toFixed(2)) : 0;
                  const margin =
                    row.sellPriceUsd > 0
                      ? ((row.sellPriceUsd - baseCostBcvUsd) / row.sellPriceUsd) * 100
                      : 0;
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-surface-elevated transition-colors duration-100"
                    >
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-on-surface-muted tabular-nums whitespace-nowrap">
                        {row.sku}
                      </td>
                      <td className="px-4 py-3 text-sm text-on-surface font-medium">{row.name}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface tabular-nums whitespace-nowrap">
                        {formatUsd(row.costUsd)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface tabular-nums whitespace-nowrap">
                        {row.qty}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                        {formatUsd(baseCostBcvUsd)}
                        <span className="block text-[11px]">
                          {formatBs(row.costUsd * tasaParalela)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={row.sellPriceUsd}
                          onChange={(e) => updatePrice(row.id, e.target.value)}
                          className="w-24 rounded border border-border-subtle bg-surface px-2.5 py-1.5 text-right font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-semibold tabular-nums text-sm whitespace-nowrap ${
                          margin >= 0 ? 'text-primary' : 'text-danger'
                        }`}
                      >
                        {margin.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-6 py-4">
          <span className="text-xs text-on-surface-muted">
            Editando hoja <strong className="text-on-surface">{activeSheet}</strong> · Los SKUs
            existentes suman stock y adoptan el costo del nuevo lote.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-border-subtle bg-background px-4 py-2.5 text-[13px] font-semibold text-on-surface hover:bg-surface-elevated whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleImportAll()}
              className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover transition-colors duration-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {importing
                  ? 'Importando...'
                  : `Importar ${sheetNames.length} Hojas al Inventario`}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
