import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as authApi from "../../api/auth";
import { useAuth } from "../../auth/AuthContext";
import GoogleIcon from "../../components/GoogleIcon";
import { registerFormSchema } from "../../schemas/auth";

export default function RegisterHost() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = registerFormSchema.safeParse({ name, email, phone, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check registration fields.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await authApi.register({
        name: parsed.data.name,
        role: "host",
        email: parsed.data.email,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        password: parsed.data.password,
      });
      setUser(user);
      navigate("/host");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="micro-label">Homeowner &amp; Property Onboarding</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 24 }}>Create a Host account</h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted)" }}>
            List an existing EV charger or submit a new residential setup enquiry inside your Host portal.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="rh-name">Full name</label>
            <input id="rh-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rh-email">Email address</label>
            <input id="rh-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rh-phone">Mobile number (optional)</label>
            <input id="rh-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+9198XXXXXXXX" />
          </div>
          <div className="field">
            <label htmlFor="rh-pw">Password</label>
            <input id="rh-pw" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          {error && <div className="banner-err">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            Create host account
          </button>
        </form>

        <button
          type="button"
          className="btn"
          onClick={() => {
            window.location.href = authApi.getGoogleAuthUrl("host");
          }}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        <div style={{ fontSize: 13 }}>
          Looking to charge your EV? <Link to="/register/driver">Register as Driver</Link>
        </div>
      </div>
    </div>
  );
}
