# Deployment

Product: Cophinus (codebase name ChopDrop)  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Current Status

Since Sprint R4 step 6 the project ships a production-shaped setup in `deploy/`: Nginx as the load
balancer and web server, two API instances, PostgreSQL, Redis, S3-compatible photo storage (MinIO) and
an email catcher (Mailpit). The hosting provider is still to be chosen by the client
(`docs/CLIENT_DECISIONS.md`, section 4).

## Runtime Components

| Component | Role | Scales by |
|---|---|---|
| Nginx (`web`) | Serves the website, spreads `/api` over the API instances (`least_conn`), per-IP edge limit, proxies `/media` to photo storage | One, or a managed load balancer |
| API (`api1`, `api2`, ...) | Express app, stateless | Adding instances |
| PostgreSQL | All business data | A bigger server, then read replicas |
| Redis | Shared rate-limit counters and the public browsing cache | One small instance; data can be lost safely |
| Object storage | Dish photos (S3 API: AWS S3, Cloudflare R2, Spaces, MinIO) | The provider |
| SMTP | Sign-in codes and partner emails | The provider |

The API keeps nothing on its own disk or in its own memory that another instance needs, so any
instance can answer any request:

- sessions are signed tokens plus refresh sessions in PostgreSQL;
- rate limits count in Redis when `REDIS_URL` is set;
- the public cache lives in Redis and is cleared by a shared version number;
- photos go to object storage (`STORAGE_DRIVER=s3` is required in production).

## Try the scaled setup on one machine

Needs Docker Desktop.

```powershell
cd deploy
copy .env.example .env
```

Edit `deploy/.env` (passwords and `AUTH_TOKEN_SECRET`), then:

```powershell
docker compose up --build
```

- Website: http://localhost:8080
- Sign-in codes and all emails: http://localhost:8025 (Mailpit)
- Photo storage console: http://localhost:9001

With `SEED_DEMO=true` the demo kitchens, customers and `superadmin@chopdrop.test` are loaded. Without
demo data, create the first admin with:

```powershell
docker compose run --rm -e BOOTSTRAP_SUPER_ADMIN_EMAIL=you@example.com migrate node dist/modules/auth/scripts/bootstrap-super-admin.js
```

Check the load balancing: `docker compose stop api1` and keep using the site; Nginx sends everything
to `api2`. `docker compose start api1` brings it back.

## Health checks and shutdown

- `GET /api/v1/health`: the process is up.
- `GET /api/v1/readiness`: PostgreSQL (and Redis when configured) answer, and the instance is not
  shutting down. Load balancers should route only to instances whose readiness is 200.
- On `SIGTERM` the instance turns readiness red at once, keeps serving requests already sent to it for
  `SHUTDOWN_DRAIN_MS`, then stops accepting, closes idle connections and its database and Redis
  connections. Set the platform's stop timeout above `SHUTDOWN_DRAIN_MS + 10s` (compose uses 20 s).
- Nginx retries a request on the other instance when one is down or answers 502/503, for requests
  that are safe to repeat.

## Required Environment

Backend (see `ChopDrop-Backend/.env.example` for defaults and comments):

- Core: `NODE_ENV`, `PORT`, `API_VERSION`, `DATABASE_URL`, `DATABASE_SSL`, `CORS_ORIGINS`, `LOG_LEVEL`,
  `APP_PUBLIC_URL`.
- Security: `AUTH_TOKEN_SECRET`, `AUTH_ACCESS_TOKEN_TTL_MINUTES`, `AUTH_REFRESH_TOKEN_TTL_DAYS`,
  `AUTH_REFRESH_COOKIE_NAME`, `OTP_EXPIRY_MINUTES`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`.
- Scale: `TRUST_PROXY` (number of proxies in front of the API: 1 behind Nginx or one cloud load
  balancer, 2 with a CDN in front of that), `REDIS_URL`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`,
  `RATE_LIMIT_AUTH_WINDOW_MS`, `RATE_LIMIT_AUTH_MAX`, `CACHE_TTL_SECONDS`, `SHUTDOWN_DRAIN_MS`.
- Email: `EMAIL_DELIVERY_MODE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
- Photos: `STORAGE_DRIVER`, `UPLOAD_MAX_BYTES`, and for S3 `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`,
  `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`, `S3_FORCE_PATH_STYLE`.
- Setup: `BOOTSTRAP_SUPER_ADMIN_EMAIL`.

Frontend: `VITE_API_BASE_URL` (`/api/v1` when Nginx serves the site and the API on one domain).

## Production Requirements

- The API refuses to start in production without `DATABASE_URL`, `AUTH_TOKEN_SECRET`,
  `EMAIL_DELIVERY_MODE=smtp` with SMTP settings, and `STORAGE_DRIVER=s3` with S3 settings.
- `TRUST_PROXY` must equal the real number of proxies. Too low and every customer shares the load
  balancer's IP for rate limits; too high and clients can fake their IP.
- Set `REDIS_URL` whenever more than one API instance runs, or each instance counts limits separately.
- Serve the site over HTTPS (the refresh cookie is `Secure` in production). Terminate TLS at the load
  balancer.
- Credentialed CORS must use an explicit origin allowlist (`CORS_ORIGINS`).
- Real secrets must never be committed (`deploy/.env` and every `.env` are git-ignored).
- Run migrations once per release (the `migrate` service), before starting new API instances.
- Logs must redact credentials, tokens, OTPs and cookies (already configured).
