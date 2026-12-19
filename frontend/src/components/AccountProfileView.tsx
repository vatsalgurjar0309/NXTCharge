import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import * as authApi from "../api/auth";
import { uploadImage } from "../api/uploads";
import { useAuth } from "../auth/AuthContext";
import PageHeading from "./PageHeading";
import { useToast } from "./Toast";

export default function AccountProfileView({ eyebrow }: { eyebrow: string }) {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const { push } = useToast();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [city, setCity] = useState(user?.city || "Indore");
  const [busy, setBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [error, setError] = useState("");

  if (!user) return null;

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const updated = await authApi.updateMe({
        name: name.trim(),
        phone: phone.trim() || undefined,
        city: city.trim(),
      });
      setUser(updated);
      setPhone(updated.phone || "");
      push("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  const handleAvatar = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const uploaded = await uploadImage(file, "avatar");
      const updated = await authApi.updateMe({ avatar_url: uploaded.url });
      setUser(updated);
      push("Avatar updated.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Avatar upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      push("Password changed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password change failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authApi.deleteMe(user.auth_provider === "local" ? deletePassword : undefined);
      await logout();
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account deletion failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow={eyebrow}
        title="Account & Profile"
        subtitle="Manage your contact number, credentials, and account settings."
      />

      {error && <div className="banner-err">{error}</div>}

      <div className="grid-2">
        <form onSubmit={handleProfileSave} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="micro-label">Personal details</div>
          <div className="field">
            <label htmlFor="prof-name">Full name</label>
            <input id="prof-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="prof-phone">Phone number (+91)</label>
            <input
              id="prof-phone"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919826012345"
            />
          </div>
          <div className="field">
            <label htmlFor="prof-city">City</label>
            <input id="prof-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="prof-avatar">Profile photo (optional)</label>
            {user.avatar_url && (
              <img
                src={user.avatar_url}
                alt={user.name}
                style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--line-strong)" }}
              />
            )}
            <input id="prof-avatar" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleAvatar(e.target.files?.[0])} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Save profile
          </button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {user.auth_provider === "local" && (
            <form onSubmit={handlePassword} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="micro-label">Change password</div>
              <div className="field">
                <label htmlFor="pw-curr">Current password</label>
                <input id="pw-curr" type="password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="pw-new">New password (10+ characters)</label>
                <input id="pw-new" type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-dark" disabled={busy}>
                Update password
              </button>
            </form>
          )}

          <form onSubmit={handleDelete} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="micro-label">Delete account</div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              Permanently remove your profile and session records. Active charging sessions block deletion.
            </p>
            {user.auth_provider === "local" && (
              <div className="field">
                <label htmlFor="del-pw">Confirm password</label>
                <input id="del-pw" type="password" className="input" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
              </div>
            )}
            <button type="submit" className="btn" disabled={busy}>
              Delete my account
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
