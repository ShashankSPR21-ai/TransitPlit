import { useEffect, useRef, useState } from "react";
import { onSnapshot } from "firebase/firestore";

/** Subscribes to a Firestore doc or query. `key` identifies the subscription; pass null to skip. */
export function useLive(key, makeRef) {
  const [state, setState] = useState({ key: null });
  const factory = useRef(makeRef);
  useEffect(() => { factory.current = makeRef; });

  useEffect(() => {
    if (!key) return undefined;
    return onSnapshot(
      factory.current(),
      (snap) => {
        const data = snap.docs
          ? snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          : snap.exists() ? { ...snap.data(), id: snap.id } : null;
        setState({ key, data });
      },
      (error) => { console.error(key, error.code, error.message); setState({ key, error }); },
    );
  }, [key]);

  const current = state.key === key;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: Boolean(key) && !current };
}
