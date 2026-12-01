import nodemailer from "nodemailer";

import { config } from "../config/env";
import { AppError } from "../errors/app-error";
import { logger } from "../logging/logger";
import {
  buildOtpEmailTemplate,
  buildRestaurantLiveEmailTemplate,
  buildVendorApprovedEmailTemplate,
  buildVendorRejectedEmailTemplate,
  buildWelcomeCustomerEmailTemplate,
  type OtpEmailPurpose,
  type SystemEmailTemplate
} from "./email.templates";

export type EmailDeliveryResult = {
  channel: "EMAIL";
  mode: "console" | "smtp";
  sent: boolean;
};

type OtpEmailInput = {
  email: string;
  otp: string;
  expiresInMinutes: number;
  purpose: OtpEmailPurpose;
};

type WelcomeCustomerEmailInput = {
  email: string;
  firstName: string;
};

type SystemEmailInput = {
  to: string;
  templateName: string;
  template: SystemEmailTemplate;
  failureCode: string;
  failureMessage: string;
};

export function buildOtpEmailPreview(input: OtpEmailInput): SystemEmailTemplate {
  return buildOtpEmailTemplate(input);
}

export function buildWelcomeCustomerEmailPreview(input: WelcomeCustomerEmailInput): SystemEmailTemplate {
  return buildWelcomeCustomerEmailTemplate({
    firstName: input.firstName
  });
}

export async function sendOtpEmail(input: OtpEmailInput): Promise<EmailDeliveryResult> {
  return sendSystemEmail({
    to: input.email,
    templateName: "OTP",
    template: buildOtpEmailTemplate(input),
    failureCode: "OTP_EMAIL_DELIVERY_FAILED",
    failureMessage: "OTP email could not be sent. Check SMTP settings."
  });
}

export async function sendWelcomeCustomerEmail(input: WelcomeCustomerEmailInput): Promise<EmailDeliveryResult> {
  return sendSystemEmail({
    to: input.email,
    templateName: "CUSTOMER_WELCOME",
    template: buildWelcomeCustomerEmailTemplate({
      firstName: input.firstName
    }),
    failureCode: "CUSTOMER_WELCOME_EMAIL_DELIVERY_FAILED",
    failureMessage: "Welcome email could not be sent. Check SMTP settings."
  });
}

/**
 * What happened to a notification email. It is sent after the database change
 * has committed, so a mail problem never undoes an admin decision; it is
 * reported instead, so the admin can reach the person another way.
 */
export type NotificationStatus = "SENT" | "LOGGED" | "FAILED";

type VendorNotice =
  | { kind: "APPROVED"; email: string; contactName: string; businessName: string }
  | { kind: "REJECTED"; email: string; contactName: string; businessName: string; reason: string }
  | { kind: "RESTAURANT_LIVE"; email: string; contactName: string; businessName: string };

export async function notifyVendor(notice: VendorNotice): Promise<NotificationStatus> {
  const template =
    notice.kind === "APPROVED"
      ? buildVendorApprovedEmailTemplate({ ...notice, signInUrl: `${config.appPublicUrl}/staff/login` })
      : notice.kind === "REJECTED"
        ? buildVendorRejectedEmailTemplate(notice)
        : buildRestaurantLiveEmailTemplate({ ...notice, kitchenUrl: `${config.appPublicUrl}/vendor/orders` });

  try {
    const result = await sendSystemEmail({
      to: notice.email,
      templateName: `VENDOR_${notice.kind}`,
      template,
      failureCode: "VENDOR_EMAIL_DELIVERY_FAILED",
      failureMessage: "Vendor email could not be sent.",
    });
    return result.sent ? "SENT" : "LOGGED";
  } catch {
    // sendSystemEmail has already logged the failure.
    return "FAILED";
  }
}

async function sendSystemEmail(input: SystemEmailInput): Promise<EmailDeliveryResult> {
  if (config.emailDeliveryMode === "console") {
    logger.info(
      {
        channel: "EMAIL",
        email: input.to,
        template: input.templateName,
        mode: "console"
      },
      "System email delivery skipped in console mode"
    );

    return {
      channel: "EMAIL",
      mode: "console",
      sent: false
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass
    }
  });

  try {
    await transporter.sendMail({
      from: config.smtpFrom,
      to: input.to,
      subject: input.template.subject,
      text: input.template.text,
      html: input.template.html
    });

    logger.info(
      {
        channel: "EMAIL",
        email: input.to,
        template: input.templateName,
        mode: "smtp"
      },
      "System email sent"
    );

    return {
      channel: "EMAIL",
      mode: "smtp",
      sent: true
    };
  } catch (error) {
    logger.error(
      {
        code: input.failureCode,
        email: input.to,
        template: input.templateName,
        message: error instanceof Error ? error.message : "Unknown email delivery error"
      },
      "System email delivery failed"
    );

    throw new AppError(502, input.failureCode, input.failureMessage);
  }
}
