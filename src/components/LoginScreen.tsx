import { useState, type FormEvent } from 'react';
import { LockOpen } from 'lucide-react';
import { SYSTEM_USERS } from '../data/initialData';
import type { UserRole, UserSession } from '../types';
import { ChiksLogo } from './ChiksLogo';

interface LoginScreenProps {
  onLogin: (user: UserSession) => void;
  initialRole?: UserRole;
}

export function LoginScreen({ onLogin, initialRole = 'ADMIN' }: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [pin, setPin] = useState('2026');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      setError('Ingrese un PIN numérico de al menos 4 dígitos.');
      return;
    }
    const userObj = SYSTEM_USERS.find((u) => u.role === selectedRole) || SYSTEM_USERS[0];
    onLogin(userObj);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-md border border-border-subtle bg-surface p-8">
        <div className="border-b border-border-subtle pb-6 mb-6 flex flex-col items-center">
          <ChiksLogo size="lg" />
          <p className="text-xs text-on-surface-muted mt-3 text-center">
            Grupo Chiks 2026, C.A. · Terminal POS &amp; Control de Inventario
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-on-surface-muted mb-2">
              Seleccionar Operador
            </span>
            <div className="grid grid-cols-2 gap-3">
              {SYSTEM_USERS.map((u) => {
                const active = selectedRole === u.role;
                return (
                  <button
                    key={u.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(u.role);
                      setError('');
                    }}
                    className={`flex flex-col items-start rounded border p-3 text-left transition-colors duration-100 ${
                      active
                        ? 'border-primary bg-surface-elevated text-on-surface'
                        : 'border-border-subtle bg-background text-on-surface-muted hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2 mb-1">
                      <span className="text-[15px] font-semibold text-on-surface whitespace-nowrap">
                        {u.name}
                      </span>
                      <span
                        className={`text-[11px] font-mono font-medium whitespace-nowrap ${
                          active ? 'text-primary' : 'text-on-surface-muted'
                        }`}
                      >
                        {u.role}
                      </span>
                    </div>
                    <span className="text-xs text-on-surface-muted">{u.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                PIN de Acceso
              </span>
              <span className="text-[11px] font-mono text-on-surface-muted tabular-nums">
                Demo: 2026
              </span>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              placeholder="••••"
              className="w-full rounded border border-border-subtle bg-background px-4 py-3 text-center font-mono text-lg font-semibold tracking-[0.4em] text-on-surface tabular-nums placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs text-danger text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-3 text-[13px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
          >
            <LockOpen className="w-4 h-4" aria-hidden="true" />
            <span>Ingresar al Terminal</span>
          </button>
        </form>
      </div>
    </div>
  );
}
