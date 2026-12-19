import { useState, type FormEvent } from "react";
import { submitSupportTicket } from "../../api/support";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import { supportFormSchema } from "../../schemas/support";
import type { SupportTicket } from "../../types";

export default function Support() {
  const { push } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<SupportTicket["topic"]>("booking");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<SupportTicket | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = supportFormSchema.safeParse({ name, email, topic, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check your details.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const ticket = await submitSupportTicket(parsed.data);
      setSubmitted(ticket);
      push("Support ticket received.");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send ticket.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Help & Escalations"
        title="Contact support."
        subtitle="Reach the NXTCharge operations team for booking issues, setup enquiries, Shield AI reviews, or account help."
      />

      <div className="grid-2">
        <form
          onSubmit={handleSubmit}
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div className="field">
            <label htmlFor="sup-name">Your name</label>
            <input id="sup-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="sup-email">Email address</label>
            <input id="sup-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="sup-topic">Topic</label>
            <select
              id="sup-topic"
              className="select"
              value={topic}
              onChange={(e) => setTopic(e.target.value as SupportTicket["topic"])}
            >
              <option value="booking">Booking &amp; check-in</option>
              <option value="host_listing">Host listing</option>
              <option value="setup_enquiry">New residential setup enquiry</option>
              <option value="shield_ai">Shield AI inspection / dispute</option>
              <option value="account">Account &amp; verification</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="sup-msg">Message</label>
            <textarea id="sup-msg" className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          {error && <div className="banner-err">{error}</div>}
          {submitted && (
            <div className="card-soft">
              Ticket <strong>{submitted.id}</strong> received. Our team will review it shortly.
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Send support request
          </button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card">
            <div className="micro-label">When are private addresses shared?</div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--muted)" }}>
              Only after the host approves your booking request (or immediately on Instant Book listings).
            </p>
          </div>
          <div className="card">
            <div className="micro-label">New charger installation enquiries</div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--muted)" }}>
              Host accounts can submit a setup enquiry directly under Host Portal → My listings to coordinate site readiness and qualified installation partner referrals.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
