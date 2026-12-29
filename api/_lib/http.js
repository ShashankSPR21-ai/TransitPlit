const hits = new Map();

/** Verifies the Firebase ID token with Google's Identity Toolkit (no service account needed). */
export async function requireUser(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer /, "");
  const key = process.env.VITE_FIREBASE_API_KEY;
  if (!token || !key) throw httpError(401, "Sign in required.");
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${key}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }),
  });
  const account = response.ok ? (await response.json()).users?.[0] : null;
  if (!account?.emailVerified || account.disabled) throw httpError(401, "Sign in required.");
  return { uid: account.localId, token };
}

/** Per-instance limiter. Serverless instances don't share it: add a durable limiter for heavy traffic. */
export function rateLimit(uid, max = 10, windowMs = 60000) {
  const now = Date.now();
  const recent = (hits.get(uid) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw httpError(429, "Too many requests. Try again shortly.");
  hits.set(uid, [...recent, now]);
}

export const httpError = (status, message) => Object.assign(new Error(message), { status });

export const handler = (fn) => async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    return res.status(200).json(await fn(req.body || {}, req));
  } catch (error) {
    if (!error.status) console.error(error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : "Server error." });
  }
};
