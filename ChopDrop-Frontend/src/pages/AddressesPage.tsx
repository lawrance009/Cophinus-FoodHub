import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Home, Loader2, MapPin, Plus, Star, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  setDefaultCustomerAddress
} from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { defaultLocations } from "../lib/locations";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerAddress, CustomerAddressInput } from "../types/customer";

type AddressLoadState = "idle" | "loading" | "ready" | "error";
type AddressAction = "create" | "default" | "delete" | null;

const defaultAddressForm: CustomerAddressInput = {
  label: "Home",
  city: "Douala",
  area: "Bonamoussadi",
  streetAddress: "",
  landmark: "",
  phone: "",
  deliveryInstructions: "",
  isDefault: false
};

export function AddressesPage(): ReactElement {
  const { accessToken, profileComplete, status, user } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [form, setForm] = useState<CustomerAddressInput>(defaultAddressForm);
  const [loadState, setLoadState] = useState<AddressLoadState>("idle");
  const [action, setAction] = useState<AddressAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const areaOptions = useMemo(() => {
    return defaultLocations.find((location) => location.city === form.city)?.areas ?? [];
  }, [form.city]);

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER" || !profileComplete) {
      return undefined;
    }

    const token: string = accessToken;
    let isMounted = true;

    async function loadAddresses(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await listCustomerAddresses(token);

        if (isMounted) {
          setAddresses(result);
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

    void loadAddresses();

    return () => {
      isMounted = false;
    };
  }, [accessToken, profileComplete, user?.role]);

  async function reloadAddresses(): Promise<void> {
    if (!accessToken) {
      return;
    }

    const result = await listCustomerAddresses(accessToken);

    setAddresses(result);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setAction("create");
    setError(null);
    setNotice(null);

    try {
      const createdAddress = await createCustomerAddress(accessToken, form);

      setAddresses((currentAddresses) => [createdAddress, ...currentAddresses.filter((address) => address.id !== createdAddress.id)]);
      await reloadAddresses();
      setForm(defaultAddressForm);
      setNotice("Address saved.");
      toast.success("Address saved.");
      setLoadState("ready");
    } catch (createError) {
      const message = getApiErrorMessage(createError);

      setError(message);
      toast.error(message);
    } finally {
      setAction(null);
    }
  }

  async function handleDefault(addressId: string): Promise<void> {
    if (!accessToken) {
      return;
    }

    setAction("default");
    setError(null);
    setNotice(null);

    try {
      await setDefaultCustomerAddress(accessToken, addressId);
      await reloadAddresses();
      setNotice("Default address updated.");
      toast.success("Default address updated.");
    } catch (defaultError) {
      const message = getApiErrorMessage(defaultError);

      setError(message);
      toast.error(message);
    } finally {
      setAction(null);
    }
  }

  async function handleDelete(addressId: string): Promise<void> {
    if (!accessToken) {
      return;
    }

    setAction("delete");
    setError(null);
    setNotice(null);

    try {
      await deleteCustomerAddress(accessToken, addressId);
      await reloadAddresses();
      setNotice("Address deleted.");
      toast.success("Address deleted.");
    } catch (deleteError) {
      const message = getApiErrorMessage(deleteError);

      setError(message);
      toast.error(message);
    } finally {
      setAction(null);
    }
  }

  function updateCity(city: string): void {
    const nextAreas = defaultLocations.find((location) => location.city === city)?.areas ?? [];

    setForm((current) => ({
      ...current,
      city,
      area: nextAreas[0] ?? ""
    }));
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
          <EmptyState title="Sign in to manage addresses" message="Register or sign in with email OTP first." icon={MapPin} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(customerRoutes.addresses)}`}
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
          <EmptyState title="Customer account required" message="This address book is reserved for customer accounts." icon={MapPin} />
        </section>
      </PublicPageLayout>
    );
  }

  if (!profileComplete) {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Complete your profile first" message="Add your name and phone before saving delivery addresses." icon={UserRound} />
          <Link
            to={customerRoutes.profile}
            className="mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            Complete Profile
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <MapPin aria-hidden="true" size={16} />
            Delivery Addresses
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Address book</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Save delivery details for city-first ordering and Cash on Delivery contact.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[420px_1fr] lg:px-8">
        <form onSubmit={(event) => void handleSubmit(event)} className="h-fit rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
          <h2 className="text-xl font-extrabold tracking-normal">Add address</h2>
          <div className="mt-5 grid gap-4">
            <AddressInput label="Label" value={form.label} onChange={(value) => setForm((current) => ({ ...current, label: value }))} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                City
                <select
                  value={form.city}
                  onChange={(event) => updateCity(event.target.value)}
                  className="h-12 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                >
                  {defaultLocations.map((location) => (
                    <option key={location.city} value={location.city}>
                      {location.city}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
                Area
                <select
                  value={form.area}
                  onChange={(event) => setForm((current) => ({ ...current, area: event.target.value }))}
                  className="h-12 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                >
                  {areaOptions.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <AddressInput
              label="Street address"
              value={form.streetAddress}
              onChange={(value) => setForm((current) => ({ ...current, streetAddress: value }))}
            />
            <AddressInput
              label="Landmark"
              value={form.landmark}
              onChange={(value) => setForm((current) => ({ ...current, landmark: value }))}
              required={false}
            />
            <AddressInput label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
            <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
              Delivery instructions
              <textarea
                value={form.deliveryInstructions}
                onChange={(event) => setForm((current) => ({ ...current, deliveryInstructions: event.target.value }))}
                className="min-h-24 rounded-chopdrop border border-[var(--gray-border)] p-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                placeholder="Call before arrival."
              />
            </label>
            <label className="inline-flex items-center gap-3 text-sm font-extrabold text-[var(--dark)]">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm((current) => ({ ...current, isDefault: event.target.checked }))}
                className="h-5 w-5 accent-[var(--green-primary)]"
              />
              Set as default
            </label>
          </div>
          <button
            type="submit"
            disabled={action === "create"}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
          >
            {action === "create" ? <Loader2 aria-hidden="true" className="animate-spin" size={18} /> : <Plus aria-hidden="true" size={18} />}
            Save Address
          </button>
          {notice ? <p className="mt-3 text-sm font-extrabold text-[var(--green-primary)]">{notice}</p> : null}
          {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
        </form>

        <section>
          {loadState === "loading" ? <LoadingPanel label="Loading addresses" /> : null}
          {loadState === "error" && error ? <EmptyState title="Addresses unavailable" message={error} icon={MapPin} /> : null}
          {loadState === "ready" && addresses.length === 0 ? (
            <EmptyState title="No addresses saved" message="Add your delivery location before checkout." icon={Home} />
          ) : null}
          {loadState === "ready" && addresses.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {addresses.map((address) => (
                <article key={address.id} className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold tracking-normal">{address.label}</h2>
                      <p className="mt-2 text-sm font-bold text-[var(--text-secondary)]">
                        {address.area}, {address.city}
                      </p>
                    </div>
                    {address.isDefault ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-light)] px-3 py-1 text-xs font-extrabold text-[var(--gold-secondary)]">
                        <Star aria-hidden="true" size={13} />
                        Default
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-4 text-sm leading-6 text-[var(--dark)]">{address.streetAddress}</p>
                  {address.landmark ? (
                    <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Landmark: {address.landmark}</p>
                  ) : null}
                  <p className="mt-2 text-sm font-bold text-[var(--text-secondary)]">{address.phone}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {!address.isDefault ? (
                      <button
                        type="button"
                        disabled={action === "default"}
                        onClick={() => {
                          void handleDefault(address.id);
                        }}
                        className="inline-flex h-10 items-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-3 text-sm font-extrabold disabled:cursor-not-allowed disabled:text-[var(--text-secondary)]"
                      >
                        <Star aria-hidden="true" size={15} />
                        Make Default
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={action === "delete"}
                      onClick={() => {
                        void handleDelete(address.id);
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-chopdrop bg-red-50 px-3 text-sm font-extrabold text-red-700 disabled:cursor-not-allowed disabled:text-red-300"
                    >
                      <Trash2 aria-hidden="true" size={15} />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      </section>
    </PublicPageLayout>
  );
}

function AddressInput({
  label,
  onChange,
  required = true,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  value: string;
}): ReactElement {
  return (
    <label className="grid gap-2 text-sm font-bold text-[var(--dark)]">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className="h-12 rounded-chopdrop border border-[var(--gray-border)] px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
      />
    </label>
  );
}
