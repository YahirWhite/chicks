import { useState } from 'react';
import { CheckCircle2, FileText, Plus, Printer, Trash2, X } from 'lucide-react';
import type { AppConfigDTO, PaymentMethod } from '../../shared/types';
import type {
  CartItem,
  CheckoutTotals,
  InvoiceRecord,
  PaymentLine,
} from '../ui-types';
import { formatBs, formatUsd, PAYMENT_METHODS } from '../utils/formatters';
import { ChiksLogo } from './ChiksLogo';

interface CheckoutModalProps {
  config: AppConfigDTO;
  totals: CheckoutTotals;
  cart: CartItem[];
  tasaBcv: number;
  cashierName: string;
  existingInvoice?: InvoiceRecord | null;
  onClose: () => void;
  onSaleCompleted: (invoice: InvoiceRecord) => Promise<void>;
}

export function CheckoutModal({
  config,
  totals,
  cart,
  tasaBcv,
  cashierName,
  existingInvoice = null,
  onClose,
  onSaleCompleted,
}: CheckoutModalProps) {
  const isReadOnlyPreview = Boolean(existingInvoice);

  const [payments, setPayments] = useState<PaymentLine[]>(() =>
    existingInvoice
      ? existingInvoice.payments
      : [
          {
            id: 1,
            method: 'EFECTIVO',
            currency: 'USD',
            amount: totals.totalUsd.toFixed(2),
            reference: '',
          },
        ],
  );
  const [pdfFormat, setPdfFormat] = useState<'A4' | 'TICKET'>('A4');
  const [confirmedInvoice, setConfirmedInvoice] = useState<InvoiceRecord | null>(
    existingInvoice,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pdfMessage, setPdfMessage] = useState('');

  const activeItems = existingInvoice ? existingInvoice.items : cart;
  const activeTotals = existingInvoice ? existingInvoice.totals : totals;
  const activeRate = existingInvoice ? existingInvoice.tasaBcv : tasaBcv;
  const activeNumber = confirmedInvoice?.number ?? existingInvoice?.number ?? 'POR ASIGNAR';
  const activeCashier = existingInvoice ? existingInvoice.cashierName : cashierName;

  const addPaymentLine = () => {
    const paidSoFar = payments.reduce((acc, line) => {
      const val = parseFloat(line.amount) || 0;
      return acc + (line.currency === 'BS' ? val / activeRate : val);
    }, 0);
    const remUsd = Math.max(0, activeTotals.totalUsd - paidSoFar);
    const remBs = remUsd * activeRate;

    setPayments((prev) => [
      ...prev,
      {
        id: Date.now(),
        method: 'PAGO_MOVIL',
        currency: 'BS',
        amount: remBs > 0 ? remBs.toFixed(2) : '0.00',
        reference: '',
      },
    ]);
  };

  const updateLine = (id: number, field: keyof PaymentLine, value: string) => {
    setPayments((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        if (field === 'method') {
          const method = value as PaymentMethod;
          const meta = PAYMENT_METHODS.find((m) => m.id === method);
          return {
            ...line,
            method,
            currency: meta?.currency ?? 'USD',
          };
        }
        return { ...line, [field]: value };
      }),
    );
  };

  const removeLine = (id: number) => {
    if (payments.length <= 1) return;
    setPayments((prev) => prev.filter((line) => line.id !== id));
  };

  const paidUsd = payments.reduce((acc, line) => {
    const val = parseFloat(line.amount) || 0;
    return acc + (line.currency === 'BS' ? val / activeRate : val);
  }, 0);

  const remainingUsd = Math.max(0, Number((activeTotals.totalUsd - paidUsd).toFixed(2)));
  const remainingBs = Number((remainingUsd * activeRate).toFixed(2));
  const isSettled = remainingUsd <= 0.01;

  const dateStr =
    confirmedInvoice?.dateStr ||
    existingInvoice?.dateStr ||
    new Date().toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

  const handleConfirm = async () => {
    if (!isSettled || confirmedInvoice || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const validPayments = payments
        .map((p) => ({
          method: p.method,
          currency: p.currency,
          amountOriginal: Number((parseFloat(p.amount) || 0).toFixed(2)),
          reference: p.reference.trim() || undefined,
        }))
        .filter((p) => p.amountOriginal > 0);

      const saleRes = await window.chiksApi.sales.create({
        discountUsd: activeTotals.discountUsd,
        applyWholesale: false,
        items: activeItems.map((item) => ({
          productId: item.id,
          quantity: item.qty,
        })),
        payments: validPayments,
      });

      if (!saleRes.ok || !saleRes.data) {
        setError(saleRes.error ?? 'No se pudo registrar la venta.');
        return;
      }

      const invoice: InvoiceRecord = {
        saleId: saleRes.data.id,
        number: saleRes.data.invoiceNumber,
        dateStr,
        tasaBcv: Number(saleRes.data.bcvRateAtSale ?? activeRate),
        cashierName: activeCashier,
        items: activeItems,
        totals: activeTotals,
        payments,
      };
      setConfirmedInvoice(invoice);
      await onSaleCompleted(invoice);

      const pdfRes = await window.chiksApi.sales.generateDeliveryNotePdf({
        saleId: saleRes.data.id,
        openAfterGenerate: true,
      });
      if (pdfRes.ok && pdfRes.data) {
        setPdfMessage(`PDF generado en: ${pdfRes.data.filePath}`);
      }
    } catch {
      setError('Error registrando la venta en la base de datos.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    const targetId = confirmedInvoice?.saleId ?? existingInvoice?.saleId;
    if (!targetId) {
      window.print();
      return;
    }
    const pdfRes = await window.chiksApi.sales.generateDeliveryNotePdf({
      saleId: targetId,
      openAfterGenerate: true,
    });
    if (pdfRes.ok && pdfRes.data) {
      setPdfMessage(`PDF abierto desde: ${pdfRes.data.filePath}`);
    } else {
      window.print();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Checkout de Pagos Mixtos y Vista Previa PDF"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-6xl rounded-md border border-border-subtle bg-surface overflow-hidden my-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle px-6 py-4 no-print">
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Checkout de Pagos Mixtos y Vista Previa PDF
            </h2>
            <p className="text-xs text-on-surface-muted tabular-nums">
              Nota de Entrega #{activeNumber} · Tasa BCV {activeRate.toFixed(2)} Bs/$ · Cajero:{' '}
              {activeCashier}
            </p>
          </div>
          <div className="flex items-center gap-5">
            <div className="hidden sm:flex items-center gap-4 tabular-nums">
              <div className="text-right">
                <div className="text-[11px] text-on-surface-muted">Total Divisas</div>
                <div className="font-headline text-lg font-semibold text-on-surface">
                  {formatUsd(activeTotals.totalUsd)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-on-surface-muted">Total Bolívares</div>
                <div className="font-headline text-lg font-semibold text-primary">
                  {formatBs(activeTotals.totalBs)}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Cerrar modal"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-subtle bg-background text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle">
          {/* Columna Izquierda: Pagos Mixtos */}
          <section className="lg:col-span-7 p-6 flex flex-col gap-5 no-print">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-[15px] font-semibold text-on-surface">
                División de Pagos (Multi-Moneda)
              </h3>
              {!confirmedInvoice && (
                <button
                  type="button"
                  onClick={addPaymentLine}
                  className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-background px-3 py-1.5 text-[11px] font-medium text-on-surface hover:bg-surface-elevated whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Agregar Método</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2.5 max-h-64 overflow-y-auto">
              {payments.map((line) => (
                <div
                  key={line.id}
                  className="grid grid-cols-12 gap-2 items-center rounded border border-border-subtle bg-background p-2.5"
                >
                  <div className="col-span-12 sm:col-span-4">
                    <select
                      disabled={Boolean(confirmedInvoice)}
                      value={line.method}
                      onChange={(e) => updateLine(line.id, 'method', e.target.value)}
                      className="w-full rounded border border-border-subtle bg-surface px-2.5 py-2 text-xs text-on-surface focus:border-primary focus:outline-none disabled:opacity-60"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={Boolean(confirmedInvoice)}
                      value={line.amount}
                      onChange={(e) => updateLine(line.id, 'amount', e.target.value)}
                      placeholder={line.currency === 'BS' ? 'Monto Bs.' : 'Monto $'}
                      className="w-full rounded border border-border-subtle bg-surface px-2.5 py-2 text-right font-mono text-xs text-on-surface tabular-nums focus:border-primary focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-4">
                    <input
                      type="text"
                      disabled={Boolean(confirmedInvoice)}
                      value={line.reference}
                      onChange={(e) => updateLine(line.id, 'reference', e.target.value)}
                      placeholder="Ref. / Últimos 4 dígitos"
                      className="w-full rounded border border-border-subtle bg-surface px-2.5 py-2 font-mono text-xs text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={Boolean(confirmedInvoice) || payments.length <= 1}
                      onClick={() => removeLine(line.id)}
                      className="h-8 w-8 rounded text-on-surface-muted hover:text-danger flex items-center justify-center disabled:opacity-30"
                      aria-label="Eliminar línea de pago"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded border border-border-subtle bg-background p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                  Saldo Restante por Pagar
                </div>
                <div className="text-xs text-on-surface-muted tabular-nums mt-0.5">
                  Abonado: {formatUsd(paidUsd)} ({formatBs(paidUsd * activeRate)})
                </div>
              </div>
              <div
                className={`font-headline text-lg font-semibold tabular-nums text-right ${
                  isSettled ? 'text-success' : 'text-danger'
                }`}
              >
                {isSettled
                  ? 'Saldado (Bs. 0,00)'
                  : `${formatBs(remainingBs)} · ${formatUsd(remainingUsd)}`}
              </div>
            </div>

            {error && (
              <div className="rounded border border-danger/50 bg-danger/10 px-4 py-3 text-xs text-danger">
                {error}
              </div>
            )}

            {confirmedInvoice && (
              <div className="rounded border border-primary bg-primary-tint px-4 py-3 text-xs text-primary flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Nota de Entrega #{activeNumber} confirmada e inventario descontado en SQLite.
                  {pdfMessage ? ` ${pdfMessage}` : ''}
                </span>
              </div>
            )}

            <div className="mt-auto pt-2 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-border-subtle bg-background px-4 py-3 text-[13px] font-semibold text-on-surface hover:bg-surface-elevated whitespace-nowrap"
              >
                {confirmedInvoice ? 'Cerrar y Volver al POS' : 'Volver al POS'}
              </button>

              {!confirmedInvoice && !isReadOnlyPreview ? (
                <button
                  type="button"
                  disabled={!isSettled || submitting}
                  onClick={() => void handleConfirm()}
                  className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 text-[13px] font-semibold text-on-primary hover:bg-primary-hover transition-colors duration-100 disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'Procesando...' : 'Confirmar y Generar PDF'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 text-[13px] font-semibold text-on-primary hover:bg-primary-hover transition-colors duration-100 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Abrir / Descargar PDF</span>
                </button>
              )}
            </div>
          </section>

          {/* Columna Derecha: Vista Previa Nota de Entrega PDF */}
          <section className="lg:col-span-5 bg-background p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 no-print">
              <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-muted">
                Vista Previa · Nota de Entrega PDF
              </span>
              <div className="flex items-center gap-1 rounded border border-border-subtle bg-surface p-0.5">
                <button
                  type="button"
                  onClick={() => setPdfFormat('A4')}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    pdfFormat === 'A4'
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setPdfFormat('TICKET')}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    pdfFormat === 'TICKET'
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  Ticket 80mm
                </button>
              </div>
            </div>

            <div
              className={`rounded border border-border-subtle bg-surface p-6 flex flex-col gap-4 mx-auto transition-all ${
                pdfFormat === 'TICKET' ? 'w-full max-w-[320px]' : 'w-full'
              }`}
            >
              <div className="border-b border-border-subtle pb-4 flex flex-col items-center text-center">
                <ChiksLogo size="sm" />
                <p className="text-xs text-on-surface-muted mt-2">
                  {config.companyName}
                  {config.rif ? ` · RIF: ${config.rif}` : ''}
                </p>
                <p className="text-[11px] text-on-surface-muted">{config.address}</p>
                <p className="text-[11px] text-on-surface-muted">
                  Tel: {config.phone}
                  {config.instagram ? ` · ${config.instagram}` : ''}
                </p>
              </div>

              <div className="flex justify-between text-xs border-b border-border-subtle pb-3 tabular-nums">
                <div>
                  <div className="text-on-surface-muted">Documento</div>
                  <div className="font-mono text-on-surface font-medium">{activeNumber}</div>
                </div>
                <div className="text-right">
                  <div className="text-on-surface-muted">Fecha / Tasa</div>
                  <div className="font-mono text-on-surface">
                    {dateStr} · {activeRate.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 border-b border-border-subtle pb-3 max-h-40 overflow-y-auto">
                {activeItems.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-xs tabular-nums">
                    <div className="min-w-0">
                      <div className="text-on-surface truncate">
                        {item.qty}× {item.name}
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-muted">{item.sku}</div>
                    </div>
                    <div className="font-mono text-on-surface shrink-0">
                      {formatUsd(item.qty * item.priceUsd)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 text-xs border-b border-border-subtle pb-3 tabular-nums">
                <div className="flex justify-between text-on-surface-muted">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatUsd(activeTotals.subtotalUsd)}</span>
                </div>
                {activeTotals.discountUsd > 0 && (
                  <div className="flex justify-between text-on-surface-muted">
                    <span>Descuento</span>
                    <span className="font-mono">-{formatUsd(activeTotals.discountUsd)}</span>
                  </div>
                )}
                <div className="flex justify-between text-on-surface-muted">
                  <span>IVA (16%)</span>
                  <span className="font-mono">{formatUsd(activeTotals.ivaUsd)}</span>
                </div>
                <div className="flex justify-between text-sm text-primary font-semibold pt-1">
                  <span>TOTAL</span>
                  <span className="text-right font-mono">
                    {formatBs(activeTotals.totalBs)} ({formatUsd(activeTotals.totalUsd)})
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 text-[11px]">
                <span className="uppercase tracking-wider text-on-surface-muted mb-1">
                  Pagos Registrados
                </span>
                {payments.map((p) => {
                  const meta = PAYMENT_METHODS.find((m) => m.id === p.method);
                  const numAmt = parseFloat(p.amount) || 0;
                  return (
                    <div
                      key={p.id}
                      className="flex justify-between gap-2 text-on-surface tabular-nums"
                    >
                      <span className="truncate">
                        {meta?.label ?? p.method} {p.reference ? `(${p.reference})` : ''}
                      </span>
                      <span className="font-mono shrink-0">
                        {p.currency === 'BS' ? formatBs(numAmt) : formatUsd(numAmt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
