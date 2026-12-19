-- Local development seed data ONLY. Never run against production D1.
-- Apply with: npx wrangler d1 execute nxtcharge-db --local --file=scripts/seed-dev.sql

INSERT OR IGNORE INTO users (
  id, name, email, username, phone, auth_provider, role, verification_status, suspended, city, created_at
) VALUES
  ('usr-drv-1', 'Aarav Sharma (Demo)', 'driver@demo.nxtcharge.in', 'demo_driver', '+919826012345', 'local', 'driver', 'verified', 0, 'Indore', '2026-09-12T08:15:00.000Z'),
  ('usr-hst-ind', 'Raghavendra Joshi (Demo)', 'host@demo.nxtcharge.in', 'demo_host_indore', '+919826554321', 'local', 'host', 'verified', 0, 'Indore', '2026-08-20T06:00:00.000Z'),
  ('usr-hst-blr', 'Karthik Rao (Demo)', 'karthik.demo@nxtcharge.in', 'karthik_blr', '+919880112299', 'local', 'host', 'verified', 0, 'Bengaluru', '2026-09-05T07:45:00.000Z');

INSERT OR IGNORE INTO vehicles (
  id, user_id, name, connector, max_kw, registration_number, created_at
) VALUES
  ('veh-1', 'usr-drv-1', 'Tata Nexon EV Max (Demo)', 'Type 2', 7.2, 'MP-09-EV-2026', '2026-09-12T08:20:00.000Z'),
  ('veh-2', 'usr-drv-1', 'Tata Curvv EV (Demo)', 'CCS2', 60.0, 'MP-09-EV-4410', '2026-09-12T08:21:00.000Z');

INSERT OR IGNORE INTO spaces (
  id, host_id, name, type, city, area, address, lat, lng, amenities, instructions, availability, status, enabled, instant_book, created_at
) VALUES
  (
    'spc-ind-1',
    'usr-hst-ind',
    'Vijay Nagar Solar Villa Porch (Demo)',
    'home',
    'Indore',
    'Vijay Nagar',
    '42 Scheme No. 54, Vijay Nagar, Indore, MP 452010',
    22.7533,
    75.8937,
    '["Covered porch","Rooftop solar","CCTV","Drinking water"]',
    'Ring bell at teak gate; park beside the tulsi planter.',
    '{"timezone":"Asia/Kolkata","weekly":{"mon":{"enabled":true,"open":"06:00","close":"22:00"},"tue":{"enabled":true,"open":"06:00","close":"22:00"},"wed":{"enabled":true,"open":"06:00","close":"22:00"},"thu":{"enabled":true,"open":"06:00","close":"22:00"},"fri":{"enabled":true,"open":"06:00","close":"22:00"},"sat":{"enabled":true,"open":"06:00","close":"22:00"},"sun":{"enabled":true,"open":"06:00","close":"22:00"}},"blackoutDates":["2026-12-25"],"instantBook":false}',
    'approved',
    1,
    0,
    '2026-09-01T04:00:00.000Z'
  ),
  (
    'spc-blr-1',
    'usr-hst-blr',
    'Indiranagar 100ft Roastery & Charge (Demo)',
    'cafe_restaurant',
    'Bengaluru',
    'Indiranagar',
    '742 100 Feet Road, HAL 2nd Stage, Bengaluru 560038',
    12.9784,
    77.6408,
    '["Filter coffee","Wi-Fi","Outdoor patio","CCTV"]',
    'Side lane off 12th Main; ring buzzer at espresso counter.',
    '{"timezone":"Asia/Kolkata","weekly":{"mon":{"enabled":true,"open":"07:00","close":"23:00"},"tue":{"enabled":true,"open":"07:00","close":"23:00"},"wed":{"enabled":true,"open":"07:00","close":"23:00"},"thu":{"enabled":true,"open":"07:00","close":"23:00"},"fri":{"enabled":true,"open":"07:00","close":"23:00"},"sat":{"enabled":true,"open":"07:00","close":"23:00"},"sun":{"enabled":true,"open":"07:00","close":"23:00"}},"blackoutDates":[],"instantBook":true}',
    'approved',
    1,
    1,
    '2026-09-06T04:00:00.000Z'
  );

INSERT OR IGNORE INTO chargers (
  id, space_id, name, connector, kw, price_paise, solar, open_hour, close_hour, status, enabled, created_at
) VALUES
  ('chg-ind-1', 'spc-ind-1', 'Vijay Nagar Solar Villa Porch (Demo)', 'Type 2', 7.4, 1100, 1, 6, 22, 'approved', 1, '2026-09-01T04:05:00.000Z'),
  ('chg-blr-1', 'spc-blr-1', 'Indiranagar 100ft Roastery & Charge (Demo)', 'Type 2', 22.0, 1400, 0, 7, 23, 'approved', 1, '2026-09-06T04:05:00.000Z');

INSERT OR IGNORE INTO bookings (
  id, driver_id, charger_id, space_id, vehicle_id, status, rate_paise_per_kwh, start_at, end_at, created_at, updated_at
) VALUES
  ('bkg-101', 'usr-drv-1', 'chg-ind-1', 'spc-ind-1', 'veh-1', 'completed', 1100, '2026-12-15T04:30:00.000Z', '2026-12-15T07:30:00.000Z', '2026-12-14T15:00:00.000Z', '2026-12-15T07:20:00.000Z');

INSERT OR IGNORE INTO charging_sessions (
  id, booking_id, charger_id, opening_reading, closing_reading, energy_kwh, cost_paise, source, started_at, ended_at
) VALUES
  ('ses-101', 'bkg-101', 'chg-ind-1', 100.0, 118.4, 18.4, 20240, 'metered', '2026-12-15T04:35:00.000Z', '2026-12-15T07:20:00.000Z');

INSERT OR IGNORE INTO payments (
  id, booking_id, user_id, host_id, amount_paise, platform_fee_paise, host_payout_paise, currency, method, upi_id, status, demo, reference, created_at, settled_at
) VALUES
  ('pay-101', 'bkg-101', 'usr-drv-1', 'usr-hst-ind', 20240, 2024, 18216, 'INR', 'upi', 'aarav@okicici', 'captured', 1, 'NXTC-DEMO-0101', '2026-12-15T07:22:00.000Z', '2026-12-15T07:22:05.000Z');

INSERT OR IGNORE INTO reviews (
  id, booking_id, charger_id, space_id, user_id, rating, comment, tags, host_reply, host_replied_at, created_at
) VALUES
  ('rev-1', 'bkg-101', 'chg-ind-1', 'spc-ind-1', 'usr-drv-1', 5, 'Smooth arrival and rooftop solar charging in Vijay Nagar (Demo).', '["Solar verified","Clean bay","Helpful host"]', 'Thank you Aarav! Happy to host your Nexon EV anytime.', '2026-12-15T09:40:00.000Z', '2026-12-15T08:00:00.000Z');
