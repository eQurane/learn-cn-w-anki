"""Read-only aggregates for the study dashboard."""
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from math import ceil


def schedule(db, now):
    config = dict(db.execute("select key,val from config where key in ('rollover','creationOffset')"))
    shift = timedelta(hours=int(config.get("rollover", 4)))
    today = (now - shift).date()
    created = db.execute("select crt from col").fetchone()[0]
    if 'creationOffset' in config:
        start = datetime.fromtimestamp(created - int(config['creationOffset']) * 60, tz=timezone.utc)
    else:
        start = datetime.fromtimestamp(created)
    elapsed = (today - start.date()).days
    due = [0] * 31
    states, intervals = [0] * 5, [0] * 5
    late = 0
    for queue, due_at, ivl in db.execute("select queue,due,ivl from cards"):
        if queue < 0:
            states[4] += 1
        elif queue == 0:
            states[0] += 1
        elif queue in (1, 2, 3):
            if queue == 2:
                states[2 + (ivl >= 21)] += 1
                intervals[sum(ivl >= edge for edge in (7, 21, 60, 180))] += 1
            else:
                states[1] += 1
            offset = due_at - elapsed
            if queue == 1:
                offset = ((datetime.fromtimestamp(due_at) - shift).date() - today).days
            if offset < 0:
                late += 1
            elif offset < len(due):
                due[offset] += 1
    return dict(start=str(today), due=due, late=late, states=states, intervals=intervals)


def analyze(db, cards, data, decompose, now=None):
    now = now or datetime.now()
    today = now.date()
    forecast = schedule(db, now)
    days = defaultdict(lambda: Counter(answers=0, ms=0, new=0, signs=0, parts=0, words=0))
    grades = [0] * 4
    rates = defaultdict(lambda: [0, 0])
    times = Counter()
    total_ms = 0
    for stamp, cid, ease, ms, kind, previous in db.execute(
        "select id,cid,ease,time,type,lastIvl from revlog where ease between 1 and 4"):
        if cid not in cards:
            continue
        moment = datetime.fromtimestamp(stamp / 1000)
        date = moment.date()
        grades[ease - 1] += 1
        days[date]['answers'] += 1
        days[date]['ms'] += ms
        total_ms += ms
        times[cid] += ms
        if kind == 1:
            age = (today - date).days
            groups = ['all', 'mature' if previous >= 21 else 'young', f'h{moment.hour // 6}']
            groups.extend(str(n) for n in (7, 30, 90) if 0 <= age < n)
            for group in groups:
                rates[group][0] += ease != 1
                rates[group][1] += 1

    active = sorted(d for d in days if d <= today)
    record = streak = 0
    last = None
    for date in active:
        streak = streak + 1 if last and (date - last).days == 1 else 1
        record = max(record, streak)
        last = date
    if last and (today - last).days > 1:
        streak = 0

    first_seen = {k: {} for k in ('words', 'signs', 'parts')}
    remaining = defaultdict(set)
    by_sign = defaultdict(Counter)
    complexity = [[0, 0] for _ in range(4)]
    strokes = {c: len(data['graphics'][c]['strokes']) for c in set(''.join(data['vocab']))
               if c in data['graphics']}
    for word, reps, count, again, first, *_ in cards.values():
        date = datetime.fromtimestamp(first / 1000).date() if first else None
        if date:
            days[date]['new'] += 1
        if not word:
            continue
        if date:
            words = first_seen['words']
            words[word] = min(date, words.get(word, date))
        for c in set(word):
            parts = decompose(c)[0]
            if not (count or reps):
                for p in parts:
                    remaining[p].add(c)
                continue
            by_sign[c].update(answers=count, again=again)
            if date:
                for key, values in [('signs', [c]), ('parts', parts)]:
                    seen = first_seen[key]
                    for value in values:
                        seen[value] = min(date, seen.get(value, date))
        if len(word) == 1 and word in strokes:
            bucket = complexity[sum(strokes[word] >= n for n in (6, 11, 16))]
            bucket[0] += again
            bucket[1] += count
    for key, seen in first_seen.items():
        for date in seen.values():
            days[date][key] += 1
    useful = Counter({p: len(chars - by_sign.keys()) for p, chars in remaining.items()})
    similar = []
    for group in ('未末','土士','日目','己已巳','人入八','大太犬','木本术','千干','牛午','白百自',
                  '王玉主','问间闻','字学','鸟乌','休体','买卖','天夫','刀力','左在','开井','口回囗'):
        found = [[c, by_sign[c]['again'], by_sign[c]['answers']] for c in group if c in by_sign]
        if len(found) >= 2:
            similar.append(found)

    recent = [entry for d, entry in days.items() if 0 <= (today - d).days < 30]
    for key, left in [('new', forecast['states'][0]), ('signs', data['chars'] - data['known'])]:
        pace = sum(d[key] for d in recent)
        forecast[key] = dict(pace=pace, left=left)
    monthly = defaultdict(Counter)
    for date, entry in days.items():
        monthly[date.strftime('%Y-%m')].update(entry)
    hard = sorted(((r[0], r[3], r[2]) for r in cards.values() if r[0] and r[3]),
                  key=lambda r: (-r[1], -r[1]/r[2], r[0]))[:20]
    slow = [(cards[k][0], ms) for k, ms in times.most_common() if cards[k][0] and ms][:20]
    top = sum(ms for _, ms in times.most_common(ceil(len(times) * .05)))
    return dict(today=str(today), active=len(active), span=(today-active[0]).days+1 if active else 0,
                streak=streak, record=record, ms=total_ms, grades=grades, rates=rates, top=top,
                days={str(d): v for d, v in days.items() if 0 <= (today-d).days < 365},
                months=sorted(monthly.items()), forecast=forecast, hard=hard, slow=slow,
                complexity=complexity, similar=similar,
                useful=[pair for pair in useful.most_common(10) if pair[1]],
                strokeCount=len(strokes), strokeSum=sum(strokes.values()),
                longest=max(strokes.items(), key=lambda pair: (pair[1], pair[0]), default=None))

