import { useState, type FormEvent } from 'react';
import { LockOpen } from 'lucide-react';
import type { SessionUser } from '../../shared/types';
import { ChiksLogo } from './ChiksLogo';

interface LoginScreenProps {
  onLoginSuccess: (user: SessionUser) => void;
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (cleanUser.length < 2 || password.length < 4) {
      setError('Ingrese su usuario y contraseña / PIN para acceder.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await window.chiksApi.auth.login({
        username: cleanUser,
        password,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Credenciales inválidas.');
        return;
      }
      onLoginSuccess(res.data);
    } catch {
      setError('Error de comunicación con el servidor local.');
    } finally {
      setSubmitting(false);
    }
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
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Usuario
            </span>
            <input
              type="text"
              autoComplete="username"
              autoFocus
              required
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              placeholder="Ej. admin o caja1"
              className="w-full rounded border border-border-subtle bg-background px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
              Contraseña / PIN de Acceso
            </span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="••••••••"
              className="w-full rounded border border-border-subtle bg-background px-4 py-3 font-mono text-base text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs text-danger text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-3 text-[13px] font-semibold text-on-primary transition-colors duration-100 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
          >
            <LockOpen className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? 'Verificando...' : 'Ingresar al Terminal'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
