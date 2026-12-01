import type { FormEvent, InputHTMLAttributes, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, LogOut, Mail, RotateCw, ShieldCheck, UserPlus } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { ToghuBand } from "../components/brand/ToghuBand";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, springPop } from "../components/motion/primitives";
import { Button, ButtonLink } from "../components/ui/Button";
import { registerCustomer, requestLoginOtp, verifyLoginOtp, verifyRegistration } from "../lib/api/auth";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { customerRoutes, publicRoutes } from "../routes/routes";
import tote from "../assets/images/cophinus-tote.webp";
import type { RegisterCustomerInput, RequestOtpResult } from "../types/auth";

type AuthMode = "login" | "register";
type LoadingAction = "request" | "verify" | "logout" | null;

const defaultRegistrationForm: RegisterCustomerInput = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};

const stepTransition = { duration: 0.45, ease: easeOutExpo };

export function AuthPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = useMemo(() => getSafeRedirect(searchParams.get("redirectTo")), [searchParams]);
  const { isAuthenticated, profileComplete, signIn, signOut, status, user } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [registrationForm, setRegistrationForm] = useState<RegisterCustomerInput>(defaultRegistrationForm);
  const [otp, setOtp] = useState("");
  const [otpRequest, setOtpRequest] = useState<RequestOtpResult | null>(null);
  const [pendingMode, setPendingMode] = useState<AuthMode | null>(null);
  const [loadingAction, setLoadingAction] = useState<LoadingAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!otpRequest) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [otpRequest]);

  const expiresInSeconds = otpRequest ? secondsUntil(otpRequest.expiresAt, now) : 0;
  const resendInSeconds = otpRequest ? secondsUntil(otpRequest.resendAvailableAt, now) : 0;
  const canSubmitOtp = otp.length === 6 && expiresInSeconds > 0;
  const accountHref = redirectTo ?? (profileComplete ? customerRoutes.dashboard : customerRoutes.profile);
  const registrationReady = Object.values(registrationForm).every((value) => value.trim().length > 0);
  const isCheckout = redirectTo?.startsWith(publicRoutes.checkout) ?? false;

  async function requestCode(nextMode: AuthMode): Promise<void> {
    setLoadingAction("request");
    setError(null);
    try {
      const result = nextMode === "login" ? await requestLoginOtp(loginEmail) : await registerCustomer(registrationForm);
      setOtpRequest(result);
      setPendingMode(nextMode);
      setOtp("");
      setNow(Date.now());
      toast.success(result.delivery.sent ? `We sent a code to ${result.email}.` : "Development code generated.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!pendingMode || !otpRequest) return;

    setLoadingAction("verify");
    setError(null);
    try {
      const result =
        pendingMode === "register"
          ? await verifyRegistration(otpRequest.email, otp)
          : await verifyLoginOtp(otpRequest.email, otp);
      signIn(result);
      toast.success(pendingMode === "register" ? "Welcome to Cophinus!" : "Welcome back.");
      void navigate(redirectTo ?? customerRoutes.dashboard);
    } catch (verifyError) {
      showError(verifyError);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleLogout(): Promise<void> {
    setLoadingAction("logout");
    await signOut();
    setLoadingAction(null);
    toast.success("Signed out.");
    void navigate(publicRoutes.home, { replace: true });
  }

  function resetOtpStep(): void {
    setOtpRequest(null);
    setPendingMode(null);
    setOtp("");
    setError(null);
  }

  function changeMode(nextMode: AuthMode): void {
    setMode(nextMode);
    resetOtpStep();
  }

  function showError(requestError: unknown): void {
    const message = getApiErrorMessage(requestError);
    setError(message);
    toast.error(message);
  }

  const step = isAuthenticated ? "signed-in" : otpRequest ? "otp" : mode;

  return (
    <PublicPageLayout>
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:px-8 lg:py-14">
        <BrandPanel isCheckout={isCheckout} />

        <div className="min-w-0 rounded-stage bg-white p-6 shadow-lift ring-1 ring-line sm:p-8">
          {!isAuthenticated && !otpRequest ? (
            <div className="mb-8 grid grid-cols-2 rounded-full bg-leaf-50 p-1 ring-1 ring-line" role="tablist" aria-label="Sign in or create an account">
              {(["login", "register"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab}
                  onClick={() => changeMode(tab)}
                  className={`relative h-11 rounded-full text-sm font-bold transition-colors ${
                    mode === tab ? "text-leaf-50" : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  {mode === tab ? (
                    <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-forest-800" transition={springPop} />
                  ) : null}
                  <span className="relative">{tab === "login" ? "Sign in" : "Create account"}</span>
                </button>
              ))}
            </div>
          ) : null}

          {status === "checking" ? (
            <p className="mb-5 flex items-center gap-3 rounded-control bg-leaf-50 p-4 text-sm font-semibold text-ink-600">
              <Loader2 size={17} className="animate-spin text-forest-800" aria-hidden="true" />
              Checking your session…
            </p>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={stepTransition}
            >
              {step === "signed-in" ? (
                <div>
                  <StepHeading title="You're signed in" text={`As ${user?.email ?? ""}`} />
                  <div className="mt-8 grid gap-3 sm:grid-cols-2">
                    <ButtonLink to={accountHref} size="lg">
                      Continue
                      <ArrowRight size={18} aria-hidden="true" />
                    </ButtonLink>
                    <Button variant="outline" size="lg" onClick={() => void handleLogout()} disabled={loadingAction === "logout"}>
                      {loadingAction === "logout" ? <Spinner /> : <LogOut size={18} aria-hidden="true" />}
                      Sign out
                    </Button>
                  </div>
                </div>
              ) : step === "otp" && otpRequest ? (
                <form className="grid gap-5" onSubmit={(event) => void handleVerifyOtp(event)}>
                  <StepHeading
                    title="Check your email"
                    text={
                      <>
                        Enter the 6-digit code we sent to <span className="break-all font-semibold text-ink-900">{otpRequest.email}</span>
                      </>
                    }
                  />
                  <label htmlFor="otp" className="sr-only">
                    6-digit code
                  </label>
                  <input
                    id="otp"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="h-16 w-full rounded-control border-2 border-line bg-leaf-50 text-center font-display text-3xl font-bold tracking-[0.5em] text-ink-900 outline-none transition placeholder:text-ink-400/40 focus:border-forest-800 focus:bg-white"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    autoFocus
                    required
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-600">
                    <span aria-live="polite">
                      {expiresInSeconds > 0 ? `Code expires in ${formatSeconds(expiresInSeconds)}` : "This code has expired."}
                    </span>
                    <button
                      type="button"
                      onClick={() => pendingMode && void requestCode(pendingMode)}
                      disabled={resendInSeconds > 0 || loadingAction === "request"}
                      className="inline-flex items-center gap-1.5 font-semibold text-forest-800 transition hover:text-forest-950 disabled:cursor-not-allowed disabled:text-ink-400"
                    >
                      <RotateCw size={15} aria-hidden="true" className={loadingAction === "request" ? "animate-spin" : ""} />
                      {resendInSeconds > 0 ? `Resend in ${formatSeconds(resendInSeconds)}` : "Resend code"}
                    </button>
                  </div>

                  {otpRequest.developmentOtp ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-pepper-100 px-4 py-3 text-sm text-ink-900">
                      <span>
                        Dev code: <span className="font-mono font-bold">{otpRequest.developmentOtp}</span>
                      </span>
                      <button
                        type="button"
                        className="font-semibold text-basket-600 hover:underline"
                        onClick={() => setOtp(otpRequest.developmentOtp ?? "")}
                      >
                        Fill it in
                      </button>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                    <Button variant="ghost" size="lg" onClick={resetOtpStep}>
                      <ArrowLeft size={18} aria-hidden="true" />
                      Back
                    </Button>
                    <Button type="submit" variant="warm" size="lg" disabled={loadingAction === "verify" || !canSubmitOtp}>
                      {loadingAction === "verify" ? <Spinner /> : <KeyRound size={18} aria-hidden="true" />}
                      Verify and continue
                    </Button>
                  </div>
                </form>
              ) : step === "login" ? (
                <form
                  className="grid gap-5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void requestCode("login");
                  }}
                >
                  <StepHeading title="Welcome back" text="Sign in with the email on your Cophinus account. No password needed." />
                  <Field
                    id="login-email"
                    label="Email"
                    type="email"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    autoComplete="email"
                    placeholder="amina@example.com"
                    required
                  />
                  <Button type="submit" size="lg" disabled={loadingAction === "request" || loginEmail.trim().length === 0}>
                    {loadingAction === "request" ? <Spinner /> : <Mail size={18} aria-hidden="true" />}
                    Email me a code
                  </Button>
                  {error ? (
                    <p className="text-sm text-ink-600">
                      New here?{" "}
                      <button type="button" className="font-semibold text-forest-800 hover:underline" onClick={() => changeMode("register")}>
                        Create an account
                      </button>
                    </p>
                  ) : null}
                </form>
              ) : (
                <form
                  className="grid gap-5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void requestCode("register");
                  }}
                >
                  <StepHeading title="Join Cophinus" text="Tell us who to cook for. We'll verify your email with a one-time code." />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field
                      id="first-name"
                      label="First name"
                      value={registrationForm.firstName}
                      onChange={(event) => setRegistrationForm((value) => ({ ...value, firstName: event.target.value }))}
                      autoComplete="given-name"
                      placeholder="Amina"
                      required
                    />
                    <Field
                      id="last-name"
                      label="Last name"
                      value={registrationForm.lastName}
                      onChange={(event) => setRegistrationForm((value) => ({ ...value, lastName: event.target.value }))}
                      autoComplete="family-name"
                      placeholder="Njoya"
                      required
                    />
                  </div>
                  <Field
                    id="register-email"
                    label="Email"
                    type="email"
                    value={registrationForm.email}
                    onChange={(event) => setRegistrationForm((value) => ({ ...value, email: event.target.value }))}
                    autoComplete="email"
                    placeholder="amina@example.com"
                    required
                  />
                  <Field
                    id="phone"
                    label="Phone number"
                    type="tel"
                    value={registrationForm.phone}
                    onChange={(event) => setRegistrationForm((value) => ({ ...value, phone: event.target.value }))}
                    autoComplete="tel"
                    placeholder="+237 650 000 001"
                    required
                  />
                  <Button type="submit" size="lg" disabled={loadingAction === "request" || !registrationReady}>
                    {loadingAction === "request" ? <Spinner /> : <UserPlus size={18} aria-hidden="true" />}
                    Create account
                  </Button>
                </form>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-4 min-h-6" aria-live="polite">
            {error ? <p className="text-sm font-semibold text-tomato-600">{error}</p> : null}
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}

function BrandPanel({ isCheckout }: { isCheckout: boolean }): ReactElement {
  return (
    <motion.aside
      className="relative hidden min-h-[520px] flex-col justify-between overflow-hidden rounded-stage bg-forest-900 p-8 text-leaf-50 lg:flex"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: easeOutExpo }}
    >
      <div className="relative z-10">
        <h2 className="text-display-md font-extrabold">
          {isCheckout ? "Sign in and your basket is waiting at checkout." : "Home cooking from kitchens near you."}
        </h2>
        <ul className="mt-6 grid gap-3 text-leaf-50/85">
          <li className="flex items-center gap-3">
            <ShieldCheck size={18} className="shrink-0 text-leaf-500" aria-hidden="true" />
            No password: a fresh code by email each time
          </li>
          <li className="flex items-center gap-3">
            <ShieldCheck size={18} className="shrink-0 text-leaf-500" aria-hidden="true" />
            Pay cash when your food arrives
          </li>
        </ul>
      </div>
      <motion.img
        src={tote}
        alt=""
        className="pointer-events-none absolute -bottom-10 -right-10 w-[78%] max-w-sm drop-shadow-2xl"
        initial={{ y: 40, rotate: 6, opacity: 0 }}
        animate={{ y: 0, rotate: -4, opacity: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.2 }}
      />
      <ToghuBand className="absolute inset-x-0 bottom-0 opacity-60" height={20} />
      <Link to={publicRoutes.home} className="relative z-10 w-fit text-sm font-semibold text-leaf-50/80 hover:text-white">
        ← Back to home
      </Link>
    </motion.aside>
  );
}

function StepHeading({ title, text }: { title: string; text: ReactElement | string }): ReactElement {
  return (
    <div>
      <h1 className="text-display-md font-extrabold text-ink-900">{title}</h1>
      <p className="mt-2 text-ink-600">{text}</p>
    </div>
  );
}

function Field({ id, label, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }): ReactElement {
  return (
    <label htmlFor={id} className="grid gap-2 text-sm font-semibold text-ink-900">
      {label}
      <input
        id={id}
        className="h-12 w-full min-w-0 rounded-control border-2 border-line bg-leaf-50 px-4 text-base text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-forest-800 focus:bg-white"
        {...props}
      />
    </label>
  );
}

function Spinner(): ReactElement {
  return <Loader2 size={18} className="animate-spin" aria-hidden="true" />;
}

function secondsUntil(isoDate: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(isoDate).getTime() - now) / 1000));
}

function formatSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

/**
 * Only same-origin paths are allowed. Browsers treat a backslash like a slash,
 * so "/\evil.com" would become the protocol-relative "//evil.com"; reject both,
 * plus control characters, and never bounce back to the auth page itself.
 */
function getSafeRedirect(value: string | null): string | null {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    [...value].some((char) => char.charCodeAt(0) < 0x20) ||
    value.startsWith(publicRoutes.auth)
  ) {
    return null;
  }
  return value;
}
