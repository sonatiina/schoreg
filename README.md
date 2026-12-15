# SchoQueue — OAA Virtual Office

The existing Registration Assistants **Log Sheet** is the source of truth.
Volunteers update the existing dropdowns in Sheets, and the Vercel dashboard
reads the current session every 10 seconds. No duplicate queue editing is
needed. Nothing writes back to or changes your original spreadsheet.

## Queue rules

| Column | Field |
|---|---|
| B | Queue number |
| C | Addressed? |
| E | Scholar/caller name |
| I | Consultation outcome |

- `Now Serving` → current consultations (supports multiple scholars).
- `Waiting Main Room` → main waiting queue, in spreadsheet row order; first is Up Next.
- `BR Waiting` → breakout waiting queue.
- `Yes`, `No`, and blank → excluded unless changed to an explicit active status.
- Any of the five recognized completed/left outcomes in column I removes the row from the active queue.
- Session headings like `DECEMBER 16 - AM` separate blocks. The default view selects the current date and AM/PM in Asia/Manila. Volunteers may choose a different session.
- Only active queue numbers, names, and session labels go to an authenticated volunteer. Concerns, responses, remarks and other fields are not returned.

## 1. Google Sheets and Apps Script

1. Add `Now Serving` to the existing **Addressed?** dropdown in column C.
2. Open the registration spreadsheet → Extensions → Apps Script.
3. Copy the contents of `Code.gs` into the script editor (do not overwrite any existing unrelated functions; create a new project or integrate separately if there is already a conflicting doPost).
4. Generate two distinct long random secrets locally, e.g. run twice:

   ```sh
   openssl rand -hex 32
   ```

   The first is the backend API key. The second is the volunteer link token.
   Never commit either to GitHub.
5. In Apps Script Project Settings → Script properties, add
   `SCHOQUEUE_API_KEY` with the first value.
6. Select and run `setupSchoQueue` once, authorize read access to the spreadsheet.
   It records the spreadsheet ID in script properties without editing the sheet.
7. Deploy → New deployment → Web app. Execute as yourself and choose the access
   setting that permits the Vercel server to call the web app (usually Anyone).
   The web app refuses all GET requests and POST requests without the backend
   key. Keep the spreadsheet private. If the organization does not permit this
   deployment access setting, stop and use an organization-approved integration.
8. Copy the deployed URL ending in `/exec`. Do not share the backend API key.

## 2. Configure Vercel

In your existing Vercel project → Settings → Environment Variables, add:

| Name | Value |
|---|---|
| SCHOQUEUE_SCRIPT_URL | Apps Script web app /exec URL |
| SCHOQUEUE_API_KEY | Same first secret as the Apps Script property |
| SCHOQUEUE_VOLUNTEER_TOKEN | Second random secret from above |

Set these server-side variables for the intended environment. Redeploy after
saving them. The server function at `/api/queue` validates the volunteer token,
then calls the Apps Script with the separate backend key. Responses are not
cached. No secrets or actual scholar names belong in source code.

## 3. Volunteer link

Append the volunteer token to your deployed website as a URL fragment:

```text
https://schoreg.vercel.app/page.html#volunteer=SECOND_SECRET
```

Replace SECOND_SECRET with the second generated value. Volunteers opening this
link see queue data without typing a password. The regular page.html URL shows only aggregate main-room and breakout-room waiting counts for the current AM/PM session, refreshed every 15 seconds. It cannot retrieve names, queue numbers, or historical sessions. Unauthorized private requests are rejected. Anyone who obtains the full
volunteer link can see active names, so share it only within the authorized team.
Do not screen-share the private dashboard to unauthorized people. Rotate the
volunteer token in Vercel and redeploy if access needs to be revoked.

## Testing

- Local static design preview: open `page.html?demo=1` using Live Server or
  `npx serve .` (demo shows fictional data only).
- Open the ordinary deployed URL and confirm the aggregate waiting count appears with no names or individual queue numbers.
- Open the private link and choose a session with test entries.
- Change one test entry from Waiting Main Room to Now Serving; wait up to
  approximately 10 seconds and confirm the next entry shifts.
- Mark that entry Yes or select a completed outcome; verify it disappears.
- Confirm BR Waiting entries appear in the separate breakout list.
- Use a separate device to verify the same changes are visible.

The screenshots saved locally may contain personal information and are excluded
from Git and Vercel via ignore rules. Do not force-add them or upload them.
The displayed schedule is December 14–19, 2026, with regular weekday hours and a Saturday morning session ending at noon. Update it before the next registration period. The separate form links were not provided, so the
OAA Scholars Hub remains the verified direct link.

No production Apps Script deployment or environment variables have been set from
this workspace. Test with fictional queue entries before using real scholar data.
