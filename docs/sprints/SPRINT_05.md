# Sprint 5 - Vendor Onboarding

Product: ChopDrop  
Version: V1  
Status: In Progress

## Goal

Begin the vendor side of the V1 managed marketplace without granting operational access before platform review.

## Implemented Slice: Application Submission

- Added a `vendor_applications` PostgreSQL table with a pending status, timestamps, uniqueness by email, and input constraints.
- Added `POST /api/v1/vendor-applications` with strict Zod validation, email normalization, and phone normalization.
- Added persistence for application details. Duplicate email submissions receive a generic acknowledgement to avoid revealing existing application records.
- Connected the public vendor application form to the API and added loading, success, and failure states.
- Removed local-storage persistence of applicant contact information.
- Added focused tests for normalization, strict-field rejection, and malformed request responses.

## Implemented Slice: Applicant Email Verification

- Reused the existing purpose-bound OTP challenge store with the `VENDOR_APPLICATION` purpose.
- Application submission now sends an OTP to the real email address supplied by the applicant.
- Added `POST /api/v1/vendor-applications/verify-email` and `email_verified_at` persistence.
- OTP consumption and application email verification update happen in one database transaction.
- Added explicit email copy: the code verifies mailbox control only; it neither approves nor signs in the applicant.
- Connected the form to a separate OTP entry step; local-development OTP is shown only when the backend is configured outside production.
- Added tests for OTP payload validation, strict rejection of extra capability fields, and purpose-specific email wording.

## Security Boundary

- This public endpoint accepts an application only; it does not create a `users` row, change a user role, create a vendor profile, or authorize vendor operations.
- Applications default to `PENDING` in the database.
- The request schema rejects unknown fields such as `role` and `status`.
- `VENDOR_APPLICATION` OTP verification cannot create a user, session, vendor profile, or approved capability.
- The existing global API rate limiter applies to submissions.
- Admin review and conversion to a vendor account are a separate, still-unimplemented slice.

## Remaining Sprint Work

- Add an authenticated admin review queue and approve/reject actions with audit records.
- Define how an approved applicant claims or creates a verified account.
- Replace the current single business-role assumption with the agreed one-identity/multiple-capability model, preserving separate onboarding and approval per capability.
- Add protected vendor dashboard and operational APIs after approval flow is established.
- Run database-backed integration tests against the migration.
- Complete end-to-end browser testing.

## Verification Status

- Backend typecheck: passed after email-verification changes.
- Backend lint: passed after email-verification changes.
- Frontend typecheck: passed after adding the verification step.
- Frontend lint: passed before the latest OTP-form edits; rerun pending.
- Editor diagnostics on changed source files: no errors.
- Focused backend tests: not verified; the terminal reported insufficient disk space while starting the test runner.
- Database migration and database-backed tests: not run; requires configured PostgreSQL.
