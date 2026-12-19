import { useEffect, useState } from "react";
import { listAuditLogs, listSupportTickets } from "../../api/adminExtras";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import type { AuditEntry, SupportTicket } from "../../types";
import { formatIstDateTime } from "../../utils/format";

export default function AuditLog() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    listAuditLogs().then(setLogs).catch(() => undefined);
    listSupportTickets().then(setTickets).catch(() => undefined);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <PageHeading
        eyebrow="Compliance & History"
        title="Audit log & support tickets"
        subtitle="Chronological moderation record and incoming support requests."
      />

      {logs.length === 0 ? (
        <EmptyState title="No audit events yet" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time (IST)</th>
                <th>Action</th>
                <th>Target</th>
                <th>Actor</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{formatIstDateTime(l.created_at)}</td>
                  <td><span className="pill">{l.action}</span></td>
                  <td>{l.target_id}</td>
                  <td>{l.actor_id || "system"}</td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>{l.details || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tickets.length > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="micro-label">Support Tickets ({tickets.length})</div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>From</th>
                  <th>Topic</th>
                  <th>Message</th>
                  <th>Received</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name} ({t.email})</td>
                    <td><span className="pill">{t.topic}</span></td>
                    <td style={{ fontSize: 12 }}>{t.message}</td>
                    <td>{formatIstDateTime(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
