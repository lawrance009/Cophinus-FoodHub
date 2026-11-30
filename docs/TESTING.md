# Testing

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Current Verification

Backend checks:

```bash
cd ChopDrop-Backend
npm run typecheck
npm run lint
npm run build
npm test
```

Frontend checks:

```bash
cd ChopDrop-Frontend
npm run typecheck
npm run lint
npm run build
```

## Sprint 1 Coverage

- Backend TypeScript type checking.
- Backend ESLint.
- Backend build.
- Backend API tests for health and readiness.
- Frontend TypeScript type checking.
- Frontend ESLint.
- Frontend production build.

## Sprint 2 Coverage

- Database table existence checks.
- Required enum value checks.
- Ownership and lookup index checks.
- Demo seed volume checks.
- Health and readiness checks against configured PostgreSQL.
- Order state-machine tests for delivery, pickup, invalid jumps, and customer cancellation.

## Sprint 3 Coverage

- OTP hashing and verification.
- Refresh-token hashing.
- Access-token signing, verification, tamper rejection, and expiry rejection.
- OTP request and development delivery proof.
- OTP resend cooldown.
- Three wrong OTP attempts and challenge invalidation.
- Single-use OTP consumption through the successful login path.
- Original customer-first OTP account creation path, now superseded by Sprint 4 registration-specific OTP verification.
- Protected `/auth/me` access token checks.
- Refresh session rotation and stale refresh-token rejection.
- Logout refresh-session revocation.
- Suspended account authentication blocking.
- Customer blocked from admin-only route.
- Pending vendor blocked from operational route.
- Vendor restaurant ownership enforcement.

## Sprint 4 Coverage

- Customer registration request creates pending registration data without creating a user.
- Registration input validation rejects invalid names, email, and phone values.
- Existing user email cannot register a second customer account.
- Registration OTP verification creates the customer user, linked customer profile, session, and audit logs.
- Registration OTP reuse is rejected.
- Expired registration OTP is rejected without account creation.
- Three wrong registration OTP attempts invalidate the challenge without account creation.
- Existing customer login OTP request and verification create a session.
- Unknown login emails return `404` and do not create users.
- Legacy login aliases remain login-only.
- Registration OTP challenges cannot authenticate the login flow.
- Suspended customers cannot request login OTPs or use protected customer endpoints.
- Protected checkout rejects unauthenticated order creation.
- Order creation rejects spoofed customer ownership fields.
- Order creation recalculates totals from PostgreSQL menu prices.
- Customer order listing and detail endpoints enforce ownership.

## Current Backend Test Result

Run `npm test` after applying migrations. The backend test runner forces `EMAIL_DELIVERY_MODE=console` so local test runs do not send real SMTP messages.

## Required Future Test Areas

- Cross-restaurant cart rejection.
- Unavailable item rejection.
- Vendor order command authorization.
- Admin audit logging.
- Frontend responsive and accessibility checks.
- End-to-end golden path.
