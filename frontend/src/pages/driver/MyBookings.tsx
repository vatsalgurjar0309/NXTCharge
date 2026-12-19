import { useCallback, useEffect, useState, type FormEvent } from "react";
import { cancelBooking, listDriverBookings } from "../../api/bookings";
import { listInspections } from "../../api/inspections";
import { confirmDemoPayment, createDemoPaymentIntent, listPayments } from "../../api/payments";
import { createReview } from "../../api/reviews";
import DriverBookingCard from "../../components/DriverBookingCard";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { Booking, Inspection, Payment } from "../../types";
import { formatInrFromPaise } from "../../utils/format";

export default function MyBookings() {
  const { push } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  const [payTarget, setPayTarget] = useState<Booking | null>(null);
  const [upiId, setUpiId] = useState("aarav@okicici");
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bList, iList, pList] = await Promise.all([
        listDriverBookings(),
        listInspections(),
        listPayments(),
      ]);
      setBookings(bList);
      setInspections(iList);
      setPayments(pList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async (id: string) => {
    try {
      await cancelBooking(id);
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: "cancelled" } : b)),
      );
      push("Booking cancelled.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Cancel failed.");
    }
  };

  const handleDemoPay = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amount = payTarget.cost_paise || payTarget.rate_paise_per_kwh * 10;
    try {
      const intent = await createDemoPaymentIntent({
        booking_id: payTarget.id,
        amount_paise: amount,
        method: "upi",
        upi_id: upiId,
      });
      const confirmed = await confirmDemoPayment(intent.id, { upi_id: upiId });
      setPayments((prev) => [confirmed, ...prev]);
      push("Demo UPI payment captured.");
      setPayTarget(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Demo payment failed.");
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      await createReview({
        booking_id: reviewTarget.id,
        charger_id: reviewTarget.charger_id,
        rating,
        comment,
      });
      push("Review posted.");
      setReviewTarget(null);
      setComment("");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not submit review.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Driver Portal"
        title="My bookings"
        subtitle="Track requests, unlock 6-digit arrival codes, upload Shield AI photos, and settle Demo payments."
      />

      {loading ? (
        <div className="empty">Loading bookings…</div>
      ) : bookings.length === 0 ? (
        <EmptyState title="No bookings yet" detail="Find a charger on Discover chargers to book a slot." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {bookings.map((b) => (
            <DriverBookingCard
              key={b.id}
              booking={b}
              inspection={inspections.find((i) => i.booking_id === b.id)}
              payment={payments.find((p) => p.booking_id === b.id)}
              onCancel={handleCancel}
              onPayDemo={setPayTarget}
              onReview={setReviewTarget}
              onInspectionUpdated={(ins) =>
                setInspections((prev) => [ins, ...prev.filter((x) => x.id !== ins.id)])
              }
            />
          ))}
        </div>
      )}

      <Modal open={Boolean(payTarget)} title="Demo UPI Checkout" onClose={() => setPayTarget(null)}>
        {payTarget && (
          <form onSubmit={handleDemoPay} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="banner-warn">
              Demo payment simulation only. No real money is charged. Includes a 10% platform fee disclosure.
            </div>
            <div>
              Amount: <strong>{formatInrFromPaise(payTarget.cost_paise || 15000)}</strong>
            </div>
            <div className="field">
              <label htmlFor="demo-upi">Demo UPI ID</label>
              <input id="demo-upi" className="input" value={upiId} onChange={(e) => setUpiId(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">Confirm Demo Payment</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(reviewTarget)} title="Rate charging session" onClose={() => setReviewTarget(null)}>
        <form onSubmit={handleReviewSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="rev-stars">Rating (1–5)</label>
            <select id="rev-stars" className="select" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} stars</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rev-comment">Comment</label>
            <textarea id="rev-comment" className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Submit review</button>
        </form>
      </Modal>
    </div>
  );
}
