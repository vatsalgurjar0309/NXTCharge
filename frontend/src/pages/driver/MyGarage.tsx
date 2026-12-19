import { useEffect, useState, type FormEvent } from "react";
import { createVehicle, deleteVehicle, listVehicles } from "../../api/vehicles";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import PageHeading from "../../components/PageHeading";
import { useToast } from "../../components/Toast";
import { vehicleFormSchema } from "../../schemas/driver";
import type { ConnectorType, Vehicle } from "../../types";

export default function MyGarage() {
  const { push } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [connector, setConnector] = useState<ConnectorType>("Type 2");
  const [maxKw, setMaxKw] = useState(7.4);
  const [regNo, setRegNo] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    listVehicles().then(setVehicles).catch(() => undefined);
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = vehicleFormSchema.safeParse({
      name,
      connector,
      max_kw: maxKw,
      registration_number: regNo || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check vehicle details.");
      return;
    }
    try {
      const created = await createVehicle(parsed.data);
      setVehicles((prev) => [created, ...prev]);
      setName("");
      setRegNo("");
      setOpen(false);
      push("Vehicle added to garage.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vehicle.");
    }
  };

  const handleDelete = async (id: string) => {
    await deleteVehicle(id);
    setVehicles((prev) => prev.filter((v) => v.id !== id));
    push("Vehicle removed.");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Driver Portal"
        title="My garage"
        subtitle="Manage your electric vehicles and connector compatibility."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
            Add vehicle
          </button>
        }
      />

      {vehicles.length === 0 ? (
        <EmptyState
          title="No EVs added yet"
          detail="Add your electric vehicle to match compatible connectors."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
              Add vehicle
            </button>
          }
        />
      ) : (
        <div className="grid-2">
          {vehicles.map((v) => (
            <div key={v.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>{v.name}</h3>
                <div className="row-actions" style={{ marginTop: 6 }}>
                  <span className="pill">{v.connector}</span>
                  <span className="pill">{v.max_kw} kW max</span>
                  {v.registration_number && <span className="pill">{v.registration_number}</span>}
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => handleDelete(v.id)}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Add vehicle" onClose={() => setOpen(false)}>
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="veh-name">Vehicle name</label>
            <input id="veh-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tata Nexon EV" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="veh-conn">Connector</label>
              <select id="veh-conn" className="select" value={connector} onChange={(e) => setConnector(e.target.value as ConnectorType)}>
                <option value="Type 2">Type 2</option>
                <option value="CCS2">CCS2</option>
                <option value="Bharat AC">Bharat AC</option>
                <option value="CHAdeMO">CHAdeMO</option>
                <option value="3-pin">3-pin</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="veh-kw">Max charging kW</label>
              <input id="veh-kw" type="number" step="0.1" className="input" value={maxKw} onChange={(e) => setMaxKw(Number(e.target.value))} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="veh-reg">Registration number (optional)</label>
            <input id="veh-reg" className="input" value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="MP-09-EV-2026" />
          </div>
          {error && <div className="banner-err">{error}</div>}
          <div className="row-actions" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save vehicle</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
