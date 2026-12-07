import { useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { CashClosingView } from './components/CashClosingView';
import { CheckoutModal } from './components/CheckoutModal';
import { ComboBuilderView } from './components/ComboBuilderView';
import { ExcelImportModal } from './components/ExcelImportModal';
import { InventoryView } from './components/InventoryView';
import { LoginScreen } from './components/LoginScreen';
import { NewProductModal } from './components/NewProductModal';
import { PosView } from './components/PosView';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import {
  INITIAL_PRODUCTS,
  INITIAL_SALES_BY_BRAND,
  INITIAL_SALES_EVOLUTION,
  INITIAL_SHIFT_PAYMENTS,
  PAYMENT_METHODS,
  SYSTEM_USERS,
} from './data/initialData';
import type {
  BrandDistributionItem,
  CartItem,
  CheckoutTotals,
  InvoiceRecord,
  PaymentMethodId,
  Product,
  SalesEvolutionPoint,
  ShiftPaymentRow,
  UserSession,
  ViewId,
} from './types';

const STORAGE_KEY = 'chiks_pos_erp_state_v1';

interface PersistedState {
  tasaBcv: number;
  tasaParalela: number;
  products: Product[];
  invoiceCounter: number;
  shiftPayments: ShiftPaymentRow[];
  salesEvolution: SalesEvolutionPoint[];
  brandDistribution: BrandDistributionItem[];
}

function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedState;
  } catch {
    return null;
  }
}

