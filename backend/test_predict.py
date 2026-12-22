"""Regression tests for point-in-time labels and probability release gates."""
import gzip
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

if __package__:
    from . import predict as model
else:
    import predict as model

H = model.HOUR
T = model.timestamp('2024-01-01T00:00:00Z')


def point(at):
    return dict(at=at, start=at // H * H, lat=20, lon=40, id='us:CA',
                values=[[30, 20, 0, 10, 3] for _ in range(186)])


class TestPrediction(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.dir = self.root / 'public-data/nws-history'
        self.dir.mkdir(parents=True)
        self.archive()

    def archive(self, states=None):
        row = ['a', '2024-01-01T01:00:00Z', 'High Wind Warning', 'Severe',
               ['CA'] if states is None else states, 'Alert']
        rows = [row, row, ['b', *row[1:4], ['TX'], 'Update'], ['c', *row[1:4], ['TX'], 'Cancel']]
        (self.dir/'index.json').write_text(json.dumps(dict(months={'2024-01': len(rows)},
            windows=[['2024-01-01T00:00:00Z', '2024-01-03T00:00:00Z']])))
        (self.dir/'2024-01.json').write_text(json.dumps({'2024-01-01': rows, '2024-01-02': [], '2024-01-03': []}))

    def test_only_new_issuances_in_complete_future_windows(self):
        data = model.labels(self.dir)
        self.assertEqual(data[2]['us:CA', 'wind'], [T+H])
        self.assertEqual(model.target(data, 'us:CA', 'wind', T, 24), (1, 1))
        self.assertEqual(model.target(data, 'us:TX', 'wind', T, 24), (0, None))
        self.assertEqual(model.target(data, 'us:CA', 'wind', T+H, 24), (0, None))
        self.assertIsNone(model.target(data, 'us:CA', 'wind', T, 72))
        self.archive([])
        self.assertIsNone(model.target(model.labels(self.dir), 'us:CA', 'wind', T, 24))

    def test_missing_day_within_collection_window(self):
        path = self.dir/'2024-01.json'
        data = model.read(path)
        del data['2024-01-02']
        path.write_text(json.dumps(data))
        labels = model.labels(self.dir)
        self.assertIsNone(model.target(labels, 'us:CA', 'wind', T, 24))
        self.assertEqual(model.target(labels, 'us:CA', 'wind', T, 12), (1, 1))

    def test_no_partial_or_stale_features(self):
        p = point(T+1)
        p['values'][0][2] = 999
        self.assertEqual(model.features(p, 24)[3], 0)
        p['values'][1][0] = None
        self.assertIsNone(model.features(p, 24))
        self.assertIsNone(model.features({**point(T), 'start': T-13*H}, 24))

    def test_china_requires_verified_issuance(self):
        path = self.root / 'china-issued.json'
        self.assertEqual(model.china_labels(path), {})
        city = dict(verified=True, windows=[['2024-01-01T00:00:00Z', '2024-01-03T00:00:00Z']],
                    records=[dict(id='a', action='New', hazard='rain', issued='2024-01-01T10:00:00+08:00')])
        path.write_text(json.dumps(dict(version=1, source='WeatherCN', cities={'cn:110100': city})))
        data = model.china_labels(path)['cn:110100']
        self.assertEqual(model.target(data, 'cn:110100', 'rain', T, 24), (1, 2))

    def test_real_archive_format_without_history_is_suppressed(self):
        live = self.dir.parent / 'forecasts.json'
        live.write_text(json.dumps(dict(version=1, points=[point(T+24*H)])))
        folder = self.root / 'forecasts/2024-01-01'
        folder.mkdir(parents=True)
        with gzip.open(folder/'00.json.gz', 'wt') as f:
            json.dump(dict(version=1, points=[point(T)]), f)
        groups = list(model.evaluate(self.root, T+24*H, {}))
        self.assertEqual(len(groups), 12)
        self.assertEqual(sum(g['available'] for g in groups), 4)
        self.assertTrue(all(not g['validated'] and g['probability'] is None for g in groups))
        self.assertEqual(list(model.evaluate(self.root, T+36*H, {})), [])

    def test_private_trial_before_release(self):
        # Deterministic candidate and matured labels isolate the publication gate.
        live = self.dir.parent / 'forecasts.json'
        history = [point(T+i*model.DAY) for i in range(150)]
        ledger = {}
        metrics = dict(positives=101, brier=.01, baseline=.25, calibrationError=.02, precision=.9, recall=.9)

        def outcome(data, region, hazard, at, hours):
            return (1, 6.) if (at-T)//model.DAY % 10 else (0, None)

        for i in range(150, 181):
            now = T + i*model.DAY
            live.write_text(json.dumps(dict(version=1, points=[point(now)])))
            prediction = float(i % 10 != 0)
            fitted = ('logistic', metrics, prediction, {k: .85 for k in range(4)})
            with patch.object(model, 'snapshots', return_value=history), \
                    patch.object(model, 'target', side_effect=outcome), \
                    patch.object(model, 'fit', return_value=fitted):
                group = next(model.evaluate(self.root, now, ledger))
            self.assertEqual(group['shadowDays'], i-150)
            self.assertEqual(group['validated'], i == 180)
            self.assertEqual(group['probability'], prediction if i == 180 else None)

    def test_skill_gates(self):
        rows = [(T+i*model.DAY, [i%2, i%7], i%2, 8 if i%2 else None) for i in range(1200)]
        _, stats, p, _ = model.fit(rows, [1, 0])
        self.assertTrue(model.passes(stats, 100))
        self.assertFalse(model.passes({**stats, 'positives': 99}, 100))
        self.assertFalse(model.passes({**stats, 'baseline': 0}, 100))
        self.assertFalse(model.passes({**stats, 'calibrationError': .1}, 100))
        self.assertGreater(p, .5)
        self.assertEqual(stats['leadHours'], 8)


if __name__ == '__main__':
    unittest.main()
