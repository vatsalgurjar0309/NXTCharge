import { useNavigate } from "react-router-dom";
import ChargerExplorerView from "../../components/ChargerExplorerView";

export default function Discover() {
  const navigate = useNavigate();

  return (
    <ChargerExplorerView
      showHero
      onRequestBooking={(charger) => navigate(`/driver/chargers/${charger.id}`)}
    />
  );
}
