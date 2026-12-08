"""Download verified NWS meteorological CAP messages from OpenFEMA IPAWS."""
import argparse
import datetime as dt
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ENDPOINT = 'https://www.fema.gov/api/open/v1/IpawsArchivedAlerts'
SENDER = 'w-nws.webmaster@noaa.gov'


def normalize(message):
    if (message.get('sender') != SENDER or message.get('scope') != 'Public'
            or message.get('status') != 'Actual' or message.get('msgType') not in ('Alert', 'Update', 'Cancel')):
        return None
    identifier = message.get('identifier', '')
    if not re.fullmatch(r'urn:oid:[a-zA-Z0-9.]+\.IPAWS', identifier):
        return None
    infos = [info for info in message.get('info', [])
             if 'Met' in info.get('category', []) and info.get('language', '').lower().startswith('en')
             and info.get('senderName', '').startswith('NWS ') and info.get('event')]
    if not infos:
        return None
    at = dt.datetime.fromisoformat(message['sent']).astimezone(dt.timezone.utc)
    states = sorted({g['value'][:2] for info in infos for area in info.get('area', [])
                     for g in area.get('geocode', []) if g.get('name') == 'UGC'
                     and re.fullmatch(r'[A-Z]{2}[CZ]\d{3}', g.get('value', ''))})
    info = infos[0]
    return [identifier, at.isoformat().replace('+00:00', 'Z'), info['event'],
            info.get('severity') or '', states, message['msgType'], info['senderName']]


def collect(first, end):
    records = {}
    windows = []
    cursor = first
    while cursor < end:
        next_month = (cursor.replace(day=28) + dt.timedelta(days=4)).replace(day=1)
        until = min(next_month, end)
        offset = 0
        month = {}
        while True:
            query = urlencode({
                '$filter': f"sent ge '{cursor}T00:00:00Z' and sent lt '{until}T00:00:00Z' and sender eq '{SENDER}'",
                '$orderby': 'sent asc,id asc', '$skip': offset, '$top': 500,
                '$select': 'identifier,sent,sender,status,scope,msgType,info',
            })
            req = Request(ENDPOINT + '?' + query, headers={'User-Agent': 'GeoWarning (https://geowarning.cn)'})
            with urlopen(req, timeout=35) as response:
                page = json.load(response)['IpawsArchivedAlerts']
            for message in page:
                record = normalize(message)
                if record:
                    if not str(cursor) <= record[1][:10] < str(until):
                        raise ValueError('OpenFEMA returned an out-of-range timestamp')
                    month.setdefault(record[0], record)
            if len(page) < 500:
                break
            offset += len(page)
            if offset >= 20000:
                raise ValueError('Unexpected OpenFEMA pagination volume')
            time.sleep(.3)
        records.update(month)
        windows.append([str(cursor), str(until), len(month)])
        print(cursor, until, len(month), flush=True)
        cursor = until
        time.sleep(.3)
    if not records:
        raise ValueError('No verified IPAWS NWS messages')
    return {'version': 1, 'source': ENDPOINT, 'windows': windows,
            'records': sorted(records.values(), key=lambda row: (row[1], row[0]))}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('start', type=dt.date.fromisoformat)
    parser.add_argument('end', type=dt.date.fromisoformat, help='exclusive UTC end date')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.end <= args.start:
        parser.error('end must be later than start')
    data = collect(args.start, args.end)
    temp = args.output.with_suffix('.tmp')
    temp.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False) + '\n')
    temp.replace(args.output)
