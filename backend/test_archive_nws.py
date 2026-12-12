import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch, call

spec = importlib.util.spec_from_file_location('archive', Path(__file__).with_name('archive-nws.py'))
archive = importlib.util.module_from_spec(spec)
spec.loader.exec_module(archive)


def feature(ident, kind='Alert', status='Actual'):
    return {'properties': {'id':ident, 'status':status, 'messageType':kind, 'event':'Synthetic fog',
                           'sent':'2026-01-01T21:00:00-06:00', 'geocode':{'UGC':['TXC023','TXZ001','OKC301']}}}


def collection(features, next_page=None):
    return {'type':'FeatureCollection','features':features,'pagination':{'next':next_page}}


class ArchiveTest(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dest = Path(self.tmp.name)
        self.manifest = {'months':{},'windows':[]}
        self.groups = archive.defaultdict(dict)

    def test_idempotent_revisions_and_empty_snapshot(self):
        features = [feature('a'),feature('a'),feature('b','Update'),feature('c','Cancel'),feature('test', status='Test')]
        archive.ingest(self.groups,collection(features))
        archive.publish(self.dest,self.groups,self.manifest)
        archive.publish(self.dest,self.groups,self.manifest)
        archive.publish(self.dest,{},self.manifest)
        index = json.loads((self.dest / '2026-01.json').read_text())
        self.assertEqual([r[-1] for r in index['2026-01-02']],['Alert','Update','Cancel'])
        self.assertEqual(index['2026-01-02'][0][4],['OK','TX'])
        self.assertEqual(self.manifest,{'months':{'2026-01':3},'windows':[]})

    def test_interrupted_page_retries_before_ingestion(self):
        with patch.object(archive, 'urlopen') as request, patch.object(archive.time, 'sleep') as sleep:
            stream = request.return_value.__enter__.return_value
            stream.read.side_effect = [archive.IncompleteRead(b'partial'), b'{', json.dumps(collection([feature('a')]))]
            archive.collect(self.groups, 'start', 'end')
            self.assertEqual(list(self.groups['2026-01-02']), ['a'])
            self.assertEqual(sleep.call_args_list, [call(2), call(4)])
            self.assertEqual(request.call_count, 3)

    def test_persistent_truncation_preserves_archive_window(self):
        snapshot = self.dest / 'current.json'
        archive.save(snapshot, collection([feature('b')]))
        archive.save(self.dest / 'index.json', self.manifest)
        with patch.object(archive, 'ROOT', self.dest), patch.object(archive, 'SNAPSHOT', snapshot.name), \
             patch.object(archive, 'DEST', self.dest), patch('sys.argv', ['archive']), \
             patch.object(archive, 'urlopen') as request, patch.object(archive.time, 'sleep'):
            request.return_value.__enter__.return_value.read.side_effect = archive.IncompleteRead(b'partial')
            with self.assertRaises(archive.IncompleteRead):
                archive.main()
            self.assertEqual(request.call_count, 3)
            self.assertEqual(archive.read(self.dest / 'index.json', None), self.manifest)
            self.assertFalse((self.dest / '2026-01-02.json').exists())

    def test_failure_or_empty_query(self):
        snapshot = self.dest / 'current.json'
        archive.save(snapshot,collection([]))
        archive.save(self.dest / 'index.json',self.manifest)
        bad = collection([feature('x')],'https://wrong.invalid/alerts')
        with patch.object(archive, 'ROOT', self.dest), patch.object(archive,'SNAPSHOT',snapshot.name), patch.object(archive,'DEST',self.dest), patch('sys.argv',['archive']):
            with patch.object(archive,'collect', wraps=lambda g,s,e: real_collect(g,s,e,lambda _:bad)):
                with self.assertRaisesRegex(ValueError,'pagination'):
                    archive.main()
            self.assertEqual(archive.read(self.dest/'index.json',None),self.manifest)
            self.assertFalse((self.dest/'2026-01.json').exists())
            with patch.object(archive,'collect', wraps=lambda g,s,e: real_collect(g,s,e,lambda _:collection([]))):
                archive.main()
            manifest = archive.read(self.dest/'index.json',None)
            self.assertEqual(len(manifest['windows']),1)
            self.assertEqual(manifest['months'],{})
            with patch('sys.argv',['archive','--if-due']), patch.object(archive,'collect') as collector:
                archive.main()
                collector.assert_not_called()


real_collect = archive.collect
if __name__ == '__main__':
    unittest.main()
