// Optional Razorpay flow. Requires the server functions in /api (see docs/PAYMENTS.md).
import { auth } from "../firebase/config";

export const GATEWAY_ENABLED = import.meta.env.VITE_RAZORPAY_ENABLED === "true";

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Payment server unavailable.");
  return data;
}

const loadCheckout = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = resolve;
  s.onerror = () => reject(new Error("Could not load the payment window."));
  document.body.appendChild(s);
});

export async function payWithGateway(rideId) {
  await loadCheckout();
  const order = await post("/api/razorpay-order", { rideId });
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: "INR", name: "TransitSplit", description: "Ride fare share",
      // Success is only reported after the server has verified the signature.
      handler: (result) => post("/api/razorpay-verify", result).then(resolve, reject),
      modal: { ondismiss: () => reject(new Error("Payment cancelled.")) },
    }).open();
  });
}
