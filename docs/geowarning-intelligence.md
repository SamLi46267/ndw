# GeoWarning engineering audit and release notes

Audit baseline: `ef97d824ea5dc99060c80330d7f7dff6728468b6` on `SamLi46267/ndw`.
Production observations were sampled December 8, 2026, around 06:52 UTC from the cloud workspace.

## Backup and scope

The saved baseline includes the full reachable Git history of `main` and `ndw-data`, a static site archive built from the tracked files, and the exact Pages artifact from the last successful release of the audited revision. The data branch head was `867611c419dd40632fc8409cb531c5e870253ac4`. SHA-256 hashes are kept with the backup. The bundles contain repository data and should be kept in the owner’s workspace. The environment’s separate Actions secrets and external service settings are outside the file backup. [Pages release 47993068640](https://github.com/SamLi46267/ndw/actions/runs/47993068640)

The existing static SPA, GitHub Actions collectors, JSON archives, Pages publication, and Cloudflare proxy are the system boundaries. The work adds no database service, dependency, API key, public write endpoint, or paid service. The historical Database, emergency guidance, maps, Settings, and warning details retain their routes.

## Baseline findings

| Scope | Evidence and impact |
| --- | --- |
| China collection | The repository configured 77 cities, four slots every 15 minutes, a roughly five-hour rotation, and a shared rolling cap of 450 reserved attempts. The sampled production snapshot contained 77 checked cities and 64 remembered city warning reports, with successful city checks about 136 minutes old. Delayed jobs already planned catch-up. Rotation advanced at reservation, so a failed or interrupted batch could leave cities unobserved. |
| Scheduled delivery | Two consecutive observed China cron starts were about 13 hours apart. Independent GDACS, NWS, and earthquake workflows also had multi-hour gaps. Recovery from related workflow completions covered some of the delay. Periodic repositories using GitHub schedules have best-effort delivery. |
| Visitors and quota | Visible tabs can download the shared published snapshot. The manual GitHub issue workflow takes the same quota path as scheduled collection. There is no automatic visitor-triggered provider request or shared 30-minute visitor refresh endpoint in production. |
| Global / GDACS | The official RSS responded. The published feed had 115 current-list reports as last observed about 138 minutes earlier. That age exceeds the app’s 30-minute threshold. SEARCH enrichment could block publication even when the required RSS worked. RSS is a source-specific view of reported events, with collection and event update times carrying different meanings. |
| Global / earthquakes | The USGS day feed responded, and the published worldwide snapshot had 231 events and was about 96 minutes old. Wolfx JMA’s public endpoint responded with 50 recent JMA records. The audited repository had no Wolfx reader. A JMA feed would add separate Japanese-agency coverage and can overlap individual earthquakes already in USGS. |
| U.S. / NWS | The active endpoint responded, and the published file held 569 CAP messages from a check about 367 minutes earlier. This was past the app’s six-hour snapshot limit. CAP updates, cancellations, and expirations have to be reconciled before counting active alerts. Alerts can include territories and marine areas. |
| Historical analytics | Existing sources store historical records and revisions. The live trend charts depended on the browsing device, and the China series could combine a changing set of checked cities. Archived event start dates cannot reconstruct later active counts. |
| Publishing | The Pages API reported legacy source `main:/`. The repository also successfully runs a custom artifact deployment. The public site served a backend source file outside that artifact’s allowlist. The authenticated China recovery logs showed a ready artifact and a successful deployment, followed by failure of the exact served snapshot check. The snapshot was later available and production cache headers showed an origin TTL of 600 seconds. |
| Loading | The baseline included 44 classic JavaScript files totaling about 2.26 MB raw. The service worker precached about 3.91 MB raw. Large archive downloads are distinct from the live trend data, especially the roughly 29 MB GDACS archive and 34 MB of NWS archive shards. |

[GitHub scheduled workflow behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Failed public verification step](https://github.com/SamLi46267/ndw/actions/runs/47987750836/job/147212653573) · [Wolfx API reference](https://wolfx.jp/en/docs/open-api)

## Implementation order

1. Publish small source-specific series from actual successful observations, preserve historical records, and use precise freshness and count labels.
2. Improve collector recovery and publication verification without increasing WeatherCN requests. Keep independent public feeds and previously collected notice content usable through outages.
3. Build on the existing Global and U.S. dashboards and maps. Keep China’s statistical panel to warning types and a city-level trend. Test affected routes and their mobile versions.
4. Verify the staged GitHub Pages site, collector logic, and failure states. Request separate authorization for production rollout and any external settings changes.

## Data contracts

All trend timestamps are actual observation times in Unix milliseconds. Counts are nonnegative integers. Times with no verified measurements are left absent. The files retain the last valid point in each observed hour and up to 31 days of shared observations. Chart ranges are 24 hours, 7 days, and 30 days and show the age and coverage of the points actually available.

| Trend file under `public-data/alert-observations/` | Meaning of one point |
| --- | --- |
| `global.json` | Unique GDACS events on the official current RSS listing at the check, deduplicated by hazard type and event ID. USGS 24-hour earthquake event volume remains a separate count. |
| `us.json` | Active NWS alerts in a successful national snapshot after reconciling cancellations, replacements, and expiry. A mapped subset can be smaller because some alerts lack a usable geographic match. |
| `china.json` | Unique WeatherCN notices in one configured city’s successful check. Areas within that city share its observation series. |

Global and U.S. files use `{version:1,source,observations:[{at,count}]}`. The China file uses `{version:1,source,cities:{adcode:[{at,count}]}}`. Published snapshots continue to carry their source-specific original timestamps and detail. Seed points come from valid previously committed collector snapshots. New points are generated by the existing collector and publication workflows. Visits are unnecessary. These time series are separate from the longer event and warning archives.

## Integrated changes and ownership

| Owner | Work delivered |
| --- | --- |
| Architecture and system audit | Traced provider parsing, live and archived datasets, scheduler execution, the quota ledger, static asset costs, and both production publication paths. |
| Backend and data | Seeded the archives and connected scheduled collection and publication. China reservations skip cities checked in the last 4 hours 45 minutes. Interrupted and failed due cities can retry within a new quota reservation. WeatherCN rate limits set a persisted backoff. GDACS uses validated RSS when optional enrichment is unavailable and rejects explicitly stale RSS publication dates. |
| Frontend and visualization | Added regional navigation, count and source-status cards, category and severity views, accessible values, and responsive chart ranges. Retained links to the interactive maps and local warning details. China’s primary charts show only types and the selected city’s trend, with operational coverage in a separate disclosure. |
| Testing and reliability | Verified data consistency, degraded-feed behavior, historical gaps, mobile navigation, and regressions in Chromium and iPad WebKit. |
| Integration and code review | Cross-checked the collector and frontend contracts and the exact Pages verification path. The lead engineer integrated the work and independently verified the staged release. |

The shared feed client uses fresh first-party data when available and tries the public feed when necessary. GDACS and earthquake cards render independently, and a failed request retains the last validated data with its original time and status. The Pages verifier retries across the observed origin cache window while still requiring the exact staged warning snapshot. Long verification retries temporarily hold the existing Pages concurrency lock.

## Verification

| Check | Result |
| --- | --- |
| Automated collector and utility tests | 83 Node tests and two Python archive tests passed. A 17-test subset also passed on Node 20, which the GDACS workflows use. Fixtures cover quota reservation and contention, catch-up, prior notice timestamps, malformed responses, 429 backoff, verified zeros and missing samples. |
| Staged Pages build | Built with the repository’s preparation entry point. The output validated 49 referenced assets and the 77-city China snapshot and generated its search catalog and offline cache version. |
| Browser and regression checks | Real-time Data passed in Chromium at 390 and 1,380 pixels wide and in iPad WebKit at 1,080 by 810. All 15 warning and map regression checks and all six consent and offline checks passed. Database date reset, named waters, plotted date gaps, comparison and records passed on Chromium phone and desktop widths and iPad WebKit. |
| Genuine stored observations | 92 GDACS samples from November 14, 50 NWS samples from November 20, and 7,938 WeatherCN city samples across all 77 configured cities from November 7 through December 8. In the staged 30-day view, 25, 19 and 29 observed days rendered for GDACS, NWS and Guangzhou respectively, with third-party requests blocked. |
| Official public feed smoke test | At about 07:31 UTC on December 8, the staged dashboard rendered 115 current-listed GDACS incidents and 263 active NWS alerts from 434 source messages. Collection used public provider endpoints; the privately credentialed WeatherCN API was not invoked. |
| Recovery and deployment | Unit and local Git tests verified missed slots, new attempts after interruption and exact Pages snapshot retries. The integrated release remains local. Live deployment, post-release workflow behavior and mainland network access remain unverified. |

## Operational limits and follow-up

- The GitHub runner schedule remains best-effort. The current China ledger and archive stay on `ndw-data`. The workflow continues to use the existing `WEATHERCN_API_KEY` secret, and `APIZERO_KEY` remains optional for the existing manual earthquake path. Browser sessions need neither value.
- A visitor-triggered provider refresh would require an authorized authenticated server-side path with a durable shared state, the same 450-attempt ledger, a 30-minute shared cooldown, and due-city checks. The current static client continues reading public snapshots only.
- The audit and browser tests can demonstrate that the first-party snapshot path renders with outside feed requests blocked. Mainland carrier reachability and latency require measurements from mainland networks.
- Resolve the existing legacy and artifact Pages overlap with a separately authorized configuration change. Verify HTTPS redirect, exact release assets, snapshot freshness, and scheduled activity through multiple real collection cycles.
- Consider measured route-specific script loading and archive pagination after establishing production transfer and runtime baselines. Maintain offline preparedness access.
