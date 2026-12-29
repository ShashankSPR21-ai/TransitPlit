import { haversineKm, isValidCoord } from "./geo.js";
import { perPerson } from "./fare.js";
import { toDate, localDateKey } from "./format.js";
import { hasDeparted, rideStatus, seatsLeft } from "./booking.js";

const textMatch = (ride, prefix, place) => {
  const needle = String(place.name || "").toLowerCase().trim();
  const hay = `${ride[`${prefix}Hub`] || ""} ${ride[`${prefix}Address`] || ""}`.toLowerCase();
  return needle.length > 2 && hay.includes(needle);
};

/** Distance from a searched place to a ride endpoint; 0 on a name match. */
function endpointDistance(ride, prefix, place) {
  if (textMatch(ride, prefix, place)) return 0;
  return haversineKm(place, ride[`${prefix}Coords`]);
}

export function searchRides(rides, filters = {}, now = Date.now()) {
  const {
    pickup, drop, date, timeFrom, timeTo, minSeats = 0, maxFare, womenOnly, mode = "all",
    near, radiusKm = 5, nearRadiusKm = 10, sort = "relevance",
  } = filters;
  const results = [];
  for (const ride of rides) {
    if (rideStatus(ride) !== "open" || hasDeparted(ride, now) || seatsLeft(ride) < Math.max(1, minSeats)) continue;
    if (womenOnly && !ride.womenOnly) continue;
    if (mode !== "all" && ride.mode !== mode) continue;
    const when = toDate(ride.departureAt);
    if (date && (!when || localDateKey(when) !== date)) continue;
    if (timeFrom || timeTo) {
      if (!when) continue;
      const hm = `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
      if ((timeFrom && hm < timeFrom) || (timeTo && hm > timeTo)) continue;
    }
    const share = perPerson(ride.quotedFare, ride.maxSeats);
    if (maxFare && share > maxFare) continue;

    let detour = 0;
    const reasons = [];
    let rejected = false;
    for (const [prefix, place, label] of [["pickup", pickup, "Pickup"], ["drop", drop, "Drop-off"]]) {
      if (!place) continue;
      const d = endpointDistance(ride, prefix, place);
      if (!(d <= radiusKm)) { rejected = true; break; }
      detour += d;
      reasons.push(d < 0.2 ? `${label} matches` : `${label} ${d.toFixed(1)} km away`);
    }
    if (rejected) continue;
    let nearKm = null;
    if (isValidCoord(near)) {
      nearKm = haversineKm(near, ride.pickupCoords);
      if (!(nearKm <= nearRadiusKm)) continue;
      reasons.push(`Starts ${nearKm.toFixed(1)} km from you`);
    }
    results.push({ ride, share, detour: detour + (nearKm || 0), at: when?.getTime() ?? Number.MAX_SAFE_INTEGER, reasons });
  }
  const order = {
    relevance: (a, b) => a.detour - b.detour || a.at - b.at,
    time: (a, b) => a.at - b.at,
    fare: (a, b) => a.share - b.share || a.at - b.at,
  };
  return results.sort(order[sort] || order.relevance);
}
