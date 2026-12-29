import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpDown } from "lucide-react";
import PlaceSearchInput from "../components/PlaceSearchInput";
import RideMap from "../components/map/RideMap";
import RouteSummary from "../components/RouteSummary";
import { ErrorState, Field, PageHeader, Spinner } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { useRoute } from "../hooks/useRoute";
import { createRide, rideRef, updateRide } from "../services/rides";
import { reverseGeocode, suggestPickupPoints } from "../services/map/geocoding";
import { publishContact } from "../services/social";
import { validateRide } from "../utils/validation";
import { estimateFare } from "../utils/fare";
import { localDateKey, money } from "../utils/format";
import { errorMessage } from "../utils/errors";
import { BOOKING_APPS, HUBS, RIDE_MODES } from "../data/hubs";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const place = (r, p) => (r?.[`${p}Coords`] ? { placeId: `${r.id}-${p}`, name: r[`${p}Hub`], displayName: r[`${p}Address`] || r[`${p}Hub`], ...r[`${p}Coords`] } : null);

export default function PostRidePage() {
  const { rideId } = useParams(); // set when editing
  const copyFrom = useSearchParams()[0].get("from"); // set when repeating a ride
  const sourceId = rideId || copyFrom;
  const source = useLive(sourceId ? `ride:${sourceId}` : null, () => rideRef(sourceId));
  if (source.loading) return <Spinner />;
  if (rideId && !source.data) return <ErrorState message="Ride not found." />;
  return <RideForm key={sourceId || "new"} rideId={rideId} source={source.data} />;
}

function RideForm({ rideId, source }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, userProfile, displayName } = useAuth();
  const [form, setForm] = useState(() => ({
    pickup: place(source, "pickup"), drop: place(source, "drop"),
    date: rideId ? source.rideDate || "" : localDateKey(new Date(Date.now() + 86400000)),
    time: source?.departureTime || "08:30",
    seats: source ? source.maxSeats - 1 : 3,
    fare: source?.quotedFare ?? "",
    mode: source?.mode || "auto", bookingApp: source?.bookingApp || "namma_yatri",
    vehicle: source?.vehicle || "", notes: source?.notes || "",
    womenOnly: Boolean(source?.womenOnly), recurringDays: source?.recurringDays || [],
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [points, setPoints] = useState({ list: null });
  const route = useRoute(form.pickup, form.drop);
  const setValue = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const set = (k) => (e) => setValue(k, e.target.type === "checkbox" ? e.target.checked : e.target.value);
  const suggested = route.route ? estimateFare(route.route.distanceKm, form.mode) : 0;

  const findPoints = async () => {
    setPoints({ list: null, loading: true });
    try { setPoints({ list: await suggestPickupPoints(form.pickup), for: form.pickup.placeId }); }
    catch (e) { setPoints({ list: null }); toast(e.message, "error"); }
  };
  const pickOnMap = async (p) => setValue(form.pickup ? "drop" : "pickup", await reverseGeocode(p));

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form, distanceKm: route.route?.distanceKm, durationMin: route.route?.durationMin };
    const problem = validateRide(payload, { minSeats: rideId ? source.riders.length - 1 : 1 });
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try {
      let id = rideId;
      if (id) await updateRide(id, payload);
      else {
        id = await createRide(user, displayName, payload);
        await publishContact(id, user.uid, userProfile, displayName).catch(() => {});
      }
      toast(rideId ? "Ride updated." : "Ride published.");
      navigate(`/ride/${id}`);
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  };

  return (
    <div className="page">
      <PageHeader title={rideId ? "Edit ride" : "Post a ride"} subtitle="Search for places or tap the map to drop pins." />
      <form className="split" onSubmit={submit} noValidate>
        <div className="card stack">
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <PlaceSearchInput label="Pickup" value={form.pickup} onSelect={(p) => setValue("pickup", p)} quickHubs={HUBS} allowCurrent />
          <button type="button" className="swap" onClick={() => setForm((f) => ({ ...f, pickup: f.drop, drop: f.pickup }))} aria-label="Swap pickup and destination"><ArrowUpDown size={16} /></button>
          <PlaceSearchInput label="Destination" value={form.drop} onSelect={(p) => setValue("drop", p)} quickHubs={HUBS} />
          <div className="form-grid">
            <Field label="Travel date"><input type="date" min={localDateKey()} value={form.date} onChange={set("date")} required /></Field>
            <Field label="Departure time"><input type="time" value={form.time} onChange={set("time")} required /></Field>
            <Field label="Seats for passengers"><input type="number" min={1} max={7} value={form.seats} onChange={set("seats")} required /></Field>
            <Field label="Total fare (₹)" hint={suggested ? `Rough estimate ${money(suggested)}` : ""}><input type="number" min={1} value={form.fare} onChange={set("fare")} required /></Field>
            <Field label="Mode"><select value={form.mode} onChange={set("mode")}>{RIDE_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
            <Field label="Booking via"><select value={form.bookingApp} onChange={set("bookingApp")}>{BOOKING_APPS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          </div>
          <Field label="Vehicle details"><input maxLength={120} placeholder="e.g. White Swift · KA 01 AB 1234" value={form.vehicle} onChange={set("vehicle")} /></Field>
          <Field label="Instructions for riders"><textarea rows={3} maxLength={500} value={form.notes} onChange={set("notes")} /></Field>
          <label className="check"><input type="checkbox" checked={form.womenOnly} onChange={set("womenOnly")} /> Women-only ride (you approve every rider)</label>
          <fieldset className="chips"><legend>Repeats on (saved as a reusable template)</legend>
            {DAYS.map((d) => <button type="button" key={d} aria-pressed={form.recurringDays.includes(d)} className={`chip ${form.recurringDays.includes(d) ? "active" : ""}`} onClick={() => setValue("recurringDays", form.recurringDays.includes(d) ? form.recurringDays.filter((x) => x !== d) : [...form.recurringDays, d])}>{d}</button>)}
          </fieldset>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : rideId ? "Save changes" : "Publish ride"}</button>
        </div>
        <div className="stack">
          <RideMap pickup={form.pickup} drop={form.drop} routes={route.routes} routeIndex={route.index} onSelectRoute={route.select}
            routeLoading={route.loading} routeError={route.error} onRetryRoute={route.retry} onPick={pickOnMap} height={420}
            extras={points.for === form.pickup?.placeId ? points.list || [] : []} onClear={() => setForm((f) => ({ ...f, pickup: null, drop: null }))} />
          <RouteSummary routes={route.routes} index={route.index} onSelect={route.select} />
          {form.pickup && (
            <div className="card stack">
              <button type="button" className="btn btn-outline" onClick={findPoints} disabled={points.loading}>{points.loading ? "Looking…" : "Suggest easy pickup points nearby"}</button>
              {points.for === form.pickup.placeId && points.list?.length === 0 && <span className="muted">No transit stops found within 1 km.</span>}
              {points.for === form.pickup.placeId && <div className="chips">{points.list?.map((p) => <button type="button" className="chip" key={p.placeId} onClick={() => setValue("pickup", p)}>{p.name}</button>)}</div>}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
