RepLog v5.0.0 — Mobile-first offline workout tracker

DEPLOYMENT
1. Upload the contents of this ZIP to a static HTTPS host (Netlify is supported).
2. Open the deployed HTTPS URL in Chrome on Android.
3. Wait for the first page load to finish, then use Install App or Chrome menu > Add to Home screen.
4. Do not use Android's content:// file preview as the installed/offline deployment. The stylesheet is inlined as an additional local-preview safeguard, but Service Worker/PWA installation requires HTTPS or localhost.

STORAGE
- IndexedDB database: replog-phone / app-data / workout-database.
- On first launch, the app migrates the existing replog.v2 localStorage data into IndexedDB.
- A localStorage compatibility mirror is retained for recovery/older builds.
- Persistent storage is requested where supported.
- Data stays on this device. No account or cloud sync.

BACKUP
- Open History > Export Backup to download JSON.
- Keep a copy in Google Drive manually.
- Restore through Import Backup. Import validates the records array and asks before replacing current data.
- Export a fresh backup before restoring.

OFFLINE
- Service Worker cache is versioned replog-v5.0.0.
- App shell and all bundled exercise images are precached on installation.
- New versions replace only old app caches; workout data in IndexedDB is not cleared.

NOTE
- Reports export to CSV and print/PDF from the device.
- Browser storage can still be cleared by the user or operating system; keep regular backups.
