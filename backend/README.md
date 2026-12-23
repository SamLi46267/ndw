# GitHub-only warning collection

No separate server or hosting account is required. GitHub Actions collects
warnings; GitHub Pages serves the website and `public-data/warnings.json`.
Browsers never call the weather provider.

## Enable

1. Add repository Actions secret `WEATHERCN_API_KEY` in GitHub Settings → Secrets
   and variables → Actions. Enter its value there, never into source files.
2. Merge these changes into `main`. In Settings → Pages, select GitHub Actions.
3. Enable Actions and manually run **Collect China warnings** once to initialize or refresh data. **Deploy to GitHub Pages** publishes site changes.
4. Permit the workflow token to write the `ndw-data` branch. If branch rules
   prevent this, the workflow fails before making provider calls.

The first eligible run reserves and checks all remaining map cities (at most
77 requests), paced at least 300ms apart. This one-time warm-up uses the same
450-call cap and persisted quota ledger; interrupted reservations still count.
The dedicated collector runs at minutes 4, 19, 34 and 49 each hour (UTC),
with four cities per elapsed 15-minute slot. If GitHub delays a run, the next
eligible run catches up missed slots, up to one 77-city rotation and the remaining
rolling quota. Catch-up can spend more requests in one run, but never raises the
450-attempt daily limit. After successful checks, a city becomes due again
at 4 hours 45 minutes. With a regular scheduler the full rotation takes about
five hours. A 15-minute slot allows up to four requests, about 384 calls/day
before the rolling cap. GitHub scheduling or deployment delays can extend the
time between published checks.
Initial coverage normally fills in the first collection run; missing cities appear unknown.
Manual runs cannot bypass the 15-minute collection gap or the 450-attempt
rolling 24-hour cap. Other applications using the key consume additional quota.

The site's **Refresh published data** button downloads the latest published
snapshot. Maintainers can request collection directly in the repository using
the `data-update.yml` issue form. Issues with the exact title
`[Data update] Refresh warning data` trigger the same trusted-main deployment
collector and quota ledger. The workflow closes the request after deployment
and the published-data check succeed.

The collector commits quota reservations BEFORE requests. Failed and interrupted
requests count against the cap. The `ndw-data` branch preserves quota history,
rotation position and last good results. The collector also wakes when a trusted
source deployment or GDACS or NWS run completes. Those wake-ups attempt catch-up
only when a city is missing or its check is at least five hours old. They use the
same cooldown and quota. Reservations stay charged through the latest possible
start of each request, even if a job is interrupted. Interrupted and failed city
checks return to the rotation within a later slot's quota. A provider 429 response
pauses WeatherCN calls for at least 30 minutes and honors longer Retry-After values.
Only a successful HTTP 200
warning array can update a city's check. A valid empty array clears the last
warning list. Do not delete or reset the ledger branch while using the same key.

Snapshot reads are shared across cities and cached for one minute per page.
Each result retains its original successful-check time. Live status becomes
unavailable after six hours or when the browser cannot verify the snapshot.
The site shows an official warning link in this state. Ordinary weather and location lookup remain disabled to prioritize
warning coverage. This is periodic coverage, not instant emergency notification.

Only public assets and the snapshot enter the Pages artifact. The API key stays
in Actions Secrets. The data branch contains warning data and quota metadata.
The collector reserves and checks cities under its own concurrency lock. All
Pages publishers share a separate lock and read the latest completed China
snapshot before staging. Any of those publishers can carry a completed China
collection if its own Pages job was replaced. The workflow commits the snapshot
and archive to `main` after Pages serves and verifies the staged snapshot.
Refresh and Rescan only download public JSON and never call WeatherCN directly.
Do not edit the generated JSON by hand.

## Active alert observations

The collectors retain the most recent verified observation in each UTC hour for
31 days under public-data/alert-observations. Global counts unique active GDACS
current-feed events. U.S. counts effective, unexpired NWS warning messages after
updates and cancellations. China counts unique effective WeatherCN notices for
each monitored city at its successful check time. A confirmed empty response
can be zero. A failed or ambiguous observation produces a gap. These counts
describe snapshots, and are separate from issues recorded in alert archives.

The China ledger saves observations with completed collections even when Pages
publication is delayed. Existing checked snapshots on main seed the series by
running `node backend/alert-observations.mjs REGION --seed` from a full checkout,
where REGION is `global`, `us`, or `china`. Seeding only reads Git and local JSON.
No collection depends on browser traffic.

## Optional visitor analytics

