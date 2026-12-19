import { useCallback, useEffect, useState } from "react";
import { listAdminSpaces } from "../../api/adminExtras";
import { listAdminDisputes, resolveDispute } from "../../api/disputes";
import { listInspections } from "../../api/inspections";
import AdminCaseModal from "../../components/AdminCaseModal";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { Dispute, Inspection, SpaceDetail } from "../../types";

export default function AdminDisputes() {
  const { push } = useToast();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [spaces, setSpaces] = useState<SpaceDetail[]>([]);
  const [activeCase, setActiveCase] = useState<Inspection | null>(null);

  const load = useCallback(async () => {
    const [ins, dsp, sp] = await Promise.all([
      listInspections(),
      listAdminDisputes(),
      listAdminSpaces(),
    ]);
    setInspections(ins);
    setDisputes(dsp);
    setSpaces(sp);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const chargerLabel = (chargerId: string) => {
    for (const s of spaces) {
      const c = s.chargers.find((ch) => ch.id === chargerId);
      if (c) return `${s.name} (${c.name})`;
    }
    return chargerId;
  };

  const handleResolve = async (id: string, status: "resolved" | "dismissed") => {
    const updated = await resolveDispute(id, status, `Closed as ${status} by administrator.`);
    setDisputes((prev) => prev.map((d) => (d.id === id ? updated : d)));
    push(`Dispute ${status}.`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <PageHeading
        eyebrow="Final Arbitration"
        title="Shield AI cases & disputes"
        subtitle="AI flags are decision-support evidence only. Administrators record the final decision."
      />

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="micro-label">Shield AI Inspections</div>
        {inspections.length === 0 ? (
          <EmptyState title="No Shield AI inspections yet" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Charger / Space</th>
                  <th>Booking</th>
                  <th>AI Status</th>
                  <th>Admin Decision</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((ins) => (
                  <tr key={ins.id}>
                    <td>{chargerLabel(ins.charger_id)}</td>
                    <td>{ins.booking_id}</td>
                    <td><span className={`status ${ins.ai_status}`}>{ins.ai_status}</span></td>
                    <td><span className={`status ${ins.admin_decision}`}>{ins.admin_decision}</span></td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-dark btn-sm"
                        onClick={() => setActiveCase(ins)}
                      >
                        Open case
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="micro-label">Booking Disputes</div>
        {disputes.length === 0 ? (
          <EmptyState title="No disputes filed" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reason</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {disputes.map((d) => (
                  <tr key={d.id}>
                    <td>{d.reason}</td>
                    <td>{d.description}</td>
                    <td><span className={`status ${d.status}`}>{d.status}</span></td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleResolve(d.id, "resolved")}>
                          Resolve
                        </button>
                        <button type="button" className="btn btn-sm" onClick={() => handleResolve(d.id, "dismissed")}>
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminCaseModal
        inspection={activeCase}
        onClose={() => setActiveCase(null)}
        onSaved={(updated) =>
          setInspections((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
        }
      />
    </div>
  );
}
