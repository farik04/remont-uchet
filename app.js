'use strict';
/* Учёт ремонта — офлайн-приложение (PWA). Все данные хранятся в IndexedDB на устройстве. */
const APP_VERSION = '1.0.1';

/* ---------- утилиты ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const num = v => { if (v == null) return NaN; const s = String(v).replace(/[\s ]/g, '').replace(',', '.'); return s === '' ? NaN : parseFloat(s); };
const round2 = n => Math.round(n * 100) / 100;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}.${m}.${y.slice(2)}`; };
const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const fmtNum = n => (n == null || isNaN(n)) ? '' : nf.format(round2(n));
const money = n => fmtNum(n || 0) + (S.settings.currency ? ' ' + S.settings.currency : '');
const sumOf = arr => arr.reduce((s, i) => s + (i.sum || 0), 0);
const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c); };
const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ';
const ext = name => (String(name).split('.').pop() || '').slice(0, 5);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const ICONS = {
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>'
};

/* ---------- встроенные стикеры ---------- */
const STICKERS = [
  { g: 'Материалы', list: [['🧱', 'Кирпич'], ['🪨', 'Цемент'], ['⬛', 'Пеноблок / газоблок'], ['🏖️', 'Песок'], ['📦', 'Смесь (мешки)'], ['🪣', 'Шпаклёвка / штукатурка'], ['🧪', 'Грунтовка'], ['🥣', 'Клей'], ['🧴', 'Монтажная пена / герметик'], ['🎨', 'Краска'], ['🖼️', 'Обои'], ['⬜', 'Гипсокартон'], ['🪜', 'Профиль / уголки'], ['🟫', 'Ламинат'], ['🟧', 'Плитка / кафель'], ['🧽', 'Затирка'], ['🪵', 'Доски / брус / фанера'], ['🧶', 'Утеплитель'], ['💧', 'Гидроизоляция'], ['🩹', 'Сетка / лента'], ['🪟', 'Окна / подоконник'], ['🚪', 'Двери']] },
  { g: 'Крепёж и инструмент', list: [['🔩', 'Шурупы / саморезы'], ['📌', 'Гвозди'], ['🪝', 'Дюбели / анкеры'], ['🔨', 'Молоток'], ['🪛', 'Отвёртка / шуруповёрт'], ['🔧', 'Ключи'], ['🪚', 'Пила / болгарка'], ['⛏️', 'Перфоратор'], ['🧰', 'Инструмент'], ['📏', 'Рулетка'], ['📐', 'Уровень / правило'], ['🖌️', 'Кисти / валики'], ['⚙️', 'Диски / свёрла'], ['🧤', 'Перчатки / спецодежда'], ['🥽', 'Защита / очки']] },
  { g: 'Электрика', list: [['⚡', 'Электрика'], ['🪢', 'Кабель / провод'], ['🔌', 'Розетки / выключатели'], ['🎛️', 'Щиток / автоматы'], ['💡', 'Лампы'], ['🔦', 'Светильники / споты'], ['📡', 'Интернет / ТВ'], ['🔔', 'Звонок / домофон']] },
  { g: 'Сантехника и климат', list: [['🚰', 'Трубы / фитинги'], ['🚿', 'Душ / смеситель'], ['🛁', 'Ванна'], ['🚽', 'Унитаз / инсталляция'], ['🧼', 'Раковина'], ['🪠', 'Канализация'], ['💦', 'Водонагреватель'], ['🔥', 'Котёл / отопление'], ['♨️', 'Радиаторы'], ['🌡️', 'Тёплый пол'], ['❄️', 'Кондиционер'], ['🌀', 'Вентиляция']] },
  { g: 'Интерьер', list: [['🛋️', 'Мебель'], ['🛏️', 'Кровать'], ['🍳', 'Кухня'], ['🧺', 'Бытовая техника'], ['🪞', 'Зеркало'], ['🔑', 'Замки / ручки'], ['🪴', 'Декор'], ['🧯', 'Безопасность']] },
  { g: 'Мастера и работы', list: [['👷', 'Черновые работы'], ['👷‍♂️', 'Прораб / бригада'], ['👨‍🔧', 'Электрик'], ['🧑‍🔧', 'Сантехник'], ['🧑‍🎨', 'Маляр'], ['🧑‍🏭', 'Сварщик'], ['🏗️', 'Каменщик'], ['🧑‍🔬', 'Штукатур / выравнивание'], ['🧩', 'Плиточник'], ['🪚', 'Плотник'], ['💥', 'Демонтаж'], ['🧹', 'Уборка'], ['🛠️', 'Прочие работы'], ['🤝', 'Аванс / оплата']] },
  { g: 'Прочее', list: [['🚚', 'Доставка'], ['🏋️', 'Подъём / грузчики'], ['🗑️', 'Вывоз мусора'], ['🛒', 'Покупки'], ['🧾', 'Чек'], ['📄', 'Документы'], ['🚕', 'Транспорт'], ['🍽️', 'Еда бригаде'], ['💰', 'Прочие расходы'], ['🏠', 'Квартира'], ['🏡', 'Дом']] }
];

const KIND = { mat: 'Материалы', work: 'Мастера и работы', other: 'Прочее' };
const DEFAULT_CATS = [
  ['Цемент и смеси', '🪨', 'mat'], ['Кирпич и блоки', '🧱', 'mat'], ['Гипсокартон и профиль', '⬜', 'mat'],
  ['Шпаклёвка и штукатурка', '🪣', 'mat'], ['Краска и обои', '🎨', 'mat'], ['Пол: ламинат, плитка', '🟫', 'mat'],
  ['Крепёж', '🔩', 'mat'], ['Электрика (материалы)', '⚡', 'mat'], ['Сантехника (материалы)', '🚰', 'mat'],
  ['Двери и окна', '🚪', 'mat'], ['Инструмент', '🧰', 'mat'],
  ['Электрик', '👨‍🔧', 'work'], ['Сантехник', '🧑‍🔧', 'work'], ['Черновые работы', '👷', 'work'],
  ['Выравнивание стен', '🧑‍🔬', 'work'], ['Плиточник', '🧩', 'work'], ['Маляр', '🧑‍🎨', 'work'],
  ['Демонтаж', '💥', 'work'], ['Прочие работы', '🛠️', 'work'],
  ['Доставка и вывоз', '🚚', 'other'], ['Прочее', '📦', 'other']
];
const UNITS = ['шт', 'м²', 'м', 'м³', 'кг', 'т', 'мешок', 'л', 'упак', 'рулон', 'лист', 'компл', 'услуга', 'день', 'час'];
const CURRENCIES = ['₽', 'смн', '$', '€', '₸', 'сўм', '₴', 'Br', 'сом', ''];
const PALETTE = ['#F07B1D', '#007AFF', '#34C759', '#AF52DE', '#FF2D55', '#5AC8FA', '#FFCC00', '#A2845E', '#5856D6', '#30B0C7', '#FF9500', '#8E8E93'];

