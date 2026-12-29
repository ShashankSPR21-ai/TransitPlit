# Assistant
Works with no setup: `src/utils/nlParser.js` reads pickup, destination, date and time from plain English, then the normal search ranks rides.

## Optional: Claude for looser phrasing
In Vercel set `ANTHROPIC_API_KEY` (server only), optionally `ANTHROPIC_MODEL` (default `claude-haiku-5-5`), and `VITE_AI_ENABLED=true`. Redeploy.

`api/assistant.js` verifies the Firebase ID token, limits requests per instance, and returns search terms only. It has no database access, so it cannot book, approve or change permissions. Any failure falls back to the built-in parser. API calls are billed to your Anthropic account; set a spend limit.

Run functions locally with `npx vercel dev`; plain `npm run dev` does not serve `/api`.
