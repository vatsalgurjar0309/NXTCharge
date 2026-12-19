import { useCallback, useEffect, useState } from "react";
import {
  approveBooking,
  checkInBooking,
  declineBooking,
  finishBookingSession,
  listHostBookings,
  startBookingSession,
} from "../../api/bookings";
import EmptyState from "../../components/EmptyState";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import type { Booking } from "../../types";
import { formatInrFromPaise, formatIstDateTime } from "../../utils/format";

type TabKey = "pending" | "upcoming" | "active" | "past";

export default function HostBookingRequests() {
  const { push } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<TabKey>("pending");
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [readings, setReadings] = useState<Record<string, string>>({});
  const [declineReasons, setDeclineReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const list = await listHostBookings();
    setBookings(list);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = {
    pending: bookings.filter((b) => b.status === "requested"),
    upcoming: bookings.filter((b) => b.status === "approved"),
    active: bookings.filter((b) => b.status === "checked_in" || b.status === "charging"),
    past: bookings.filter(
      (b) => b.status === "completed" || b.status === "declined" || b.status === "cancelled",
    ),
  };

  const handleAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    try {
      await fn();
      push(successMsg);
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const shown = groups[tab];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Host Operations"
        title="Booking requests & sessions"
        subtitle="Approve arrivals, verify 6-digit codes, and record opening/closing kWh meter readings."
      />

      <div className="tabs" role="tablist">
        {(
          [
            ["pending", `Pending (${groups.pending.length})`],
            ["upcoming", `Upcoming (${groups.upcoming.length})`],
            ["active", `Active (${groups.active.length})`],
            ["past", `Past (${groups.past.length})`],
          ] as Array<[TabKey, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            className={`tab-btn ${tab === k ? "active" : ""}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState title={`No ${tab} bookings`} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {shown.map((b) => (
            <article key={b.id} className="booking-card">
              <div className="row-actions" style={{ justifyContent: "space-between" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{b.space_name}</h3>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>
                    Driver: {b.driver_name || b.driver_id} · {b.vehicle_name || b.connector}
                  </div>
                </div>
                <span className={`status ${b.status}`}>{b.status}</span>
              </div>

              <div className="row-actions" style={{ fontSize: 13 }}>
                <span>{formatIstDateTime(b.start_at)}</span>
                <span>→</span>
                <span>{formatIstDateTime(b.end_at)}</span>
                <span className="pill">{formatInrFromPaise(b.rate_paise_per_kwh)}/kWh</span>
              </div>

              {b.status === "requested" && (
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleAction(() => approveBooking(b.id), "Booking approved.")}
                  >
                    Approve
                  </button>
                  <input
                    aria-label="Decline reason"
                    className="input"
                    style={{ maxWidth: 240 }}
                    placeholder="Decline reason (min 4 chars)"
                    value={declineReasons[b.id] || ""}
                    onChange={(e) => setDeclineReasons({ ...declineReasons, [b.id]: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      handleAction(
                        () => declineBooking(b.id, declineReasons[b.id] || "Slot unavailable"),
                        "Booking declined.",
                      )
                    }
                  >
                    Decline
                  </button>
                </div>
              )}

              {b.status === "approved" && (
                <div className="row-actions">
                  <div className="field" style={{ maxWidth: 240 }}>
                    <label htmlFor={`code-${b.id}`}>Driver arrival code (6 digits)</label>
                    <input
                      id={`code-${b.id}`}
                      className="input"
                      value={codes[b.id] || ""}
                      onChange={(e) => setCodes({ ...codes, [b.id]: e.target.value })}
                      placeholder="123456"
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleAction(
                        () => checkInBooking(b.id, codes[b.id] || ""),
                        "Driver checked in.",
                      )
                    }
                  >
                    Check-in
                  </button>
                </div>
              )}

              {b.status === "checked_in" && (
                <div className="row-actions">
                  <div className="field" style={{ maxWidth: 240 }}>
                    <label htmlFor={`open-${b.id}`}>Opening meter reading (kWh)</label>
                    <input
                      id={`open-${b.id}`}
                      type="number"
                      step="0.1"
                      className="input"
                      value={readings[b.id] || ""}
                      onChange={(e) => setReadings({ ...readings, [b.id]: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleAction(
                        () => startBookingSession(b.id, Number(readings[b.id] || 0)),
                        "Charging session started.",
                      )
                    }
                  >
                    Start session
                  </button>
                </div>
              )}

              {b.status === "charging" && (
                <div className="row-actions">
                  <div className="field" style={{ maxWidth: 240 }}>
                    <label htmlFor={`close-${b.id}`}>Closing meter reading (kWh)</label>
                    <input
                      id={`close-${b.id}`}
                      type="number"
                      step="0.1"
                      className="input"
                      value={readings[b.id] || ""}
                      onChange={(e) => setReadings({ ...readings, [b.id]: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleAction(
                        () => finishBookingSession(b.id, Number(readings[b.id] || 0)),
                        "Charging session completed.",
                      )
                    }
                  >
                    Finish session
                  </button>
                </div>
              )}

              {b.status === "completed" && b.cost_paise != null && (
                <div className="row-actions">
                  <span className="pill">Delivered: {b.energy_kwh ?? 0} kWh</span>
                  <span className="pill">Amount: {formatInrFromPaise(b.cost_paise)}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
