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
        className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      };
    case 'pending':
      return {
        label: 'Chờ thanh toán',
        className: 'border-amber-200 bg-amber-50 text-amber-700',
      };
    case 'cancelled':
      return {
        label: 'Đã hủy',
        className: 'border-slate-200 bg-slate-100 text-slate-600',
      };
    case 'failed':
      return {
        label: 'Thất bại',
        className: 'border-rose-200 bg-rose-50 text-rose-700',
      };
    default:
      return {
        label: status,
        className: 'border-slate-200 bg-slate-50 text-slate-700',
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

