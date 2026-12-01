import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, KeyRound, Loader2, Mail } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Logo } from "../components/brand/Logo";
import { ToghuBand } from "../components/brand/ToghuBand";
import { easeOutExpo } from "../components/motion/primitives";
import { Button } from "../components/ui/Button";
import { getApiErrorMessage } from "../lib/api/errors";
import { requestStaffOtp, verifyStaffOtp, type StaffOtpRequestResult } from "../lib/api/staff";
import { useAuth } from "../lib/auth/AuthContext";
import { adminRoutes, publicRoutes, vendorRoutes } from "../routes/routes";
import type { UserRole } from "../types/auth";

function workspaceFor(role: UserRole): string {
  if (role === "VENDOR") return vendorRoutes.orders;
  if (role === "ADMIN" || role === "SUPER_ADMIN") return adminRoutes.dashboard;
  return publicRoutes.home;
}

/** Same rules as the customer page: same-origin paths only, no backslashes or control characters. */
function safeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if ([...value].some((char) => char.charCodeAt(0) < 0x20)) return null;
  return value;
}

export function StaffLoginPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = useMemo(() => safeRedirect(searchParams.get("redirectTo")), [searchParams]);
  const { signIn, user, isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState<StaffOtpRequestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in as a partner: go straight to work.
  useEffect(() => {
    if (isAuthenticated && user && user.role !== "CUSTOMER") {
      void navigate(redirectTo ?? workspaceFor(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, redirectTo]);

  async function handleRequest(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await requestStaffOtp(email));
      setOtp("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!sent) return;
    setBusy(true);
    setError(null);
    try {
      const session = await verifyStaffOtp(sent.email, otp);
      signIn(session);
      toast.success("Signed in.");
      void navigate(redirectTo ?? workspaceFor(session.user.role), { replace: true });
    } catch (verifyError) {
      setError(getApiErrorMessage(verifyError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="weave relative flex min-h-screen flex-col bg-forest-950 text-leaf-50">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <Logo variant="light" />
        <Link to={publicRoutes.home} className="text-sm font-semibold text-leaf-50/70 hover:text-white">
          Back to the market
        </Link>
      </header>

      <main id="main" className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: easeOutExpo }}>
          <h1 className="text-display-xl font-extrabold">Back of house.</h1>
          <p className="mt-5 max-w-md text-lg leading-8 text-leaf-50/75">
            Kitchens run their orders and menu here. The Cophinus team reviews new partners here.
          </p>
        </motion.div>

        <motion.div
          className="rounded-stage bg-leaf-50 p-6 text-ink-900 shadow-float sm:p-8"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: easeOutExpo, delay: 0.1 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {!sent ? (
              <motion.form
                key="email"
                className="grid gap-5"
                onSubmit={(event) => void handleRequest(event)}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.35, ease: easeOutExpo }}
              >
                <div>
                  <h2 className="text-display-md font-extrabold">Partner sign-in</h2>
                  <p className="mt-2 text-ink-600">Enter the email Cophinus has on file for your kitchen or team account.</p>
                </div>
                <label htmlFor="staff-email" className="grid gap-2 text-sm font-semibold">
                  Work email
                  <input
                    id="staff-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                    className="h-12 rounded-control border-2 border-line bg-white px-4 text-base outline-none transition focus:border-forest-800"
                  />
                </label>
                <Button type="submit" size="lg" disabled={busy || email.trim().length === 0}>
                  {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Mail size={18} aria-hidden="true" />}
                  Email me a code
                </Button>
              </motion.form>
            ) : (
              <motion.form
                key="code"
                className="grid gap-5"
                onSubmit={(event) => void handleVerify(event)}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.35, ease: easeOutExpo }}
              >
                <div>
                  <h2 className="text-display-md font-extrabold">Check your inbox</h2>
                  <p className="mt-2 text-ink-600">
                    If <span className="break-all font-semibold text-ink-900">{sent.email}</span> is a partner account, a 6-digit code
                    is on its way. It works for {sent.expiresInMinutes} minutes.
                  </p>
                </div>
                <label htmlFor="staff-otp" className="sr-only">
                  6-digit code
                </label>
                <input
                  id="staff-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="h-16 rounded-control border-2 border-line bg-white text-center font-display text-3xl font-bold tracking-[0.5em] outline-none transition placeholder:text-ink-400/40 focus:border-forest-800"
                />
                {sent.developmentOtp ? (
                  <p className="flex items-center justify-between gap-3 rounded-control bg-pepper-100 px-4 py-3 text-sm">
                    <span>
                      Dev code: <span className="font-mono font-bold">{sent.developmentOtp}</span>
                    </span>
                    <button type="button" className="font-semibold text-basket-600 hover:underline" onClick={() => setOtp(sent.developmentOtp ?? "")}>
                      Fill it in
                    </button>
                  </p>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                  <Button variant="ghost" size="lg" onClick={() => setSent(null)}>
                    <ArrowLeft size={18} aria-hidden="true" />
                    Back
                  </Button>
                  <Button type="submit" variant="warm" size="lg" disabled={busy || otp.length !== 6}>
                    {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <KeyRound size={18} aria-hidden="true" />}
                    Sign in
                  </Button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
          <p className="mt-4 min-h-6 text-sm font-semibold text-tomato-600" aria-live="polite">
            {error}
          </p>
          <p className="text-sm text-ink-600">
            Want to sell on Cophinus?{" "}
            <Link to={publicRoutes.vendorApply} className="font-semibold text-forest-800 hover:underline">
              Apply as a restaurant
            </Link>
          </p>
        </motion.div>
      </main>
      <ToghuBand height={20} />
    </div>
  );
}
