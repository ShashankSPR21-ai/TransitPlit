export const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
export const km = (n) => (Number.isFinite(n) ? `${n < 10 ? n.toFixed(1) : Math.round(n)} km` : "—");
export function duration(min) {
  if (!Number.isFinite(min)) return "—";
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
export const toDate = (value) => (value?.toDate ? value.toDate() : value instanceof Date ? value : null);
export function dateTime(value) {
  const d = toDate(value);
  return d ? d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
}
export function timeAgo(value, now = Date.now()) {
  const d = toDate(value);
  if (!d) return "just now";
  const s = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return d.toLocaleDateString();
}
export function localDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
