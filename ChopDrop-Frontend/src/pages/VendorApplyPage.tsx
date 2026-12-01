import type { FormEvent, ReactElement, ReactNode } from "react";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

import { ToghuBand } from "../components/brand/ToghuBand";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, Reveal } from "../components/motion/primitives";
import { Button } from "../components/ui/Button";
import { getApiErrorMessage } from "../lib/api/errors";
import { submitVendorApplication, verifyVendorApplicationEmail, type VendorApplicationOtpResult } from "../lib/api/vendors";
import { useLocations } from "../lib/hooks/useLocations";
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

const emptyApplication: VendorApplicationDraft = {
  businessName: "",
  contactName: "",
  email: "",
  phone: "",
  city: "",
  area: "",
  note: "",
};

// A real sequence, so it is drawn as a line that fills as you read down it.
const journey = [
  { title: "Apply", body: "Tell us about your kitchen. It takes two minutes." },
  { title: "Confirm your email", body: "We send a 6-digit code so we know the address is yours." },
  { title: "We review", body: "Our team checks your details and gets in touch to add your dishes and prices." },
  { title: "Open your kitchen", body: "Sign in to your order board, flip the switch to Open, and orders start coming in." },
] as const;

const fieldClass =
  "h-12 w-full min-w-0 rounded-control border-2 border-line bg-leaf-50 px-4 text-base text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-forest-800 focus:bg-white";

type Step = "form" | "verify" | "done";

