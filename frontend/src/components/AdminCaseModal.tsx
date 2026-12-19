import { useState, type FormEvent } from "react";
import { decideInspection } from "../api/inspections";
import { adminCaseDecisionSchema } from "../schemas/admin";
import type { Inspection } from "../types";
import Modal from "./Modal";
import { useToast } from "./Toast";

export default function AdminCaseModal({
  inspection,
  onClose,
  onSaved,
}: {
  inspection: Inspection | null;
  onClose: () => void;
  onSaved: (updated: Inspection) => void;
}) {
  const { push } = useToast();
  const [decision, setDecision] = useState<"approved" | "rejected" | "escalated">("approved");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!inspection) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = adminCaseDecisionSchema.safeParse({ decision, note });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Enter a decision note.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await decideInspection(inspection.id, decision, note);
      push("Administrator decision recorded.");
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save decision.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(inspection)} title="Shield AI case review" onClose={onClose}>
      <div className="banner-warn">
        AI flags are decision-support evidence, not proof of damage or fault. An administrator makes the final decision.
      </div>

      <div className="grid-2">
        <div className="card-soft">
          <div className="micro-label">Before photo</div>
          {inspection.before_image_url ? (
            <img
              src={inspection.before_image_url}
              alt="Before session"
              style={{ maxHeight: 160, objectFit: "cover", borderRadius: 8, marginTop: 6 }}
            />
          ) : (
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Not uploaded</div>
          )}
        </div>
        <div className="card-soft">
          <div className="micro-label">After photo</div>
          {inspection.after_image_url ? (
            <img
              src={inspection.after_image_url}
              alt="After session"
              style={{ maxHeight: 160, objectFit: "cover", borderRadius: 8, marginTop: 6 }}
            />
          ) : (
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Not uploaded</div>
          )}
        </div>
      </div>

      <div style={{ fontSize: 13 }}>
        <strong>AI summary ({inspection.ai_status}):</strong> {inspection.summary}
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="field">
          <label htmlFor="admin-case-decision">Admin decision</label>
          <select
            id="admin-case-decision"
            className="select"
            value={decision}
            onChange={(e) => setDecision(e.target.value as "approved" | "rejected" | "escalated")}
          >
            <option value="approved">approved</option>
            <option value="rejected">rejected</option>
            <option value="escalated">escalated</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="admin-case-note">Administrator decision note (required)</label>
          <textarea
            id="admin-case-note"
            className="textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Record evidence review reasoning..."
          />
        </div>

        {error && <div className="banner-err">{error}</div>}

        <div className="row-actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Record admin decision
          </button>
        </div>
      </form>
    </Modal>
  );
}
