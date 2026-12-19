import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import ChargerExplorerView from "../../components/ChargerExplorerView";
import PageHeading from "../../components/PageHeading";

export default function Explore() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialQuery = params.get("q") || "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeading
        eyebrow="Public Discovery"
        title="Explore charging hubs across India"
        subtitle="Public pins show approximate neighborhood coordinates. Exact residential addresses unlock only after a host approves your booking."
      />
      <ChargerExplorerView
        initialQuery={initialQuery}
        onRequestBooking={(charger) => {
          if (user?.role === "driver") {
            navigate(`/driver/chargers/${charger.id}`);
          } else {
            navigate("/login");
          }
        }}
      />
    </div>
  );
}
