import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Product } from '../types';

interface NewProductModalProps {
  onClose: () => void;
  onAddProduct: (product: Product) => void;
}

export function NewProductModal({ onClose, onAddProduct }: NewProductModalProps) {
  const [sku, setSku] = useState('CHK-0350');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Mombray');
  const [category, setCategory] = useState('Labiales');
  const [stock, setStock] = useState('12');
  const [costUsd, setCostUsd] = useState('8.00');
  const [priceUsd, setPriceUsd] = useState('15.00');

  const numericCost = parseFloat(costUsd) || 0;
  const numericPrice = parseFloat(priceUsd) || 0;
  const previewMargin =
    numericPrice > 0 ? ((numericPrice - numericCost) / numericPrice) * 100 : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddProduct({
      id: 'p-' + Date.now(),
      sku: sku.trim() || 'CHK-NEW',
      name: name.trim(),
      brand: brand.trim() || 'Mombray',
      category,
      stock: Math.max(0, parseInt(stock, 10) || 0),
      costUsd: numericCost,
      baseCurrency: 'USD',
      priceUsd: numericPrice,
      wholesaleUsd: Number((numericPrice * 0.85).toFixed(2)),
      promoTag: null,
    });
    onClose();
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
                Costo ($)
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
                Precio Detal ($)
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={priceUsd}
                onChange={(e) => setPriceUsd(e.target.value)}
                className="rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-between rounded border border-border-subtle bg-background px-4 py-2.5 text-xs tabular-nums">
            <span className="text-on-surface-muted">Margen proyectado</span>
            <span
              className={`font-mono font-semibold ${
                previewMargin >= 0 ? 'text-primary' : 'text-danger'
              }`}
            >
              {previewMargin.toFixed(1)}%
            </span>
          </div>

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
              className="rounded bg-primary px-4 py-2 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              Registrar Producto
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
