-- ChargeGhar / NXTCharge Supabase PostgreSQL Schema
-- Apply in Supabase SQL Editor or via Supabase CLI migrations

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  username TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  avatar_url TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'google')),
  role TEXT NOT NULL CHECK (role IN ('driver', 'host', 'admin')),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    verification_status IN ('unverified', 'pending', 'verified', 'rejected')
  ),
  suspended INTEGER NOT NULL DEFAULT 0 CHECK (suspended IN (0, 1)),
  city TEXT NOT NULL DEFAULT 'Indore',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('driver', 'host')),
  verifier TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (
    purpose IN ('inspection_before', 'inspection_after', 'dispute_evidence', 'kyc_demo', 'space_photo', 'avatar')
  ),
  storage_key TEXT NOT NULL UNIQUE,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  connector TEXT NOT NULL CHECK (connector IN ('Type 2', 'CCS2', 'Bharat AC', 'CHAdeMO', '3-pin')),
  max_kw DOUBLE PRECISION NOT NULL CHECK (max_kw > 0),
  registration_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (
    type IN ('home', 'mall', 'cafe_restaurant', 'hotel', 'office', 'parking_lot', 'society')
  ),
  city TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  pin_code TEXT,
  contact_phone TEXT,
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  instructions TEXT NOT NULL DEFAULT '',
  availability JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  review_note TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  instant_book INTEGER NOT NULL DEFAULT 0 CHECK (instant_book IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chargers (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  connector TEXT NOT NULL CHECK (connector IN ('Type 2', 'CCS2', 'Bharat AC', 'CHAdeMO', '3-pin')),
  kw DOUBLE PRECISION NOT NULL CHECK (kw > 0),
  price_paise INTEGER NOT NULL CHECK (price_paise > 0),
  solar INTEGER NOT NULL DEFAULT 0 CHECK (solar IN (0, 1)),
  open_hour INTEGER NOT NULL DEFAULT 6 CHECK (open_hour >= 0 AND open_hour <= 22),
  close_hour INTEGER NOT NULL DEFAULT 22 CHECK (close_hour >= 1 AND close_hour <= 23),
  instructions TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS setup_enquiries (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_type TEXT NOT NULL CHECK (
    property_type IN ('independent_home', 'apartment_society', 'commercial_parking', 'office_campus')
  ),
  city TEXT NOT NULL,
  area TEXT NOT NULL,
  parking_type TEXT NOT NULL,
  sanctioned_load_kw DOUBLE PRECISION NOT NULL CHECK (sanctioned_load_kw > 0),
  preferred_charger TEXT NOT NULL CHECK (preferred_charger IN ('3.3kW AC', '7.4kW Type 2', '22kW Type 2', '30kW+ DC')),
  permission_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (permission_confirmed IN (0, 1)),
  contact_phone TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN ('submitted', 'under_assessment', 'partner_referred', 'ready_to_list', 'closed')
  ),
  partner_name TEXT,
  assessment_note TEXT,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  charger_id TEXT NOT NULL REFERENCES chargers(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  vehicle_name TEXT,
  status TEXT NOT NULL CHECK (
    status IN ('requested', 'approved', 'declined', 'checked_in', 'charging', 'completed', 'cancelled')
  ),
  access_code TEXT,
  host_note TEXT,
  driver_note TEXT,
  decline_reason TEXT,
  rate_paise_per_kwh INTEGER NOT NULL CHECK (rate_paise_per_kwh > 0),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS charging_sessions (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  charger_id TEXT NOT NULL REFERENCES chargers(id) ON DELETE CASCADE,
  opening_reading DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (opening_reading >= 0),
  closing_reading DOUBLE PRECISION,
  energy_kwh DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (energy_kwh >= 0),
  cost_paise INTEGER NOT NULL DEFAULT 0 CHECK (cost_paise >= 0),
  source TEXT NOT NULL DEFAULT 'simulated' CHECK (source IN ('simulated', 'metered')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS meter_log (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES charging_sessions(id) ON DELETE CASCADE,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  recorded_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reading_kwh DOUBLE PRECISION NOT NULL CHECK (reading_kwh >= 0),
  kind TEXT NOT NULL CHECK (kind IN ('open', 'interval', 'close')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  platform_fee_paise INTEGER NOT NULL CHECK (platform_fee_paise >= 0),
  host_payout_paise INTEGER NOT NULL CHECK (host_payout_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  method TEXT NOT NULL CHECK (method IN ('upi', 'card', 'netbanking', 'wallet')),
  upi_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'authorized', 'captured', 'refunded', 'failed')),
  demo INTEGER NOT NULL DEFAULT 1 CHECK (demo = 1),
  reference TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  charger_id TEXT NOT NULL REFERENCES chargers(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  host_reply TEXT,
  host_replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inspections (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  charger_id TEXT NOT NULL REFERENCES chargers(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  before_image_url TEXT,
  after_image_url TEXT,
  ai_status TEXT NOT NULL CHECK (ai_status IN ('clear', 'flagged', 'uncertain')),
  confidence DOUBLE PRECISION NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  summary TEXT NOT NULL,
  issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_decision TEXT NOT NULL DEFAULT 'pending' CHECK (
    admin_decision IN ('pending', 'approved', 'rejected', 'escalated')
  ),
  admin_note TEXT,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS disputes (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  charger_id TEXT NOT NULL REFERENCES chargers(id) ON DELETE CASCADE,
  raised_by_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
  inspection_id TEXT REFERENCES inspections(id) ON DELETE SET NULL,
  evidence_url TEXT,
  resolution_note TEXT,
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS verification_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (
    document_type IN ('aadhaar_masked', 'pan', 'driving_license', 'electricity_bill', 'society_noc')
  ),
  last4 TEXT NOT NULL,
  document_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  reviewer_note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN ('booking', 'payment', 'inspection', 'review', 'verification', 'dispute', 'enquiry', 'system')
  ),
  title TEXT,
  message TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0 CHECK (read IN (0, 1)),
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  topic TEXT NOT NULL CHECK (topic IN ('booking', 'host_listing', 'shield_ai', 'account', 'setup_enquiry', 'other')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  ts BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bookings_charger_time_status
  ON bookings (charger_id, start_at, end_at, status);
CREATE INDEX IF NOT EXISTS idx_bookings_driver_created
  ON bookings (driver_id, created_at);
CREATE INDEX IF NOT EXISTS idx_spaces_city_status
  ON spaces (city, status, enabled);
CREATE INDEX IF NOT EXISTS idx_spaces_host
  ON spaces (host_id);
CREATE INDEX IF NOT EXISTS idx_chargers_space_status
  ON chargers (space_id, status, enabled);
CREATE INDEX IF NOT EXISTS idx_enquiries_host
  ON setup_enquiries (host_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user
  ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_created
  ON audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limits_key_ts
  ON rate_limits (key, ts);

-- Provision private storage bucket for Shield AI, space photos, avatars & demo KYC
INSERT INTO storage.buckets (id, name, public)
VALUES ('nxtcharge-files', 'nxtcharge-files', false)
ON CONFLICT (id) DO NOTHING;
