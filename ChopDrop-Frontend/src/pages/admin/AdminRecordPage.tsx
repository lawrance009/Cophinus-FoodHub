import type { FormEvent, ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { AdminShell, useAdmin } from "../../components/admin/AdminShell";
import { statusLabel } from "../../components/admin/status";
import { doualaDate, doualaTime, doualaToday, listAudit, listAuditActions, type AuditEntry, type OrderStatus } from "../../lib/api/admin";
import { getApiErrorMessage } from "../../lib/api/errors";
import { formatXaf } from "../../lib/format";
import { adminRoutes } from "../../routes/routes";
import { fieldClass } from "./AdminOrdersPage";

export function AdminRecordPage(): ReactElement {
  return (
    <AdminShell
      title="Record"
      intro="Everything that changed on Cophinus and who changed it, newest first. Entries are never edited or deleted."
    >
      <RecordRoom />
    </AdminShell>
  );
}

/* ------------------------------ plain language ------------------------------ */

const actionNames: Record<string, string> = {
  ACCOUNT_SUSPENDED: "Suspended an account",
  ACCOUNT_REACTIVATED: "Reactivated an account",
  VENDOR_APPLICATION_APPROVED: "Approved a kitchen application",
  VENDOR_APPLICATION_REJECTED: "Rejected a kitchen application",
  RESTAURANT_APPROVED: "Put a kitchen live",
  RESTAURANT_OPENED: "Opened a kitchen",
  RESTAURANT_CLOSED: "Closed a kitchen",
  MENU_SECTION_CREATED: "Added a menu section",
  MENU_SECTION_RENAMED: "Renamed a menu section",
  MENU_SECTIONS_REORDERED: "Reordered menu sections",
  MENU_SECTION_REMOVED: "Removed a menu section",
  MENU_ITEM_CREATED: "Added a dish",
  MENU_ITEM_UPDATED: "Edited a dish",
  MENU_ITEM_REMOVED: "Removed a dish",
  MENU_ITEM_AVAILABLE: "Switched a dish on",
  MENU_ITEM_UNAVAILABLE: "Switched a dish off",
  MENU_ITEM_PHOTO_SET: "Changed a dish photo",
  MENU_ITEM_PHOTO_REMOVED: "Removed a dish photo",
  CUSTOMER_REGISTERED: "Created a customer account",
  AUTH_LOGIN: "Signed in",
  AUTH_STAFF_LOGIN: "Signed in to the partner workspace",
  AUTH_REFRESH: "Renewed a session",
  AUTH_LOGOUT: "Signed out",
  SUPER_ADMIN_BOOTSTRAPPED: "Created the first super admin",
};

function actionName(action: string): string {
  if (actionNames[action]) return actionNames[action];
  if (action.startsWith("ORDER_")) {
    const status = action.slice("ORDER_".length) as OrderStatus;
    return statusLabel[status] ? `Moved an order to ${statusLabel[status].toLowerCase()}` : action;
  }
  const words = action.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** The sentence after the actor's name, using the details saved with the entry. */
function describe(entry: AuditEntry): string {
  const m = entry.metadata;
  switch (entry.action) {
    case "ACCOUNT_SUSPENDED":
      return `suspended a ${roleWord(text(m.targetRole))} account${text(m.reason) ? `: "${text(m.reason)}"` : ""}`;
    case "ACCOUNT_REACTIVATED":
      return `reactivated a ${roleWord(text(m.targetRole))} account`;
    case "VENDOR_APPLICATION_REJECTED":
      return `rejected a kitchen application${text(m.reason) ? `: "${text(m.reason)}"` : ""}`;
    case "MENU_ITEM_CREATED":
      return `added ${text(m.name) ?? "a dish"}${typeof m.priceXaf === "number" ? ` at ${formatXaf(m.priceXaf)}` : ""}`;
    case "MENU_ITEM_UPDATED": {
      const price = m.priceXaf as { from?: number; to?: number } | undefined;
      return price && typeof price.from === "number" && typeof price.to === "number"
        ? `changed a dish price from ${formatXaf(price.from)} to ${formatXaf(price.to)}`
        : "edited a dish";
    }
    case "MENU_ITEM_REMOVED":
    case "MENU_SECTION_REMOVED":
      return `removed ${text(m.name) ?? "an item"} from the menu`;
    case "MENU_SECTION_CREATED":
      return `added the section ${text(m.name) ?? ""}`.trim();
    case "MENU_SECTION_RENAMED":
      return `renamed a section to ${text(m.name) ?? ""}`.trim();
    default: {
      if (entry.action.startsWith("ORDER_") && text(m.orderNumber)) {
        const to = text(m.toStatus) as OrderStatus | null;
        return `moved order ${text(m.orderNumber)} to ${to && statusLabel[to] ? statusLabel[to].toLowerCase() : to ?? "a new stage"}`;
      }
      const name = actionName(entry.action);
      return name.charAt(0).toLowerCase() + name.slice(1);
    }
  }
}

function roleWord(role: string | null): string {
  if (role === "VENDOR") return "kitchen";
  if (role === "ADMIN" || role === "SUPER_ADMIN") return "admin";
  return "customer";
}

function actorName(entry: AuditEntry): string {
  if (!entry.actor.email) return entry.actor.role ? `A ${roleWord(entry.actor.role)}` : "The system";
  return entry.actor.email.split("@")[0];
}

/* ---------------------------------- room ---------------------------------- */

function RecordRoom(): ReactElement {
  const { accessToken } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [actions, setActions] = useState<string[]>([]);
  const [actorQuery, setActorQuery] = useState(params.get("actor") ?? "");

  const filters = {
    action: params.get("action") ?? undefined,
    actor: params.get("actor") ?? undefined,
    entityId: params.get("entityId") ?? undefined,
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
  };
  const key = JSON.stringify(filters);

  const setParam = (name: string, value: string | null): void => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  const load = useCallback(
    async (cursor?: string) => {
      if (!accessToken) return;
      try {
        const page = await listAudit(accessToken, { ...(JSON.parse(key) as typeof filters), cursor, limit: 50 });
        setEntries((current) => (cursor ? [...(current ?? []), ...page.items] : page.items));
        setNextCursor(page.nextCursor);
      } catch (error) {
        toast.error(getApiErrorMessage(error));
      }
    },
    [accessToken, key],
  );

  useEffect(() => {
    setEntries(null);
    void load();
  }, [load]);

  useEffect(() => {
    if (!accessToken) return;
    listAuditActions(accessToken)
      .then(setActions)
      .catch(() => setActions([]));
  }, [accessToken]);

  function searchActor(event: FormEvent): void {
    event.preventDefault();
    setParam("actor", actorQuery.trim() || null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside aria-label="Filter the record" className="grid content-start gap-4 lg:sticky lg:top-24">
        <label className="grid gap-1 text-sm text-leaf-50/60">
          What happened
          <select className={fieldClass} value={filters.action ?? ""} onChange={(event) => setParam("action", event.target.value || null)}>
            <option value="">Anything</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {actionName(action)}
              </option>
            ))}
          </select>
        </label>
        <form onSubmit={searchActor} className="grid gap-1 text-sm text-leaf-50/60">
          <label htmlFor="actor-filter">Who did it</label>
          <input
            id="actor-filter"
            className={fieldClass}
            value={actorQuery}
            onChange={(event) => setActorQuery(event.target.value)}
            onBlur={() => setParam("actor", actorQuery.trim() || null)}
            placeholder="Part of their email"
          />
        </form>
        <label className="grid gap-1 text-sm text-leaf-50/60">
          From
          <input type="date" className={fieldClass} value={filters.from ?? ""} max={doualaToday()} onChange={(event) => setParam("from", event.target.value || null)} />
        </label>
        <label className="grid gap-1 text-sm text-leaf-50/60">
          To
          <input type="date" className={fieldClass} value={filters.to ?? ""} max={doualaToday()} onChange={(event) => setParam("to", event.target.value || null)} />
        </label>
        {filters.entityId ? (
          <p className="rounded-control border border-pepper-400/40 bg-pepper-400/10 p-3 text-sm text-leaf-50/85">
            Showing the record of one account or item.{" "}
            <button type="button" className="font-semibold text-pepper-400 hover:underline" onClick={() => setParam("entityId", null)}>
              Show everything
            </button>
          </p>
        ) : null}
      </aside>

      <section aria-label="Record entries">
        {entries === null ? (
          <div className="mt-10 flex justify-center text-leaf-50/50">
            <Loader2 className="animate-spin" aria-label="Loading the record" />
          </div>
        ) : entries.length === 0 ? (
          <p className="max-w-md text-lg text-leaf-50/65">Nothing in the record matches. Clear a filter or pick other dates.</p>
        ) : (
          <>
            <ol className="relative">
              {/* The thread every entry hangs from. */}
              <span aria-hidden="true" className="absolute bottom-2 left-[4.6rem] top-2 w-[3px] rounded-full bg-[repeating-linear-gradient(180deg,rgb(243_248_238/30%)_0_8px,rgb(243_248_238/10%)_8px_12px)]" />
              {entries.map((entry, index) => {
                const newDay = index === 0 || doualaDate(entries[index - 1].at) !== doualaDate(entry.at);
                return (
                  <li key={entry.id} className="relative">
                    {newDay ? (
                      <p className="relative mb-3 ml-[6.25rem] mt-8 font-display text-xl font-bold [font-stretch:85%] first:mt-0">{doualaDate(entry.at, "long")}</p>
                    ) : null}
                    <div className="grid grid-cols-[4rem_1.25rem_minmax(0,1fr)] items-start gap-x-3 py-2.5">
                      <span className="tnum pt-0.5 text-right font-display text-base font-bold text-leaf-50/70 [font-stretch:80%]">{doualaTime(entry.at)}</span>
                      <span aria-hidden="true" className={`relative z-10 mt-1.5 h-3 w-3 justify-self-center rounded-full border-2 border-forest-950 ${dotColor(entry.action)}`} />
                      <div className="min-w-0">
                        <p className="text-[1.02rem] leading-snug">
                          <span className="font-semibold">{actorName(entry)}</span> {describe(entry)}
                        </p>
                        <p className="mt-0.5 text-sm text-leaf-50/45">
                          {entry.actor.role ? `${roleWord(entry.actor.role)} account` : "system"}
                          {entry.entityType === "users" && entry.entityId ? (
                            <>
                              {", "}
                              <Link className="hover:text-leaf-50 hover:underline" to={`${adminRoutes.audit}?entityId=${entry.entityId}`}>
                                this account's record
                              </Link>
                            </>
                          ) : null}
                          {entry.entityType === "orders" && entry.entityId ? (
                            <>
                              {", "}
                              <Link className="hover:text-leaf-50 hover:underline" to={`${adminRoutes.orders}?open=${entry.entityId}`}>
                                open the order
                              </Link>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {nextCursor ? (
              <button
                type="button"
                onClick={() => void load(nextCursor)}
                className="ml-[6.25rem] mt-6 rounded-full border border-leaf-50/20 px-5 py-2.5 text-sm font-semibold text-leaf-50/85 transition hover:bg-leaf-50/10"
              >
                Show earlier entries
              </button>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

/** Warnings stand out on the thread; routine sign-ins fade back. */
function dotColor(action: string): string {
  if (action === "ACCOUNT_SUSPENDED" || action.endsWith("REJECTED") || action === "ORDER_CANCELLED") return "bg-[#f0705f]";
  if (action.startsWith("AUTH_")) return "bg-leaf-50/30";
  if (action.startsWith("MENU_")) return "bg-pepper-400";
  return "bg-[#7cc449]";
}
