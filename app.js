'use strict';

const $ = id => document.getElementById(id);
const one = selector => document.querySelector(selector);
const snapshot = $('snapshot');
const paths = {
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M6 4l13 8-13 8Z',
  pause: 'M8 5v14M16 5v14',
  panel: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16',
  map: 'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1ZM15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
  chart: 'M3 20V10h4v10ZM10 20V4h4v16ZM17 20v-7h4v7Z',
  cloud: 'M6 19a5 5 0 0 1-.6-9.95A7 7 0 0 1 19 10a4.55 4.55 0 0 1-1 9Z',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.3',
  moon: 'M20.8 14.1A9.2 9.2 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  refresh: 'M3 11a9 9 0 0 1 15.6-5L21 9m0-5v5h-5M21 13a9 9 0 0 1-15.6 5L3 15m0 5v-5h5',
  layers: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  sort: 'M3 6h11M3 11h8M3 16h5M18 5v15m-4-4 4 4 4-4',
  down: 'M6 9l6 6 6-6',
  repeat: 'M4 10V8q0-3 3-3h13l-3-3m3 3-3 3M20 14v2q0 3-3 3H4l3 3m-3-3 3-3',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  folder: 'M3 19V5h7l2 3h9v11Z',
  close: 'M6 6l12 12M6 18 18 6'
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(el => el.prepend(icon(el.dataset.icon)));

for (const button of document.querySelectorAll('.help[popovertarget]')) {
  const note = button.popoverTargetElement;
  function positionNote() {
    const rect = button.getBoundingClientRect();
    const {clientWidth, clientHeight} = document.documentElement;
    const {width, height} = note.getBoundingClientRect();
    const left = rect.left + (rect.width - width) / 2;
    const below = rect.bottom + 6;
    const top = below + height <= clientHeight - 12 ? below : rect.top - height - 6;
    note.style.left = Math.max(12, Math.min(left, clientWidth - width - 12)) + 'px';
    note.style.top = Math.max(12, top) + 'px';
  }
  note.addEventListener('toggle', event => {
    if (event.newState === 'open') {
      positionNote();
      window.addEventListener('resize', positionNote);
      window.addEventListener('scroll', positionNote);
    } else {
      window.removeEventListener('resize', positionNote);
      window.removeEventListener('scroll', positionNote);
    }
  });
}

function node(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function label(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  $('theme').replaceChildren(icon(dark ? 'sun' : 'moon'));
  label($('theme'), dark ? 'Светлая тема' : 'Тёмная тема');
}
setTheme((localStorage.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark');
$('theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  localStorage.theme = dark ? 'dark' : 'light';
  setTheme(dark);
};

const tablet = matchMedia('(max-width:840px)');
function sidebar(open) {
  document.body.classList.toggle('expanded', open);
  $('collapse').setAttribute('aria-expanded', open);
  label($('collapse'), open ? 'Свернуть меню' : 'Раскрыть меню');
}
tablet.onchange = () => sidebar(!tablet.matches && localStorage.menu !== 'closed');
tablet.onchange();
$('collapse').onclick = () => {
  const open = !document.body.classList.contains('expanded');
  sidebar(open);
  if (!tablet.matches) localStorage.menu = open ? 'open' : 'closed';
};
one('nav').onclick = () => { if (tablet.matches) sidebar(false); };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && tablet.matches) sidebar(false);
});

const titles = {map: 'Карта иероглифов', learned: 'Изученные карточки', stats: 'Статистика', anki: 'AnkiWeb', about: 'О разборе'};
let page = 'map', data, version = '', direct = false;
const positions = {};
const dialog = one('dialog');
history.scrollRestoration = 'manual';
function displayPage() {
  const needsData = !data && ['map', 'learned', 'stats'].includes(page);
  $('welcome').hidden = !needsData;
  for (const id of Object.keys(titles)) $(id).hidden = needsData || id !== page;
  one('h1').textContent = titles[page];
  if (page === 'stats') scrollCalendar();
  one('#notice a').hidden = page === 'anki';
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + page) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
function navigate() {
  positions[page] = scrollY;
  const target = location.hash.slice(1);
  page = Object.hasOwn(titles, target) && !(snapshot && target === 'anki') ? target : 'map';
  dialog.close();
  displayPage();
  scrollTo(0, positions[page] || 0);
}
window.onhashchange = navigate;
navigate();

const number = n => n.toLocaleString('ru-RU');
const lengthOf = s => [...s].length;
const day = t => new Date(t).toLocaleDateString('ru-RU');

function counter(id, n, total) {
  $(id).replaceChildren(node('b', number(n)), ' / ' + number(total));
}
function bar(id, n, total) {
  counter(id + '-count', n, total);
  $(id).max = total || 1;
  $(id).value = n;
}
function rows(list, entries) {
  list.replaceChildren();
  for (const [key, value] of entries) {
    const row = node('div', '');
    row.append(node('dt', key), node('dd', value));
    list.append(row);
  }
}
function renderStats() {
  if (data.stats) renderDashboard();
  $('answers').textContent = number(data.answers);
  $('again').replaceChildren(node('b', number(data.again)), data.answers ?
    ' / ' + Math.round(100 * data.again / data.answers) + ' %' : '');
  rows($('fields'), [
    ['Поля Anki', data.fields.join(', ') || '—'],
    ['Карточки без иероглифов', number(data.skipped)],
    ['Элементы с неполным разбором', number(data.missing)]
  ]);
  const daily = Object.entries(data.daily || {}).reverse();
  const graph = $('graph');
  graph.textContent = daily.length ? '' : 'В журнале пока нет ответов.';
  const max = Math.max(1, ...daily.map(([, n]) => n));
  for (const [date, n] of daily) {
    const row = node('div', '');
    const meter = document.createElement('progress');
    meter.max = max;
    meter.value = n;
    meter.setAttribute('aria-label', date);
    row.append(node('span', day(date + 'T12:00')), meter, node('b', number(n)));
    graph.append(row);
  }
}
function draw() {
  // A running server may still provide only the word index until restarted.
  data.studiedCards ??= Object.entries(data.vocab).flatMap(([word, entries]) =>
    word ? entries.map(entry => ({word, ...entry})) : []);
  $('date').textContent = 'Копия от ' + data.date;
  $('copy').textContent = 'Локальная копия от ' + data.date + ' · Карточек — ' + number(data.cards);
  bar('signs', data.known, data.chars);
  bar('cards', data.studied, data.cards - data.skipped);
  renderStats();
  showCards();
  $('direct').disabled = !data.direct;
  changeMode(direct);
  displayPage();
}
function changeMode(first) {
  direct = first;
  $('direct').setAttribute('aria-pressed', direct);
  $('all').setAttribute('aria-pressed', !direct);
  const view = direct ? data.direct : data;
  counter('opened', view.items.length, view.total);
  const value = view.total ? Math.round(100 * view.items.length / view.total) : 0;
  $('percent').textContent = view.total ? value + '%' : '—';
  $('arc').setAttribute('stroke-dasharray', value + ' 100');
  show();
}
$('all').onclick = () => changeMode(false);
$('direct').onclick = () => changeMode(true);

const englishKeys = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const russianKeys = 'ёйцукенгшщзхъфывапролджэячсмитьбю';
function plainPinyin(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[\s'’1-5]/g, '').replaceAll('v', 'u');
}
function searchMatcher(query) {
  const q = query.trim().toLowerCase();
  const ru = [...q].map(c => russianKeys[englishKeys.indexOf(c)] ?? c).join('');
  const py = plainPinyin(q);
  return (word, reading = '', meaning = '') => {
    const translation = meaning.toLowerCase();
    return !q || word.includes(q) || translation.includes(q) || translation.includes(ru) ||
      (py && plainPinyin(reading).includes(py));
  };
}
function matchingCards(query) {
  const matches = searchMatcher(query);
  return data.studiedCards.filter(c => matches(c.word, c.Pinyin, c.Meaning));
}
function showCards() {
  const q = $('card-search').value.trim();
  const cards = matchingCards(q);
  const list = document.createDocumentFragment();
  for (const card of cards) {
    const row = node('article', '');
    row.className = 'surface';
    const word = node('div', card.word);
    word.lang = 'zh';
    row.append(word);
    if (card.Pinyin) {
      const reading = node('div', card.Pinyin);
      reading.className = 'reading';
      row.append(reading);
    }
    if (card.Meaning) row.append(node('div', card.Meaning));
    list.append(row);
  }
  $('card-list').replaceChildren(list);
  $('learned-count').textContent = number(cards.length);
  $('card-empty').hidden = !!cards.length;
  $('card-empty').textContent = q ? 'Совпадений нет. Попробуйте другой запрос.' : 'Пока нет изученных карточек с иероглифами.';
}
$('card-search').oninput = showCards;

function show() {
  const q = $('search').value.trim();
  const matches = searchMatcher(q);
  const words = new Set(q ? matchingCards(q).map(c => c.word) : []);
  const key = [a => lengthOf(a.seen), a => a.first, a => a.again][$('order').selectedIndex];
  const items = (direct ? data.direct : data).items.filter(a =>
    matches(a.x, a.py, a.meaning) || a.words.some(w => words.has(w))
  ).sort((a, b) => key(b) - key(a) || a.x.localeCompare(b.x, 'zh'));
  const grid = document.createDocumentFragment();
  for (const a of items) {
    const tile = $('tile').content.firstElementChild.cloneNode(true);
    const seen = [...a.seen];
    tile.querySelector('.meta span').textContent = a.py;
    tile.querySelector('.meta span:last-child').textContent = seen.length + ' / ' + a.total;
    tile.querySelector('.glyph').textContent = a.x;
    tile.querySelector('b').textContent = a.meaning;
    tile.querySelector('.examples').textContent = seen.slice(0, 5).join(' ') + (seen.length > 5 ? ' …' : '');
    tile.onclick = () => detail(a);
    grid.append(tile);
  }
  $('grid').replaceChildren(grid);
  $('count').textContent = items.length;
  $('empty').hidden = !!items.length;
  $('empty').textContent = q ? 'Совпадений нет. Попробуйте другой запрос.' : 'Пока нет изученных карточек с иероглифами.';
}
$('search').oninput = $('order').onchange = show;

function svgNode(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

// Each median reveals ink only inside its own stroke, including at crossings.
function strokePlayer(character, drawing) {
  const svg = svgNode('svg', {viewBox: '0 0 1024 1024', role: 'img', 'aria-label': character});
  const group = svgNode('g', {transform: 'translate(0 900) scale(1 -1)'});
  const guides = svgNode('g', {class: 'guide'});
  const ink = svgNode('g', {});
  group.append(guides, ink);
  svg.append(group);
  $('paper').replaceChildren(svg);
  const strokes = drawing.strokes.map((d, i) => {
    const clip = svgNode('clipPath', {id: 'stroke-' + i});
    clip.append(svgNode('path', {d}));
    guides.append(svgNode('path', {d}));
    const brush = svgNode('path', {
      d: 'M' + drawing.medians[i].join(' L'), class: 'brush',
      'clip-path': 'url(#stroke-' + i + ')'
    });
    const full = svgNode('path', {d});
    ink.append(clip, brush, full);
    const length = brush.getTotalLength();
    brush.setAttribute('stroke-dasharray', length + ' ' + length);
    return {brush, full, length, duration: 340 + length * .75};
  });

  const total = strokes.length;
  let completed = 0, elapsed = 0, frame = 0, lastTime = 0;
  function paint() {
    strokes.forEach(({brush, full, length, duration}, i) => {
      full.setAttribute('visibility', i < completed ? 'visible' : 'hidden');
      const active = i === completed && elapsed > 0;
      brush.setAttribute('visibility', active ? 'visible' : 'hidden');
      if (active) brush.setAttribute('stroke-dashoffset', length * Math.max(0, 1 - elapsed / duration));
    });
    const current = completed + (elapsed > 0 ? 1 : 0);
    $('step').textContent = 'Черта ' + current + ' / ' + total;
    $('prev').disabled = current === 0;
    $('next').disabled = completed === total;
  }
  function controls() {
    const ended = completed === total;
    $('play').replaceChildren(icon(frame ? 'pause' : ended ? 'refresh' : 'play'));
    label($('play'), frame ? 'Пауза' : ended ? 'Повторить' : 'Воспроизвести');
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    controls();
  }
  function seek(index) {
    completed = Math.max(0, Math.min(total, index));
    elapsed = 0;
    pause();
    paint();
  }
  function tick(now) {
    elapsed += Math.min(80, now - lastTime);
    lastTime = now;
    const stroke = strokes[completed];
    if (elapsed >= stroke.duration + 160) {
      completed++;
      elapsed = 0;
      paint();
      if (completed === total) return pause();
    } else if (elapsed > 0 && stroke.brush.getAttribute('visibility') !== 'visible') {
      paint();
    } else {
      stroke.brush.setAttribute('stroke-dashoffset', stroke.length * Math.max(0, 1 - elapsed / stroke.duration));
    }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (completed === total) seek(0);
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
    controls();
  }
  $('prev').onclick = () => seek(elapsed ? completed : completed - 1);
  $('next').onclick = () => seek(completed + 1);
  $('play').onclick = () => frame ? pause() : play();
  seek(total);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  return pause;
}

let stopWriting;
dialog.onclose = () => stopWriting?.();
function writing(character) {
  stopWriting?.();
  const drawing = data.graphics?.[character];
  $('detail-title').textContent = 'Начертание · ' + character;
  $('playback').hidden = !drawing;
  $('no-strokes').hidden = !!drawing;
  $('paper').textContent = character;
  stopWriting = drawing ? strokePlayer(character, drawing) : null;
}

function detail(a) {
  const details = $('details');
  details.hidden = false;
  $('back-part').hidden = true;
  const stats = document.createElement('dl');
  rows(stats, [
    ['Карточки', number(a.cards)], ['Ответы', number(a.n)],
    ['Снова', number(a.again) + (a.n ? ' (' + Math.round(100 * a.again / a.n) + '%)' : '')],
    ['Первый ответ', a.first ? day(a.first) : '—'], ['Последний ответ', a.last ? day(a.last) : '—']
  ]);
  const signs = node('p', '');
  signs.className = 'signs';
  signs.lang = 'zh';
  for (const ch of a.seen) {
    const available = data.graphics?.[ch];
    const sign = node(available ? 'button' : 'span', ch);
    if (available) {
      label(sign, 'Начертание ' + ch);
      sign.onclick = () => {
        const position = dialog.scrollTop;
        details.hidden = true;
        $('back-part').hidden = false;
        one('#back-part span').textContent = 'К части ' + a.x;
        writing(ch);
        $('back-part').focus({preventScroll: true});
        dialog.scrollTop = 0;
        $('back-part').onclick = () => {
          $('back-part').hidden = true;
          details.hidden = false;
          writing(a.x);
          sign.focus({preventScroll: true});
          dialog.scrollTop = position;
        };
      };
    }
    signs.append(sign);
  }
  details.replaceChildren(node('h2', [a.py, a.meaning].filter(Boolean).join(' · ')), stats,
    node('small', 'Ответы относятся ко всей карточке. Ошибка могла быть связана с любой её частью.'),
    node('h3', 'Знакомые знаки'), signs, node('h3', 'Слова'));
  for (const w of a.words) {
    for (const v of data.vocab[w] || [{}]) {
      const row = node('div', '');
      const word = node('span', w);
      word.lang = 'zh';
      row.append(word, node('small', [v.Pinyin, v.Meaning].filter(Boolean).join(' — ')));
      details.append(row);
    }
  }
  dialog.showModal();
  writing(a.x);
  dialog.scrollTop = 0;
}
one('dialog button').onclick = () => dialog.close();
dialog.onclick = e => {
  if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
};

let timer, request = 0, signedIn = false;
function status(phase, error = '') {
  const busy = phase !== 'idle';
  const offline = phase === 'offline';
  const message = {sync: 'Загружаем коллекцию из AnkiWeb…', local: 'Читаем локальную копию…',
    offline: 'Нет связи с ядром. Запустите Start.cmd.', idle: ''}[phase];
  $('connection').classList.toggle('online', !offline);
  const text = offline ? 'Нет связи' : 'Ядро работает';
  if ($('connection').title !== text) {
    one('#connection span').textContent = $('connection').title = text;
  }
  $('notice').hidden = !(message || error) || (!data && busy && page === 'map');
  $('notice').classList.toggle('error', !!error || offline);
  if (one('#notice span').textContent !== (error || message)) {
    one('#notice span').textContent = error || message;
  }
  if (!data) {
    one('#welcome h2').textContent = message || 'Подключите коллекцию Anki';
    one('#welcome a').hidden = busy;
    $('copy').textContent = 'Локальная копия ещё не загружена.';
  }
  document.querySelectorAll('#anki button, #refresh').forEach(b => b.disabled = busy);
  $('refresh').classList.toggle('busy', busy && !offline);
}
async function update(action, values = {}) {
  clearTimeout(timer);
  const id = ++request;
  let delay = 3000;
  try {
    if (action) {
      status(action);
      const res = await fetch('/api/' + action, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(values)
      });
      if (!res.ok && res.status !== 409) {
        status('idle', 'Проверьте почту и пароль.');
        return;
      }
    }
    const res = await fetch('/api/state');
    if (!res.ok) throw Error();
    const state = await res.json();
    if (id !== request) return;
    if (state.version && state.version !== version) {
      const report = await fetch('/api/report');
      if (!report.ok) throw Error();
      const result = await report.json();
      if (id !== request) return;
      data = result;
      draw();
      version = state.version;
      if (dialog.open) dialog.close();
    }
    signedIn = state.signedIn;
    $('sync').hidden = !signedIn;
    status(state.phase, state.error);
    if (state.phase !== 'idle') delay = 500;
  } catch {
    if (id === request) status('offline');
  } finally {
    if (id === request) timer = setTimeout(() => update(), delay);
  }
}
if (snapshot) {
  document.body.classList.add('snapshot');
  data = JSON.parse(snapshot.textContent);
  draw();
} else {
  $('refresh').onclick = $('sync').onclick = () => {
    if (signedIn) return update('sync');
    location.hash = 'anki';
    requestAnimationFrame(() => $('login').elements.email.focus());
  };
  $('local').onclick = () => update('local');
  $('login').onsubmit = e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    e.target.elements.password.value = '';
    update('sync', values);
  };
  update();
}

function scrollCalendar() {
  const calendar = one('.calendar-scroll');
  if (calendar && calendar.clientWidth && !calendar.dataset.positioned) {
    calendar.scrollLeft = calendar.scrollWidth;
    calendar.dataset.positioned = 'true';
  }
}

function renderDashboard() {
  const s = data.stats, f = s.forecast;
  const tabs = $('stat-tabs'), board = $('dashboard');
  const tab = Number(tabs.dataset.index || 0);
  tabs.hidden = false;
  [...tabs.children].forEach((button, i) => {
    button.setAttribute('aria-pressed', i === tab);
    button.onclick = () => {
      tabs.dataset.index = i;
      renderDashboard();
    };
  });
  $('stat-base').hidden = tab !== 0;
  board.replaceChildren();
  const sum = values => values.reduce((a, b) => a + b, 0);
  const pct = (n, total) => total ? number(Math.round(1000 * n / total) / 10) + ' %' : '—';
  const ratio = ([n, total] = [0, 0]) => total ? pct(n, total) + ' · ' + number(n) + '/' + number(total) : '—';
  const duration = ms => {
    if (ms < 60000) return number(Math.round(ms / 100) / 10) + ' с';
    const m = Math.round(ms / 60000);
    return (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + m % 60 + ' мин';
  };
  const shift = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
  const recent = (key, n, offset = 0) => sum(Array.from({length:n}, (_, i) =>
    s.days[shift(s.today, -i - offset)]?.[key] || 0));
  const caption = text => board.append(node('p', text));
  function metrics(entries) {
    const grid = node('div', '');
    grid.className = 'stat-metrics';
    for (const [title, value, note] of entries) {
      const box = node('article', '');
      box.className = 'surface';
      box.append(node('h2', title), node('strong', value), node('small', note));
      grid.append(box);
    }
    board.append(grid);
  }
  function panel(title, wide = false) {
    const box = node('article', '');
    box.className = 'surface' + (wide ? ' wide' : '');
    box.append(node('h2', title));
    board.append(box);
    return box;
  }
  function list(title, pairs, note = '') {
    const box = panel(title);
    const dl = node('dl', '');
    rows(dl, pairs);
    box.append(pairs.length ? dl : node('p', 'Пока нет данных.'));
    if (note) box.append(node('small', note));
  }
  function bars(title, labels, values, note = '') {
    const box = panel(title);
    const total = sum(values);
    labels.forEach((name, i) => {
      const line = node('div', '');
      line.className = 'stat-bar';
      const meter = node('progress', '');
      meter.max = total || 1;
      meter.value = values[i];
      meter.setAttribute('aria-label', name);
      line.append(node('span', name), node('b', number(values[i]) + ' · ' + pct(values[i], total)), meter);
      box.append(line);
    });
    if (note) box.append(node('small', note));
  }
  function chart(title, series, note) {
    const box = panel(title, true);
    const plot = node('div', '');
    plot.className = 'stat-plot';
    const max = Math.max(1, ...series.map(pair => pair[1]));
    for (const [date, count] of series) {
      const col = node('div', '');
      const fill = node('i', '');
      fill.style.height = 100 * count / max + '%';
      col.append(node('b', number(count)), fill, node('small', date));
      plot.append(col);
    }
    box.append(plot, node('small', note));
    if (!series.length) plot.replaceWith(node('p', 'Пока нет данных.'));
  }
  function growth(key, title) {
    let total = 0;
    const series = s.months.map(([month, counts]) => {
      total += counts[key] || 0;
      return [month.slice(5) + '.' + month.slice(2,4), total];
    });
    chart(title, series.slice(-12), 'Накопительный итог по месяцам с занятиями. Учитываются только известные даты первого ответа.');
  }
  if (tab === 0) {
    const week = recent('new', 7), previous = recent('new', 7, 7);
    metrics([
      ['Дней подряд', number(s.streak), 'Рекорд · ' + number(s.record)],
      ['Дней занятий', number(s.active), 'Из ' + number(s.span) + ' с первого ответа'],
      ['Время занятий', duration(s.ms), s.active ? duration(s.ms / s.active) + ' за активный день' : 'Нет занятий'],
      ['Новых за 7 дней', number(week), 'Предыдущие 7 дней · ' + previous]
    ]);
    const box = panel('Активность за 365 дней', true);
    const scroll = node('div', ''), grid = node('div', ''), detail = node('p', '');
    scroll.className = 'calendar-scroll';
    grid.className = 'stat-calendar';
    const start = shift(s.today, -364);
    const skip = (new Date(start).getUTCDay() + 6) % 7;
    const peak = Math.max(1, ...Object.values(s.days).map(d => d.answers));
    const months = node('div', '');
    months.className = 'calendar-months';
    let selected;
    for (let i = 0; i < 365; i++) {
      const date = shift(start, i), entry = s.days[date], count = entry?.answers || 0;
      if (date.endsWith('-01') && i < 347) {
        const month = node('small', new Date(date + 'T12:00').toLocaleString('ru', {month:'short'}));
        month.style.gridColumn = Math.floor((i + skip) / 7) + 1;
        months.append(month);
      }
      const cell = node('button', '');
      if (!i) cell.style.gridRowStart = skip + 1;
      const info = day(date + 'T12:00') + ' · Ответов ' + count + ' · ' + duration(entry?.ms || 0) +
        ' · Новых карточек ' + (entry?.new || 0) + ' · Знаков ' + (entry?.signs || 0);
      label(cell, info);
      if (count) cell.style.background = 'color-mix(in srgb, var(--blue) ' +
        (22 + Math.sqrt(count / peak) * 78) + '%, var(--track))';
      cell.tabIndex = -1;
      cell.onclick = () => {
        if (selected) {
          selected.tabIndex = -1;
          selected.removeAttribute('aria-current');
        }
        selected = cell;
        cell.tabIndex = 0;
        cell.setAttribute('aria-current', 'date');
        detail.textContent = info;
      };
      cell.onkeydown = e => {
        const delta = {ArrowUp:-1, ArrowDown:1, ArrowLeft:-7, ArrowRight:7}[e.key];
        if (!delta) return;
        e.preventDefault();
        const next = grid.children[i + delta];
        if (next) { next.click(); next.focus(); }
      };
      grid.append(cell);
    }
    grid.lastChild.click();
    detail.setAttribute('aria-live', 'polite');
    scroll.append(months, grid);
    box.append(scroll, detail, node('small', 'Каждый столбец — неделя с понедельника. Чем насыщеннее цвет, тем больше ответов. Выберите день для подробностей.'));
    scrollCalendar();
    growth('words', 'Рост словарного запаса');
    caption('За 30 дней вы встретили новых знаков — ' + recent('signs', 30) +
      ', компонентов — ' + recent('parts', 30) + '. ' + (s.ms ? 'На 5 % самых затратных по времени карточек (с округлением вверх) пришлось ' + pct(s.top, s.ms) + ' времени занятий.' : ''));
  } else if (tab === 1) {
    const r = s.rates;
    metrics([['За 7 дней','7'], ['За 30 дней','30'], ['За 90 дней','90'], ['За всё время','all']].map(([name,key]) => {
      const [ok, n] = r[key] || [0,0];
      return [name, pct(ok, n), 'Успешно · ' + number(ok) + ' из ' + number(n)];
    }));
    caption('Успехом считается любой ответ, кроме «Снова», на плановом повторении. Этапы обучения и переучивания исключены. Среднее время любого ответа — ' +
      (data.answers ? duration(s.ms / data.answers) : '—') + '.');
    bars('Все ответы', ['Снова','Трудно','Хорошо','Легко'], s.grades);
    bars('Состояние карточек', ['Новые','В обучении','Молодые','Зрелые','Отложены или отключены'], f.states);
    list('Успешность по времени суток', ['00–06','06–12','12–18','18–24'].map((v,i) => [v + ' ч', ratio(r['h'+i])])
      .concat([['Интервал до 21 дня',ratio(r.young)],['От 21 дня',ratio(r.mature)]]), 'Местное время. Группы по интервалу до ответа.');
    bars('Интервалы повторения', ['До 7 дней','7–20 дней','21–59 дней','60–179 дней','От 180 дней'], f.intervals);
    list('Чаще всего «Снова» · топ-20', s.hard.map(([word,n,total]) => [word, number(n) + ' из ' + number(total)]));
    list('Больше всего времени · топ-20', s.slow.map(([word,ms]) => [word,duration(ms)]), 'Оба списка учитывают отдельные карточки с иероглифами.');
  } else if (tab === 2) {
    const words = Object.keys(data.vocab);
    metrics([
      ['Знаков', number(data.known), '+' + recent('signs',30) + ' за 30 дней'],
      ['Слов', number(words.length), '+' + recent('words',30) + ' за 30 дней'],
      ['Компонентов', number(data.items.length), '+' + recent('parts',30) + ' за 30 дней'],
      ['Слов на знак', data.known ? number(Math.round(10 * sum(words.map(w => new Set(w).size)) / data.known) / 10) : '—', 'Без повторов внутри слова']
    ]);
    growth('signs','Встреченные иероглифы');
    growth('parts','Открытые компоненты');
    const common = [...data.items].sort((a,b) => lengthOf(b.seen) - lengthOf(a.seen));
    list('Начертание и состав', [
      ['Среднее число черт', s.strokeCount ? number(Math.round(10*s.strokeSum/s.strokeCount)/10) : '—'],
      ['Знаков со схемами',number(s.strokeCount)],
      ['Максимум черт', s.longest?.join(' · ') || '—'],
      ['Самая частая часть', common.length ? common[0].x + ' · ' + lengthOf(common[0].seen) + ' зн.' : '—']
    ]);
    list('«Снова» по числу черт', ['1–5','6–10','11–15','16 и более'].map((v,i) => [v,ratio(s.complexity[i])]), 'Только карточки с одним знаком и известной схемой.');
    list('Компоненты с частыми «Снова»', common.filter(x => x.n >= 10 && x.again)
      .sort((a,b) => b.again/b.n - a.again/a.n).slice(0,10).map(x => [x.x,ratio([x.again,x.n])]),
      'От 10 ответов. Ошибка относится ко всей карточке. Один ответ может попадать в несколько групп.');
    list('Части в ещё не изученных знаках', s.useful, 'Число разных незнакомых знаков коллекции, содержащих эту часть. Включены вложенные части.');
    list('Похожие знаки', s.similar.map(group => [group.map(v => v[0]).join(' '),group.map(([c,n,t]) => c + ' ' + n + '/' + t).join(' · ')]),
      'Подборка похожих форм. Показаны «Снова» и все ответы по карточкам со знаком. Журнал не показывает, какие знаки вы перепутали.');
  } else {
    const due = f.due;
    metrics([
      ['Просрочено', number(f.late), 'До начала учебного дня'],
      ['Сегодня', number(due[0]), 'Без просроченных'],
      ['Завтра', number(due[1]), data.answers ? 'Около ' + duration(due[1] * s.ms / data.answers) : 'Нет оценки времени'],
      ['Следующие 7 дней', number(sum(due.slice(1,8))), 'За 30 дней · ' + number(sum(due.slice(1)))]
    ]);
    caption('Учебный день Anki — ' + day(f.start+'T12:00') + '. Показаны уже назначенные карточки без дневных лимитов, новых заданий и будущих переносов. Время рассчитано по одному среднему ответу на карточку.');
    chart('Расписание на 30 дней', due.slice(1).map((n,i) => [day(shift(f.start,i+1)+'T12:00').slice(0,5), n]), 'От завтрашнего дня. Высота столбца показывает число назначенных карточек.');
    const eta = (left, pace) => !left ? 'Достигнуто' : pace ? '≈ ' + day(shift(s.today, Math.ceil(30 * left / pace)) + 'T12:00') : 'Недостаточно данных';
    list('Новые карточки', [['Осталось',number(f.new.left)],['Начато за 30 дней',number(f.new.pace)],['Все начаты',eta(f.new.left,f.new.pace)]],
      'По всей коллекции при сохранении темпа за 30 календарных дней.');
    list('Цели по знакам', [1000,2000,3000].map(n => [number(n),n > data.chars ? 'Вне коллекции' : eta(Math.max(0,n-data.known),f.signs.pace)])
      .concat([['Все ' + number(data.chars),eta(f.signs.left,f.signs.pace)]]), 'Темп за 30 дней · ' + f.signs.pace + '. Считается первая встреча со знаком.');
  }
}
