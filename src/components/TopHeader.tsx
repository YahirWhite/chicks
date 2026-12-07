import { useState } from 'react';
import { Menu, RefreshCw, UserCheck } from 'lucide-react';
import type { UserSession } from '../types';

interface TopHeaderProps {
  tasaBcv: number;
  setTasaBcv: (val: number) => void;
  tasaParalela: number;
  setTasaParalela: (val: number) => void;
  session: UserSession;
  onSwitchUser: () => void;
  onOpenMobileMenu: () => void;
}

export function TopHeader({
  tasaBcv,
  setTasaBcv,
  tasaParalela,
  setTasaParalela,
  session,
  onSwitchUser,
  onOpenMobileMenu,
}: TopHeaderProps) {
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState('BCV 14:30');
  const isAdmin = session.role === 'ADMIN';

  const handleSyncBcv = () => {
    if (!isAdmin || syncing) return;
    setSyncing(true);
    setTimeout(() => {
      setTasaBcv(46.85);
      setSyncing(false);
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setLastSync(`Sincronizado ${hh}:${mm}`);
    }, 350);
  };

  return (
    <header className="h-16 shrink-0 bg-surface border-b border-border-subtle px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir navegación"
          className="lg:hidden rounded border border-border-subtle bg-background p-2 text-on-surface-muted hover:text-on-surface shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <label className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
            Tasa BCV
          </span>
          {isAdmin ? (
            <input
              type="number"
              step="0.01"
              min="1"
              value={tasaBcv}
              onChange={(e) => setTasaBcv(Math.max(1, parseFloat(e.target.value) || 0))}
              className="w-20 sm:w-24 rounded border border-border-subtle bg-background px-2.5 py-1.5 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          ) : (
            <input
              type="text"
              readOnly
              disabled
              value={tasaBcv.toFixed(2)}
              className="w-20 rounded border border-border-subtle bg-background px-2.5 py-1.5 font-mono text-xs text-on-surface-muted tabular-nums cursor-not-allowed opacity-80"
            />
          )}
        </label>

        <label className="hidden sm:flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted whitespace-nowrap">
            Tasa Paralela
          </span>
          {isAdmin ? (
            <input
              type="number"
              step="0.01"
              min="1"
              value={tasaParalela}
              onChange={(e) => setTasaParalela(Math.max(1, parseFloat(e.target.value) || 0))}
              className="w-24 rounded border border-border-subtle bg-background px-2.5 py-1.5 font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          ) : (
            <input
              type="text"
              readOnly
              disabled
              value={tasaParalela.toFixed(2)}
              className="w-20 rounded border border-border-subtle bg-background px-2.5 py-1.5 font-mono text-xs text-on-surface-muted tabular-nums cursor-not-allowed opacity-80"
            />
          )}
        </label>

        {isAdmin ? (
          <>
            <button
              type="button"
              onClick={handleSyncBcv}
              className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-background px-3 py-1.5 text-[11px] font-medium text-on-surface transition-colors duration-100 hover:bg-surface-elevated whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-primary ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncing ? 'Sincronizando...' : 'Sync BCV'}</span>
            </button>
            <span className="text-[11px] font-medium text-on-surface-muted tabular-nums hidden xl:inline whitespace-nowrap">
              {lastSync}
            </span>
          </>
        ) : (
          <span className="hidden md:inline-block rounded border border-border-subtle bg-background px-2.5 py-1 text-[11px] font-medium text-on-surface-muted whitespace-nowrap">
            Solo lectura
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onSwitchUser}
          title="Cambiar operador o turno"
          className="inline-flex items-center gap-2 rounded border border-border-subtle bg-background px-3 py-1.5 text-xs text-on-surface transition-colors duration-100 hover:bg-surface-elevated whitespace-nowrap shrink-0"
        >
          <UserCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
          <span className="font-medium text-on-surface">{session.name}</span>
          <span className="text-on-surface-muted" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] font-medium text-primary">
            {session.role}
          </span>
        </button>
      </div>
    </header>
  );
}
