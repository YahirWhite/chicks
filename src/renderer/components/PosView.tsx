import { useMemo, useState } from 'react';
import { Banknote, FileText, Search } from 'lucide-react';
import type { UserRole } from '../../shared/types';
import type { CartItem, CheckoutTotals, InvoiceRecord, UiProduct } from '../ui-types';
import { formatBs, formatUsd } from '../utils/formatters';

interface PosViewProps {
  role: UserRole;
  products: UiProduct[];
  tasaBcv: number;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  onOpenCheckout: (totals: CheckoutTotals) => void;
  lastInvoice: InvoiceRecord | null;
  onViewLastInvoice: () => void;
}

export function PosView({
  role,
  products,
  tasaBcv,
  cart,
  setCart,
  onOpenCheckout,
  lastInvoice,
  onViewLastInvoice,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [manualDiscountUsd, setManualDiscountUsd] = useState('0');
  const [applyIva, setApplyIva] = useState(false);

  const isAdmin = role === 'ADMIN';

  const categories = useMemo(() => {
    const base = ['Todos', 'Labiales', 'Rostro', 'Ojos', 'Skincare', 'Combos'];
    const dynamic = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
    const merged = [...base];
    for (const c of dynamic) {
      if (!merged.includes(c)) merged.push(c);
    }
    return merged;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = category === 'Todos' || p.category === category;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, search, category]);

  const addToCart = (product: UiProduct) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, qty: Math.min(product.stock, item.qty + 1) }
            : item,
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.qty + delta;
          return nextQty <= 0 ? null : { ...item, qty: Math.min(item.stock, nextQty) };
        })
        .filter((item): item is CartItem => item !== null),
    );
  };

  // Exacto a 2 decimales, sin descuento automático mayorista
  const subtotalUsd = Number(
    cart.reduce((acc, item) => acc + item.priceUsd * item.qty, 0).toFixed(2),
  );
  const parsedManualDiscount = Math.max(0, parseFloat(manualDiscountUsd) || 0);
  const discountUsd = Number(Math.min(subtotalUsd, parsedManualDiscount).toFixed(2));
  const netUsd = Number(Math.max(0, subtotalUsd - discountUsd).toFixed(2));
  const ivaUsd = applyIva ? Number((netUsd * 0.16).toFixed(2)) : 0;
  const totalUsd = Number((netUsd + ivaUsd).toFixed(2));
  const totalBs = Number((totalUsd * tasaBcv).toFixed(2));
  const totalUnits = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Panel Izquierdo: Catálogo / Búsqueda */}
      <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-headline text-2xl font-semibold text-on-surface tracking-tight">
              Facturación Rápida
            </h1>
            <p className="text-xs text-on-surface-muted mt-0.5">
              {isAdmin
                ? 'Selecciona productos del catálogo para agregarlos a la factura actual.'
                : 'Precios al público en Bs BCV y promociones vigentes en divisas.'}
            </p>
          </div>
          {lastInvoice && (
            <button
              type="button"
              onClick={onViewLastInvoice}
              className="inline-flex items-center gap-2 rounded border border-primary bg-primary-tint px-3 py-1.5 text-xs text-primary tabular-nums hover:bg-primary hover:text-on-primary transition-colors duration-100 whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Última factura #{lastInvoice.number} · {formatUsd(lastInvoice.totals.totalUsd)}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-md border border-border-subtle bg-surface p-4">
          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 w-4 h-4 text-on-surface-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por SKU, nombre o marca..."
              className="w-full rounded border border-border-subtle bg-background py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded px-3 py-1.5 text-[11px] font-medium transition-colors duration-100 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'border border-border-subtle bg-background text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-md border border-border-subtle bg-surface p-10 text-center">
            <p className="text-sm text-on-surface-muted">
              No se encontraron productos para tu búsqueda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('Todos');
              }}
              className="mt-3 rounded border border-border-subtle bg-background px-4 py-2 text-xs text-on-surface hover:bg-surface-elevated"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredProducts.map((product) => {
              const priceBs = Number((product.priceUsd * tasaBcv).toFixed(2));
              const lowStock = product.stock > 0 && product.stock < 3;
              const outOfStock = product.stock <= 0;
              const inCartItem = cart.find((c) => c.id === product.id);
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`flex flex-col justify-between rounded-md border p-4 text-left transition-colors duration-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary ${
                    outOfStock
                      ? 'border-border-subtle bg-surface/50 opacity-50 cursor-not-allowed'
                      : inCartItem
                        ? 'border-primary/70 bg-surface hover:bg-surface-elevated'
                        : 'border-border-subtle bg-surface hover:bg-surface-elevated hover:border-primary'
                  }`}
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-[11px] font-medium text-on-surface-muted tabular-nums">
                        {product.sku}
                      </span>
                      <span
                        className={`text-[11px] tabular-nums font-medium ${
                          outOfStock || lowStock ? 'text-danger' : 'text-on-surface-muted'
                        }`}
                      >
                        {outOfStock ? 'Agotado' : `Stock: ${product.stock}`}
                      </span>
                    </div>
                    <div className="text-[15px] font-semibold text-on-surface leading-snug mb-1">
                      {product.name}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-on-surface-muted">{product.brand}</span>
                      {!isAdmin && product.promoTag && (
                        <span className="font-mono text-[11px] font-medium text-primary">
                          {product.promoTag}
                        </span>
                      )}
                      {isAdmin && inCartItem && (
                        <span className="font-mono text-[11px] font-medium text-primary tabular-nums">
                          {inCartItem.qty} en orden
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border-subtle flex items-baseline justify-between w-full">
                    <span className="text-sm font-semibold text-primary tabular-nums">
                      {formatBs(priceBs)}
                    </span>
                    <span className="text-xs font-mono text-on-surface-muted tabular-nums">
                      {formatUsd(product.priceUsd)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Panel Derecho: Orden Actual */}
      <section className="lg:col-span-5 xl:col-span-4 rounded-md border border-border-subtle bg-surface flex flex-col lg:sticky lg:top-6">
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Orden Actual
            </h2>
            <p className="text-xs text-on-surface-muted tabular-nums">
              {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'} en factura
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setManualDiscountUsd('0');
              }}
              className="text-[11px] font-medium text-on-surface-muted hover:text-danger transition-colors duration-100 whitespace-nowrap"
            >
              Vaciar
            </button>
          )}
        </div>

        <div className="p-4 flex flex-col gap-2 max-h-[360px] overflow-y-auto border-b border-border-subtle">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-on-surface-muted">
              No hay productos en la orden. Haz clic en un artículo del catálogo.
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded border border-border-subtle bg-background p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-on-surface truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-on-surface-muted tabular-nums">
                    {formatBs(item.priceUsd * tasaBcv)} c/u · {formatUsd(item.priceUsd)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Restar ${item.name}`}
                    onClick={() => updateQty(item.id, -1)}
                    className="h-7 w-7 rounded border border-border-subtle bg-surface text-on-surface hover:bg-surface-elevated flex items-center justify-center font-mono text-sm"
                  >
                    −
                  </button>
                  <span className="w-7 text-center font-mono text-xs text-on-surface tabular-nums">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`Sumar ${item.name}`}
                    onClick={() => updateQty(item.id, 1)}
                    className="h-7 w-7 rounded border border-border-subtle bg-surface text-on-surface hover:bg-surface-elevated flex items-center justify-center font-mono text-sm"
                  >
                    +
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-on-surface-muted">Subtotal</span>
            <span className="text-on-surface tabular-nums font-mono">
              {formatBs(subtotalUsd * tasaBcv)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-on-surface-muted">Descuento Manual ($)</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.01"
                min="0"
                max={subtotalUsd}
                value={manualDiscountUsd}
                onChange={(e) => setManualDiscountUsd(e.target.value)}
                className="w-20 rounded border border-border-subtle bg-background px-2 py-1 text-right font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
              <span className="text-on-surface-muted tabular-nums text-xs w-24 text-right font-mono">
                -{formatBs(discountUsd * tasaBcv)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-on-surface-muted cursor-pointer">
              <input
                type="checkbox"
                checked={applyIva}
                onChange={(e) => setApplyIva(e.target.checked)}
                className="rounded border-border-subtle bg-background text-primary accent-primary focus:ring-primary"
              />
              <span>IVA (16%)</span>
            </label>
            <span className="text-on-surface tabular-nums font-mono">
              {formatBs(ivaUsd * tasaBcv)}
            </span>
          </div>

          <div className="pt-3 mt-1 border-t border-border-subtle flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Total a Cobrar
              </div>
              <div className="text-xs font-mono text-on-surface-muted tabular-nums mt-0.5">
                {isAdmin ? `Ref: ${formatUsd(totalUsd)}` : `Promo Divisas: ${formatUsd(totalUsd)}`}
              </div>
            </div>
            <div className="font-display text-2xl sm:text-[26px] font-bold text-primary tabular-nums text-right">
              {formatBs(totalBs)}
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() =>
              onOpenCheckout({
                subtotalUsd,
                discountUsd,
                ivaUsd,
                totalUsd,
                totalBs,
              })
            }
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-5 py-4 text-[15px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
          >
            <Banknote className="w-5 h-5" aria-hidden="true" />
            <span>Cobrar Factura</span>
          </button>
        </div>
      </section>
    </div>
  );
}
