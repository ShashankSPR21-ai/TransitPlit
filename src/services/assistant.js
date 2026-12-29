import { auth } from "../firebase/config";
import { parseRideRequest } from "../utils/nlParser";
import { localDateKey } from "../utils/format";

export const AI_ENABLED = import.meta.env.VITE_AI_ENABLED === "true";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** AI only extracts search terms. It never books, approves or changes anything. */
export async function understandRequest(text) {
  const local = parseRideRequest(text);
  if (!AI_ENABLED) return { ...local, source: "rules" };
  try {
    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
      body: JSON.stringify({ text, today: localDateKey() }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(String(response.status));
    const ai = await response.json();
    const str = (v) => (typeof v === "string" ? v.slice(0, 120) : "");
    const match = (v, re) => (re.test(v) ? v : "");
    return {
      pickup: str(ai.pickup) || local.pickup,
      destination: str(ai.destination) || local.destination,
      date: match(ai.date, DATE) || local.date,
      timeFrom: match(ai.timeFrom, TIME) || local.timeFrom,
      timeTo: match(ai.timeTo, TIME) || local.timeTo,
      womenOnly: local.womenOnly,
      source: "ai",
    };
  } catch {
    return { ...local, source: "rules" };
  }
}
