import type { NavItem } from "./driverNav";

export const adminNav: NavItem[] = [
  { label: "Overview", to: "/admin", icon: "home" },
  { label: "Listing review", to: "/admin/listings", icon: "zap" },
  { label: "Verifications", to: "/admin/verifications", icon: "shield" },
  { label: "Disputes", to: "/admin/disputes", icon: "alert" },
  { label: "Users", to: "/admin/users", icon: "users" },
  { label: "Audit log", to: "/admin/audit", icon: "file" },
  { label: "Profile", to: "/admin/profile", icon: "user" },
];
