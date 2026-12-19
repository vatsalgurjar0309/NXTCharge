import { useEffect, useState } from "react";
import { getImpactStats } from "../../api/impact";
import PageHeading from "../../components/PageHeading";
import StatCard from "../../components/StatCard";
import type { ImpactStats } from "../../types";

export default function EnergyInsights() {
  const [stats, setStats] = useState<ImpactStats | null>(null);

  useEffect(() => {
    getImpactStats().then(setStats).catch(() => undefined);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Impact Measurement"
        title="Energy & SDG insights"
        subtitle="Track metered vs. simulated charging energy and UN Sustainable Development Goal alignment."
      />

      {!stats ? (
        <div className="empty">Loading energy metrics…</div>
      ) : (
        <>
          <div className="grid-4">
            <StatCard label="Completed sessions" value={stats.completedSessions} />
            <StatCard label="Total energy" value={`${stats.totalKwh} kWh`} />
            <StatCard label="Metered (host log)" value={`${stats.meteredKwh} kWh`} />
            <StatCard label="Simulated (demo)" value={`${stats.simulatedKwh} kWh`} />
          </div>

          <div className="banner-warn">{stats.solarShareNote}</div>

          <div className="grid-2">
            {stats.sdgAlignment.map((s) => (
              <div key={s.code} className="card">
                <div className="micro-label">{s.code}</div>
                <h3 style={{ margin: "6px 0" }}>{s.title}</h3>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>{s.status}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
