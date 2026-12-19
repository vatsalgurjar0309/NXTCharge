import { useCallback, useEffect, useState } from "react";
import { listNotifications, markNotificationRead } from "../../api/notifications";
import { useVisibilityPolling } from "../../api/updates";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import type { Notification } from "../../types";
import { formatIstDateTime } from "../../utils/format";

export default function Notifications() {
  const [items, setItems] = useState<Notification[]>([]);

  const load = useCallback(() => {
    listNotifications().then(setItems).catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useVisibilityPolling(load, 20_000);

  const handleRead = async (id: string) => {
    await markNotificationRead(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: 1 } : n)));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Live Updates"
        title="Notifications"
        subtitle="Booking approvals, Shield AI reminders, and account updates."
      />

      {items.length === 0 ? (
        <EmptyState title="All caught up" detail="You have no notifications right now." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {items.map((n) => (
            <div key={n.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <div className="row-actions">
                  <span className="pill">{n.type}</span>
                  {!n.read && <span className="status pending">Unread</span>}
                </div>
                <div style={{ fontWeight: 600, marginTop: 6 }}>{n.title || "Update"}</div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>{n.message}</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                  {formatIstDateTime(n.created_at)}
                </div>
              </div>
              {!n.read && (
                <button type="button" className="btn btn-sm" onClick={() => handleRead(n.id)}>
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
