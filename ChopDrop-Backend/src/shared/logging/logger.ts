import pino from "pino";

import { config } from "../config/env";

export const logger = pino({
  level: config.logLevel,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers.set-cookie",
      "otp",
      "*.otp",
      "token",
      "*.token",
      "accessToken",
      "*.accessToken",
      "refreshToken",
      "*.refreshToken",
      "password",
      "*.password",
      "smtpPass",
      "*.smtpPass",
      "SMTP_PASS",
      "*.SMTP_PASS"
    ],
    censor: "[REDACTED]"
  }
});
