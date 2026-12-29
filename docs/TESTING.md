# Testing
```bash
npm run lint && npm test && npm run build
npm run test:rules      # Java 21+; downloads the Firestore emulator on first run
```

## Run by the author of this upgrade
- Lint, production build, 15 unit tests.
- 22 browser checks in Chromium using the **Firebase Auth emulator** and an **in-memory stand-in for Firestore**, with map tiles, search and routing **mocked**: protected routes, signup and verification, posting, search, booking, chat, tracking with simulated GPS, reviews, notifications, payment records, assistant parser, safety, admin, mobile overflow.

## Not run: please do these on your Firebase project
- [ ] `npm run test:rules` (the emulator could not be downloaded, so **the rules have never been executed**)
- [ ] Deploy rules and indexes without errors
- [ ] Two accounts on two devices: post, request, accept, chat, notifications
- [ ] Two host tabs accepting the last seat at once: only one succeeds
- [ ] Non-participant cannot open another ride's chat or tracking
- [ ] Google sign-in, verification and password-reset emails
- [ ] Real worldwide search and road routes; try several countries
- [ ] GPS on a real phone, including "deny"
- [ ] Admin: stats load (needs indexes), verify, disable, cancel, reports
- [ ] Install as PWA and check the offline page
- [ ] Optional AI and Razorpay functions
