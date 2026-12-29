// OSRM-compatible road routing with caching and client-side pacing
// (the public demo server allows light use only).
import { ROUTER } from "./config.js";
import { isValidCoord } from "../../utils/geo.js";

const cache = new Map();
let nextSlot = 0;

function pace(signal) {
  const wait = Math.max(0, nextSlot - Date.now());
  nextSlot = Date.now() + wait + 1100;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, wait);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });
}

export function parseOsrm(data) {
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("No drivable road route was found between these points.");
  return data.routes.map((r) => ({
    distanceKm: r.distance / 1000,
    durationMin: r.duration / 60,
    points: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
  }));
}

export async function getRoutes(from, to, { signal, alternatives = true } = {}) {
  if (!isValidCoord(from) || !isValidCoord(to)) throw new Error("Invalid coordinates for routing.");
  const coords = `${Number(from.lng).toFixed(5)},${Number(from.lat).toFixed(5)};${Number(to.lng).toFixed(5)},${Number(to.lat).toFixed(5)}`;
  const url = `${ROUTER.url}/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=${alternatives}`;
  if (cache.has(url)) return cache.get(url);
  await pace(signal);
  const response = await fetch(url, { signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && !data.code) throw new Error(`Routing service unavailable (${response.status}).`);
  const routes = parseOsrm(data);
  cache.set(url, routes);
  if (cache.size > 50) cache.delete(cache.keys().next().value);
  return routes;
}
