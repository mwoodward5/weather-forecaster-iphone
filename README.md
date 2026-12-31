# Weather Forecaster — iPhone edition

A small, fast, installable weather app for iPhone (and any modern phone). It was
built as the Apple-friendly companion to the **Weather Forecaster** app on the
downstairs Sony TV, because the TV app (`com.bitltd.pogodnik`, Pogodnik UA) is
Android-only and has no iPhone app in the App Store.

## Features

- Current conditions, next 24 hours, 7-day forecast and ten detail cards
- Mission Viejo, California by default, with city search and "use my location"
- °F / °C toggle, remembered between visits
- Installable to the iPhone Home Screen (Safari → Share → Add to Home Screen)
- Offline shell + last forecast saved; auto-refreshes every 10 minutes
- No account, no tracking, no ads, no API key in the browser
- Forecast data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)

## Run locally

```powershell
python -m http.server 8898 --bind 127.0.0.1
# open http://127.0.0.1:8898/
```

## Files

- `index.html`, `styles.css`, `app.js` — the app (vanilla JS, no build step)
- `manifest.webmanifest`, `sw.js`, `icons/` — install and offline support
- `apple-touch-icon` is `icons/icon-180.png`

## Install on iPhone

1. Open the published URL in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open the new Weather icon from the Home Screen.

The published copy is served by GitHub Pages from this repository.
