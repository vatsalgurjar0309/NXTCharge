import type {
  AuditEntry,
  Booking,
  Dispute,
  Inspection,
  Notification,
  Payment,
  Review,
  SetupEnquiry,
  SpaceDetail,
  SupportTicket,
  User,
  Vehicle,
  VerificationRequest,
} from "../../types";

export interface MockState {
  currentUserId: string | null;
  users: User[];
  vehicles: Vehicle[];
  spaces: SpaceDetail[];
  bookings: Booking[];
  payments: Payment[];
  reviews: Review[];
  inspections: Inspection[];
  disputes: Dispute[];
  verifications: VerificationRequest[];
  enquiries: SetupEnquiry[];
  notifications: Notification[];
  audit: AuditEntry[];
  support: SupportTicket[];
}

const KEY = "chargeghar_mock_state_v1";

export function loadMockState(initial: () => MockState): MockState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as MockState;
  } catch {
    // ignore storage errors
  }
  const fresh = initial();
  saveMockState(fresh);
  return fresh;
}

export function saveMockState(state: MockState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
