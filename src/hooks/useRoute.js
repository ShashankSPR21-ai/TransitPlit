import { useEffect, useState } from "react";
import { getRoutes } from "../services/map/routing";
import { isValidCoord } from "../utils/geo";

export function useRoute(from, to) {
  const key = isValidCoord(from) && isValidCoord(to) ? `${from.lat},${from.lng};${to.lat},${to.lng}` : "";
  const [state, setState] = useState({ key: "" });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState({ key: "", index: 0 });

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    const [a, b] = key.split(";").map((s) => { const [lat, lng] = s.split(",").map(Number); return { lat, lng }; });
    getRoutes(a, b, { signal: controller.signal })
      .then((routes) => setState({ key, routes }))
      .catch((e) => { if (e.name !== "AbortError") setState({ key, error: e.message === "Failed to fetch" ? "Couldn't reach the routing service." : e.message }); });
    return () => controller.abort();
  }, [key, attempt]);

  const current = state.key === key && key;
  const routes = (current && state.routes) || [];
  const index = selected.key === key ? selected.index : 0;
  return {
    routes, index, route: routes[index] || null,
    loading: Boolean(key) && !current,
    error: (current && state.error) || "",
    select: (i) => setSelected({ key, index: i }),
    retry: () => { setState({ key: "" }); setAttempt((n) => n + 1); },
  };
}
