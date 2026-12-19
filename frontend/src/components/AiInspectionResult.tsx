import type { Inspection } from "../types";

export default function AiInspectionResult({ inspection }: { inspection: Inspection }) {
  return (
    <div className="shield-box" data-testid="ai-inspection-result">
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <span className="micro-label">Shield AI Evidence Summary</span>
        <div className="row-actions">
          <span className={`status ${inspection.ai_status}`}>{inspection.ai_status}</span>
          <span className="pill">
            {Math.round(inspection.confidence * 100)}% confidence
          </span>
        </div>
      </div>

      <p style={{ margin: 0, fontSize: 13 }}>{inspection.summary}</p>

      {inspection.issues.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "var(--muted)" }}>
          {inspection.issues.map((issue, idx) => (
            <li key={idx}>{issue}</li>
          ))}
        </ul>
      )}

      <div style={{ fontSize: 12, color: "var(--muted)" }}>
        Admin decision: <strong style={{ color: "var(--ink)" }}>{inspection.admin_decision}</strong>
        {inspection.admin_note ? ` — ${inspection.admin_note}` : ""}
      </div>

      <div className="banner-warn" style={{ padding: "8px 10px", fontSize: 12 }}>
        AI flags are decision-support evidence, not proof of damage or fault. An administrator makes the final decision.
      </div>
    </div>
  );
}
