import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listHostBookings } from "../../api/bookings";
import { listHostEnquiries } from "../../api/enquiries";
import { listPayments } from "../../api/payments";
import { listHostSpaces } from "../../api/spaces";
import SetupEnquiryModal from "../../components/host/SetupEnquiryModal";
import PageHeading from "../../components/PageHeading";
import StatCard from "../../components/StatCard";
import type { Booking, Payment, SetupEnquiry, SpaceDetail } from "../../types";
import { formatInrFromPaise } from "../../utils/format";

export default function HostDashboard() {
  const navigate = useNavigate();
  const [spaces, setSpaces] = useState<SpaceDetail[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [enquiries, setEnquiries] = useState<SetupEnquiry[]>([]);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  useEffect(() => {
    listHostSpaces().then(setSpaces).catch(() => undefined);
    listHostBookings().then(setBookings).catch(() => undefined);
    listPayments().then(setPayments).catch(() => undefined);
    listHostEnquiries().then(setEnquiries).catch(() => undefined);
  }, []);

  const pendingRequests = bookings.filter((b) => b.status === "requested").length;
  const totalPayoutPaise = payments
    .filter((p) => p.status === "captured")
    .reduce((sum, p) => sum + p.host_payout_paise, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Host Portal"
        title="Residential Charging Hub"
        subtitle="Manage existing charger listings, booking check-ins, and new setup enquiries."
        actions={
          <>
            <button type="button" className="btn btn-dark" onClick={() => setEnquiryOpen(true)}>
              Request new charger setup
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate("/host/listings")}>
              Manage listings
            </button>
          </>
        }
      />

      <div className="grid-4">
        <StatCard label="Listed spaces" value={spaces.length} />
        <StatCard label="Pending requests" value={pendingRequests} />
        <StatCard label="Setup enquiries" value={enquiries.length} />
        <StatCard label="Demo payout total" value={formatInrFromPaise(totalPayoutPaise)} hint="Demo settlement only" />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="micro-label">Path 01 · Existing Charger</div>
          <h3 style={{ margin: "6px 0" }}>List your installed EV charger</h3>
          <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--muted)" }}>
            Submit property photos, connector kW, private access instructions, and weekly availability. Listings become discoverable after admin moderation.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate("/host/listings")}>
            Go to My listings
          </button>
        </div>

        <div className="card">
          <div className="micro-label">Path 02 · New Residential Setup</div>
          <h3 style={{ margin: "6px 0" }}>Need help setting up a charger?</h3>
          <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--muted)" }}>
            Share your sanctioned load and parking details to get site-assessment guidance and installation partner referrals. NXTCharge does not perform electrical wiring itself.
          </p>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => setEnquiryOpen(true)}>
            Submit setup enquiry
          </button>
        </div>
      </div>

      <SetupEnquiryModal
        open={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        onCreated={(enq) => setEnquiries((prev) => [enq, ...prev])}
      />
    </div>
  );
}
