# Sprint 4 Report

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Scope

Sprint 4 implements customer registration, customer login, account access, protected checkout, and customer order history.

## Implemented

- Separated customer registration from customer login.
- Added registration OTP purpose `REGISTRATION_VERIFY`.
- Added `pending_customer_registrations` so no customer account is created before OTP verification.
- Added customer registration with first name, last name, email, and phone.
- Added verified registration flow that creates the `CUSTOMER` user, customer profile, session, and audit records.
- Changed login so unknown emails are rejected and never create customer accounts.
- Kept legacy `/auth/request-otp` and `/auth/verify-otp` as login-only aliases.
- Added SMTP OTP email delivery with console mode for tests and local development.
- Added customer dashboard, profile, address, checkout, order list, and order detail frontend pages.
- Added Sonner toast notifications for successful and failed auth/customer actions.
- Added protected order creation, customer order list, and customer order detail APIs.
- Added backend order total recalculation from PostgreSQL menu prices.
- Added ownership protection so order creation derives the customer from the access token.

## Security Decisions

- Registration and login OTP challenges are purpose-separated.
- Login cannot create accounts.
- Registration creates users only after OTP verification succeeds.
- OTPs and refresh tokens are stored only as hashes.
- Customer profile IDs, restaurant IDs, prices, totals, payment state, and order ownership are not trusted from the frontend.
- Placing an order requires an authenticated customer.

## Database Changes

- Added migration `0002_customer_registration_flow.sql`.
- Added `REGISTRATION_VERIFY` to `otp_purpose`.
- Added required customer profile first name, last name, and phone fields.
- Added `pending_customer_registrations`.
- Added pending registration lookup index.

## Verification

Expected checks:

```bash
cd ChopDrop-Backend
npm run typecheck
npm run lint
npm run build
npm test

cd ../ChopDrop-Frontend
npm run typecheck
npm run lint
npm run build
```

## Remaining Work

- Vendor application flow.
- Vendor operational dashboard.
- Admin dashboard.
- Full production email-provider hardening.
- End-to-end browser testing.
