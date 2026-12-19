import sqlite3
import unittest
from datetime import datetime, timezone

from study_stats import analyze, schedule


class StudyStatsTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.executescript("""
            create table col(crt);
            create table config(key,val);
            insert into config values('rollover','6'),('creationOffset','-540');
            create table cards(queue,due,ivl);
            create table revlog(id,cid,ease,time,type,lastIvl);
        """)
        # Midnight in Japan on January 1.
        created = datetime(2025, 12, 31, 15, tzinfo=timezone.utc)
        self.db.execute('insert into col values(?)', (created.timestamp(),))
        self.now = datetime(2026, 1, 8, 5, 59)

    def test_rollover_and_queues(self):
        self.db.executemany('insert into cards values(?,?,?)', [
            (0, 1, 0), (-1, 1, 1), (2, 5, 21), (2, 6, 7), (3, 7, 1),
            (1, datetime(2026,1,8,6).timestamp(), 0), (2, 36, 60)])
        before = schedule(self.db, self.now)
        self.assertEqual(before['start'], '2026-01-07')
        self.assertEqual(before['states'], [1, 2, 1, 2, 1])
        self.assertEqual(before['intervals'], [0, 1, 1, 1, 0])
        self.assertEqual(before['late'], 1)
        self.assertEqual(before['due'][:2], [1, 2])
        self.assertEqual(before['due'][30], 1)
        after = schedule(self.db, self.now.replace(hour=6))
        self.assertEqual((after['late'], after['due'][0]), (2, 2))

    def test_activity_and_unique_signs(self):
        def stamp(day):
            return int(datetime(2026, 1, day, 2).timestamp()*1000)
        self.db.executemany('insert into revlog values(?,?,?,?,?,?)', [
            (stamp(1), 1, 1, 500, 0, 0), (stamp(2), 1, 1, 100, 1, 20),
            (stamp(6), 2, 2, 200, 1, 21), (stamp(7), 2, 3, 200, 2, 0),
            (stamp(8), 2, 0, 999, 4, 0), (stamp(8), 99, 4, 999, 1, 33)])
        cards = {1: ('日日',2,2,2,stamp(1)), 2: ('日',2,2,0,stamp(6)), 3: ('明',0,0,0,None)}
        data = dict(graphics={'日':dict(strokes=[1]*4)}, vocab={'日':[], '日日':[]}, chars=2, known=1)
        s = analyze(self.db, cards, data, lambda c: ({'日'},set()), self.now)
        self.assertEqual((s['record'],s['streak'],s['active']), (2,2,4))
        self.assertEqual(s['grades'], [2,1,1,0])
        self.assertEqual(s['ms'], 1000)
        self.assertEqual(s['rates']['7'], [1,2])
        self.assertEqual(s['rates']['mature'], [1,1])
        self.assertEqual(s['complexity'][0], [0,2])
        self.assertEqual(s['useful'], [('日',1)])
        self.assertEqual(s['months'][0][1]['signs'], 1)
        self.assertEqual(s['months'][0][1]['parts'], 1)
        self.assertEqual(s['months'][0][1]['words'], 2)
        self.assertEqual(analyze(self.db,cards,data,lambda c: ({c},set()),self.now.replace(day=9))['streak'],0)

    def test_empty(self):
        s = analyze(self.db, {}, dict(graphics={}, vocab={}, chars=0, known=0), None, self.now)
        self.assertEqual((s['active'], s['record'], s['span'], s['top']), (0,0,0,0))
        self.assertEqual(s['months'], [])
