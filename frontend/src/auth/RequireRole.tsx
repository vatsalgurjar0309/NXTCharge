import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { Role } from "../types";
import { useAuth } from "./AuthContext";

export function homeForRole(role: Role): string {
  if (role === "host") return "/host";
  if (role === "admin") return "/admin";
  return "/driver/discover";
}

export default function RequireRole({ allowed }: { allowed: Role[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="portal-content">
        <div className="empty">Checking session…</div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!allowed.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  return <Outlet />;
}
