# Project Overview

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  
Architecture: Modular Monolith  
Frontend: React + TypeScript  
Backend: Node.js + Express + TypeScript  
Database: PostgreSQL  

## Summary

ChopDrop is a Cameroon-focused digital food marketplace that connects customers with local restaurants and vendors. V1 is a managed digital restaurant ordering marketplace rather than a full logistics platform.

## Business Problem

Many local restaurants need a more accessible digital ordering channel, and customers need a trusted way to discover nearby Cameroonian meals, compare options, and place orders without a complex payment or rider network dependency in the first release.

## Target Market

The initial market is Cameroon, with demo city support for Douala, Yaounde, Buea, Bamenda, Bafoussam, and Garoua.

## Target Users

- Customers who browse restaurants and place delivery or pickup orders.
- Vendors who apply, manage restaurant operations, publish menus, and process orders.
- Admins who review vendors, oversee platform activity, and govern system operations.
- Super admins who bootstrap and control privileged administration.

## V1 Objective

V1 establishes the commerce and operational foundation: customer discovery, vendor approval, menus, cart, checkout, Cash on Delivery, order state management, and administration.

## V1 Scope

- Public browsing without forced authentication.
- Location and search driven restaurant discovery.
- Single-restaurant cart and order flow.
- Separate customer registration and login with Email OTP.
- Cash on Delivery.
- Delivery and pickup fulfillment.
- Simulated order-status tracking.
- Vendor and admin operational dashboards.

## Exclusions

V1 excludes rider accounts, live GPS, dispatch, geofencing, online payments, automated payouts, reviews, promotions, recommendations, advanced analytics, microservices, Kafka, and Kubernetes.

## Development Status

Sprint 1 established the frontend/backend skeleton, API foundation, environment validation, PostgreSQL connection architecture, security middleware baseline, documentation structure, and initial project documentation.

Sprint 2 implemented the initial PostgreSQL schema, migration runner, seed runner, demo data, domain constants, order state-machine foundation, database tests, and updated technical documentation.

Sprint 3 implemented passwordless Email OTP authentication, access tokens, HttpOnly refresh sessions, refresh rotation, logout revocation, account-status checks, RBAC helpers, vendor approval checks, restaurant ownership helpers, controlled super-admin bootstrap, a minimal auth UI proof page, and security tests.

Sprint 4 implemented separated customer registration and customer login, pending registration persistence, SMTP OTP email delivery, customer dashboard/profile/address flows, protected checkout, customer order creation, customer order history, backend price recalculation, order ownership protection, and updated tests/docs.
