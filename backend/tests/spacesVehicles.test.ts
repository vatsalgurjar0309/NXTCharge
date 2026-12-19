import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type DbChargerRow, type DbSpaceRow, serializeSpace } from "../src/lib/spaceSerializer.ts";
import { startTestApp, type TestHarness } from "./testDb.ts";

const APP_ORIGIN = "http://localhost:5173";

const SAMPLE_AVAILABILITY = {
  timezone: "Asia/Kolkata",
  instantBook: true,
  blackoutDates: ["2026-12-25"],
  weekly: {
    mon: { enabled: true, open: "06:00", close: "22:00" },
    tue: { enabled: true, open: "06:00", close: "22:00" },
    wed: { enabled: true, open: "06:00", close: "22:00" },
    thu: { enabled: true, open: "06:00", close: "22:00" },
    fri: { enabled: true, open: "06:00", close: "22:00" },
    sat: { enabled: true, open: "07:00", close: "21:00" },
    sun: { enabled: true, open: "07:00", close: "21:00" },
  },
};

function cookieFrom(res: Response): string {
  const match = (res.headers.get("set-cookie") || "").match(/nxt_session=([^;]+)/);
  if (!match) throw new Error("Missing nxt_session cookie");
  return `nxt_session=${match[1]}`;
}

