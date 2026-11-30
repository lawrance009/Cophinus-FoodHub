# Changelog

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development

## 0.1.0 - Sprint 1 Foundation

- Established frontend and backend project structure.
- Added Express API foundation with health and readiness endpoints.
- Added PostgreSQL connection pool architecture.
- Added config validation, security middleware, request IDs, structured logging, standardized errors, and response envelopes.
- Added React/Vite/Tailwind frontend foundation with approved ChopDrop design tokens.
- Added documentation structure and initial product, roadmap, architecture, API, security, database, auth, testing, deployment, and state-machine docs.

## 0.2.0 - Sprint 2 Database and Domain

- Added initial PostgreSQL domain migration with core V1 tables, enums, constraints, indexes, and triggers.
- Added migration and seed runners.
- Added realistic Cameroon demo data for customers, vendors, restaurants, menu categories, menu items, carts, orders, COD payments, order history, and audit logs.
- Added TypeScript domain constants for roles, statuses, fulfillment, payments, and order transitions.
- Added order state-machine tests.
- Added database schema, enum, index, and seed-volume tests.
- Updated database, domain, architecture, testing, and order state-machine documentation.

## 0.3.0 - Sprint 3 Authentication and Security

- Added passwordless Email OTP request and verification endpoints.
- Added OTP hashing, expiry, resend cooldown, three-attempt invalidation, and single-use consumption.
- Added account creation/login through OTP for customer-first onboarding.
- Added short-lived HMAC-signed access tokens.
- Added HttpOnly refresh cookie handling, hashed refresh sessions, refresh rotation, and logout revocation.
- Added authenticated `/auth/me`.
- Added RBAC, vendor approval, self-or-role, and restaurant ownership middleware helpers.
- Added controlled super-admin bootstrap script with audit logging.
- Added minimal frontend `/auth` proof page.
- Added authentication, token, session, suspended account, role, vendor approval, and ownership tests.
- Updated authentication, security, API, architecture, domain, testing, and README documentation.

## 0.4.0 - Sprint 4 Customer Registration, Checkout, and Orders

- Split customer registration from customer login.
- Added pending customer registration persistence and `REGISTRATION_VERIFY` OTP purpose.
- Added verified customer account creation with required first name, last name, email, and phone.
- Changed customer login so unknown emails are rejected and never auto-create users.
- Added SMTP OTP email delivery with console delivery for local test runs.
- Added customer dashboard, profile, address, checkout, order list, and order detail frontend flows.
- Added protected order creation and customer order APIs.
- Added backend price recalculation, ownership derivation from the authenticated customer, COD payment creation, and initial order status history.
- Added Sonner toast notifications for auth and customer workflows.
- Added tests for registration, login, OTP misuse, suspended accounts, protected checkout, order totals, and customer order ownership.
- Updated authentication, security, API, domain, database, testing, and README documentation.

## Unreleased - Sprint 5 Vendor Onboarding

- Added public vendor application submission with server-side validation and PostgreSQL persistence.
- Kept submitted applications pending review; application submission does not create a user or grant vendor access.
- Connected the vendor application form to the API and stopped storing applicant contact details in browser local storage.
- Added schema and API validation tests for normalization and rejection of client-supplied role/status fields.
