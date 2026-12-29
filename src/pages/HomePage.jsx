import { Link } from "react-router-dom";
import { Bot, PlusCircle, Search, ShieldAlert } from "lucide-react";
import { useAuth } from "../context/auth";
import { useLive } from "../hooks/useLive";
import { useNow } from "../hooks/useMisc";
import { joinedRidesQuery, recentRidesQuery } from "../services/rides";
import { hasDeparted, rideStatus } from "../utils/booking";
import { searchRides } from "../utils/search";
import { toDate, dateTime } from "../utils/format";
import { errorMessage } from "../utils/errors";
import RideCard from "../components/RideCard";
import { Empty, ErrorState, Spinner } from "../components/ui";

export default function HomePage() {
  const { user, displayName } = useAuth();
  const now = useNow(60000);
  const feed = useLive("rides:recent", recentRidesQuery);
  const mine = useLive(`rides:joined:${user.uid}`, () => joinedRidesQuery(user.uid));
  const at = (r) => toDate(r.departureAt)?.getTime() ?? Infinity;
  const upcoming = (mine.data || []).filter((r) => rideStatus(r) === "started" || (rideStatus(r) === "open" && !hasDeparted(r, now))).sort((a, b) => at(a) - at(b));
  const open = searchRides(feed.data || [], { sort: "time" }, now).slice(0, 8);
  // In-app reminder computed on the device (scheduled push needs a server).
  const soon = upcoming.find((r) => at(r) - now < 2 * 3600e3 && at(r) - now > -15 * 60e3);

  return (
    <div className="page">
      <section className="hero">
        <h1>Hi {displayName.split(" ")[0]}, where to?</h1>
        <p>Pool an auto, cab or bus trip and split the fare.</p>
        <div className="quick">
          <Link to="/find"><Search size={20} />Find a ride</Link>
          <Link to="/post"><PlusCircle size={20} />Post a ride</Link>
          <Link to="/assistant"><Bot size={20} />Ask assistant</Link>
          <Link to="/safety"><ShieldAlert size={20} />Safety</Link>
        </div>
      </section>
      {soon && <Link to={`/ride/${soon.id}`} className="alert alert-warning">Reminder: your ride to {soon.dropHub} leaves {dateTime(soon.departureAt)}.</Link>}
      {upcoming.length > 0 && <section><h2>Your upcoming rides</h2><div className="grid">{upcoming.slice(0, 4).map((r) => <RideCard key={r.id} ride={r} />)}</div></section>}
      <section>
        <div className="row between"><h2>Leaving soon</h2><Link to="/find" className="btn-link">See all</Link></div>
        {feed.loading ? <Spinner /> : feed.error ? <ErrorState message={errorMessage(feed.error)} /> : open.length === 0
          ? <Empty title="No open rides yet"><Link to="/post" className="btn btn-primary">Post the first ride</Link></Empty>
          : <div className="grid">{open.map(({ ride }) => <RideCard key={ride.id} ride={ride} />)}</div>}
      </section>
    </div>
  );
}
