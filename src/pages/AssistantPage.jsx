import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Send } from "lucide-react";
import RideCard from "../components/RideCard";
import { PageHeader, Spinner } from "../components/ui";
import { useLive } from "../hooks/useLive";
import { recentRidesQuery } from "../services/rides";
import { searchPlaces } from "../services/map/geocoding";
import { getRoutes } from "../services/map/routing";
import { AI_ENABLED, understandRequest } from "../services/assistant";
import { searchRides } from "../utils/search";
import { estimateFare, perPerson } from "../utils/fare";
import { duration, km, money } from "../utils/format";

export default function AssistantPage() {
  const navigate = useNavigate();
  const feed = useLive("rides:recent", recentRidesQuery);
  const [text, setText] = useState("");
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);

  const ask = async (value) => {
    if (!value.trim() || busy) return;
    setBusy(true); setText("");
    const turn = { id: crypto.randomUUID(), question: value };
    try {
      const intent = await understandRequest(value);
      if (!intent.pickup && !intent.destination) turn.note = "Tell me where from and where to, for example “from REVA University to Yeshwanthpur tomorrow morning”.";
      else {
        const find = async (q) => (q ? (await searchPlaces(q, { limit: 1 }))[0] || null : null);
        const pickup = await find(intent.pickup);
        const drop = await find(intent.destination);
        Object.assign(turn, { intent, pickup, drop });
        if (pickup && drop) turn.route = (await getRoutes(pickup, drop).catch(() => []))[0];
      }
    } catch (e) {
      turn.note = e.message === "Failed to fetch" ? "I couldn't reach location search. Check your connection." : e.message;
    }
    setTurns((t) => [...t, turn]);
    setBusy(false);
  };

  const filters = (i) => ({ date: i.date, timeFrom: i.timeFrom, timeTo: i.timeTo, womenOnly: i.womenOnly });

  return (
    <div className="page narrow">
      <PageHeader title="Mobility assistant" subtitle={`${AI_ENABLED ? "AI-assisted" : "Built-in smart parser"} · suggests rides only; you make every booking.`} />
      {turns.length === 0 && <div className="card stack center"><Bot size={36} className="accent" /><span>Describe your trip in plain words.</span>
        {["I need a ride from REVA University to Yeshwanthpur tomorrow morning", "Ride from Kempegowda Airport to Majestic today after 6 pm"].map((s) => <button type="button" key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div>}
      {turns.map((t) => {
        // A place that could not be located must not silently widen the search.
        const missing = t.intent && ((t.intent.pickup && !t.pickup) || (t.intent.destination && !t.drop));
        const matches = t.intent && !missing ? searchRides(feed.data || [], { ...filters(t.intent), pickup: t.pickup, drop: t.drop, radiusKm: 6 }).slice(0, 5) : [];
        return (
          <div key={t.id} className="stack">
            <div className="bubble mine">{t.question}</div>
            <div className="card stack">
              {t.note && <span>{t.note}</span>}
              {t.intent && <>
                <dl className="kv">
                  <dt>Pickup</dt><dd>{t.pickup?.displayName || (t.intent.pickup ? `Couldn't find “${t.intent.pickup}”` : "Not specified")}</dd>
                  <dt>Destination</dt><dd>{t.drop?.displayName || (t.intent.destination ? `Couldn't find “${t.intent.destination}”` : "Not specified")}</dd>
                  <dt>Date</dt><dd>{t.intent.date || "Any"}</dd>
                  <dt>Time</dt><dd>{t.intent.timeFrom ? `${t.intent.timeFrom}–${t.intent.timeTo}` : "Any"}</dd>
                </dl>
                {t.route && <span>Road route: {km(t.route.distanceKm)}, about {duration(t.route.durationMin)}. Rough auto fare {money(estimateFare(t.route.distanceKm))}, about {money(perPerson(estimateFare(t.route.distanceKm), 3))} each for three.</span>}
                <strong>{missing ? "Be more specific (add a city) so I can match rides." : matches.length ? `${matches.length} matching ride(s)` : "No matching rides yet."}</strong>
                {matches.map((m) => <RideCard key={m.ride.id} ride={m.ride} reasons={m.reasons} />)}
                <button type="button" className="btn btn-outline" onClick={() => navigate("/find", { state: { pickup: t.pickup, drop: t.drop, filters: filters(t.intent) } })}>Open in Find with map</button>
              </>}
            </div>
          </div>
        );
      })}
      {busy && <Spinner label="Working it out…" />}
      <form className="row composer" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input aria-label="Describe your trip" placeholder="From … to … tomorrow 9 am" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" aria-label="Ask" disabled={busy || !text.trim()}><Send size={18} /></button>
      </form>
    </div>
  );
}
