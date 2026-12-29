import { useEffect, useId, useState } from "react";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { reverseGeocode, searchPlaces } from "../services/map/geocoding";
import { useGeolocation } from "../hooks/useGeolocation";

export default function PlaceSearchInput({ label, placeholder = "Search any place in the world", value, onSelect, quickHubs = [], allowCurrent = false }) {
  const id = useId();
  const [draft, setDraft] = useState(null); // null = showing the selected value
  const [result, setResult] = useState({ term: "" });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const gps = useGeolocation();
  const text = draft ?? value?.displayName ?? "";
  const term = (draft || "").trim();

  useEffect(() => {
    if (term.length < 3) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlaces(term, { signal: controller.signal });
        setResult({ term, places });
      } catch (e) {
        if (e.name !== "AbortError") setResult({ term, error: e.message === "Failed to fetch" ? "Couldn't reach location search. Check your connection." : e.message });
      }
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const loading = term.length >= 3 && result.term !== term;
  const places = result.term === term ? result.places || [] : [];

  const pick = (place) => { onSelect(place); setDraft(null); setOpen(false); setActive(-1); };
  const useCurrent = async () => {
    const fix = await gps.locate();
    if (fix) pick(await reverseGeocode(fix));
  };
  const onKeyDown = (e) => {
    if (e.key === "Escape") setOpen(false);
    if (!places.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % places.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? places.length - 1 : a - 1)); }
    if (e.key === "Enter") { e.preventDefault(); pick(places[Math.max(0, active)]); }
  };

  return (
    <div className="place" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className="place-box">
        <Search size={16} aria-hidden="true" />
        <input id={id} value={text} placeholder={placeholder} autoComplete="off" role="combobox" aria-expanded={open && term.length >= 3} aria-controls={`${id}-list`}
          onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          onChange={(e) => { setDraft(e.target.value); setOpen(true); setActive(-1); if (value) onSelect(null); }} />
        {text && <button type="button" className="icon-btn" aria-label={`Clear ${label || "location"}`} onClick={() => { setDraft(""); onSelect(null); }}><X size={15} /></button>}
        {allowCurrent && <button type="button" className="icon-btn" onClick={useCurrent} disabled={gps.busy} aria-label="Use my current location" title="Use my current location"><LocateFixed size={16} /></button>}
      </div>
      {gps.error && <small className="error-text">{gps.error}</small>}
      {quickHubs.length > 0 && !value && <div className="chips scroll">{quickHubs.map((h) => <button type="button" className="chip" key={h.id} onClick={() => pick({ placeId: h.id, name: h.name, displayName: h.name, lat: h.lat, lng: h.lng })}>{h.name}</button>)}</div>}
      {open && term.length >= 3 && (
        <ul id={`${id}-list`} className="dropdown" role="listbox">
          {loading && <li className="muted">Searching…</li>}
          {!loading && result.error && <li className="error-text">{result.error}</li>}
          {!loading && !result.error && places.length === 0 && <li className="muted">No places found. Try adding a city or country.</li>}
          {places.map((p, i) => <li key={p.placeId} role="option" aria-selected={i === active}><button type="button" className={i === active ? "active" : ""} onClick={() => pick(p)}><MapPin size={15} />{p.displayName}</button></li>)}
        </ul>
      )}
    </div>
  );
}
