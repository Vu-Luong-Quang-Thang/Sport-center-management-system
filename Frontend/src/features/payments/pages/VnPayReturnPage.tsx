import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Printer,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ApiProblemAlert,
  Button,
  SkeletonCard,
  StatusBadge,
  type StatusTone,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { getRoleHomePath } from '@/lib/roles';
import { paymentApi } from '../api/paymentApi';
import {
  formatVietnamDateTime,
  formatVnd,
  getInvoiceStatusMeta,
  getPaymentMethodLabel,
  type InvoiceItem,
} from '../types/payment';
import { resolveVnPayReturnState } from '../utils/vnpayReturnState';

const VNPAY_ERROR_MESSAGES: Record<string, string> = {
  '07': 'Giao dịch bị nghi ngờ liên quan tới gian lận hoặc giao dịch bất thường.',
  '09': 'Thẻ/tài khoản chưa đăng ký dịch vụ Internet Banking tại ngân hàng.',
  '10': 'Xác thực thông tin thẻ/tài khoản không đúng quá 3 lần.',
  '11': 'Đã hết thời gian chờ thanh toán. Vui lòng tạo liên kết VNPay mới.',
  '12': 'Thẻ hoặc tài khoản của bạn đang bị khóa.',
  '13': 'Nhập sai mật khẩu xác thực giao dịch (OTP).',
  '24': 'Bạn đã hủy giao dịch thanh toán trên cổng VNPay.',
  '51': 'Tài khoản không đủ số dư để thực hiện giao dịch.',
  '65': 'Tài khoản đã vượt quá hạn mức giao dịch trong ngày.',
  '75': 'Ngân hàng thanh toán đang bảo trì.',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
  '97': 'Chữ ký xác thực từ cổng thanh toán không hợp lệ.',
  confirm_failed:
    'Không thể xác nhận giao dịch trên hệ thống (hóa đơn hoặc gói tập đã thay đổi trạng thái).',
};

function getStatusTone(status: string): StatusTone {
  switch (status.toLowerCase()) {
    case 'completed':
      return 'lime';
    case 'pending':
      return 'amber';
    case 'failed':
      return 'rose';
    default:
      return 'slate';
  }
}

