# SD-04 — Class Session Lifecycle

This state diagram describes the lifecycle of a scheduled class session after its proposal is approved in Flow 2.

## States

| State | Meaning |
|---|---|
| **Open for Booking** | Booking is open and the class has available capacity. |
| **Full** | Confirmed bookings occupy all available seats. |
| **In Progress** | The scheduled class session is underway. |
| **Completed** | The session duration has elapsed. |
| **Cancelled** | The session was cancelled before it started. |

## Transitions

| From | To | Event / guard |
|---|---|---|
| Start | Open for Booking | Create an approved class session. |
| Open for Booking | Full | A booking is accepted and `current_enrolled >= capacity`. |
| Full | Full | A confirmed booking is cancelled while an eligible waitlisted member exists; the system promotes the oldest eligible member, so the class remains full. |
| Full | Open for Booking | A confirmed booking is cancelled, `current_enrolled < capacity`, and no eligible waitlisted member can be promoted. |
| Open for Booking / Full | In Progress | Session starts when `now >= schedule_time`. |
| In Progress | Completed | Session ends when `now >= schedule_time + duration`. |
| Open for Booking / Full | Cancelled | The session is cancelled before it starts. |

Waitlist promotion occurs as part of cancelling a booking. Do not show the class as open while the cancelled seat has already been assigned to a waitlisted member. A class already in progress cannot be cancelled.

## Flow 2 approval

Before entering this lifecycle, a class proposal must be reviewed:

`PendingApproval` → `Approved` or `Rejected`

An approved proposal creates the session at **Open for Booking**. A rejected proposal does not enter this lifecycle.

## Diagram

![SD-04 Class Session](15-sd-04-class-session.drawio.png)

Editable diagram source: [15-sd-04-class-session.drawio](15-sd-04-class-session.drawio).
