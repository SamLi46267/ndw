"""Retain actual NWS CAP messages by issue day; atomically publish via a Git commit."""
import argparse
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from http.client import IncompleteRead
import json
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public-data/nws-history'
SNAPSHOT = 'public-data/nws-active-alerts.json'
ENDPOINT = 'https://api.weather.gov/alerts'
FIELDS = 'id sent messageType status severity event effective expires areaDesc senderName headline description instruction references geocode'.split()


def read(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    tmp.replace(path)


def fetch_page(url):
    request = Request(url, headers={'Accept': 'application/geo+json', 'User-Agent': 'GeoWarning (https://geowarning.cn/)'})
    # A broken chunked response can arrive after a successful HTTP status.
    # Retry only the affected page, before ingesting any of its messages.
    for attempt in range(3):
        try:
            with urlopen(request, timeout=45) as response:
                return json.load(response)
        except (IncompleteRead, ConnectionError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def ingest(groups, page):
    if page.get('type') != 'FeatureCollection' or not isinstance(page.get('features'), list):
        raise ValueError('Invalid NWS collection')
    for feature in page['features']:
        row = feature['properties']
        if row['status'] != 'Actual' or row['messageType'] not in ('Alert', 'Update', 'Cancel'):
            continue
        sent = datetime.fromisoformat(row['sent'].replace('Z', '+00:00'))
        if sent.tzinfo is None or not row.get('id'):
            raise ValueError('Missing NWS issue time or ID')
        day = sent.astimezone(timezone.utc).date().isoformat()
        groups[day][row['id']] = {k: row[k] for k in FIELDS if k in row}


def collect(groups, start, end, fetch=fetch_page):
    url = ENDPOINT + '?' + urlencode({'start': start, 'end': end, 'status': 'actual', 'limit': 500})
    seen = set()
    while url:
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'api.weather.gov' or parsed.path != '/alerts' or url in seen:
            raise ValueError('Unexpected NWS pagination')
        seen.add(url)
        page = fetch(url)
        ingest(groups, page)
        url = page.get('pagination', {}).get('next')
        if url:
            time.sleep(.25)


def publish(dest, groups, manifest):
    dest.mkdir(exist_ok=True, parents=True)
    for day, incoming in sorted(groups.items()):
        path = dest / (day + '.json')
        rows = {r['id']: r for r in read(path, [])}
        for ident, new in incoming.items():
            rows[ident] = {**rows.get(ident, {}), **new}
        ordered = sorted(rows.values(), key=lambda r: (r['sent'], r['id']))
        save(path, ordered)
        month = day[:7]
        index_path = dest / (month + '.json')
        index = read(index_path, {})
        index[day] = []
        for row in ordered:
            states = sorted({c[:2] for c in (row.get('geocode') or {}).get('UGC', []) if re.fullmatch(r'[A-Z]{2}[CZ]\d{3}', c)})
            index[day].append([row['id'], row['sent'], row.get('event'), row.get('severity'), states, row['messageType']])
        save(index_path, index)
        manifest['months'][month] = sum(map(len, index.values()))
    save(dest / 'index.json', manifest)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--import-git', action='store_true')
    parser.add_argument('--snapshots-only', action='store_true')
    parser.add_argument('--if-due', action='store_true')
    args = parser.parse_args()
    groups = defaultdict(dict)
    manifest = read(DEST / 'index.json', {'months': {}, 'windows': []})
    if args.import_git:
        commits = subprocess.check_output(['git', 'log', '--reverse', '--format=%H', '--', SNAPSHOT], cwd=ROOT, text=True).splitlines()
        for sha in commits:
            result = subprocess.run(['git', 'show', sha + ':' + SNAPSHOT], cwd=ROOT, capture_output=True)
            if result.returncode == 0:
                ingest(groups, json.loads(result.stdout))
    ingest(groups, read(ROOT / SNAPSHOT, {}))
    if not args.snapshots_only:
        end = datetime.now(timezone.utc).replace(microsecond=0)
        # Stay inside the rolling provider window even while a request is in flight.
        start = end - timedelta(days=7) + timedelta(minutes=1)
        windows = manifest['windows']
        if args.if_due and windows and end - datetime.fromisoformat(windows[-1][1]) < timedelta(hours=1):
            return
        if windows:
            start = max(start, datetime.fromisoformat(windows[-1][1]) - timedelta(hours=1))
        collect(groups, start.isoformat(), end.isoformat())
        if windows and start.isoformat() <= windows[-1][1]:
            windows[-1][1] = max(end.isoformat(), windows[-1][1])
        else:
            windows.append([start.isoformat(), end.isoformat()])
    publish(DEST, groups, manifest)
    print('Archived NWS CAP messages:', sum(manifest['months'].values()))


if __name__ == '__main__':
    main()
