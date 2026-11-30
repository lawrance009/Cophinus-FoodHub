# Security

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Implemented Through Sprint 4

- Helmet security headers.
- Strict CORS allowlist with credential support.
- API rate limiting.
- Environment validation with production `DATABASE_URL` requirement.
- Production `AUTH_TOKEN_SECRET` requirement.
- Request IDs returned through `x-request-id`.
- Structured Pino logging with redaction for authorization headers, cookies, OTP-like fields, tokens, refresh tokens, access tokens, and passwords.
- Centralized error handling with machine-readable error codes.
- API response envelopes.
- PostgreSQL readiness checks without exposing connection secrets.
- Email OTP generation, hashing, expiry, resend cooldown, attempt limits, and single-use enforcement.
- Separate OTP purposes for customer registration and customer login.
- Customer registration creates pending records only until OTP verification succeeds.
- Login OTP requests reject unknown customer emails and never auto-create accounts.
- Customer profile creation is bound to verified registration.
- Access tokens and refresh token sessions.
- Refresh token rotation and revocation.
- Account status checks.
- RBAC and resource ownership helpers.
- Vendor approval guard.
- Restaurant ownership guard foundation.
- Protected customer dashboard, profile, address, checkout, and order history endpoints.
- Order creation derives customer ownership from the authenticated token.
- Order creation reloads live menu prices from PostgreSQL and ignores frontend totals.
- Admin bootstrap without public admin registration.
- Audit logs for authentication, refresh, logout, and admin bootstrap actions.
- SMTP email delivery for OTP messages with console delivery fallback for tests and local development.

## Future Hardening

- Add CSRF protection before cross-site cookie deployment.
- Add upload MIME allowlists, file-size restrictions, generated upload names, and executable upload blocking if uploads enter scope.
- Add deeper resource-ownership tests as vendor and admin APIs are implemented.
- Add production-grade token-secret rotation and session-management operations.

## Non-Negotiable Rules

- Never log OTPs, access tokens, refresh tokens, credentials, or secrets.
- Never trust frontend prices, roles, ownership, totals, order status, payment status, or account status.
- Never create a customer from the login flow.
- Never accept customer profile IDs or order ownership IDs from the frontend.
- Never expose public admin registration.
- Never claim simulated tracking is live GPS.
