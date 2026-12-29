import { useCallback, useEffect, useRef, useState } from "react";

const MESSAGES = {
  1: "Location permission was denied. Enable it in your browser's site settings.",
  2: "Your location is unavailable right now.",
  3: "Locating you took too long. Try again.",
};
const toFix = ({ coords }) => ({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });

/** GPS is only read after an explicit user action: locate() once, or watch() until stop(). */
export function useGeolocation() {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState(false);
  const watchId = useRef(null);

  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  const options = { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 };

  const fail = (e) => { setError(MESSAGES[e.code] || "Could not get your location."); setBusy(false); };

  const locate = () => new Promise((resolve) => {
    if (!supported) { setError("This browser doesn't support location."); resolve(null); return; }
    setBusy(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (p) => { const fix = toFix(p); setPosition(fix); setBusy(false); resolve(fix); },
      (e) => { fail(e); resolve(null); },
      options,
    );
  });

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setWatching(false);
  }, []);

  const watch = () => {
    if (!supported || watchId.current !== null) return;
    setError("");
    setWatching(true);
    watchId.current = navigator.geolocation.watchPosition(
      (p) => { setPosition(toFix(p)); setError(""); },
      (e) => { fail(e); if (e.code === 1) stop(); },
      options,
    );
  };

  useEffect(() => stop, [stop]);
  return { position, error, busy, watching, locate, watch, stop };
}
