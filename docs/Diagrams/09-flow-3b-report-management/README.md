# Flow 3b — Reports, Analytics & Audit Logs

Flow 3b describes the Center Manager's report dashboard, filters, empty state, exports and audit-log review.

## Report groups and API contracts

| Dashboard group | Data / endpoint | Export |
|---|---|---|
| **Revenue & Members** | Revenue: `GET /api/reports/revenue`; members: `GET /api/reports/members`. | Revenue and member reports support PDF and Excel (`.xlsx`). |
| **Class Capacity** | `GET /api/reports/classes`; occupancy, fill rate, facility/room utilization, peak hours and class statuses. | `GET /api/reports/classes/export?format=...` supports PDF, Excel and CSV; `GET /api/reports/classes.csv` is the CSV route. |
| **Booking Reconciliation** | `GET /api/reports/bookings`; booking status totals and reconciliation between `current_enrolled` and bookings occupying seats. | `GET /api/reports/bookings.csv` exports CSV. |
| **Audit Logs** | `GET /api/audit-logs` with optional `entityType`, `action`, `actorId`, `from`, `to`, `page` and `pageSize`. Center Manager only. | No audit-log export endpoint is represented in the current backend contract. |

All report endpoints enforce the Center Manager role. Date filters and additional report-specific filters are validated by the API. Revenue includes completed invoices (`invoices.payment_status = 'completed'`). A report with no matching data displays zero values or an empty state; it must not imply that an error occurred.

## Implementation status

This diagram documents the intended four-group report experience and the backend contracts. In the current `origin/main`, `Frontend/src/features/reports/README.md` is a placeholder rather than an implemented report dashboard, so this diagram does **not** claim that the Audit Logs tab or the report screens already exist in the frontend. The API/export routes listed above are present in the backend contract.

## Flow

1. Center Manager opens the dashboard and selects one of the four groups above.
2. Manager sets the date range and any report-specific filters.
3. The API enforces authorization, validates filters and queries the relevant PostgreSQL data. Audit Logs use the separate `/api/audit-logs` endpoint.
4. The dashboard displays KPI cards, charts and tables, or a clear zero/no-data state.
5. The manager can export a supported report. Class Capacity supports PDF, Excel and CSV; Booking Reconciliation supports CSV. Revenue and member reports support PDF and Excel.

## Diagram

![Flow 3b Report Management Diagram](09-flow-3b-report-management.drawio.png)

Editable diagram source: [09-flow-3b-report-management.drawio](09-flow-3b-report-management.drawio).
