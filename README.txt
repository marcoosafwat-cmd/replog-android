RepLog v4.3

- Workout sets are saved automatically in this browser/device (localStorage). There is no separate Save button.
- Open DATA & BACKUP from the home screen, or open History, to export or import a JSON backup.
- Export includes workout records, custom exercise entries, hidden exercises, and custom exercise photos.
- Import replaces the current local data after a confirmation prompt. Export first if you need a copy of current data.
- To remove an exercise, open its edit (pencil) control and choose DELETE EXERCISE. The exercise is removed from the exercise library; historical workout records remain in History.
- Custom photos are compressed before being stored locally.
- Host the folder on HTTPS for PWA installation/offline caching.


Mobile-first additions in v4.3:
- Service worker registration is enabled automatically on HTTPS, with offline asset caching.
- The app requests persistent browser storage where supported to reduce automatic storage eviction.
- Install RepLog from the in-app install prompt, or use the browser menu > Add to Home Screen.
- History includes date-filtered CSV export and a print-ready report that can be saved as PDF.
- CSV files open in Excel or Google Sheets on a laptop.
- The phone remains the primary device; report exports are copies and do not sync data between devices.
