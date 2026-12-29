import { useEffect, useRef, useState } from "react";
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Eraser, LocateFixed, Maximize, Minimize, Minus, Plus } from "lucide-react";
import { TILES } from "../../services/map/config";
import { useGeolocation } from "../../hooks/useGeolocation";
import { isValidCoord } from "../../utils/geo";

const icon = (kind, text) => L.divIcon({ className: "", html: `<div class="pin pin-${kind}"><span>${text}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
const ICONS = { pickup: icon("pickup", "A"), drop: icon("drop", "B"), current: icon("current", "●"), driver: icon("driver", "🚗"), extra: icon("extra", "•") };
const ll = (p) => [Number(p.lat), Number(p.lng)];

function Fit({ points, signal }) {
  const map = useMap();
  const key = JSON.stringify([points.length, points[0], points[points.length - 1]]);
  const latest = useRef(points);
  useEffect(() => { latest.current = points; });
  useEffect(() => {
    map.invalidateSize();
    const p = latest.current;
    if (p.length > 1) map.fitBounds(L.latLngBounds(p), { padding: [40, 40], maxZoom: 15, animate: false });
    else if (p.length === 1) map.setView(p[0], 15, { animate: false });
  }, [key, signal, map]);
  return null;
}

function Clicks({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.wrap().lng }) });
  return null;
}

function Controls({ onLocate, locating, onRecenter, onClear, onFullscreen, full }) {
  const map = useMap();
  const ref = useRef(null);
  useEffect(() => { L.DomEvent.disableClickPropagation(ref.current); L.DomEvent.disableScrollPropagation(ref.current); }, []);
  const buttons = [
    ["Zoom in", Plus, () => map.zoomIn()],
    ["Zoom out", Minus, () => map.zoomOut()],
    ["My location", LocateFixed, () => onLocate(map), locating],
    ["Recenter", Crosshair, onRecenter],
    onClear && ["Clear route", Eraser, onClear],
    onFullscreen && [full ? "Exit full screen" : "Full screen", full ? Minimize : Maximize, onFullscreen],
  ].filter(Boolean);
  return <div ref={ref} className="map-controls">{buttons.map(([label, Icon, fn, disabled]) => <button type="button" key={label} onClick={fn} disabled={disabled} aria-label={label} title={label}><Icon size={17} /></button>)}</div>;
}

export default function RideMap({ pickup, drop, driver, extras = [], routes = [], routeIndex = 0, onSelectRoute, routeLoading, routeError, onRetryRoute, onPick, onClear, height = 360 }) {
  const gps = useGeolocation();
  const [recenter, setRecenter] = useState(0);
  const [full, setFull] = useState(false);
  const wrap = useRef(null);

  useEffect(() => {
    const onChange = () => { setFull(document.fullscreenElement === wrap.current); setRecenter((n) => n + 1); };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const route = routes[routeIndex];
  const points = route ? route.points : [pickup, drop, driver, ...extras].filter(isValidCoord).map(ll);
  const locate = async (map) => {
    if (gps.watching) { if (gps.position) map.setView(ll(gps.position), 15, { animate: false }); return; }
    const fix = await gps.locate();
    if (fix) { map.setView(ll(fix), 15, { animate: false }); gps.watch(); } // keep the dot updated after consent
  };

  return (
    <div ref={wrap} className="map-wrap" style={{ height }}>
      <MapContainer center={[20, 0]} zoom={2} zoomControl={false} className="map" worldCopyJump>
        <TileLayer url={TILES.url} attribution={TILES.attribution} />
        <Fit points={points} signal={recenter} />
        {onPick && <Clicks onPick={onPick} />}
        {routes.map((r, i) => i !== routeIndex && <Polyline key={i} positions={r.points} pathOptions={{ color: "#94a3b8", weight: 5 }} eventHandlers={{ click: (e) => { L.DomEvent.stopPropagation(e); onSelectRoute?.(i); } }} />)}
        {route && <Polyline positions={route.points} pathOptions={{ color: "#0f766e", weight: 6, opacity: 0.95 }} />}
        {isValidCoord(pickup) && <Marker position={ll(pickup)} icon={ICONS.pickup} title="Pickup"><Popup>Pickup: {pickup.displayName || pickup.name}</Popup></Marker>}
        {isValidCoord(drop) && <Marker position={ll(drop)} icon={ICONS.drop} title="Destination"><Popup>Destination: {drop.displayName || drop.name}</Popup></Marker>}
        {isValidCoord(driver) && <Marker position={ll(driver)} icon={ICONS.driver} title="Driver"><Popup>Driver</Popup></Marker>}
        {extras.filter(isValidCoord).map((p) => <Marker key={p.placeId} position={ll(p)} icon={ICONS.extra}><Popup>{p.displayName}</Popup></Marker>)}
        {gps.position && <><Circle center={ll(gps.position)} radius={gps.position.accuracy} pathOptions={{ color: "#2563eb", weight: 1, fillOpacity: 0.08 }} /><Marker position={ll(gps.position)} icon={ICONS.current} title="Your location"><Popup>You are here</Popup></Marker></>}
        <Controls onLocate={locate} locating={gps.busy} onRecenter={() => setRecenter((n) => n + 1)} onClear={onClear} full={full}
          onFullscreen={document.fullscreenEnabled ? () => (document.fullscreenElement ? document.exitFullscreen() : wrap.current.requestFullscreen()) : null} />
      </MapContainer>
      {(routeLoading || routeError || gps.error) && (
        <div className="map-status" role="status">
          {routeLoading && "Finding road route…"}
          {routeError && <>{routeError} <button type="button" className="btn-link" onClick={onRetryRoute}>Retry</button></>}
          {gps.error && <div>{gps.error}</div>}
        </div>
      )}
    </div>
  );
}
