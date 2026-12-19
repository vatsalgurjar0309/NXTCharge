import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { homeForRole } from "../auth/RequireRole";

export default function PublicLayout() {
  const { user } = useAuth();

  return (
    <div className="pub-shell">
      <header className="pub-header">
        <div className="pub-header-inner">
          <Link to="/" className="brand-mark">
            <span className="brand-dot" />
            <span>NXTCharge</span>
          </Link>

          <nav className="pub-nav" aria-label="Public navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/explore">Explore</NavLink>
            <NavLink to="/safety">Safety</NavLink>
            <NavLink to="/support">Support</NavLink>
            <NavLink to="/privacy">Privacy</NavLink>
            {user && (
              <Link to={homeForRole(user.role)} className="btn btn-dark btn-sm">
                Open {user.role} portal
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="pub-main">
        <Outlet />
      </main>

      <footer className="pub-footer">
        <div className="pub-footer-inner">
          <div>
            <strong>NXTCharge</strong> — Turn Homes into Charging Hubs (Team EvolveX).
          </div>
          <div>
            Software coordination platform only · Demo payments &amp; KYC ·{" "}
            <Link to="/privacy">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
