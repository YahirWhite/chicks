import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { formatBs, formatUsd } from '../utils/formatters';

interface NewProductModalProps {
  tasaBcv: number;
  tasaParalela: number;
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export function NewProductModal({
  tasaBcv,
  tasaParalela,
  onClose,
  onCreated,
}: NewProductModalProps) {
  const [sku, setSku] = useState(`CHK-${Math.floor(1000 + Math.random() * 8999)}`);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Mombray');
  const [category, setCategory] = useState('Labiales');
  const [stock, setStock] = useState('12');
  const [costUsd, setCostUsd] = useState('8.00');
  const [priceBs, setPriceBs] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const numericCost = parseFloat(costUsd) || 0;
  const numericPriceBs = parseFloat(priceBs) || 0;
  const baseCostBcvUsd =
    tasaBcv > 0 ? Number(((numericCost * tasaParalela) / tasaBcv).toFixed(2)) : 0;
  const saleUsdBcv = tasaBcv > 0 ? Number((numericPriceBs / tasaBcv).toFixed(2)) : 0;
  const netProfitBcvUsd = Number((saleUsdBcv - baseCostBcvUsd).toFixed(2));
  const previewMargin =
    saleUsdBcv > 0 ? ((saleUsdBcv - baseCostBcvUsd) / saleUsdBcv) * 100 : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || numericPriceBs <= 0) {
      setError('Ingrese nombre del producto y un precio manual válido en Bs BCV.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await window.chiksApi.products.create({
        sku: sku.trim() || `CHK-${Date.now().toString().slice(-4)}`,
        name: name.trim(),
        brand,
        category,
        isCombo: false,
        stock: Math.max(0, parseInt(stock, 10) || 0),
        minStock: 3,
        realCostUsd: Number(numericCost.toFixed(2)),
        priceCurrency: 'BS_BCV',
        manualPriceBs: Number(numericPriceBs.toFixed(2)),
      });

      if (!res.ok) {
        setError(res.error ?? 'Error al registrar producto.');
        return;
      }

      await onCreated();
      onClose();
    } catch {
      setError('Error de comunicación con la base de datos.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nueva Mercancía"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-md border border-border-subtle bg-surface overflow-hidden">
        <header className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            Nueva Mercancía
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-background text-on-surface-muted hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                SKU
              </span>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Marca
              </span>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Mombray">Mombray</option>
                <option value="Tiffany">Tiffany</option>
                <option value="Maxglow">Maxglow</option>
                <option value="Chiks Pro">Chiks Pro</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Categoría
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="Labiales">Labiales</option>
                <option value="Rostro">Rostro</option>
                <option value="Ojos">Ojos</option>
                <option value="Skincare">Skincare</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Nombre del Producto
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Aceite Labial Hidratante Rose"
              className="rounded border border-border-subtle bg-background px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Stock
              </span>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Costo Divisa ($)
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costUsd}
                onChange={(e) => setCostUsd(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Precio Manual (Bs BCV)
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={priceBs}
                onChange={(e) => setPriceBs(e.target.value)}
                placeholder="Ej. 700.00"
                className="rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5 rounded border border-border-subtle bg-background px-4 py-3 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-on-surface-muted">Costo Base BCV indexado</span>
              <span className="font-mono text-on-surface">
                {formatUsd(baseCostBcvUsd)} ({formatBs(numericCost * tasaParalela)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-surface-muted">Equivalente Precio Detal (USD BCV)</span>
              <span className="font-mono text-on-surface">{formatUsd(saleUsdBcv)}</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-border-subtle">
              <span className="text-on-surface-muted">Ganancia neta en tiempo real</span>
              <span
                className={`font-mono font-semibold ${
                  netProfitBcvUsd >= 0 ? 'text-primary' : 'text-danger'
                }`}
              >
                {formatUsd(netProfitBcvUsd)} ({previewMargin.toFixed(1)}%)
              </span>
            </div>
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}

          <footer className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-border-subtle bg-background px-4 py-2 text-[13px] font-semibold text-on-surface hover:bg-surface-elevated"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-primary px-4 py-2 text-[13px] font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Registrar Producto'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
