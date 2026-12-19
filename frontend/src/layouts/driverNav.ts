export interface NavItem {
  label: string;
  to: string;
  icon: string;
}

export const driverNav: NavItem[] = [
  { label: "Discover chargers", to: "/driver/discover", icon: "compass" },
  { label: "My bookings", to: "/driver/bookings", icon: "calendar" },
  { label: "My garage", to: "/driver/garage", icon: "car" },
  { label: "Secure access", to: "/driver/access", icon: "shield" },
  { label: "Disputes", to: "/driver/disputes", icon: "alert" },
  { label: "Energy & impact", to: "/driver/impact", icon: "leaf" },
  { label: "Notifications", to: "/driver/notifications", icon: "bell" },
  { label: "Profile", to: "/driver/profile", icon: "user" },
];
