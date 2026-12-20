# Country Days Tracker

A static [browser app](https://aobolensk.github.io/country-days/) for tracking stays by country. It uses Vanilla JavaScript, Dexie.js, and IndexedDB for local persistent storage.

## Features

- Switch between English, Simplified Chinese, Russian and German from the profile icon. The language is saved on this device.
- Log stays by country or territory from the dashboard or calendar.
- Filter by year and compare days by country, travel area, or year.
- Browse all countries and territories, track progress by travel area and review visit history through today.
- World map of visited and upcoming countries, with past and planned stay details.
- CSV import and export using `country,start_date,end_date,notes` columns.
- [Google Drive sync](docs/google-drive.md) across devices, with optional automatic sync and conflict resolution.
- PWA manifest and service worker for a browser-installable experience on localhost or HTTPS.

Stays include both arrival and departure days. Open stays count through today. The dashboard includes planned stays with an end date. Country totals sum each stay, while area and yearly totals count shared dates once. The map counts days through today.

## Run

Serve the folder with any static file server:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

```sh
npm ci
npm test
pre-commit run --all-files
```
