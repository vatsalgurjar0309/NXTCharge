import Modal from "../Modal";
import Charger3DView from "./Charger3DView";

export default function Charger3DModal({
  target,
  onClose,
  onAction,
  actionLabel = "Request booking",
}: {
  target: {
    name: string;
    area: string;
    city: string;
    lat: number;
    lng: number;
    solar?: boolean;
    kw?: number;
    type?: string;
  } | null;
  onClose: () => void;
  onAction?: () => void;
  actionLabel?: string;
}) {
  if (!target) return null;

  return (
    <Modal open={Boolean(target)} title={`3D View · ${target.name}`} onClose={onClose}>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {target.area}, {target.city}
        {target.type === "home"
          ? " · Approximate neighborhood 3D area (~1 km privacy radius until booking approval)"
          : ""}
      </div>

      <Charger3DView
        lat={target.lat}
        lng={target.lng}
        label={target.name}
        solar={target.solar}
        kw={target.kw}
        height={340}
      />

      <div className="row-actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
        {onAction && (
          <button type="button" className="btn btn-primary" onClick={onAction}>
            {actionLabel}
          </button>
        )}
      </div>
    </Modal>
  );
}
