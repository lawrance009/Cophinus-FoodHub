import type { PoolClient } from "pg";

import { config } from "../../shared/config/env";
import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import {
  sendOtpEmail,
  sendWelcomeCustomerEmail,
  type EmailDeliveryResult,
} from "../../shared/email/email.service";
import { AppError } from "../../shared/errors/app-error";
import { logger } from "../../shared/logging/logger";
import { recordAuditLog } from "../audit/audit.service";
import type { AccountStatus, UserRole } from "../users/user.types";
import {
  createAccessToken,
  generateOtp,
  generateRefreshToken,
  hashOtp,
  hashRefreshToken,
  normalizeEmail,
  verifyOtpHash,
} from "./auth.crypto";
import {
  findAuthenticatedUserByEmail,
  findAuthenticatedUserById,
} from "./auth.repository";
import type {
  AuthenticatedUser,
  AuthSessionResult,
  OtpPurpose,
} from "./auth.types";

type RequestOtpInput = {
  email: string;
  purpose: "LOGIN";
};

export type RequestOtpResult = {
  email: string;
  purpose: OtpPurpose;
  expiresAt: string;
  resendAvailableAt: string;
  delivery: {
    channel: EmailDeliveryResult["channel"];
    mode: EmailDeliveryResult["mode"];
    sent: boolean;
  };
  developmentOtp?: string;
};

type RegisterCustomerInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

type RegisterCustomerResult = RequestOtpResult & {
  firstName: string;
  lastName: string;
  phone: string;
};

type VerifyOtpInput = {
  email: string;
  purpose: "LOGIN";
  otp: string;
};

type VerifyRegistrationInput = {
  email: string;
  otp: string;
};

type AuditContext = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

type OtpChallengeRow = {
  id: string;
  email: string;
  purpose: OtpPurpose;
  otp_hash: string;
  attempts: number;
  max_attempts: number;
  expires_at: Date;
  created_at: Date;
};

type CreatedOtpChallenge = {
  challengeId: string;
  email: string;
  purpose: OtpPurpose;
  otp: string;
  expiresAt: Date;
  resendAvailableAt: Date;
};

type PendingCustomerRegistrationRow = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  otp_challenge_id: string;
};

type RefreshSessionRow = {
  id: string;
  user_id: string;
  expires_at: Date;
  user_status: AccountStatus;
};

type LogoutSessionRow = {
  id: string;
  user_id: string;
  role: UserRole;
};

type OtpChallengeVerification =
  | {
      ok: true;
      challenge: OtpChallengeRow;
    }
  | {
      ok: false;
      error: AppError;
      shouldCommit: boolean;
    };

export async function requestOtp(
  input: RequestOtpInput,
): Promise<RequestOtpResult> {
  return requestLoginOtp({
    email: input.email,
  });
}

export async function requestOtpForPurpose(
  email: string,
  purpose: OtpPurpose,
): Promise<RequestOtpResult> {
  const normalizedEmail = normalizeEmail(email);
  const challenge = await createOtpChallenge(normalizedEmail, purpose);

  try {
    const delivery = await deliverOtpChallenge(challenge);

    return toPublicOtpResult(challenge, delivery);
  } catch (error) {
    await invalidateChallengeById(challenge.challengeId);
    throw error;
  }
}

