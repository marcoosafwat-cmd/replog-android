# RepLog v7

Offline gym log. Your data stays on your phone (IndexedDB). No account, no cloud.

## Before you switch
If you use an older RepLog, open History and tap Export Backup. Keep that file.

## Publish on Netlify
1. Sign in at app.netlify.com.
2. Existing RepLog site: open it, go to Deploys, and drag the unzipped folder in. Keeping the same address keeps your data.
3. New site: use "Add new site" > "Deploy manually" and drag the unzipped folder in.

Menu names on Netlify can change. Any static HTTPS host works.

The app contains no training history.

## Install on Android
1. Open the site address in Chrome, while online.
2. Tap the menu (three dots), then "Install app" or "Add to Home screen".
3. Open RepLog from the new icon and leave it open a few seconds.
4. Turn on airplane mode, close the app and reopen it to confirm it works offline.
5. In Backup, check "Protected storage".

## First launch
- Same address as v5 or v6: your log moves over automatically.
- New address: the app starts empty. In Backup, restore your latest backup file.
- No backup at all: restore `replog-history-backup.json` (sent separately; your log up to Dec 28, 2026). Do this only while the app is empty, because restore replaces everything.
- Updating from v6: after publishing, close the app completely and open it again. Repeat once if the old screen is still there.

## Back up (weekly, or after a workout you care about)
1. Backup > Export backup. The file `replog-backup-DATE.json` goes to Downloads.
2. Upload it to Google Drive.

The file holds all sets, the exercise list and your own photos. Built-in pictures are part of the app, so they are not repeated in it.

## Restore or move to a new phone
1. Install RepLog on the phone.
2. Download the backup file from Drive.
3. Backup > Choose backup file, then confirm. It replaces, it does not merge.

Uninstalling Chrome or clearing site data erases the log. Only a backup brings it back.

## Reports on the laptop
On the phone: Reports > pick a period > PDF or CSV, then send the file to your laptop (for example through Drive).
To view reports inside RepLog on the laptop, open the site there and restore a backup.

## Publishing changes
Edit the files, change `VERSION` in `sw.js` (for example `replog-v7.1`), and add any new file to `ASSETS`.
Deploy. The phone shows "New version ready. Tap to update." Your data is not touched.
