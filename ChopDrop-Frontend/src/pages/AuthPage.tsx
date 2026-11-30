import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Home,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserPlus,
  UserRound,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import {
  registerCustomer,
  requestLoginOtp,
  verifyLoginOtp,
  verifyRegistration,
} from "../lib/api/auth";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { RegisterCustomerInput, RequestOtpResult } from "../types/auth";

type AuthMode = "login" | "register";
type LoadingAction = "request" | "verify" | "logout" | null;

type RegistrationForm = RegisterCustomerInput;

const defaultRegistrationForm: RegistrationForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};

export function AuthPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = useMemo(
    () => getSafeRedirect(searchParams.get("redirectTo")),
    [searchParams],
  );
  const { isAuthenticated, profileComplete, signIn, signOut, status, user } =
    useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [registrationForm, setRegistrationForm] = useState<RegistrationForm>(
    defaultRegistrationForm,
  );
  const [otp, setOtp] = useState("");
  const [otpRequest, setOtpRequest] = useState<RequestOtpResult | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [pendingMode, setPendingMode] = useState<AuthMode | null>(null);
  const [loadingAction, setLoadingAction] = useState<LoadingAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!otpRequest) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [otpRequest]);

  const expiresInSeconds = otpRequest
    ? secondsUntil(otpRequest.expiresAt, now)
    : 0;
  const resendInSeconds = otpRequest
    ? secondsUntil(otpRequest.resendAvailableAt, now)
    : 0;
  const canSubmitOtp =
    otp.trim().length === 6 && Boolean(otpRequest) && expiresInSeconds > 0;
  const accountHref =
    redirectTo ??
    (profileComplete ? customerRoutes.dashboard : customerRoutes.profile);

  async function handleLoginRequest(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setLoadingAction("request");
    setError(null);
    setNotice(null);

    try {
      const result = await requestLoginOtp(loginEmail);

      activateOtpStep(result, "login");
      const message = result.delivery.sent
        ? "Login OTP sent."
        : "Development login OTP generated.";

      setNotice(message);
      toast.success(message);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleRegistrationRequest(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setLoadingAction("request");
    setError(null);
    setNotice(null);

    try {
      const result = await registerCustomer(registrationForm);

      activateOtpStep(result, "register");
      const message = result.delivery.sent
        ? "Registration OTP sent."
        : "Development registration OTP generated.";

      setNotice(message);
      toast.success(message);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleVerifyOtp(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (!pendingMode || !pendingEmail) {
      return;
    }

    setLoadingAction("verify");
    setError(null);
    setNotice(null);

    try {
      const result =
        pendingMode === "register"
          ? await verifyRegistration(pendingEmail, otp)
          : await verifyLoginOtp(pendingEmail, otp);

      signIn(result);
      const message =
        pendingMode === "register"
          ? "Customer account created."
          : "Signed in successfully.";
      const destination = redirectTo ?? customerRoutes.dashboard;

      setNotice(message);
      toast.success(message);
      void navigate(destination);
    } catch (verifyError) {
      showError(verifyError);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleLogout(): Promise<void> {
    setLoadingAction("logout");
    setError(null);
    setNotice(null);

    await signOut();
    setLoadingAction(null);
    setNotice("Signed out.");
    toast.success("Signed out.");
    void navigate(publicRoutes.home, { replace: true });
  }

  function activateOtpStep(result: RequestOtpResult, nextMode: AuthMode): void {
    setOtpRequest(result);
    setPendingEmail(result.email);
    setPendingMode(nextMode);
    setOtp("");
    setNow(Date.now());
  }

  function resetOtpStep(): void {
    setOtpRequest(null);
    setPendingEmail("");
    setPendingMode(null);
    setOtp("");
    setError(null);
    setNotice(null);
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

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-8">
          <Link
            to={publicRoutes.home}
            className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]"
          >
            <Home aria-hidden="true" size={17} />
            Home
          </Link>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                void handleLogout();
              }}
              className="inline-flex h-10 items-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold"
            >
              {loadingAction === "logout" ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin"
                  size={16}
                />
              ) : (
                <LogOut aria-hidden="true" size={16} />
              )}
              Sign Out
            </button>
          ) : null}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8 lg:py-12">
        <div className="min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-chopdrop md:p-7">
          <div className="mb-6 flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-chopdrop bg-[var(--green-light)] text-[var(--green-primary)]">
              {mode === "register" ? (
                <UserPlus aria-hidden="true" size={24} strokeWidth={2.3} />
              ) : (
                <LogIn aria-hidden="true" size={24} strokeWidth={2.3} />
              )}
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-normal text-[var(--dark)] md:text-3xl">
                {mode === "register"
                  ? "Create customer account"
                  : "Customer login"}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-secondary)]">
                {mode === "register"
                  ? "Create your ChopDrop account with your profile details and verify your email."
                  : "Log in with the email already registered to your ChopDrop customer account."}
              </p>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] p-1">
            <button
              type="button"
              onClick={() => changeMode("login")}
              className={
                mode === "login"
                  ? "h-10 rounded-chopdrop bg-white text-sm font-extrabold text-[var(--green-primary)] shadow-sm"
                  : "h-10 rounded-chopdrop text-sm font-extrabold text-[var(--text-secondary)]"
              }
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => changeMode("register")}
              className={
                mode === "register"
                  ? "h-10 rounded-chopdrop bg-white text-sm font-extrabold text-[var(--green-primary)] shadow-sm"
                  : "h-10 rounded-chopdrop text-sm font-extrabold text-[var(--text-secondary)]"
              }
            >
              Create Account
            </button>
          </div>

          {status === "checking" ? <LoadingPanelInline /> : null}

          {isAuthenticated ? (
            <AuthenticatedPanel
              accountHref={accountHref}
              email={user?.email ?? ""}
            />
          ) : otpRequest ? (
            <form
              className="grid gap-4"
              onSubmit={(event) => void handleVerifyOtp(event)}
            >
              <div className="rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] p-4">
                <p className="text-sm font-extrabold text-[var(--dark)]">
                  {pendingMode === "register"
                    ? "Verify account email"
                    : "Verify login"}
                </p>
                <p className="mt-1 break-all text-sm font-semibold text-[var(--text-secondary)]">
                  {pendingEmail}
                </p>
              </div>

              <label
                className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                htmlFor="otp"
              >
                OTP
                <input
                  id="otp"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                  autoComplete="one-time-code"
                  required
                />
              </label>

              <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-[var(--text-secondary)]">
                <span>Expires in {formatSeconds(expiresInSeconds)}</span>
                {otpRequest.developmentOtp ? (
                  <button
                    type="button"
                    onClick={() => setOtp(otpRequest.developmentOtp ?? "")}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-chopdrop border border-[var(--green-primary)] bg-[var(--green-light)] px-4 text-sm font-extrabold text-[var(--green-primary)]"
                  >
                    <KeyRound aria-hidden="true" size={17} />
                    Use dev OTP
                  </button>
                ) : null}
              </div>

              {otpRequest.developmentOtp ? (
                <p className="w-fit rounded-chopdrop bg-[var(--gold-light)] px-3 py-2 text-sm font-extrabold text-[var(--gold-secondary)]">
                  {otpRequest.developmentOtp}
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <button
                  type="submit"
                  disabled={loadingAction === "verify" || !canSubmitOtp}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white transition hover:bg-[var(--green-dark)] disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
                >
                  {loadingAction === "verify" ? (
                    <Loader2
                      aria-hidden="true"
                      className="animate-spin"
                      size={18}
                    />
                  ) : (
                    <KeyRound aria-hidden="true" size={18} />
                  )}
                  Verify and Continue
                </button>
                <button
                  type="button"
                  onClick={resetOtpStep}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-5 text-sm font-extrabold text-[var(--dark)]"
                >
                  <ArrowLeft aria-hidden="true" size={17} />
                  Back
                </button>
              </div>

              {resendInSeconds > 0 ? (
                <p className="text-sm font-bold text-[var(--text-secondary)]">
                  Resend available in {formatSeconds(resendInSeconds)}
                </p>
              ) : null}
            </form>
          ) : mode === "login" ? (
            <form
              className="grid gap-4"
              onSubmit={(event) => void handleLoginRequest(event)}
            >
              <label
                className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                htmlFor="login-email"
              >
                Email
                <input
                  id="login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                  autoComplete="email"
                  placeholder="amina@example.com"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={
                  loadingAction === "request" || loginEmail.trim().length === 0
                }
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white transition hover:bg-[var(--green-dark)] disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
              >
                {loadingAction === "request" ? (
                  <Loader2
                    aria-hidden="true"
                    className="animate-spin"
                    size={18}
                  />
                ) : (
                  <Mail aria-hidden="true" size={18} />
                )}
                Send Login OTP
              </button>
            </form>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(event) => void handleRegistrationRequest(event)}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label
                  className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                  htmlFor="first-name"
                >
                  First Name
                  <input
                    id="first-name"
                    value={registrationForm.firstName}
                    onChange={(event) =>
                      setRegistrationForm((value) => ({
                        ...value,
                        firstName: event.target.value,
                      }))
                    }
                    className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                    autoComplete="given-name"
                    placeholder="Amina"
                    required
                  />
                </label>
                <label
                  className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                  htmlFor="last-name"
                >
                  Last Name
                  <input
                    id="last-name"
                    value={registrationForm.lastName}
                    onChange={(event) =>
                      setRegistrationForm((value) => ({
                        ...value,
                        lastName: event.target.value,
                      }))
                    }
                    className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                    autoComplete="family-name"
                    placeholder="Njoya"
                    required
                  />
                </label>
              </div>
              <label
                className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                htmlFor="register-email"
              >
                Email
                <input
                  id="register-email"
                  type="email"
                  value={registrationForm.email}
                  onChange={(event) =>
                    setRegistrationForm((value) => ({
                      ...value,
                      email: event.target.value,
                    }))
                  }
                  className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                  autoComplete="email"
                  placeholder="amina@example.com"
                  required
                />
              </label>
              <label
                className="grid gap-2 text-sm font-bold text-[var(--dark)]"
                htmlFor="phone"
              >
                Phone Number
                <input
                  id="phone"
                  value={registrationForm.phone}
                  onChange={(event) =>
                    setRegistrationForm((value) => ({
                      ...value,
                      phone: event.target.value,
                    }))
                  }
                  className="h-12 w-full min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 text-base font-semibold outline-none transition focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                  autoComplete="tel"
                  placeholder="+237650000001"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={
                  loadingAction === "request" ||
                  registrationForm.firstName.trim().length === 0 ||
                  registrationForm.lastName.trim().length === 0 ||
                  registrationForm.email.trim().length === 0 ||
                  registrationForm.phone.trim().length === 0
                }
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white transition hover:bg-[var(--green-dark)] disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
              >
                {loadingAction === "request" ? (
                  <Loader2
                    aria-hidden="true"
                    className="animate-spin"
                    size={18}
                  />
                ) : (
                  <UserPlus aria-hidden="true" size={18} />
                )}
                Create Account and Send OTP
              </button>
            </form>
          )}

          <div className="mt-5 min-h-7" aria-live="polite">
            {error ? (
              <p className="text-sm font-bold text-red-700">{error}</p>
            ) : null}
            {error && mode === "login" && !otpRequest ? (
              <button
                type="button"
                onClick={() => changeMode("register")}
                className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-chopdrop border border-[var(--green-primary)] px-4 text-sm font-extrabold text-[var(--green-primary)]"
              >
                <UserPlus aria-hidden="true" size={16} />
                Create Account
              </button>
            ) : null}
            {notice ? (
              <p className="text-sm font-bold text-[var(--green-primary)]">
                {notice}
              </p>
            ) : null}
          </div>
        </div>

        <aside className="h-fit min-w-0 rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-chopdrop">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-chopdrop bg-[var(--green-light)] text-[var(--green-primary)]">
              <CheckCircle2 aria-hidden="true" size={21} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-normal">
                Customer account
              </h2>
              <p className="text-sm font-semibold text-[var(--text-secondary)]">
                {isAuthenticated ? "Authenticated" : "Not signed in"}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 text-sm">
            <InfoRow label="Email" value={user?.email ?? "-"} />
            <InfoRow label="Role" value={user?.role ?? "-"} />
            <InfoRow label="Status" value={user?.status ?? "-"} />
            <InfoRow
              label="Destination"
              value={redirectTo ?? customerRoutes.dashboard}
            />
          </div>

          <div className="mt-6 grid gap-3">
            <Link
              to={customerRoutes.dashboard}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold"
            >
              <UserRound aria-hidden="true" size={17} />
              Account Dashboard
            </Link>
            <Link
              to={customerRoutes.profile}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold"
            >
              <ShieldCheck aria-hidden="true" size={17} />
              Customer Profile
            </Link>
          </div>

          <div className="mt-6 rounded-chopdrop bg-[var(--green-light)] p-4">
            <p className="flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]">
              <Phone aria-hidden="true" size={16} />
              Passwordless by email OTP
            </p>
            <p className="mt-2 text-sm font-semibold leading-6 text-[var(--text-secondary)]">
              New customers register first. Returning customers log in with an
              already registered email.
            </p>
          </div>
        </aside>
      </section>
    </PublicPageLayout>
  );
}

