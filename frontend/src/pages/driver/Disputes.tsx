import { useEffect, useState, type FormEvent } from "react";
import { listDriverBookings } from "../../api/bookings";
import { createDispute, listDisputes } from "../../api/disputes";
import { uploadImage } from "../../api/uploads";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import { disputeFormSchema } from "../../schemas/inspection";
import type { Booking, Dispute } from "../../types";
import { formatIstDateTime } from "../../utils/format";

export default function DriverDisputes() {
  const { push } = useToast();
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingId, setBookingId] = useState("");
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listDisputes().then(setDisputes).catch(() => undefined);
    listDriverBookings()
      .then((list) => {
        setBookings(list);
        if (list[0]) setBookingId(list[0].id);
      })
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = disputeFormSchema.safeParse({ booking_id: bookingId, reason, description });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check dispute fields.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let evidenceUrl: string | undefined;
      if (evidenceFile) {
        const up = await uploadImage(evidenceFile, "dispute_evidence");
        evidenceUrl = up.url;
      }
      const created = await createDispute({ ...parsed.data, evidence_url: evidenceUrl });
      setDisputes((prev) => [created, ...prev]);
      setReason("");
      setDescription("");
      setEvidenceFile(null);
      push("Dispute logged for administrator review.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open dispute.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Driver Support"
        title="Disputes & issue reports"
        subtitle="Report billing, access, or charger condition issues. Administrators review Shield AI evidence and make the final decision."
      />

      <div className="grid-2">
        <form onSubmit={handleSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="micro-label">Open a dispute</div>
          <div className="field">
            <label htmlFor="dsp-bkg">Booking</label>
            <select id="dsp-bkg" className="select" value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.space_name} ({b.status})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="dsp-reason">Reason</label>
            <input id="dsp-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Charger unavailable on arrival" />
          </div>
          <div className="field">
            <label htmlFor="dsp-desc">Description</label>
            <textarea id="dsp-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="dsp-ev">Evidence photo (optional)</label>
            <input id="dsp-ev" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)} />
          </div>
          {error && <div className="banner-err">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={busy || !bookingId}>Submit dispute</button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {disputes.length === 0 ? (
            <EmptyState title="No disputes filed" detail="Any booking disputes you submit appear here." />
          ) : (
            disputes.map((d) => (
              <div key={d.id} className="card">
                <div className="row-actions" style={{ justifyContent: "space-between" }}>
                  <strong>{d.reason}</strong>
                  <span className={`status ${d.status}`}>{d.status}</span>
                </div>
                <p style={{ margin: "6px 0", fontSize: 13 }}>{d.description}</p>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Filed {formatIstDateTime(d.created_at)}
                  {d.resolution_note ? ` · Resolution: ${d.resolution_note}` : ""}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
