export type InvoiceStatus = 'pending' | 'completed' | 'cancelled' | 'failed';
export type PaymentMethod = 'cash' | 'bank_transfer';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  userId: string | null;
  subscriptionId: string | null;
  totalAmount: number;
  status: InvoiceStatus | string;
  paymentMethod: PaymentMethod | string | null;
  createdAt: string;
  paidAt: string | null;
  collectedByUserId: string | null;
  gatewayTransactionReference: string | null;
  note: string | null;
  memberName: string | null;
  memberCode: string | null;
  packageName: string | null;
  invoiceType?: string;
}

export interface PendingSubscriptionItem {
  subscriptionId: string;
  userId: string;
  memberName: string;
  memberCode: string | null;
  packageId: string | null;
  packageName: string | null;
  billingPeriod: string | null;
  totalAmount: number;
  preferredPaymentMethod: string | null;
  startDate: string;
  endDate: string;
  createdAt: string;
  existingInvoiceId: string | null;
  existingInvoiceStatus: string | null;
}

export interface InvoiceListQuery {
  status?: string;
  userId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface OnlinePaymentUrl {
  url: string;
  expiresAtUtc: string;
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatVietnamDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getInvoiceStatusMeta(status: string): { label: string; className: string } {
  switch (status.toLowerCase()) {
    case 'completed':
      return {
        label: 'Đã thanh toán',
        className:
          'border-[var(--scms-accent-border)] bg-[var(--scms-accent-bg)] text-[var(--scms-accent-text)]',
      };
    case 'pending':
      return {
        label: 'Chờ thanh toán',
        className:
          'border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] text-[var(--scms-warn-text)]',
      };
    case 'cancelled':
      return {
        label: 'Đã hủy',
        className:
          'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-muted)]',
      };
    case 'failed':
      return {
        label: 'Thất bại',
        className:
          'border-[var(--scms-danger-border)] bg-[var(--scms-danger-bg)] text-[var(--scms-danger-text)]',
      };
    default:
      return {
        label: status,
        className:
          'border-[var(--scms-border)] bg-[var(--scms-surface-alt)] text-[var(--scms-text-secondary)]',
      };
  }
}

export function getPaymentMethodLabel(method: string | null | undefined): string {
  switch (method?.toLowerCase()) {
    case 'cash':
      return 'Tiền mặt';
    case 'bank_transfer':
      return 'Chuyển khoản / VNPay';
    default:
      return 'Chưa chọn';
  }
}

export function getInvoiceTypeMeta(invoiceType: string | null | undefined): {
  label: string;
  tone: 'lime' | 'sky' | 'amber' | 'slate';
} {
  switch (invoiceType?.toLowerCase()) {
    case 'upgrade':
      return { label: 'Nâng cấp', tone: 'lime' };
    case 'renew':
      return { label: 'Gia hạn', tone: 'sky' };
    case 'downgrade':
      return { label: 'Hạ cấp', tone: 'amber' };
    case 'single_pass':
      return { label: 'Vé lẻ', tone: 'slate' };
    case 'membership':
    default:
      return { label: 'Gói mới', tone: 'slate' };
  }
}

