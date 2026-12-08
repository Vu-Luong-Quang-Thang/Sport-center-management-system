import { apiClient } from '@/lib/apiClient';

export type PaymentMethod = 'cash' | 'bank_transfer';

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  userId: string | null;
  subscriptionId: string | null;
  totalAmount: number;
  status: string;
  paymentMethod: string | null;
  createdAt: string;
  paidAt: string | null;
  collectedByUserId: string | null;
  gatewayTransactionReference: string | null;
  note: string | null;
  memberName: string | null;
  memberCode: string | null;
  packageName: string | null;
}

export interface PendingSubscription {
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

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface InvoiceQuery {
  status?: string;
  userId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export const paymentsApi = {
  listInvoices: (query: InvoiceQuery = {}) => {
    const params: Record<string, string | number | undefined> = {
      status: query.status,
      userId: query.userId,
      from: query.from,
      to: query.to,
      page: query.page,
      pageSize: query.pageSize,
    };
    return apiClient.get<PagedResult<InvoiceItem>>('/api/payments/invoices', { query: params });
  },
  getMyInvoices: () => apiClient.get<InvoiceItem[]>('/api/payments/invoices/me'),
  getPendingSubscriptions: () =>
    apiClient.get<PendingSubscription[]>('/api/payments/pending-subscriptions'),
  createInvoice: (subscriptionId: string) =>
    apiClient.post<InvoiceItem>('/api/payments/invoices', { subscriptionId }),
  collectInvoice: (invoiceId: string, paymentMethod: PaymentMethod, note: string | null) =>
    apiClient.post<InvoiceItem>(`/api/payments/invoices/${encodeURIComponent(invoiceId)}/collect`, { paymentMethod, note }),
  cancelInvoice: (invoiceId: string, reason: string | null) =>
    apiClient.post<InvoiceItem>(`/api/payments/invoices/${encodeURIComponent(invoiceId)}/cancel`, { reason }),
  getReceipt: (invoiceId: string) =>
    apiClient.getBlob(`/api/payments/invoices/${encodeURIComponent(invoiceId)}/print`),
};
