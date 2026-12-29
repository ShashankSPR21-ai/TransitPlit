import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUpDown, LocateFixed, SlidersHorizontal } from "lucide-react";
import PlaceSearchInput from "../components/PlaceSearchInput";
import RideMap from "../components/map/RideMap";
import RideCard from "../components/RideCard";
import RouteSummary from "../components/RouteSummary";
import { Empty, ErrorState, Field, PageHeader, Spinner } from "../components/ui";
import { useLive } from "../hooks/useLive";
import { useRoute } from "../hooks/useRoute";
import { useGeolocation } from "../hooks/useGeolocation";
import { useNow } from "../hooks/useMisc";
import { recentRidesQuery } from "../services/rides";
import { reverseGeocode } from "../services/map/geocoding";
import { searchRides } from "../utils/search";
import { errorMessage } from "../utils/errors";
import { HUBS, RIDE_MODES } from "../data/hubs";

const BLANK = { date: "", timeFrom: "", timeTo: "", minSeats: 1, maxFare: "", womenOnly: false, mode: "all", sort: "relevance", radiusKm: 5 };

export default function FindPage() {
  const preset = useLocation().state || {};
  const [pickup, setPickup] = useState(preset.pickup || null);
  const [drop, setDrop] = useState(preset.drop || null);
  const [f, setF] = useState({ ...BLANK, ...preset.filters });
  const [showFilters, setShowFilters] = useState(false);
  const [near, setNear] = useState(null);
  const gps = useGeolocation();
  const now = useNow(60000);
  const feed = useLive("rides:recent", recentRidesQuery);
  const route = useRoute(pickup, drop);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const results = searchRides(feed.data || [], { ...f, minSeats: Number(f.minSeats), maxFare: Number(f.maxFare), radiusKm: Number(f.radiusKm), pickup, drop, near }, now);
  const pickOnMap = async (point) => {
    const place = await reverseGeocode(point);
    if (!pickup) setPickup(place); else setDrop(place);
  };
  const toggleNearby = async () => {
    if (near) { setNear(null); return; }
    setNear(await gps.locate());
  };
  const clear = () => { setPickup(null); setDrop(null); };

  return (
    <div className="page">
      <PageHeader title="Find a ride" subtitle="Search anywhere, or tap the map to set pickup then destination." />
      <div className="split">
        <div className="stack">
          <div className="card stack">
            <PlaceSearchInput label="Pickup" value={pickup} onSelect={setPickup} allowCurrent quickHubs={HUBS} />
            <button type="button" className="swap" onClick={() => { setPickup(drop); setDrop(pickup); }} aria-label="Swap pickup and destination"><ArrowUpDown size={16} /></button>
            <PlaceSearchInput label="Destination" value={drop} onSelect={setDrop} />
            <div className="row wrap">
              <Field label="Date"><input type="date" value={f.date} onChange={set("date")} /></Field>
              <Field label="Sort"><select value={f.sort} onChange={set("sort")}><option value="relevance">Relevance</option><option value="time">Departure time</option><option value="fare">Lowest fare</option></select></Field>
            </div>
            <div className="chips">
              <button type="button" className={`chip ${near ? "active" : ""}`} onClick={toggleNearby} disabled={gps.busy}><LocateFixed size={14} />Nearby</button>
              <button type="button" className={`chip ${f.womenOnly ? "active" : ""}`} onClick={() => setF((s) => ({ ...s, womenOnly: !s.womenOnly }))}>Women-only</button>
              <button type="button" className="chip" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal size={14} />More filters</button>
              <button type="button" className="chip" onClick={() => { setF(BLANK); setNear(null); clear(); }}>Reset</button>
            </div>
            {gps.error && <small className="error-text">{gps.error}</small>}
            {showFilters && (
              <div className="form-grid">
                <Field label="Leaves after"><input type="time" value={f.timeFrom} onChange={set("timeFrom")} /></Field>
                <Field label="Leaves before"><input type="time" value={f.timeTo} onChange={set("timeTo")} /></Field>
                <Field label="Seats needed"><input type="number" min={1} max={7} value={f.minSeats} onChange={set("minSeats")} /></Field>
                <Field label="Max fare / person (₹)"><input type="number" min={0} value={f.maxFare} onChange={set("maxFare")} /></Field>
                <Field label="Mode"><select value={f.mode} onChange={set("mode")}><option value="all">All modes</option>{RIDE_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
                <Field label="Match radius (km)"><input type="number" min={1} max={100} value={f.radiusKm} onChange={set("radiusKm")} /></Field>
              </div>
            )}
          </div>
          <RideMap pickup={pickup} drop={drop} routes={route.routes} routeIndex={route.index} onSelectRoute={route.select}
            routeLoading={route.loading} routeError={route.error} onRetryRoute={route.retry} onPick={pickOnMap} onClear={clear} />
          <RouteSummary routes={route.routes} index={route.index} onSelect={route.select} />
        </div>
        <div className="stack" aria-live="polite">
          <strong>{feed.loading ? "Searching…" : `${results.length} ride${results.length === 1 ? "" : "s"}`}</strong>
          {feed.loading ? <Spinner /> : feed.error ? <ErrorState message={errorMessage(feed.error)} />
            : results.length === 0 ? <Empty title="No matching rides"><span>Try a wider radius, another date or fewer filters.</span></Empty>
              : results.map(({ ride, reasons }) => <RideCard key={ride.id} ride={ride} reasons={reasons} />)}
        </div>
      </div>
    </div>
  );
}
