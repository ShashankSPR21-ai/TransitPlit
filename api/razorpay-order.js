import { handler, httpError, rateLimit, requireUser } from "./_lib/http.js";
import { config, razorpay } from "./_lib/razorpay.js";
import { adminDb } from "./_lib/admin.js";

export default handler(async (body, req) => {
  const { id } = config();
  const { uid } = await requireUser(req);
  rateLimit(uid, 5);
  const rideId = String(body.rideId || "");
  if (!/^[\w-]{1,64}$/.test(rideId)) throw httpError(400, "Invalid ride.");
  const db = adminDb();
  const ride = (await db.doc(`rides/${rideId}`).get()).data();
  if (!ride || ride.status === "cancelled" || !ride.riders?.includes(uid) || ride.hostUid === uid) throw httpError(403, "You can't pay for this ride.");
  const existing = (await db.doc(`rides/${rideId}/payments/${uid}`).get()).data();
  if (["confirmed", "gateway_verified"].includes(existing?.status)) throw httpError(409, "Already paid.");
  // The amount is always computed here; anything sent by the browser is ignored.
  const share = Math.ceil((ride.finalFare ?? ride.quotedFare) / ride.riders.length);
  const order = await razorpay("orders", { amount: share * 100, currency: "INR", notes: { rideId, uid } });
  return { keyId: id, orderId: order.id, amount: order.amount };
});
