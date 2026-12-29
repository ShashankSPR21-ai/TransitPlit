import { FieldValue } from "firebase-admin/firestore";
import { handler, httpError, requireUser } from "./_lib/http.js";
import { config, razorpay, validSignature } from "./_lib/razorpay.js";
import { adminDb } from "./_lib/admin.js";

export default handler(async (body, req) => {
  const { secret } = config();
  const { uid } = await requireUser(req);
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body;
  if (!/^order_\w+$/.test(orderId) || !validSignature(orderId, paymentId, signature, secret)) throw httpError(400, "Payment signature is invalid.");
  // Ride, payer and amount come from the order stored at Razorpay, not from the client.
  const order = await razorpay(`orders/${orderId}`);
  if (order.status !== "paid" || order.notes?.uid !== uid) throw httpError(400, "Payment is not complete yet.");
  const db = adminDb();
  const ride = (await db.doc(`rides/${order.notes.rideId}`).get()).data();
  const profile = (await db.doc(`publicProfiles/${uid}`).get()).data();
  if (!ride) throw httpError(404, "Ride not found.");
  await db.doc(`rides/${order.notes.rideId}/payments/${uid}`).set({
    rideId: order.notes.rideId, payerUid: uid, payerName: profile?.name || "Rider", hostUid: ride.hostUid,
    amount: order.amount / 100, method: "razorpay", reference: paymentId, status: "gateway_verified", updatedAt: FieldValue.serverTimestamp(),
  });
  return { status: "gateway_verified" };
});
