import { useEffect, useState } from "react";
import { listPayments } from "../../api/payments";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import StatCard from "../../components/StatCard";
import type { Payment } from "../../types";
import { formatInrFromPaise, formatIstDateTime } from "../../utils/format";

export default function HostEarnings() {
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    listPayments().then(setPayments).catch(() => undefined);
  }, []);

  const captured = payments.filter((p) => p.status === "captured");
  const gross = captured.reduce((s, p) => s + p.amount_paise, 0);
  const fee = captured.reduce((s, p) => s + p.platform_fee_paise, 0);
  const payout = captured.reduce((s, p) => s + p.host_payout_paise, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Host Finance (Demo)"
        title="Earnings & demo payouts"
        subtitle="Transparent breakdown of session totals, 10% platform commission, and host payout. Demo mode only."
      />

      <div className="banner-warn">
        Demo financial ledger only — no guaranteed earnings or live bank transfers until payment gateway integration.
      </div>

      <div className="grid-3">
        <StatCard label="Demo gross billed" value={formatInrFromPaise(gross)} />
        <StatCard label="Platform fee (10%)" value={formatInrFromPaise(fee)} />
        <StatCard label="Net host payout (Demo)" value={formatInrFromPaise(payout)} />
      </div>

      {payments.length === 0 ? (
        <EmptyState title="No payment records yet" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Method</th>
                <th>Gross</th>
                <th>Platform fee</th>
                <th>Host payout</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.reference}</td>
                  <td>{p.method.toUpperCase()} (Demo)</td>
                  <td>{formatInrFromPaise(p.amount_paise)}</td>
                  <td>{formatInrFromPaise(p.platform_fee_paise)}</td>
                  <td>{formatInrFromPaise(p.host_payout_paise)}</td>
                  <td><span className={`status ${p.status}`}>{p.status}</span></td>
                  <td>{formatIstDateTime(p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
