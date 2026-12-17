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

const titles = {map: 'Карта иероглифов', stats: 'Статистика', anki: 'AnkiWeb', about: 'О разборе'};
let page = 'map', data, version = '', direct = false;
const positions = {};
const dialog = one('dialog');
history.scrollRestoration = 'manual';
function displayPage() {
  const needsData = !data && (page === 'map' || page === 'stats');
  $('welcome').hidden = !needsData;
  for (const id of Object.keys(titles)) $(id).hidden = needsData || id !== page;
  one('h1').textContent = titles[page];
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
  $('date').textContent = 'Копия от ' + data.date;
  $('copy').textContent = 'Локальная копия от ' + data.date + ' · Карточек — ' + number(data.cards);
  bar('signs', data.known, data.chars);
  bar('cards', data.studied, data.cards - data.skipped);
  renderStats();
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

function show() {
  const q = $('search').value.trim().toLowerCase();
  const key = [a => lengthOf(a.seen), a => a.first, a => a.again][$('order').selectedIndex];
  const items = (direct ? data.direct : data).items.filter(a =>
    !q || a.x.includes(q) || a.meaning.toLowerCase().includes(q) ||
    a.py.toLowerCase().includes(q) || a.words.some(w => w.includes(q))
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

let timer, request = 0;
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
  $('refresh').onclick = $('sync').onclick = () => update('sync');
  $('local').onclick = () => update('local');
  $('login').onsubmit = e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    e.target.elements.password.value = '';
    update('sync', values);
  };
  update();
}
