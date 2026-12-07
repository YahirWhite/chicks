import { useCallback, useEffect, useState } from 'react';
import type {
  AnalyticsDashboardDTO,
  AppConfigDTO,
  InventoryValuationReport,
  OpenCashClosingSummaryDTO,
  SessionUser,
} from '../shared/types';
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
  mapProductDtoToUi,
  type CartItem,
  type CheckoutTotals,
  type InvoiceRecord,
  type UiProduct,
  type ViewId,
} from './ui-types';

export function App() {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeView, setActiveView] = useState<ViewId>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<AppConfigDTO | null>(null);
  const [products, setProducts] = useState<UiProduct[]>([]);
  const [valuation, setValuation] = useState<InventoryValuationReport | null>(null);
  const [closingSummary, setClosingSummary] = useState<OpenCashClosingSummaryDTO | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsDashboardDTO | null>(null);
  const [globalError, setGlobalError] = useState('');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutTotals, setCheckoutTotals] = useState<CheckoutTotals | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<InvoiceRecord | null>(null);
  const [lastInvoice, setLastInvoice] = useState<InvoiceRecord | null>(null);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showNewProductModal, setShowNewProductModal] = useState(false);

  const loadWorkspaceData = useCallback(async (user: SessionUser) => {
    setGlobalError('');
    const cfgRes = await window.chiksApi.config.get();
    if (!cfgRes.ok || !cfgRes.data) {
      setGlobalError(cfgRes.error ?? 'Error cargando configuración del sistema.');
      return;
    }
    const cfg = cfgRes.data;
    setConfig(cfg);

    const [prodRes, closingRes] = await Promise.all([
      window.chiksApi.products.list(),
      window.chiksApi.cashClosing.getOpenSummary(),
    ]);

    if (prodRes.ok && prodRes.data) {
      setProducts(prodRes.data.map((dto) => mapProductDtoToUi(dto, cfg.bcvRate)));
    }
    if (closingRes.ok && closingRes.data) {
      setClosingSummary(closingRes.data);
    }

    if (user.role === 'ADMIN') {
      const [valRes, dashRes] = await Promise.all([
        window.chiksApi.inventory.getValuation(),
        window.chiksApi.analytics.getDashboard(),
      ]);
      if (valRes.ok && valRes.data) setValuation(valRes.data);
      if (dashRes.ok && dashRes.data) setAnalytics(dashRes.data);
    } else {
      setValuation(null);
      setAnalytics(null);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const meRes = await window.chiksApi.auth.me();
        if (meRes.ok && meRes.data) {
          setSession(meRes.data);
          await loadWorkspaceData(meRes.data);
        }
      } finally {
        setBooting(false);
      }
    })();
  }, [loadWorkspaceData]);

  const handleLoginSuccess = async (user: SessionUser) => {
    setSession(user);
    setActiveView('pos');
    setCart([]);
    setLastInvoice(null);
    await loadWorkspaceData(user);
  };

  const handleLogout = async () => {
    await window.chiksApi.auth.logout();
    setSession(null);
    setConfig(null);
    setProducts([]);
    setValuation(null);
    setClosingSummary(null);
    setAnalytics(null);
    setCart([]);
    setCheckoutTotals(null);
    setViewingInvoice(null);
    setShowExcelModal(false);
    setShowNewProductModal(false);
  };

  const handleSelectView = (view: ViewId) => {
    if (!session) return;
    if (session.role !== 'ADMIN' && view !== 'pos' && view !== 'closing') {
      return;
    }
    setActiveView(view);
  };

  const handleSaveRates = async (nextBcv: number, nextParalela: number) => {
    if (!session || session.role !== 'ADMIN') return;
    const res = await window.chiksApi.config.update({
      bcvRate: nextBcv,
      parallelRate: nextParalela,
    });
    if (!res.ok) {
      setGlobalError(res.error ?? 'Error guardando tasas.');
      return;
    }
    await loadWorkspaceData(session);
  };

  const handleSyncBcv = async () => {
    if (!session || session.role !== 'ADMIN') return;
    const res = await window.chiksApi.config.syncBcvRate();
    if (!res.ok) {
      setGlobalError(res.error ?? 'No se pudo consultar la tasa BCV en ve.dolarapi.com.');
      return;
    }
    await loadWorkspaceData(session);
  };

  const handleSaleCompleted = async (invoice: InvoiceRecord) => {
    setLastInvoice(invoice);
    setCart([]);
    if (session) {
      await loadWorkspaceData(session);
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-sm text-on-surface-muted">
        Inicializando terminal seguro de Grupo Chiks 2026, C.A...
      </div>
    );
  }

  if (!session) {
    return <LoginScreen onLoginSuccess={(u) => void handleLoginSuccess(u)} />;
  }

  const tasaBcv = config?.bcvRate ?? 0;
  const tasaParalela = config?.parallelRate ?? 0;
  const isAdmin = session.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-background text-on-background flex">
      <Sidebar
        role={session.role}
        activeView={activeView}
        onSelectView={handleSelectView}
        onLogout={() => void handleLogout()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopHeader
          tasaBcv={tasaBcv}
          tasaParalela={tasaParalela}
          bcvUpdatedAt={config?.bcvRateUpdatedAt ?? null}
          onSaveRates={handleSaveRates}
          onSyncBcv={handleSyncBcv}
          session={session}
          onLogout={() => void handleLogout()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6">
          {globalError && (
            <div className="mb-4 rounded border border-danger/50 bg-danger/10 px-4 py-2.5 text-xs text-danger flex items-center justify-between">
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError('')}
                className="underline ml-4"
              >
                Cerrar
              </button>
            </div>
          )}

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

          {activeView === 'inventory' && isAdmin && (
            <InventoryView
              products={products}
              tasaBcv={tasaBcv}
              tasaParalela={tasaParalela}
              valuation={valuation}
              onOpenExcelModal={() => setShowExcelModal(true)}
              onOpenNewProductModal={() => setShowNewProductModal(true)}
            />
          )}

          {activeView === 'combos' && isAdmin && (
            <ComboBuilderView
              products={products}
              tasaBcv={tasaBcv}
              onComboCreated={async () => {
                await loadWorkspaceData(session);
              }}
            />
          )}

          {activeView === 'dashboard' && isAdmin && (
            <AnalyticsView dashboard={analytics} tasaBcv={tasaBcv} />
          )}

          {activeView === 'closing' && (
            <CashClosingView
              tasaBcv={tasaBcv}
              cashierName={session.fullName}
              summary={closingSummary}
              onClosingSaved={async () => {
                await loadWorkspaceData(session);
              }}
            />
          )}
        </main>
      </div>

      {checkoutTotals && config && (
        <CheckoutModal
          config={config}
          totals={checkoutTotals}
          cart={cart}
          tasaBcv={tasaBcv}
          cashierName={session.fullName}
          onClose={() => setCheckoutTotals(null)}
          onSaleCompleted={handleSaleCompleted}
        />
      )}

      {viewingInvoice && config && (
        <CheckoutModal
          config={config}
          totals={viewingInvoice.totals}
          cart={viewingInvoice.items}
          tasaBcv={viewingInvoice.tasaBcv}
          cashierName={viewingInvoice.cashierName}
          existingInvoice={viewingInvoice}
          onClose={() => setViewingInvoice(null)}
          onSaleCompleted={async () => {}}
        />
      )}

      {showExcelModal && isAdmin && (
        <ExcelImportModal
          tasaBcv={tasaBcv}
          tasaParalela={tasaParalela}
          onClose={() => setShowExcelModal(false)}
          onImported={async () => {
            await loadWorkspaceData(session);
          }}
        />
      )}

      {showNewProductModal && isAdmin && (
        <NewProductModal
          tasaBcv={tasaBcv}
          tasaParalela={tasaParalela}
          onClose={() => setShowNewProductModal(false)}
          onCreated={async () => {
            await loadWorkspaceData(session);
          }}
        />
      )}
    </div>
  );
}
