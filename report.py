import re, sqlite3, html, json, datetime
from collections import defaultdict, Counter
from pathlib import Path
from functools import lru_cache

root = Path(__file__).resolve().parent
folder = root / "private"
meanings = dict(line.split("\t",1) for line in (root/"meanings.tsv").read_text(encoding="utf8").splitlines())
han = re.compile(r"[㐀-䶿一-鿿豈-﫿\U00020000-\U000323af]")
glyph = re.compile(r"[⺀-⿟〇㇀-㇯]|" + han.pattern)
def signs(text):
    plain = re.sub(r"(?is)<(script|style|rt)\b[^>]*>.*?</\1>|<[^>]*>|\[sound:[^\]]+\]", "", text)
    return "".join(han.findall(html.unescape(plain)))

@lru_cache
def dictionary():
    parts, readings = {}, {}
    with (root/"ids.txt").open(encoding="utf8") as f:
        for row in f:
            if row.startswith("#"): continue
            _, ch, first, *rest = row.rstrip().split("\t")
            expr = next((s for s in [first,*rest] if re.search(r"\[[A-Z]*G",s)),first)
            parts[ch] = re.sub(r"\[.*?\]", "", expr)
    for line in (root/"dictionary.txt").read_text(encoding="utf8").splitlines():
        item = json.loads(line)
        c = item["character"]
        readings[c] = " / ".join(item.get("pinyin",[])[:2])
        if c not in parts and "？" not in item["decomposition"]:
            parts[c] = item["decomposition"]
    return parts, readings

def children(ch):
    """Keep dictionary order and repeated components, e.g. 林 → 木 木."""
    parts, _ = dictionary()
    return [x for x in glyph.findall(parts.get(ch, ""))
            if x != ch and not "㇀" <= x <= "㇯"]

@lru_cache
def decompose(ch, nested=True):
    parts, _ = dictionary()
    found, missing = set(), set()
    def walk(c):
        expr = parts.get(c,"")
        if not expr or "?" in expr or "？" in expr or "&" in expr:
            missing.add(c)
        for x in children(c):
            if x in found or x == ch: continue
            found.add(x)
            if nested:
                walk(x)
    walk(ch)
    return found or {ch}, missing

def load(path, daily=None, card_ids=None):
    db = sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)
    try:
        if daily is not None:
            daily.update(db.execute("""
                select date(id / 1000, 'unixepoch', 'localtime'), count(*)
                from revlog where ease between 1 and 4
                group by 1 order by 1 desc limit 14
            """))
        fields = defaultdict(dict)
        for mid,i,name in db.execute("select ntid,ord,name from fields"):
            fields[mid][i]=name
        notes = {}
        scores = defaultdict(Counter)
        for nid,mid,raw in db.execute("select id,mid,flds from notes"):
            raw_fields = raw.split("\x1f")
            vals = [signs(x) for x in raw_fields]
            details = {fields[mid][i]:html.unescape(re.sub("<[^>]+>", " ",v)).strip()
                       for i,v in enumerate(raw_fields) if fields[mid].get(i) in ("Pinyin","Meaning")}
            notes[nid] = (mid,vals,details)
            scores[mid].update(i for i,val in enumerate(vals) if val)
        selected={}
        for mid,counts in scores.items():
            def rank(i):
                name=fields[mid][i].lower().strip()
                return (bool(re.fullmatch(r"hanzi|汉字|simplified|简体|word|expression|chinese|слово|иероглифы?",name)),counts[i],-i)
            if counts: selected[mid]=max(counts,key=rank)
        rows=[]
        for cid,nid,reps,n,again,first,last in db.execute("""
            select c.id,c.nid,c.reps,count(r.id),coalesce(sum(r.ease=1),0),min(r.id),max(r.id)
            from cards c left join revlog r on c.id=r.cid and r.ease between 1 and 4
            group by c.id"""):
            mid,vals,details=notes[nid]
            word=vals[selected[mid]] if mid in selected else ""
            rows.append((word,reps,n,again,first,last,details))
            if card_ids is not None:
                card_ids.append(cid)
        return rows, [fields[m][i] for m,i in selected.items()]
    finally:
        db.close()