export function VendorApplyPage(): ReactElement {
  const locations = useLocations();
  const [application, setApplication] = useState<VendorApplicationDraft>(emptyApplication);
  const [step, setStep] = useState<Step>("form");
  const [otpRequest, setOtpRequest] = useState<VendorApplicationOtpResult | null>(null);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const areas = useMemo(() => locations.find((location) => location.city === application.city)?.areas ?? [], [locations, application.city]);
  const update = (field: keyof VendorApplicationDraft) => (value: string) =>
    setApplication((current) => ({ ...current, [field]: value, ...(field === "city" ? { area: "" } : {}) }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (step === "form") {
        setOtpRequest(await submitVendorApplication(application));
        setOtp("");
        setStep("verify");
      } else if (otpRequest) {
        await verifyVendorApplicationEmail(otpRequest.email, otp);
        setStep("done");
      }
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicPageLayout>
      <section className="mx-auto grid max-w-7xl gap-12 px-4 pb-24 pt-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pt-16">
        <div>
          <motion.h1
            className="text-display-xl font-extrabold text-ink-900"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: easeOutExpo }}
          >
            Your kitchen, on every phone in the city.
          </motion.h1>
          <motion.p
            className="mt-6 max-w-lg text-xl leading-9 text-ink-600"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: easeOutExpo, delay: 0.12 }}
          >
            Cophinus brings hungry neighbours to your door. You cook, you hand over, you collect the cash. We handle the orders.
          </motion.p>
          <Journey />
        </div>

        <div className="lg:sticky lg:top-[calc(var(--header-height)+1.5rem)] lg:self-start">
          <motion.div
            className="rounded-stage bg-white p-6 shadow-float ring-1 ring-line sm:p-8"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: easeOutExpo, delay: 0.15 }}
          >
            <AnimatePresence mode="wait" initial={false}>
              {step === "done" ? (
                <motion.div
                  key="done"
                  className="py-8 text-center"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, ease: easeOutExpo }}
                >
                  <motion.span
                    className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-leaf-100 text-forest-800"
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
                  >
                    <CheckCircle2 size={40} aria-hidden="true" />
                  </motion.span>
                  <h2 className="mt-6 text-display-md font-extrabold text-ink-900">Application received</h2>
                  <p className="mx-auto mt-3 max-w-sm text-ink-600">
                    Your email is confirmed. The Cophinus team will review {application.businessName || "your kitchen"} and contact
                    you on {application.phone || "the number you gave"}.
                  </p>
                  <Link to={publicRoutes.home} className="mt-6 inline-block font-semibold text-forest-800 hover:underline">
                    Back to the market
                  </Link>
                </motion.div>
              ) : (
                <motion.form
                  key={step}
                  className="grid gap-5"
                  onSubmit={(event) => void handleSubmit(event)}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease: easeOutExpo }}
                >
                  {step === "form" ? (
                    <>
                      <h2 className="text-display-md font-extrabold text-ink-900">Apply to sell</h2>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field label="Kitchen or business name" htmlFor="business">
                          <input id="business" className={fieldClass} value={application.businessName} onChange={(e) => update("businessName")(e.target.value)} required autoComplete="organization" />
                        </Field>
                        <Field label="Your name" htmlFor="contact">
                          <input id="contact" className={fieldClass} value={application.contactName} onChange={(e) => update("contactName")(e.target.value)} required autoComplete="name" />
                        </Field>
                        <Field label="Email" htmlFor="email">
                          <input id="email" type="email" className={fieldClass} value={application.email} onChange={(e) => update("email")(e.target.value)} required autoComplete="email" />
                        </Field>
                        <Field label="Phone" htmlFor="phone">
                          <input id="phone" type="tel" className={fieldClass} value={application.phone} onChange={(e) => update("phone")(e.target.value)} required autoComplete="tel" placeholder="+237 6XX XXX XXX" />
                        </Field>
                        <Field label="City" htmlFor="city">
                          <select id="city" className={fieldClass} value={application.city} onChange={(e) => update("city")(e.target.value)} required>
                            <option value="" disabled>
                              Choose a city
                            </option>
                            {locations.map((location) => (
                              <option key={location.city}>{location.city}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Neighbourhood" htmlFor="area">
                          <select id="area" className={fieldClass} value={application.area} onChange={(e) => update("area")(e.target.value)} required disabled={areas.length === 0}>
                            <option value="" disabled>
                              {application.city ? "Choose an area" : "Choose a city first"}
                            </option>
                            {areas.map((area) => (
                              <option key={area}>{area}</option>
                            ))}
                          </select>
                        </Field>
                      </div>
                      <Field label="What do you cook? (optional)" htmlFor="note">
                        <textarea
                          id="note"
                          className={`${fieldClass} h-auto min-h-28 py-3`}
                          value={application.note}
                          onChange={(e) => update("note")(e.target.value)}
                          placeholder="Grilled fish and plantain, open evenings…"
                        />
                      </Field>
                      <Button type="submit" variant="warm" size="lg" disabled={busy}>
                        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                        Send application
                      </Button>
                    </>
                  ) : (
                    <>
                      <div>
                        <h2 className="text-display-md font-extrabold text-ink-900">Confirm your email</h2>
                        <p className="mt-2 text-ink-600">
                          Enter the 6-digit code we sent to <span className="break-all font-semibold text-ink-900">{otpRequest?.email}</span>.
                          This only confirms the address; it does not sign you in.
                        </p>
                      </div>
                      <label htmlFor="vendor-otp" className="sr-only">
                        6-digit code
                      </label>
                      <input
                        id="vendor-otp"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        autoFocus
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        className="h-16 rounded-control border-2 border-line bg-leaf-50 text-center font-display text-3xl font-bold tracking-[0.5em] text-ink-900 outline-none transition placeholder:text-ink-400/40 focus:border-forest-800 focus:bg-white"
                      />
                      {otpRequest?.developmentOtp ? (
                        <p className="flex items-center justify-between gap-3 rounded-control bg-pepper-100 px-4 py-3 text-sm text-ink-900">
                          <span>
                            Dev code: <span className="font-mono font-bold">{otpRequest.developmentOtp}</span>
                          </span>
                          <button type="button" className="font-semibold text-basket-600 hover:underline" onClick={() => setOtp(otpRequest.developmentOtp ?? "")}>
                            Fill it in
                          </button>
                        </p>
                      ) : null}
                      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                        <Button variant="ghost" size="lg" onClick={() => setStep("form")}>
                          Edit details
                        </Button>
                        <Button type="submit" variant="warm" size="lg" disabled={busy || otp.length !== 6}>
                          {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                          Confirm email
                        </Button>
                      </div>
                    </>
                  )}
                  <p className="min-h-6 text-sm font-semibold text-tomato-600" aria-live="polite">
                    {error}
                  </p>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
          <p className="mt-4 text-center text-sm text-ink-600">
            Already a partner?{" "}
            <Link to={publicRoutes.staffLogin} className="font-semibold text-forest-800 hover:underline">
              Sign in to your kitchen
            </Link>
          </p>
        </div>
      </section>
      <ToghuBand height={20} />
    </PublicPageLayout>
  );
}

function Journey(): ReactElement {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 55%"] });
  const fill = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <ol ref={ref} className="relative mt-14 grid gap-9 pl-12">
      <span className="absolute bottom-3 left-[15px] top-3 w-[3px] rounded-full bg-leaf-100" aria-hidden="true" />
      <motion.span className="absolute bottom-3 left-[15px] top-3 w-[3px] origin-top rounded-full bg-forest-800" style={{ scaleY: fill }} aria-hidden="true" />
      {journey.map((item, index) => (
        <Reveal as="li" key={item.title} delay={index * 0.06} className="relative">
          <span className="absolute -left-12 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-forest-800 font-display text-sm font-bold text-leaf-50 ring-4 ring-leaf-50">
            {index + 1}
          </span>
          <h2 className="text-2xl font-bold text-ink-900">{item.title}</h2>
          <p className="mt-1 max-w-md text-lg text-ink-600">{item.body}</p>
        </Reveal>
      ))}
    </ol>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }): ReactElement {
  return (
    <div className="grid gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink-900">
        {label}
      </label>
      {children}
    </div>
  );
}
