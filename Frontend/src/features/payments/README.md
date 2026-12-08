# Flow 3 — Payments & Invoices (`features/payments/`)

The module integrates with the Backend Payment/Invoice API for:
- Member invoice history and invoice creation for pending subscriptions.
- Front desk/manager pending-subscription queue, invoice listing, and cash or bank-transfer collection.
- Invoice cancellation, receipt viewing, and subscription activation after successful collection.

Online gateway initiation is not provided here; the frontend only supports invoice creation and staff collection using the available backend endpoints.
