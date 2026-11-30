import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildOtpEmailTemplate,
  buildWelcomeCustomerEmailTemplate,
} from "../src/shared/email/email.templates";

void describe("email templates", () => {
  void it("builds a registration OTP email with branded HTML and text fallback", () => {
    const template = buildOtpEmailTemplate({
      otp: "123456",
      expiresInMinutes: 3,
      purpose: "REGISTRATION_VERIFY",
    });

    assert.equal(template.subject, "Verify your Cophinus account");
    assert.match(template.text, /Code: 123456/);
    assert.match(template.text, /expires in 3 minutes/);
    assert.match(template.html, /Cophinus/);
    assert.match(template.html, /Verify your Cophinus account/);
    assert.match(template.html, /123456/);
  });

  void it("builds a login OTP email with login-specific wording", () => {
    const template = buildOtpEmailTemplate({
      otp: "654321",
      expiresInMinutes: 3,
      purpose: "LOGIN",
    });

    assert.equal(template.subject, "Your Cophinus login code");
    assert.match(template.text, /Log in to Cophinus/);
    assert.match(template.html, /Log in to Cophinus/);
    assert.match(template.html, /654321/);
  });

  void it("makes clear vendor application OTP verifies email only", () => {
    const template = buildOtpEmailTemplate({
      otp: "987654",
      expiresInMinutes: 3,
      purpose: "VENDOR_APPLICATION",
    });

    assert.equal(template.subject, "Verify your vendor application email");
    assert.match(
      template.text,
      /does not approve the application or sign you in/,
    );
    assert.match(
      template.html,
      /does not approve the application or sign you in/,
    );
  });

  void it("escapes customer content in welcome emails", () => {
    const template = buildWelcomeCustomerEmailTemplate({
      firstName: "<script>alert('bad')</script>",
    });

    assert.equal(template.subject, "Welcome to Cophinus");
    assert.match(template.text, /Welcome to Cophinus/);
    assert.doesNotMatch(template.html, /<script>/);
    assert.match(
      template.html,
      /&lt;script&gt;alert\(&#39;bad&#39;\)&lt;\/script&gt;/,
    );
  });
});
