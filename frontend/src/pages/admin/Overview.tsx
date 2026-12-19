import { useEffect, useState } from "react";
import { getAdminMetrics } from "../../api/adminExtras";
import PageHeading from "../../components/PageHeading";
import StatCard from "../../components/StatCard";
import type { AdminPlatformMetrics } from "../../types";
import { formatInrFromPaise } from "../../utils/format";

export default function AdminOverview() {
  const [metrics, setMetrics] = useState<AdminPlatformMetrics | null>(null);

  useEffect(() => {
    getAdminMetrics().then(setMetrics).catch(() => undefined);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Administrator Portal"
        title="Platform operations overview"
        subtitle="Monitor host onboarding, setup enquiries, Shield AI cases, and Demo settlement volume."
      />

      {!metrics ? (
        <div className="empty">Loading platform metrics…</div>
      ) : (
        <>
          <div className="grid-4">
            <StatCard label="Registered users" value={metrics.totalUsers} hint={`${metrics.totalHosts} hosts · ${metrics.totalDrivers} drivers`} />
            <StatCard label="Charging spaces" value={metrics.approvedSpaces} hint={`${metrics.pendingSpaces} pending review`} />
            <StatCard label="Setup enquiries" value={metrics.totalEnquiries} hint={`${metrics.pendingEnquiries} needing assessment`} />
            <StatCard label="Completed sessions" value={metrics.completedBookings} hint={`${metrics.meteredKwh} metered kWh`} />
          </div>

          <div className="grid-3">
            <StatCard label="Pending Shield AI reviews" value={metrics.pendingInspections} />
            <StatCard label="Open disputes" value={metrics.openDisputes} />
            <StatCard
              label="Demo GMV / Platform Fee"
              value={`${formatInrFromPaise(metrics.demoGmvPaise)} / ${formatInrFromPaise(metrics.demoPlatformFeePaise)}`}
              hint="Demo ledger only"
            />
          </div>
        </>
      )}
    </div>
  );
}
