import type { ReactNode } from "react";

export default function EmptyState({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div style={{ fontWeight: 700, color: "var(--ink)" }}>{title}</div>
      {detail && <p style={{ margin: "6px 0 12px", fontSize: 14 }}>{detail}</p>}
      {action}
    </div>
  );
}
