import { useEffect, useState } from "react";
import { listAdminUsers, setUserSuspension } from "../../api/adminExtras";
import { useAuth } from "../../auth/AuthContext";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { Role, User } from "../../types";

export default function AdminUsers() {
  const { user: self } = useAuth();
  const { push } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState<Role | "">("");

  useEffect(() => {
    listAdminUsers(role || undefined).then(setUsers).catch(() => undefined);
  }, [role]);

  const toggleSuspend = async (u: User) => {
    try {
      const updated = await setUserSuspension(u.id, !u.suspended);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      push(updated.suspended ? "Account suspended." : "Account restored.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Directory"
        title="Users & hosts"
        subtitle="Filter by role and manage account status."
        actions={
          <select
            aria-label="Filter by role"
            className="select"
            style={{ width: 160 }}
            value={role}
            onChange={(e) => setRole(e.target.value as Role | "")}
          >
            <option value="">All roles</option>
            <option value="driver">Driver</option>
            <option value="host">Host</option>
            <option value="admin">Admin</option>
          </select>
        }
      />

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Contact</th>
              <th>Verification</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td><span className="pill">{u.role}</span></td>
                <td style={{ fontSize: 12 }}>{u.email || u.phone || u.username}</td>
                <td><span className={`status ${u.verification_status}`}>{u.verification_status}</span></td>
                <td>{u.suspended ? <span className="status suspended">Suspended</span> : <span className="status approved">Active</span>}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={u.id === self?.id}
                    onClick={() => toggleSuspend(u)}
                  >
                    {u.suspended ? "Restore" : "Suspend"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
