import { useState } from "react";
import RideCard from "../components/RideCard";
import { Empty, PageHeader, Spinner, Status, Tabs } from "../components/ui";
import { Link } from "react-router-dom";
import { useAuth } from "../context/auth";
import { useLive } from "../hooks/useLive";
import { useNow } from "../hooks/useMisc";
import { hostedRidesQuery, joinedRidesQuery, myRequestsQuery, requestedRidesQuery } from "../services/rides";
import { hasDeparted, rideStatus } from "../utils/booking";
import { toDate, dateTime } from "../utils/format";

export default function MyRidesPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("upcoming");
  const now = useNow(60000);
  const hosted = useLive(`rides:hosted:${user.uid}`, () => hostedRidesQuery(user.uid));
  const joined = useLive(`rides:joined:${user.uid}`, () => joinedRidesQuery(user.uid));
  const requested = useLive(`rides:requested:${user.uid}`, () => requestedRidesQuery(user.uid));
  const requests = useLive(`requests:mine:${user.uid}`, () => myRequestsQuery(user.uid));

  const all = [...new Map([...(hosted.data || []), ...(joined.data || [])].map((r) => [r.id, r])).values()]
    .sort((a, b) => (toDate(b.departureAt)?.getTime() || 0) - (toDate(a.departureAt)?.getTime() || 0));
  const isPast = (r) => ["completed", "cancelled"].includes(rideStatus(r)) || (rideStatus(r) === "open" && hasDeparted(r, now));
  const lists = {
    upcoming: all.filter((r) => !isPast(r)).reverse(),
    requested: (requested.data || []).filter((r) => !isPast(r)),
    history: all.filter(isPast),
  };
  const loading = hosted.loading || joined.loading;

  return (
    <div className="page">
      <PageHeader title="My rides" />
      <Tabs value={tab} onChange={setTab} items={[["upcoming", `Upcoming (${lists.upcoming.length})`], ["requested", `Requested (${lists.requested.length})`], ["history", "History"]]} />
      {loading ? <Spinner /> : lists[tab].length === 0 ? <Empty title="Nothing here yet"><Link className="btn btn-primary" to="/find">Find a ride</Link></Empty>
        : <div className="grid">{lists[tab].map((r) => <RideCard key={r.id} ride={r} badge={tab === "requested" ? "pending" : null} />)}</div>}
      {tab === "history" && requests.data?.length > 0 && (
        <section className="card stack">
          <h2>Booking history</h2>
          {[...requests.data].sort((a, b) => (toDate(b.updatedAt) || 0) - (toDate(a.updatedAt) || 0)).map((q) => (
            <Link key={`${q.rideId}-${q.uid}`} to={`/ride/${q.rideId}`} className="list-row">
              <span>Booking updated {dateTime(q.updatedAt)}</span><Status value={q.status} />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
