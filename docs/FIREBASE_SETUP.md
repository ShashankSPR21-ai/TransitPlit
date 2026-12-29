# Firebase setup (Spark plan)
1. In the Firebase console, open your project (or create one) and register a **Web app**. Copy its config into `.env.local`.
2. **Authentication → Sign-in method:** enable *Email/Password* and *Google*.
3. **Authentication → Settings → Authorized domains:** add `localhost` and your deployed domain.
4. **Firestore Database:** create it if needed.
5. **Back up your current rules** (Firestore → Rules → copy), then deploy:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore --project YOUR_PROJECT_ID
   ```
   Index builds take a few minutes.

## Create the first admin
1. Sign up in the app and verify the email.
2. Authentication → Users: copy that account's UID.
3. Firestore → Start collection `admins` → document ID = the UID → any field (e.g. `addedBy: "console"`).
4. Open `/admin` and sign in.

No client can write to `admins`, so nobody can promote themselves. Use a separate account for administration: admins cannot approve their own verification or disable themselves.

## Not available on Spark
| Operation | What this app does | To do it fully |
|---|---|---|
| Disable or delete an Auth account | `accountStatus/{uid}` blocks all writes and locks the app UI | Console → Authentication → Disable user |
| Push or scheduled reminders | In-app notifications; reminder shown on Home | Blaze + Cloud Functions + FCM |
| Profile photo storage | 160 px JPEG inside `publicProfiles` | Cloud Storage (needs Blaze) |
| Phone (SMS) sign-in | Removed | Firebase Phone Auth (SMS needs billing) |
