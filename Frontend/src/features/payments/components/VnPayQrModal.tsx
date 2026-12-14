import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { Button, ModalDialog } from '@/components/ui';
import { paymentApi } from '../api/paymentApi';
import { formatVietnamDateTime, formatVnd, type InvoiceItem } from '../types/payment';

export interface VnPayQrSession {
  invoice: InvoiceItem;
  paymentUrl: string;
  qrDataUrl: string;
  expiresAtUtc: string;
}

export async function createVnPayQrSessionForInvoice(invoice: InvoiceItem): Promise<VnPayQrSession> {
  const paymentUrl = await paymentApi.createVnPayUrl(invoice.id);
  const qrDataUrl = await QRCode.toDataURL(paymentUrl.url, {
    width: 240,
    margin: 2,
    color: { dark: '#0A0806', light: '#FFFFFF' },
  });
  return {
    invoice,
    paymentUrl: paymentUrl.url,
    qrDataUrl,
    expiresAtUtc: paymentUrl.expiresAtUtc,
  };
}

export async function createVnPayQrSessionForSubscription(
  subscriptionId: string,
): Promise<VnPayQrSession> {
  const invoice = await paymentApi.createInvoice(subscriptionId);
  return createVnPayQrSessionForInvoice(invoice);
}

interface VnPayQrModalProps {
  session: VnPayQrSession | null;
  onClose: () => void;
  showMemberMeta?: boolean;
}

export function VnPayQrModal({ session, onClose, showMemberMeta = false }: VnPayQrModalProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [session]);

  const handleCopy = async () => {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.paymentUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = session.paymentUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2200);
  };

  return (
    <ModalDialog
      open={session !== null}
      onClose={onClose}
      title="Thanh toán VNPay 2.1.0 — Quét mã QR hoặc mở cổng"
      subtitle={
        session
          ? `Hóa đơn ${session.invoice.invoiceNumber} · ${session.invoice.packageName ?? 'Gói hội viên SmartGym'}`
          : undefined
      }
      maxWidth="md"
      footer={
        session ? (
          <>
            <Button
              variant="secondary"
              onClick={() => void handleCopy()}
              leftIcon={
                copied ? (
                  <Check className="h-4 w-4 text-[var(--scms-accent-text)]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )
              }
            >
              {copied ? 'Đã sao chép' : 'Sao chép link VNPay'}
            </Button>
            <Button
              variant="primary"
              onClick={() => window.location.assign(session.paymentUrl)}
              leftIcon={<ExternalLink className="h-4 w-4" />}
            >
              Mở cổng VNPay ngay
            </Button>
          </>
        ) : null
      }
    >
      {session ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] p-4">
            <div className="min-w-0 space-y-0.5">
              <p className="font-mono text-xs font-bold tracking-wide text-[var(--scms-accent-text)]">
                {session.invoice.invoiceNumber}
              </p>
              <p className="truncate text-sm font-bold text-[var(--scms-text)]">
                {session.invoice.packageName ?? 'Gói hội viên SmartGym'}
              </p>
              {showMemberMeta && session.invoice.memberName ? (
                <p className="truncate text-xs text-[var(--scms-text-muted)]">
                  Hội viên: {session.invoice.memberName}
                  {session.invoice.memberCode ? ` (${session.invoice.memberCode})` : ''}
                </p>
              ) : session.invoice.note ? (
                <p className="truncate text-xs text-[var(--scms-text-muted)]">
                  {session.invoice.note}
                </p>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold text-[var(--scms-text-muted)] uppercase">
                Tổng thanh toán
              </p>
              <p className="font-display text-2xl font-extrabold text-[var(--scms-text)] tabular-nums">
                {formatVnd(session.invoice.totalAmount)}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              <img
                src={session.qrDataUrl}
                alt={`Mã QR thanh toán VNPay cho hóa đơn ${session.invoice.invoiceNumber}`}
                width={240}
                height={240}
                className="block h-[220px] w-[220px] sm:h-[240px] sm:w-[240px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-[var(--scms-text-muted)]">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-2.5 py-0.5 text-[var(--scms-text-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--scms-accent-text)]" />
                QR tạo cục bộ bảo mật HMAC
              </span>
              {session.expiresAtUtc ? (
                <span className="tabular-nums">
                  Hiệu lực đến {formatVietnamDateTime(session.expiresAtUtc)}
                </span>
              ) : null}
            </div>
          </div>

          <p className="text-center text-xs leading-relaxed text-[var(--scms-text-secondary)]">
            Quét mã QR bằng camera điện thoại để mở cổng VNPay, hoặc bấm nút bên dưới để thanh toán
            trực tiếp trên trình duyệt này.
          </p>
        </div>
      ) : null}
    </ModalDialog>
  );
}

