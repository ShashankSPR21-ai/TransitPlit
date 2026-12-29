# Audit of the original project

## Architecture
React 19, Vite, React Router, react-leaflet, Firebase Auth and Firestore. Six pages, a shared layout, an auth context. Collections used: `users`, `rides`, `rides/{id}/messages`.

## Worked
Email and Google sign-in, verification email, password reset, posting a ride, live feed, mode and women-only filters, join/approve/decline, ride chat, fare calculator with UPI link, profile editing, OSM search.

## Incomplete or fake
- `LiveMap.jsx` and its stylesheet were empty.
- "Live tracking" drew a straight line; no GPS and no road route.
- "₹14,200 saved", "12 rides completed", "98% on time", "Fare checked 1m ago" were hard-coded.
- Chat showed invented messages and a sample phone number and UPI ID until data loaded.
- Recurring template was one fixed text; share card always said "Yeshwanthpur → Campus".
- "Live Map" in the navigation opened a demo ride.
- No admin, safety, reviews, notifications, booking history or route guards.
- `hostPhone` and `hostUpiId` were read from rides but never written.

## Bugs and security issues
| Severity | Issue |
|---|---|
| Critical | No Firestore rules or indexes in the project |
| Critical | Phone login queried `users` by phone before sign-in, requiring public read of emails |
| High | Users could tick their own "ID / Campus Verified" badge |
| High | Approval used `arrayUnion` with no capacity check or transaction (overbooking) |
| High | Any user who knew a ride ID could open its chat; any viewer of it could change the final fare |
| Medium | Pending (unapproved) riders were sent straight into the chat |
| Medium | Autocomplete on public Nominatim (against policy), limited to India |
| Medium | Failed join/approve actions were only logged to the console |
| Low | `icon.png` was a WebP file declared as PNG, at sizes it didn't have |
| Low | Unused Vite starter CSS and assets; zoom disabled in the viewport tag |

## Behaviour changes you should know about
- **Phone-number login removed** (it cannot be done securely this way).
- **Demo rides removed**, along with the invented statistics.
- **Old verification ticks ignored**; users re-apply and an admin approves.
- **Email verification is now required** to see rides.
- **Only the host** can set the final bill; **only confirmed riders** can chat.
- Passenger seats are entered as "seats for passengers" (stored `maxSeats` still includes the host).

## Modified files (20)
- `.gitignore`
- `README.md`
- `index.html`
- `package-lock.json`
- `package.json`
- `public/manifest.json`
- `src/App.jsx`
- `src/components/Layout.jsx`
- `src/components/PlaceSearchInput.jsx`
- `src/context/AuthContext.jsx`
- `src/data/hubs.js`
- `src/firebase/config.js`
- `src/main.jsx`
- `src/pages/AuthPage.jsx`
- `src/pages/LiveTrackPage.jsx`
- `src/pages/PostRidePage.jsx`
- `src/pages/ProfilePage.jsx`
- `src/pages/RideChatPage.jsx`
- `src/styles/global.css`
- `vite.config.js`

## New files (78)
- `.env.example`
- `api/_lib/admin.js`
- `api/_lib/http.js`
- `api/_lib/razorpay.js`
- `api/assistant.js`
- `api/razorpay-order.js`
- `api/razorpay-verify.js`
- `docs/AI.md`
- `docs/AUDIT.md`
- `docs/DATABASE.md`
- `docs/DEPLOYMENT.md`
- `docs/FIREBASE_SETUP.md`
- `docs/LIMITATIONS.md`
- `docs/MAPS.md`
- `docs/MIGRATION.md`
- `docs/PAYMENTS.md`
- `docs/TESTING.md`
- `firebase.json`
- `firestore.indexes.json`
- `firestore.rules`
- `public/icons/apple-touch-icon.png`
- `public/icons/icon-192.png`
- `public/icons/icon-512.png`
- `public/icons/maskable-512.png`
- `public/offline.html`
- `public/sw.js`
- `src/components/ErrorBoundary.jsx`
- `src/components/FarePanel.jsx`
- `src/components/Protected.jsx`
- `src/components/ReportDialog.jsx`
- `src/components/ReviewPanel.jsx`
- `src/components/RideCard.jsx`
- `src/components/RouteSummary.jsx`
- `src/components/VerifyEmail.jsx`
- `src/components/map/RideMap.jsx`
- `src/components/ui.jsx`
- `src/context/ToastProvider.jsx`
- `src/context/auth.js`
- `src/context/toast.js`
- `src/hooks/useGeolocation.js`
- `src/hooks/useLive.js`
- `src/hooks/useMisc.js`
- `src/hooks/useRoute.js`
- `src/pages/AssistantPage.jsx`
- `src/pages/FindPage.jsx`
- `src/pages/HomePage.jsx`
- `src/pages/MyRidesPage.jsx`
- `src/pages/NotificationsPage.jsx`
- `src/pages/PaymentsPage.jsx`
- `src/pages/RideDetailsPage.jsx`
- `src/pages/SafetyPage.jsx`
- `src/pages/admin/AdminApp.jsx`
- `src/pages/admin/panels.jsx`
- `src/services/admin.js`
- `src/services/assistant.js`
- `src/services/map/config.js`
- `src/services/map/geocoding.js`
- `src/services/map/routing.js`
- `src/services/notifications.js`
- `src/services/payments.js`
- `src/services/rides.js`
- `src/services/social.js`
- `src/services/users.js`
- `src/utils/booking.js`
- `src/utils/errors.js`
- `src/utils/fare.js`
- `src/utils/format.js`
- `src/utils/geo.js`
- `src/utils/image.js`
- `src/utils/insights.js`
- `src/utils/nlParser.js`
- `src/utils/search.js`
- `src/utils/share.js`
- `src/utils/validation.js`
- `tests/rules/security.test.js`
- `tests/rules/vitest.config.js`
- `tests/unit/core.test.js`
- `vercel.json`

## Removed files (19)
- `public/icon.png`
- `src/App.css`
- `src/assets/hero.png`
- `src/assets/react.svg`
- `src/assets/vite.svg`
- `src/components/Layout.module.css`
- `src/components/LiveMap.jsx`
- `src/components/LiveMap.module.css`
- `src/components/PlaceSearchInput.module.css`
- `src/index.css`
- `src/pages/AuthPage.module.css`
- `src/pages/HomeFeedPage.jsx`
- `src/pages/HomeFeedPage.module.css`
- `src/pages/LiveTrackPage.module.css`
- `src/pages/PostRidePage.module.css`
- `src/pages/ProfilePage.module.css`
- `src/pages/RideChatPage.module.css`
- `src/utils/geocodeSearch.js`
- `src/utils/rideRequests.js`

## Unchanged (1)
- `.oxlintrc.json`
