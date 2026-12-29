import { createHmac, timingSafeEqual } from "node:crypto";
import { httpError } from "./http.js";

export function validSignature(orderId, paymentId, signature, secret) {
  const expected = Buffer.from(createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"));
  const given = Buffer.from(String(signature || ""));
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function config() {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!id || !secret) throw httpError(503, "Online payments are not configured.");
  return { id, secret };
}

export async function razorpay(path, body) {
  const { id, secret } = config();
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw httpError(502, "Payment provider error.");
  return response.json();
}