/* ---------- база данных ---------- */
let db;
const STORES = ['projects', 'items', 'categories', 'stickers', 'files', 'meta'];
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('remont-uchet', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) {
        const os = d.createObjectStore(s, { keyPath: 'id' });
        if (s === 'items') os.createIndex('projectId', 'projectId');
        if (s === 'files') os.createIndex('itemId', 'itemId');
      }
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const p2 = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const store = (s, mode = 'readonly') => db.transaction(s, mode).objectStore(s);
const DB = {
  all: s => p2(store(s).getAll()),
  get: (s, id) => p2(store(s).get(id)),
  put: (s, v) => p2(store(s, 'readwrite').put(v)),
  del: (s, id) => p2(store(s, 'readwrite').delete(id))
};

/* ---------- состояние ---------- */
const S = { projects: [], items: [], categories: [], stickers: [], settings: { currency: '₽' }, route: { name: 'projects' }, filter: null, search: '', tab: 'list' };
const catOf = i => S.categories.find(c => c.id === i.categoryId);
const catKey = i => catOf(i) ? i.categoryId : 'none';
const projItems = p => S.items.filter(i => i.projectId === p.id)
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0));

async function reload() {
  [S.projects, S.items, S.categories, S.stickers] = await Promise.all(['projects', 'items', 'categories', 'stickers'].map(DB.all));
  S.categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  S.stickers.sort((a, b) => (a.created || 0) - (b.created || 0));
}
async function saveSettings() { await DB.put('meta', { id: 'settings', v: S.settings }); }

/* ---------- иконки / стикеры ---------- */
function icon(ref, cls = 'ic') {
  if (ref && ref.startsWith('img:')) {
    const s = S.stickers.find(x => x.id === ref.slice(4));
    return s ? `<img class="${cls} ic-img" src="${s.data}" alt="">` : `<span class="${cls}">📦</span>`;
  }
  return `<span class="${cls}">${esc(ref || '📦')}</span>`;
}
const stickerRef = s => s.kind === 'img' ? 'img:' + s.id : s.data;

/* ---------- роутинг ---------- */
function parseRoute() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (p[0] === 'p' && p[1]) S.route = { name: 'project', id: p[1] };
  else if (p[0] === 'settings') S.route = { name: 'settings' };
  else S.route = { name: 'projects' };
}
const go = h => { if (location.hash === h) { parseRoute(); render(); } else location.hash = h; };
function openProject(id) { S.filter = null; S.search = ''; S.tab = 'list'; go('#/p/' + id); }
const curProject = () => S.route.name === 'project' ? S.projects.find(p => p.id === S.route.id) : null;

/* ---------- отрисовка экранов ---------- */
function render() {
  const app = $('#app');
  const r = S.route;
  if (r.name === 'project') {
    const p = curProject();
    if (!p) { go('#/'); return; }
    app.innerHTML = viewProject(p);
    if (S.tab === 'list') renderList(p);
    else $('#totalbar').innerHTML = `<span>Итого расходов</span><b>${money(sumOf(projItems(p)))}</b>`;
  } else if (r.name === 'settings') {
    app.innerHTML = viewSettings();
    afterSettings();
  } else {
    app.innerHTML = viewProjects();
  }
}

function installHint() {
  if (isStandalone() || localStorage.getItem('hideHint')) return '';
  return `<div class="hint"><b>📲 Установите как приложение</b>
    <p>${isIOS
      ? `В Safari нажмите <b>«Поделиться»</b> ${ICONS.share} → <b>«На экран „Домой“»</b>. Появится иконка, приложение откроется на весь экран и будет работать без интернета.`
      : 'Откройте меню браузера → «Установить приложение» или «Добавить на главный экран».'}</p>
    <p class="muted small">Установите сразу: записи, сделанные в Safari, не переносятся в установленное приложение.</p>
    <button class="link" data-act="hideHint" style="font-size:15px">Скрыть</button></div>`;
}

function viewProjects() {
  const ps = [...S.projects].sort((a, b) => (b.created || 0) - (a.created || 0));
  return `<header class="bar"><div class="bar-side"></div><h1>Мои ремонты</h1>
    <div class="bar-side right"><button class="icon-btn" data-act="settings" aria-label="Настройки">${ICONS.gear}</button></div></header>
  <main class="content">
    ${installHint()}
    ${ps.length ? `<div class="grand"><span>Всего по всем объектам</span><b>${money(sumOf(S.items))}</b></div>` : ''}
    ${ps.length ? ps.map(projCard).join('') : `<div class="empty"><div class="empty-ic">🏗️</div><p><b>Пока нет проектов</b></p><p class="muted">Нажмите «＋», чтобы добавить квартиру или дом</p></div>`}
  </main>
  <button class="fab" data-act="newProject" aria-label="Новый проект">＋</button>`;
}

function projCard(p) {
  const items = S.items.filter(i => i.projectId === p.id);
  const total = sumOf(items);
  const meta = [p.rooms ? `${p.rooms}-комн.` : '', p.area ? `${fmtNum(p.area)} м²` : '', `${items.length} ${plural(items.length, 'запись', 'записи', 'записей')}`].filter(Boolean).join(' · ');
  const budget = p.budget > 0 ? `<div class="progress ${total > p.budget ? 'over' : ''}"><i style="width:${Math.min(100, total / p.budget * 100)}%"></i></div>` : '';
  return `<button class="card proj" data-act="openProject" data-id="${p.id}">
    <div class="proj-ic">${icon(p.icon || '🏠')}</div>
    <div class="proj-main"><div class="proj-name">${esc(p.name)}</div><div class="muted small">${meta}</div>${budget}</div>
    <div class="proj-sum">${money(total)}</div></button>`;
}

