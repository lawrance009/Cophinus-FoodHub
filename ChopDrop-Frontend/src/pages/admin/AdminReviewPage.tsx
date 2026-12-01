import type { ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";

import { StaffLayout } from "../../components/layout/StaffLayout";
import { easeOutExpo, springPop } from "../../components/motion/primitives";
import { Button } from "../../components/ui/Button";
import { getApiErrorMessage } from "../../lib/api/errors";
import {
  approveApplication,
  approveRestaurant,
  listApplications,
  listPendingRestaurants,
  rejectApplication,
  type ApplicationStatus,
  type EmailStatus,
  type PendingRestaurant,
  type VendorApplication,
} from "../../lib/api/staff";
import { useAuth } from "../../lib/auth/AuthContext";
import { adminRoutes } from "../../routes/routes";

const tabs: { status: ApplicationStatus; label: string }[] = [
  { status: "PENDING", label: "Waiting" },
  { status: "APPROVED", label: "Approved" },
  { status: "REJECTED", label: "Rejected" },
];

export function AdminReviewPage(): ReactElement {
  const { accessToken } = useAuth();
  const token = accessToken ?? "";
  const [status, setStatus] = useState<ApplicationStatus>("PENDING");
  const [applications, setApplications] = useState<VendorApplication[] | null>(null);
  const [restaurants, setRestaurants] = useState<PendingRestaurant[]>([]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [apps, pending] = await Promise.all([listApplications(token, status), listPendingRestaurants(token)]);
      setApplications(apps);
      setRestaurants(pending);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }, [token, status]);

  useEffect(() => {
    setApplications(null);
    void load();
  }, [load]);

  return (
    <StaffLayout nav={[{ label: "Partners", to: adminRoutes.vendors }]}>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-display-md font-extrabold text-ink-900">New partners</h1>
        <p className="mt-2 max-w-2xl text-ink-600">
          Approving an application creates the vendor's account and a closed restaurant. The restaurant goes public once you approve it
          below and the vendor opens it.
        </p>

        {restaurants.length > 0 ? (
          <section className="mt-8" aria-labelledby="restaurants-heading">
            <h2 id="restaurants-heading" className="text-xl font-bold text-ink-900">
              Restaurants waiting to go live
            </h2>
            <ul className="mt-3 grid gap-3">
              <AnimatePresence initial={false}>
                {restaurants.map((restaurant) => (
                  <motion.li
                    key={restaurant.id}
                    layout
                    exit={{ opacity: 0, x: 60 }}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-white p-4 shadow-lift"
                  >
                    <div>
                      <p className="font-bold text-ink-900">{restaurant.name}</p>
                      <p className="text-sm text-ink-600">
                        {restaurant.area}, {restaurant.city}. {restaurant.menuItemCount} {restaurant.menuItemCount === 1 ? "dish" : "dishes"} on the menu.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        approveRestaurant(token, restaurant.id)
                          .then((emailStatus) => {
                            reportEmail(emailStatus, `${restaurant.name} can now open for orders.`, restaurant.vendorEmail);
                            setRestaurants((current) => current.filter((item) => item.id !== restaurant.id));
                          })
                          .catch((error: unknown) => toast.error(getApiErrorMessage(error)));
                      }}
                    >
                      Approve restaurant
                    </Button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        ) : null}

        <div className="mt-10 flex gap-1 rounded-full bg-white p-1 shadow-lift sm:w-fit" role="tablist" aria-label="Applications">
          {tabs.map((tab) => (
            <button
              key={tab.status}
              type="button"
              role="tab"
              aria-selected={status === tab.status}
              onClick={() => setStatus(tab.status)}
              className={`relative flex-1 rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                status === tab.status ? "text-leaf-50" : "text-ink-600 hover:text-ink-900"
              }`}
            >
              {status === tab.status ? <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-full bg-forest-800" transition={springPop} /> : null}
              <span className="relative">{tab.label}</span>
            </button>
          ))}
        </div>

        {applications === null ? (
          <div className="mt-10 flex justify-center text-ink-400">
            <Loader2 className="animate-spin" aria-label="Loading applications" />
          </div>
        ) : applications.length === 0 ? (
          <p className="mt-8 text-ink-600">
            {status === "PENDING" ? "No applications are waiting. New ones from the Sell on Cophinus page appear here." : "Nothing here yet."}
          </p>
        ) : (
          <ul className="mt-6 grid gap-4">
            <AnimatePresence initial={false}>
              {applications.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  token={token}
                  onReviewed={() => {
                    setApplications((current) => current?.filter((item) => item.id !== application.id) ?? null);
                    void load();
                  }}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </StaffLayout>
  );
}

function ApplicationCard({
  application,
  token,
  onReviewed,
}: {
  application: VendorApplication;
  token: string;
  onReviewed: () => void;
}): ReactElement {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const isPending = application.status === "PENDING";

  async function run(action: () => Promise<EmailStatus>, message: string): Promise<void> {
    setBusy(true);
    try {
      reportEmail(await action(), message, application.email);
      onReviewed();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 80, transition: { duration: 0.3 } }}
      transition={{ duration: 0.45, ease: easeOutExpo }}
      className="rounded-card bg-white p-5 shadow-lift sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold text-ink-900">{application.businessName}</h3>
          <p className="text-ink-600">
            {application.contactName}, applied {new Date(application.submittedAt).toLocaleDateString([], { dateStyle: "medium" })}
          </p>
        </div>
        {isPending && !application.emailVerified ? (
          <p className="max-w-xs text-sm text-tomato-600">The applicant hasn't confirmed their email yet, so this can't be approved.</p>
        ) : null}
      </div>

      <div className="mt-4 grid gap-2 text-sm text-ink-600 sm:grid-cols-3">
        <span className="flex items-center gap-2">
          <Mail size={15} aria-hidden="true" />
          <span className="break-all">{application.email}</span>
        </span>
        <span className="flex items-center gap-2">
          <Phone size={15} aria-hidden="true" />
          {application.phone}
        </span>
        <span className="flex items-center gap-2">
          <MapPin size={15} aria-hidden="true" />
          {application.area}, {application.city}
        </span>
      </div>
      {application.note ? <p className="mt-4 rounded-control bg-leaf-50 px-4 py-3 text-ink-900">“{application.note}”</p> : null}
      {application.rejectionReason ? <p className="mt-4 text-sm text-ink-600">Rejected: {application.rejectionReason}</p> : null}

      {isPending ? (
        rejecting ? (
          <form
            className="mt-5 grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void run(() => rejectApplication(token, application.id, reason), "Application rejected.");
            }}
          >
            <label htmlFor={`reject-${application.id}`} className="text-sm font-semibold text-ink-900">
              Reason, saved with the application
            </label>
            <input
              id={`reject-${application.id}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              autoFocus
              maxLength={500}
              className="h-11 rounded-control border-2 border-line px-3 outline-none focus:border-forest-800"
            />
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="!bg-tomato-600" disabled={busy || reason.trim().length < 3}>
                Reject application
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              disabled={busy || !application.emailVerified}
              onClick={() => void run(() => approveApplication(token, application.id), `${application.businessName} approved. They can sign in now.`)}
            >
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
              Approve
            </Button>
            <Button variant="ghost" onClick={() => setRejecting(true)} disabled={busy}>
              Reject
            </Button>
          </div>
        )
      ) : null}
    </motion.li>
  );
}

/** The decision is always saved; only the email can fail, and then the admin must reach the person another way. */
function reportEmail(status: EmailStatus, message: string, email: string): void {
  if (status === "FAILED") {
    toast.warning(`${message} The email to ${email} could not be sent, so please contact them directly.`, { duration: 10000 });
    return;
  }
  toast.success(status === "SENT" ? `${message} We emailed ${email}.` : `${message} (Development: the email is in the backend log.)`);
}
