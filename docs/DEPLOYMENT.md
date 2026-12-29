# Deploy to Vercel
1. Push the project to a Git repository.
2. Vercel → New Project → import. Framework preset: **Vite**. Node.js version: **24.x**.
3. Add the `VITE_FIREBASE_*` variables (plus any optional ones from `.env.example`).
4. Deploy, then add the Vercel domain under Firebase Authentication → Authorized domains.
5. Deploy rules and indexes (`docs/FIREBASE_SETUP.md`, step 5).

`vercel.json` already handles client-side routes and security headers. HTTPS (needed for GPS and PWA install) is automatic.