function viewProject(p) {
  const info = [p.rooms ? `${p.rooms}-комн.` : '', p.area ? `${fmtNum(p.area)} м²` : ''].filter(Boolean).join(' · ');
  return `<header class="bar"><div class="bar-side"><button class="back" data-act="home">‹ Проекты</button></div>
    <h1>${esc(p.name)}${info ? `<div class="muted" style="font-size:12px;font-weight:400">${info}</div>` : ''}</h1>
    <div class="bar-side right"><button class="icon-btn" data-act="projectMenu" aria-label="Меню проекта">${ICONS.dots}</button></div></header>
  <div class="seg"><button class="${S.tab === 'list' ? 'on' : ''}" data-act="tab" data-tab="list">Расходы</button><button class="${S.tab === 'sum' ? 'on' : ''}" data-act="tab" data-tab="sum">Итоги</button></div>
  <main class="content with-total">${S.tab === 'list' ? projListHTML(p) : projSummaryHTML(p)}</main>
  ${S.tab === 'list' ? `<button class="fab above-total" data-act="newItem" aria-label="Добавить расход">＋</button>` : ''}
  <div class="totalbar" id="totalbar"></div>`;
}

function projListHTML(p) {
  const all = projItems(p);
  if (!all.length) return '<div id="list"></div>';
  const used = [...new Set(all.map(catKey))];
  const ordered = S.categories.filter(c => used.includes(c.id)).map(c => [c.id, c.name, c.icon]);
  if (used.includes('none')) ordered.push(['none', 'Без категории', '❔']);
  const chips = ordered.length > 1 ? `<div class="chips">${chip(null, 'Все', '')}${ordered.map(([id, n, ic]) => chip(id, n, ic)).join('')}</div>` : '';
  return `<div class="search"><input type="search" id="q" placeholder="🔍 Поиск: цемент, электрик…" value="${esc(S.search)}" autocomplete="off"></div>${chips}<div id="list"></div>`;
}
const chip = (id, name, ic) => `<button class="chip ${S.filter === id ? 'on' : ''}" data-act="filter" data-id="${id ?? ''}">${ic ? icon(ic, 'ic chip-ic') : ''}${esc(name)}</button>`;

function filteredItems(p) {
  let it = projItems(p);
  if (S.filter) it = it.filter(i => catKey(i) === S.filter);
  const q = S.search.trim().toLowerCase();
  if (q) it = it.filter(i => [i.name, i.comment, catOf(i)?.name].some(t => (t || '').toLowerCase().includes(q)));
  return it;
}

function renderList(p) {
  const el = $('#list'); if (!el) return;
  const it = filteredItems(p);
  if (!projItems(p).length) {
    el.innerHTML = `<div class="empty"><div class="empty-ic">🧾</div><p><b>Расходов пока нет</b></p><p class="muted">Нажмите «＋», чтобы записать покупку материалов или оплату мастеру</p></div>`;
  } else if (!it.length) {
    el.innerHTML = `<div class="empty small"><p class="muted">Ничего не найдено</p></div>`;
  } else {
    el.innerHTML = `<div class="table"><div class="thead"><span></span><span>Наименование</span><span class="r">Кол-во</span><span class="r">Сумма</span></div>${it.map(rowHTML).join('')}</div>`;
  }
  const partial = S.filter || S.search.trim();
  $('#totalbar').innerHTML = `<span>${partial ? 'Итого по отбору' : 'Итого расходов'} · ${it.length}</span><b>${money(sumOf(it))}</b>`;
}

function rowHTML(i) {
  const c = catOf(i);
  const nFiles = (i.files || []).length;
  const badges = [nFiles ? `📎${nFiles}` : '', i.comment ? '💬' : ''].filter(Boolean).join(' ');
  const qty = i.qty ? `${fmtNum(i.qty)}<small> ${esc(i.unit || '')}</small>${i.price ? `<div class="sub">× ${fmtNum(i.price)}</div>` : ''}` : '<span class="muted">—</span>';
  return `<button class="tr" data-act="editItem" data-id="${i.id}">
    <div class="td-ic">${icon(i.icon || c?.icon || '📦')}</div>
    <div style="min-width:0"><div class="nm">${esc(i.name || 'Без названия')}</div>
      <div class="sub">${[fmtDate(i.date), c ? esc(c.name) : ''].filter(Boolean).join(' · ')}${badges ? ` <span class="badges">${badges}</span>` : ''}</div></div>
    <div class="td-qty r">${qty}</div>
    <div class="td-sum r">${fmtNum(i.sum || 0)}</div></button>`;
}

