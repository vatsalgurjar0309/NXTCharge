import { useEffect, useState } from "react";
import { listAdminVerifications, reviewVerification } from "../../api/verification";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { VerificationRequest } from "../../types";
import { formatIstDateTime } from "../../utils/format";

export default function Verifications() {
  const { push } = useToast();
  const [items, setItems] = useState<VerificationRequest[]>([]);

  useEffect(() => {
    listAdminVerifications().then(setItems).catch(() => undefined);
  }, []);

  const handleDecision = async (id: string, status: "verified" | "rejected") => {
    const updated = await reviewVerification(id, status, `Marked ${status} by admin`);
    setItems((prev) => prev.map((v) => (v.id === id ? updated : v)));
    push(`Verification ${status}.`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Demo KYC Moderation"
        title="Identity & property verifications"
        subtitle="Review Demo KYC, electricity bill, and housing-society NOC submissions."
      />

      {items.length === 0 ? (
        <EmptyState title="No verification requests" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User ID</th>
                <th>Document (Demo)</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((v) => (
                <tr key={v.id}>
                  <td>{v.user_id}</td>
                  <td>{v.document_type} (•••• {v.last4})</td>
                  <td>{formatIstDateTime(v.submitted_at)}</td>
                  <td><span className={`status ${v.status}`}>{v.status}</span></td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleDecision(v.id, "verified")}>
                        Verify
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => handleDecision(v.id, "rejected")}>
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
