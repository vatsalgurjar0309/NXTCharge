import type { Booking, Inspection, Payment } from "../types";
import { formatInrFromPaise, formatIstDateTime } from "../utils/format";
import BookingShieldStep from "./BookingShieldStep";

export default function DriverBookingCard({
  booking,
  inspection,
  payment,
  onCancel,
  onPayDemo,
  onReview,
  onInspectionUpdated,
}: {
  booking: Booking;
  inspection: Inspection | undefined;
  payment: Payment | undefined;
  onCancel: (id: string) => void;
  onPayDemo: (booking: Booking) => void;
  onReview: (booking: Booking) => void;
  onInspectionUpdated: (ins: Inspection) => void;
}) {
  const showPrivate =
    booking.status === "approved" ||
    booking.status === "checked_in" ||
    booking.status === "charging";

  const flowSteps = ["requested", "approved", "checked_in", "charging", "completed"] as const;
  const activeIdx = flowSteps.indexOf(booking.status as (typeof flowSteps)[number]);

  return (
    <article className="booking-card">
      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>{booking.space_name}</h3>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>
            {booking.area}, {booking.city} · {booking.connector} · {booking.kw} kW
          </div>
        </div>
        <span className={`status ${booking.status}`}>{booking.status}</span>
      </div>

      {activeIdx >= 0 && (
        <div className="stepper" aria-label="Booking progress">
          {flowSteps.map((st, idx) => (
            <span
              key={st}
              className={`step-pill ${idx < activeIdx ? "done" : idx === activeIdx ? "current" : ""}`}
            >
              {idx + 1}. {st.replace("_", " ")}
            </span>
          ))}
        </div>
      )}

      <div className="row-actions" style={{ fontSize: 13 }}>
        <span>{formatIstDateTime(booking.start_at)}</span>
        <span>→</span>
        <span>{formatIstDateTime(booking.end_at)}</span>
        <span className="pill">{formatInrFromPaise(booking.rate_paise_per_kwh)}/kWh</span>
      </div>

      {showPrivate && (
        <div className="card-soft" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {booking.access_code && (
            <div className="access-code">
              <span>Arrival code:</span>
              <strong>{booking.access_code}</strong>
            </div>
          )}
          {booking.address && (
            <div style={{ fontSize: 13 }}>
              <strong>Address:</strong> {booking.address}
            </div>
          )}
          {booking.instructions && (
            <div style={{ fontSize: 13, color: "var(--muted)" }}>
              <strong>Access notes:</strong> {booking.instructions}
            </div>
          )}
        </div>
      )}

      {booking.status === "completed" && booking.cost_paise != null && (
        <div className="row-actions" style={{ fontSize: 13 }}>
          <span className="pill">
            Energy: {booking.energy_kwh ?? 0} kWh ({booking.source || "simulated"})
          </span>
          <span className="pill">Total: {formatInrFromPaise(booking.cost_paise)}</span>
          {payment ? (
            <span className={`status ${payment.status}`}>Demo payment: {payment.status}</span>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onPayDemo(booking)}
            >
              Pay (Demo UPI)
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onReview(booking)}
          >
            Leave review
          </button>
        </div>
      )}

      <BookingShieldStep
        booking={booking}
        inspection={inspection}
        onUpdated={onInspectionUpdated}
      />

      {(booking.status === "requested" || booking.status === "approved") && (
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCancel(booking.id)}
          >
            Cancel booking
          </button>
        </div>
      )}
    </article>
  );
}
