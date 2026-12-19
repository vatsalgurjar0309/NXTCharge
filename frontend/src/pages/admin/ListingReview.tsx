import { useCallback, useEffect, useState, type FormEvent } from "react";
import { listAdminSpaces, reviewAdminSpace } from "../../api/adminExtras";
import { listAdminEnquiries, reviewSetupEnquiry } from "../../api/enquiries";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import { rejectSpaceSchema } from "../../schemas/admin";
import type { EnquiryStatus, SetupEnquiry, SpaceDetail } from "../../types";
import { SPACE_TYPE_LABELS } from "../../utils/format";

export default function ListingReview() {
  const { push } = useToast();
  const [spaces, setSpaces] = useState<SpaceDetail[]>([]);
  const [enquiries, setEnquiries] = useState<SetupEnquiry[]>([]);
  const [rejectTarget, setRejectTarget] = useState<SpaceDetail | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectError, setRejectError] = useState("");

  const [enquiryTarget, setEnquiryTarget] = useState<SetupEnquiry | null>(null);
  const [enqStatus, setEnqStatus] = useState<Exclude<EnquiryStatus, "submitted">>("partner_referred");
  const [enqPartner, setEnqPartner] = useState("");
  const [enqNote, setEnqNote] = useState("");

  const load = useCallback(async () => {
    const [sp, enq] = await Promise.all([listAdminSpaces(), listAdminEnquiries()]);
    setSpaces(sp);
    setEnquiries(enq);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApprove = async (id: string) => {
    const updated = await reviewAdminSpace(id, "approved", "Verified by admin");
    setSpaces((prev) => prev.map((s) => (s.id === id ? updated : s)));
    push("Listing approved.");
  };

  const handleSuspend = async (id: string) => {
    const updated = await reviewAdminSpace(id, "suspended", "Suspended by admin");
    setSpaces((prev) => prev.map((s) => (s.id === id ? updated : s)));
    push("Listing suspended.");
  };

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const parsed = rejectSpaceSchema.safeParse({ note: rejectNote });
    if (!parsed.success) {
      setRejectError(parsed.error.issues[0]?.message || "Enter rejection reason.");
      return;
    }
    const updated = await reviewAdminSpace(rejectTarget.id, "rejected", parsed.data.note);
    setSpaces((prev) => prev.map((s) => (s.id === rejectTarget.id ? updated : s)));
    setRejectTarget(null);
    setRejectNote("");
    setRejectError("");
    push("Listing rejected.");
  };

  const handleEnquiryReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!enquiryTarget) return;
    try {
      const updated = await reviewSetupEnquiry(enquiryTarget.id, {
        status: enqStatus,
        partner_name: enqPartner || undefined,
        assessment_note: enqNote,
      });
      setEnquiries((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setEnquiryTarget(null);
      setEnqNote("");
      push("Setup enquiry updated.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update enquiry.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <PageHeading
        eyebrow="Admin Moderation"
        title="Listing & setup enquiry review"
        subtitle="Approve, reject, or suspend residential charger listings and coordinate new installation enquiries."
      />

      {spaces.length === 0 ? (
        <EmptyState title="No spaces in queue" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Space</th>
                <th>Location</th>
                <th>Status</th>
                <th>Review note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {spaces.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      {SPACE_TYPE_LABELS[s.type]} · {s.chargers.length} charger(s)
                    </div>
                  </td>
                  <td>{s.area}, {s.city}</td>
                  <td><span className={`status ${s.status}`}>{s.status}</span></td>
                  <td style={{ fontSize: 12, color: "var(--muted)" }}>{s.review_note || "—"}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApprove(s.id)}>
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setRejectTarget(s);
                          setRejectNote("");
                          setRejectError("");
                        }}
                      >
                        Reject
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => handleSuspend(s.id)}>
                        Suspend
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="micro-label">Residential Setup Enquiries (Partner Coordination)</div>
        {enquiries.length === 0 ? (
          <EmptyState title="No setup enquiries submitted" />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Location</th>
                  <th>Load &amp; Target</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((e) => (
                  <tr key={e.id}>
                    <td>{e.property_type.replace("_", " ")}</td>
                    <td>{e.area}, {e.city}</td>
                    <td>{e.sanctioned_load_kw} kW · {e.preferred_charger}</td>
                    <td><span className={`status ${e.status}`}>{e.status}</span></td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setEnquiryTarget(e);
                          setEnqPartner(e.partner_name || "");
                          setEnqNote(e.assessment_note || "");
                        }}
                      >
                        Coordinate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={Boolean(rejectTarget)} title="Reject space listing" onClose={() => setRejectTarget(null)}>
        <form onSubmit={handleRejectSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="rej-note">Rejection reason (required)</label>
            <textarea
              id="rej-note"
              className="textarea"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Explain what the host must fix..."
            />
          </div>
          {rejectError && <div className="banner-err">{rejectError}</div>}
          <div className="row-actions" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setRejectTarget(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Confirm rejection</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(enquiryTarget)} title="Review setup enquiry" onClose={() => setEnquiryTarget(null)}>
        <form onSubmit={handleEnquiryReview} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="adm-enq-st">Status</label>
            <select id="adm-enq-st" className="select" value={enqStatus} onChange={(e) => setEnqStatus(e.target.value as Exclude<EnquiryStatus, "submitted">)}>
              <option value="under_assessment">under_assessment</option>
              <option value="partner_referred">partner_referred</option>
              <option value="ready_to_list">ready_to_list</option>
              <option value="closed">closed</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="adm-enq-partner">Installation partner (optional)</label>
            <input id="adm-enq-partner" className="input" value={enqPartner} onChange={(e) => setEnqPartner(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="adm-enq-note">Assessment note (required)</label>
            <textarea id="adm-enq-note" className="textarea" value={enqNote} onChange={(e) => setEnqNote(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Save assessment</button>
        </form>
      </Modal>
    </div>
  );
}
