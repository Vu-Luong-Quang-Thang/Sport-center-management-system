import { apiClient } from '@/lib/apiClient';
import type {
  CancelInvoiceRequest,
  CollectInvoiceRequest,
  InvoiceItem,
  InvoiceListQuery,
  PagedResult,
  PendingSubscriptionItem,
} from '../types/payment';

export const paymentApi = {
  getInvoices: (query?: InvoiceListQuery, signal?: AbortSignal) =>
    apiClient.get<PagedResult<InvoiceItem>>('/api/payments/invoices', {
      query: query
        ? {
            status: query.status || undefined,
            userId: query.userId || undefined,
            from: query.from || undefined,
            to: query.to || undefined,
            page: query.page,
            pageSize: query.pageSize,
          }
        : undefined,
      signal,
    }),

  getPendingSubscriptions: (userId?: string, signal?: AbortSignal) =>
    apiClient.get<PendingSubscriptionItem[]>('/api/payments/pending-subscriptions', {
      query: userId ? { userId } : undefined,
      signal,
    }),

  createInvoice: (subscriptionId: string) =>
    apiClient.post<InvoiceItem>('/api/payments/invoices', { subscriptionId }),

  collectInvoice: (id: string, payload: CollectInvoiceRequest) =>
    apiClient.post<InvoiceItem>(`/api/payments/invoices/${id}/collect`, payload),

  cancelInvoice: (id: string, payload?: CancelInvoiceRequest) =>
    apiClient.post<InvoiceItem>(`/api/payments/invoices/${id}/cancel`, payload ?? { reason: null }),

  getInvoice: (id: string) => apiClient.get<InvoiceItem>(`/api/payments/invoices/${id}`),

  async openPrintReceipt(id: string): Promise<void> {
    const blob = await apiClient.getBlob(`/api/payments/invoices/${id}/print`);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};
