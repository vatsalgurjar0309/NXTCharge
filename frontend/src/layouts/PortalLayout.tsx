import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  Car,
  Compass,
  FileText,
  Home,
  Leaf,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import type { NavItem } from "./driverNav";

function NavIcon({ icon }: { icon: string }) {
  const props = { size: 16, strokeWidth: 2 };
  switch (icon) {
    case "compass": return <Compass {...props} />;
    case "calendar": return <Calendar {...props} />;
    case "car": return <Car {...props} />;
    case "shield": return <Shield {...props} />;
    case "alert": return <AlertTriangle {...props} />;
    case "leaf": return <Leaf {...props} />;
    case "bell": return <Bell {...props} />;
    case "home": return <Home {...props} />;
    case "zap": return <Zap {...props} />;
    case "wallet": return <Wallet {...props} />;
    case "users": return <Users {...props} />;
    case "file": return <FileText {...props} />;
    default: return <User {...props} />;
  }
}

export default function PortalLayout({ nav }: { nav: NavItem[] }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="portal-shell">
      <div
        className={`sidebar-backdrop ${open ? "open" : ""}`}
        onClick={() => setOpen(false)}
      />

      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand">
          <Link to="/" className="brand-mark" onClick={() => setOpen(false)}>
            <span className="brand-dot" />
            <span>NXTCharge</span>
          </Link>
          <span className="sidebar-role">{user?.role}</span>
        </div>

        <nav className="sidebar-nav" aria-label="Portal navigation">
          {nav.map((item) => {
            const active =
              item.to === "/host" || item.to === "/admin"
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
            return (
              <button
                key={item.to}
                type="button"
                className={`nav-item ${active ? "active" : ""}`}
                onClick={() => {
                  setOpen(false);
                  navigate(item.to);
                }}
              >
                <NavIcon icon={item.icon} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="row-actions" style={{ minWidth: 0, flex: 1 }}>
            {user?.avatar_url && (
              <img
                src={user.avatar_url}
                alt={user.name}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  objectFit: "cover",
                  flexShrink: 0,
                }}
              />
            )}
            <div className="sidebar-user">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-sub">{user?.verification_status}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon"
            title="Sign out"
            aria-label="Sign out"
            onClick={handleSignOut}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Toggle navigation menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={16} /> : <Menu size={16} />}
            <span>Menu</span>
          </button>
          <span className="micro-label">NXTCharge · {user?.role}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </header>

        <main className="portal-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