function projSummaryHTML(p) {
  const it = projItems(p);
  if (!it.length) return `<div class="empty"><div class="empty-ic">📊</div><p class="muted">Итоги появятся, когда вы добавите расходы</p></div>`;
  const total = sumOf(it);
  const by = new Map();
  it.forEach(i => { const k = catKey(i); const o = by.get(k) || { sum: 0, n: 0 }; o.sum += i.sum || 0; o.n++; by.set(k, o); });
  const rows = [...by.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const kinds = { mat: 0, work: 0, other: 0 };
  it.forEach(i => { kinds[catOf(i)?.kind || 'other'] += i.sum || 0; });
  let acc = 0;
  const segs = total > 0 ? rows.map(([, o], ix) => {
    const pct = o.sum / total * 100;
    const s = `<circle r="15.915" cx="21" cy="21" fill="none" stroke="${PALETTE[ix % PALETTE.length]}" stroke-width="6" stroke-dasharray="${pct} ${100 - pct}" stroke-dashoffset="${25 - acc}"/>`;
    acc += pct; return s;
  }).join('') : '';
  const over = p.budget > 0 && total > p.budget;
  const budget = p.budget > 0 ? `<div class="card pad"><div class="kv"><span>Бюджет</span><b>${money(p.budget)}</b></div>
    <div class="progress big ${over ? 'over' : ''}"><i style="width:${Math.min(100, total / p.budget * 100)}%"></i></div>
    <div class="kv"><span>${over ? 'Перерасход' : 'Осталось'}</span><b class="${over ? 'danger' : 'ok'}">${money(Math.abs(p.budget - total))}</b></div></div>` : '';
  const files = it.reduce((s, i) => s + (i.files || []).length, 0);
  return `<div class="card donut-card"><svg viewBox="0 0 42 42" class="donut"><circle r="15.915" cx="21" cy="21" fill="none" stroke="var(--chip)" stroke-width="6"/>${segs}</svg>
      <div class="donut-c"><small>Всего потрачено</small><b>${money(total)}</b><small>${it.length} ${plural(it.length, 'запись', 'записи', 'записей')}</small></div></div>
    ${budget}
    <div class="card pad">
      <div class="kv"><span>🧱 Материалы</span><b>${money(kinds.mat)}</b></div>
      <div class="kv"><span>👷 Мастера и работы</span><b>${money(kinds.work)}</b></div>
      ${kinds.other ? `<div class="kv"><span>📦 Прочее</span><b>${money(kinds.other)}</b></div>` : ''}
      ${p.area > 0 ? `<div class="kv"><span>📐 На 1 м²</span><b>${money(total / p.area)}</b></div>` : ''}
      ${files ? `<div class="kv"><span>📎 Прикреплено файлов</span><b>${files}</b></div>` : ''}
    </div>
    <div class="sec-title">По категориям</div>
    <div class="group">${rows.map(([k, o], ix) => {
      const c = S.categories.find(x => x.id === k);
      const pct = total ? o.sum / total * 100 : 0;
      const col = PALETTE[ix % PALETTE.length];
      return `<button class="g-row cat-sum" data-act="catDrill" data-id="${k}"><span class="dot" style="background:${col}"></span>${icon(c ? c.icon : '❔')}
        <span class="grow"><span class="nm">${esc(c ? c.name : 'Без категории')}</span><span class="bar-mini"><i style="width:${pct}%;background:${col}"></i></span></span>
        <span class="r"><b>${fmtNum(o.sum)}</b><small class="muted">${pct.toFixed(pct < 10 ? 1 : 0)}%</small></span></button>`;
    }).join('')}</div>`;
}

function viewSettings() {
  return `<header class="bar"><div class="bar-side"><button class="back" data-act="home">‹ Назад</button></div><h1>Настройки</h1><div class="bar-side right"></div></header>
  <main class="content">
    <div class="sec-title">Валюта</div>
    <div class="group"><div class="g-row"><span class="grow">Знак валюты</span>
      <select id="cur" class="mini-select">${CURRENCIES.map(c => `<option value="${esc(c)}" ${c === S.settings.currency ? 'selected' : ''}>${c || 'без знака'}</option>`).join('')}</select></div></div>
    <div class="sec-title">Категории</div>
    ${['mat', 'work', 'other'].map(k => {
      const cs = S.categories.filter(c => (c.kind || 'other') === k);
      return `<div class="sub-title">${KIND[k]}</div><div class="group">${cs.map(c => `<button class="g-row" data-act="editCat" data-id="${c.id}">${icon(c.icon)}<span class="grow">${esc(c.name)}</span><span class="chev">›</span></button>`).join('') || '<div class="g-row muted">Нет категорий</div>'}</div>`;
    }).join('')}
    <button class="btn-sec wide" data-act="addCat">＋ Добавить категорию</button>
    <div class="sec-title">Стикеры</div>
    <div class="group"><button class="g-row" data-act="manageStickers"><span class="ic">🖼️</span><span class="grow">Мои стикеры (${S.stickers.length})</span><span class="chev">›</span></button></div>
    <div class="sec-title">Данные</div>
    <div class="group">
      <button class="g-row" data-act="backup"><span class="ic">💾</span><span class="grow">Сохранить резервную копию</span></button>
      <label class="g-row"><span class="ic">📥</span><span class="grow">Восстановить из копии</span><input type="file" class="vh" id="restore"></label>
    </div>
    <p class="note">Все данные хранятся только на этом телефоне, интернет не нужен. Время от времени сохраняйте резервную копию в «Файлы» или iCloud Drive — так записи не потеряются при смене телефона.</p>
    <p class="note" id="storage-info"></p>
    <p class="note center">Учёт ремонта · версия ${APP_VERSION}</p>
  </main>`;
}

function afterSettings() {
  $('#cur').onchange = async e => { S.settings.currency = e.target.value; await saveSettings(); toast('Сохранено'); };
  $('#restore').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restoreBackup(f); };
  if (navigator.storage?.estimate) navigator.storage.estimate().then(est => {
    const el = $('#storage-info'); if (el && est.usage != null) el.textContent = `Занято на телефоне: ${fmtSize(est.usage)}`;
  }).catch(() => {});
}

/* ---------- действия на экранах ---------- */
const APP_ACTS = {
  settings: () => go('#/settings'),
  home: () => go('#/'),
  hideHint: () => { localStorage.setItem('hideHint', '1'); render(); },
  newProject: () => openProjectForm(null),
  openProject: el => openProject(el.dataset.id),
  tab: el => { S.tab = el.dataset.tab; render(); window.scrollTo(0, 0); },
  filter: el => { S.filter = el.dataset.id || null; const p = curProject(); $$('.chip').forEach(c => c.classList.toggle('on', (c.dataset.id || null) === S.filter)); renderList(p); },
  newItem: () => openItemForm(curProject().id, null),
  editItem: el => { const it = S.items.find(i => i.id === el.dataset.id); if (it) openItemForm(it.projectId, it); },
  catDrill: el => { S.filter = el.dataset.id; S.search = ''; S.tab = 'list'; render(); window.scrollTo(0, 0); },
  projectMenu: () => {
    const p = curProject();
    actionSheet(p.name, [
      { label: '✏️ Изменить проект', fn: () => openProjectForm(p) },
      { label: '📊 Выгрузить в Excel (CSV)', fn: () => exportCSV(p) },
      { label: '🗑 Удалить проект', danger: true, fn: () => deleteProject(p) }
    ]);
  },
  editCat: el => openCatForm(S.categories.find(c => c.id === el.dataset.id)),
  addCat: () => openCatForm(null),
  manageStickers: () => openStickerPicker(null, { title: 'Мои стикеры' }),
  backup: () => makeBackup()
};

function bindActs(root, map) {
  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || !root.contains(el)) return;
    const fn = map[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
}

/* ---------- модальные окна ---------- */
function openModal(html, cls = '') {
  const m = document.createElement('div');
  m.className = 'modal ' + cls;
  m.innerHTML = `<div class="sheet">${html}</div>`;
  $('#modals').appendChild(m);
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('show')));
  return m;
}
function closeModal(m) {
  if (!m || m._closing) return;
  m._closing = true;
  m.classList.remove('show');
  m._onClose && m._onClose();
  setTimeout(() => { m.remove(); if (!$('#modals').children.length) document.body.classList.remove('modal-open'); }, 260);
}
function actionSheet(title, buttons) {
  const m = openModal(`<div class="as">${title ? `<div class="as-title">${esc(title)}</div>` : ''}${buttons.map((b, i) => `<button class="as-btn ${b.danger ? 'danger' : ''}" data-act="b" data-i="${i}">${b.label}</button>`).join('')}</div>
    <button class="as-btn as-cancel" data-act="close">Отмена</button>`, 'bottom');
  bindActs(m, { b: el => { closeModal(m); buttons[+el.dataset.i].fn(); }, close: () => closeModal(m) });
  m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('sheet')) closeModal(m); });
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

