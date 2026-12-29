export function isValidCoord(p) {
  if (!p || p.lat === null || p.lng === null || p.lat === "" || p.lng === "") return false;
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** Great-circle distance in kilometres. */
export function haversineKm(a, b) {
  if (!isValidCoord(a) || !isValidCoord(b)) return Infinity;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Decide whether a new GPS fix is worth a Firestore write. */
export function shouldWriteLocation(previous, next, now, { minMs = 15000, minMeters = 25, heartbeatMs = 60000 } = {}) {
  if (!isValidCoord(next)) return false;
  if (!previous) return true;
  const elapsed = now - previous.at;
  if (elapsed < minMs) return false;
  return elapsed >= heartbeatMs || haversineKm(previous, next) * 1000 >= minMeters;
}
