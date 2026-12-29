# Migrating existing data
Nothing is renamed or deleted. No script is required.

## Before deploying
1. Export or back up Firestore, and copy your current security rules. The original ZIP had no rules file, so whatever is live in your console was not reviewed.
2. Deploy rules, indexes and the new app **together**. The old app will stop working against the new rules (for example, its phone login and direct approvals are blocked).

## What happens to old data
| Data | Behaviour |
|---|---|
| `users/{uid}` | Kept. `publicProfiles/{uid}` is created at that user's next verified sign-in. |
| `users.idVerified`, `users.collegeVerified`, `rides.hostIdVerified` | Ignored: they were self-asserted. Users request verification again. |
| `rides` without `status` | Treated as `open`. |
| `rides` without `departureAt` | Hidden from discovery 24 h after posting; still in the host's history. |
| `rides.pendingRequests` without a `requests` document | Accept, reject and cancel still work; the document is created then. |
| `rides.riders`, `maxSeats` | Same meaning (`maxSeats` includes the host). |
| `rides/{id}/messages` | Unchanged; now readable only by the host and confirmed riders. |

Users who have not opened the new app yet have no public profile, so they show without a badge or photo. Their old rides work as above.
