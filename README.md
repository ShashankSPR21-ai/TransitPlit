# TransitSplit

Mobile-first ride pooling: React 19 + Vite, Firebase Auth + Cloud Firestore (Spark plan), Leaflet with OpenStreetMap data.

## Quick start
Needs Node 24.12+ (required by the Firebase SDK).

```bash
npm install
cp .env.example .env.local     # add your Firebase web config
npm run dev
```

**Before the first deploy, read `docs/MIGRATION.md`.** Publishing the new rules replaces whatever rules your project has now.

## Commands
| Command | Does |
|---|---|
| `npm run dev` / `build` / `preview` | Develop, build, preview |
| `npm run lint` | oxlint |
| `npm test` | Unit tests |
| `npm run test:rules` | Security-rules tests on the Firestore emulator (Java 21+) |

## Documentation
- `docs/AUDIT.md`: audit of the original project and every file change
- `docs/FIREBASE_SETUP.md`, `docs/DEPLOYMENT.md` (Vercel), `docs/MIGRATION.md`
- `docs/DATABASE.md`: schema, booking state machine, access rules
- `docs/MAPS.md`, `docs/AI.md`, `docs/PAYMENTS.md`
- `docs/TESTING.md`, `docs/LIMITATIONS.md`

## Layout
```
src/  firebase/ context/ hooks/ services/ (Firestore + map providers)
      utils/ (pure logic) components/ pages/ (admin/ is the console)
api/  optional Vercel functions (AI, Razorpay)
```
