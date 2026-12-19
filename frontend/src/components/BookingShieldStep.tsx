import { useState } from "react";
import { submitInspection } from "../api/inspections";
import { uploadImage } from "../api/uploads";
import type { Booking, Inspection } from "../types";
import AiInspectionResult from "./AiInspectionResult";
import { useToast } from "./Toast";

export default function BookingShieldStep({
  booking,
  inspection,
  onUpdated,
}: {
  booking: Booking;
  inspection: Inspection | undefined;
  onUpdated: (ins: Inspection) => void;
}) {
  const { push } = useToast();
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const hasBefore = Boolean(inspection?.before_image_url);
  const hasAfter = Boolean(inspection?.after_image_url);

  const showBeforeSlot =
    booking.status === "approved" ||
    booking.status === "checked_in" ||
    booking.status === "charging" ||
    booking.status === "completed";

  if (!showBeforeSlot) return null;

  const handleUpload = async (kind: "before" | "after") => {
    const file = kind === "before" ? beforeFile : afterFile;
    if (!file) return;
    setBusy(true);
    try {
      const uploaded = await uploadImage(
        file,
        kind === "before" ? "inspection_before" : "inspection_after",
      );
      const updated = await submitInspection({
        booking_id: booking.id,
        charger_id: booking.charger_id,
        ...(kind === "before"
          ? { beforeImageUrl: uploaded.url }
          : { afterImageUrl: uploaded.url }),
        fileName: file.name,
      });
      onUpdated(updated);
      push(kind === "before" ? "Before photo uploaded." : "After photo uploaded & analyzed.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shield-box" data-shield-photo-slot={booking.id}>
      <div className="micro-label">Shield AI Before / After Inspection</div>

      {!hasBefore ? (
        <div className="row-actions">
          <span className="status pending">Required: before photo</span>
          <input
            id={`before-photo-${booking.id}`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setBeforeFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="btn btn-dark btn-sm"
            disabled={!beforeFile || busy}
            onClick={() => handleUpload("before")}
          >
            Upload before photo
          </button>
        </div>
      ) : (
        <div className="row-actions">
          <span className="status approved">Before photo uploaded</span>
        </div>
      )}

      {hasBefore && !hasAfter && (booking.status === "completed" || booking.status === "charging") && (
        <div className="row-actions">
          <span className="status pending">Required: after photo</span>
          <input
            id={`after-photo-${booking.id}`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setAfterFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!afterFile || busy}
            onClick={() => handleUpload("after")}
          >
            Upload after photo
          </button>
        </div>
      )}

      {inspection && hasAfter && <AiInspectionResult inspection={inspection} />}
    </div>
  );
}