export function VnPayReturnPage() {
  const { user, role } = useAuth();
  const [searchParams] = useSearchParams();
  const statusParam = (searchParams.get('status') ?? '').toLowerCase();
  const invoiceId = searchParams.get('invoiceId');
  const errorCode = searchParams.get('code');

  const [invoice, setInvoice] = useState<InvoiceItem | null>(null);
  const [loading, setLoading] = useState(Boolean(invoiceId));
  const [error, setError] = useState<unknown>(null);
  const [printing, setPrinting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadInvoice = useCallback(async () => {
    if (!invoiceId) {
      setInvoice(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await paymentApi.getInvoice(invoiceId);
      setInvoice(data);
    } catch (err) {
      setInvoice(null);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    void loadInvoice();
  }, [loadInvoice]);

  const { viewState, isVerifiedCompleted, isSpoofedOrUnconfirmedCompletedParam } =
    resolveVnPayReturnState({
      loading,
      invoiceId,
      invoiceStatus: invoice?.status ?? null,
      statusParam,
      errorCode,
      hasLoadError: error !== null,
    });

  const isVerifying = viewState === 'verifying';
  const isSuccess = isVerifiedCompleted;
  const isPending = viewState === 'pending';

  const handlePrint = async () => {
    if (!invoice || !isSuccess) return;
    setPrinting(true);
    setError(null);
    try {
      await paymentApi.openPrintableReceipt(invoice.id);
    } catch (err) {
      setError(err);
    } finally {
      setPrinting(false);
    }
  };

  const handleRetryVnPay = async () => {
    if (!invoice) return;
    setRetrying(true);
    setError(null);
    try {
      const result = await paymentApi.createVnPayUrl(invoice.id);
      window.location.href = result.url;
    } catch (err) {
      setError(err);
      setRetrying(false);
    }
  };

  const failureReason = isPending
    ? isSpoofedOrUnconfirmedCompletedParam
      ? 'Hóa đơn trên hệ thống vẫn đang ở trạng thái chờ thanh toán và chưa được VNPay xác nhận hoàn tất. Trạng thái trên đường dẫn trình duyệt không tự kích hoạt gói tập.'
      : 'Hóa đơn vẫn đang ở trạng thái chờ thanh toán. Nếu bạn vừa hoàn tất chuyển khoản trên VNPay, hãy bấm "Kiểm tra lại trạng thái" hoặc thử thanh toán lại.'
    : isSpoofedOrUnconfirmedCompletedParam
      ? 'Không thể xác minh trạng thái hoàn tất của hóa đơn từ hệ thống. Trạng thái trên đường dẫn trình duyệt không đủ điều kiện xác nhận thanh toán.'
      : errorCode
        ? VNPAY_ERROR_MESSAGES[errorCode] ??
          `Giao dịch chưa hoàn tất (mã phản hồi VNPay: ${errorCode}).`
        : 'Hệ thống chưa ghi nhận giao dịch thành công từ cổng VNPay. Vui lòng kiểm tra lại hóa đơn hoặc thử thanh toán lại.';

  const dashboardPath = getRoleHomePath(role);

  const topBarClass = isVerifying
    ? 'bg-[var(--scms-info)]'
    : isSuccess
      ? 'bg-[var(--scms-accent-hover)]'
      : isPending
        ? 'bg-[var(--scms-warn)]'
        : 'bg-[var(--scms-danger)]';

  const iconCircleClass = isVerifying
    ? 'border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] text-[var(--scms-info-text)]'
    : isSuccess
      ? 'border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] text-[var(--scms-success-text)]'
      : isPending
        ? 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]'
        : 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]';

  return (
    <div className="mx-auto flex w-full max-w-[740px] flex-col gap-5 py-2">
      {error ? (
        <ApiProblemAlert error={error} fallback="Không thể tải thông tin hóa đơn." />
      ) : null}

      <div className="relative overflow-hidden rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface)] p-6 shadow-[var(--scms-shadow-card)] sm:p-10">
        {/* Top semantic accent bar */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-1.5 ${topBarClass}`}
        />

        <div className="flex flex-col items-center gap-6">
          {/* Status Icon Circle */}
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-full border-2 ${iconCircleClass}`}
          >
            {isVerifying ? (
              <RefreshCw className="h-9 w-9 animate-spin" aria-hidden="true" />
            ) : isSuccess ? (
              <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
            ) : isPending ? (
              <Clock className="h-10 w-10" aria-hidden="true" />
            ) : (
              <XCircle className="h-10 w-10" aria-hidden="true" />
            )}
          </div>

          {/* Title & Subtitle */}
          <div className="flex flex-col items-center gap-2 text-center">
            <StatusBadge
              label={
                isVerifying
                  ? 'Đang xác minh giao dịch'
                  : isSuccess
                    ? 'Giao dịch hoàn tất'
                    : isPending
                      ? 'Chưa xác nhận thanh toán'
                      : 'Giao dịch chưa hoàn tất'
              }
              tone={isVerifying ? 'sky' : isSuccess ? 'lime' : isPending ? 'amber' : 'rose'}
              size="md"
            />
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--scms-text)] uppercase sm:text-4xl">
              {isVerifying
                ? 'Đang xác minh thanh toán'
                : isSuccess
                  ? 'Thanh toán thành công'
                  : isPending
                    ? 'Hóa đơn đang chờ thanh toán'
                    : 'Giao dịch chưa thành công'}
            </h1>
            <p className="max-w-lg text-sm text-[var(--scms-text-muted)]">
              {isVerifying ? (
                'Hệ thống đang đối chiếu trực tiếp trạng thái hóa đơn với máy chủ. Vui lòng đợi trong giây lát...'
              ) : isSuccess ? (
                <>
                  Cảm ơn hội viên{' '}
                  <span className="font-bold text-[var(--scms-text)]">
                    {user?.fullName ?? 'SmartGym'}
                  </span>{' '}
                  đã hoàn tất thanh toán qua cổng VNPay. Gói tập của bạn đã được kích hoạt.
                </>
              ) : isPending ? (
                'Hệ thống chưa ghi nhận xác nhận hoàn tất cho hóa đơn này. Vui lòng kiểm tra chi tiết bên dưới.'
              ) : (
                'Hệ thống chưa thể xác nhận thanh toán cho giao dịch này. Vui lòng xem chi tiết bên dưới.'
              )}
            </p>
          </div>

          {/* Unverified / Failed Callout */}
          {!isVerifying && !isSuccess ? (
            <div
              className={`flex w-full flex-col gap-1.5 rounded-[var(--scms-radius-card)] border p-4 ${
                isPending
                  ? 'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)]'
                  : 'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)]'
              }`}
            >
              <p
                className={`text-xs font-bold tracking-wider uppercase ${
                  isPending ? 'text-[var(--scms-warn-text)]' : 'text-[var(--scms-danger-text)]'
                }`}
              >
                {isPending
                  ? 'Trạng thái xác minh hóa đơn'
                  : `Lý do chưa hoàn tất ${errorCode ? `(Mã ${errorCode})` : ''}`}
              </p>
              <p className="text-sm leading-relaxed text-[var(--scms-text)]">{failureReason}</p>
            </div>
          ) : null}

          {/* Receipt Summary Card */}
          <div className="flex w-full flex-col gap-3.5 rounded-[var(--scms-radius-card)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] p-5 sm:p-6">
            {isVerifying ? (
              <SkeletonCard lines={4} className="border-0 bg-transparent p-0" />
            ) : invoice ? (
              <>
                <div className="flex items-center justify-between border-b border-[var(--scms-border)] pb-3">
                  <span className="text-xs font-bold tracking-wider text-[var(--scms-text-muted)] uppercase">
                    Biên nhận giao dịch điện tử
                  </span>
                  <StatusBadge
                    label={getInvoiceStatusMeta(invoice.status).label}
                    tone={getStatusTone(invoice.status)}
                  />
                </div>

                <dl className="space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Mã hóa đơn</dt>
                    <dd className="text-right font-mono text-xs font-bold text-[var(--scms-accent-text)]">
                      {invoice.invoiceNumber}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Gói tập</dt>
                    <dd className="text-right font-semibold text-[var(--scms-text)]">
                      {invoice.packageName ?? 'Gói hội viên'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Phương thức thanh toán</dt>
                    <dd className="text-right font-semibold text-[var(--scms-text-secondary)]">
                      {getPaymentMethodLabel(invoice.paymentMethod)}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Mã giao dịch VNPay</dt>
                    <dd className="text-right font-mono text-xs font-semibold text-[var(--scms-text)]">
                      {invoice.gatewayTransactionReference ?? 'Chưa ghi nhận'}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Thời điểm lập (UTC+7)</dt>
                    <dd className="text-right font-medium text-[var(--scms-text-secondary)] tabular-nums">
                      {formatVietnamDateTime(invoice.createdAt)}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-[var(--scms-text-muted)]">Thời điểm xác nhận (UTC+7)</dt>
                    <dd className="text-right font-medium text-[var(--scms-text-secondary)] tabular-nums">
                      {formatVietnamDateTime(invoice.paidAt)}
                    </dd>
                  </div>
                </dl>

                <div className="my-1 border-t border-dashed border-[var(--scms-border-strong)]" />

                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--scms-text)]">
                    {isSuccess ? 'Tổng tiền đã thanh toán' : 'Tổng tiền hóa đơn'}
                  </span>
                  <span
                    className={`font-display text-2xl font-extrabold tabular-nums ${
                      isSuccess ? 'text-[var(--scms-success-text)]' : 'text-[var(--scms-text)]'
                    }`}
                  >
                    {formatVnd(invoice.totalAmount)}
                  </span>
                </div>
              </>
            ) : (
              <p className="py-4 text-center text-sm text-[var(--scms-text-muted)]">
                Không tìm thấy thông tin hóa đơn hợp lệ từ hệ thống. Bạn có thể kiểm tra lại danh
                sách hóa đơn trong mục{' '}
                <span className="font-semibold text-[var(--scms-text)]">
                  Thanh toán &amp; Hóa đơn
                </span>
                .
              </p>
            )}
          </div>

          {/* Success Verification Strip — ONLY rendered when backend invoice status === completed */}
          {isSuccess ? (
            <div className="flex w-full items-start gap-3 rounded-[var(--scms-radius-card)] border border-[var(--scms-success-border)] bg-[var(--scms-success-bg)] p-4">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--scms-success-text)]"
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed font-medium text-[var(--scms-success-text)]">
                Giao dịch đã được hệ thống xác minh chữ ký HMAC-SHA512 và ghi nhận hoàn tất. Gói
                tập đã chuyển sang trạng thái hiệu lực và bạn có thể đặt lịch lớp ngay bây giờ.
              </p>
            </div>
          ) : null}

          {/* Pending re-check button */}
          {isPending && invoiceId ? (
            <Button
              variant="secondary"
              fullWidth
              loading={loading}
              onClick={() => void loadInvoice()}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Kiểm tra lại trạng thái hóa đơn
            </Button>
          ) : null}

          {/* Electronic Receipt Button */}
          {invoice && isSuccess ? (
            <Button
              variant="secondary"
              fullWidth
              loading={printing}
              onClick={() => void handlePrint()}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Xem &amp; In hóa đơn điện tử
            </Button>
          ) : null}

          {/* Action Row */}
          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <Link
              to="/payments"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface)] px-4 py-3 text-sm font-semibold text-[var(--scms-text)] transition-colors hover:border-[var(--scms-border-strong)] hover:bg-[var(--scms-surface-alt)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Về Thanh toán &amp; Hóa đơn
            </Link>

            {!isVerifying && isPending && invoice ? (
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                loading={retrying}
                onClick={() => void handleRetryVnPay()}
                leftIcon={<RefreshCw className="h-4 w-4" />}
                rightIcon={<ExternalLink className="h-4 w-4" />}
              >
                Thử thanh toán lại ngay
              </Button>
            ) : (
              <Link
                to={isSuccess ? '/memberships' : dashboardPath}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-[var(--scms-radius-btn)] bg-[var(--scms-accent)] px-4 py-3 text-sm font-bold text-[var(--scms-accent-ink)] shadow-xs transition-colors hover:bg-[var(--scms-accent-hover)]"
              >
                {isSuccess ? 'Vào xem gói tập của tôi' : 'Về Trang tổng quan'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>

          <p className="text-center text-xs text-[var(--scms-text-muted)]">
            Cần hỗ trợ đối soát giao dịch? Liên hệ quầy lễ tân hoặc hotline{' '}
            <span className="font-mono font-bold text-[var(--scms-accent-text)]">
              028-3822-1001
            </span>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
