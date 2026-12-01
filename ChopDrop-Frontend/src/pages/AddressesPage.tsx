import type { FormEvent, ReactElement } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";

import { AccountLayout, accountFieldClass } from "../components/account/AccountLayout";
import { easeOutExpo } from "../components/motion/primitives";
import { Button, ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { createCustomerAddress, deleteCustomerAddress, listCustomerAddresses, setDefaultCustomerAddress } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { useLocations } from "../lib/hooks/useLocations";
import { defaultLocations } from "../lib/locations";
import { customerRoutes } from "../routes/routes";
import { formatLandmark } from "../lib/format";
import type { CustomerAddress, CustomerAddressInput } from "../types/customer";

const emptyAddress: CustomerAddressInput = {
  label: "Home",
  city: "",
  area: "",
  streetAddress: "",
  landmark: "",
  phone: "",
  deliveryInstructions: "",
  isDefault: false,
};

export function AddressesPage(): ReactElement {
  const { accessToken, profileComplete } = useAuth();
  const liveLocations = useLocations();
  const locations = liveLocations.length > 0 ? liveLocations : defaultLocations;
  const [addresses, setAddresses] = useState<CustomerAddress[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<CustomerAddressInput>(emptyAddress);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const areas = useMemo(() => locations.find((location) => location.city === form.city)?.areas ?? [], [locations, form.city]);

  const reload = useCallback(async () => {
    if (!accessToken) return;
    setAddresses(await listCustomerAddresses(accessToken));
  }, [accessToken]);

  useEffect(() => {
    if (!profileComplete) return;
    reload().catch((error: unknown) => toast.error(getApiErrorMessage(error)));
  }, [profileComplete, reload]);

  /** Runs one change, reloads the list, and reports whether it worked. */
  async function run(id: string, action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusyId(id);
    try {
      await action();
      await reload();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!accessToken) return;
    const saved = await run("new", () => createCustomerAddress(accessToken, { ...form, isDefault: form.isDefault || (addresses?.length ?? 0) === 0 }), "Address saved.");
    if (saved) {
      setForm(emptyAddress);
      setAdding(false);
    }
  }

  const set = (field: keyof CustomerAddressInput) => (value: string | boolean) =>
    setForm((current) => ({ ...current, [field]: value, ...(field === "city" ? { area: "" } : {}) }));

  if (!profileComplete) {
    return (
      <AccountLayout title="Addresses">
        <div className="max-w-xl rounded-card bg-white p-8 shadow-lift">
          <p className="text-lg text-ink-600">Add your name and phone first, so riders know who they are delivering to.</p>
          <ButtonLink to={customerRoutes.profile} className="mt-5">
            Add your details
          </ButtonLink>
        </div>
      </AccountLayout>
    );
  }

  return (
    <AccountLayout title="Addresses" intro="Where should we bring your food? Your default address is picked at checkout.">
      {addresses === null ? (
        <Skeleton className="h-64 rounded-card" />
      ) : (
        <div className="grid gap-6">
          <ul className="grid gap-4 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {addresses.map((address) => (
                <motion.li
                  key={address.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.4, ease: easeOutExpo }}
                  className={`rounded-card p-6 shadow-lift ${address.isDefault ? "bg-forest-900 text-leaf-50" : "bg-white text-ink-900"}`}
                >
                  <div className="flex items-start gap-3">
                    <MapPin size={20} className={`mt-1 shrink-0 ${address.isDefault ? "text-pepper-400" : "text-basket-500"}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl font-bold">{address.label}</h2>
                      <p className={address.isDefault ? "text-leaf-50/80" : "text-ink-600"}>
                        {address.streetAddress}, {address.area}, {address.city}
                        {address.landmark ? `, ${formatLandmark(address.landmark)}` : ""}
                      </p>
                      <p className={`mt-1 text-sm ${address.isDefault ? "text-leaf-50/60" : "text-ink-400"}`}>
                        {address.phone}
                        {address.isDefault ? ". Used by default at checkout." : ""}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {!address.isDefault ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId !== null}
                        onClick={() => accessToken && void run(address.id, () => setDefaultCustomerAddress(accessToken, address.id), "Default address updated.")}
                      >
                        Use by default
                      </Button>
                    ) : null}
                    {confirmDelete === address.id ? (
                      <>
                        <Button
                          size="sm"
                          className="!bg-tomato-600 !text-white"
                          disabled={busyId !== null}
                          onClick={() => accessToken && void run(address.id, () => deleteCustomerAddress(accessToken, address.id), "Address removed.")}
                        >
                          Yes, remove it
                        </Button>
                        <Button size="sm" variant="ghost" className={address.isDefault ? "!text-leaf-50 hover:!bg-white/10" : ""} onClick={() => setConfirmDelete(null)}>
                          Keep it
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" className={address.isDefault ? "!text-leaf-50 hover:!bg-white/10" : ""} onClick={() => setConfirmDelete(address.id)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          {addresses.length === 0 && !adding ? <p className="text-lg text-ink-600">No addresses yet. Add one to order delivery.</p> : null}

          <AnimatePresence mode="wait" initial={false}>
            {adding ? (
              <motion.form
                key="form"
                className="grid max-w-2xl gap-5 rounded-card bg-white p-6 shadow-lift sm:p-8"
                onSubmit={(event) => void handleCreate(event)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.4, ease: easeOutExpo }}
              >
                <h2 className="text-2xl font-bold text-ink-900">New address</h2>
                <label className="grid gap-2 text-sm font-semibold text-ink-900">
                  Name it
                  <input className={accountFieldClass} value={form.label} onChange={(e) => set("label")(e.target.value)} required placeholder="Home, Work, Mum's place…" />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm font-semibold text-ink-900">
                    City
                    <select className={accountFieldClass} value={form.city} onChange={(e) => set("city")(e.target.value)} required>
                      <option value="" disabled>
                        Choose a city
                      </option>
                      {locations.map((location) => (
                        <option key={location.city}>{location.city}</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-ink-900">
                    Neighbourhood
                    <select className={accountFieldClass} value={form.area} onChange={(e) => set("area")(e.target.value)} required disabled={areas.length === 0}>
                      <option value="" disabled>
                        {form.city ? "Choose an area" : "Choose a city first"}
                      </option>
                      {areas.map((area) => (
                        <option key={area}>{area}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="grid gap-2 text-sm font-semibold text-ink-900">
                  Street and house
                  <input className={accountFieldClass} value={form.streetAddress} onChange={(e) => set("streetAddress")(e.target.value)} required />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm font-semibold text-ink-900">
                    Landmark (optional)
                    <input className={accountFieldClass} value={form.landmark} onChange={(e) => set("landmark")(e.target.value)} placeholder="Near the pharmacy" />
                  </label>
                  <label className="grid gap-2 text-sm font-semibold text-ink-900">
                    Phone for the rider
                    <input className={accountFieldClass} type="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} required autoComplete="tel" />
                  </label>
                </div>
                <label className="grid gap-2 text-sm font-semibold text-ink-900">
                  Note for the rider (optional)
                  <input className={accountFieldClass} value={form.deliveryInstructions} onChange={(e) => set("deliveryInstructions")(e.target.value)} placeholder="Call when you reach the gate" />
                </label>
                <label className="flex items-center gap-3 text-sm font-semibold text-ink-900">
                  <input type="checkbox" className="h-5 w-5 accent-forest-800" checked={form.isDefault} onChange={(e) => set("isDefault")(e.target.checked)} />
                  Use this address by default
                </label>
                <div className="flex gap-3">
                  <Button type="submit" size="lg" disabled={busyId === "new"}>
                    {busyId === "new" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                    Save address
                  </Button>
                  <Button variant="ghost" size="lg" onClick={() => setAdding(false)}>
                    Cancel
                  </Button>
                </div>
              </motion.form>
            ) : (
              <motion.div key="add" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Button size="lg" variant="outline" onClick={() => setAdding(true)}>
                  <Plus size={18} aria-hidden="true" />
                  Add an address
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AccountLayout>
  );
}