/* ---------- проект ---------- */
function openProjectForm(p) {
  const isNew = !p;
  const f = p ? { ...p } : { id: uid(), name: '', icon: '🏠', rooms: 2, area: null, budget: null, created: Date.now() };
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>${isNew ? 'Новый проект' : 'Проект'}</b><button class="link strong" data-act="save">${isNew ? 'Создать' : 'Готово'}</button></div>
    <div class="sheet-body">
      <button class="sticker-btn big" data-act="icon" id="pf-icon">${icon(f.icon)}</button>
      <div class="fld"><label>Адрес или название</label><input id="pf-name" placeholder="Напр.: ЖК Солнечный, кв. 12" autocomplete="off"></div>
      <div class="fld"><label>Количество комнат</label>
        <div class="stepper"><button data-act="minus">−</button><input id="pf-rooms" inputmode="numeric" pattern="[0-9]*"><button data-act="plus">＋</button></div></div>
      <div class="row2">
        <div class="fld"><label>Площадь, м² (необяз.)</label><input id="pf-area" inputmode="decimal" placeholder="54"></div>
        <div class="fld"><label>Бюджет (необяз.)</label><input id="pf-budget" inputmode="decimal" placeholder="0"></div>
      </div>
      <p class="note" style="margin:0 4px">Бюджет нужен, чтобы видеть, сколько осталось и нет ли перерасхода.</p>
    </div>`, 'full');
  $('#pf-name', m).value = f.name;
  $('#pf-rooms', m).value = f.rooms ?? '';
  $('#pf-area', m).value = f.area ?? '';
  $('#pf-budget', m).value = f.budget ?? '';
  const rooms = $('#pf-rooms', m);
  bindActs(m, {
    cancel: () => closeModal(m),
    minus: () => { rooms.value = Math.max(0, (parseInt(rooms.value) || 0) - 1); },
    plus: () => { rooms.value = (parseInt(rooms.value) || 0) + 1; },
    icon: () => openStickerPicker((ref) => { f.icon = ref; $('#pf-icon', m).innerHTML = icon(ref); }),
    save: async () => {
      f.name = $('#pf-name', m).value.trim();
      if (!f.name) { toast('Введите адрес или название'); $('#pf-name', m).focus(); return; }
      const r = parseInt(rooms.value); f.rooms = isNaN(r) ? null : r;
      const a = num($('#pf-area', m).value); f.area = isNaN(a) ? null : a;
      const b = num($('#pf-budget', m).value); f.budget = isNaN(b) ? null : b;
      await DB.put('projects', f);
      await reload();
      closeModal(m);
      if (isNew) openProject(f.id); else render();
    }
  });
  if (isNew) setTimeout(() => $('#pf-name', m).focus(), 300);
}

async function deleteProject(p) {
  const its = S.items.filter(i => i.projectId === p.id);
  if (!confirm(`Удалить «${p.name}» и все записи (${its.length}) вместе с чеками и файлами? Это нельзя отменить.`)) return;
  for (const i of its) { for (const fid of i.files || []) await DB.del('files', fid); await DB.del('items', i.id); }
  await DB.del('projects', p.id);
  await reload();
  go('#/');
  toast('Проект удалён');
}

/* ---------- запись расхода ---------- */
async function openItemForm(pid, item) {
  const isNew = !item;
  const f = item ? { ...item, files: [...(item.files || [])] } : {
    id: uid(), projectId: pid, name: '', icon: '', categoryId: (S.filter && S.filter !== 'none') ? S.filter : '',
    qty: null, unit: 'шт', price: null, sum: null, date: today(), comment: '', files: [], created: Date.now()
  };
  let atts = [];
  if (f.files.length) atts = (await Promise.all(f.files.map(id => DB.get('files', id)))).filter(Boolean);
  const removed = [];
  const urls = [];
  const names = [...new Set(S.items.map(i => i.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));

  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>${isNew ? 'Новый расход' : 'Запись'}</b><button class="link strong" data-act="save">Готово</button></div>
    <div class="sheet-body">
      <div class="name-row">
        <button class="sticker-btn" data-act="pickIcon" id="f-icon" aria-label="Выбрать стикер"></button>
        <div class="fld grow"><label>Наименование</label><input id="f-name" list="f-names" placeholder="Цемент М500, ламинат, электрик…" autocomplete="off"></div>
      </div>
      <datalist id="f-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="row-qty">
        <div class="fld"><label>Количество</label><input id="f-qty" inputmode="decimal" placeholder="0"></div>
        <div class="fld"><label>Ед. изм.</label><select id="f-unit">${UNITS.map(u => `<option>${u}</option>`).join('')}</select></div>
      </div>
      <div class="row2">
        <div class="fld"><label>Цена за ед.</label><input id="f-price" inputmode="decimal" placeholder="0"></div>
        <div class="fld"><label>Сумма${S.settings.currency ? ', ' + esc(S.settings.currency) : ''}</label><input id="f-sum" class="sum-in" inputmode="decimal" placeholder="0"></div>
      </div>
      <div class="fld"><span class="lbl">Категория</span><div class="cat-grid" id="f-cats"></div></div>
      <div class="fld"><label>Дата</label><input type="date" id="f-date"></div>
      <div class="fld"><label>Комментарий</label><textarea id="f-comment" rows="3" placeholder="Где купили, кто делал, гарантия, номер накладной…"></textarea></div>
      <div class="fld"><span class="lbl">Чеки, накладные, фото, документы</span>
        <div class="att-btns">
          <label class="btn-sec">📷 Фото<input type="file" accept="image/*" multiple class="vh" id="f-photo"></label>
          <label class="btn-sec">📎 Файл<input type="file" multiple class="vh" id="f-file"></label>
        </div>
        <div class="atts" id="f-atts"></div></div>
      ${!isNew ? '<button class="btn-danger" data-act="del">Удалить запись</button>' : ''}
    </div>`, 'full');
  m._onClose = () => urls.forEach(u => URL.revokeObjectURL(u));

  const q = $('#f-qty', m), pr = $('#f-price', m), sm = $('#f-sum', m), nm = $('#f-name', m);
  nm.value = f.name; q.value = f.qty ?? ''; pr.value = f.price ?? ''; sm.value = f.sum ?? '';
  $('#f-date', m).value = f.date || today(); $('#f-comment', m).value = f.comment || '';
  const unitSel = $('#f-unit', m);
  if (f.unit && !UNITS.includes(f.unit)) unitSel.insertAdjacentHTML('beforeend', `<option>${esc(f.unit)}</option>`);
  unitSel.value = f.unit || 'шт';

  const drawIcon = () => { $('#f-icon', m).innerHTML = f.icon ? icon(f.icon) : '<span class="ic" style="font-size:22px;color:var(--accent)">＋</span>'; };
  const drawCats = () => {
    let html = '';
    for (const k of ['mat', 'work', 'other']) {
      const cs = S.categories.filter(c => (c.kind || 'other') === k);
      if (!cs.length) continue;
      html += `<div class="cat-kind">${KIND[k]}</div>` + cs.map(c => `<button class="cat ${f.categoryId === c.id ? 'on' : ''}" data-act="cat" data-id="${c.id}">${icon(c.icon)}${esc(c.name)}</button>`).join('');
    }
    html += `<div class="cat-kind"></div><button class="cat add" data-act="newCat">＋ Своя категория</button>`;
    $('#f-cats', m).innerHTML = html;
  };
  const fileEmoji = a => /pdf/i.test(a.type) || /\.pdf$/i.test(a.name) ? '📕' : /sheet|excel|csv/i.test(a.type) || /\.(xlsx?|csv|numbers)$/i.test(a.name) ? '📗' : /word|document/i.test(a.type) || /\.(docx?|pages|rtf)$/i.test(a.name) ? '📘' : '📄';
  const urlOf = a => { if (!a._url) { a._url = URL.createObjectURL(new Blob([a.data], { type: a.type })); urls.push(a._url); } return a._url; };
  const drawAtts = () => {
    $('#f-atts', m).innerHTML = atts.map((a, ix) => `<div class="att" data-act="viewAtt" data-ix="${ix}">
      ${a.type.startsWith('image/') ? `<img src="${urlOf(a)}" alt="">` : `<div class="att-file">${fileEmoji(a)}<span>${esc(ext(a.name))}</span></div>`}
      <div class="att-name">${esc(a.name)}</div><button class="att-x" data-act="rmAtt" data-ix="${ix}" aria-label="Убрать">×</button></div>`).join('');
  };
  drawIcon(); drawCats(); drawAtts();

  // расчёт: кол-во × цена = сумма
  const recalc = () => { const a = num(q.value), b = num(pr.value); if (!isNaN(a) && !isNaN(b)) sm.value = round2(a * b); };
  q.addEventListener('input', recalc);
  pr.addEventListener('input', recalc);
  sm.addEventListener('input', () => { const a = num(q.value), s = num(sm.value); if (!isNaN(a) && a > 0 && !isNaN(s)) pr.value = round2(s / a); });

  // подсказка по прошлым покупкам с таким же названием
  nm.addEventListener('change', () => {
    const prev = S.items.filter(i => i.name === nm.value.trim() && i.id !== f.id).sort((a, b) => (b.created || 0) - (a.created || 0))[0];
    if (!prev) return;
    if (!f.icon && prev.icon) { f.icon = prev.icon; drawIcon(); }
    if (!f.categoryId && prev.categoryId) { f.categoryId = prev.categoryId; drawCats(); }
    if (prev.unit) unitSel.value = prev.unit;
    if (!pr.value && prev.price) { pr.value = prev.price; recalc(); }
  });

  const addFiles = async (list, fromPhoto) => {
    for (const file of list) {
      let type = file.type || guessType(file.name);
      let name = file.name || `фото-${Date.now()}.jpg`;
      let data = null;
      if (type.startsWith('image/') && (fromPhoto || file.size > 1.5e6)) {
        const c = await compressImage(file);
        if (c) { data = c; type = 'image/jpeg'; name = name.replace(/\.(heic|heif|png|jpe?g|webp)$/i, '') + '.jpg'; }
      }
      if (!data) data = await file.arrayBuffer();
      atts.push({ id: uid(), itemId: f.id, name, type, size: data.byteLength, data, created: Date.now(), _new: true });
    }
    drawAtts();
  };
  $('#f-photo', m).onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFiles(l, true); };
  $('#f-file', m).onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFiles(l, false); };

  bindActs(m, {
    cancel: () => closeModal(m),
    pickIcon: () => openStickerPicker((ref, label) => {
      f.icon = ref; drawIcon();
      if (!nm.value.trim() && label) nm.value = label;
      if (!f.categoryId) { const c = S.categories.find(c => c.icon === ref); if (c) { f.categoryId = c.id; drawCats(); } }
    }),
    cat: el => { f.categoryId = f.categoryId === el.dataset.id ? '' : el.dataset.id; drawCats(); },
    newCat: () => openCatForm(null, c => { f.categoryId = c.id; drawCats(); }),
    viewAtt: el => openViewer(atts[+el.dataset.ix], urlOf(atts[+el.dataset.ix])),
    rmAtt: el => {
      const a = atts[+el.dataset.ix];
      if (!confirm(`Убрать «${a.name}»?`)) return;
      atts.splice(+el.dataset.ix, 1);
      if (!a._new) removed.push(a.id);
      drawAtts();
    },
    del: async () => {
      if (!confirm('Удалить эту запись вместе с прикреплёнными файлами?')) return;
      for (const id of item.files || []) await DB.del('files', id);
      await DB.del('items', item.id);
      await reload(); closeModal(m); render(); toast('Запись удалена');
    },
    save: async () => {
      f.name = nm.value.trim();
      if (!f.name) { toast('Введите наименование'); nm.focus(); return; }
      const qv = num(q.value), pv = num(pr.value); let sv = num(sm.value);
      f.qty = isNaN(qv) ? null : qv;
      f.price = isNaN(pv) ? null : pv;
      if (isNaN(sv) && f.qty != null && f.price != null) sv = round2(f.qty * f.price);
      f.sum = isNaN(sv) ? 0 : sv;
      f.unit = unitSel.value;
      f.date = $('#f-date', m).value || today();
      f.comment = $('#f-comment', m).value.trim();
      try {
        for (const a of atts) if (a._new) await DB.put('files', { id: a.id, itemId: f.id, name: a.name, type: a.type, size: a.size, data: a.data, created: a.created });
        for (const id of removed) await DB.del('files', id);
        f.files = atts.map(a => a.id);
        f.updated = Date.now();
        await DB.put('items', f);
      } catch (err) {
        alert('Не удалось сохранить: ' + (err && err.message || err) + '\nВозможно, на телефоне мало места.');
        return;
      }
      await reload(); closeModal(m); render();
      toast(isNew ? 'Добавлено' : 'Сохранено');
    }
  });
  if (isNew) setTimeout(() => nm.focus(), 300);
}

