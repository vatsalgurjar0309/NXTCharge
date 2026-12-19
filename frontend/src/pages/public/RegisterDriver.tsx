import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as authApi from "../../api/auth";
import { useAuth } from "../../auth/AuthContext";
import GoogleIcon from "../../components/GoogleIcon";
import { registerFormSchema } from "../../schemas/auth";

export default function RegisterDriver() {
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
        role: "driver",
        email: parsed.data.email,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        password: parsed.data.password,
      });
      setUser(user);
      navigate("/driver/discover");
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
          <div className="micro-label">EV Owner Onboarding</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 24 }}>Create a Driver account</h1>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="rd-name">Full name</label>
            <input id="rd-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rd-email">Email address</label>
            <input id="rd-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="rd-phone">Mobile number (optional)</label>
            <input id="rd-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+9198XXXXXXXX" />
          </div>
          <div className="field">
            <label htmlFor="rd-pw">Password</label>
            <input id="rd-pw" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          {error && <div className="banner-err">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            Create driver account
          </button>
        </form>

        <button
          type="button"
          className="btn"
          onClick={() => {
            window.location.href = authApi.getGoogleAuthUrl("driver");
          }}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        <div style={{ fontSize: 13 }}>
          Want to host a charger instead? <Link to="/register/host">Register as Host</Link>
        </div>
      </div>
    </div>
  );
}
