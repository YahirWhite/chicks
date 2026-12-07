import { useMemo, useState } from 'react';
import { Plus, Save, Search } from 'lucide-react';
import { formatBs, formatUsd } from '../data/initialData';
import type { Product } from '../types';

interface ComboBuilderViewProps {
  products: Product[];
  tasaBcv: number;
  onSaveCombo: (combo: Product) => void;
}

interface SelectedComponent {
  product: Product;
  qty: number;
}

export function ComboBuilderView({
  products,
  tasaBcv,
  onSaveCombo,
}: ComboBuilderViewProps) {
  const [search, setSearch] = useState('');
  const [comboName, setComboName] = useState('Kit Esencial La Candelaria');
  const [comboSku, setComboSku] = useState('CMB-2026');
  const [selected, setSelected] = useState<SelectedComponent[]>(() => {
    const initial: SelectedComponent[] = [];
    if (products[0]) initial.push({ product: products[0], qty: 2 });
    if (products[2]) initial.push({ product: products[2], qty: 1 });
    return initial;
  });
  const [finalPriceUsd, setFinalPriceUsd] = useState('36.00');
  const [savedNotice, setSavedNotice] = useState('');

  const availableProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.category !== 'Combos' &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q))
    );
  }, [products, search]);

  const addItem = (product: Product) => {
    setSelected((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateItemQty = (id: string, delta: number) => {
    setSelected((prev) =>
      prev
        .map((i) => (i.product.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const totalCostUsd = selected.reduce(
    (s, i) => s + i.product.costUsd * i.qty,
    0
  );
  const totalRetailUsd = selected.reduce(
    (s, i) => s + i.product.priceUsd * i.qty,
    0
  );
  const numericFinal = parseFloat(finalPriceUsd) || 0;
  const comboMarginPct =
    numericFinal > 0 ? ((numericFinal - totalCostUsd) / numericFinal) * 100 : 0;
  const savingsUsd = Math.max(0, totalRetailUsd - numericFinal);
  const totalUnits = selected.reduce((s, i) => s + i.qty, 0);

  const handleSave = () => {
    if (!comboName.trim() || selected.length === 0 || numericFinal <= 0) return;
    const skuVal =
      comboSku.trim() || 'CMB-' + String(Math.floor(1000 + Math.random() * 9000));
    const minComponentStock = Math.min(
      ...selected.map((s) => Math.max(1, Math.floor(s.product.stock / s.qty)))
    );

    onSaveCombo({
      id: 'cmb-' + Date.now(),
      sku: skuVal,
      name: comboName.trim(),
      brand: 'Chiks Combos',
      category: 'Combos',
      stock: Math.max(1, minComponentStock),
      costUsd: Number(totalCostUsd.toFixed(2)),
      baseCurrency: 'USD',
      priceUsd: Number(numericFinal.toFixed(2)),
      wholesaleUsd: Number((numericFinal * 0.9).toFixed(2)),
      promoTag: 'Combo Ahorro',
    });

    setSavedNotice(`Combo ${skuVal} guardado en el catálogo activo del POS.`);
    setComboSku('CMB-' + String(Math.floor(2100 + Math.random() * 7800)));
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-2xl font-semibold text-on-surface tracking-tight">
          Creador de Combos Compuestos
        </h1>
        <p className="text-xs text-on-surface-muted mt-0.5">
          Combina productos individuales del inventario, evalúa el costo referencial y fija el precio final del paquete.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Izquierda: Buscador y selector */}
        <section className="lg:col-span-7 rounded-md border border-border-subtle bg-surface p-5 flex flex-col gap-4">
          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 w-4 h-4 text-on-surface-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto componente por SKU, nombre o marca..."
              className="w-full rounded border border-border-subtle bg-background py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>

          <div className="divide-y divide-border-subtle border border-border-subtle rounded bg-background max-h-[460px] overflow-y-auto">
            {availableProducts.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-on-surface-muted">
                No se encontraron productos disponibles.
              </div>
            ) : (
              availableProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-elevated transition-colors duration-100"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-on-surface-muted tabular-nums shrink-0">
                        {p.sku}
                      </span>
                      <span className="text-sm text-on-surface font-medium truncate">
                        {p.name}
                      </span>
                    </div>
                    <div className="text-xs text-on-surface-muted tabular-nums mt-0.5">
                      {p.brand} · Costo: {formatUsd(p.costUsd)} · Detal:{' '}
                      {formatUsd(p.priceUsd)} · Stock: {p.stock}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addItem(p)}
                    className="shrink-0 inline-flex items-center gap-1 rounded border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-on-surface hover:border-primary hover:text-primary transition-colors duration-100 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Agregar</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Derecha: Resumen del combo */}
        <section className="lg:col-span-5 rounded-md border border-border-subtle bg-surface p-5 flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Nombre del Combo
              </span>
              <input
                type="text"
                value={comboName}
                onChange={(e) => setComboName(e.target.value)}
                className="w-full rounded border border-border-subtle bg-background px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                SKU
              </span>
              <input
                type="text"
                value={comboSku}
                onChange={(e) => setComboSku(e.target.value)}
                className="w-full rounded border border-border-subtle bg-background px-3 py-2 font-mono text-xs text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto border-y border-border-subtle py-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted tabular-nums">
              Componentes Seleccionados ({totalUnits} uds)
            </span>
            {selected.length === 0 ? (
              <p className="text-xs text-on-surface-muted py-4 text-center">
                Agrega productos desde la columna izquierda.
              </p>
            ) : (
              selected.map(({ product, qty }) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-background px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-on-surface font-medium truncate">
                      {product.name}
                    </div>
                    <div className="text-[11px] text-on-surface-muted tabular-nums">
                      Costo ref: {formatUsd(product.costUsd * qty)} ({qty} ×{' '}
                      {formatUsd(product.costUsd)})
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Quitar ${product.name}`}
                      onClick={() => updateItemQty(product.id, -1)}
                      className="h-7 w-7 rounded border border-border-subtle bg-surface text-on-surface hover:bg-surface-elevated font-mono text-sm"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-mono text-xs text-on-surface tabular-nums">
                      {qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`Añadir ${product.name}`}
                      onClick={() => updateItemQty(product.id, 1)}
                      className="h-7 w-7 rounded border border-border-subtle bg-surface text-on-surface hover:bg-surface-elevated font-mono text-sm"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-muted">Costo Individual Referencial</span>
              <span className="font-mono text-on-surface tabular-nums">
                {formatUsd(totalCostUsd)} ({formatBs(totalCostUsd * tasaBcv)})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-muted">Suma Precio Detal Individual</span>
              <span className="font-mono text-on-surface-muted tabular-nums">
                {formatUsd(totalRetailUsd)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-muted">Ahorro para el Cliente</span>
              <span className="font-mono text-success tabular-nums font-medium">
                {formatUsd(savingsUsd)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-on-surface-muted">Margen Neto del Combo</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  comboMarginPct >= 0 ? 'text-primary' : 'text-danger'
                }`}
              >
                {comboMarginPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Precio Final del Combo ($)
            </span>
            <div className="flex items-center justify-between gap-3">
              <input
                type="number"
                step="0.50"
                min="0"
                value={finalPriceUsd}
                onChange={(e) => setFinalPriceUsd(e.target.value)}
                className="w-full rounded border border-border-subtle bg-background px-3 py-2.5 font-mono text-lg font-semibold text-primary tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <span className="shrink-0 font-mono text-xs text-on-surface-muted tabular-nums">
                {formatBs(numericFinal * tasaBcv)}
              </span>
            </div>
          </label>

          {savedNotice && (
            <div className="rounded border border-primary bg-primary-tint px-3 py-2 text-xs text-primary">
              {savedNotice}
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={selected.length === 0 || !comboName.trim() || numericFinal <= 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-3 text-[13px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover disabled:opacity-40 whitespace-nowrap"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Guardar Combo en Catálogo</span>
          </button>
        </section>
      </div>
    </div>
  );
}
