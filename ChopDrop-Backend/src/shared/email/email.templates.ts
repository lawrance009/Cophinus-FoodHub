export type SystemEmailTemplate = {
  subject: string;
  text: string;
  html: string;
};

export type OtpEmailPurpose =
  | "LOGIN"
  | "REGISTRATION_VERIFY"
  | "VENDOR_APPLICATION"
  | "ADMIN_LOGIN";

type OtpEmailTemplateInput = {
  otp: string;
  expiresInMinutes: number;
  purpose: OtpEmailPurpose;
};

type WelcomeCustomerEmailTemplateInput = {
  firstName: string;
};

type EmailLayoutInput = {
  title: string;
  preheader: string;
  bodyHtml: string;
};

export function buildOtpEmailTemplate(
  input: OtpEmailTemplateInput,
): SystemEmailTemplate {
  const isRegistration = input.purpose === "REGISTRATION_VERIFY";
  const isVendorApplication = input.purpose === "VENDOR_APPLICATION";
  const isStaff = input.purpose === "ADMIN_LOGIN";
  const subject = isStaff
    ? "Your Cophinus partner sign-in code"
    : isVendorApplication
    ? "Verify your vendor application email"
    : isRegistration
      ? "Verify your Cophinus account"
      : "Your Cophinus login code";
  const title = isStaff
    ? "Sign in to Cophinus for partners"
    : isVendorApplication
    ? "Verify your vendor application email"
    : isRegistration
      ? "Verify your Cophinus account"
      : "Log in to Cophinus";
  const intro = isStaff
    ? "Use this code to sign in to your Cophinus kitchen or admin account. If you did not ask for it, you can ignore this email."
    : isVendorApplication
    ? "Use this code to confirm you control the email address on your vendor application. This does not approve the application or sign you in."
    : isRegistration
      ? "Welcome to Cophinus. Use this code to finish creating your customer account."
      : "Use this code to log in to your Cophinus customer account.";
  const actionLabel = isStaff
    ? "Complete sign-in"
    : isVendorApplication
    ? "Verify your application email"
    : isRegistration
      ? "Finish account setup"
      : "Complete login";
  const escapedOtp = escapeHtml(input.otp);

  return {
    subject,
    text: [
      title,
      "",
      intro,
      "",
      `Code: ${input.otp}`,
      "",
      `This code expires in ${input.expiresInMinutes} minutes.`,
      "If you did not request this code, you can ignore this email.",
    ].join("\n"),
    html: buildEmailLayout({
      title,
      preheader: `${actionLabel} with your ${input.expiresInMinutes}-minute verification code.`,
      bodyHtml: `
        <p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#4b5563;">
          ${escapeHtml(intro)}
        </p>
        <div style="display:inline-block;background:#fff5d6;color:#0f4d2a;font-size:34px;font-weight:800;letter-spacing:5px;padding:16px 20px;border-radius:10px;border:1px solid #f1cf75;">
          ${escapedOtp}
        </div>
        <p style="margin:22px 0 0;font-size:14px;line-height:1.7;color:#4b5563;">
          This code expires in <strong style="color:#18211c;">${input.expiresInMinutes} minutes</strong>.
          If you did not request it, you can safely ignore this email.
        </p>
      `,
    }),
  };
}

export function buildWelcomeCustomerEmailTemplate(
  input: WelcomeCustomerEmailTemplateInput,
): SystemEmailTemplate {
  // Raw value: buildEmailLayout escapes `title` itself. Escaping here too would
  // double-encode (e.g. "O'Neil" rendered as "O&#39;Neil" in the inbox).
  const firstName = input.firstName;

  return {
    subject: "Welcome to Cophinus",
    text: [
      `Welcome to Cophinus, ${input.firstName}.`,
      "",
      "Your customer account is ready. You can now save delivery addresses, place orders, and track your Cophinus meals.",
      "",
      "Good food is closer than you think.",
    ].join("\n"),
    html: buildEmailLayout({
      title: `Welcome, ${firstName}`,
      preheader: "Your Cophinus customer account is ready.",
      bodyHtml: `
        <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#4b5563;">
          Your customer account is ready. You can now save delivery addresses, place orders, and track your Cophinus meals.
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0;border-collapse:collapse;">
          <tr>
            <td style="padding:14px 16px;border:1px solid #dfe7dd;border-radius:8px;background:#f6faf4;color:#18211c;font-size:14px;line-height:1.6;">
              Good food is closer than you think.
            </td>
          </tr>
        </table>
      `,
    }),
  };
}

function buildEmailLayout(input: EmailLayoutInput): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0;background:#f4f7f2;font-family:Arial,Helvetica,sans-serif;color:#18211c;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${escapeHtml(input.preheader)}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f2;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dfe7dd;box-shadow:0 16px 40px rgba(15,77,42,0.10);">
            <tr>
              <td style="background:#0f4d2a;color:#ffffff;padding:24px 28px;">
                <div style="font-size:22px;font-weight:800;line-height:1;">Cophinus</div>
                <div style="margin-top:8px;font-size:13px;font-weight:700;color:#d9f2df;">Cameroon's food marketplace</div>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px;">
                <h1 style="margin:0 0 14px;font-size:26px;line-height:1.3;color:#111827;font-weight:800;">
                  ${escapeHtml(input.title)}
                </h1>
                ${input.bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:20px 28px;background:#fbfcfa;border-top:1px solid #eef3ec;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#6b7280;">
                  This is an automated Cophinus message from NexSolveX. Please do not reply to this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
