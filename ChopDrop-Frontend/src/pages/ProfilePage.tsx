import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { AccountLayout, accountFieldClass } from "../components/account/AccountLayout";
import { Reveal } from "../components/motion/primitives";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { getCustomerProfile, saveCustomerProfile } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import type { CustomerProfileInput } from "../types/customer";

const emptyForm: CustomerProfileInput = { firstName: "", lastName: "", phone: "" };

export function ProfilePage(): ReactElement {
  const { accessToken, refreshCurrentUser, user } = useAuth();
  const [form, setForm] = useState<CustomerProfileInput | null>(null);
  const [saved, setSaved] = useState<CustomerProfileInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getCustomerProfile(accessToken)
      .then((profile) => {
        if (!active) return;
        const loaded = { firstName: profile?.firstName ?? "", lastName: profile?.lastName ?? "", phone: profile?.phone ?? "" };
        setForm(loaded);
        setSaved(loaded);
      })
      .catch((loadError: unknown) => active && setError(getApiErrorMessage(loadError)));
    return () => {
      active = false;
    };
  }, [accessToken]);

  const changed = form !== null && (form.firstName !== saved.firstName || form.lastName !== saved.lastName || form.phone !== saved.phone);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!accessToken || !form) return;
    setSaving(true);
    setError(null);
    try {
      const profile = await saveCustomerProfile(accessToken, form);
      const next = { firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone };
      setForm(next);
      setSaved(next);
      toast.success("Details saved.");
      await refreshCurrentUser();
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  const set = (field: keyof CustomerProfileInput) => (value: string) => setForm((current) => (current ? { ...current, [field]: value } : current));

  return (
    <AccountLayout title="Your details" intro="Kitchens and riders use these to reach you about an order. Nothing else.">
      {form === null ? (
        error ? <p className="text-tomato-600">{error}</p> : <Skeleton className="h-80 max-w-2xl rounded-card" />
      ) : (
        <Reveal as="section" className="max-w-2xl rounded-card bg-white p-6 shadow-lift sm:p-8">
          <form className="grid gap-5" onSubmit={(event) => void handleSubmit(event)}>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-ink-900">
                First name
                <input className={accountFieldClass} value={form.firstName} onChange={(e) => set("firstName")(e.target.value)} required autoComplete="given-name" />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-ink-900">
                Last name
                <input className={accountFieldClass} value={form.lastName} onChange={(e) => set("lastName")(e.target.value)} required autoComplete="family-name" />
              </label>
            </div>
            <label className="grid gap-2 text-sm font-semibold text-ink-900">
              Phone
              <input className={accountFieldClass} type="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} required autoComplete="tel" placeholder="+237 6XX XXX XXX" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-ink-900">
              Email
              <input className={accountFieldClass} type="email" value={user?.email ?? ""} disabled />
              <span className="font-normal text-ink-400">This is how you sign in, so it can't be changed here.</span>
            </label>
            <div className="flex items-center gap-4">
              <Button type="submit" size="lg" disabled={saving || !changed}>
                {saving ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                Save details
              </Button>
              {!changed && !saving ? <span className="text-sm text-ink-400">Everything is saved.</span> : null}
            </div>
            <p className="min-h-6 text-sm font-semibold text-tomato-600" aria-live="polite">
              {error}
            </p>
          </form>
        </Reveal>
      )}
    </AccountLayout>
  );
}
