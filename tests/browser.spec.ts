import { test, expect } from "@playwright/test";

const url = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:5173";

async function login(page: any, email: string, password: string) {
  await page.goto(`${url}/login`);
  await page.getByLabel("Email address, username, or phone").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
}

test("discovery filters, mobile layout and booking round trip", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await login(page, "driver@demo.nxtcharge.in", "demo-driver-123");
  await expect(page).toHaveURL(/\/driver\/discover$/);
  await expect(page.locator(".charger-card")).toHaveCount(19);

  await page.getByLabel("Solar only").check();
  await expect(page.locator(".charger-card")).toHaveCount(13);
  await page.getByLabel("Solar only").uncheck();

  await page.getByLabel("City or search").fill("Indiranagar");
  await expect(page.locator(".charger-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Request booking" }).click();

  await expect(page).toHaveURL(/\/driver\/chargers\/chg-blr-1$/);
  await expect(
    page.getByText("The exact address and access details are shared after the host approves."),
  ).toBeVisible();

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Arrival · India Standard Time").fill(tomorrow + "T10:00");
  await page.getByLabel("Departure · India Standard Time").fill(tomorrow + "T12:00");
  await page.getByRole("button", { name: "Request booking" }).click();

  await expect(page).toHaveURL(/\/driver\/bookings$/);
  const approvedCard = page
    .locator(".booking-card")
    .filter({ hasText: "Indiranagar 100ft Roastery & Charge" });
  await expect(approvedCard).toHaveCount(1);
  await expect(approvedCard.locator("[data-shield-photo-slot]")).toHaveCount(1);
  await approvedCard.getByRole("button", { name: "Cancel booking", exact: true }).click();
  await expect(approvedCard.locator(".status.cancelled")).toHaveCount(1);

  await page.getByRole("button", { name: "Discover chargers" }).click();
  await expect(page).toHaveURL(/\/driver\/discover$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.locator(".sidebar").evaluate((e) => e.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("host submission persists and administrator approves it", async ({ page }) => {
  await login(page, "host@demo.nxtcharge.in", "demo-host-123");
  await expect(page).toHaveURL(/\/host$/);

  await page.getByRole("navigation").getByRole("button", { name: "My listings", exact: true }).click();
  await expect(page).toHaveURL(/\/host\/listings$/);

  await page.getByRole("button", { name: "Add a space" }).click();
  const name = "Test host " + Date.now();
  await page.getByLabel("Space name").fill(name);
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Neighborhood / area").fill("Test Bengaluru");
  await page
    .getByLabel("Private street address")
    .fill("Private address for automated test");
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Submit space" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: name })).toContainText(
    "pending",
  );

  await page.getByTitle("Sign out").click();
  await login(page, "admin@demo.nxtcharge.in", "demo-admin-123");
  await expect(page).toHaveURL(/\/admin$/);

  await page.getByRole("navigation").getByRole("button", { name: "Listing review", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/listings$/);

  const row = page.getByRole("row").filter({ hasText: name });
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(row).toContainText("approved");
  await row.getByRole("button", { name: "Reject", exact: true }).click();
  const rejectDialog = page.getByRole("dialog");
  await rejectDialog.getByLabel("Rejection reason (required)").fill("Missing arrival access photo.");
  await rejectDialog.getByRole("button", { name: "Confirm rejection" }).click();
  await expect(row).toContainText("rejected");
});

test("Public Home and Explore render MapLibre, filters, and 360px mobile layout", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).__NXTCHARGE_MAPS_MOCK__ = { mockTiles: true };
  });

  await page.goto(url);
  await expect(page.getByText("Seven types of charging spaces.")).toBeVisible();
  await expect(
    page.getByText("Before and after photos protect your charger; AI flags, a human decides."),
  ).toBeVisible();

  await page.goto(`${url}/explore`);
  await expect(page.locator(".india-map-shell .maplibregl-map").first()).toBeVisible();
  await expect(page.locator(".maplibregl-ctrl-attrib").first()).toContainText(
    "OpenFreeMap",
  );
  await page.getByRole("button", { name: "Reset to India" }).first().click();

  await page.locator("#exp-type").selectOption("cafe_restaurant");
  await expect(page.locator(".charger-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Request booking" }).first().click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto(`${url}/explore`);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByRole("button", { name: "Filters" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("driver uploads before and after photos and sees Shield AI result card with disclaimer", async ({
  page,
}) => {
  await login(page, "driver@demo.nxtcharge.in", "demo-driver-123");
  await expect(page).toHaveURL(/\/driver\/discover$/);

  await page
    .getByRole("navigation")
    .getByRole("button", { name: "My bookings", exact: true })
    .click();
  await expect(page).toHaveURL(/\/driver\/bookings$/);

  const beforeSlot = page.locator('[data-shield-photo-slot="bkg-108"]');
  await expect(beforeSlot).toContainText("Required: before photo");
  await page.locator("#before-photo-bkg-108").setInputFiles({
    name: "charger-before.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  const uploadBefore = beforeSlot.getByRole("button", { name: "Upload before photo" });
  await expect(uploadBefore).toBeEnabled();
  await uploadBefore.click();
  await expect(beforeSlot).toContainText("Before photo uploaded");

  const afterSlot = page.locator('[data-shield-photo-slot="bkg-109"]');
  await expect(afterSlot).toContainText("Required: after photo");
  await page.locator("#after-photo-bkg-109").setInputFiles({
    name: "charger-after.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  const uploadAfter = afterSlot.getByRole("button", { name: "Upload after photo" });
  await expect(uploadAfter).toBeEnabled();
  await uploadAfter.click();

  const resultCard = afterSlot.locator('[data-testid="ai-inspection-result"]');
  await expect(resultCard).toBeVisible();
  await expect(resultCard).toContainText(
    "AI flags are decision-support evidence, not proof of damage or fault. An administrator makes the final decision.",
  );
});

test("host submits a listing, admin approves it, it appears on /explore", async ({
  page,
}) => {
  await login(page, "host@demo.nxtcharge.in", "demo-host-123");
  await expect(page).toHaveURL(/\/host$/);

  await page
    .getByRole("navigation")
    .getByRole("button", { name: "My listings", exact: true })
    .click();
  await expect(page).toHaveURL(/\/host\/listings$/);

  await page.getByRole("button", { name: "Add a space" }).click();
  const listingName = "Explore Live Bay " + Date.now();
  await page.getByLabel("Space name").fill(listingName);
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Neighborhood / area").fill("HSR Layout");
  await page
    .getByLabel("Private street address")
    .fill("27th Main Road, Sector 1, HSR Layout, Bengaluru");
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Submit space" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByTitle("Sign out").click();
  await login(page, "admin@demo.nxtcharge.in", "demo-admin-123");
  await expect(page).toHaveURL(/\/admin$/);

  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Listing review", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/listings$/);

  const row = page.getByRole("row").filter({ hasText: listingName });
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(row).toContainText("approved");

  await page.goto(`${url}/explore`);
  await expect(page.locator(".charger-card").filter({ hasText: listingName })).toHaveCount(1);
});

test("Ask NXTCharge assistant answers charger listing question with link and enforces scope", async ({
  page,
}) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Ask NXTCharge" }).click();

  const dialog = page.getByRole("dialog", { name: "Ask NXTCharge help assistant" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Guidance only.");

  await dialog.getByLabel("Ask NXTCharge a question").fill("how do I list a charger");
  await dialog.getByRole("button", { name: "Send message" }).click();

  const reply = dialog.locator(".assistant-msg--assistant").first();
  await expect(reply).toContainText("Host");
  const linkBtn = reply.locator(".assistant-link-chip").first();
  await expect(linkBtn).toBeVisible();

  await dialog.getByLabel("Ask NXTCharge a question").fill("check live availability right now");
  await dialog.getByRole("button", { name: "Send message" }).click();
  const secondReply = dialog.locator(".assistant-msg--assistant").nth(1);
  await expect(secondReply).toContainText("I can't help with that here");
  await secondReply.getByRole("button", { name: "Contact NXTCharge Support" }).click();

  await expect(page).toHaveURL(/\/support$/);
  await expect(page.getByText("Contact support.")).toBeVisible();
});

test("full E2E happy path: register, list, admin approve, request, host approve, check-in, photos, result, admin decision", async ({
  page,
}) => {
  test.setTimeout(60000);
  const ts = Date.now();
  const hostEmail = `host.${ts}@demo.nxtcharge.in`;
  const driverEmail = `driver.${ts}@demo.nxtcharge.in`;
  const spaceName = `E2E Porch ${ts}`;
  const privateAddress = `Secret Gate 42, Indiranagar ${ts}`;

  await page.goto(`${url}/register/host`);
  await page.getByLabel("Full name").fill(`Host ${ts}`);
  await page.getByLabel("Email address").fill(hostEmail);
  await page.getByLabel("Password").fill("HostPass1234!");
  await page.getByRole("button", { name: "Create host account" }).click();
  await expect(page).toHaveURL(/\/host$/);

  await page.getByRole("navigation").getByRole("button", { name: "My listings", exact: true }).click();
  await page.getByRole("button", { name: "Add a space" }).click();
  await page.getByLabel("Space name").fill(spaceName);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Neighborhood / area").fill("Koramangala");
  await page.getByLabel("Private street address").fill(privateAddress);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Submit space" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByTitle("Sign out").click();
  await login(page, "admin@demo.nxtcharge.in", "demo-admin-123");
  await page.getByRole("navigation").getByRole("button", { name: "Listing review", exact: true }).click();
  const adminRow = page.getByRole("row").filter({ hasText: spaceName });
  await adminRow.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(adminRow).toContainText("approved");

  await page.getByTitle("Sign out").click();
  await page.goto(`${url}/register/driver`);
  await page.getByLabel("Full name").fill(`Driver ${ts}`);
  await page.getByLabel("Email address").fill(driverEmail);
  await page.getByLabel("Password").fill("DriverPass1234!");
  await page.getByRole("button", { name: "Create driver account" }).click();
  await expect(page).toHaveURL(/\/driver\/discover$/);

  await page.getByRole("navigation").getByRole("button", { name: "My garage", exact: true }).click();
  await page.getByRole("button", { name: "Add vehicle" }).first().click();
  await page.getByLabel("Vehicle name").fill("Nexon E2E");
  await page.getByRole("button", { name: "Save vehicle" }).click();
  await expect(page.getByText("Nexon E2E")).toBeVisible();

  await page.getByRole("navigation").getByRole("button", { name: "Discover chargers", exact: true }).click();
  await page.getByLabel("City or search").fill(spaceName);
  await expect(page.locator(".charger-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Request booking" }).click();

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Arrival · India Standard Time").fill(tomorrow + "T10:00");
  await page.getByLabel("Departure · India Standard Time").fill(tomorrow + "T12:00");
  await page.getByRole("button", { name: "Request booking" }).click();

  await expect(page).toHaveURL(/\/driver\/bookings$/);
  const driverCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await expect(driverCard).toContainText("requested");
  await expect(driverCard).not.toContainText(privateAddress);

  await page.getByTitle("Sign out").click();
  await login(page, hostEmail, "HostPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "Booking requests", exact: true }).click();
  const hostReqCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await hostReqCard.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(hostReqCard).toHaveCount(0);

  await page.getByTitle("Sign out").click();
  await login(page, driverEmail, "DriverPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "My bookings", exact: true }).click();
  const approvedDriverCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await expect(approvedDriverCard).toContainText("approved");
  await expect(approvedDriverCard).toContainText(privateAddress);
  const accessCode = (await approvedDriverCard.locator(".access-code strong").innerText()).trim();

  await page.getByTitle("Sign out").click();
  await login(page, hostEmail, "HostPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "Booking requests", exact: true }).click();
  await page.getByRole("tab", { name: /Upcoming/i }).click();
  const hostUpcomingCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await hostUpcomingCard.getByLabel("Driver arrival code (6 digits)").fill(accessCode);
  await hostUpcomingCard.getByRole("button", { name: "Check-in" }).click();
  await expect(page.getByRole("tab", { name: /Active \(1\)/i })).toBeVisible();

  await page.getByTitle("Sign out").click();
  await login(page, driverEmail, "DriverPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "My bookings", exact: true }).click();
  const checkedInCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await checkedInCard.locator('input[type="file"]').setInputFiles({
    name: "e2e-before.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  await checkedInCard.getByRole("button", { name: "Upload before photo" }).click();
  await expect(checkedInCard).toContainText("Before photo uploaded");

  await page.getByTitle("Sign out").click();
  await login(page, hostEmail, "HostPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "Booking requests", exact: true }).click();
  await page.getByRole("tab", { name: /Active/i }).click();
  const hostActiveCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await hostActiveCard.getByLabel("Opening meter reading (kWh)").fill("100");
  await hostActiveCard.getByRole("button", { name: "Start session" }).click();
  await expect(hostActiveCard).toContainText("charging");
  await hostActiveCard.getByLabel("Closing meter reading (kWh)").fill("110");
  await hostActiveCard.getByRole("button", { name: "Finish session" }).click();
  await expect(page.getByRole("tab", { name: /Past \(1\)/i })).toBeVisible();

  await page.getByTitle("Sign out").click();
  await login(page, driverEmail, "DriverPass1234!");
  await page.getByRole("navigation").getByRole("button", { name: "My bookings", exact: true }).click();
  const completedCard = page.locator(".booking-card").filter({ hasText: spaceName });
  await completedCard.locator('input[type="file"]').setInputFiles({
    name: "e2e-after.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  await completedCard.getByRole("button", { name: "Upload after photo" }).click();
  await expect(completedCard.locator('[data-testid="ai-inspection-result"]')).toBeVisible();

  await page.getByTitle("Sign out").click();
  await login(page, "admin@demo.nxtcharge.in", "demo-admin-123");
  await page.getByRole("navigation").getByRole("button", { name: "Disputes", exact: true }).click();
  const caseRow = page.getByRole("row").filter({ hasText: spaceName }).first();
  await caseRow.getByRole("button", { name: "Open case" }).click();
  const caseDialog = page.getByRole("dialog", { name: "Shield AI case review" });
  await caseDialog.getByLabel("Admin decision").selectOption("approved");
  await caseDialog
    .getByLabel("Administrator decision note (required)")
    .fill("Verified before/after photos clear; no fault.");
  await caseDialog.getByRole("button", { name: "Record admin decision" }).click();
  await expect(caseRow).toContainText("approved");
});

test("all portals render without horizontal overflow at 360px, 768px, and 1440px", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).__NXTCHARGE_MAPS_MOCK__ = { mockTiles: true };
  });

  const widths = [360, 768, 1440];
  const checkRoutes = async (routes: string[]) => {
    for (const r of routes) {
      await page.goto(`${url}${r}`);
      for (const w of widths) {
        await page.setViewportSize({ width: w, height: 800 });
        await expect
          .poll(() =>
            page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          )
          .toBe(true);
      }
    }
  };

  await checkRoutes(["/", "/explore", "/safety", "/support", "/login"]);

  await login(page, "driver@demo.nxtcharge.in", "demo-driver-123");
  await expect(page).toHaveURL(/\/driver\/discover$/);
  await checkRoutes(["/driver/discover", "/driver/bookings", "/driver/disputes", "/driver/profile"]);

  await page.getByTitle("Sign out").click();
  await login(page, "host@demo.nxtcharge.in", "demo-host-123");
  await expect(page).toHaveURL(/\/host$/);
  await checkRoutes(["/host", "/host/listings", "/host/requests", "/host/disputes", "/host/profile"]);

  await page.getByTitle("Sign out").click();
  await login(page, "admin@demo.nxtcharge.in", "demo-admin-123");
  await expect(page).toHaveURL(/\/admin$/);
  await checkRoutes(["/admin", "/admin/listings", "/admin/verifications", "/admin/disputes", "/admin/users", "/admin/audit", "/admin/profile"]);
});

test("Google signup buttons, auth_error cleanup, /safety, /profile, and multi-charger space photos", async ({
  page,
}) => {
  await page.goto(`${url}/login?auth_error=access_denied`);
  await expect(page.getByText("Google sign-in was cancelled.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "Dismiss error" }).click();

  await page.goto(`${url}/register/driver`);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await page.goto(`${url}/register/host`);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();

  await page.goto(`${url}/safety`);
  await expect(page.getByText("Safety & AI transparency.")).toBeVisible();
  await expect(page.getByText("Not an electrical installation contractor")).toBeVisible();

  await login(page, "driver@demo.nxtcharge.in", "demo-driver-123");
  await page.getByRole("navigation").getByRole("button", { name: "Profile", exact: true }).click();
  await expect(page).toHaveURL(/\/driver\/profile$/);
  await page.getByLabel("Phone number (+91)").fill("9826012345");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByLabel("Phone number (+91)")).toHaveValue("+919826012345");

  await page.getByTitle("Sign out").click();
  await login(page, "host@demo.nxtcharge.in", "demo-host-123");
  await page.getByRole("navigation").getByRole("button", { name: "My listings", exact: true }).click();
  await page.getByRole("button", { name: "Add a space" }).click();

  const dialog = page.getByRole("dialog", { name: "Add a space" });
  const multiName = "Multi Bay " + Date.now();
  await dialog.getByLabel("Space name").fill(multiName);
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "space-bay.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  await expect(dialog.getByText("Add photos (1/5)")).toBeVisible();
  await dialog.getByRole("button", { name: "Next" }).click();

  await dialog.getByLabel("Neighborhood / area").fill("Bandra");
  await dialog.getByLabel("Private street address").fill("14 Hill Road, Bandra West, Mumbai");
  await dialog.getByRole("button", { name: "Next" }).click();

  await dialog.getByRole("button", { name: "Add another charger" }).click();
  await expect(dialog.getByText("Charger #2")).toBeVisible();
  await dialog.getByRole("button", { name: "Next" }).click();
  await dialog.getByRole("button", { name: "Next" }).click();
  await dialog.getByRole("button", { name: "Submit space" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: multiName })).toContainText("kW");
});
