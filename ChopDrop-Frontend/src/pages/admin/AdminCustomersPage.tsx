import type { FormEvent, ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { AdminShell, useAdmin } from "../../components/admin/AdminShell";
import { easeOutExpo } from "../../components/motion/primitives";
import { doualaDate, listCustomers, reactivateAccount, suspendAccount, type AccountStatus, type AdminCustomer } from "../../lib/api/admin";
import { getApiErrorMessage } from "../../lib/api/errors";
import { formatXaf } from "../../lib/format";
import { adminRoutes } from "../../routes/routes";
import { fieldClass } from "./AdminOrdersPage";

const statusTabs: { value: AccountStatus | ""; label: string }[] = [
  { value: "", label: "Everyone" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
];

export function AdminCustomersPage(): ReactElement {
  return (
    <AdminShell
      title="Customers"
      intro="Everyone who orders on Cophinus. Suspending someone signs them out on every device at once and stops them ordering until you reactivate them."
    >
      <CustomersRoom />
    </AdminShell>
  );
}

function CustomersRoom(): ReactElement {
  const { accessToken } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [customers, setCustomers] = useState<AdminCustomer[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = params.get("q") ?? undefined;
  const status = (params.get("status") as AccountStatus | null) ?? undefined;

  const load = useCallback(
    async (cursor?: string) => {
      if (!accessToken) return;
      try {
        const page = await listCustomers(accessToken, { q, status, cursor, limit: 40 });
        setCustomers((current) => (cursor ? [...(current ?? []), ...page.items] : page.items));
        setNextCursor(page.nextCursor);
        if (!cursor && page.items.length === 1) setSelectedId(page.items[0].userId);
      } catch (error) {
        toast.error(getApiErrorMessage(error));
      }
    },
    [accessToken, q, status],
  );

  useEffect(() => {
    setCustomers(null);
    void load();
  }, [load]);

  function search(event: FormEvent): void {
    event.preventDefault();
    const next = new URLSearchParams(params);
    if (query.trim()) next.set("q", query.trim());
    else next.delete("q");
    setParams(next, { replace: true });
  }

  function setStatus(value: AccountStatus | ""): void {
    const next = new URLSearchParams(params);
    if (value) next.set("status", value);
    else next.delete("status");
    setParams(next, { replace: true });
  }

  const selected = customers?.find((customer) => customer.userId === selectedId) ?? null;

  function replace(updated: AdminCustomer): void {
    setCustomers((current) => current?.map((customer) => (customer.userId === updated.userId ? updated : customer)) ?? null);
  }

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-label="Customer list">
        <div className="flex flex-wrap items-end gap-4">
          <form onSubmit={search} className="relative">
            <label htmlFor="customer-search" className="sr-only">
              Find a customer
            </label>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-leaf-50/40" aria-hidden="true" />
            <input
              id="customer-search"
              className={`${fieldClass} w-72 pl-9`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, email or phone"
            />
          </form>
          <div role="radiogroup" aria-label="Account status" className="flex gap-1 rounded-full border border-leaf-50/15 p-1">
            {statusTabs.map((tab) => {
              const active = (status ?? "") === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setStatus(tab.value)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${active ? "bg-leaf-50 text-forest-950" : "text-leaf-50/65 hover:text-leaf-50"}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {customers === null ? (
          <div className="mt-16 flex justify-center text-leaf-50/50">
            <Loader2 className="animate-spin" aria-label="Loading customers" />
          </div>
        ) : customers.length === 0 ? (
          <p className="mt-12 max-w-md text-lg text-leaf-50/65">
            {q || status ? "Nobody matches. Try part of the email or the last digits of the phone number." : "No customers yet."}
          </p>
        ) : (
          <>
            <ul className="mt-6">
              {customers.map((customer) => {
                const active = customer.userId === selectedId;
                return (
                  <li key={customer.userId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(customer.userId)}
                      aria-current={active ? "true" : undefined}
                      className={`grid w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-leaf-50/[0.08] py-3 pl-3 pr-2 text-left transition sm:grid-cols-[2.75rem_minmax(0,1fr)_7rem_9rem] ${
                        active ? "bg-leaf-50/[0.09] shadow-[inset_3px_0_0_var(--pepper-400)]" : "hover:bg-leaf-50/[0.05]"
                      }`}
                    >
                      <Initials name={customer.name} suspended={customer.status !== "ACTIVE"} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {customer.name}
                          {customer.status === "SUSPENDED" ? <span className="ml-2 text-sm font-semibold text-[#f58a7b]">Suspended</span> : null}
                        </span>
                        <span className="block truncate text-sm text-leaf-50/55">{customer.email}</span>
                      </span>
                      <span className="tnum hidden text-sm text-leaf-50/60 sm:block">
                        {customer.orders} {customer.orders === 1 ? "order" : "orders"}
                      </span>
                      <span className="tnum text-right font-semibold">{formatXaf(customer.spentXaf)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {nextCursor ? (
              <button
                type="button"
                onClick={() => void load(nextCursor)}
                className="mt-6 rounded-full border border-leaf-50/20 px-5 py-2.5 text-sm font-semibold text-leaf-50/85 transition hover:bg-leaf-50/10"
              >
                Show more customers
              </button>
            ) : null}
          </>
        )}
      </section>

      <aside className="xl:sticky xl:top-24" aria-label="Selected customer">
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.userId}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: easeOutExpo }}
            >
              <CustomerCard customer={selected} token={accessToken} onChanged={replace} onClose={() => setSelectedId(null)} />
            </motion.div>
          ) : (
            <p className="hidden rounded-card border border-dashed border-leaf-50/15 p-8 text-leaf-50/50 xl:block">Choose a customer to see their account.</p>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
}

function Initials({ name, suspended }: { name: string; suspended: boolean }): ReactElement {
  const letters = name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("");
  return (
    <span
      aria-hidden="true"
      className={`flex h-10 w-10 items-center justify-center rounded-full font-display text-sm font-extrabold ${
        suspended ? "border border-dashed border-[#f58a7b] text-[#f58a7b]" : "bg-leaf-50/10 text-leaf-50"
      }`}
    >
      {letters}
    </span>
  );
}

function CustomerCard({
  customer,
  token,
  onChanged,
  onClose,
}: {
  customer: AdminCustomer;
  token: string;
  onChanged: (customer: AdminCustomer) => void;
  onClose: () => void;
}): ReactElement {
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSuspending(false);
    setReason("");
  }, [customer.userId]);

  async function suspend(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (reason.trim().length < 3) {
      toast.error("Write down why, for the record.");
      return;
    }
    setBusy(true);
    try {
      await suspendAccount(token, customer.userId, reason.trim());
      onChanged({ ...customer, status: "SUSPENDED" });
      toast.success(`${customer.name} is suspended and signed out everywhere.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function reactivate(): Promise<void> {
    setBusy(true);
    try {
      await reactivateAccount(token, customer.userId);
      onChanged({ ...customer, status: "ACTIVE" });
      toast.success(`${customer.name} can sign in and order again.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-card border border-leaf-50/12 bg-forest-900/70 p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[1.9rem] font-extrabold leading-none tracking-[-0.02em] [font-stretch:80%]">{customer.name}</h2>
          <p className="mt-2 break-all text-leaf-50/70">{customer.email}</p>
          <p className="text-leaf-50/70">{customer.phone}</p>
        </div>
        <button type="button" onClick={onClose} className="text-sm text-leaf-50/50 hover:text-leaf-50">
          Close
        </button>
      </div>

      <dl className="tnum mt-6 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-sm text-leaf-50/55">Orders</dt>
          <dd className="font-display text-2xl font-bold">{customer.orders}</dd>
        </div>
        <div>
          <dt className="text-sm text-leaf-50/55">Spent</dt>
          <dd className="font-display text-2xl font-bold">{formatXaf(customer.spentXaf)}</dd>
        </div>
        <div>
          <dt className="text-sm text-leaf-50/55">Joined</dt>
          <dd>{doualaDate(customer.joinedAt, "long")}</dd>
        </div>
        <div>
          <dt className="text-sm text-leaf-50/55">Last order</dt>
          <dd>{customer.lastOrderAt ? doualaDate(customer.lastOrderAt, "long") : "None yet"}</dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
        <Link className="text-pepper-400 hover:underline" to={`${adminRoutes.orders}?q=${encodeURIComponent(customer.email)}`}>
          See their orders
        </Link>
        <Link className="text-pepper-400 hover:underline" to={`${adminRoutes.audit}?entityId=${customer.userId}`}>
          See their record
        </Link>
      </div>

      <div className="mt-6 border-t border-leaf-50/10 pt-5">
        {customer.status === "SUSPENDED" ? (
          <>
            <p className="text-[#f58a7b]">This account is suspended. They cannot sign in or order.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void reactivate()}
              className="mt-4 flex items-center gap-2 rounded-full bg-leaf-50 px-5 py-2.5 font-semibold text-forest-950 transition hover:bg-white disabled:opacity-60"
            >
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
              Reactivate account
            </button>
          </>
        ) : suspending ? (
          <form onSubmit={(event) => void suspend(event)} className="grid gap-3">
            <label htmlFor="suspend-reason" className="text-sm font-semibold">
              Why are you suspending {customer.name.split(" ")[0]}? This is saved in the record.
            </label>
            <textarea
              id="suspend-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              autoFocus
              rows={3}
              className="resize-none rounded-control border border-leaf-50/15 bg-leaf-50/[0.06] p-3 text-leaf-50 outline-none focus:border-pepper-400/70"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-2 rounded-full bg-[#f0705f] px-5 py-2.5 font-semibold text-forest-950 transition hover:bg-[#f58a7b] disabled:opacity-60"
              >
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
                Suspend and sign out
              </button>
              <button type="button" onClick={() => setSuspending(false)} className="px-4 text-sm font-semibold text-leaf-50/70 hover:text-leaf-50">
                Keep active
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setSuspending(true)}
            className="rounded-full border border-[#f0705f]/60 px-5 py-2.5 font-semibold text-[#f58a7b] transition hover:bg-[#f0705f]/10"
          >
            Suspend account
          </button>
        )}
      </div>
    </article>
  );
}
