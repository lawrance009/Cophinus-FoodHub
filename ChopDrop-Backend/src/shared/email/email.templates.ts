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

/* ------------------------- vendor onboarding emails ------------------------ */

type VendorEmailInput = { contactName: string; businessName: string };

export function buildVendorApprovedEmailTemplate(input: VendorEmailInput & { signInUrl: string }): SystemEmailTemplate {
  return {
    subject: `${input.businessName} is approved on Cophinus`,
    text: [
      `Hello ${input.contactName},`,
      "",
      `Good news: ${input.businessName} has been approved as a Cophinus kitchen.`,
      "",
      "What to do next:",
      `1. Sign in at ${input.signInUrl} with this email address. We will email you a one-time code; there is no password.`,
      "2. Open Menu and add your dishes, prices and photos.",
      "3. Our team will check your menu and put your kitchen live. We will email you when it is.",
      "",
      "Welcome aboard.",
    ].join("\n"),
    html: buildEmailLayout({
      title: `${input.businessName} is approved`,
      preheader: "Sign in and build your menu.",
      bodyHtml: `
        ${paragraph(`Hello ${escapeHtml(input.contactName)}, good news: <strong>${escapeHtml(input.businessName)}</strong> has been approved as a Cophinus kitchen.`)}
        ${steps([
          "Sign in with this email address. We email you a one-time code; there is no password.",
          "Open <strong>Menu</strong> and add your dishes, prices and photos.",
          "Our team checks your menu and puts your kitchen live. We will email you when it is.",
        ])}
        ${button("Sign in to your kitchen", input.signInUrl)}
      `,
    }),
  };
}

export function buildVendorRejectedEmailTemplate(input: VendorEmailInput & { reason: string }): SystemEmailTemplate {
  return {
    subject: `Your Cophinus application for ${input.businessName}`,
    text: [
      `Hello ${input.contactName},`,
      "",
      `Thank you for applying to sell ${input.businessName} on Cophinus. We cannot approve the application at this time.`,
      "",
      `Reason: ${input.reason}`,
      "",
      "If you can address this, you are welcome to apply again.",
    ].join("\n"),
    html: buildEmailLayout({
      title: "About your application",
      preheader: `An update on your application for ${input.businessName}.`,
      bodyHtml: `
        ${paragraph(`Hello ${escapeHtml(input.contactName)}, thank you for applying to sell <strong>${escapeHtml(input.businessName)}</strong> on Cophinus. We cannot approve the application at this time.`)}
        ${callout(`<strong>Reason:</strong> ${escapeHtml(input.reason)}`)}
        ${paragraph("If you can address this, you are welcome to apply again.")}
      `,
    }),
  };
}

export function buildRestaurantLiveEmailTemplate(input: VendorEmailInput & { kitchenUrl: string }): SystemEmailTemplate {
  return {
    subject: `${input.businessName} is live on Cophinus`,
    text: [
      `Hello ${input.contactName},`,
      "",
      `${input.businessName} is now approved and visible to customers.`,
      "",
      `Customers can only order while you are Open. Switch to Open from your kitchen at ${input.kitchenUrl} when you are ready to cook.`,
    ].join("\n"),
    html: buildEmailLayout({
      title: `${input.businessName} is live`,
      preheader: "Switch to Open when you are ready to take orders.",
      bodyHtml: `
        ${paragraph(`Hello ${escapeHtml(input.contactName)}, <strong>${escapeHtml(input.businessName)}</strong> is now approved and visible to customers.`)}
        ${callout("Customers can only order while you are <strong>Open</strong>. Switch to Open from your kitchen when you are ready to cook.")}
        ${button("Open my kitchen", input.kitchenUrl)}
      `,
    }),
  };
}

/* Snippets take HTML that is already escaped; callers escape any user text. */
function paragraph(html: string): string {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#4b5563;">${html}</p>`;
}

function callout(html: string): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;border-collapse:collapse;">
      <tr>
        <td style="padding:14px 16px;border:1px solid #dfe7dd;border-radius:8px;background:#f6faf4;color:#18211c;font-size:14px;line-height:1.6;">${html}</td>
      </tr>
    </table>`;
}

function steps(items: string[]): string {
  return `<ol style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.7;color:#4b5563;">${items
    .map((item) => `<li style="margin-bottom:6px;">${item}</li>`)
    .join("")}</ol>`;
}

function button(label: string, url: string): string {
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 4px;">
      <tr>
        <td style="border-radius:999px;background:#0f4d2a;">
          <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a>
        </td>
      </tr>
    </table>`;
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