export async function verifyOtpForPurpose(
  email: string,
  purpose: OtpPurpose,
  otp: string,
  onVerified: (client: PoolClient) => Promise<void>,
): Promise<void> {
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");
    const result = await verifyAndConsumeOtpChallenge(
      client,
      normalizeEmail(email),
      purpose,
      otp,
      new Date(),
    );

    if (!result.ok) {
      if (result.shouldCommit) {
        await client.query("commit");
        completed = true;
      }

      throw result.error;
    }

    await onVerified(client);
    await client.query("commit");
    completed = true;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function verifyOtp(
  input: VerifyOtpInput,
  auditContext: AuditContext = {},
): Promise<AuthSessionResult> {
  return verifyLoginOtp(
    {
      email: input.email,
      otp: input.otp,
    },
    auditContext,
  );
}

export async function registerCustomer(
  input: RegisterCustomerInput,
): Promise<RegisterCustomerResult> {
  const email = normalizeEmail(input.email);

  await ensureEmailAvailableForCustomerRegistration(email);

  const challenge = await createOtpChallenge(email, "REGISTRATION_VERIFY");
  let pendingRegistrationSaved = false;

  try {
    await upsertPendingCustomerRegistration({
      email,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      challengeId: challenge.challengeId,
    });
    pendingRegistrationSaved = true;

    const delivery = await deliverOtpChallenge(challenge);

    return {
      ...toPublicOtpResult(challenge, delivery),
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
    };
  } catch (error) {
    await invalidateChallengeById(challenge.challengeId);

    if (pendingRegistrationSaved) {
      await deletePendingRegistrationByChallengeId(challenge.challengeId);
    }

    throw error;
  }
}

export async function verifyCustomerRegistration(
  input: VerifyRegistrationInput,
  auditContext: AuditContext = {},
): Promise<AuthSessionResult> {
  const email = normalizeEmail(input.email);
  const now = new Date();
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const otpVerification = await verifyAndConsumeOtpChallenge(
      client,
      email,
      "REGISTRATION_VERIFY",
      input.otp,
      now,
    );

    if (!otpVerification.ok) {
      if (otpVerification.shouldCommit) {
        await client.query("commit");
        completed = true;
      }

      throw otpVerification.error;
    }

    const pendingRegistration = await getPendingRegistrationForChallenge(
      client,
      email,
      otpVerification.challenge.id,
    );

    if (!pendingRegistration) {
      await client.query("commit");
      completed = true;
      throw new AppError(
        401,
        "REGISTRATION_NOT_FOUND",
        "No pending customer registration was found.",
      );
    }

    const existingUser = await findAuthenticatedUserByEmail(email, client);

    if (existingUser) {
      await deletePendingRegistrationByEmail(client, email);
      await client.query("commit");
      completed = true;
      throw new AppError(
        409,
        "CUSTOMER_ACCOUNT_ALREADY_EXISTS",
        "A customer account already exists. Log in to continue.",
      );
    }

    const userId = await createVerifiedCustomer(
      client,
      pendingRegistration,
      now,
    );
    const user = await findAuthenticatedUserById(userId, client);

    if (!user) {
      throw new AppError(
        500,
        "AUTH_USER_NOT_FOUND",
        "Authenticated user could not be loaded.",
      );
    }

    const session = await createSessionForUser(client, user, now);

    await deletePendingRegistrationByEmail(client, email);
    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: "CUSTOMER_REGISTERED",
        entityType: "users",
        entityId: user.id,
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
        metadata: {
          method: "EMAIL_OTP",
        },
      },
      client,
    );
    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: "AUTH_LOGIN",
        entityType: "users",
        entityId: user.id,
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
        metadata: {
          method: "EMAIL_OTP",
          role: user.role,
        },
      },
      client,
    );

    await client.query("commit");
    completed = true;

    await deliverWelcomeCustomerEmail({
      email: user.email,
      firstName: pendingRegistration.first_name,
    });

    return session;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function requestLoginOtp(input: {
  email: string;
}): Promise<RequestOtpResult> {
  const email = normalizeEmail(input.email);
  const user = await findAuthenticatedUserByEmail(email);

  assertRegisteredCustomerCanLogin(user);

  const challenge = await createOtpChallenge(email, "LOGIN");

  try {
    const delivery = await deliverOtpChallenge(challenge);

    return toPublicOtpResult(challenge, delivery);
  } catch (error) {
    await invalidateChallengeById(challenge.challengeId);
    throw error;
  }
}

