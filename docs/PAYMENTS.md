# Payments
## Default: UPI with host confirmation
The rider opens a UPI link, then records a reference. Status is `submitted` until the host marks it `confirmed` or `disputed`. A click or an opened link never counts as paid.

## Optional: Razorpay (not tested against a real account)
1. Create a Razorpay account and test keys.
2. Vercel server variables: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `FIREBASE_SERVICE_ACCOUNT` (the service-account JSON on one line).
3. Set `VITE_RAZORPAY_ENABLED=true` and redeploy.

The server computes the amount, verifies the signature, re-reads the order from Razorpay, and only then writes `gateway_verified`, which no client can write.

Before real money:
- Money goes to **your** Razorpay account. Paying hosts needs Razorpay Route or a manual process, with legal and tax implications.
- Add a Razorpay webhook so a payment still records if the browser closes mid-checkout.
