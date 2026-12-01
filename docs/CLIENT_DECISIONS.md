# Client Decisions Log

Product: Cophinus (codebase name ChopDrop)
Version: V1
Developed By: NexSolveX Team
Started: 2026-12-01

Every decision that only the client can make is listed here. Work that depends on an open
decision is paused until it is answered. When the client replies, record the answer, the date
and who confirmed it, then move the item to **Answered**.

The email to send the client is in [client/EMAIL_TO_CLIENT.md](client/EMAIL_TO_CLIENT.md).

Status key: **Open** (waiting for the client) · **Answered** · **Default used** (we built with a
sensible default the client can still change).

## 1. How Cophinus makes money (blocks Sprint R4 step 3, Mobile Money)

| # | Question | Our recommendation | Status | Answer |
|---|---|---|---|---|
| 1.1 | Who receives a customer's Mobile Money payment: the restaurant's own MoMo number, or one Cophinus number? | The restaurant's own number. Cophinus never holds customer money in V1, kitchens are paid instantly, and it works the same way as Cash on Delivery. | Open | |
| 1.2 | What percentage does Cophinus take per order? One rate for every kitchen, or a rate per kitchen? | One default rate (for example 10%) with the option to set a different rate per kitchen. | Open | |
| 1.3 | Is the percentage charged on the food total only, or also on the delivery fee? | Food total only. | Open | |
| 1.4 | Does the percentage also apply to Cash on Delivery orders? | Yes, every delivered order, however it was paid. | Open | |
| 1.5 | How do kitchens pay Cophinus its percentage? | A weekly statement every Monday for the week before; the kitchen pays by MoMo to a Cophinus number with a reference code; an admin records the payment. | Open | |
| 1.6 | How many days does a kitchen have to pay its weekly statement? | 3 days. | Open | |
| 1.7 | Cophinus's own MoMo number(s) and account name, for kitchens to pay into (MTN and/or Orange). | — | Open | |
| 1.8 | What happens when a kitchen does not pay? At what amount owed, or how many days late, is it blocked from new orders? | Reminder on the due date, warning after 3 days, blocked from new orders after 7 days late or above 50,000 XAF owed. | Open | |
| 1.9 | How long may a Mobile Money order wait for the kitchen to confirm "payment received" before it is cancelled automatically? | 15 minutes. | Open | |
| 1.10 | Later (V2): do you want an automatic payment provider (for example CinetPay, Campay or Notch Pay) that splits each payment between the kitchen and Cophinus? This needs the provider's contract and fees. | Yes, after V1 is stable. | Open | |
| 1.11 | Has a lawyer or accountant confirmed the tax and legal side of charging commission in Cameroon (invoices, VAT, business registration)? | Recommended before launch. | Open | |

## 2. Delivery

| # | Question | Our recommendation | Status | Answer |
|---|---|---|---|---|
| 2.1 | Who delivers the food in V1: each kitchen's own staff, or Cophinus riders? (Riders are not in V1.) | Each kitchen delivers its own orders. | Default used | |
| 2.2 | The delivery fee is a flat 500 XAF today. Is that right? Should it differ by city or distance? | Flat fee per city, set by admins. | Default used (500 XAF) | |
| 2.3 | Who keeps the delivery fee: the kitchen or Cophinus? | The kitchen, because it does the delivery. | Open | |
| 2.4 | Which cities and areas are served at launch? | — | Open | |

## 3. Brand, domain and accounts

| # | Question | Our recommendation | Status | Answer |
|---|---|---|---|---|
| 3.1 | The client's legal or company name, to replace `[CLIENT NAME]` in the documents and the site footer. | — | Open | |
| 3.2 | The website domain (for example `cophinus.cm`). Used for links in emails (`APP_PUBLIC_URL`). | — | Open | |
| 3.3 | The email address emails are sent from (for example `no-reply@cophinus.cm`) and who manages that mailbox. | A domain address, not a Gmail address, so emails do not land in spam. | Open | |
| 3.4 | Support contact customers and kitchens should see (phone, WhatsApp, email). | — | Open | |
| 3.5 | Who are the first admins? (Name and email of each person who will review kitchens.) | — | Open | |

## 4. Hosting and running costs

| # | Question | Our recommendation | Status | Answer |
|---|---|---|---|---|
| 4.1 | Where will Cophinus be hosted, and who pays the monthly bill? | A managed host with PostgreSQL included; we can compare options and prices. | Open | |
| 4.2 | Photo storage provider (S3-compatible) for dish photos. | Cloudflare R2 (low cost, no download fees) or the host's own object storage. | Open | |
| 4.3 | Expected size at launch: number of kitchens and orders per day. This decides how many servers to start with. | — | Open | |

## 5. Policies

| # | Question | Our recommendation | Status | Answer |
|---|---|---|---|---|
| 5.1 | Terms of service and privacy policy: will the client provide them, or should we draft a starting version for their lawyer? | We draft, their lawyer approves. | Open | |
| 5.2 | Refund rule: what happens when a customer paid by MoMo and the kitchen then cannot cook the order? | The kitchen refunds the customer directly by MoMo within 24 hours; admins can see and follow up. | Open | |

## Answered

None yet.
