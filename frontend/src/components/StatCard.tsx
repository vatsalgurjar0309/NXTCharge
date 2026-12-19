export default function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="stat-card">
      <div className="micro-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div style={{ fontSize: 12, color: "var(--muted)" }}>{hint}</div>}
    </div>
  );
}
