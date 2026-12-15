# SchoQueue — OAA Virtual Office

A small, responsive queue display based on the supplied OAA virtual office reference.
The left column contains instructions, links and contacts; the right column shows
the office status, now serving, up next, and an editable waiting queue.

## Preview locally in VS Code

Open `page.html` in your browser, or start a local server in this folder:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000/page.html. Click **Edit queue**, fill in the fields,
and click **Update queue**. This mode stores changes in your browser only (including
other tabs from the same local address). It is suitable for screen sharing, not
for broadcasting updates to separate devices.

## Shared live queue with Google Sheets

1. Create a new private Google spreadsheet. Open **Extensions → Apps Script**.
2. Paste the contents of `Code.gs` into the default script file.
3. Add an HTML file named `page` and paste in the entire contents of `page.html`.
4. In Apps Script Project Settings, under **Script properties**, create a property
   named `STAFF_PASSCODE` and enter a strong, unique passphrase (do not commit
   this passphrase or share it with scholars).
5. Select and run `setupSchoQueue` once in the editor. Grant the requested
   permissions. This creates the queue sheet.
6. Deploy as a web app using **Deploy → New deployment → Web app**. Execute as
   the owner (Me), and choose who can access based on your Ateneo account and
   organization settings. The page is public to those granted deployment access,
   while queue writes require the staff passcode. Keep the spreadsheet private.
7. Share the deployed web app URL with scholars; facilitators can click
   **Edit queue**, enter the staff passcode and update the queue. Visitors' dashboards
   poll for changes every five seconds. You can also change the values in cells
   B2:B5 of the SchoQueue sheet directly; B6 tracks saved web edits, so manually
   edited entries do not automatically update that timestamp.

No live Google deployment has been created by this repository. Google Workspace
administrators may restrict the web app's allowed audience. Only display queue
numbers, not names, emails, or sensitive concerns. Staff should coordinate edits
to avoid overwriting each other's waiting lists.

## Notes

- Office dates, instructions and contact references were transcribed from the
  supplied screenshot. Update the schedule in `page.html` before the next office session.
- The OAA Scholars Hub links directly to https://go.ateneo.edu/OAAScholarsHub.
- Separate form URLs were not supplied; their names are listed without fabricated links.
