import { useEffect, useState, type FormEvent } from "react";
import { uploadImage } from "../../api/uploads";
import { getMyVerification, submitVerification } from "../../api/verification";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { VerificationRequest, VerificationStatus } from "../../types";

export default function HostSecureAccess() {
  const { push } = useToast();
  const [status, setStatus] = useState<VerificationStatus>("unverified");
  const [latest, setLatest] = useState<VerificationRequest | null>(null);
  const [docType, setDocType] = useState<VerificationRequest["document_type"]>("electricity_bill");
  const [last4, setLast4] = useState("8821");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMyVerification()
      .then((res) => {
        setStatus(res.status);
        setLatest(res.latestRequest);
      })
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      push("Select a property/identity document image.");
      return;
    }
    setBusy(true);
    try {
      const up = await uploadImage(file, "kyc_demo");
      const req = await submitVerification({
        document_type: docType,
        document_last4: last4,
        document_url: up.url,
      });
      setStatus("pending");
      setLatest(req);
      push("Demo host verification submitted.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Host Trust & Compliance"
        title="Property verification (Demo)"
        subtitle="Submit electricity bill, housing-society NOC, or ID proof for Demo host verification."
      />

      <div className="grid-2">
        <form onSubmit={handleSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row-actions" style={{ justifyContent: "space-between" }}>
            <span className="micro-label">Demo Host KYC &amp; Property Proof</span>
            <span className={`status ${status}`}>{status}</span>
          </div>
          {latest && (
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Latest: {latest.document_type} (•••• {latest.last4}) — {latest.status}
            </div>
          )}
          <div className="field">
            <label htmlFor="hst-doc">Document type (Demo)</label>
            <select id="hst-doc" className="select" value={docType} onChange={(e) => setDocType(e.target.value as VerificationRequest["document_type"])}>
              <option value="electricity_bill">Electricity Bill (Demo)</option>
              <option value="society_noc">Housing Society NOC (Demo)</option>
              <option value="aadhaar_masked">Masked Aadhaar (Demo)</option>
              <option value="pan">PAN Card (Demo)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="hst-last4">Last 4 digits</label>
            <input id="hst-last4" className="input" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="hst-file">Upload image</label>
            <input id="hst-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>Submit Demo Verification</button>
        </form>

        <div className="card">
          <div className="micro-label">Electrical &amp; Permission Reminders</div>
          <ul style={{ margin: "10px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 8 }}>
            <li>Ensure dedicated earthing, MCB, and RCCB protection inspected by a licensed electrician.</li>
            <li>Confirm property ownership or housing-society / landlord permission before listing.</li>
            <li>Private street addresses remain hidden until you approve a driver's booking.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
