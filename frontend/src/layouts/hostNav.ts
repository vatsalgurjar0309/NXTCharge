import type { NavItem } from "./driverNav";

export const hostNav: NavItem[] = [
  { label: "Overview", to: "/host", icon: "home" },
  { label: "My listings", to: "/host/listings", icon: "zap" },
  { label: "Booking requests", to: "/host/requests", icon: "calendar" },
  { label: "Earnings", to: "/host/earnings", icon: "wallet" },
  { label: "Secure access", to: "/host/access", icon: "shield" },
  { label: "Disputes", to: "/host/disputes", icon: "alert" },
  { label: "Profile", to: "/host/profile", icon: "user" },
];
