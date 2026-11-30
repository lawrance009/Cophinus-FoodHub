import type { ReactElement } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { LoadingPanel } from "../components/common/LoadingPanel";
import { useAuth } from "../lib/auth/AuthContext";
import type { UserRole } from "../types/auth";
import { publicRoutes } from "./routes";

type ProtectedRouteProps = {
  children: ReactElement;
  allowedRoles?: UserRole[];
};

export function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps): ReactElement {
  const { isAuthenticated, status, user } = useAuth();
  const location = useLocation();

  if (status === "checking") {
    return (
      <div className="min-h-[50vh] px-4 py-10">
        <LoadingPanel label="Checking access" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirectTarget = `${publicRoutes.auth}?redirectTo=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

    return <Navigate to={redirectTarget} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to={publicRoutes.home} replace />;
  }

  return children;
}