Add `geowarning.cn` under **Cloudflare → Web Analytics → Add a site**.
Copy the public `token` from the manual installation snippet into
`cloudflareWebAnalyticsToken` in `js/config.js`, then bump the config script
version in `index.html`. Leave the token empty to disable analytics.
GitHub Pages hosting and DNS can stay in place.

The beacon loads after visitors accept the first-visit analytics prompt or opt
in through **Settings → Visitor analytics**. Each new tab session asks again. Within a tab session,
the choice survives reloads and can be changed in Settings.
It measures page loads and browser performance. Internal hash-route tracking
is disabled to avoid tracking navigation through location and search
routes. See [Cloudflare's manual setup](https://developers.cloudflare.com/web-analytics/get-started/)
and [data collection FAQ](https://developers.cloudflare.com/web-analytics/faq/).

## Reliability and offline behavior

Map cities show their actual successful-check time. Labels are thinned to avoid
overlap; all markers remain selectable with touch or keyboard. Selecting a city
shows freshness and a separate action to open its warnings. The six-hour maximum
age remains unchanged and does not imply real-time coverage.

Secondary hazards are descriptive guidance, without numerical probability claims.
Warning details prioritize actions, area, authority and publication/check times.
The Chinese original is available in a labeled disclosure; source links are
shown only when the provider supplies a valid HTTPS URL. Missing issue times
are not fabricated from the current time.

The service worker caches the app and safety knowledge after a successful online
visit. It never caches `public-data/warnings.json`. Offline pages show an explicit
notice and unknown warning status, while Guide content remains usable. Storage
is browser-specific and can be cleared or evicted. Notifications still require
the page to remain open, and background tabs can delay checks; there is no server
push or guarantee of emergency notification.

Before staging a China update, the workflow validates the payload and requires a
new successful check within six hours. It checks every referenced asset and
hashes static assets into the offline cache version. The post-deploy check
compares the snapshot served by Pages with the staged file without WeatherCN
calls. GitHub can delay or drop scheduled runs. Recovery depends on other
repository activity and the available quota, and provider errors can reduce coverage.

## Running local checks

Use Node.js 22+: `node --test backend/*.test.mjs`.
Serve the site with `python3 -m http.server 3000`. Run the synthetic homepage
checks with `python3 tools/check-local-warnings.py` using Playwright and Chromium.
The committed snapshot mirrors the last published data; tests use fake provider
responses and consume no quota. The collector CLI is intended for Actions and pushes its
data commits; do not run it locally unless that is intended.

## GDACS live versus history

The GDACS SEARCH endpoint returns records in a date range, including disasters
that have ended. `iscurrent` alone does not establish that a disaster is ongoing.
Live requires an explicitly current report with valid UTC start/end dates whose
interval contains the present time. Ended, future, undated, disappeared and
superseded episodes are excluded from Live. This is a conservative display rule
based on GDACS reports, not independent confirmation of conditions on the ground.

Every successful GDACS collection (including a valid empty result) first saves
complete GeoJSON records to `public-data/gdacs-disaster-history.json`, which both
History and Database read, then writes only active events to `gdacs-events.json`.
A failed request leaves both files intact. Older episodes and original locations
remain in history. `--reconcile` uses this same path; the older `gdacs-history.json`
summary is retained for compatibility but is no longer updated.
The browser also checks dates when rendering, so expired cached records cannot
remain live just because the next collection has not run. Historical ranges use
the event's reported start/end interval, including long-running disasters.

## Alert retention and rescue directory

China collection now archives every observed alert revision in the quota ledger
and publishes `china-warning-history.json`, exposed by the China tab in Database.
A successful empty refresh does not delete previous alerts. Existing published
alerts seed the archive; unobserved past alerts cannot be reconstructed reliably.
Earthquake refreshes append to the persistent archive, and daily historical
backfills no longer delete events older than 24 months. GDACS records remain
retained by event/episode. The combined global and U.S. collector saves each validated feed against fresh main before entering the Pages queue.

This is an archive of collected records, not a complete history of every disaster:
China coverage is limited to configured cities and collection intervals, USGS
historical backfills query magnitude 2.5+, and GDACS collection covers WF/FL/TC/DR.
Source outages and provider retention can leave gaps.

`public-data/rescue-contacts.json` is derived from the official IFRC GO public
country fixtures, with source commit URL and retrieval date embedded. It links
national Red Cross / Red Crescent societies and official local-branch directories;
it is not a complete dispatch-ready list of every rescue team. No phone numbers
were inferred from that dataset. China emergency numbers are separately labeled.
Refresh the directory against IFRC's current official sources when available;
retrieval of the public fixture is not verification that each linked contact is
still operational. No API credentials or personal contact records are included.


## Current GDACS publication (2026-11-14)

Live now uses the official https://www.gdacs.org/xml/rss.xml current-event feed,
enriched with SEARCH API details. `todate` is retained as a reporting-period
boundary, not treated as confirmed closure. Current membership is verified at
collection time and expires from Live after 30 minutes without another successful
check. Removed events remain in the archive. This supersedes the earlier strict
start/end interval rule above; current listing is not on-site verification.

The combined global and U.S. workflow requests collection every five minutes.
The runner checks USGS, GDACS and NWS independently. A failed or incomplete
response cannot replace a published snapshot. The save step takes a fresh
checkout of main and checks both provider timestamps and collection times.
It reapplies winning feeds and their archive changes on a concurrent write,
up to four attempts. Partial failures surface on the run even when other
feeds can publish. Only publication uses the shared Pages concurrency group.
A replacement publish job reads the latest saved main. Check the run list,
the individual collection and publication steps, and the published timestamps
separately. Missing scheduled runs leave gaps even if all recorded jobs pass.

## Delayed GDACS updates (display policy)

Collection age is not incident closure. The map retains the last successfully
listed GDACS events when updates are overdue (30 minutes), with dashed markers,
last-check time and an explicit unconfirmed-status notice. A successful current
feed refresh still removes events no longer listed from the map and preserves
them in history. This supersedes the previous 30-minute visibility expiry.


## Site-wide search

`node backend/prepare-site.mjs [site-root]` now generates the published search
catalog from public datasets and static HTML pages. The primary index contains
countries, organizations and current content; history is a separate lazy shard.
Both files are generated outputs and should not be committed. For local source
serving, run `ALLOW_STALE_DATA=1 node backend/prepare-site.mjs` after changing
content. The browser refreshes the catalog on reopening after one minute.

New records in the existing data schemas are indexed automatically. Future public
JSON content can expose `{title, href, keywords/body, category}` (or `label/name`
and `route`) anywhere in its object tree; the index discovers those linked records
without changes to the search UI. Future custom browser features can register a
provider using `NDSearch.registerSource(() => [{label, category, href, keywords}])`.
New navigation items are picked up from the shared navigation list, and headings
and section text on the current rendered page are also searchable. Keep private
configuration outside public-data; only published content belongs in the catalog.


## Regional official feeds (MeteoAlarm & JMA)

Two additive regional collectors run via GitHub Actions with no API keys required:

- **Europe (MeteoAlarm):** `backend/collect-meteoalarm.mjs` runs via `.github/workflows/collect-meteoalarm.yml` (scheduled every 30 minutes, plus manual dispatch) and updates `public-data/europe-alerts.json`. The CAP/Atom parser rejects DTD/XXE declarations and filters out expired or non-`Actual` entries.
- **Japan (JMA):** `backend/collect-jma.mjs` runs via `.github/workflows/collect-jma.yml` (scheduled every 20 minutes, plus manual dispatch) and updates `public-data/japan-alerts.json` with separate reports and confirmed tsunami alert areas. Only matching JMA area classifications in the list and official production bulletin, with valid start and end times, can be active. Up to four recent candidate bulletins can be checked per run. Missing validity, unconfirmed advisories, earthquake observations and tsunami forecasts do not count as active. Historical records keep their original times. Failed components mark partial coverage. On total failure the file remains untouched. The UI rechecks expiry locally, including on return to the tab. The dash is not an all-clear.

The frontend displays honest status states (`awaiting` when `checkedAt` is null, `current`, `outdated` after 2 hours, or `unavailable` on missing/future timestamps) and never implies an area is safe when uncollected or stale.


## Static Atom 1.0 & GeoJSON syndication feeds

`backend/prepare-site.mjs` invokes `backend/build-feeds.mjs` during staging and deployment to emit four static feeds strictly from published snapshots, requiring no external push server or backend:

- `public-data/feeds/global-major.xml` — Red/Orange GDACS events and M5.5+ earthquakes (Atom 1.0).
- `public-data/feeds/us-severe.xml` — NWS Severe and Extreme active alerts (Atom 1.0).
- `public-data/feeds/china-active.xml` — Active WeatherCN warnings (Atom 1.0).
- `public-data/feeds/all-active.geojson` — Unified active alerts GeoJSON FeatureCollection.