function guessType(name) {
  const e = ext(name).toLowerCase();
  return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', csv: 'text/csv', txt: 'text/plain' })[e] || 'application/octet-stream';
}

function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = e => { URL.revokeObjectURL(url); rej(e); };
    img.src = url;
  });
}
async function compressImage(file, max = 2400, q = 0.85) {
  try {
    const img = await loadImage(file);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (!blob) return null;
    if (blob.size >= file.size && /jpe?g/i.test(file.type)) return null;
    return await blob.arrayBuffer();
  } catch { return null; }
}

/* ---------- просмотр вложения ---------- */
function openViewer(a, url) {
  const isImg = a.type.startsWith('image/');
  const m = openModal(`<div class="viewer-head"><button class="link" data-act="close">Закрыть</button><span class="small" style="opacity:.7">${esc(fmtSize(a.size || a.data.byteLength))}</span></div>
    <div class="viewer-body">${isImg ? `<img src="${url}" alt="">` : `<div class="viewer-file"><div class="big">📄</div><p>${esc(a.name)}</p><p class="small">Нажмите «Открыть / сохранить», чтобы посмотреть файл в нужной программе (Файлы, Excel, Word, PDF) или переслать его.</p></div>`}</div>
    <div class="viewer-foot"><button data-act="share">${ICONS.share.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px"')} Открыть / сохранить</button></div>`, 'viewer');
  bindActs(m, { close: () => closeModal(m), share: () => shareFile(new File([a.data], a.name, { type: a.type })) });
}

