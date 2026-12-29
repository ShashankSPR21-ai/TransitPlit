import { fareBreakdown } from "./fare.js";

export function commuteInsights(rides, uid) {
  const done = rides.filter((r) => r.status === "completed" && r.riders?.includes(uid));
  const saved = done.reduce((sum, r) => { const f = fareBreakdown(r); return sum + Math.max(0, f.total - f.share); }, 0);
  const counts = new Map();
  done.forEach((r) => { const k = `${r.pickupHub} → ${r.dropHub}`; counts.set(k, (counts.get(k) || 0) + 1); });
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return { completed: done.length, saved, topRoute: top ? top[0] : "" };
}
