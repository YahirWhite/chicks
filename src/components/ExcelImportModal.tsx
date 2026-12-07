import { useState, type ChangeEvent } from 'react';
import { Check, FileSpreadsheet, Upload, X } from 'lucide-react';
import { formatBs, formatUsd, INITIAL_EXCEL_SHEETS } from '../data/initialData';
import type { ExcelImportRow, ExcelSheetName, Product } from '../types';

interface ExcelImportModalProps {
  tasaBcv: number;
  setTasaBcv: (val: number) => void;
  onClose: () => void;
  onImportRows: (items: Product[]) => void;
}

const SHEET_NAMES: ExcelSheetName[] = ['Mombray', 'Tiffany', 'Maxglow'];

export function ExcelImportModal({
  tasaBcv,
  setTasaBcv,
  onClose,
  onImportRows,
}: ExcelImportModalProps) {
  const [activeSheet, setActiveSheet] = useState<ExcelSheetName>('Mombray');
  const [sheets, setSheets] = useState<Record<ExcelSheetName, ExcelImportRow[]>>(
    INITIAL_EXCEL_SHEETS
  );
  const [fileName, setFileName] = useState('catalogo_proveedores_2026.xlsx');

  const currentRows = sheets[activeSheet] || [];

  const updatePrice = (id: string, val: string) => {
    const num = parseFloat(val);
    setSheets((prev) => ({
      ...prev,
      [activeSheet]: prev[activeSheet].map((r) =>
        r.id === id ? { ...r, sellPriceUsd: Number.isNaN(num) ? 0 : num } : r
      ),
    }));
  };

  const handleCsvUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) return;
      const parsed: ExcelImportRow[] = lines.slice(1).map((line, idx) => {
        const cols = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
        const sku = cols[0] || `${activeSheet.slice(0, 3).toUpperCase()}-${400 + idx}`;
        const name = cols[1] || `Producto Importado ${idx + 1}`;
        const costUsd = parseFloat(cols[2]) || 5.0;
        const qty = parseInt(cols[3], 10) || 10;
        const sellPriceUsd = parseFloat(cols[4]) || Number((costUsd * 1.9).toFixed(2));
        return {
          id: `csv-${Date.now()}-${idx}`,
          sku,
          name,
          category: 'Rostro',
          costUsd,
          qty,
          sellPriceUsd,
        };
      });
      if (parsed.length > 0) {
        setSheets((prev) => ({
          ...prev,
          [activeSheet]: parsed,
        }));
      }
    };
    reader.readAsText(file);
  };

  const totalUnits = Object.values(sheets)
    .flat()
    .reduce((s, r) => s + r.qty, 0);

  const handleImportAll = () => {
    const mapped: Product[] = [];
    for (const sheetName of SHEET_NAMES) {
      for (const r of sheets[sheetName]) {
        mapped.push({
          id: `imp-${r.sku}-${Date.now()}`,
          sku: r.sku,
          name: r.name,
          brand: sheetName,
          category: r.category,
          stock: r.qty,
          costUsd: r.costUsd,
          baseCurrency: 'USD',
          priceUsd: r.sellPriceUsd,
          wholesaleUsd: Number((r.sellPriceUsd * 0.85).toFixed(2)),
          promoTag: null,
        });
      }
    }
    onImportRows(mapped);
    onClose();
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
                {totalUnits} unidades totales en 3 hojas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-background px-3 py-1.5 text-[11px] font-medium text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Cargar CSV</span>
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleCsvUpload}
                className="sr-only"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-on-surface-muted">
              <span className="whitespace-nowrap">Tasa BCV</span>
              <input
                type="number"
                step="0.01"
                min="1"
                value={tasaBcv}
                onChange={(e) => setTasaBcv(Math.max(1, parseFloat(e.target.value) || 0))}
                className="w-20 rounded border border-border-subtle bg-background px-2 py-1 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </label>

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
          {SHEET_NAMES.map((sheet) => {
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

        <div className="p-6">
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
                    Costo BCV Calc.
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Precio Venta ($)
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                    Margen Proy.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {currentRows.map((row) => {
                  const costBcv = row.costUsd * tasaBcv;
                  const margin =
                    row.sellPriceUsd > 0
                      ? ((row.sellPriceUsd - row.costUsd) / row.sellPriceUsd) * 100
                      : 0;
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-surface-elevated transition-colors duration-100"
                    >
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-on-surface-muted tabular-nums whitespace-nowrap">
                        {row.sku}
                      </td>
                      <td className="px-4 py-3 text-sm text-on-surface font-medium">
                        {row.name}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface tabular-nums whitespace-nowrap">
                        {formatUsd(row.costUsd)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface tabular-nums whitespace-nowrap">
                        {row.qty}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                        {formatBs(costBcv)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          step="0.10"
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
            Editando hoja <strong className="text-on-surface">{activeSheet}</strong> · Los precios
            se guardan en USD base.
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
              onClick={handleImportAll}
              className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover transition-colors duration-100 whitespace-nowrap"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Importar 3 Hojas al Inventario</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
