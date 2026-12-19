import unittest, tempfile, sqlite3
from pathlib import Path
from anki.collection import Collection
from report import summarize,load,render,decompose,stroke_data,children

class ReportTest(unittest.TestCase):
    def test_ordered_components(self):
        self.assertEqual(children("林"), ["木", "木"])
        self.assertEqual(children("好"), ["女", "子"])
        self.assertEqual(children("一"), [])

    def test_studied_cards(self):
        details = dict(Pinyin="shuǐ", Meaning="вода")
        result = summarize([
            ("水", 2, 0, 0, None, None, details),
            ("水", 0, 1, 0, 123, 123, details),
            ("火", 0, 0, 0, None, None, {}),
            ("", 1, 0, 0, None, None, {}),
        ], [])
        self.assertEqual(result["studied"], 2)
        self.assertEqual(result["studiedCards"], [
            dict(word="水", first=123, **details),
            dict(word="水", first=0, **details),
        ])
        self.assertEqual(result["vocab"]["水"], [details])

    def test_stroke_data(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'graphics.txt'
            items = [{'x': '一', 'seen': '一二'}]
            self.assertEqual(stroke_data(items, path), {})
            path.write_text(
                '{"character":"一","strokes":["M0 0H1"],"medians":[[[0,0],[1,0]]]}\n'
                '{"character":"二","strokes":["a","b"],"medians":[[[1,2],[3,4]],[[5,6],[7,8]]]}\n'
                '{"character":"口","strokes":["x"],"medians":[[[0,0],[1,0]]]}\n'
                '{"character":', encoding='utf8')
            result = stroke_data(items, path)
            self.assertEqual(set(result), {'一', '二'})
            self.assertEqual(result['二']['medians'][1], [[5,6],[7,8]])

    def test_progress(self):
        with tempfile.TemporaryDirectory() as tmp:
            db=Path(tmp)/"collection.anki2"
            col=Collection(str(db))
            for text in ['<b>好好</b>','女孩','明天']:
                note=col.new_note(col.models.current())
                note.fields[:2]=[text,'example']
                col.add_note(note,1)
            col.close()
            with sqlite3.connect(db) as conn:
                cid=conn.execute('select id from cards order by id limit 1').fetchone()[0]
                for i,ease in enumerate([1,3,0]):
                    conn.execute('insert into revlog values(?,?,0,?,1,1,0,0,0)',(1700000000000+i,cid,ease))
            conn.close()
            result=summarize(*load(db))
            self.assertEqual(result['studied'],1)
            self.assertEqual({x['x'] for x in result['items']},{'女','子'})
            for x in result['items']:
                self.assertEqual((x['n'],x['again']),(2,1))
                self.assertEqual(x['words'],['好好'])
            render(result,Path(tmp)/'report.html')
            self.assertNotIn('明天',(Path(tmp)/'report.html').read_text(encoding='utf8'))
            self.assertEqual(decompose('明')[0],{'日','月'})
if __name__=='__main__':
    unittest.main()
