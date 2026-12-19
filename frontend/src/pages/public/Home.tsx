import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="home-minimal">
      <section className="home-intro">
        <span className="pill" style={{ background: "var(--lime)" }}>
          NXTCharge
        </span>
        <h1>Turn Homes into Charging Hubs.</h1>
        <p>
          Choose your workspace to discover neighborhood EV chargers or list your residential charger.
        </p>
      </section>

      <section className="home-entry-grid">
        <div className="card home-entry-card">
          <div>
            <div className="micro-label">EV Driver</div>
            <h2>Charge your EV</h2>
            <p>Find nearby chargers in 3D, check distance, and book a slot.</p>
          </div>
          <div className="home-entry-actions">
            <Link to="/login?role=driver" className="btn btn-dark">
              Sign in as Driver
            </Link>
            <Link to="/register/driver" className="btn">
              Sign up as Driver
            </Link>
          </div>
        </div>

        <div className="card home-entry-card">
          <div>
            <div className="micro-label">Charger Owner</div>
            <h2>Host a charger</h2>
            <p>List an existing charger or request a new home setup enquiry.</p>
          </div>
          <div className="home-entry-actions">
            <Link to="/login?role=host" className="btn btn-primary">
              Sign in as Host
            </Link>
            <Link to="/register/host" className="btn">
              Sign up as Host
            </Link>
          </div>
        </div>
      </section>

      <section className="home-trust-strip">
        <span>Seven types of charging spaces.</span>
        <span>·</span>
        <span>Before and after photos protect your charger; AI flags, a human decides.</span>
      </section>
    </div>
  );
}