function AuthenticatedPanel({
  accountHref,
  email,
}: {
  accountHref: string;
  email: string;
}): ReactElement {
  return (
    <div className="rounded-chopdrop border border-[var(--gray-border)] bg-[var(--green-light)] p-4">
      <p className="break-all text-sm font-extrabold text-[var(--green-primary)]">
        Signed in as {email}
      </p>
      <Link
        to={accountHref}
        className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
      >
        Continue
        <ArrowRight aria-hidden="true" size={17} />
      </Link>
    </div>
  );
}

function LoadingPanelInline(): ReactElement {
  return (
    <div className="mb-5 flex items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] p-4 text-sm font-extrabold text-[var(--text-secondary)]">
      <Loader2
        aria-hidden="true"
        className="animate-spin text-[var(--green-primary)]"
        size={17}
      />
      Checking session
    </div>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-b border-[var(--gray-border)] pb-3">
      <span className="font-bold text-[var(--text-secondary)]">{label}</span>
      <span className="break-all text-right font-extrabold text-[var(--dark)]">
        {value}
      </span>
    </div>
  );
}

function secondsUntil(isoDate: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(isoDate).getTime() - now) / 1000));
}

function formatSeconds(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(1, "0");
  const remainingSeconds = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${remainingSeconds}`;
}

function getSafeRedirect(value: string | null): string | null {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith(publicRoutes.auth)
  ) {
    return null;
  }

  return value;
}
