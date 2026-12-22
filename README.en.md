# Natural Disaster Alert System

[简体中文](README.md) · [Open the website](https://geowarning.cn/)

A static, mobile-friendly site for checking disaster reports and finding preparedness resources. The interface supports Chinese, English, Spanish, French, Italian, and Japanese. Switch between light and dark themes on Main. The browser remembers your choice.

## What you can do

| Page | Features |
| --- | --- |
| Main | See live Global, China, and U.S. summary cards (plus an additive Europe & Japan regional monitor row), a scroll-responsive 3D globe background, and immediately loaded Historical Analytics. Open any summary card to view the related records. |
| China | Choose a province, city, or district. Tap a city dot on either China map to jump to that city's warnings. Use **Open larger map** for a bigger view. Warning details include affected areas, recommended actions, expiry countdown, copyable brief, optional read-aloud, local rescue links, and the original notice when available. Secondary hazards are described qualitatively. |
| Global Alerts | Explore earthquakes and GDACS reports on the 2D/3D world map. Open the **Live disaster list** dialog, use the **Major / Urgent only** filter, toggle **Tectonic plates** and **Watch radii** layers, and inspect shaking intensity (MMI), felt reports, tsunami flag advisory banners, copyable briefs, optional read-aloud, and local rescue links. The map panel and list show GDACS reports in update order. Earthquake magnitudes use an amber-to-red scale. |
| U.S. weather alerts | Read National Weather Service bulletins by state or territory with CAP 1.2 urgency/certainty/response chips, live expiry countdowns, **Major / Urgent only** filter, **Warning polygons** overlay, copyable briefs, optional read-aloud, and local rescue links. Open a bulletin for the issuing office, dates, affected area, and original instructions when supplied. |
| Regional official feeds | View Europe (MeteoAlarm across 30+ national agencies) and Japan (JMA seismic & tsunami advisories) with honest status indicators distinguishing awaiting, current, outdated, and unavailable states. |
| Sources & coverage | Look up the coverage limits, collection schedule, source definitions, and official links for each feed. |
| Database and rescue contacts | Browse collected historical records and find relief organizations or official directories by country or region. |
| Guide, Tools, and Products | Read preparedness guides, use first-aid cards, checklists, a printable family emergency plan, the Quick Safety Check-In message generator, and updated interactive mini-games (with wind banner, 5-second countdown, buzzer-beater saves, and callout feedback). |
| Settings | Change language, text size, contrast, motion, theme, Low-Bandwidth Crisis Mode, browser reminders (5-minute polling option, optional alert chime, overnight Quiet Hours with Red/Extreme override, per-place watch radius & hazard filters), Alert Inbox, Offline Readiness & JSON backup/restore, System Status & static Atom/GeoJSON feeds, keyboard shortcuts (`/` or `Ctrl/Cmd+K` search, `?` help), and PWA install/shortcuts. |

## Where the data comes from

GitHub Actions collects the China, GDACS, earthquake, Europe MeteoAlarm, and Japan JMA data. GitHub Pages serves the resulting snapshots. Normal browsing and local development require no API keys.

- **U.S. weather alerts:** The browser checks the NWS API on open and every 10 minutes while visible. When a direct request fails, GeoWarning shows the latest published NWS snapshot with its original collection time. The U.S. state map shows the highest reported severity for each state and lists bulletin counts using NWS zone codes. Snapshot collection runs on a 10-minute schedule, subject to GitHub Actions delays. [NWS API documentation](https://www.weather.gov/documentation/services-web-api)
- **China warnings:** WeatherCN, a data service authorized by the China Meteorological Administration. The provider reports at city level. District filtering uses place names in the official text. Broad city notices may apply to all districts. The scheduled collector rotates through 77 configured cities, normally four per 15-minute slot, with a rolling limit of 450 attempts in 24 hours. Separate weather readouts may use Open-Meteo.
- **Global hazards:** The live map and list check the official GDACS RSS and USGS earthquake feeds every three minutes while visible. **Update data** checks immediately. Published snapshots provide a fallback when either direct feed is unavailable. If a manual check still shows overdue data, **Request a published update** opens the GitHub collection request form.
- **Earthquake and GDACS snapshots:** Each collector is scheduled every five minutes, subject to GitHub Actions delays. Scheduled earthquake collection uses USGS. A manual earthquake workflow may use APIZERO when configured.
- **Regional official feeds (Europe & Japan):** Scheduled GitHub Actions workflows collect Europe MeteoAlarm CAP/Atom warnings (every 30 minutes) and Japan JMA open JSON seismic & tsunami advisories (every 20 minutes). No API keys are required.
- **Open syndication feeds (Atom 1.0 & GeoJSON):** Site preparation generates four static feeds from published snapshots (`public-data/feeds/global-major.xml`, `us-severe.xml`, `china-active.xml`, and `all-active.geojson`) for RSS/Atom readers and downstream tools with no external backend required.
- **History and rescue contacts:** The archive contains records collected by this project. The rescue directory covers listed organizations and public contact resources. It does not provide dispatch or verify current availability.

**Refresh published data** reloads the latest published snapshot. On the China page and expanded map, **Update data** opens a GitHub issue form. Sign in and submit it to request a collection run, subject to shared limits. See the [collection and deployment guide](backend/README.md) for setup, quota rules, and GitHub Actions secrets.

## How to read stale or missing data

China map dots retain the original time and result of the last successful check. Green means no alerts at that check, yellow means alerts were found, and red means at least one red alert was found. A dashed ring marks a historical result, including when a China result is more than six hours old. Gray means there is no prior result.

When GDACS updates are overdue, dashed markers show last-reported locations whose current status is unconfirmed. Europe and Japan regional feeds explicitly show awaiting, outdated, or unavailable states when no recent verified check exists—never implying safety. Neither archived records nor an empty list can establish that an area is safe. Follow current instructions from local authorities and call your local emergency number in an emergency.

After visiting online, the safety guide can be read offline in the same browser. Browser reminders and the Alert Inbox only check and record while the page is open and cannot replace official emergency notifications. The snapshot download counter in Settings records this browser's attempts, including failures.

## Run locally

Use Python 3 to serve the site over HTTP. From the repository root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. The site uses the repository's published snapshots, which may be stale. No compilation or package install is needed.

Use Node.js 22 or newer and Python 3 to run the checks:

```sh
node --test backend/*.test.mjs
python3 -m unittest discover -s backend -p "test_*.py"
```

To exercise site preparation and generate the search catalog and four static syndication feeds without changing tracked files, stage a copy and serve that instead:

```sh
site="$(mktemp -d)"
cp -R index.html CNAME favicon.svg sw.js manifest.webmanifest robots.txt sitemap.xml css js assets public-data "$site/"
ALLOW_STALE_DATA=1 node backend/prepare-site.mjs "$site"
python3 -m http.server 8000 --directory "$site"
```

## Repository layout

- `index.html`, `css/`, `js/`, and `assets/` contain the static site.
- `public-data/` contains published warnings, disaster records, and directory data.
- `backend/` contains collectors, tests, and site preparation scripts.
- `.github/workflows/` contains collection and GitHub Pages publishing workflows.
