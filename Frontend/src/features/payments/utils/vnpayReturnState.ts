export type VnPayReturnViewState = 'verifying' | 'completed' | 'pending' | 'failed';

export interface VnPayReturnStateInput {
  loading: boolean;
  invoiceId: string | null;
  invoiceStatus: string | null;
  statusParam: string;
  errorCode: string | null;
  hasLoadError: boolean;
}

export interface VnPayReturnResolution {
  viewState: VnPayReturnViewState;
  isVerifiedCompleted: boolean;
  isSpoofedOrUnconfirmedCompletedParam: boolean;
}

/**
 * Resolves the VNPay return screen state exclusively from the backend-verified invoice.
 * URL query params (such as `?status=completed`) are NEVER trusted to mark a payment as completed.
 */
export function resolveVnPayReturnState(input: VnPayReturnStateInput): VnPayReturnResolution {
  const normalizedInvoiceStatus = (input.invoiceStatus ?? '').trim().toLowerCase();
  const normalizedUrlStatus = input.statusParam.trim().toLowerCase();

  if (input.loading) {
    return {
      viewState: 'verifying',
      isVerifiedCompleted: false,
      isSpoofedOrUnconfirmedCompletedParam: false,
    };
  }

  if (normalizedInvoiceStatus === 'completed') {
    return {
      viewState: 'completed',
      isVerifiedCompleted: true,
      isSpoofedOrUnconfirmedCompletedParam: false,
    };
  }

  if (normalizedInvoiceStatus === 'pending') {
    return {
      viewState: 'pending',
      isVerifiedCompleted: false,
      isSpoofedOrUnconfirmedCompletedParam: normalizedUrlStatus === 'completed',
    };
  }

  return {
    viewState: 'failed',
    isVerifiedCompleted: false,
    isSpoofedOrUnconfirmedCompletedParam: normalizedUrlStatus === 'completed',
  };
}
