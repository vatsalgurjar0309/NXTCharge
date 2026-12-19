import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import * as authApi from "../../api/auth";
import { useAuth } from "../../auth/AuthContext";
import { homeForRole } from "../../auth/RequireRole";
import { useToast } from "../../components/Toast";

export default function CompleteProfile() {
  const { user, loading, setUser } = useAuth();
  const navigate = useNavigate();
  const { push } = useToast();
  const [phone, setPhone] = useState(user?.phone || "");
  const [role, setRole] = useState<"driver" | "host">(
    user?.role === "host" ? "host" : "driver",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.phone) setPhone(user.phone);
    if (user.role === "host" || user.role === "driver") setRole(user.role);
  }, [user]);

  if (loading) {
    return (
      <div className="auth-wrap">
        <div className="card">
          <div className="empty">Loading your profile…</div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const updated = await authApi.updateMe({ phone, role });
      setUser(updated);
      push("Profile completed.");
      navigate(homeForRole(updated.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="micro-label">Finish Setup</div>
          <h1 style={{ margin: "4px 0 0", fontSize: 22 }}>Complete your profile</h1>
        </div>
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="cp-phone">Phone number (+91)</label>
            <input
              id="cp-phone"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919826012345"
            />
          </div>
          {user.role !== "admin" && (
            <div className="field">
              <label htmlFor="cp-role">I want to use NXTCharge as</label>
              <select
                id="cp-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as "driver" | "host")}
              >
                <option value="driver">EV Driver</option>
                <option value="host">Residential / Property Host</option>
              </select>
            </div>
          )}
          {error && <div className="banner-err">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Continue
          </button>
        </form>
      </div>
    </div>
  );
}
