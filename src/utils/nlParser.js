// Deterministic natural-language ride request parser. Works without any AI service.
import { localDateKey } from "./format.js";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const PERIODS = { "early morning": ["05:00", "08:00"], morning: ["06:00", "11:59"], afternoon: ["12:00", "16:59"], evening: ["16:00", "20:59"], tonight: ["18:00", "23:59"], night: ["20:00", "23:59"] };
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const pad = (n) => String(n).padStart(2, "0");
const STOP = new RegExp(
  `\\b(?:today|tonight|tomorrow|day after|this |next |on (?:${DAYS.join("|")}|\\d)|${DAYS.join("|")}|early morning|in the|morning|afternoon|evening|night|at \\d|around \\d|by \\d|after \\d|before \\d|\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)\\b)`, "i");

const clean = (s) => {
  if (!s) return "";
  const cut = s.search(STOP);
  return (cut >= 0 ? s.slice(0, cut) : s).replace(/[.?!,;]+\s*$/g, "").replace(/\s+(please|pls|for me)$/i, "").trim();
};

function parseDate(text, now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = (n) => { d.setDate(d.getDate() + n); return localDateKey(d); };
  if (/day after tomorrow/.test(text)) return add(2);
  if (/\btomorrow\b/.test(text)) return add(1);
  if (/\b(today|tonight|this (morning|afternoon|evening))\b/.test(text)) return add(0);
  const day = DAYS.findIndex((n) => new RegExp(`\\b${n}\\b`).test(text));
  if (day >= 0) return add((day - d.getDay() + 7) % 7 || 7);
  const m = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\b`));
  if (m) {
    const date = new Date(now.getFullYear(), MONTHS.indexOf(m[2].slice(0, 3)), Number(m[1]));
    if (date < d) date.setFullYear(date.getFullYear() + 1);
    return localDateKey(date);
  }
  return "";
}

function parseTime(text) {
  const t = text.match(/\b(?:(at|around|by|after|before)\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) ||
    text.match(/\b(at|around|by|after|before)\s+(\d{1,2}):(\d{2})\b/);
  if (t) {
    let h = Number(t[2]);
    if (t[4] === "pm" && h < 12) h += 12;
    if (t[4] === "am" && h === 12) h = 0;
    const min = h * 60 + Number(t[3] || 0);
    if (h < 24) {
      const hm = (v) => { const c = Math.max(0, Math.min(1439, v)); return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`; };
      if (t[1] === "after") return { timeFrom: hm(min), timeTo: "23:59" };
      if (t[1] === "before" || t[1] === "by") return { timeFrom: "00:00", timeTo: hm(min) };
      return { timeFrom: hm(min - 60), timeTo: hm(min + 60) };
    }
  }
  const period = Object.keys(PERIODS).find((p) => new RegExp(`\\b${p}\\b`).test(text));
  return period ? { timeFrom: PERIODS[period][0], timeTo: PERIODS[period][1] } : { timeFrom: "", timeTo: "" };
}

export function parseRideRequest(input, now = new Date()) {
  const raw = String(input || "").replace(/\s+/g, " ").trim();
  const text = raw.toLowerCase();
  let pickup = "";
  let destination = "";
  const fromTo = raw.match(/\bfrom\s+(.+?)\s+to\s+(.+)$/i);
  const toFrom = raw.match(/\bto\s+(.+?)\s+from\s+(.+)$/i);
  if (fromTo) [pickup, destination] = [fromTo[1], fromTo[2]];
  else if (toFrom && !/\b(need|want|like)\s+to\b/i.test(toFrom[0])) [destination, pickup] = [toFrom[1], toFrom[2]];
  else {
    const to = raw.match(/\b(?:ride|go|going|get|drop me|travel|cab|auto)\s+(?:to\s+)(.+)$/i);
    if (to) destination = to[1];
    const from = raw.match(/\bfrom\s+(.+)$/i);
    if (from) pickup = from[1];
  }
  return {
    pickup: clean(pickup),
    destination: clean(destination),
    date: parseDate(text, now),
    ...parseTime(text),
    womenOnly: /\b(women|ladies|female)[- ]only\b/.test(text),
  };
}
