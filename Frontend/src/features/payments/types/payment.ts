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

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OnlinePaymentUrl {
  url: string;
  expiresAtUtc: string;
}