describe("Spaces privacy serializer, Spaces/Vehicles/Enquiries/Admin routes", () => {
  let harness: TestHarness;

  beforeEach(async () => {
    harness = await startTestApp();
  });

  afterEach(async () => {
    await harness.close();
  });

  const req = (method: string, path: string, body?: unknown, cookie?: string) =>
    harness.fetchApi(path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        Origin: APP_ORIGIN,
        "X-NXTCharge": "1",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

  async function registerUser(role: "driver" | "host", email: string, name: string) {
    const res = await req("POST", "/api/auth/register", {
      name,
      role,
      email,
      password: "StrongPassword123!",
    });
    expect(res.status).toBe(201);
    const data = (await res.json()) as { user: { id: string } };
    return { id: data.user.id, cookie: cookieFrom(res) };
  }

  async function seedAdmin(email: string) {
    const reg = await registerUser("driver", email, "Platform Admin");
    await harness.db.updateUser(reg.id, { role: "admin" });
    return reg;
  }

  it("enforces privacy rules in serializeSpace across public, host, and approved driver views", () => {
    const homeSpace: DbSpaceRow = {
      id: "spc-home-privacy-1",
      host_id: "usr-host-1",
      name: "Secret Villa Driveway",
      type: "home",
      city: "Indore",
      area: "Vijay Nagar",
      address: "House 42, Hidden Lane, Vijay Nagar",
      lat: 22.753349,
      lng: 75.893712,
      amenities: '["CCTV"]',
      instructions: "Gate code 9944",
      availability: JSON.stringify(SAMPLE_AVAILABILITY),
      status: "approved",
      review_note: null,
      enabled: 1,
      instant_book: 1,
      created_at: "2026-12-19T00:00:00.000Z",
    };

    const charger: DbChargerRow = {
      id: "chg-1",
      space_id: homeSpace.id,
      name: "Porch AC",
      connector: "Type 2",
      kw: 7.4,
      price_paise: 1200,
      solar: 1,
      open_hour: 6,
      close_hour: 22,
      status: "approved",
      enabled: 1,
      created_at: "2026-12-19T00:00:00.000Z",
    };

    const pub = serializeSpace(homeSpace, [charger], { viewer: null });
    expect("address" in pub).toBe(false);
    expect("instructions" in pub).toBe(false);
    expect(pub.lat).not.toBe(22.75);

    const mallPub = serializeSpace({ ...homeSpace, id: "spc-mall-1", type: "mall" }, [charger], { viewer: null });
    expect(mallPub.lat).toBe(22.75);
    expect(mallPub.lng).toBe(75.89);

    const approvedView = serializeSpace(homeSpace, [charger], {
      viewer: {
        id: "usr-drv-9",
        role: "driver",
        name: "D",
        email: null,
        username: null,
        phone: null,
        avatar_url: null,
        auth_provider: "local",
        verified: false,
        verification_status: "unverified",
        suspended: false,
        city: "",
        created_at: "",
      },
      hasApprovedBooking: true,
    });
    expect(approvedView.address).toBe(homeSpace.address);
    expect(approvedView.instructions).toBe(homeSpace.instructions);
  });

  it("handles vehicles, host space submission, ChargeGhar setup enquiries, admin approval, and booking address unlock", async () => {
    const driver = await registerUser("driver", "drv@example.com", "Driver One");
    const host = await registerUser("host", "host@example.com", "Host One");
    const admin = await seedAdmin("admin@example.com");

    const badKw = await req("POST", "/api/vehicles", { name: "Tiny", connector: "Type 2", max_kw: 500 }, driver.cookie);
    expect(badKw.status).toBe(400);

    const vehRes = await req("POST", "/api/vehicles", { name: "Tiago EV", connector: "Type 2", max_kw: 7.2 }, driver.cookie);
    expect(vehRes.status).toBe(201);
    const vehicle = (await vehRes.json()) as { id: string };

    const createSpace = await req(
      "POST",
      "/api/host/spaces",
      {
        name: "Indore Green Villa Porch",
        type: "home",
        city: "Indore",
        area: "Palasia",
        address: "88 New Palasia Street, Near Tower, Indore 452001",
        lat: 22.724489,
        lng: 75.883912,
        amenities: ["Covered bay", "CCTV"],
        instructions: "Ring bell twice; wooden side gate.",
        availability: SAMPLE_AVAILABILITY,
      },
      host.cookie,
    );
    expect(createSpace.status).toBe(201);
    const space = (await createSpace.json()) as { id: string; status: string };
    expect(space.status).toBe("pending");

    const chgRes = await req(
      "POST",
      `/api/host/spaces/${space.id}/chargers`,
      { name: "Porch 7.4kW Solar", connector: "Type 2", kw: 7.4, price: 1200, solar: true, open_hour: 6, close_hour: 22 },
      host.cookie,
    );
    expect(chgRes.status).toBe(201);
    const { id: chargerId } = (await chgRes.json()) as { id: string };

    // Pending listing hidden
    expect(await (await harness.fetchApi("/api/spaces")).json()).toEqual([]);

    // Admin approves
    const approveRes = await req(
      "POST",
      `/api/admin/spaces/${space.id}/review`,
      { status: "approved", note: "Verified Indore pin." },
      admin.cookie,
    );
    expect(approveRes.status).toBe(200);

    const search = await harness.fetchApi("/api/spaces?city=indore&solarOnly=true");
    const found = (await search.json()) as Array<{ id: string; address?: string }>;
    expect(found).toHaveLength(1);
    expect("address" in found[0]).toBe(false);

    // Host submits ChargeGhar Setup Enquiry and admin refers partner
    const enqRes = await req(
      "POST",
      "/api/host/enquiries",
      {
        property_type: "independent_home",
        city: "Indore",
        area: "Vijay Nagar",
        parking_type: "Covered porch",
        sanctioned_load_kw: 7.5,
        preferred_charger: "7.4kW Type 2",
        permission_confirmed: true,
        contact_phone: "+919826012345",
      },
      host.cookie,
    );
    expect(enqRes.status).toBe(201);
    const enq = (await enqRes.json()) as { id: string };

    const reviewEnq = await req(
      "POST",
      `/api/admin/enquiries/${enq.id}/review`,
      {
        status: "partner_referred",
        partner_name: "MP EV Installers",
        assessment_note: "Site load sufficient for 7.4kW AC wallbox.",
      },
      admin.cookie,
    );
    expect(reviewEnq.status).toBe(200);

    // Driver books (instantBook=true -> approved -> address unlocked)
    const start = new Date(Date.now() + 86400000).toISOString();
    const end = new Date(Date.now() + 86400000 + 7200000).toISOString();
    const bkgRes = await req(
      "POST",
      "/api/bookings",
      { charger_id: chargerId, vehicle_id: vehicle.id, start_at: start, end_at: end },
      driver.cookie,
    );
    expect(bkgRes.status).toBe(201);

    const detail = (await (
      await harness.fetchApi(`/api/spaces/${space.id}`, { headers: { Cookie: driver.cookie } })
    ).json()) as { address?: string };
    expect(detail.address).toContain("88 New Palasia");
  });
});