export async function verifyLoginOtp(
  input: { email: string; otp: string },
  auditContext: AuditContext = {},
): Promise<AuthSessionResult> {
  const email = normalizeEmail(input.email);
  const now = new Date();
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const otpVerification = await verifyAndConsumeOtpChallenge(
      client,
      email,
      "LOGIN",
      input.otp,
      now,
    );

    if (!otpVerification.ok) {
      if (otpVerification.shouldCommit) {
        await client.query("commit");
        completed = true;
      }

      throw otpVerification.error;
    }

    const user = await findAuthenticatedUserByEmail(email, client);

    assertRegisteredCustomerCanLogin(user);

    const session = await createSessionForUser(client, user, now);

    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: "AUTH_LOGIN",
        entityType: "users",
        entityId: user.id,
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
        metadata: {
          method: "EMAIL_OTP",
          role: user.role,
        },
      },
      client,
    );

    await client.query("commit");
    completed = true;

    return session;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

const staffRoles: readonly UserRole[] = ["VENDOR", "ADMIN", "SUPER_ADMIN"];

export type StaffOtpRequestResult = {
  email: string;
  expiresInMinutes: number;
  resendAfterSeconds: number;
  /** Non-production only, and only when a code was really issued. */
  developmentOtp?: string;
};

function isEligibleStaff(user: AuthenticatedUser | null): user is AuthenticatedUser {
  return Boolean(user && staffRoles.includes(user.role) && user.status === "ACTIVE" && user.emailVerifiedAt);
}

/**
 * Staff sign-in, step 1. The response is identical whether or not the email
 * belongs to an active staff account, and a resend inside the cooldown is
 * answered the same way, so the endpoint cannot be used to discover who
 * works on the platform. Only real staff receive an email.
 */
export async function requestStaffLoginOtp(input: { email: string }): Promise<StaffOtpRequestResult> {
  const email = normalizeEmail(input.email);
  const generic: StaffOtpRequestResult = {
    email,
    expiresInMinutes: config.otpExpiryMinutes,
    resendAfterSeconds: config.otpResendCooldownSeconds,
  };
  const user = await findAuthenticatedUserByEmail(email);

  if (!isEligibleStaff(user)) {
    logger.info({ code: "STAFF_OTP_REQUEST_IGNORED" }, "Staff sign-in requested for an ineligible email");
    return generic;
  }

  let challenge: CreatedOtpChallenge;
  try {
    challenge = await createOtpChallenge(email, "ADMIN_LOGIN");
  } catch (error) {
    if (error instanceof AppError && error.code === "OTP_RESEND_COOLDOWN") {
      return generic;
    }
    throw error;
  }

  try {
    await deliverOtpChallenge(challenge);
  } catch (error) {
    await invalidateChallengeById(challenge.challengeId);
    throw error;
  }

  return config.isProduction ? generic : { ...generic, developmentOtp: challenge.otp };
}

/**
 * Staff sign-in, step 2. Every failure (no account, wrong role, no code,
 * wrong code, expired code) returns the same 401 so the answer reveals
 * nothing beyond "that did not work". Wrong guesses still count against
 * the code's attempt limit.
 */
