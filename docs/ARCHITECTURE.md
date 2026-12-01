# Architecture

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Architecture: Modular Monolith  
Frontend: React + TypeScript  
Backend: Node.js + Express + TypeScript  
Database: PostgreSQL  

## Architecture Style

ChopDrop V1 uses a modular monolith. The backend is one Express application with clear module boundaries and shared infrastructure for configuration, database access, errors, logging, security, validation, and API responses.

## Current Implementation

Implemented through Sprint 4:

- React/Vite frontend foundation in `ChopDrop-Frontend`.
- Express/TypeScript backend foundation in `ChopDrop-Backend`.
- Strict environment validation with production database requirements.
- PostgreSQL pool architecture and readiness check.
- SQL migration runner and seed runner.
- Initial PostgreSQL domain schema.
- Domain constants for users, restaurants, payments, and orders.
- Order state-machine helper for valid transition checks.
- Auth module with separated customer registration/login, Email OTP, access tokens, refresh sessions, logout, and admin bootstrap.
- Customer module with dashboard, profile, and address operations.
- Public discovery router inside the restaurants module for restaurants, featured meals, categories, locations, and food detail.
- Orders module with protected customer order creation, list, detail, and order status transition validation.
- Email service with SMTP delivery and console delivery mode.
- Shared authentication, RBAC, vendor approval, and ownership middleware.
- Audit service for security-sensitive activity.
- Security headers, strict CORS allowlist, and API rate limiting.
- Request ID middleware and structured Pino logging with secret redaction.
- Central `success` and `error` response envelopes.
- Central app error type and error middleware.
- Health and readiness endpoints under `/api/v1`.

## System Context

```mermaid
flowchart LR
  Customer[Customer] --> Frontend[ChopDrop Frontend]
  Vendor[Vendor] --> Frontend
  Admin[Admin] --> Frontend
  Frontend --> API[Express API /api/v1]
  API --> Postgres[(PostgreSQL)]
  API --> Logs[Structured Logs]
```

## Scaled Deployment (Sprint R4 step 6)

```mermaid
flowchart LR
  Browser[Customers, kitchens, admins] --> LB[Nginx load balancer and website]
  LB -->|/api, least connections| API1[API instance 1]
  LB --> API2[API instance 2]
  LB -->|/media| Store[(S3-compatible photo storage)]
  API1 --> PG[(PostgreSQL)]
  API2 --> PG
  API1 --> Redis[(Redis: rate limits, public cache)]
  API2 --> Redis
  API1 --> Store
  API2 --> Store
  API1 --> SMTP[SMTP]
  API2 --> SMTP
```

- API instances are stateless and interchangeable; add more behind the load balancer as traffic grows.
- `TRUST_PROXY` tells Express how many proxies to trust in `X-Forwarded-For`, so rate limits see the
  customer's real IP.
- Rate limits: a general per-IP limit on every request, and a strict limit per IP and email on every
  route that sends or checks an email code (8 per 15 minutes by default). Counters live in Redis so all
  instances share them; if Redis is briefly down, requests are let through and the problem is logged.
- Public browsing (`/locations`, `/categories`, `/featured-meals`, `/restaurants`, `/restaurants/:slug`,
  `/food/:id`) is cached for `CACHE_TTL_SECONDS` (30 s) in Redis, keyed by a version number. Menu edits,
  dish switches, photos, kitchen open/close, kitchen approval and vendor suspension bump the version,
  so customers see the change on their next request. Browsers get `Cache-Control` and ETags (304s).
- Readiness turns red during shutdown so the load balancer drains the instance before it stops.
- Setup and commands: `docs/DEPLOYMENT.md`.

## Request Lifecycle

```mermaid
flowchart TD
  Request[HTTP Request] --> Security[Security Headers and CORS]
  Security --> RateLimit[Rate Limit]
  RateLimit --> Auth[Authentication]
  Auth --> Account[Account Status]
  Account --> RBAC[Role Authorization]
  RBAC --> Ownership[Resource Ownership]
  Ownership --> Validation[Request Validation]
  Validation --> Controller[Controller]
  Controller --> Service[Domain Service]
  Service --> Repository[Repository]
  Repository --> Database[(PostgreSQL)]
  Database --> Response[API Response Envelope]
```

## Backend Modules

Current modules:

- `modules/health`: health and readiness checks.
- `modules/auth`: separated customer registration/login, Email OTP, access tokens, refresh sessions, logout, and admin bootstrap.
- `modules/audit`: audit logging helper for sensitive platform actions.
- `modules/customers`: customer dashboard, profile, and address operations.
- `modules/orders`: customer order APIs plus order status constants and transition validation.
- `modules/restaurants`: restaurant constants and public restaurant, category, featured meal, location, and food detail APIs.
- `modules/payments`: payment method and status constants.
- `modules/users`: role, account status, and vendor status constants.
- `shared/config`: environment validation and runtime configuration.
- `shared/database`: PostgreSQL pool, readiness architecture, migration runner, and seed runner.
- `shared/errors`: application errors and centralized error handling.
- `shared/logging`: structured logging and redaction.
- `shared/middleware`: request IDs, security, rate limiting, authentication, RBAC, vendor approval, and ownership guards.
- `shared/responses`: API response envelopes.
- `shared/email`: OTP email delivery.
- `shared/validation`: Zod request validation middleware and shared phone normalization.

Planned modules:

- `vendors`, `menus`, `carts`, `admin`, and `notifications` service/controller layers.

## Source of Truth Boundaries

The backend is authoritative for prices, totals, customer ownership, roles, account status, vendor approval, restaurant ownership, cart constraints, order state transitions, payment state, and audit activity.

The frontend is a user experience layer only. Frontend route guards and form controls cannot be treated as security controls.

## External Integration Boundaries

V1 has no online payment provider, rider subsystem, live GPS, geofencing, route calculation, or dispatch integration. Cash on Delivery is the only payment method in V1.

## Tracking Boundary

Version 1 provides order-status tracking with a simulated map visualization. Live Rider GPS, geofencing and dynamic routing are planned for Version 2.

## Future Expansion

The modular monolith keeps V1 simple while preserving boundaries for future rider logistics, payment providers, notification providers, and operational analytics.
