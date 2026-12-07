import { useEffect, useState } from 'react';
import { Menu, RefreshCw, UserCheck } from 'lucide-react';
import type { SessionUser } from '../../shared/types';

interface TopHeaderProps {
  tasaBcv: number;
  tasaParalela: number;
  bcvUpdatedAt: string | null;
  onSaveRates: (nextBcv: number, nextParalela: number) => Promise<void>;
  onSyncBcv: () => Promise<void>;
  session: SessionUser;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

export function TopHeader({
  tasaBcv,
  tasaParalela,
  bcvUpdatedAt,
  onSaveRates,
  onSyncBcv,
  session,
  onLogout,
  onOpenMobileMenu,
}: TopHeaderProps) {
  const [bcvInput, setBcvInput] = useState(tasaBcv.toFixed(2));
  const [paralelaInput, setParalelaInput] = useState(tasaParalela.toFixed(2));
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const isAdmin = session.role === 'ADMIN';

  useEffect(() => {
    setBcvInput(tasaBcv.toFixed(2));
  }, [tasaBcv]);

  useEffect(() => {
    setParalelaInput(tasaParalela.toFixed(2));
  }, [tasaParalela]);

  const handleCommitRates = async () => {
    if (!isAdmin || saving) return;
    const nextBcv = parseFloat(bcvInput);
    const nextPar = parseFloat(paralelaInput);
    if (!Number.isFinite(nextBcv) || nextBcv <= 0 || !Number.isFinite(nextPar) || nextPar <= 0) {
      setBcvInput(tasaBcv.toFixed(2));
      setParalelaInput(tasaParalela.toFixed(2));
      return;
    }
    if (Math.abs(nextBcv - tasaBcv) < 0.001 && Math.abs(nextPar - tasaParalela) < 0.001) {
      return;
    }
    setSaving(true);
    try {
      await onSaveRates(nextBcv, nextPar);
      setFeedback('Tasas guardadas');
      setTimeout(() => setFeedback(''), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    if (!isAdmin || syncing) return;
    setSyncing(true);
    setFeedback('');
    try {
      await onSyncBcv();
      setFeedback('BCV sincronizado');
      setTimeout(() => setFeedback(''), 2500);
    } finally {
      setSyncing(false);
    }
  };

  const formattedUpdatedAt = bcvUpdatedAt
    ? new Date(bcvUpdatedAt).toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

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
              min="0.01"
              value={bcvInput}
              onChange={(e) => setBcvInput(e.target.value)}
              onBlur={() => void handleCommitRates()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCommitRates();
              }}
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
              min="0.01"
              value={paralelaInput}
              onChange={(e) => setParalelaInput(e.target.value)}
              onBlur={() => void handleCommitRates()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCommitRates();
              }}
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
              onClick={() => void handleSync()}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-background px-3 py-1.5 text-[11px] font-medium text-on-surface transition-colors duration-100 hover:bg-surface-elevated whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-primary ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncing ? 'Sincronizando...' : 'Sync BCV'}</span>
            </button>
            <span className="text-[11px] font-medium text-on-surface-muted tabular-nums hidden xl:inline whitespace-nowrap">
              {feedback || (formattedUpdatedAt ? `BCV ${formattedUpdatedAt}` : 'BCV local')}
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
          onClick={onLogout}
          title="Cerrar sesión"
          className="inline-flex items-center gap-2 rounded border border-border-subtle bg-background px-3 py-1.5 text-xs text-on-surface transition-colors duration-100 hover:bg-surface-elevated whitespace-nowrap shrink-0"
        >
          <UserCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
          <span className="font-medium text-on-surface">{session.fullName}</span>
          <span className="text-on-surface-muted" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] font-medium text-primary">
            {session.role === 'ADMIN' ? 'ADMIN' : 'CAJERA'}
          </span>
        </button>
      </div>
    </header>
  );
}
