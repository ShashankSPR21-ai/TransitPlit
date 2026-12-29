import { haversineKm, isValidCoord } from "./geo.js";

export function validateRide(f, { minSeats = 1, now = Date.now() } = {}) {
  if (!isValidCoord(f.pickup) || !isValidCoord(f.drop)) return "Choose both a pickup and a destination from search or the map.";
  if (haversineKm(f.pickup, f.drop) < 0.1) return "Pickup and destination are the same place.";
  const at = new Date(`${f.date}T${f.time}`).getTime();
  if (!Number.isFinite(at)) return "Enter a travel date and time.";
  if (at < now - 5 * 60000) return "Departure time is in the past.";
  if (at > now + 90 * 86400000) return "Rides can be posted up to 90 days ahead.";
  const seats = Number(f.seats);
  if (!Number.isInteger(seats) || seats < Math.max(1, minSeats) || seats > 7) return `Passenger seats must be between ${Math.max(1, minSeats)} and 7.`;
  if (!(Number(f.fare) >= 1 && Number(f.fare) <= 100000)) return "Enter a total fare between ₹1 and ₹1,00,000.";
  return "";
}

export const isValidPhone = (v) => !v || /^\+?[0-9 ()-]{7,18}$/.test(v.trim());
export const isValidUpi = (v) => !v || /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(v.trim());
