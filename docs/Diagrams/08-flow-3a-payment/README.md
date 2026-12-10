# Flow 3a — Payment, Invoice & Service Activation

Flow 3a covers invoice creation for a pending subscription, payment at the front desk or through VNPay, subscription activation after a confirmed payment, and receipt printing.

## Actors and services

| Actor/service | Responsibility |
|---|---|
| Member | Selects or renews a package, pays online, views the invoice and prints its receipt. |
| Receptionist / Center Manager | Finds a pending invoice, collects cash or bank transfer, and may cancel an unpaid invoice. |
| SmartGym API | Creates invoices and line items, generates VNPay URLs, validates callbacks, activates a subscription, and writes audit records. |
| VNPay | Processes online payment and calls the configured Return URL / IPN. |
| PostgreSQL (Supabase) | Persists subscriptions, invoices, invoice items and audit logs. |

## Main flow

1. Flow 1 creates a subscription with `payment_status = 'pending'` after the member selects a package or renewal.
2. The member, receptionist or manager creates an invoice for that pending subscription. Flow 3 creates an `invoices` row and its `invoice_items` row; both begin in `pending`.
   - API: `POST /api/payments/invoices` with `{ "subscriptionId": "..." }`.
3. The payer chooses one of the available payment paths:
   - **At the desk:** a receptionist or manager records cash / bank transfer using `POST /api/payments/invoices/{id}/collect`.
   - **VNPay online:** the authenticated invoice owner or staff requests a payment URL from `POST /api/payments/online/vnpay/{invoiceId}`. The browser is redirected to VNPay. VNPay returns to `/api/payments/online/vnpay/callback` and sends server-to-server IPN to `/api/payments/online/vnpay/ipn`.
4. For a successful VNPay response, the API validates the HMAC-SHA512 signature, invoice reference and amount before confirming payment. A payment is successful only when the signed VNPay response and transaction status are `00`.
5. Confirmation updates the invoice and subscription to `payment_status = 'completed'`, records payment time/reference, activates the subscription dates and writes an audit log in the same database transaction.
6. A declined, invalid or unsuccessful VNPay callback redirects the user with `status=failed`; it does **not** activate the package. The invoice remains pending so the member can retry or cancel it. An unpaid invoice can be cancelled through `POST /api/payments/invoices/{id}/cancel`; cancellation changes the invoice to `cancelled` and records an audit log.
7. The member or staff opens `GET /api/payments/invoices/{id}/print`. The endpoint returns an HTML receipt with a browser **Print** action; it does not generate a PDF file.

## Status and persistence rules

- Invoice `payment_status` accepts `pending`, `completed`, `cancelled` or `failed`; `paid` is not a valid persisted status.
- Subscription payment state after confirmed payment is `completed`. Do not use `paid` for invoice or subscription records.
- A payment that has not been confirmed must not activate the subscription.
- `invoice_items` stores the invoice line item; it is created with the invoice.
- A callback that is declined, has an invalid signature, or fails amount/reference validation must not mark an invoice or subscription completed.
- Cancelling an invoice applies only while it is unpaid. A completed invoice cannot be cancelled through this flow.

## Related API endpoints

| Operation | Endpoint |
|---|---|
| Create invoice and line item | `POST /api/payments/invoices` |
| Collect at desk | `POST /api/payments/invoices/{id}/collect` |
| Cancel unpaid invoice | `POST /api/payments/invoices/{id}/cancel` |
| Create VNPay URL | `POST /api/payments/online/vnpay/{invoiceId}` |
| VNPay Return URL | `GET /api/payments/online/vnpay/callback` |
| VNPay IPN | `GET /api/payments/online/vnpay/ipn` |
| HTML receipt / browser print | `GET /api/payments/invoices/{id}/print` |

## Diagram

![Flow 3a Payment Diagram](08-flow-3a-payment.drawio.png)

Editable diagram source: [08-flow-3a-payment.drawio](08-flow-3a-payment.drawio).