def summarize(rows, fields, nested=True):
    parts, readings=dictionary()
    index=defaultdict(set)
    chars=defaultdict(set)
    learned=set()
    missing=set()
    examples=defaultdict(set)
    for i,(word,reps,n,*_) in enumerate(rows):
        for c in set(word):
            chars[c].add(i)
            if reps or n: learned.add(c)
            components,unknown=decompose(c,nested)
            missing.update(unknown)
            for x in components:
                index[x].add(c)
                if reps or n: examples[x].add(word)
    items=[]
    for x,allchars in index.items():
        seen=allchars & learned
        if not seen: continue
        ids=set().union(*(chars[c] for c in seen))
        history=[rows[i] for i in ids if rows[i][1] or rows[i][2]]
        items.append(dict(x=x,py=readings.get(x,""),meaning=meanings.get(x,"Часть знака "+min(seen)),
            seen="".join(sorted(seen)),total=len(allchars),
            words=sorted(examples[x]),cards=len(history),n=sum(r[2] for r in history),
            again=sum(r[3] for r in history),first=min((r[4] for r in history if r[4]),default=0),
            last=max((r[5] for r in history if r[5]),default=0)))
    vocab=defaultdict(list)
    studied_cards=[]
    for word,reps,n,again,first,last,*extra in rows:
        if not word or not (reps or n): continue
        details=extra[0] if extra else {}
        if details not in vocab[word]:
            vocab[word].append(details)
        studied_cards.append(dict(word=word,first=first or 0,**details))
    studied_cards.sort(key=lambda card: card["first"],reverse=True)
    return dict(items=items,total=len(index),chars=len(chars),known=len(learned),cards=len(rows),
        vocab=vocab,answers=sum(r[2] for r in rows),again=sum(r[3] for r in rows),
        studied=len(studied_cards),studiedCards=studied_cards,skipped=sum(not r[0] for r in rows),
        fields=fields,missing=len(missing),date=datetime.datetime.now().strftime("%d.%m.%Y  %H:%M"))

def render(data,path):
    page=(root/"template.html").read_text(encoding="utf8")
    css=(root/"style.css").read_text(encoding="utf8")
    js=(root/"app.js").read_text(encoding="utf8")
    payload=json.dumps(data,ensure_ascii=False).replace("<","\\u003c")
    page=page.replace('<link rel="stylesheet" href="/style.css">',f'<style>{css}</style>')
    page=page.replace('<script src="/app.js"></script>',
                      f'<script id="snapshot" type="application/json">{payload}</script><script>{js}</script>')
    path.write_text(page,encoding="utf8")

def stroke_data(items, path=root/"graphics.txt"):
    """Keep only the components and learned characters visible in the map."""
    wanted = {item["x"] for item in items}
    for item in items:
        wanted.update(item["seen"])
    result = {}
    if not wanted:
        return result
    try:
        with path.open(encoding="utf8") as source:
            for line in source:
                entry = json.loads(line)
                ch = entry["character"]
                if ch not in wanted:
                    continue
                strokes, medians = entry["strokes"], entry["medians"]
                if strokes and len(strokes) == len(medians) and all(len(m) >= 2 for m in medians):
                    result[ch] = dict(strokes=strokes, medians=medians)
    except (OSError, ValueError, TypeError, KeyError):
        # A missing or incomplete optional dictionary must not block sync.
        pass
    return result


def build(path):
    daily = {}
    from study_stats import analyze
    card_ids = []
    rows,fields = load(path, daily, card_ids)
    data = summarize(rows,fields)
    data["daily"] = daily
    data["date"] = datetime.datetime.fromtimestamp(path.stat().st_mtime).strftime("%d.%m.%Y  %H:%M")
    direct = summarize(rows,fields,False)
    data["direct"] = dict(items=direct["items"],total=direct["total"])
    data["graphics"] = stroke_data(data["items"] + direct["items"])
    _, readings = dictionary()
    nodes = {item["x"] for item in data["items"]}
    nodes.update("".join(data["vocab"]))
    data["components"] = {
        ch: dict(children=children(ch), py=readings.get(ch, ""), meaning=meanings.get(ch, ""))
        for ch in sorted(nodes)
    }
    db = sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)
    try:
        data["stats"] = analyze(db, dict(zip(card_ids, rows)), data, decompose)
    finally:
        db.close()
    return data

if __name__=="__main__":
    render(build(folder/"collection.anki2"),folder/"index.html")

