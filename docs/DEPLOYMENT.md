# Deployment

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Current Status

Deployment automation is not implemented yet. This document records the runtime shape and minimum deployment expectations through Sprint 4.

## Runtime Components

- Frontend static build from `ChopDrop-Frontend/dist`.
- Backend Node.js process from `ChopDrop-Backend/dist`.
- PostgreSQL database.

## Required Environment

Backend:

- `NODE_ENV`
- `PORT`
- `API_VERSION`
- `DATABASE_URL`
- `DATABASE_SSL`
- `CORS_ORIGINS`
- `LOG_LEVEL`
- `RATE_LIMIT_WINDOW_MS`
- `RATE_LIMIT_MAX`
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

Frontend:

- `VITE_API_BASE_URL`

## Production Requirements

- `DATABASE_URL` is required in production.
- `AUTH_TOKEN_SECRET` is required in production and must be strong random secret material.
- Credentialed CORS must use an explicit origin allowlist.
- Real secrets must never be committed.
- Health and readiness endpoints must be checked by infrastructure.
- Logs must redact credentials, tokens, OTPs, and cookies.
- Refresh cookies are HttpOnly and must be Secure in production.
- Production OTP delivery must use SMTP credentials or a production email provider.
