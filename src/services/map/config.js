// All map providers are swappable through environment variables. See docs/MAPS.md.
const env = import.meta.env || {};
export const TILES = {
  url: env.VITE_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: env.VITE_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};
export const GEOCODER = {
  provider: env.VITE_GEOCODER_PROVIDER || "photon",
  url: env.VITE_GEOCODER_URL || "",
  key: env.VITE_GEOCODER_KEY || "",
};
export const ROUTER = { url: env.VITE_ROUTER_URL || "https://router.project-osrm.org" };
