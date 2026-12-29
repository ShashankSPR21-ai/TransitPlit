/** Fare share rounded up to whole rupees so the total is always covered. */
export function perPerson(total, people) {
  const t = Number(total);
  if (!(t > 0)) return 0;
  return Math.ceil(t / Math.max(1, Number(people) || 1));
}

export function fareBreakdown(ride) {
  const total = Number(ride.finalFare ?? ride.quotedFare) || 0;
  const riders = Math.max(1, ride.riders?.length || 1);
  return {
    total,
    isFinal: ride.finalFare != null,
    riders,
    share: perPerson(total, riders),
    shareIfFull: perPerson(total, ride.maxSeats),
  };
}

// Rough planning figures only (not a quote from any provider).
const RATES = { auto: { base: 30, perKm: 15 }, cab: { base: 60, perKm: 20 }, bus: { base: 10, perKm: 2.5 } };
export function estimateFare(distanceKm, mode = "auto") {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  const r = RATES[mode] || RATES.auto;
  return Math.round(r.base + Math.max(0, distanceKm - 2) * r.perKm);
}
