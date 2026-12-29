# Firestore schema
**(kept)** means the field existed in the original app.

| Path | Fields | Who can read / write |
|---|---|---|
| `users/{uid}` | uid, name, email, phone, upiId, sharePhone, emailVerified, createdAt, updatedAt **(kept)**; role, emergencyContacts | Owner; admins read |
| `publicProfiles/{uid}` | uid, name, userType, photo, verificationStatus, updatedAt | Signed-in read; owner edits; only admins set verified/rejected |
| `verifications/{uid}` | uid, type, institution, institutionEmail, status, note, submittedAt, reviewedBy, reviewedAt | Owner submits; admins decide |
| `admins/{uid}` | any | Console only |
| `accountStatus/{uid}` | disabled, reason, updatedAt | Admins write; owner reads |
| `rides/{id}` | hostUid, hostName, hostIdVerified, pickupHub/Address/Coords, dropHub/Address/Coords, departureWindow, mode, maxSeats, riders, pendingRequests, bookingApp, quotedFare, finalFare, womenOnly, createdAt **(kept)**; status, rideDate, departureTime, departureAt, vehicle, notes, recurringDays, distanceKm, durationMin, startedAt, completedAt, cancelledAt, cancelReason, updatedAt | Signed-in read; host and booking transitions only |
| `rides/{id}/requests/{uid}` | uid, rideId, name, status, createdAt, updatedAt | That rider, host, admins |
| `rides/{id}/messages/{m}` | senderId, senderName, text, createdAt **(kept)** | Host and confirmed riders |
| `rides/{id}/contacts/{uid}` | uid, name, phone, upiId, updatedAt | Host and confirmed riders |
| `rides/{id}/location/current` | uid, lat, lng, accuracy, updatedAt | Host writes while started; riders read |
| `rides/{id}/payments/{payerUid}` | rideId, payerUid, payerName, hostUid, amount, method, reference, status, updatedAt | Payer, host, admins |
| `notifications/{id}` | userId, type, rideId, actorId, title, body, read, createdAt | Recipient |
| `reviews/{rideId_reviewer_reviewee}` | rideId, reviewerId, reviewerName, revieweeId, rating, text, createdAt | Signed-in read; create once; admins delete |
| `reports/{id}` | reporterId, targetType, targetId, rideId, reason, details, status, adminNote, createdAt, updatedAt | Reporter and admins |
| `adminLogs/{id}` | adminId, action, targetType, targetId, note, createdAt | Admins; append-only |

"Signed-in" means signed in **with a verified email**.

## Booking states
```
none ──request──▶ pending ──accept──▶ accepted ──remove──▶ removed
                    │  └──reject──▶ rejected
                    └──cancel──▶ cancelled ◀──cancel── accepted
cancelled ──request──▶ pending
```
Ride: `open → started → completed`, or `cancelled` from open/started. Bookings change only while open.

Each booking change is a transaction writing the ride arrays and the request document together. The rules check that the two agree and that `riders.size() <= maxSeats`.
