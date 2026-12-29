# Known limitations
**Trust and safety**
- Security rules are untested until you run them.
- "Women-only" is a label plus host approval. Gender is not verified.
- Verification is a manual admin judgement; the institution email is not automatically confirmed.
- Every verified-email user can see ride pickup, destination, host name and rider IDs.
- SOS opens your dialer or SMS app and can alert co-riders in the app. It does not contact emergency services.
- No server-side rate limiting on Firestore writes. Consider enabling App Check.
- Fare amounts in manual payment records come from the rider's browser; the host checks them.

**Platform**
- Live location is shared only while the driver keeps the tracking screen open.
- ETA is an estimate from the route's average speed, without traffic.
- "Share trip" sends a snapshot, not a live link.
- Recurring rides are templates you repeat; nothing is posted automatically.
- Ride reminders appear in the app only.
- Ride search filters the 200 newest rides in the browser. Larger scale needs geohash queries and pagination.
- Admin lists show up to 500 records.
- Fares are in INR; the interface and the assistant parser are English only.
- Ratings are averaged in the browser from reviews.
