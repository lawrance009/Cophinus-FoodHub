import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((value) => {
    if (typeof value === "boolean") {
      return value;
    }

    if (typeof value === "string") {
      return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
    }

    return false;
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    API_VERSION: z.string().trim().min(1).default("v1"),
    DATABASE_URL: z.string().trim().min(1).optional(),
    DATABASE_SSL: booleanFromEnv,
    CORS_ORIGINS: z.string().trim().min(1).default("http://localhost:5173"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
    RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(8),
    REDIS_URL: z.string().trim().url().optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    CACHE_TTL_SECONDS: z.coerce.number().int().min(0).max(3600).default(30),
    SHUTDOWN_DRAIN_MS: z.coerce.number().int().min(0).max(60_000).default(0),
    AUTH_TOKEN_SECRET: z.string().trim().min(32).optional(),
    AUTH_ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
    AUTH_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
    AUTH_REFRESH_COOKIE_NAME: z.string().trim().min(1).default("chopdrop_refresh"),
    OTP_EXPIRY_MINUTES: z.coerce.number().int().positive().default(3),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(60),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
    EMAIL_DELIVERY_MODE: z.enum(["console", "smtp"]).default("console"),
    SMTP_HOST: z.string().trim().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: booleanFromEnv,
    SMTP_USER: z.string().trim().min(1).optional(),
    SMTP_PASS: z.string().trim().min(1).optional(),
    SMTP_FROM: z.string().trim().min(1).default("Cophinus <no-reply@chopdrop.test>"),
    BOOTSTRAP_SUPER_ADMIN_EMAIL: z.string().trim().email().optional(),
    APP_PUBLIC_URL: z.string().trim().url().default("http://localhost:5173"),
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    UPLOADS_DIR: z.string().trim().min(1).default("uploads"),
    UPLOADS_PUBLIC_BASE_URL: z.string().trim().url().default("http://localhost:4000/uploads"),
    UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
    S3_BUCKET: z.string().trim().min(1).optional(),
    S3_REGION: z.string().trim().min(1).default("auto"),
    S3_ENDPOINT: z.string().trim().url().optional(),
    S3_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().trim().min(1).optional(),
    S3_PUBLIC_BASE_URL: z.string().trim().url().optional(),
    S3_FORCE_PATH_STYLE: booleanFromEnv
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV === "production" && !value.DATABASE_URL) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_URL"],
        message: "DATABASE_URL is required in production."
      });
    }

    if (value.NODE_ENV === "production" && !value.AUTH_TOKEN_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_TOKEN_SECRET"],
        message: "AUTH_TOKEN_SECRET is required in production."
      });
    }

    if (value.NODE_ENV === "production" && value.EMAIL_DELIVERY_MODE !== "smtp") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["EMAIL_DELIVERY_MODE"],
        message: "EMAIL_DELIVERY_MODE must be smtp in production."
      });
    }

    // Several API instances behind a load balancer do not share a disk, so production
    // photos must live in object storage.
    if (value.NODE_ENV === "production" && value.STORAGE_DRIVER !== "s3") {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["STORAGE_DRIVER"],
        message: "STORAGE_DRIVER must be s3 in production."
      });
    }

    if (value.STORAGE_DRIVER === "s3") {
      for (const key of ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_BASE_URL"] as const) {
        if (!value[key]) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when STORAGE_DRIVER=s3.`
          });
        }
      }
    }

    if (value.EMAIL_DELIVERY_MODE === "smtp") {
      for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"] as const) {
        if (!value[key]) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when EMAIL_DELIVERY_MODE=smtp.`
          });
        }
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const formattedIssues = parsedEnv.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Invalid backend environment configuration: ${formattedIssues.join("; ")}`);
}

const corsOrigins = parsedEnv.data.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

export const config = {
  nodeEnv: parsedEnv.data.NODE_ENV,
  port: parsedEnv.data.PORT,
  apiVersion: parsedEnv.data.API_VERSION,
  databaseUrl: parsedEnv.data.DATABASE_URL,
  databaseSsl: parsedEnv.data.DATABASE_SSL,
  corsOrigins,
  logLevel: parsedEnv.data.LOG_LEVEL,
  rateLimitWindowMs: parsedEnv.data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: parsedEnv.data.RATE_LIMIT_MAX,
  rateLimitAuthWindowMs: parsedEnv.data.RATE_LIMIT_AUTH_WINDOW_MS,
  rateLimitAuthMax: parsedEnv.data.RATE_LIMIT_AUTH_MAX,
  redisUrl: parsedEnv.data.REDIS_URL,
  /** How many proxies (load balancer, CDN) sit in front of the API; 0 when it is reached directly. */
  trustProxy: parsedEnv.data.TRUST_PROXY,
  cacheTtlSeconds: parsedEnv.data.CACHE_TTL_SECONDS,
  /** Time to keep serving after SIGTERM while the load balancer notices readiness went red. */
  shutdownDrainMs: parsedEnv.data.SHUTDOWN_DRAIN_MS,
  authTokenSecret:
    parsedEnv.data.AUTH_TOKEN_SECRET ?? "development-only-chopdrop-auth-secret-change-before-production",
  authAccessTokenTtlMinutes: parsedEnv.data.AUTH_ACCESS_TOKEN_TTL_MINUTES,
  authRefreshTokenTtlDays: parsedEnv.data.AUTH_REFRESH_TOKEN_TTL_DAYS,
  authRefreshCookieName: parsedEnv.data.AUTH_REFRESH_COOKIE_NAME,
  otpExpiryMinutes: parsedEnv.data.OTP_EXPIRY_MINUTES,
  otpResendCooldownSeconds: parsedEnv.data.OTP_RESEND_COOLDOWN_SECONDS,
  otpMaxAttempts: parsedEnv.data.OTP_MAX_ATTEMPTS,
  emailDeliveryMode: parsedEnv.data.EMAIL_DELIVERY_MODE,
  smtpHost: parsedEnv.data.SMTP_HOST,
  smtpPort: parsedEnv.data.SMTP_PORT,
  smtpSecure: parsedEnv.data.SMTP_SECURE,
  smtpUser: parsedEnv.data.SMTP_USER,
  smtpPass: parsedEnv.data.SMTP_PASS,
  smtpFrom: parsedEnv.data.SMTP_FROM,
  bootstrapSuperAdminEmail: parsedEnv.data.BOOTSTRAP_SUPER_ADMIN_EMAIL,
  appPublicUrl: parsedEnv.data.APP_PUBLIC_URL.replace(/\/+$/, ""),
  storageDriver: parsedEnv.data.STORAGE_DRIVER,
  uploadsDir: parsedEnv.data.UPLOADS_DIR,
  uploadsPublicBaseUrl: parsedEnv.data.UPLOADS_PUBLIC_BASE_URL.replace(/\/+$/, ""),
  uploadMaxBytes: parsedEnv.data.UPLOAD_MAX_BYTES,
  s3: {
    bucket: parsedEnv.data.S3_BUCKET,
    region: parsedEnv.data.S3_REGION,
    endpoint: parsedEnv.data.S3_ENDPOINT,
    accessKeyId: parsedEnv.data.S3_ACCESS_KEY_ID,
    secretAccessKey: parsedEnv.data.S3_SECRET_ACCESS_KEY,
    publicBaseUrl: parsedEnv.data.S3_PUBLIC_BASE_URL?.replace(/\/+$/, ""),
    forcePathStyle: parsedEnv.data.S3_FORCE_PATH_STYLE
  },
  isProduction: parsedEnv.data.NODE_ENV === "production"
} as const;