export async function verifyStaffLoginOtp(
  input: { email: string; otp: string },
  auditContext: AuditContext = {},
): Promise<AuthSessionResult> {
  const email = normalizeEmail(input.email);
  const now = new Date();
  const genericFailure = new AppError(401, "STAFF_SIGN_IN_FAILED", "That code is not valid. Request a new one and try again.");
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");
    const verification = await verifyAndConsumeOtpChallenge(client, email, "ADMIN_LOGIN", input.otp, now);

    if (!verification.ok) {
      if (verification.shouldCommit) {
        await client.query("commit");
        completed = true;
      }
      throw genericFailure;
    }

    const user = await findAuthenticatedUserByEmail(email, client);
    if (!isEligibleStaff(user)) {
      // The code was valid but the account changed since it was issued (suspended, role removed).
      await client.query("commit");
      completed = true;
      throw genericFailure;
    }

    const session = await createSessionForUser(client, user, now);
    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: "AUTH_STAFF_LOGIN",
        entityType: "users",
        entityId: user.id,
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
        metadata: { method: "EMAIL_OTP", role: user.role },
      },
      client,
    );
    await client.query("commit");
    completed = true;
    return session;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function refreshSession(
  refreshToken: string,
  auditContext: AuditContext = {},
): Promise<AuthSessionResult> {
  const now = new Date();
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const result = await client.query<RefreshSessionRow>(
      `
        select
          s.id,
          s.user_id,
          s.expires_at,
          u.status as user_status
        from auth_sessions s
        join users u on u.id = s.user_id
        where s.refresh_token_hash = $1
          and s.revoked_at is null
        limit 1
        for update of s
      `,
      [refreshTokenHash],
    );
    const sessionRow = result.rows[0];

    if (!sessionRow) {
      throw new AppError(
        401,
        "REFRESH_SESSION_INVALID",
        "Refresh session is invalid.",
      );
    }

    if (sessionRow.expires_at <= now) {
      await revokeSession(client, sessionRow.id, now);
      await client.query("commit");
      completed = true;
      throw new AppError(
        401,
        "REFRESH_SESSION_EXPIRED",
        "Refresh session has expired.",
      );
    }

    if (sessionRow.user_status !== "ACTIVE") {
      await revokeAllUserSessions(sessionRow.user_id, client, now);
      await client.query("commit");
      completed = true;
      throw new AppError(403, "ACCOUNT_NOT_ACTIVE", "Account is not active.");
    }

    const user = await findAuthenticatedUserById(sessionRow.user_id, client);

    if (!user) {
      throw new AppError(
        401,
        "REFRESH_SESSION_INVALID",
        "Refresh session is invalid.",
      );
    }

    await revokeSession(client, sessionRow.id, now);
    const nextSession = await createSessionForUser(client, user, now);

    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: "AUTH_REFRESH",
        entityType: "auth_sessions",
        entityId: sessionRow.id,
        ipAddress: auditContext.ipAddress,
        userAgent: auditContext.userAgent,
      },
      client,
    );

    await client.query("commit");
    completed = true;

    return nextSession;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function logout(
  refreshToken: string | null,
  auditContext: AuditContext = {},
): Promise<void> {
  if (!refreshToken) {
    return;
  }

  const now = new Date();
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const result = await client.query<LogoutSessionRow>(
      `
        update auth_sessions s
        set revoked_at = coalesce(s.revoked_at, $2),
            last_used_at = $2
        from users u
        where s.user_id = u.id
          and s.refresh_token_hash = $1
        returning s.id, u.id as user_id, u.role
      `,
      [refreshTokenHash, now],
    );
    const session = result.rows[0];

    if (session) {
      await recordAuditLog(
        {
          actorUserId: session.user_id,
          actorRole: session.role,
          action: "AUTH_LOGOUT",
          entityType: "auth_sessions",
          entityId: session.id,
          ipAddress: auditContext.ipAddress,
          userAgent: auditContext.userAgent,
        },
        client,
      );
    }

    await client.query("commit");
    completed = true;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function revokeAllUserSessions(
  userId: string,
  executor: QueryExecutor = getDatabasePool(),
  revokedAt: Date = new Date(),
): Promise<void> {
  await executor.query(
    `
      update auth_sessions
      set revoked_at = coalesce(revoked_at, $2),
          last_used_at = $2
      where user_id = $1
        and revoked_at is null
    `,
    [userId, revokedAt],
  );
}

async function createOtpChallenge(
  email: string,
  purpose: OtpPurpose,
): Promise<CreatedOtpChallenge> {
  const now = new Date();
  const latestActiveChallenge = await getLatestActiveChallenge(email, purpose);
  const resendAvailableAt = latestActiveChallenge
    ? addSeconds(
        latestActiveChallenge.created_at,
        config.otpResendCooldownSeconds,
      )
    : null;

  if (resendAvailableAt && resendAvailableAt > now) {
    throw new AppError(
      429,
      "OTP_RESEND_COOLDOWN",
      "Please wait before requesting another OTP.",
      {
        resendAvailableAt: resendAvailableAt.toISOString(),
      },
    );
  }

  const otp = generateOtp();
  const expiresAt = addMinutes(now, config.otpExpiryMinutes);
  const nextResendAt = addSeconds(now, config.otpResendCooldownSeconds);

  await getDatabasePool().query(
    `
      update otp_challenges
      set invalidated_at = $3
      where email = $1
        and purpose = $2
        and consumed_at is null
        and invalidated_at is null
    `,
    [email, purpose, now],
  );

  const challengeResult = await getDatabasePool().query<{ id: string }>(
    `
      insert into otp_challenges (email, purpose, otp_hash, max_attempts, expires_at)
      values ($1, $2, $3, $4, $5)
      returning id
    `,
    [
      email,
      purpose,
      hashOtp(email, purpose, otp),
      config.otpMaxAttempts,
      expiresAt,
    ],
  );
  const challengeId = challengeResult.rows[0]?.id;

  if (!challengeId) {
    throw new AppError(
      500,
      "OTP_CHALLENGE_NOT_CREATED",
      "OTP challenge could not be created.",
    );
  }

  return {
    challengeId,
    email,
    purpose,
    otp,
    expiresAt,
    resendAvailableAt: nextResendAt,
  };
}

async function deliverOtpChallenge(
  challenge: CreatedOtpChallenge,
): Promise<EmailDeliveryResult> {
  return sendOtpEmail({
    email: challenge.email,
    otp: challenge.otp,
    expiresInMinutes: config.otpExpiryMinutes,
    purpose: challenge.purpose,
  });
}

async function deliverWelcomeCustomerEmail(input: {
  email: string;
  firstName: string;
}): Promise<void> {
  try {
    await sendWelcomeCustomerEmail(input);
  } catch (error) {
    logger.warn(
      {
        code: "CUSTOMER_WELCOME_EMAIL_SKIPPED",
        email: input.email,
        message:
          error instanceof Error
            ? error.message
            : "Unknown welcome email delivery error",
      },
      "Customer welcome email could not be delivered",
    );
  }
}

function toPublicOtpResult(
  challenge: CreatedOtpChallenge,
  delivery: EmailDeliveryResult,
): RequestOtpResult {
  return {
    email: challenge.email,
    purpose: challenge.purpose,
    expiresAt: challenge.expiresAt.toISOString(),
    resendAvailableAt: challenge.resendAvailableAt.toISOString(),
    delivery,
    ...(config.isProduction ? {} : { developmentOtp: challenge.otp }),
  };
}

async function ensureEmailAvailableForCustomerRegistration(
  email: string,
): Promise<void> {
  const existingUser = await findAuthenticatedUserByEmail(email);

  if (!existingUser) {
    return;
  }

  if (existingUser.role === "CUSTOMER") {
    throw new AppError(
      409,
      "CUSTOMER_ACCOUNT_ALREADY_EXISTS",
      "A customer account already exists. Log in to continue.",
    );
  }

  throw new AppError(
    409,
    "EMAIL_ALREADY_IN_USE",
    "This email is already used by another Cophinus account.",
  );
}

function assertRegisteredCustomerCanLogin(
  user: AuthenticatedUser | null,
): asserts user is AuthenticatedUser {
  if (
    !user ||
    user.role !== "CUSTOMER" ||
    !user.customerProfileId ||
    !user.emailVerifiedAt
  ) {
    throw new AppError(
      404,
      "CUSTOMER_ACCOUNT_NOT_FOUND",
      "No customer account was found with this email. Create an account to continue.",
    );
  }

  if (user.status !== "ACTIVE") {
    throw new AppError(403, "ACCOUNT_NOT_ACTIVE", "Account is not active.");
  }
}

async function upsertPendingCustomerRegistration(input: {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  challengeId: string;
}): Promise<void> {
  await getDatabasePool().query(
    `
      insert into pending_customer_registrations (email, first_name, last_name, phone, otp_challenge_id)
      values ($1, $2, $3, $4, $5)
      on conflict (email) do update
      set first_name = excluded.first_name,
          last_name = excluded.last_name,
          phone = excluded.phone,
          otp_challenge_id = excluded.otp_challenge_id,
          updated_at = now()
    `,
    [
      input.email,
      input.firstName,
      input.lastName,
      input.phone,
      input.challengeId,
    ],
  );
}

async function getPendingRegistrationForChallenge(
  client: PoolClient,
  email: string,
  challengeId: string,
): Promise<PendingCustomerRegistrationRow | null> {
  const result = await client.query<PendingCustomerRegistrationRow>(
    `
      select id, email::text as email, first_name, last_name, phone, otp_challenge_id
      from pending_customer_registrations
      where email = $1
        and otp_challenge_id = $2
      limit 1
      for update
    `,
    [email, challengeId],
  );

  return result.rows[0] ?? null;
}

async function deletePendingRegistrationByEmail(
  client: PoolClient,
  email: string,
): Promise<void> {
  await client.query(
    `
      delete from pending_customer_registrations
      where email = $1
    `,
    [email],
  );
}

async function deletePendingRegistrationByChallengeId(
  challengeId: string,
): Promise<void> {
  await getDatabasePool().query(
    `
      delete from pending_customer_registrations
      where otp_challenge_id = $1
    `,
    [challengeId],
  );
}

async function createVerifiedCustomer(
  client: PoolClient,
  registration: PendingCustomerRegistrationRow,
  verifiedAt: Date,
): Promise<string> {
  const userResult = await client.query<{ id: string }>(
    `
      insert into users (email, role, status, email_verified_at)
      values ($1, 'CUSTOMER', 'ACTIVE', $2)
      returning id
    `,
    [registration.email, verifiedAt],
  );
  const userId = userResult.rows[0]?.id;

  if (!userId) {
    throw new AppError(
      500,
      "AUTH_USER_NOT_CREATED",
      "User could not be created.",
    );
  }

  await client.query(
    `
      insert into customer_profiles (user_id, first_name, last_name, full_name, phone)
      values ($1, $2, $3, $4, $5)
    `,
    [
      userId,
      registration.first_name,
      registration.last_name,
      buildFullName(registration.first_name, registration.last_name),
      registration.phone,
    ],
  );

  return userId;
}

async function verifyAndConsumeOtpChallenge(
  client: PoolClient,
  email: string,
  purpose: OtpPurpose,
  otp: string,
  now: Date,
): Promise<OtpChallengeVerification> {
  const challenge = await getLatestActiveChallengeForUpdate(
    client,
    email,
    purpose,
  );

  if (!challenge) {
    return {
      ok: false,
      error: new AppError(
        401,
        "OTP_CHALLENGE_NOT_FOUND",
        "No active OTP challenge was found.",
      ),
      shouldCommit: false,
    };
  }

  if (challenge.expires_at <= now) {
    await invalidateChallenge(client, challenge.id, now);

    return {
      ok: false,
      error: new AppError(401, "OTP_EXPIRED", "OTP challenge has expired."),
      shouldCommit: true,
    };
  }

  const otpMatches = verifyOtpHash(email, purpose, otp, challenge.otp_hash);

  if (!otpMatches) {
    await registerFailedOtpAttempt(client, challenge, now);
    const remainingAttempts = Math.max(
      challenge.max_attempts - challenge.attempts - 1,
      0,
    );

    return {
      ok: false,
      error: new AppError(
        401,
        remainingAttempts === 0 ? "OTP_CHALLENGE_INVALIDATED" : "OTP_INVALID",
        remainingAttempts === 0
          ? "OTP challenge has been invalidated."
          : "OTP is invalid.",
        {
          remainingAttempts,
        },
      ),
      shouldCommit: true,
    };
  }

  await consumeChallenge(client, challenge.id, now);

  return {
    ok: true,
    challenge,
  };
}

async function getLatestActiveChallenge(
  email: string,
  purpose: OtpPurpose,
): Promise<OtpChallengeRow | null> {
  const result = await getDatabasePool().query<OtpChallengeRow>(
    `
      select id, email::text as email, purpose, otp_hash, attempts, max_attempts, expires_at, created_at
      from otp_challenges
      where email = $1
        and purpose = $2
        and consumed_at is null
        and invalidated_at is null
      order by created_at desc
      limit 1
    `,
    [email, purpose],
  );

  return result.rows[0] ?? null;
}

async function getLatestActiveChallengeForUpdate(
  client: PoolClient,
  email: string,
  purpose: OtpPurpose,
): Promise<OtpChallengeRow | null> {
  const result = await client.query<OtpChallengeRow>(
    `
      select id, email::text as email, purpose, otp_hash, attempts, max_attempts, expires_at, created_at
      from otp_challenges
      where email = $1
        and purpose = $2
        and consumed_at is null
        and invalidated_at is null
      order by created_at desc
      limit 1
      for update
    `,
    [email, purpose],
  );

  return result.rows[0] ?? null;
}

async function invalidateChallenge(
  client: PoolClient,
  challengeId: string,
  invalidatedAt: Date,
): Promise<void> {
  await client.query(
    `
      update otp_challenges
      set invalidated_at = $2
      where id = $1
    `,
    [challengeId, invalidatedAt],
  );
}

async function invalidateChallengeById(challengeId: string): Promise<void> {
  await getDatabasePool().query(
    `
      update otp_challenges
      set invalidated_at = now()
      where id = $1
    `,
    [challengeId],
  );
}

async function consumeChallenge(
  client: PoolClient,
  challengeId: string,
  consumedAt: Date,
): Promise<void> {
  await client.query(
    `
      update otp_challenges
      set consumed_at = $2
      where id = $1
    `,
    [challengeId, consumedAt],
  );
}

async function registerFailedOtpAttempt(
  client: PoolClient,
  challenge: OtpChallengeRow,
  attemptedAt: Date,
): Promise<void> {
  const attempts = challenge.attempts + 1;
  const invalidatedAt = attempts >= challenge.max_attempts ? attemptedAt : null;

  await client.query(
    `
      update otp_challenges
      set attempts = $2,
          invalidated_at = coalesce(invalidated_at, $3)
      where id = $1
    `,
    [challenge.id, attempts, invalidatedAt],
  );
}

async function createSessionForUser(
  client: PoolClient,
  user: AuthenticatedUser,
  now: Date,
): Promise<AuthSessionResult> {
  const refreshToken = generateRefreshToken();
  const refreshTokenExpiresAt = addDays(now, config.authRefreshTokenTtlDays);
  const refreshTokenHash = hashRefreshToken(refreshToken);

  await client.query(
    `
      insert into auth_sessions (user_id, refresh_token_hash, expires_at)
      values ($1, $2, $3)
    `,
    [user.id, refreshTokenHash, refreshTokenExpiresAt],
  );

  const accessToken = createAccessToken(user, {
    now,
  });

  return {
    accessToken: accessToken.token,
    accessTokenExpiresAt: accessToken.expiresAt.toISOString(),
    refreshToken,
    refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
    user,
  };
}

async function revokeSession(
  client: PoolClient,
  sessionId: string,
  revokedAt: Date,
): Promise<void> {
  await client.query(
    `
      update auth_sessions
      set revoked_at = coalesce(revoked_at, $2),
          last_used_at = $2
      where id = $1
    `,
    [sessionId, revokedAt],
  );
}

function buildFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function addSeconds(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * 1000);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
