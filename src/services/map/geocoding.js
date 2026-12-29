// Autocomplete-capable geocoding. The public Nominatim service forbids autocomplete,
// so the default is Photon (OSM data, built for search-as-you-type).
import { GEOCODER } from "./config.js";
import { isValidCoord } from "../../utils/geo.js";

const cache = new Map();
const remember = (k, v) => { cache.set(k, v); if (cache.size > 100) cache.delete(cache.keys().next().value); };

function toPlace({ id, name, parts, lat, lng }) {
  const unique = [...new Set([name, ...parts].filter(Boolean))];
  return { placeId: String(id), name: unique[0] || "Selected place", displayName: unique.join(", ") || "Selected place", lat: Number(lat), lng: Number(lng) };
}

export function fromPhoton(feature) {
  const p = feature.properties || {};
  const [lng, lat] = feature.geometry?.coordinates || [];
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  return toPlace({ id: `${p.osm_type}${p.osm_id}`, name: p.name || street, parts: [street, p.district, p.city, p.state, p.postcode, p.country], lat, lng });
}

function fromGeoapify(feature) {
  const p = feature.properties || {};
  return toPlace({ id: p.place_id, name: p.name || p.address_line1, parts: [p.address_line2], lat: p.lat, lng: p.lon });
}

export function dedupePlaces(places) {
  const seen = new Set();
  return places.filter((p) => {
    const key = `${p.displayName.toLowerCase()}|${p.lat.toFixed(3)}|${p.lng.toFixed(3)}`;
    if (!isValidCoord(p) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function request(url, signal, map) {
  if (cache.has(url)) return cache.get(url);
  const response = await fetch(url, { signal });
  if (response.status === 429) throw new Error("Location search is rate-limited. Wait a moment.");
  if (!response.ok) throw new Error(`Location search failed (${response.status}).`);
  const data = await response.json();
  const places = dedupePlaces((data.features || []).map(map));
  remember(url, places);
  return places;
}

const geoapify = () => GEOCODER.provider === "geoapify";
const base = () => GEOCODER.url || (geoapify() ? "https://api.geoapify.com/v1/geocode" : "https://photon.komoot.io");

export async function searchPlaces(query, { signal, near, limit = 7 } = {}) {
  const q = String(query || "").trim();
  if (q.length < 3) return [];
  const params = new URLSearchParams({ limit: String(limit) });
  if (geoapify()) {
    params.set("text", q);
    params.set("apiKey", GEOCODER.key);
    if (isValidCoord(near)) params.set("bias", `proximity:${near.lng},${near.lat}`);
    return request(`${base()}/autocomplete?${params}`, signal, fromGeoapify);
  }
  params.set("q", q);
  if (isValidCoord(near)) { params.set("lat", near.lat); params.set("lon", near.lng); }
  return request(`${base()}/api?${params}`, signal, fromPhoton);
}

export async function reverseGeocode(point, { signal } = {}) {
  const fallback = { placeId: `pin-${point.lat},${point.lng}`, name: "Dropped pin", displayName: `${Number(point.lat).toFixed(5)}, ${Number(point.lng).toFixed(5)}`, lat: Number(point.lat), lng: Number(point.lng) };
  try {
    const params = new URLSearchParams({ lat: point.lat, lon: point.lng });
    if (geoapify()) params.set("apiKey", GEOCODER.key);
    const [hit] = await request(`${base()}/reverse?${params}`, signal, geoapify() ? fromGeoapify : fromPhoton);
    // Keep the exact point the user chose; only borrow the address.
    return hit ? { ...hit, lat: fallback.lat, lng: fallback.lng } : fallback;
  } catch (error) {
    if (error.name === "AbortError") throw error;
    return fallback;
  }
}

/** Public-transport points near a pickup, useful as easy meeting spots (Photon only). */
export async function suggestPickupPoints(point, { signal } = {}) {
  if (geoapify() || !isValidCoord(point)) return [];
  const params = new URLSearchParams({ lat: point.lat, lon: point.lng, radius: "1", limit: "6" });
  for (const tag of ["railway:station", "railway:subway_entrance", "amenity:bus_station", "highway:bus_stop"]) params.append("osm_tag", tag);
  return request(`${base()}/reverse?${params}`, signal, fromPhoton);
}
