import PageHeading from "../../components/PageHeading";

export default function Safety() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Trust, Electrical Safety & Scope"
        title="Safety & AI transparency."
        subtitle="How NXTCharge protects residential hosts, EV drivers, and equipment."
      />

      <div className="grid-2">
        <div className="card">
          <div className="micro-label">Platform Scope Boundary</div>
          <h3 style={{ margin: "6px 0" }}>Not an electrical installation contractor</h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
            NXTCharge is a software and coordination platform. A software listing or booking approval is not a certification that a property or charger is electrically safe. Site assessments, wiring, earthing, and maintenance must be carried out by qualified professionals with landlord or housing-society permission.
          </p>
        </div>

        <div className="card">
          <div className="micro-label">Shield AI Evidence Policy</div>
          <h3 style={{ margin: "6px 0" }}>AI flags, human administrators decide</h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
            Before-and-after charger photos are analyzed as decision-support evidence only. AI flags are never proof of damage or fault. An administrator reviews evidence and makes the final decision on every inspection and dispute.
          </p>
        </div>

        <div className="card">
          <div className="micro-label">Residential Address Privacy</div>
          <h3 style={{ margin: "6px 0" }}>Locked until booking approval</h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
            Public discovery endpoints omit private street addresses and gate instructions and coarsen residential coordinates to 2 decimal places. Drivers receive the exact address and 6-digit arrival code only after booking approval.
          </p>
        </div>

        <div className="card">
          <div className="micro-label">Demo Integrations Notice</div>
          <h3 style={{ margin: "6px 0" }}>Clearly labelled simulated modules</h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
            Until live payment gateways and smart-meter hardware are integrated, payment flows, identity verification checks, and simulated kWh readings are clearly labelled as Demo in the interface.
          </p>
        </div>
      </div>
    </div>
  );
}
