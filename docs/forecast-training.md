# GeoWarning warning issuance pilot

Run from the repository root using Python 3.11+, NumPy and scikit-learn.

```sh
python3 -B -m unittest discover -s backend -p 'test_predict.py'
python3 -B backend/predict.py
```

The second command reads existing forecasts and labels without writing. Scheduled collection archives forecast data only. An explicitly opted-in manual workflow run with evaluate_models enabled runs the pilot with `--write` to atomically replace each of `public-data/forecast-skill.json` and `forecasts/shadow.json`. Supply `--root` to work on a separate data directory. Never manually stage the shadow ledger. GitHub Actions restores it from cache and keeps it off Pages. Cache contents can be read by other eligible workflow runs. Do not include secrets or user data. Cache eviction restarts prospective validation.

## Coverage

The model estimates the chance of at least one new warning issued within (forecast fetch time, fetch time + horizon]. Each group uses its own place, hazard and horizon (24, 48 or 72 hours). Its weather covariates come from the named public reference point. This pilot cannot estimate individual neighborhood exposure.

- U.S. outcomes cover any affected UGC zone within a state or territory. Use only new actual CAP messages from the monthly NWS archive index and complete collection windows in its manifest. Deduplicate CAP IDs, ignore revisions and cancellations, and reject windows crossing missing state mappings. Current targets are high wind, extreme or excessive heat, extreme cold and flash flood warnings.
- At initial review the NWS manifest covered only 2026-11-30 through 2026-12-22 continuously. The repository lacked matching operational weather forecasts for that period. Older active-count observations, IPAWS samples, reanalysis and GDACS events cannot supply the missing model inputs or prove the absence of warnings.
- China's current WeatherCN archive includes effective dates, action codes and observation times. Snapshot polling can miss short-lived issuances. Do not infer negative examples from those snapshots. China remains disabled until an authorized issuer ledger certifies full issue-time coverage. No such ledger ships with the site.
- An optional `forecasts/china-issued.json` must have numeric `version` 1, `source` WeatherCN and `cities` keyed by `cn:<six-digit adcode>`. Each entry requires `verified: true`, gap-free `windows` as pairs of timezone-qualified ISO timestamps, and `records` containing a stable bulletin `id`, original `issued` timestamp, `action` (New for initial issuance) and normalized `hazard` (wind, heat, cold or rain). Certify all four categories before marking a city verified. Do not commit restricted source data.
- Other feeds lack verified matching issue histories and remain excluded.

## Evaluation and safeguards

The pilot uses six-hourly snapshots, archived by UTC fetch hour. Each location and coordinate pair forms a separate series. Input features are hourly temperature extremes, peak gust, cumulative and peak rain, peak precipitation probability and cyclic annual seasonality. A missing or invalid weather field rejects that example. Samples use non-overlapping forecast windows, and no label may extend past the latest forecast fetch.

Chronological splits use 50% for fitting, 15% for probability calibration, 15% for model selection by Brier score and 20% for evaluation across at least two seasons. Candidates are logistic regression and gradient-boosted trees. A seasonal frequency baseline is estimated from training data only. The 0.5 classification threshold is used only for precision, recall, misses, false alarms and mean lead time. Report calibration in ten probability bins.

A fitted model must pass all release requirements.

- At least 500 disjoint historical windows and 100 positive holdout windows, improvement over the seasonal Brier score, expected calibration error at most 0.05 and nonzero precision and recall. Latest weather features must be within training ranges.
- Prospective trials recorded within 15 minutes of forecast acquisition, with non-overlapping resolved outcomes covering at least 30 days in the past 120 days. Require five positive trial windows and the same skill and calibration tests. Increment VERSION whenever training or labels change to invalidate incompatible trials.
- Until both tests pass, the public probability is null. These gates can require years of observations for infrequent warnings. No published date is guaranteed. The skill summary reports sample counts and evaluation metrics when available. An empty or absent group means insufficient eligible coverage.

Run the test suite after changing model or label logic. Monitor archive size and runtime as history accumulates. Before long-term scaling, consider compressed feature partitions, explicit model-run metadata and backtesting verified as-issued forecasts. No new paid infrastructure is required for the pilot.

## Weather outlook and operation

Use the homepage to search for cities, enter a latitude and longitude, or pick a saved point. Place name searches can use the Open-Meteo geocoder. Coordinates from the device's saved location require an explicit load action. A country lookup can offer up to five points inside its Natural Earth polygons. Each represents its own grid cell. Unmarked areas have unknown conditions. In the U.S. dashboard the inset covers the contiguous states. Alaska, Hawaii and territories remain selectable.

The weather layer uses Open-Meteo's forecast service. Tabs select cumulative intervals starting at the current UTC hour. Rain totals and gust maxima use the preceding-hour semantics of the source. Rain excludes showers represented separately by the provider. Weather codes flag forecast thunderstorms, heavy rain, snow and freezing precipitation. A seven-day point forecast cannot establish river flooding, wildfire danger or an official warning. Open the extra sections to fetch the GFS ensemble and GloFAS daily river discharge at the selected grid point. Ensemble shares describe the proportion of members crossing a user-supplied threshold. They are not calibrated chances of a government warning. See the [hourly variables](https://open-meteo.com/en/docs), [ensemble](https://open-meteo.com/en/docs/ensemble-api) and [river guidance](https://open-meteo.com/en/docs/flood-api) for coverage and definitions.

Run `node backend/forecast.mjs` at the repository root to collect a fresh batch. For isolated output pass a staging directory as the first argument. Never overwrite the archived observation for an existing UTC hour. The collector requests at most eleven batches and one shared retry for the 201 public reference points. Check actual provider billing units and licensing before expanding coverage. Published data expires after 12 hours. The browser caches point requests for one hour. The forecast replay contains up to 28 recent runs with original timestamps. Each entry stores point ID, name, retrieval time, validity start, 24-hour rain total, peak gust, minimum temperature and maximum temperature. Times are UTC epoch milliseconds.

The scheduled workflow is active only on main. It uses the existing repository token and writes public snapshots and compressed forecast archives. Existing periodic Pages jobs pick up the files. It never calls WeatherCN. If collection stops, inspect the Actions log for quota errors, missing returns, clock mismatches, or schema drift. Do not advance retrieval timestamps during recovery. Schedule and publication can be stopped by disabling the forecast workflow. Existing warnings remain independent of the forecast service.

Before a release, run the Node tests, the pilot tests above, and `python tools/check-forecasts.py http://localhost:PORT` against a freshly staged site with a current forecast batch. The browser test uses the timestamp of the batch, denies external API calls and checks mobile and desktop Chromium. Recheck live cross-origin requests separately. No secret or user coordinate belongs in a snapshot.
