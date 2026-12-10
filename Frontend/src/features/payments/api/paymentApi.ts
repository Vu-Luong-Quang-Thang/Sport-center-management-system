import { apiClient } from '@/lib/apiClient';
import type { InvoiceItem, OnlinePaymentUrl, PagedResult, PendingSubscriptionItem } from '../types/payment';

export const paymentApi = {
  getMyInvoices: () => apiClient.get<InvoiceItem[]>('/api/payments/invoices/me'),
  listInvoices: (status?: string) => apiClient.get<PagedResult<InvoiceItem>>('/api/payments/invoices', { query: { status, page: 1, pageSize: 100 } }),
  getPendingSubscriptions: () => apiClient.get<PendingSubscriptionItem[]>('/api/payments/pending-subscriptions'),
  createInvoice: (subscriptionId: string) => apiClient.post<InvoiceItem>('/api/payments/invoices', { subscriptionId }),
  collectInvoice: (invoiceId: string, paymentMethod: 'cash' | 'bank_transfer', note?: string) => apiClient.post<InvoiceItem>(`/api/payments/invoices/${invoiceId}/collect`, { paymentMethod, note: note?.trim() || null }),
  cancelInvoice: (invoiceId: string, reason?: string) => apiClient.post<InvoiceItem>(`/api/payments/invoices/${invoiceId}/cancel`, { reason: reason?.trim() || null }),
  createOnlinePayment: (invoiceId: string) => apiClient.post<OnlinePaymentUrl>(`/api/payments/online/vnpay/${invoiceId}`),
  getReceipt: (invoiceId: string) => apiClient.getBlob(`/api/payments/invoices/${invoiceId}/print`),
};
