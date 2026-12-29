import { duration, km } from "../utils/format";

export default function RouteSummary({ routes, index, onSelect }) {
  if (!routes.length) return null;
  return (
    <div className="chips" aria-label="Route options">
      {routes.map((r, i) => <button type="button" key={i} className={`chip ${i === index ? "active" : ""}`} onClick={() => onSelect(i)}>{routes.length > 1 ? `Route ${i + 1} · ` : "Road route · "}{km(r.distanceKm)} · {duration(r.durationMin)}</button>)}
    </div>
  );
}
