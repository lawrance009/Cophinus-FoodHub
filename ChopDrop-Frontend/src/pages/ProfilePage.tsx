import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, Mail, MapPin, Phone, Save, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { getCustomerProfile, saveCustomerProfile } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerProfile } from "../types/customer";

type ProfileLoadState = "idle" | "loading" | "ready" | "error";

type CustomerProfileForm = {
  firstName: string;
  lastName: string;
  phone: string;
};

const defaultProfileForm: CustomerProfileForm = {
  firstName: "",
  lastName: "",
  phone: ""
};

export function ProfilePage(): ReactElement {
  const { accessToken, refreshCurrentUser, status, user } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [form, setForm] = useState<CustomerProfileForm>(defaultProfileForm);
  const [loadState, setLoadState] = useState<ProfileLoadState>("idle");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER") {
      return undefined;
    }

    const token: string = accessToken;
    let isMounted = true;

    async function loadProfile(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await getCustomerProfile(token);

        if (isMounted) {
          setProfile(result);
          setForm({
            firstName: result?.firstName ?? "",
            lastName: result?.lastName ?? "",
            phone: result?.phone ?? ""
          });
          setLoadState("ready");
        }
      } catch (loadError) {
        if (isMounted) {
          const message = getApiErrorMessage(loadError);

          setError(message);
          toast.error(message);
          setLoadState("error");
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [accessToken, user?.role]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);

    try {
      const savedProfile = await saveCustomerProfile(accessToken, form);

      setProfile(savedProfile);
      setNotice("Profile saved.");
      toast.success("Profile saved.");
      await refreshCurrentUser();
    } catch (saveError) {
      const message = getApiErrorMessage(saveError);

      setError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  }

  if (status === "checking") {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <LoadingPanel label="Checking account" />
        </section>
      </PublicPageLayout>
    );
  }

  if (!accessToken) {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Sign in to edit your profile" message="Register or sign in with email OTP first." icon={UserRound} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(customerRoutes.profile)}`}
            className="mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            Login or Create Account
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </section>
      </PublicPageLayout>
    );
  }

  if (user?.role !== "CUSTOMER") {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Customer account required" message="This profile page is reserved for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <UserRound aria-hidden="true" size={16} />
            Customer Profile
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Profile details</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Keep your name and phone ready for order confirmation.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_360px] lg:px-8">
        <form onSubmit={(event) => void handleSubmit(event)} className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm md:p-7">
          {loadState === "loading" ? <LoadingPanel label="Loading profile" /> : null}
          {loadState === "error" && error ? <EmptyState title="Profile unavailable" message={error} /> : null}

          {loadState === "ready" ? (
            <>
              <div className="grid gap-5">
                <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                  Email
                  <input
                    type="email"
                    value={profile?.email ?? user.email}
                    className="h-12 rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] px-4 font-semibold text-[var(--text-secondary)] outline-none"
                    disabled
                  />
                </label>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                    First name
                    <input
                      value={form.firstName}
                      onChange={(event) => setForm((value) => ({ ...value, firstName: event.target.value }))}
                      className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                      placeholder="Amina"
                      required
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                    Last name
                    <input
                      value={form.lastName}
                      onChange={(event) => setForm((value) => ({ ...value, lastName: event.target.value }))}
                      className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                      placeholder="Njoya"
                      required
                    />
                  </label>
                </div>
                <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                  Display name
                  <input
                    value={`${form.firstName} ${form.lastName}`.trim()}
                    className="h-12 rounded-chopdrop border border-[var(--gray-border)] bg-[var(--gray-light)] px-4 font-semibold text-[var(--text-secondary)] outline-none"
                    disabled
                  />
                </label>
                <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                  Phone
                  <input
                    value={form.phone}
                    onChange={(event) => setForm((value) => ({ ...value, phone: event.target.value }))}
                    className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                    placeholder="+237650000001"
                    required
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
              >
                {isSaving ? <Loader2 aria-hidden="true" className="animate-spin" size={18} /> : <Save aria-hidden="true" size={18} />}
                Save Profile
              </button>
            </>
          ) : null}

          {notice ? <p className="mt-4 text-sm font-extrabold text-[var(--green-primary)]">{notice}</p> : null}
          {error && loadState !== "error" ? <p className="mt-4 text-sm font-bold text-red-700">{error}</p> : null}
        </form>

        <aside className="h-fit rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
          <h2 className="text-xl font-extrabold tracking-normal">Account shortcuts</h2>
          <div className="mt-5 grid gap-3">
            <Link
              to={customerRoutes.dashboard}
              className="inline-flex h-11 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold"
            >
              <UserRound aria-hidden="true" size={17} />
              Dashboard
            </Link>
            <Link
              to={customerRoutes.addresses}
              className="inline-flex h-11 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold"
            >
              <MapPin aria-hidden="true" size={17} />
              Delivery addresses
            </Link>
            <span className="inline-flex min-h-11 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 py-3 text-sm font-extrabold text-[var(--text-secondary)]">
              <Phone aria-hidden="true" size={17} />
              {profile?.phone ?? "Phone not set"}
            </span>
            <span className="inline-flex min-h-11 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 py-3 text-sm font-extrabold text-[var(--text-secondary)]">
              <Mail aria-hidden="true" size={17} />
              {user.email}
            </span>
          </div>
        </aside>
      </section>
    </PublicPageLayout>
  );
}
