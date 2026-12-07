import {
  BarChart3,
  Calculator,
  Layers,
  Lock,
  LogOut,
  Package,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { UserRole } from '../../shared/types';
import type { ViewId } from '../ui-types';
import { ChiksLogo } from './ChiksLogo';

interface SidebarProps {
  role: UserRole;
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  onLogout: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  role,
  activeView,
  onSelectView,
  onLogout,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const isAdmin = role === 'ADMIN';

  const navItems: { id: ViewId; label: string; icon: typeof ShoppingBag }[] = isAdmin
    ? [
        { id: 'pos', label: 'POS · Facturación', icon: ShoppingBag },
        { id: 'inventory', label: 'Inventario', icon: Package },
        { id: 'combos', label: 'Creador de Combos', icon: Layers },
        { id: 'dashboard', label: 'Panel Analítico', icon: BarChart3 },
        { id: 'closing', label: 'Cierre de Caja', icon: Calculator },
      ]
    : [
        { id: 'pos', label: 'Facturación (POS)', icon: ShoppingBag },
        { id: 'closing', label: 'Cierre de Caja', icon: Calculator },
      ];

  const handleSelect = (id: ViewId) => {
    if (!isAdmin && id !== 'pos' && id !== 'closing') return;
    onSelectView(id);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <aside className="w-64 shrink-0 h-full min-h-screen bg-surface border-r border-border-subtle flex flex-col justify-between">
      <div>
        <div className="px-4 py-5 border-b border-border-subtle flex items-center justify-between">
          <ChiksLogo size="md" />
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú"
              className="lg:hidden rounded p-1.5 text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav aria-label="Navegación principal" className="p-3 flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded px-3.5 py-2.5 text-left transition-colors duration-100 whitespace-nowrap ${
                  isActive
                    ? 'bg-primary-tint border border-primary text-primary'
                    : 'border border-transparent text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="text-[13px] font-semibold truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-border-subtle flex flex-col gap-2">
        <div className="px-3 py-2 rounded bg-background border border-border-subtle">
          <div className="text-[11px] font-medium text-on-surface-muted">
            {isAdmin ? 'Caja Activa' : 'Modo Restringido'}
          </div>
          <div className="text-xs text-on-surface font-mono tabular-nums mt-0.5">
            {isAdmin ? 'TERMINAL-01 · CARACAS' : 'CAJA-01 · LA CANDELARIA'}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded border border-border-subtle bg-background px-3.5 py-2 text-xs text-on-surface-muted transition-colors duration-100 hover:bg-surface-elevated hover:text-on-surface whitespace-nowrap"
        >
          {isAdmin ? (
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isAdmin ? 'Bloquear / Cerrar Sesión' : 'Cerrar Sesión'}</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 no-print">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
