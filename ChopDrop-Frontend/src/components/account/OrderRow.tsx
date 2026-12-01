import type { ReactElement } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { formatXaf } from "../../lib/format";
import { customerStatusText, isOrderActive } from "../../lib/orderStatus";
import { customerRoutes } from "../../routes/routes";
import type { CustomerOrderSummary } from "../../types/customer";

/** One order in a list. The whole row is the link. */
export function OrderRow({ order }: { order: CustomerOrderSummary }): ReactElement {
  const active = isOrderActive(order.status);
  const stopped = order.status === "CANCELLED" || order.status === "REJECTED";

  return (
    <li>
      <Link
        to={customerRoutes.orderDetail.replace(":id", order.id)}
        className="group -mx-3 flex items-center gap-4 rounded-control px-3 py-4 transition-colors hover:bg-leaf-50"
      >
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? "animate-pulse bg-basket-500" : stopped ? "bg-ink-400/50" : "bg-leaf-500"}`}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink-900">{order.restaurantName}</span>
          <span className={`block text-sm ${active ? "font-semibold text-basket-600" : "text-ink-600"}`}>
            {customerStatusText(order.status)}, {new Date(order.placedAt).toLocaleDateString([], { day: "numeric", month: "short" })}
          </span>
        </span>
        <span className={`font-display text-lg font-bold tabular-nums ${stopped ? "text-ink-400 line-through" : "text-ink-900"}`}>
          {formatXaf(order.totalXaf)}
        </span>
        <ChevronRight size={18} className="text-ink-400 transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </li>
  );
}
