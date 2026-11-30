import type { FormEvent, ReactElement } from "react";
import { useState } from "react";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Loader2,
  Mail,
  Phone,
  Store,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { getApiErrorMessage } from "../lib/api/errors";
import {
  submitVendorApplication,
  verifyVendorApplicationEmail,
  type VendorApplicationOtpResult,
} from "../lib/api/vendors";
import { publicRoutes } from "../routes/routes";

type VendorApplicationDraft = {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  note: string;
};

const defaultVendorApplication: VendorApplicationDraft = {
  businessName: "",
  contactName: "",
  email: "",
  phone: "",
  city: "Douala",
  area: "Bonamoussadi",
  note: "",
};

export function VendorApplyPage(): ReactElement {
  const [application, setApplication] = useState<VendorApplicationDraft>(
    defaultVendorApplication,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpRequest, setOtpRequest] =
    useState<VendorApplicationOtpResult | null>(null);
  const [otp, setOtp] = useState("");

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice(null);
    setError(null);

    try {
      if (otpRequest) {
        const result = await verifyVendorApplicationEmail(
          otpRequest.email,
          otp,
        );
        setNotice(result.message);
        setApplication(defaultVendorApplication);
        setOtpRequest(null);
        setOtp("");
      } else {
        const result = await submitVendorApplication(application);
        setOtpRequest(result);
        setNotice(
          result.delivery.sent
            ? "Verification code sent to your email."
            : "Development verification code generated.",
        );
      }
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gold-light)] px-3 py-2 text-sm font-extrabold text-[var(--gold-secondary)]">
              <Store aria-hidden="true" size={16} />
              For Restaurants
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-normal md:text-6xl">
              Grow your restaurant with Cophinus.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[var(--text-secondary)]">
              Prepare your business profile, menu readiness, and contact details
              for platform review.
            </p>
            <div className="mt-7 grid gap-3 text-sm font-bold text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-3">
                <ClipboardList
                  aria-hidden="true"
                  size={18}
                  className="text-[var(--green-primary)]"
                />
                Restaurant applications are reviewed before listing.
              </span>
              <span className="inline-flex items-center gap-3">
                <Building2
                  aria-hidden="true"
                  size={18}
                  className="text-[var(--green-primary)]"
                />
                Approved vendors can manage restaurant and menu operations.
              </span>
              <span className="inline-flex items-center gap-3">
                <Phone
                  aria-hidden="true"
                  size={18}
                  className="text-[var(--green-primary)]"
                />
                Contact details support order and review communication.
              </span>
            </div>
          </div>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-chopdrop md:p-7"
          >
            <h2 className="text-2xl font-extrabold tracking-normal">
              Apply to become a vendor
            </h2>
            {otpRequest ? (
              <div className="mt-6 grid gap-4">
                <div className="rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] p-4">
                  <p className="text-sm font-extrabold">
                    Verify your application email
                  </p>
                  <p className="mt-1 break-all text-sm font-semibold text-[var(--text-secondary)]">
                    {otpRequest.email}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                    This confirms you control the email. It does not approve the
                    application or sign you in.
                  </p>
                </div>
                <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                  Six-digit verification code
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    value={otp}
                    onChange={(event) =>
                      setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                    required
                  />
                </label>
                {otpRequest.developmentOtp ? (
                  <p className="rounded-chopdrop bg-[var(--gold-light)] p-3 text-sm font-extrabold text-[var(--gold-secondary)]">
                    Local development code: {otpRequest.developmentOtp}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <VendorInput
                  label="Business name"
                  value={application.businessName}
                  onChange={(value) =>
                    setApplication((current) => ({
                      ...current,
                      businessName: value,
                    }))
                  }
                />
                <VendorInput
                  label="Contact name"
                  value={application.contactName}
                  onChange={(value) =>
                    setApplication((current) => ({
                      ...current,
                      contactName: value,
                    }))
                  }
                />
                <VendorInput
                  label="Email"
                  type="email"
                  value={application.email}
                  onChange={(value) =>
                    setApplication((current) => ({ ...current, email: value }))
                  }
                />
                <VendorInput
                  label="Phone"
                  value={application.phone}
                  onChange={(value) =>
                    setApplication((current) => ({ ...current, phone: value }))
                  }
                />
                <VendorInput
                  label="City"
                  value={application.city}
                  onChange={(value) =>
                    setApplication((current) => ({ ...current, city: value }))
                  }
                />
                <VendorInput
                  label="Area"
                  value={application.area}
                  onChange={(value) =>
                    setApplication((current) => ({ ...current, area: value }))
                  }
                />
                <label className="grid gap-2 text-sm font-bold text-[var(--dark)] sm:col-span-2">
                  Application note
                  <textarea
                    value={application.note}
                    onChange={(event) =>
                      setApplication((current) => ({
                        ...current,
                        note: event.target.value,
                      }))
                    }
                    className="min-h-28 rounded-chopdrop border border-[var(--gray-border)] p-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                    placeholder="Tell us about your restaurant and menu."
                  />
                </label>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white disabled:cursor-wait disabled:opacity-70"
              >
                {isSubmitting ? (
                  <Loader2
                    aria-hidden="true"
                    className="animate-spin"
                    size={18}
                  />
                ) : (
                  <ClipboardList aria-hidden="true" size={18} />
                )}
                {isSubmitting
                  ? otpRequest
                    ? "Verifying..."
                    : "Submitting..."
                  : otpRequest
                    ? "Verify Email"
                    : "Submit Application"}
              </button>
              <Link
                to={publicRoutes.auth}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-5 text-sm font-extrabold"
              >
                <Mail aria-hidden="true" size={18} />
                Sign In
                <ArrowRight aria-hidden="true" size={17} />
              </Link>
            </div>
            {notice ? (
              <p
                role="status"
                className="mt-4 text-sm font-extrabold text-[var(--green-primary)]"
              >
                {notice}
              </p>
            ) : null}
            {error ? (
              <p
                role="alert"
                className="mt-4 text-sm font-extrabold text-red-700"
              >
                {error}
              </p>
            ) : null}
          </form>
        </div>
      </section>
    </PublicPageLayout>
  );
}

function VendorInput({
  label,
  onChange,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  type?: "email" | "text";
  value: string;
}): ReactElement {
  return (
    <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
        required
      />
    </label>
  );
}