async function shareFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { /* отмена */ }
    return;
  }
  const url = URL.createObjectURL(file);
  const l = document.createElement('a');
  l.href = url; l.download = file.name;
  document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- категории ---------- */
function openCatForm(cat, onSaved) {
  const isNew = !cat;
  const f = cat ? { ...cat } : { id: uid(), name: '', icon: '📦', kind: 'mat', order: (S.categories.reduce((m, c) => Math.max(m, c.order || 0), 0) + 1) };
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>${isNew ? 'Новая категория' : 'Категория'}</b><button class="link strong" data-act="save">Готово</button></div>
    <div class="sheet-body">
      <button class="sticker-btn big" data-act="icon" id="cf-icon">${icon(f.icon)}</button>
      <div class="fld"><label>Название</label><input id="cf-name" placeholder="Напр.: Натяжные потолки" autocomplete="off"></div>
      <div class="fld"><span class="lbl">Тип</span><div class="seg" style="margin:0" id="cf-kind">${Object.entries(KIND).map(([k, v]) => `<button data-act="kind" data-k="${k}" class="${f.kind === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      ${!isNew ? '<button class="btn-danger" data-act="del">Удалить категорию</button><p class="note">Записи из удалённой категории останутся, но будут «Без категории».</p>' : ''}
    </div>`, 'full');
  $('#cf-name', m).value = f.name;
  bindActs(m, {
    cancel: () => closeModal(m),
    icon: () => openStickerPicker((ref, label) => { f.icon = ref; $('#cf-icon', m).innerHTML = icon(ref); if (!$('#cf-name', m).value.trim() && label) $('#cf-name', m).value = label; }),
    kind: el => { f.kind = el.dataset.k; $$('#cf-kind button', m).forEach(b => b.classList.toggle('on', b.dataset.k === f.kind)); },
    del: async () => {
      if (!confirm(`Удалить категорию «${f.name}»?`)) return;
      await DB.del('categories', f.id); await reload(); closeModal(m); render();
    },
    save: async () => {
      f.name = $('#cf-name', m).value.trim();
      if (!f.name) { toast('Введите название'); return; }
      await DB.put('categories', f); await reload(); closeModal(m);
      if (onSaved) onSaved(f); else render();
    }
  });
  if (isNew) setTimeout(() => $('#cf-name', m).focus(), 300);
}

/* ---------- выбор стикера ---------- */
function openStickerPicker(onPick, { title = 'Выберите стикер' } = {}) {
  let edit = false;
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="close">Закрыть</button><b>${esc(title)}</b><button class="link" data-act="toggleEdit" id="sp-edit">Изменить</button></div>
    <div class="sp-search"><input type="search" id="sp-q" placeholder="🔍 Найти: ламинат, кабель, плитка…" autocomplete="off"></div>
    <div class="sheet-body" id="sp-body"></div>`, 'full');
  const body = $('#sp-body', m);
  const cell = (ref, label, sid) => `<button class="sp-cell" data-act="pick" data-ref="${esc(ref)}" data-label="${esc(label)}" ${sid ? `data-sid="${sid}"` : ''}>${icon(ref)}<span>${esc(label)}</span>${sid && edit ? '<i class="sp-x">×</i>' : ''}</button>`;
  const draw = () => {
    body.innerHTML = `<div class="sp-group"><div class="sp-title">Мои стикеры</div><div class="sp-grid">
        ${S.stickers.map(s => cell(stickerRef(s), s.label || '', s.id)).join('')}
        <button class="sp-cell add" data-act="addEmoji"><b>😀</b><span>+ Эмодзи</span></button>
        <label class="sp-cell add"><b>🖼️</b><span>+ Картинка из фото / файлов</span><input type="file" accept="image/*" class="vh" id="sp-img"></label>
      </div></div>` +
      STICKERS.map(g => `<div class="sp-group"><div class="sp-title">${g.g}</div><div class="sp-grid">${g.list.map(([e, l]) => cell(e, l)).join('')}</div></div>`).join('');
    $('#sp-img', m).onchange = async e => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      const data = await imageToSticker(file);
      if (!data) { toast('Не удалось прочитать картинку'); return; }
      openCustomStickerForm({ kind: 'img', data }, draw);
    };
    filter();
  };
  const filter = () => {
    const qq = $('#sp-q', m).value.trim().toLowerCase();
    $$('.sp-cell', body).forEach(c => { if (c.dataset.act === 'pick') c.classList.toggle('hide', !!qq && !(c.dataset.label || '').toLowerCase().includes(qq)); });
    $$('.sp-group', body).forEach(g => { g.style.display = qq && !$$('.sp-cell[data-act=pick]:not(.hide)', g).length ? 'none' : ''; });
  };
  $('#sp-q', m).addEventListener('input', filter);
  bindActs(m, {
    close: () => closeModal(m),
    toggleEdit: () => { edit = !edit; $('#sp-edit', m).textContent = edit ? 'Готово' : 'Изменить'; draw(); },
    addEmoji: () => openCustomStickerForm({ kind: 'emoji', data: '' }, draw),
    pick: async el => {
      const sid = el.dataset.sid;
      if (edit) {
        if (!sid) return;
        if (!confirm('Удалить этот стикер?')) return;
        await DB.del('stickers', sid); await reload(); draw(); return;
      }
      if (!onPick) return;
      closeModal(m);
      onPick(el.dataset.ref, el.dataset.label);
    }
  });
  draw();
}

function openCustomStickerForm(s, onDone) {
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>Свой стикер</b><button class="link strong" data-act="save">Добавить</button></div>
    <div class="sheet-body">
      ${s.kind === 'img'
        ? `<div style="text-align:center;margin-bottom:14px"><img src="${s.data}" style="width:96px;height:96px;object-fit:contain;background:var(--card);border-radius:16px;padding:8px"></div>`
        : `<div class="fld"><label>Эмодзи (на клавиатуре нажмите 🌐 или 😀)</label><input id="cs-emoji" style="font-size:40px;text-align:center" maxlength="16" autocomplete="off"></div>`}
      <div class="fld"><label>Подпись</label><input id="cs-label" placeholder="Напр.: Наливной пол" autocomplete="off"></div>
    </div>`, 'full');
  bindActs(m, {
    cancel: () => closeModal(m),
    save: async () => {
      let data = s.data;
      if (s.kind === 'emoji') {
        data = $('#cs-emoji', m).value.trim();
        if (!data) { toast('Вставьте эмодзи'); return; }
        data = [...data].slice(0, 8).join('');
      }
      await DB.put('stickers', { id: uid(), kind: s.kind, data, label: $('#cs-label', m).value.trim(), created: Date.now() });
      await reload(); closeModal(m); onDone && onDone(); toast('Стикер добавлен');
    }
  });
  setTimeout(() => ($('#cs-emoji', m) || $('#cs-label', m)).focus(), 300);
}

