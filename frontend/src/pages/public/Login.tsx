import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import * as authApi from "../../api/auth";
import { useAuth } from "../../auth/AuthContext";
import { homeForRole } from "../../auth/RequireRole";
import GoogleIcon from "../../components/GoogleIcon";
import { loginFormSchema } from "../../schemas/auth";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Google sign-in was cancelled.",
  oauth_failed: "Google sign-in could not be completed.",
  invalid_state: "Sign-in session expired. Please try again.",
  account_suspended: "This account has been suspended.",
  email_unverified: "Your Google account email must be verified.",
};

export default function Login() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const code = searchParams.get("auth_error");
    if (code) {
      setAuthError(AUTH_ERROR_MESSAGES[code] || "Sign-in failed.");
      searchParams.delete("auth_error");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const performLogin = async (idVal: string, pwVal: string) => {
    const parsed = loginFormSchema.safeParse({ identifier: idVal, password: pwVal });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Invalid credentials.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await authApi.login(idVal, pwVal);
      setUser(user);
      navigate(homeForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  const roleHint = searchParams.get("role");
  const portalTitle =
    roleHint === "host"
      ? "Host Sign In · NXTCharge"
      : roleHint === "driver"
        ? "Driver Sign In · NXTCharge"
        : "Sign in to NXTCharge";

  return (
    <div className="auth-wrap">
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="micro-label">Account Access</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 24 }}>{portalTitle}</h1>
        </div>

        {authError && (
          <div className="banner-err">
            <span>{authError}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setAuthError("")}
            >
              Dismiss error
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="login-id">Email address, username, or phone</label>
            <input
              id="login-id"
              className="input"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="driver@demo.nxtcharge.in"
            />
          </div>

          <div className="field">
            <label htmlFor="login-pw">Password</label>
            <input
              id="login-pw"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className="banner-err">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            Sign in
          </button>
        </form>

        <button
          type="button"
          className="btn"
          onClick={() => {
            window.location.href = authApi.getGoogleAuthUrl(
              roleHint === "host" ? "host" : "driver",
            );
          }}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        <div className="card-soft" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="micro-label">Quick Demo Sign-In</div>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => performLogin("driver@demo.nxtcharge.in", "demo-driver-123")}
            >
              Demo Driver
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => performLogin("host@demo.nxtcharge.in", "demo-host-123")}
            >
              Demo Host
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => performLogin("admin@demo.nxtcharge.in", "demo-admin-123")}
            >
              Demo Admin
            </button>
          </div>
        </div>

        <div className="row-actions" style={{ justifyContent: "space-between", fontSize: 13 }}>
          <Link to="/register/driver">Register as Driver</Link>
          <Link to="/register/host">Register as Host</Link>
        </div>
      </div>
    </div>
  );
}
