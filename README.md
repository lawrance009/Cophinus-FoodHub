# ChopDrop

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Architecture: Modular Monolith  
Frontend: React + TypeScript + Vite + Tailwind CSS  
Backend: Node.js + Express + TypeScript  
Database: PostgreSQL  

ChopDrop is a Cameroon-focused digital restaurant ordering marketplace. Version 1 is scoped as a managed marketplace where customers discover restaurants, order meals for delivery or pickup, and pay with Cash on Delivery while vendors and admins manage the operational flow.

Current implementation through Sprint 4 includes the database/domain foundation, separated customer registration and login, passwordless Email OTP delivery, refresh sessions, account checks, customer dashboard/profile/address flows, protected checkout, and customer order history.

Developed by the NexSolveX Team for [CLIENT NAME].

## Repository Structure

```text
ChopDrop/
  ChopDrop-Frontend/   React customer, vendor, and admin frontend
  ChopDrop-Backend/    Express API and PostgreSQL access layer
  docs/                Product, architecture, sprint, and release documentation
```

## V1 Scope

- Public browsing, location-first restaurant discovery, menus, food detail, guest cart, checkout, order confirmation, order history, and customer cancellation where eligible.
- Vendor application, approval-gated vendor operations, restaurant management, menu management, order processing, COD collection, and basic statistics.
- Admin dashboards for vendor review, customer and restaurant oversight, orders, configuration, and audit visibility.
- Cash on Delivery only.
- Controlled/manual Cameroon location selection.
- Order-status tracking with simulated map visualization.

## Explicit V1 Exclusions

- Rider registration, rider assignment, rider earnings, live GPS, geofencing, dispatch, and routing.
- MTN Mobile Money, Orange Money, Stripe, automated payouts, and payment reconciliation.
- Multi-vendor carts, reviews, recommendations, promotions, subscriptions, advanced analytics, AI functionality, microservices, Kafka, and Kubernetes.

## Local Setup

Prerequisites:

- Node.js 20.11 or newer.
- npm.
- PostgreSQL for database-backed readiness and later domain sprints.

Backend:

```bash
cd ChopDrop-Backend
npm install
copy .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

Controlled super-admin bootstrap:

```bash
cd ChopDrop-Backend
npm run admin:bootstrap
```

Frontend:

```bash
cd ChopDrop-Frontend
npm install
copy .env.example .env
npm run dev
```

Default local URLs:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/v1`
- Auth UI: `http://localhost:5173/auth`
- Customer Dashboard: `http://localhost:5173/account`
- Checkout: `http://localhost:5173/checkout`
- Health: `http://localhost:4000/api/v1/health`
- Readiness: `http://localhost:4000/api/v1/readiness`

## Verification

Backend:

```bash
npm run typecheck
npm run lint
npm run build
npm test
```

Database:

```bash
cd ChopDrop-Backend
npm run db:migrate
npm run db:seed
```

Frontend:

```bash
npm run typecheck
npm run lint
npm run build
```

## Documentation Index

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Product Vision](docs/PRODUCT_VISION.md)
- [Version Roadmap](docs/VERSION_ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Domain Model](docs/DOMAIN_MODEL.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [API Contract](docs/API_CONTRACT.md)
- [Authentication](docs/AUTHENTICATION.md)
- [Security](docs/SECURITY.md)
- [Order State Machine](docs/ORDER_STATE_MACHINE.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Changelog](docs/CHANGELOG.md)
- [Sprint 1 Report](docs/sprints/SPRINT_01.md)
- [Sprint 2 Report](docs/sprints/SPRINT_02.md)
- [Sprint 3 Report](docs/sprints/SPRINT_03.md)
- [Sprint 4 Report](docs/sprints/SPRINT_04.md)

## Roadmap

V1 establishes the managed ordering marketplace. V2 may add rider operations, live logistics, mobile money integrations, payment callbacks, and enhanced operational analytics after explicit approval.