export default function App() {
  const saved = loadPersistedState();

  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [session, setSession] = useState<UserSession>(SYSTEM_USERS[0]);
  const [activeView, setActiveView] = useState<ViewId>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [tasaBcv, setTasaBcv] = useState<number>(saved?.tasaBcv ?? 46.8);
  const [tasaParalela, setTasaParalela] = useState<number>(
    saved?.tasaParalela ?? 54.2
  );
  const [products, setProducts] = useState<Product[]>(
    saved?.products ?? INITIAL_PRODUCTS
  );
  const [cart, setCart] = useState<CartItem[]>(() => [
    { ...(saved?.products?.[0] ?? INITIAL_PRODUCTS[0]), qty: 2 },
    { ...(saved?.products?.[2] ?? INITIAL_PRODUCTS[2]), qty: 1 },
  ]);

  const [invoiceCounter, setInvoiceCounter] = useState<number>(
    saved?.invoiceCounter ?? 413
  );
  const [shiftPayments, setShiftPayments] = useState<ShiftPaymentRow[]>(
    saved?.shiftPayments ?? INITIAL_SHIFT_PAYMENTS
  );
  const [salesEvolution, setSalesEvolution] = useState<SalesEvolutionPoint[]>(
    saved?.salesEvolution ?? INITIAL_SALES_EVOLUTION
  );
  const [brandDistribution, setBrandDistribution] = useState<
    BrandDistributionItem[]
  >(saved?.brandDistribution ?? INITIAL_SALES_BY_BRAND);

  const [checkoutTotals, setCheckoutTotals] = useState<CheckoutTotals | null>(
    null
  );
  const [viewingInvoice, setViewingInvoice] = useState<InvoiceRecord | null>(
    null
  );
  const [lastInvoice, setLastInvoice] = useState<InvoiceRecord | null>(null);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showNewProductModal, setShowNewProductModal] = useState(false);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        tasaBcv,
        tasaParalela,
        products,
        invoiceCounter,
        shiftPayments,
        salesEvolution,
        brandDistribution,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    tasaBcv,
    tasaParalela,
    products,
    invoiceCounter,
    shiftPayments,
    salesEvolution,
    brandDistribution,
  ]);

  const handleLogin = (user: UserSession) => {
    setSession(user);
    setIsAuthenticated(true);
    if (user.role === 'CAJERO' && activeView !== 'pos' && activeView !== 'closing') {
      setActiveView('pos');
    }
  };

  const handleConfirmSale = (invoice: InvoiceRecord) => {
    // 1. Deduct stock from inventory
    const saleCostUsd = invoice.items.reduce(
      (sum, item) => sum + item.costUsd * item.qty,
      0
    );
    const saleProfitUsd = Math.max(0, invoice.totals.totalUsd - saleCostUsd);

    setProducts((prev) =>
      prev.map((p) => {
        const sold = invoice.items.find((c) => c.id === p.id);
        return sold ? { ...p, stock: Math.max(0, p.stock - sold.qty) } : p;
      })
    );

    // 2. Update Shift Closing breakdown
    setShiftPayments((prev) =>
      prev.map((row) => {
        const matchingLines = invoice.payments.filter((l) => l.method === row.id);
        if (matchingLines.length === 0) return row;

        const meta = PAYMENT_METHODS.find((m) => m.id === row.id);
        let addedUsd = 0;
        let addedBs = 0;

        for (const line of matchingLines) {
          const val = parseFloat(line.amount) || 0;
          if (meta?.currency === 'BS') {
            addedBs += val;
            addedUsd += val / invoice.tasaBcv;
          } else {
            addedUsd += val;
            addedBs += val * invoice.tasaBcv;
          }
        }

        const nextAmountUsd = Number((row.amountUsd + addedUsd).toFixed(2));
        return {
          ...row,
          txCount: row.txCount + 1,
          amountUsd: nextAmountUsd,
          amountBs: Number((row.amountBs + addedBs).toFixed(2)),
          declaredUsd: nextAmountUsd.toFixed(2),
        };
      })
    );

    // 3. Update Today's Analytics evolution
    setSalesEvolution((prev) =>
      prev.map((point, idx) =>
        idx === prev.length - 1
          ? {
              ...point,
              usd: Number((point.usd + invoice.totals.totalUsd).toFixed(2)),
              profit: Number((point.profit + saleProfitUsd).toFixed(2)),
            }
          : point
      )
    );

    // 4. Update Brand Distribution
    setBrandDistribution((prev) => {
      const updated = prev.map((b) => {
        const matchSum = invoice.items
          .filter((item) =>
            b.name === 'Combos Chiks'
              ? item.category === 'Combos'
              : item.brand === b.name
          )
          .reduce((s, item) => s + item.priceUsd * item.qty, 0);
        return { ...b, amountUsd: Number((b.amountUsd + matchSum).toFixed(2)) };
      });
      const total = updated.reduce((s, b) => s + b.amountUsd, 0) || 1;
      return updated.map((b) => ({
        ...b,
        share: Math.round((b.amountUsd / total) * 100),
      }));
    });

    setLastInvoice(invoice);
    setInvoiceCounter((c) => c + 1);
    setCart([]);
  };

  const handleImportExcelRows = (newItems: Product[]) => {
    setProducts((prev) => {
      const next = [...prev];
      for (const incoming of newItems) {
        const idx = next.findIndex((p) => p.sku === incoming.sku);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            stock: next[idx].stock + incoming.stock,
            costUsd: incoming.costUsd,
            priceUsd: incoming.priceUsd,
          };
        } else {
          next.unshift(incoming);
        }
      }
      return next;
    });
  };

  const handleAddProduct = (newProd: Product) => {
    setProducts((prev) => [newProd, ...prev]);
  };

  const handleSaveCombo = (newCombo: Product) => {
    setProducts((prev) => [newCombo, ...prev]);
  };

  const handleUpdateDeclared = (id: PaymentMethodId, value: string) => {
    setShiftPayments((prev) =>
      prev.map((r) => (r.id === id ? { ...r, declaredUsd: value } : r))
    );
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} initialRole={session.role} />;
  }

  const nextInvoiceNumber = `NE-${String(invoiceCounter).padStart(5, '0')}`;

  return (
    <div className="min-h-screen bg-background text-on-background flex">
      <Sidebar
        role={session.role}
        activeView={activeView}
        onSelectView={setActiveView}
        onLockTerminal={() => setIsAuthenticated(false)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopHeader
          tasaBcv={tasaBcv}
          setTasaBcv={setTasaBcv}
          tasaParalela={tasaParalela}
          setTasaParalela={setTasaParalela}
          session={session}
          onSwitchUser={() => setIsAuthenticated(false)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6">
          {activeView === 'pos' && (
            <PosView
              role={session.role}
              products={products}
              tasaBcv={tasaBcv}
              cart={cart}
              setCart={setCart}
              onOpenCheckout={(totals) => setCheckoutTotals(totals)}
              lastInvoice={lastInvoice}
              onViewLastInvoice={() => {
                if (lastInvoice) setViewingInvoice(lastInvoice);
              }}
            />
          )}

          {activeView === 'inventory' && session.role === 'ADMIN' && (
            <InventoryView
              products={products}
              tasaBcv={tasaBcv}
              onOpenExcelModal={() => setShowExcelModal(true)}
              onOpenNewProductModal={() => setShowNewProductModal(true)}
            />
          )}

          {activeView === 'combos' && session.role === 'ADMIN' && (
            <ComboBuilderView
              products={products}
              tasaBcv={tasaBcv}
              onSaveCombo={handleSaveCombo}
            />
          )}

          {activeView === 'dashboard' && session.role === 'ADMIN' && (
            <AnalyticsView
              products={products}
              tasaBcv={tasaBcv}
              salesEvolution={salesEvolution}
              brandDistribution={brandDistribution}
            />
          )}

          {activeView === 'closing' && (
            <CashClosingView
              tasaBcv={tasaBcv}
              cashierName={session.name}
              rows={shiftPayments}
              onUpdateDeclared={handleUpdateDeclared}
            />
          )}
        </main>
      </div>

      {checkoutTotals && (
        <CheckoutModal
          totals={checkoutTotals}
          cart={cart}
          tasaBcv={tasaBcv}
          cashierName={session.name}
          nextInvoiceNumber={nextInvoiceNumber}
          onClose={() => setCheckoutTotals(null)}
          onConfirmSale={handleConfirmSale}
        />
      )}

      {viewingInvoice && (
        <CheckoutModal
          totals={viewingInvoice.totals}
          cart={viewingInvoice.items}
          tasaBcv={viewingInvoice.tasaBcv}
          cashierName={viewingInvoice.cashierName}
          nextInvoiceNumber={viewingInvoice.number}
          existingInvoice={viewingInvoice}
          onClose={() => setViewingInvoice(null)}
          onConfirmSale={() => {}}
        />
      )}

      {showExcelModal && (
        <ExcelImportModal
          tasaBcv={tasaBcv}
          setTasaBcv={setTasaBcv}
          onClose={() => setShowExcelModal(false)}
          onImportRows={handleImportExcelRows}
        />
      )}

      {showNewProductModal && (
        <NewProductModal
          onClose={() => setShowNewProductModal(false)}
          onAddProduct={handleAddProduct}
        />
      )}
    </div>
  );
}
