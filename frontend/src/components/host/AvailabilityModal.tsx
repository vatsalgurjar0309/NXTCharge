import { useEffect, useState, type FormEvent } from "react";
import { updateSpaceAvailability } from "../../api/spaces";
import type { AvailabilitySchedule, SpaceDetail } from "../../types";
import Modal from "../Modal";
import { useToast } from "../Toast";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export default function AvailabilityModal({
  space,
  onClose,
  onSaved,
}: {
  space: SpaceDetail | null;
  onClose: () => void;
  onSaved: (updated: SpaceDetail) => void;
}) {
  const { push } = useToast();
  const [schedule, setSchedule] = useState<AvailabilitySchedule | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (space) setSchedule(structuredClone(space.availability));
  }, [space]);

  if (!space || !schedule) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await updateSpaceAvailability(space.id, schedule);
      push("Availability saved.");
      onSaved(updated);
      onClose();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to save availability.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(space)} title="Schedule & instant book" onClose={onClose}>
      <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={Boolean(schedule.instantBook)}
            onChange={(e) => setSchedule({ ...schedule, instantBook: e.target.checked })}
          />
          <span>Instant Book enabled</span>
        </label>

        {DAYS.map((day) => {
          const d = schedule.weekly[day];
          return (
            <div key={day} className="row-actions" style={{ justifyContent: "space-between" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, width: 90 }}>
                <input
                  type="checkbox"
                  checked={d.enabled}
                  onChange={(e) =>
                    setSchedule({
                      ...schedule,
                      weekly: {
                        ...schedule.weekly,
                        [day]: { ...d, enabled: e.target.checked },
                      },
                    })
                  }
                />
                <span style={{ textTransform: "uppercase", fontSize: 12 }}>{day}</span>
              </label>
              <input
                type="time"
                className="input"
                style={{ width: 120 }}
                value={d.open}
                onChange={(e) =>
                  setSchedule({
                    ...schedule,
                    weekly: { ...schedule.weekly, [day]: { ...d, open: e.target.value } },
                  })
                }
              />
              <span>to</span>
              <input
                type="time"
                className="input"
                style={{ width: 120 }}
                value={d.close}
                onChange={(e) =>
                  setSchedule({
                    ...schedule,
                    weekly: { ...schedule.weekly, [day]: { ...d, close: e.target.value } },
                  })
                }
              />
            </div>
          );
        })}

        <div className="row-actions" style={{ justifyContent: "flex-end", marginTop: 8 }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Save schedule</button>
        </div>
      </form>
    </Modal>
  );
}
