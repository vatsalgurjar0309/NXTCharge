import { useEffect, useState } from "react";
import { listDisputes } from "../../api/disputes";
import { listInspections } from "../../api/inspections";
import AiInspectionResult from "../../components/AiInspectionResult";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import type { Dispute, Inspection } from "../../types";
import { formatIstDateTime } from "../../utils/format";

export default function HostDisputes() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);

  useEffect(() => {
    listDisputes().then(setDisputes).catch(() => undefined);
    listInspections().then(setInspections).catch(() => undefined);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Host Protection"
        title="Shield AI inspections & disputes"
        subtitle="Review before/after photo evidence for your charging bays."
      />

      {inspections.length === 0 && disputes.length === 0 ? (
        <EmptyState title="No inspections or disputes yet" />
      ) : (
        <div className="grid-2">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="micro-label">Shield AI Inspections</div>
            {inspections.map((ins) => (
              <div key={ins.id} className="card">
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
                  Booking {ins.booking_id} · {formatIstDateTime(ins.updated_at)}
                </div>
                <AiInspectionResult inspection={ins} />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="micro-label">Disputes</div>
            {disputes.length === 0 ? (
              <EmptyState title="No disputes" />
            ) : (
              disputes.map((d) => (
                <div key={d.id} className="card">
                  <div className="row-actions" style={{ justifyContent: "space-between" }}>
                    <strong>{d.reason}</strong>
                    <span className={`status ${d.status}`}>{d.status}</span>
                  </div>
                  <p style={{ margin: "6px 0", fontSize: 13 }}>{d.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
