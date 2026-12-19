import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import RequireRole from "./auth/RequireRole";
import AssistantWidget from "./components/AssistantWidget";
import { adminNav } from "./layouts/adminNav";
import { driverNav } from "./layouts/driverNav";
import { hostNav } from "./layouts/hostNav";
import PortalLayout from "./layouts/PortalLayout";
import PublicLayout from "./layouts/PublicLayout";

const Home = lazy(() => import("./pages/public/Home"));
const Explore = lazy(() => import("./pages/public/Explore"));
const Safety = lazy(() => import("./pages/public/Safety"));
const Support = lazy(() => import("./pages/public/Support"));
const Privacy = lazy(() => import("./pages/public/Privacy"));
const Login = lazy(() => import("./pages/public/Login"));
const RegisterDriver = lazy(() => import("./pages/public/RegisterDriver"));
const RegisterHost = lazy(() => import("./pages/public/RegisterHost"));
const CompleteProfile = lazy(() => import("./pages/public/CompleteProfile"));

const Discover = lazy(() => import("./pages/driver/Discover"));
const ChargerDetail = lazy(() => import("./pages/driver/ChargerDetail"));
const MyBookings = lazy(() => import("./pages/driver/MyBookings"));
const MyGarage = lazy(() => import("./pages/driver/MyGarage"));
const DriverSecureAccess = lazy(() => import("./pages/driver/SecureAccess"));
const DriverDisputes = lazy(() => import("./pages/driver/Disputes"));
const EnergyInsights = lazy(() => import("./pages/driver/EnergyInsights"));
const Notifications = lazy(() => import("./pages/driver/Notifications"));
const DriverProfile = lazy(() => import("./pages/driver/Profile"));

const HostDashboard = lazy(() => import("./pages/host/Dashboard"));
const HostListings = lazy(() => import("./pages/host/Listings"));
const HostBookingRequests = lazy(() => import("./pages/host/BookingRequests"));
const HostEarnings = lazy(() => import("./pages/host/Earnings"));
const HostSecureAccess = lazy(() => import("./pages/host/SecureAccess"));
const HostDisputes = lazy(() => import("./pages/host/Disputes"));
const HostProfile = lazy(() => import("./pages/host/Profile"));

const AdminOverview = lazy(() => import("./pages/admin/Overview"));
const ListingReview = lazy(() => import("./pages/admin/ListingReview"));
const Verifications = lazy(() => import("./pages/admin/Verifications"));
const AdminDisputes = lazy(() => import("./pages/admin/Disputes"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AuditLog = lazy(() => import("./pages/admin/AuditLog"));
const AdminProfile = lazy(() => import("./pages/admin/Profile"));

export default function App() {
  return (
    <>
      <Suspense fallback={<main><div className="empty">Loading…</div></main>}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/safety" element={<Safety />} />
            <Route path="/support" element={<Support />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register/driver" element={<RegisterDriver />} />
            <Route path="/register/host" element={<RegisterHost />} />
            <Route path="/complete-profile" element={<CompleteProfile />} />
          </Route>

          <Route element={<RequireRole allowed={["driver"]} />}>
            <Route path="/driver" element={<PortalLayout nav={driverNav} />}>
              <Route index element={<Navigate to="/driver/discover" replace />} />
              <Route path="discover" element={<Discover />} />
              <Route path="chargers/:id" element={<ChargerDetail />} />
              <Route path="bookings" element={<MyBookings />} />
              <Route path="garage" element={<MyGarage />} />
              <Route path="access" element={<DriverSecureAccess />} />
              <Route path="disputes" element={<DriverDisputes />} />
              <Route path="impact" element={<EnergyInsights />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<DriverProfile />} />
            </Route>
          </Route>

          <Route element={<RequireRole allowed={["host"]} />}>
            <Route path="/host" element={<PortalLayout nav={hostNav} />}>
              <Route index element={<HostDashboard />} />
              <Route path="listings" element={<HostListings />} />
              <Route path="requests" element={<HostBookingRequests />} />
              <Route path="earnings" element={<HostEarnings />} />
              <Route path="access" element={<HostSecureAccess />} />
              <Route path="disputes" element={<HostDisputes />} />
              <Route path="profile" element={<HostProfile />} />
            </Route>
          </Route>

          <Route element={<RequireRole allowed={["admin"]} />}>
            <Route path="/admin" element={<PortalLayout nav={adminNav} />}>
              <Route index element={<AdminOverview />} />
              <Route path="listings" element={<ListingReview />} />
              <Route path="verifications" element={<Verifications />} />
              <Route path="disputes" element={<AdminDisputes />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="audit" element={<AuditLog />} />
              <Route path="profile" element={<AdminProfile />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <AssistantWidget />
    </>
  );
}
