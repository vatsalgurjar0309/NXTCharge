import { useState } from "react";
import { Camera } from "lucide-react";
import { submitInspection } from "../api/inspections";
import { uploadImage } from "../api/uploads";
import type { Booking, Inspection } from "../types";
import AiInspectionResult from "./AiInspectionResult";
import CameraCaptureModal from "./CameraCaptureModal";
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
  const [cameraKind, setCameraKind] = useState<"before" | "after" | null>(null);
  const [busy, setBusy] = useState(false);

  const hasBefore = Boolean(inspection?.before_image_url);
  const hasAfter = Boolean(inspection?.after_image_url);

  const showBeforeSlot =
    booking.status === "approved" ||
    booking.status === "checked_in" ||
    booking.status === "charging" ||
    booking.status === "completed";

  if (!showBeforeSlot) return null;

  const handleUpload = async (kind: "before" | "after", overrideFile?: File) => {
    const file = overrideFile ?? (kind === "before" ? beforeFile : afterFile);
    if (!file) return false;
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
      if (kind === "before") setBeforeFile(null);
      else setAfterFile(null);
      push(kind === "before" ? "Before photo uploaded." : "After photo uploaded & analyzed.");
      return true;
    } catch (err) {
      push(err instanceof Error ? err.message : "Upload failed.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const renderSlot = (kind: "before" | "after") => {
    const selected = kind === "before" ? beforeFile : afterFile;
    const setSelected = kind === "before" ? setBeforeFile : setAfterFile;
    const isBefore = kind === "before";

    return (
      <div className="row-actions">
        <span className="status pending">
          {isBefore ? "Required: before photo" : "Required: after photo"}
        </span>
        <button
          type="button"
          className="btn btn-dark btn-sm"
          disabled={busy}
          onClick={() => setCameraKind(kind)}
        >
          <Camera size={14} />
          <span>Use camera</span>
        </button>
        <input
          id={`${kind}-photo-${booking.id}`}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setSelected(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className={`btn btn-sm ${isBefore ? "btn-dark" : "btn-primary"}`}
          disabled={!selected || busy}
          onClick={() => void handleUpload(kind)}
        >
          {isBefore ? "Upload before photo" : "Upload after photo"}
        </button>
      </div>
    );
  };

  return (
    <div className="shield-box" data-shield-photo-slot={booking.id}>
      <div className="micro-label">Shield AI Before / After Inspection</div>

      {!hasBefore ? (
        renderSlot("before")
      ) : (
        <div className="row-actions">
          <span className="status approved">Before photo uploaded</span>
        </div>
      )}

      {hasBefore &&
        !hasAfter &&
        (booking.status === "completed" || booking.status === "charging") &&
        renderSlot("after")}

      {inspection && hasAfter && <AiInspectionResult inspection={inspection} />}

      <CameraCaptureModal
        open={cameraKind !== null}
        title={
          cameraKind === "before"
            ? "Take Before Charging Photo"
            : "Take After Charging Photo"
        }
        filePrefix={cameraKind === "before" ? "shield-before" : "shield-after"}
        busy={busy}
        onClose={() => setCameraKind(null)}
        onCapture={async (file) => {
          if (!cameraKind) return;
          const ok = await handleUpload(cameraKind, file);
          if (ok) setCameraKind(null);
        }}
      />
    </div>
  );
}
