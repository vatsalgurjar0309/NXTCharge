import PageHeading from "../../components/PageHeading";

export default function Privacy() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Global Privacy Policy · Effective 19 Dec 2026"
        title="NXTCharge Privacy Policy."
        subtitle="Point-by-point global privacy practices, live camera inspection handling, and real-time booking data flow."
      />

      <div className="card">
        <div className="micro-label">1. Scope &amp; Global Applicability</div>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
          <li><strong>Operator:</strong> NXTCharge ("Turn Homes into Charging Hubs"), developed and operated by Team EvolveX.</li>
          <li><strong>Global Coverage:</strong> Applies to all drivers, residential hosts, and visitors worldwide, aligned with India's Digital Personal Data Protection (DPDP) Act, the EU/UK GDPR, and US/California (CCPA/CPRA) privacy standards.</li>
          <li><strong>Role Separation:</strong> Public discovery, Driver, Host, and Admin portals are strictly role-isolated; users only access records authorized for their role and account.</li>
        </ul>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="micro-label">2. Data We Collect (Point-by-Point)</div>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
            <li><strong>Account &amp; Sign-In:</strong> Name, email, optional username/phone, city, and role. Google Sign-In uses only basic <code>openid</code>, <code>email</code>, and <code>profile</code> scopes.</li>
            <li><strong>Host Property &amp; Chargers:</strong> Space type, area, private street address, access notes, charger specs, pricing, schedules, and setup enquiry details.</li>
            <li><strong>Location &amp; Maps:</strong> Optional GPS coordinates (only when you tap "Use current location") and map pin/search queries.</li>
            <li><strong>Camera &amp; Uploaded Photos:</strong> Before/after charging photos, charger photos, and dispute/demo KYC uploads.</li>
            <li><strong>Bookings &amp; AI Support:</strong> Session timestamps, arrival codes, Shield AI evidence summaries, and support chat queries.</li>
          </ul>
        </div>

        <div className="card">
          <div className="micro-label">3. Camera Capture Flow (Shield AI)</div>
          <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
            <li><strong>Explicit Trigger:</strong> Camera hardware activates only when you click <em>Use camera</em> on a before/after slot; audio is never requested or recorded.</li>
            <li><strong>Local Preview &amp; Snap:</strong> Live video stays in your browser until you click <em>Capture photo</em> to create a single JPEG frame.</li>
            <li><strong>Immediate Shutoff:</strong> All browser camera tracks stop immediately upon capture, camera switch, or closing the modal.</li>
            <li><strong>Encrypted Upload &amp; AI Review:</strong> Confirmed photos upload over HTTPS for Shield AI evidence comparison. AI outputs are advisory only; human admins decide disputes.</li>
          </ol>
        </div>

        <div className="card">
          <div className="micro-label">4. Real-Time Booking &amp; Address Privacy Flow</div>
          <ol style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
            <li><strong>Public Discovery:</strong> Unapproved and public searches show ~1 km coarsened coordinates (2 decimal places) and hide street addresses and gate codes.</li>
            <li><strong>Booking Request:</strong> Driver selects vehicle, time slot, and submits request; host sees only driver name and vehicle compatibility needed to respond.</li>
            <li><strong>Approval Unlock:</strong> Exact street address, access instructions, and the 6-digit arrival code unlock only after host/instant approval.</li>
            <li><strong>Active Session &amp; Settlement:</strong> Check-in, before/after camera inspection, simulated kWh tracking, and Demo UPI/payout ledger updates run within the active booking lifecycle.</li>
          </ol>
        </div>

        <div className="card">
          <div className="micro-label">5. Security, Sharing &amp; International Transfers</div>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
            <li><strong>No Data Sales:</strong> NXTCharge never sells personal data and runs no third-party advertising trackers.</li>
            <li><strong>Authentication Security:</strong> Passwords use salted <code>scrypt</code> hashes; sessions use signed/hashed <code>HttpOnly</code>, <code>SameSite=Lax</code> cookies over HTTPS with origin CSRF checks.</li>
            <li><strong>Service Processors:</strong> Infrastructure relies on Vercel hosting, Supabase PostgreSQL/Storage, Google OAuth (if selected), and server-side Gemini/Groq APIs under standard data-protection safeguards.</li>
            <li><strong>Demo Modules Notice:</strong> Payments and identity verification checks are currently labelled <em>Demo</em>; no real card numbers or government ID registries are processed.</li>
          </ul>
        </div>
      </div>

      <div className="card-soft">
        <div className="micro-label">6. Your Global Privacy Rights &amp; Retention</div>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14, color: "var(--muted)", display: "flex", flexDirection: "column", gap: 6 }}>
          <li><strong>Access &amp; Correction:</strong> Review and update your profile, vehicles, and charger listings anytime from your portal Profile page.</li>
          <li><strong>Withdraw Consent:</strong> Revoke camera or GPS permissions anytime in browser settings, or disconnect Google sign-in access from your Google Account security settings.</li>
          <li><strong>Account Deletion:</strong> Delete your account and active sessions directly from your Profile settings (available when no charging session is active).</li>
          <li><strong>Regional Rights &amp; Contact:</strong> Residents of the EEA/UK (GDPR), California (CCPA/CPRA), India (DPDP Act), and other jurisdictions may exercise access, portability, deletion, or grievance rights via the Support page or by contacting Team EvolveX.</li>
        </ul>
      </div>
    </div>
  );
}
