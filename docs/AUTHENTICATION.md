# Authentication

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Architecture: Modular Monolith  
Frontend: React + TypeScript  
Backend: Node.js + Express + TypeScript  
Database: PostgreSQL  

## Current Status

Sprint 4 extends the V1 passwordless Email OTP foundation with separate customer registration and customer login flows.

Implemented:

- Customer registration OTP request.
- Customer registration OTP verification.
- Customer account creation only after successful registration OTP verification.
- Existing customer login OTP request.
- Existing customer login OTP verification.
- Legacy login aliases for `/request-otp` and `/verify-otp`.
- Unknown login email rejection without account creation.
- Customer profile creation during verified registration.
- Customer dashboard/account protection.
- Customer address management protection.
- Customer order history protection.
- Protected checkout order creation.
- 3-minute OTP expiration.
- 3 wrong-attempt limit.
- Third wrong attempt invalidates the challenge.
- OTP hashing before persistence.
- Single-use OTP challenge consumption.
- OTP purpose separation between `LOGIN` and `REGISTRATION_VERIFY`.
- Newest active challenge invalidation when a replacement OTP is issued.
- Resend cooldown.
- Short-lived HMAC-signed access tokens.
- HttpOnly refresh cookie.
- Server-side `auth_sessions` refresh session storage.
- Refresh-token hashing.
- Refresh rotation.
- Logout and refresh-session revocation.
- Account status checks.
- Reusable RBAC helpers.
- Vendor approval guard.
- Restaurant ownership guard foundation.
- Controlled super-admin bootstrap script.
- SMTP-backed OTP email delivery with console delivery fallback.

Not implemented yet:

- Vendor application flow.
- Admin dashboard.
- Full vendor/admin protected feature routes.

## Registration Flow

```text
Enter first name, last name, email, and phone
Send registration OTP
Verify within 3 minutes
Create CUSTOMER user
Create linked customer profile
Create session
Redirect to dashboard or protected checkout
```

Registration is intentionally separate from login. A pending registration lives in `pending_customer_registrations`; no `users` or `customer_profiles` row is created until the registration OTP is verified successfully.

## Login Flow

```text
Enter registered customer email
Send login OTP
Verify within 3 minutes
Create session
Redirect to dashboard or protected checkout
```

Login never creates a customer account. If the email does not belong to an active, verified customer account with a customer profile, the API rejects the request.

## OTP Rules

- OTP expires after 3 minutes by default.
- Maximum wrong attempts is 3 by default.
- OTP is generated with Node crypto.
- OTP is hashed with an HMAC before persistence.
- OTP is never stored in plaintext.
- OTP is single-use.
- Only active, unconsumed, uninvalidated challenges are usable.
- A successful verify consumes the challenge.
- Expired challenges are invalidated when verification is attempted.
- The resend cooldown defaults to 60 seconds.
- Development and test responses include `developmentOtp` to prove the flow without an email provider.
- Production responses never include the OTP.
- Registration and login challenges are not interchangeable.

## Session Rules

- Access token default lifetime is 15 minutes.
- Refresh session default lifetime is 7 days.
- Refresh token is stored in an HttpOnly cookie.
- Refresh token is hashed in `auth_sessions`.
- Refresh rotates the refresh token and revokes the previous session.
- Logout revokes the refresh session and clears the cookie.
- Suspended or deactivated accounts cannot authenticate or refresh.

## Endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/register/verify`
- `POST /api/v1/auth/login/otp/request`
- `POST /api/v1/auth/login/otp/verify`
- `POST /api/v1/auth/request-otp`
- `POST /api/v1/auth/verify-otp`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/logout`

The `/request-otp` and `/verify-otp` endpoints are kept as login aliases for compatibility.

## Environment

Important variables:

- `AUTH_TOKEN_SECRET`
- `AUTH_ACCESS_TOKEN_TTL_MINUTES`
- `AUTH_REFRESH_TOKEN_TTL_DAYS`
- `AUTH_REFRESH_COOKIE_NAME`
- `OTP_EXPIRY_MINUTES`
- `OTP_RESEND_COOLDOWN_SECONDS`
- `OTP_MAX_ATTEMPTS`
- `EMAIL_DELIVERY_MODE`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `BOOTSTRAP_SUPER_ADMIN_EMAIL`

`AUTH_TOKEN_SECRET` is required in production. Local development uses a built-in development-only fallback if no secret is configured.

## Super Admin Bootstrap

There is no public admin registration.

The first super admin is created or promoted with:

```bash
cd ChopDrop-Backend
npm run admin:bootstrap
```

The script reads `BOOTSTRAP_SUPER_ADMIN_EMAIL`, upserts that account as `SUPER_ADMIN`, verifies the email, activates the account, and records an audit log.
