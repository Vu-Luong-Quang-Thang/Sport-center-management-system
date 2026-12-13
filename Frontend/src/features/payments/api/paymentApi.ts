import { apiClient } from '@/lib/apiClient';
import type {
  InvoiceItem,
  InvoiceListQuery,
  OnlinePaymentUrl,
  PagedResult,
  PaymentMethod,
  PendingSubscriptionItem,
} from '../types/payment';

export const paymentApi = {
  getMyInvoices(): Promise<InvoiceItem[]> {
    return apiClient.get<InvoiceItem[]>('/api/payments/invoices/me');
  },

  listInvoices(query: InvoiceListQuery = {}): Promise<PagedResult<InvoiceItem>> {
    return apiClient.get<PagedResult<InvoiceItem>>('/api/payments/invoices', {
      query: {
        status: query.status,
        userId: query.userId,
        from: query.from,
        to: query.to,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
      },
    });
  },

  getInvoice(invoiceId: string): Promise<InvoiceItem> {
    return apiClient.get<InvoiceItem>(`/api/payments/invoices/${invoiceId}`);
  },

  getPendingSubscriptions(userId?: string): Promise<PendingSubscriptionItem[]> {
    return apiClient.get<PendingSubscriptionItem[]>('/api/payments/pending-subscriptions', {
      query: { userId },
    });
  },

  createInvoice(subscriptionId: string): Promise<InvoiceItem> {
    return apiClient.post<InvoiceItem>('/api/payments/invoices', { subscriptionId });
  },

  collectInvoice(invoiceId: string, paymentMethod: PaymentMethod, note?: string): Promise<InvoiceItem> {
    return apiClient.post<InvoiceItem>(`/api/payments/invoices/${invoiceId}/collect`, {
      paymentMethod,
      note: note?.trim() || null,
    });
  },

  cancelInvoice(invoiceId: string, reason?: string): Promise<InvoiceItem> {
    return apiClient.post<InvoiceItem>(`/api/payments/invoices/${invoiceId}/cancel`, {
      reason: reason?.trim() || null,
    });
  },

  createVnPayUrl(invoiceId: string): Promise<OnlinePaymentUrl> {
    return apiClient.post<OnlinePaymentUrl>(`/api/payments/online/vnpay/${invoiceId}`);
  },

  async openPrintableReceipt(invoiceId: string): Promise<void> {
    const htmlBlob = await apiClient.getBlob(`/api/payments/invoices/${invoiceId}/print`);
    const typedBlob = new Blob([htmlBlob], { type: 'text/html; charset=utf-8' });
    const blobUrl = URL.createObjectURL(typedBlob);
    const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      URL.revokeObjectURL(blobUrl);
      throw new Error('Trình duyệt đã chặn cửa sổ bật lên. Hãy cho phép pop-up để xem biên nhận.');
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  },
};

