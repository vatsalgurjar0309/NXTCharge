import { useEffect, useState, type FormEvent } from "react";
import { listDriverBookings } from "../../api/bookings";
import { uploadImage } from "../../api/uploads";
import { getMyVerification, submitVerification } from "../../api/verification";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { Booking, VerificationRequest, VerificationStatus } from "../../types";

export default function DriverSecureAccess() {
  const { push } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [status, setStatus] = useState<VerificationStatus>("unverified");
  const [latest, setLatest] = useState<VerificationRequest | null>(null);
  const [docType, setDocType] = useState<VerificationRequest["document_type"]>("driving_license");
  const [last4, setLast4] = useState("1234");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listDriverBookings().then(setBookings).catch(() => undefined);
    getMyVerification()
      .then((res) => {
        setStatus(res.status);
        setLatest(res.latestRequest);
      })
      .catch(() => undefined);
  }, []);

  const activePasscodes = bookings.filter(
    (b) =>
      b.access_code &&
      (b.status === "approved" || b.status === "checked_in" || b.status === "charging"),
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      push("Please select a document image.");
      return;
    }
    setBusy(true);
    try {
      const uploaded = await uploadImage(file, "kyc_demo");
      const req = await submitVerification({
        document_type: docType,
        document_last4: last4,
        document_url: uploaded.url,
      });
      setStatus("pending");
      setLatest(req);
      push("Demo KYC verification submitted.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Driver Security"
        title="Secure access & Demo KYC"
        subtitle="Arrival passcodes for approved bookings and optional Demo identity verification."
      />

      <div className="grid-2">
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="micro-label">Active arrival passcodes</div>
          {activePasscodes.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--muted)" }}>
              No approved or active charging bookings right now.
            </div>
          ) : (
            activePasscodes.map((b) => (
              <div key={b.id} className="card-soft" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{b.space_name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{b.address}</div>
                </div>
                <div className="access-code">
                  <strong>{b.access_code}</strong>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row-actions" style={{ justifyContent: "space-between" }}>
            <span className="micro-label">Demo Identity Verification</span>
            <span className={`status ${status}`}>{status}</span>
          </div>
          <div className="banner-warn">
            Demo KYC check only — used for host trust badges during pilot testing.
          </div>
          {latest && (
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Latest: {latest.document_type} (•••• {latest.last4}) — {latest.status}
            </div>
          )}
          <div className="field">
            <label htmlFor="drv-kyc-type">Document type (Demo)</label>
            <select id="drv-kyc-type" className="select" value={docType} onChange={(e) => setDocType(e.target.value as VerificationRequest["document_type"])}>
              <option value="driving_license">Driving License (Demo)</option>
              <option value="aadhaar_masked">Masked Aadhaar (Demo)</option>
              <option value="pan">PAN Card (Demo)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="drv-kyc-last4">Last 4 digits</label>
            <input id="drv-kyc-last4" className="input" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="drv-kyc-file">Upload masked document image</label>
            <input id="drv-kyc-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>Submit Demo Verification</button>
        </form>
      </div>
    </div>
  );
}
