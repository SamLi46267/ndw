"""Offline, fail-closed GeoWarning pilot. See docs/forecast-training.md."""
import argparse
from bisect import bisect_right
from collections import defaultdict
from datetime import datetime, timezone
import gzip
import json
import math
from pathlib import Path
import re
import time

ROOT = Path(__file__).resolve().parents[1]
HOUR = 3600000
DAY = HOUR * 24
HAZARDS = {
    'High Wind Warning': 'wind',
    'Extreme Heat Warning': 'heat',
    'Excessive Heat Warning': 'heat',
    'Extreme Cold Warning': 'cold',
    'Flash Flood Warning': 'flashFlood',
}
HORIZONS = (24, 48, 72)
# Bump for any changes to training policy, input schema or label definitions.
VERSION = 'pilot-1'


def read(path):
    with (gzip.open if path.suffix == '.gz' else open)(path, 'rt') as stream:
        return json.load(stream)


def timestamp(value):
    dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if dt.tzinfo is None:
        raise ValueError('Missing UTC offset')
    return int(dt.timestamp() * 1000)


def labels(folder):
    manifest = read(folder / 'index.json')
    windows = [(timestamp(a), timestamp(b)) for a, b in manifest['windows']]
    records = {}
    gaps = set()
    observed_days = set()
    for month, expected in manifest['months'].items():
        if not re.fullmatch(r'\d{4}-\d{2}', month):
            raise ValueError('Invalid archive month')
        index = read(folder / (month + '.json'))
        if sum(map(len, index.values())) != expected:
            raise ValueError('Partial NWS archive')
        for date, rows in index.items():
            if not date.startswith(month + '-'):
                raise ValueError('Misplaced NWS day')
            observed_days.add(timestamp(date + 'T00:00:00Z') // DAY)
            for key, sent, event, _, states, kind in rows:
                at = timestamp(sent)
                if not key or not event or kind not in ('Alert', 'Update', 'Cancel'):
                    raise ValueError('Incomplete CAP message')
                if kind != 'Alert' or event not in HAZARDS:
                    continue
                if not isinstance(states, list) or not states or not all(re.fullmatch(r'[A-Z]{2}', s) for s in states):
                    gaps.add(at)
                    continue
                record = at, HAZARDS[event], tuple(sorted(set(states)))
                if records.setdefault(key, record) != record:
                    raise ValueError('Conflicting CAP messages')
    complete = []
    for start, end in windows:
        if not 0 <= end-start < 36525*DAY:
            raise ValueError('Invalid collection window')
        cursor = start
        for d in range(start//DAY, end//DAY+1):
            if d not in observed_days:
                if cursor < d*DAY:
                    complete.append((cursor, d*DAY-1))
                cursor = (d+1)*DAY
        if cursor < end:
            complete.append((cursor, end))
    issued = defaultdict(list)
    for at, hazard, states in records.values():
        for state in states:
            issued['us:' + state, hazard].append(at)
    for times in issued.values():
        times.sort()
    return complete, sorted(gaps), issued


def china_labels(path):
    # An optional authoritative issue ledger. Regular WeatherCN snapshots
    # cannot certify gap-free issuance windows, even with every poll on time.
    if not path.exists():
        return {}
    ledger = read(path)
    if ledger['version'] != 1 or ledger['source'] != 'WeatherCN':
        raise ValueError('Unknown China issuance ledger')
    areas = {}
    for code, group in ledger['cities'].items():
        if not re.fullmatch(r'cn:[0-9]{6}', code) or group.get('verified') is not True:
            continue
        windows = [(timestamp(a), timestamp(b)) for a, b in group['windows']]
        entries = {}
        for row in group['records']:
            if row['action'] != 'New':
                continue
            record = timestamp(row['issued']), row['hazard']
            key = row['id']
            if not key or entries.setdefault(key, record) != record:
                raise ValueError('Conflicting China issuance records')
        times = defaultdict(list)
        for at, hazard in sorted(entries.values()):
            if hazard not in ('wind', 'heat', 'cold', 'rain'):
                raise ValueError('Unknown China hazard')
            times[code, hazard].append(at)
        areas[code] = (windows, [], times)
    return areas


def target(data, region, hazard, at, hours):
    windows, gaps, issued = data
    end = at + hours * HOUR
    if not any(a <= at and end <= b for a, b in windows):
        return None
    if bisect_right(gaps, at) != bisect_right(gaps, end):
        return None
    times = issued.get((region, hazard), [])
    i = bisect_right(times, at)
    return (1, (times[i] - at) / HOUR) if i < len(times) and times[i] <= end else (0, None)


def features(point, hours):
    # Only values saved when the forecast was obtained. No realized weather.
    at, start = point['at'], point['start']
    if type(at) != int or type(start) != int or start % HOUR:
        return None
    offset = (at - start) // HOUR + 1
    if not 0 <= offset <= 12:
        return None
    rows = point['values'][offset:offset + hours]
    bounds = [(-100, 70), (0, 600), (0, 2000), (0, 100)]
    if len(rows) != hours or any(
        not isinstance(row, list) or len(row) not in (4, 5) or
        any(type(x) not in (float, int) or not lo <= x <= hi
            for x, (lo, hi) in zip(row, bounds)) for row in rows
    ):
        return None
    temp, wind, rain, chance = zip(*(row[:4] for row in rows))
    angle = datetime.fromtimestamp(at / 1000, timezone.utc).timetuple().tm_yday * math.tau / 366
    return [min(temp), max(temp), max(wind), sum(rain), max(rain), max(chance),
            math.sin(angle), math.cos(angle)]


def snapshots(root):
    for path in sorted((root / 'forecasts').glob('????-??-??/??.json.gz')):
        batch = read(path)
        if batch['version'] != 1:
            raise ValueError('Unknown archive schema')
        for point in batch['points']:
            if re.fullmatch(r'us:[A-Z]{2}|cn:[0-9]{6}', point['id']):
                yield point


def season(at):
    return (datetime.fromtimestamp(at / 1000, timezone.utc).month % 12) // 3


def score(truth, probabilities, base, leads):
    import numpy as np
    truth, p = np.array(truth), np.array(probabilities)
    predicted = p >= .5
    tp = int(sum(predicted & (truth == 1)))
    n = int(sum(truth))
    bins = []
    error = 0.
    for index in range(10):
        mask = np.minimum((p * 10).astype(int), 9) == index
        if mask.any():
            observed, expected = float(truth[mask].mean()), float(p[mask].mean())
            count = int(mask.sum())
            bins.append(dict(expected=expected, observed=observed, count=count))
            error += abs(observed - expected) * count / len(p)
    lead = [l for l, hit in zip(leads, predicted) if hit and l is not None]
    return dict(positives=n, samples=len(p), brier=float(np.mean((truth-p)**2)),
                baseline=float(np.mean((truth-base)**2)), calibrationError=error,
                precision=tp / max(1, int(sum(predicted))), recall=tp / max(n, 1),
                falseAlarms=int(sum(predicted))-tp, missed=n-tp, bins=bins,
                leadHours=sum(lead)/len(lead) if lead else None)


def fit(rows, latest):
    """Disjoint chronological train, calibrate, select and untouched test windows."""
    if len(rows) < 500:
        return None
    import numpy as np
    from sklearn.ensemble import GradientBoostingClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    a, b, c = (int(len(rows)*f) for f in (.5, .65, .8))
    x = np.array([r[1] for r in rows] + [latest])
    # Do not extrapolate beyond training support for the weather features.
    weather = x[:a, :-2]
    if np.any(x[-1, :-2] < weather.min(axis=0)) or np.any(x[-1, :-2] > weather.max(axis=0)):
        return None
    y = np.array([r[2] for r in rows])
    if any(min(sum(split), len(split)-sum(split)) < 10
           for split in (y[:a], y[a:b], y[b:c])):
        return None
    if len({season(row[0]) for row in rows[c:]}) < 2 or sum(1-y[c:]) < 10:
        return None
    rates = {}
    for k in range(4):
        values = [r[2] for r in rows[:a] if season(r[0]) == k]
        if not values:
            return None
        rates[k] = (sum(values)+1)/(len(values)+2)
    candidates = {
        'logistic': make_pipeline(StandardScaler(), LogisticRegression(max_iter=500)),
        'boosted': GradientBoostingClassifier(n_estimators=60, max_depth=2, random_state=0),
    }
    outcomes = []
    for name, estimator in candidates.items():
        estimator.fit(x[:a], y[:a])
        logits = estimator.decision_function(x).reshape(-1, 1)
        calibration = LogisticRegression().fit(logits[a:b], y[a:b])
        p = calibration.predict_proba(logits)[:, 1]
        outcomes.append((np.mean((p[b:c]-y[b:c])**2), name, p))
    _, name, p = min(outcomes, key=lambda result: result[0])
    metrics = score(y[c:], p[c:-1], [rates[season(r[0])] for r in rows[c:]],
                    [r[3] for r in rows[c:]])
    return name, metrics, float(p[-1]), rates


def passes(metrics, minimum):
    return (metrics['positives'] >= minimum and metrics['brier'] < metrics['baseline']
            and metrics['calibrationError'] <= .05 and metrics['precision'] > 0
            and metrics['recall'] > 0)


def evaluate(root, now, ledger):
    batch = read(root / 'public-data/forecasts.json')
    if batch['version'] != 1:
        raise ValueError('Unknown forecast schema')
    nws = labels(root / 'public-data/nws-history')
    china = china_labels(root / 'forecasts/china-issued.json')
    available = defaultdict(dict)
    for point in snapshots(root):
        if point['id'].startswith('cn:') and point['id'] not in china:
            continue
        key = point['id'], point['lat'], point['lon']
        for h in HORIZONS:
            x = features(point, h)
            if x is not None:
                available[key, h][point['at']] = x
    for point in batch['points']:
        region, at = point['id'], point['at']
        if not 0 <= now - at < 12*HOUR:
            continue
        if re.fullmatch(r'us:[A-Z]{2}', region):
            data, hazards = nws, sorted(set(HAZARDS.values()))
        elif region in china:
            data, hazards = china[region], ['wind', 'heat', 'cold', 'rain']
        else:
            continue
        key = region, point['lat'], point['lon']
        for h in HORIZONS:
            latest = features(point, h)
            if latest is None:
                continue
            for hazard in hazards:
                rows = []
                for start, x in sorted(available[key, h].items()):
                    if start + h*HOUR > at or (rows and start < rows[-1][0] + h*HOUR):
                        continue
                    outcome = target(data, region, hazard, start, h)
                    if outcome is not None:
                        rows.append((start, x, *outcome))
                result = fit(rows, latest) if sum(r[2] for r in rows) >= 130 else None
                group = dict(id=region, at=at, hazard=hazard, hours=h, validated=False,
                             probability=None, shadowDays=0, positives=0, brier=None,
                             baseline=None, precision=None, recall=None, available=len(rows))
                if result:
                    name, metrics, chance, rates = result
                    group.update(metrics, model=name)
                    if passes(metrics, 100) and now-at <= HOUR//4:
                        series = ledger.setdefault(json.dumps([VERSION, key, h, hazard, name]), {})
                        series.setdefault(str(at), [chance, rates[season(at)]])
                        # Only prospectively saved forecasts with verified outcomes.
                        trials = []
                        for stamp in sorted(map(int, series)):
                            if stamp < at - 120*DAY or stamp + h*HOUR > at:
                                continue
                            if trials and stamp < trials[-1][0] + h*HOUR:
                                continue
                            label = target(data, region, hazard, stamp, h)
                            if label is not None:
                                forecast, base_rate = series[str(stamp)]
                                if not 0 <= forecast <= 1 or not 0 <= base_rate <= 1:
                                    raise ValueError('Invalid shadow forecast')
                                trials.append((stamp, forecast, base_rate, *label))
                        group['shadowDays'] = len(trials)*h//24
                        if trials:
                            _, p, base, truth, leads = zip(*trials)
                            group['shadow'] = score(truth, p, base, leads)
                            if group['shadowDays'] >= 30 and passes(group['shadow'], 5):
                                group.update(validated=True, probability=chance)
                yield group


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--root', type=Path, default=ROOT)
    args = parser.parse_args()
    path = args.root / 'forecasts/shadow.json'
    ledger = read(path) if path.exists() else {}
    groups = list(evaluate(args.root, int(time.time()*1000), ledger))
    output = {'version': 1, 'groups': groups}
    if args.write:
        path.parent.mkdir(parents=True, exist_ok=True)
        for dest, payload in [(path, ledger), (args.root / 'public-data/forecast-skill.json', output)]:
            tmp = dest.with_suffix('.tmp')
            tmp.write_text(json.dumps(payload, allow_nan=False, separators=(',', ':')) + '\n')
            tmp.replace(dest)
    print('Evaluated', len(groups), 'groups, validated', sum(g['validated'] for g in groups))


if __name__ == '__main__':
    main()
