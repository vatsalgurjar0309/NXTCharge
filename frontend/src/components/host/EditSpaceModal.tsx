import { useEffect, useState, type FormEvent } from "react";
import { updateHostSpace } from "../../api/spaces";
import type { SpaceDetail } from "../../types";
import Modal from "../Modal";
import { useToast } from "../Toast";
import SpaceLocationFields, { type SpaceLocationValue } from "./SpaceLocationFields";

export default function EditSpaceModal({
  space,
  onClose,
  onSaved,
}: {
  space: SpaceDetail | null;
  onClose: () => void;
  onSaved: (updated: SpaceDetail) => void;
}) {
  const { push } = useToast();
  const [name, setName] = useState("");
  const [locationVal, setLocationVal] = useState<SpaceLocationValue>({
    city: "",
    area: "",
    address: "",
    lat: 22.7196,
    lng: 75.8577,
    instructions: "",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (space) {
      setName(space.name);
      setLocationVal({
        city: space.city,
        area: space.area,
        address: space.address || "",
        lat: space.lat,
        lng: space.lng,
        instructions: space.instructions || "",
      });
    }
  }, [space]);

  if (!space) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await updateHostSpace(space.id, {
        name: name.trim(),
        city: locationVal.city.trim(),
        area: locationVal.area.trim(),
        address: locationVal.address.trim(),
        lat: locationVal.lat,
        lng: locationVal.lng,
        instructions: locationVal.instructions.trim(),
      });
      push("Space details updated.");
      onSaved(updated);
      onClose();
    } catch (err) {
      push(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(space)} title="Edit space" onClose={onClose}>
      <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="field">
          <label htmlFor="edit-sp-name">Space name</label>
          <input id="edit-sp-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <SpaceLocationFields value={locationVal} onChange={setLocationVal} />
        <div className="row-actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Save changes</button>
        </div>
      </form>
    </Modal>
  );
}