async function imageToSticker(file, size = 160) {
  try {
    const img = await loadImage(file);
    const k = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } catch { return null; }
}

/* ---------- экспорт / резервная копия ---------- */
function safeName(s) { return String(s).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'проект'; }

function exportCSV(p) {
  const its = projItems(p).slice().reverse();
  const n = v => v == null || v === '' ? '' : String(round2(v)).replace('.', ',');
  const rows = [['Дата', 'Наименование', 'Категория', 'Тип', 'Количество', 'Ед.', 'Цена за ед.', 'Сумма', 'Комментарий', 'Вложений']];
  its.forEach(i => { const c = catOf(i); rows.push([fmtDate(i.date), i.name, c?.name || '', KIND[c?.kind || 'other'], n(i.qty), i.unit || '', n(i.price), n(i.sum || 0), i.comment || '', (i.files || []).length || '']); });
  rows.push([]);
  rows.push(['', 'ИТОГО', '', '', '', '', '', n(sumOf(its)), S.settings.currency, '']);
  const csv = '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';')).join('\r\n');
  shareFile(new File([csv], safeName(p.name) + '.csv', { type: 'text/csv' }));
}

function bufToDataURL(buf, type) {
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(new Blob([buf], { type: type || 'application/octet-stream' })); });
}

async function makeBackup() {
  toast('Готовлю копию…');
  const files = await DB.all('files');
  const head = { app: 'remont-uchet', format: 1, version: APP_VERSION, exported: new Date().toISOString(), settings: S.settings, projects: S.projects, items: S.items, categories: S.categories, stickers: S.stickers };
  const parts = [JSON.stringify(head).slice(0, -1), ',"files":['];
  for (let i = 0; i < files.length; i++) {
    const { data, ...meta } = files[i];
    meta.data = await bufToDataURL(data, meta.type);
    parts.push((i ? ',' : '') + JSON.stringify(meta));
  }
  parts.push(']}');
  const d = today();
  await shareFile(new File(parts, `remont-backup-${d}.json`, { type: 'application/json' }));
}

async function restoreBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { alert('Это не файл резервной копии.'); return; }
  if (!data || data.app !== 'remont-uchet') { alert('Это не файл резервной копии «Учёт ремонта».'); return; }
  if (!confirm(`Восстановить из копии от ${(data.exported || '').slice(0, 10)}?\nПроектов: ${(data.projects || []).length}, записей: ${(data.items || []).length}.\nСовпадающие записи будут заменены, остальные сохранятся.`)) return;
  try {
    for (const k of ['projects', 'items', 'categories', 'stickers']) for (const v of data[k] || []) await DB.put(k, v);
    for (const fm of data.files || []) {
      const buf = await (await fetch(fm.data)).arrayBuffer();
      await DB.put('files', { ...fm, data: buf });
    }
    if (data.settings) { S.settings = Object.assign(S.settings, data.settings); await saveSettings(); }
    await DB.put('meta', { id: 'seeded', v: 1 });
  } catch (e) { alert('Ошибка восстановления: ' + (e.message || e)); }
  await reload(); render(); toast('Данные восстановлены');
}

/* ---------- запуск ---------- */
async function init() {
  try { db = await openDB(); }
  catch (e) { $('#app').innerHTML = `<div class="empty"><div class="empty-ic">⚠️</div><p>Не удалось открыть хранилище.</p><p class="muted">${esc(e && e.message)}</p></div>`; return; }
  if (!(await DB.get('meta', 'seeded'))) {
    let i = 0;
    for (const [name, ic, kind] of DEFAULT_CATS) await DB.put('categories', { id: uid() + i, name, icon: ic, kind, order: i++ });
    await DB.put('meta', { id: 'seeded', v: 1 });
  }
  const st = await DB.get('meta', 'settings');
  if (st) Object.assign(S.settings, st.v);
  await reload();

  bindActs($('#app'), APP_ACTS);
  $('#app').addEventListener('input', e => {
    if (e.target.id === 'q') { S.search = e.target.value; renderList(curProject()); }
  });
  window.addEventListener('hashchange', () => { parseRoute(); render(); window.scrollTo(0, 0); });
  parseRoute(); render();

  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !$('#modals').children.length) location.reload();
    });
  }
}
init();
