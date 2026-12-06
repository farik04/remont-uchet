'use strict';
/* Учёт ремонта — офлайн-приложение (PWA). Все данные хранятся в IndexedDB на устройстве. */
const APP_VERSION = '1.9.0';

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
  { g: 'Мастера и работы', list: [['👷', 'Черновые работы'], ['👷‍♂️', 'Прораб / бригада'], ['👨‍🔧', 'Электрик'], ['🧑‍🔧', 'Сантехник'], ['🧑‍🎨', 'Маляр'], ['🧑‍🏭', 'Сварщик'], ['🏗️', 'Каменщик'], ['🧑‍🔬', 'Штукатур / выравнивание стен'], ['📏', 'Стяжка пола'], ['🫗', 'Наливной пол'], ['💧', 'Гидроизоляция'], ['⬜', 'Монтаж ГКЛ'], ['🔥', 'Отопление'], ['❄️', 'Кондиционеры / вентиляция'], ['🪣', 'Шпаклёвка'], ['🖼️', 'Поклейка обоев'], ['🔲', 'Потолки'], ['🧩', 'Плиточник'], ['🟫', 'Укладка ламината'], ['🪚', 'Плотник'], ['💥', 'Демонтаж'], ['🧹', 'Уборка'], ['🛠️', 'Прочие работы'], ['🤝', 'Аванс / оплата']] },
  { g: 'Прочее', list: [['🚚', 'Доставка'], ['🏋️', 'Подъём / грузчики'], ['🗑️', 'Вывоз мусора'], ['🛒', 'Покупки'], ['🧾', 'Чек'], ['📄', 'Документы'], ['🚕', 'Транспорт'], ['🍽️', 'Еда бригаде'], ['💰', 'Прочие расходы'], ['🏠', 'Квартира'], ['🏡', 'Дом']] }
];

// Разделы (группы категорий). Пользователь может добавлять, переименовывать и удалять свои.
const DEFAULT_SECTIONS = [
  { id: 'mat', name: 'Материалы', icon: '🧱' }, { id: 'rough', name: 'Черновые работы', icon: '👷' },
  { id: 'eng', name: 'Инженерные работы', icon: '⚡' }, { id: 'finish', name: 'Чистовые работы', icon: '🎨' },
  { id: 'other', name: 'Прочее', icon: '📦' }
];
const DEFAULT_KIND = Object.fromEntries(DEFAULT_SECTIONS.map(x => [x.id, x.name]));
const secIds = () => S.sections.map(x => x.id);
const secOf = id => S.sections.find(x => x.id === id);
const secName = id => secOf(id)?.name || 'Прочее';
const secIcon = id => secOf(id)?.icon || '📦';
const kindOf = c => (c && secOf(c.kind)) ? c.kind : 'other';
const catsChanged = () => document.dispatchEvent(new Event('catsChanged'));
const saveSections = async () => { await DB.put('meta', { id: 'sections', v: S.sections }); catsChanged(); };
async function loadSections() {
  const r = await DB.get('meta', 'sections');
  S.sections = r?.v?.length ? r.v : DEFAULT_SECTIONS.map(x => ({ ...x }));
  if (!secOf('other')) S.sections.push({ ...DEFAULT_SECTIONS[4] });
  if (!r) await saveSections();
}
const DEFAULT_CATS = [
  ['Цемент и смеси', '🪨', 'mat'], ['Кирпич и блоки', '🧱', 'mat'], ['Гипсокартон и профиль', '⬜', 'mat'],
  ['Шпаклёвка и штукатурка', '🪣', 'mat'], ['Краска и обои', '🎨', 'mat'], ['Пол: ламинат, плитка', '🟫', 'mat'],
  ['Крепёж', '🔩', 'mat'], ['Электрика (материалы)', '⚡', 'mat'], ['Сантехника (материалы)', '🚰', 'mat'],
  ['Двери и окна', '🚪', 'mat'], ['Инструмент', '🧰', 'mat'],
  // Черновые работы — подготовка «коробки»
  ['Демонтаж', '💥', 'rough'],
  ['Кладка стен и перегородок (каменщик)', '🏗️', 'rough'],
  ['Штукатурка — выравнивание стен (штукатур)', '🧑‍🔬', 'rough'],
  ['Стяжка пола', '📏', 'rough'],
  ['Наливной пол', '🫗', 'rough'],
  ['Гидроизоляция', '💧', 'rough'],
  ['Монтаж гипсокартона (ГКЛ)', '⬜', 'rough'],
  // Инженерные системы
  ['Электромонтаж (электрик)', '👨‍🔧', 'eng'],
  ['Сантехмонтаж (сантехник)', '🧑‍🔧', 'eng'],
  ['Отопление и тёплый пол', '🔥', 'eng'],
  ['Вентиляция и кондиционеры', '❄️', 'eng'],
  ['Сварочные работы (сварщик)', '🧑‍🏭', 'eng'],
  // Чистовая отделка
  ['Шпаклёвка стен и потолков', '🪣', 'finish'],
  ['Малярные работы (покраска)', '🧑‍🎨', 'finish'],
  ['Поклейка обоев', '🖼️', 'finish'],
  ['Плиточные работы (плиточник)', '🧩', 'finish'],
  ['Укладка ламината и напольных покрытий', '🟫', 'finish'],
  ['Потолки (натяжные, ГКЛ)', '🔲', 'finish'],
  ['Установка дверей', '🚪', 'finish'],
  ['Окна, откосы, подоконники', '🪟', 'finish'],
  ['Сборка мебели и кухни', '🛋️', 'finish'],
  // Прочее
  ['Прочие работы', '🛠️', 'other'], ['Уборка', '🧹', 'other'],
  ['Доставка и вывоз', '🚚', 'other'], ['Прочее', '📦', 'other']
];
// Переименование категорий из версии 1.0 (старое имя → новое имя, тип)
const CAT_MIGRATE = {
  'Электрик': ['Электромонтаж (электрик)', 'eng'], 'Сантехник': ['Сантехмонтаж (сантехник)', 'eng'],
  'Выравнивание стен': ['Штукатурка — выравнивание стен (штукатур)', 'rough'],
  'Плиточник': ['Плиточные работы (плиточник)', 'finish'], 'Маляр': ['Малярные работы (покраска)', 'finish'],
  'Демонтаж': ['Демонтаж', 'rough'], 'Прочие работы': ['Прочие работы', 'other'], 'Черновые работы': [null, 'rough']
};
async function migrateCategories() {
  const ver = (await DB.get('meta', 'catsVer'))?.v || 1;
  if (ver >= 2) return;
  const cats = await DB.all('categories');
  const items = await DB.all('items');
  for (const c of cats) {
    const m = CAT_MIGRATE[c.name];
    if (c.name === 'Черновые работы' && !items.some(i => i.categoryId === c.id)) { await DB.del('categories', c.id); continue; }
    if (m) { if (m[0]) c.name = m[0]; c.kind = m[1]; }
    else if (!DEFAULT_KIND[c.kind]) c.kind = 'other';
    await DB.put('categories', c);
  }
  const left = (await DB.all('categories'));
  const names = new Set(left.map(c => c.name));
  const orderOf = n => DEFAULT_CATS.findIndex(d => d[0] === n);
  for (const c of left) { const o = orderOf(c.name); c.order = o >= 0 ? o : 100 + (c.order || 0); await DB.put('categories', c); }
  let k = 0;
  for (const [name, ic, kind] of DEFAULT_CATS) if (!names.has(name)) await DB.put('categories', { id: uid() + (k++), name, icon: ic, kind, order: orderOf(name) });
  await DB.put('meta', { id: 'catsVer', v: 2 });
}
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
const S = { projects: [], items: [], categories: [], stickers: [], settings: { currency: '₽' }, sections: [], route: { name: 'projects' }, filter: null, search: '', tab: 'list' };
const catOf = i => S.categories.find(c => c.id === i.categoryId);
const catKey = i => catOf(i) ? i.categoryId : 'none';
const projItems = p => S.items.filter(i => i.projectId === p.id)
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0));

async function reload() {
  [S.projects, S.items, S.categories, S.stickers] = await Promise.all(['projects', 'items', 'categories', 'stickers'].map(DB.all));
  S.categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  S.stickers.sort((a, b) => (a.created || 0) - (b.created || 0));
  catsChanged();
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
    else $('#totalbar').innerHTML = `<span>${S.period.mode === 'all' ? 'Итого расходов' : 'Итого за период'}</span><b>${money(sumOf(periodItems(p)))}</b>`;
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

/* ---------- периоды (день / неделя / месяц / год / период) ---------- */
const PERIODS = [['all', 'Всё'], ['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год'], ['range', 'Период']];
const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const pad2 = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
S.period = Object.assign({ mode: 'all', anchor: today(), from: null, to: null }, JSON.parse(localStorage.getItem('period') || '{}'), { anchor: today() });
const savePeriod = () => localStorage.setItem('period', JSON.stringify({ mode: S.period.mode, from: S.period.from, to: S.period.to }));

function periodRange() {
  const P = S.period, a = fromISO(P.anchor);
  switch (P.mode) {
    case 'day': return [P.anchor, P.anchor];
    case 'week': { const s = new Date(a); s.setDate(a.getDate() - (a.getDay() + 6) % 7); const e = new Date(s); e.setDate(s.getDate() + 6); return [toISO(s), toISO(e)]; }
    case 'month': return [toISO(new Date(a.getFullYear(), a.getMonth(), 1)), toISO(new Date(a.getFullYear(), a.getMonth() + 1, 0))];
    case 'year': return [`${a.getFullYear()}-01-01`, `${a.getFullYear()}-12-31`];
    case 'range': return [P.from || '0000-01-01', P.to || '9999-12-31'];
    default: return null;
  }
}
const inPeriod = i => { const r = periodRange(); return !r || ((i.date || '') >= r[0] && (i.date || '') <= r[1]); };

function periodLabel() {
  const P = S.period, a = fromISO(P.anchor), y = new Date().getFullYear();
  const yr = d => d.getFullYear() !== y ? ' ' + d.getFullYear() : '';
  switch (P.mode) {
    case 'day': {
      const yest = new Date(); yest.setDate(yest.getDate() - 1);
      const base = `${a.getDate()} ${MONTHS_GEN[a.getMonth()]}${yr(a)} (${WD[a.getDay()]})`;
      return P.anchor === today() ? 'Сегодня, ' + base : P.anchor === toISO(yest) ? 'Вчера, ' + base : base;
    }
    case 'week': {
      const [s, e] = periodRange().map(fromISO);
      return s.getMonth() === e.getMonth() ? `${s.getDate()} – ${e.getDate()} ${MONTHS_GEN[e.getMonth()]}${yr(e)}`
        : `${s.getDate()} ${MONTHS_GEN[s.getMonth()]} – ${e.getDate()} ${MONTHS_GEN[e.getMonth()]}${yr(e)}`;
    }
    case 'month': return `${MONTHS[a.getMonth()]} ${a.getFullYear()}`;
    case 'year': return String(a.getFullYear());
    case 'range': return `${P.from ? fmtDate(P.from) : '…'} – ${P.to ? fmtDate(P.to) : '…'}`;
    default: return 'За всё время';
  }
}
function emptyPeriodText() {
  const P = S.period;
  if (P.mode === 'day' && P.anchor === today()) return 'Сегодня расходов не было';
  return { day: 'В этот день расходов не было', week: 'На этой неделе расходов не было', month: 'В этом месяце расходов не было', year: 'В этом году расходов не было' }[P.mode] || 'За этот период расходов не было';
}
function shiftPeriod(dir) {
  const P = S.period;
  if (P.mode === 'all') return false;
  if (P.mode === 'range') {
    if (!P.from || !P.to) return false;
    const f = fromISO(P.from), t = fromISO(P.to), days = Math.round((t - f) / 864e5) + 1;
    f.setDate(f.getDate() + dir * days); t.setDate(t.getDate() + dir * days);
    P.from = toISO(f); P.to = toISO(t); savePeriod(); return true;
  }
  const a = fromISO(P.anchor);
  if (P.mode === 'day') a.setDate(a.getDate() + dir);
  else if (P.mode === 'week') a.setDate(a.getDate() + 7 * dir);
  else if (P.mode === 'month') { a.setDate(1); a.setMonth(a.getMonth() + dir); }
  else a.setFullYear(a.getFullYear() + dir);
  P.anchor = toISO(a); return true;
}
function doShift(dir) {
  if (!shiftPeriod(dir)) return;
  render();
  const mc = $('#pmain'); if (mc) { mc.classList.remove('slide-l', 'slide-r'); void mc.offsetWidth; mc.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
}

function periodBarHTML() {
  const P = S.period;
  let lbl = `<span>${esc(periodLabel())}</span>`;
  if (P.mode === 'day' || P.mode === 'week') lbl += `<input type="date" class="pick-over" id="per-date" value="${P.anchor}" aria-label="Выбрать дату">`;
  else if (P.mode === 'month') lbl += `<input type="month" class="pick-over" id="per-month" value="${P.anchor.slice(0, 7)}" aria-label="Выбрать месяц">`;
  else lbl = `<button data-act="perPick">${esc(periodLabel())}</button>`;
  return `<div class="per card"><div class="per-tabs">${PERIODS.map(([k, l]) => `<button class="${P.mode === k ? 'on' : ''}" data-act="perMode" data-m="${k}">${l}</button>`).join('')}</div>
    ${P.mode === 'all' ? '' : `<div class="per-nav"><button class="per-arr" data-act="perShift" data-d="-1" aria-label="Назад">‹</button><div class="per-lbl">${lbl}</div><button class="per-arr" data-act="perShift" data-d="1" aria-label="Вперёд">›</button></div>`}</div>`;
}

function openRangeForm(prevMode) {
  const P = S.period;
  const r = periodRange() || [today(), today()];
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>Период</b><button class="link strong" data-act="ok">Готово</button></div>
    <div class="sheet-body">
      <div class="row2"><div class="fld"><label>С</label><input type="date" id="rg-from"></div><div class="fld"><label>По</label><input type="date" id="rg-to"></div></div>
      <span class="lbl">Быстрый выбор</span>
      <div class="cat-grid">${[['7', 'Последние 7 дней'], ['30', 'Последние 30 дней'], ['90', 'Последние 3 месяца'], ['prevm', 'Прошлый месяц']].map(([k, l]) => `<button class="cat" data-act="quick" data-k="${k}">${l}</button>`).join('')}</div>
    </div>`, 'full');
  const f = $('#rg-from', m), t = $('#rg-to', m);
  f.value = P.from || (r[0] > '0000-01-01' ? r[0] : today()); t.value = P.to || (r[1] < '9999-12-31' ? r[1] : today());
  const apply = (from, to) => {
    if (from && to && from > to) [from, to] = [to, from];
    P.mode = 'range'; P.from = from || null; P.to = to || null; savePeriod(); closeModal(m); render();
  };
  bindActs(m, {
    cancel: () => { if (prevMode) { P.mode = prevMode; savePeriod(); render(); } closeModal(m); },
    ok: () => apply(f.value, t.value),
    quick: el => {
      const d = new Date(), k = el.dataset.k;
      if (k === 'prevm') return apply(toISO(new Date(d.getFullYear(), d.getMonth() - 1, 1)), toISO(new Date(d.getFullYear(), d.getMonth(), 0)));
      const s = new Date(); s.setDate(s.getDate() - (+k - 1)); apply(toISO(s), toISO(d));
    }
  });
}
function pickYear() {
  const ys = new Set([new Date().getFullYear(), fromISO(S.period.anchor).getFullYear()]);
  S.items.forEach(i => i.date && ys.add(+i.date.slice(0, 4)));
  actionSheet('Год', [...ys].sort((a, b) => b - a).map(y => ({ label: String(y), fn: () => { S.period.anchor = `${y}-${S.period.anchor.slice(5)}`; render(); } })));
}

function onPeriodInput(e) {
  if (e.target.id === 'per-date' && e.target.value) { S.period.anchor = e.target.value; render(); }
  if (e.target.id === 'per-month' && e.target.value) { S.period.anchor = e.target.value + '-01'; render(); }
}

/* ---------- экран проекта ---------- */
const periodItems = p => projItems(p).filter(inPeriod);

function viewProject(p) {
  const info = [p.rooms ? `${p.rooms}-комн.` : '', p.area ? `${fmtNum(p.area)} м²` : ''].filter(Boolean).join(' · ');
  return `<header class="bar"><div class="bar-side"><button class="back" data-act="home">‹ Проекты</button></div>
    <h1>${esc(p.name)}${info ? `<div class="muted" style="font-size:12px;font-weight:400">${info}</div>` : ''}</h1>
    <div class="bar-side right"><button class="icon-btn" data-act="projectMenu" aria-label="Меню проекта">${ICONS.dots}</button></div></header>
  <div class="seg"><button class="${S.tab === 'list' ? 'on' : ''}" data-act="tab" data-tab="list">Расходы</button><button class="${S.tab === 'sum' ? 'on' : ''}" data-act="tab" data-tab="sum">Итоги</button></div>
  <main class="content with-total">${periodBarHTML()}<div id="pmain">${S.tab === 'list' ? projListHTML(p) : projSummaryHTML(p)}</div></main>
  <button class="fab above-total" data-act="newItem" aria-label="Добавить расход">＋</button>
  <div class="totalbar" id="totalbar"></div>`;
}

function projListHTML(p) {
  const all = periodItems(p);
  if (!all.length) return '<div id="list"></div>';
  const used = [...new Set(all.map(catKey))];
  if (S.filter && !used.includes(S.filter)) used.push(S.filter);
  const ordered = S.categories.filter(c => used.includes(c.id)).map(c => [c.id, c.name, c.icon]);
  if (used.includes('none')) ordered.push(['none', 'Без категории', '❔']);
  const chips = ordered.length > 1 || S.filter ? `<div class="chips">${chip(null, 'Все', '')}${ordered.map(([id, n, ic]) => chip(id, n, ic)).join('')}</div>` : '';
  return `<div class="search"><input type="search" id="q" placeholder="🔍 Поиск: цемент, электрик…" value="${esc(S.search)}" autocomplete="off"></div>${chips}<div id="list"></div>`;
}
const chip = (id, name, ic) => `<button class="chip ${S.filter === id ? 'on' : ''}" data-act="filter" data-id="${id ?? ''}">${ic ? icon(ic, 'ic chip-ic') : ''}${esc(name)}</button>`;

function filteredItems(p) {
  let it = periodItems(p);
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
  } else if (!periodItems(p).length) {
    el.innerHTML = `<div class="empty"><div class="empty-ic">🗓️</div><p class="muted">${emptyPeriodText()}</p><p class="muted small">Листайте влево-вправо, чтобы сменить ${S.period.mode === 'range' ? 'период' : PERIODS.find(x => x[0] === S.period.mode)[1].toLowerCase()}</p></div>`;
  } else if (!it.length) {
    el.innerHTML = `<div class="empty small"><p class="muted">Ничего не найдено</p></div>`;
  } else {
    el.innerHTML = `<div class="table"><div class="thead"><span></span><span>Наименование</span><span class="r">Кол-во</span><span class="r">Сумма</span></div>${it.map(rowHTML).join('')}</div>`;
  }
  const lbl = S.filter || S.search.trim() ? 'Итого по отбору' : S.period.mode === 'all' ? 'Итого расходов' : 'Итого за период';
  $('#totalbar').innerHTML = `<span>${lbl} · ${it.length}</span><b>${money(sumOf(it))}</b>`;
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
  const all = projItems(p);
  if (!all.length) return `<div class="empty"><div class="empty-ic">📊</div><p class="muted">Итоги появятся, когда вы добавите расходы</p></div>`;
  const it = periodItems(p);
  const total = sumOf(it);
  if (!it.length) return `<div class="card donut-card"><svg viewBox="0 0 42 42" class="donut"><circle r="15.915" cx="21" cy="21" fill="none" stroke="var(--chip)" stroke-width="7"/></svg>
    <div class="donut-info"><span class="di-empty">${emptyPeriodText()}</span></div></div>`;
  const by = new Map();
  it.forEach(i => { const k = catKey(i); const o = by.get(k) || { sum: 0, n: 0 }; o.sum += i.sum || 0; o.n++; by.set(k, o); });
  const rows = [...by.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const gap = rows.length > 1 ? 0.6 : 0;
  let acc = 0;
  const segs = total > 0 ? rows.map(([, o], ix) => {
    const pct = o.sum / total * 100, len = Math.max(pct - gap, 0.15);
    const s = `<circle r="15.915" cx="21" cy="21" fill="none" stroke="${PALETTE[ix % PALETTE.length]}" stroke-width="7" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${25 - acc}"/>`;
    acc += pct; return s;
  }).join('') : '';
  const kinds = Object.fromEntries(secIds().map(k => [k, 0]));
  it.forEach(i => { kinds[kindOf(catOf(i))] += i.sum || 0; });
  const pctTxt = v => { const x = total ? v / total * 100 : 0; return (x > 0 && x < 1 ? '<1' : Math.round(x)) + '%'; };
  // бюджет — по всему проекту, не по периоду
  const allTotal = sumOf(all), over = p.budget > 0 && allTotal > p.budget;
  const budget = p.budget > 0 ? `<div class="card pad"><div class="kv"><span>Бюджет проекта</span><b>${money(p.budget)}</b></div>
    <div class="progress big ${over ? 'over' : ''}"><i style="width:${Math.min(100, allTotal / p.budget * 100)}%"></i></div>
    <div class="kv"><span>Потрачено всего</span><b>${money(allTotal)}</b></div>
    <div class="kv"><span>${over ? 'Перерасход' : 'Осталось'}</span><b class="${over ? 'danger' : 'ok'}">${money(Math.abs(p.budget - allTotal))}</b></div></div>` : '';
  const files = it.reduce((s, i) => s + (i.files || []).length, 0);
  const spentLbl = { all: 'Всего потрачено', day: 'Потрачено за день', week: 'Потрачено за неделю', month: 'Потрачено за месяц', year: 'Потрачено за год' }[S.period.mode] || 'Потрачено за период';
  return `<div class="card donut-card"><svg viewBox="0 0 42 42" class="donut">${segs}</svg>
      <div class="donut-info">
        <span class="di-lbl">${spentLbl}</span><b class="di-total">${money(total)}</b>
        ${p.area > 0 ? `<span class="di-lbl">За 1 м²</span><b class="di-m2">${money(Math.round(total / p.area))}</b>` : ''}
        <span class="di-cnt">${it.length} ${plural(it.length, 'запись', 'записи', 'записей')}</span>
      </div></div>
    ${p.area > 0 ? '' : `<button class="area-hint" data-act="editProject">📐 Укажите площадь квартиры — приложение посчитает цену за 1 м²</button>`}
    ${rows.map(([k, o], ix) => {
      const c = S.categories.find(x => x.id === k);
      const col = PALETTE[ix % PALETTE.length];
      return `<button class="cs-row" data-act="catDrill" data-id="${k}">
        <span class="cs-ic" style="background:${col}26;box-shadow:inset 0 0 0 2px ${col}">${icon(c ? c.icon : '❔')}</span>
        <span class="grow"><span class="nm">${esc(c ? c.name : 'Без категории')}</span><span class="sub"><b class="cs-pct">${pctTxt(o.sum)}</b> · ${o.n} ${plural(o.n, 'запись', 'записи', 'записей')}</span></span>
        <span class="cs-sum">${money(o.sum)}</span></button>`;
    }).join('')}
    <div class="sec-title">По разделам</div>
    <div class="card pad">
      ${secIds().filter(k => it.some(i => kindOf(catOf(i)) === k)).map(k => `<button class="kv kv-btn" data-act="secDrill" data-id="${k}"><span>${icon(secIcon(k))} ${esc(secName(k))}</span><span class="kv-r"><span class="muted small">${pctTxt(kinds[k])}</span>&nbsp; <b>${money(kinds[k])}</b><span class="chev">›</span></span></button>`).join('')}
      ${p.area > 0 ? `<div class="kv"><span>📐 Площадь</span><b>${fmtNum(p.area)} м²</b></div>` : ''}
      ${files ? `<div class="kv"><span>📎 Прикреплено файлов</span><b>${files}</b></div>` : ''}
    </div>
    ${budget}`;
}

function catsSectionsHTML() {
  return `    <div class="sec-title">Разделы</div>
    <div class="group">${S.sections.map(x => {
      const n = S.categories.filter(c => kindOf(c) === x.id).length;
      return `<button class="g-row" data-act="editSec" data-id="${x.id}">${icon(x.icon)}<span class="grow">${esc(x.name)}</span><span class="muted small">${n}</span><span class="chev">›</span></button>`;
    }).join('')}</div>
    <button class="btn-sec wide" data-act="addSec">＋ Добавить раздел</button>
    <div class="sec-title">Категории</div>
    ${secIds().map(k => {
      const cs = S.categories.filter(c => kindOf(c) === k);
      return `<div class="sub-title">${icon(secIcon(k), 'ic sub-ic')} ${esc(secName(k))}</div><div class="group">${cs.map(c => `<button class="g-row" data-act="editCat" data-id="${c.id}">${icon(c.icon)}<span class="grow">${esc(c.name)}</span><span class="chev">›</span></button>`).join('') || '<div class="g-row muted">Нет категорий</div>'}</div>`;
    }).join('')}
    <button class="btn-sec wide" data-act="addCat">＋ Добавить категорию</button>
`;
}

function viewSettings() {
  return `<header class="bar"><div class="bar-side"><button class="back" data-act="home">‹ Назад</button></div><h1>Настройки</h1><div class="bar-side right"></div></header>
  <main class="content">
    <div class="sec-title">Валюта</div>
    <div class="group"><div class="g-row"><span class="grow">Знак валюты</span>
      <select id="cur" class="mini-select">${CURRENCIES.map(c => `<option value="${esc(c)}" ${c === S.settings.currency ? 'selected' : ''}>${c || 'без знака'}</option>`).join('')}</select></div></div>
    ${catsSectionsHTML()}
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
  perMode: el => {
    const m = el.dataset.m, prev = S.period.mode;
    if (m === 'range') { S.period.mode = 'range'; savePeriod(); render(); openRangeForm(prev === 'range' ? null : prev); return; }
    S.period.mode = m; if (m !== prev) S.period.anchor = today(); savePeriod(); render();
  },
  perShift: el => doShift(+el.dataset.d),
  perPick: () => S.period.mode === 'year' ? pickYear() : openRangeForm(null),
  secDrill: el => openSectionItems(curProject(), el.dataset.id),
  catDrill: el => { S.filter = el.dataset.id; S.search = ''; S.tab = 'list'; render(); window.scrollTo(0, 0); },
  projectMenu: async () => {
    const p = curProject();
    const nPlans = (await planFiles(p.id)).length, nDesign = (await designFiles(p.id)).length;
    actionSheet(p.name, [
      { label: `📐 Чертёжный план${nPlans ? ` (${nPlans})` : ''}`, fn: () => openPlans(p) },
      { label: `🛋 Дизайн-проект${nDesign ? ` (${nDesign})` : ''}`, fn: () => openDesign(p) },
      { label: '✏️ Изменить проект', fn: () => openProjectForm(p) },
      { label: '🗂 Категории и разделы', fn: () => openCatsManager() },
      { label: '📊 Выгрузить в Excel (CSV)', fn: () => exportCSV(p) },
      { label: '🗑 Удалить проект', danger: true, fn: () => deleteProject(p) }
    ]);
  },
  editCat: el => openCatForm(S.categories.find(c => c.id === el.dataset.id)),
  addCat: () => openCatForm(null),
  editSec: el => openSectionForm(secOf(el.dataset.id)),
  addSec: () => openSectionForm(null),
  editProject: () => openProjectForm(curProject()),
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
  for (const pf of [...await planFiles(p.id), ...await designFiles(p.id)]) await DB.del('files', pf.id);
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
    qty: null, unit: 'шт', price: null, sum: null, date: S.period.mode === 'day' ? S.period.anchor : today(), comment: '', files: [], created: Date.now()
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
      <div class="fld"><span class="lbl">Категория</span><div class="catg" id="f-cats"></div></div>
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
  const catGrid = setupCatGrid($('#f-cats', m), {
    selected: f.categoryId,
    onSelect: id => { f.categoryId = id; },
    onNew: () => openCatForm(null, c => { f.categoryId = c.id; catGrid.select(c.id); })
  });
  const drawCats = () => catGrid.select(f.categoryId);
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
  const pdf = !isImg && isPdf(a);
  const zoomable = isImg || pdf;
  const m = openModal(`<div class="viewer-head"><button class="link" data-act="close">Закрыть</button><span class="small" style="opacity:.7">${esc(fmtSize(a.size || a.data.byteLength))}</span></div>
    <div class="viewer-body${pdf ? ' pdf' : ''}">${isImg ? `<img class="zoom-el" src="${url}" alt="">`
      : pdf ? `<div class="zoom-el pdf-pages"><div class="pdf-loading">Открываю PDF…</div></div>`
      : `<div class="viewer-file"><div class="big">📄</div><p>${esc(a.name)}</p><p class="small">Нажмите «Открыть / сохранить», чтобы посмотреть файл в нужной программе (Файлы, Excel, Word) или переслать его.</p></div>`}</div>
    <div class="viewer-foot">${zoomable ? '<button class="zb" data-act="zout" aria-label="Уменьшить">－</button><button class="zb" data-act="zin" aria-label="Увеличить">＋</button>' : ''}<button data-act="share">${ICONS.share.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px"')} Открыть / сохранить</button></div>`, 'viewer');
  let zoom = null;
  bindActs(m, {
    close: () => closeModal(m),
    share: () => shareFile(new File([a.data], a.name, { type: a.type })),
    zin: () => zoom && zoom.zoomBy(1.5),
    zout: () => zoom && zoom.zoomBy(1 / 1.5)
  });
  const box = $('.viewer-body', m), el = $('.zoom-el', m);
  if (isImg) zoom = enableZoom(el, box);
  if (pdf) {
    renderPdf(el, a.data, box.clientWidth - 8)
      .then(() => { zoom = enableZoom(el, box, { maxScale: 6 }); })
      .catch(() => { el.outerHTML = `<iframe class="viewer-pdf" src="${url}" title="${esc(a.name)}"></iframe>`; });
  }
}

const isPdf = a => /pdf/i.test(a.type) || /\.pdf$/i.test(a.name);

// Просмотр PDF внутри приложения: pdf.js (встроен в приложение, работает без интернета)
let pdfjsReady = null;
function loadPdfJs() {
  if (!pdfjsReady) pdfjsReady = new Promise((res, rej) => {
    if (window.pdfjsLib) return res(window.pdfjsLib);
    const sc = document.createElement('script');
    sc.src = 'vendor/pdfjs/pdf.min.js';
    sc.onload = () => { if (!window.pdfjsLib) return rej(new Error('pdf.js')); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js'; res(window.pdfjsLib); };
    sc.onerror = () => { pdfjsReady = null; rej(new Error('pdf.js')); };
    document.head.appendChild(sc);
  });
  return pdfjsReady;
}
async function renderPdf(container, data, cssW) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
  container.innerHTML = '';
  container.style.width = cssW + 'px';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const v1 = page.getViewport({ scale: 1 });
    // чёткость при увеличении: рисуем крупнее экрана, но не больше лимитов iPhone
    const pxW = Math.min(2400, cssW * Math.max(2, (window.devicePixelRatio || 2) * 1.6));
    const vp = page.getViewport({ scale: pxW / v1.width });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    c.style.width = cssW + 'px'; c.style.height = (cssW * v1.height / v1.width) + 'px';
    container.appendChild(c);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  }
}

// Увеличение двумя пальцами, перетаскивание, двойной тап и кнопки ＋/－
function enableZoom(el, box, { maxScale = 8, onSwipe = null } = {}) {
  if (!el || !box) return null;
  let s = 1, x = 0, y = 0, start = null, lastTap = 0, sw = null;
  const pts = new Map();
  el.style.transformOrigin = 'center center';
  box.style.touchAction = 'none';
  // не даём уехать за края: картинка всегда закрывает экран, если она больше него
  const clamp = () => {
    const W = el.offsetWidth * s, H = el.offsetHeight * s, bw = box.clientWidth, bh = box.clientHeight;
    const mx = Math.max(0, (W - bw) / 2), my = Math.max(0, (H - bh) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  };
  const apply = anim => { clamp(); el.style.transition = anim ? 'transform .2s' : ''; el.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  const rel = (cx, cy) => { const r = box.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
  const zoomAt = (ns, px, py, anim) => { ns = Math.min(maxScale, Math.max(1, ns)); x = px - (px - x) * ns / s; y = py - (py - y) * ns / s; s = ns; apply(anim); };
  // длинный документ (PDF) открываем с начала страницы
  y = Math.max(0, (el.offsetHeight - box.clientHeight) / 2); apply();
  ['gesturestart', 'gesturechange'].forEach(t => box.addEventListener(t, e => e.preventDefault()));
  box.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { box.setPointerCapture(e.pointerId); } catch (err) { /* нет захвата */ }
    sw = pts.size === 1 && s <= 1.02 ? { x: e.clientX, y: e.clientY, t: Date.now() } : null;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const [mx, my] = rel((a.x + b.x) / 2, (a.y + b.y) / 2);
      start = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s, x, y, mx, my };
    } else if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) {
        lastTap = 0; start = null;
        const [px, py] = rel(e.clientX, e.clientY);
        if (s > 1.05) { s = 1; x = 0; apply(true); } else zoomAt(2.5, px, py, true);
        return;
      }
      lastTap = now;
      start = { px: e.clientX, py: e.clientY, x, y };
    }
  });
  box.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && start.d) {
      const [a, b] = [...pts.values()];
      const ns = Math.min(maxScale, Math.max(1, start.s * Math.hypot(a.x - b.x, a.y - b.y) / start.d));
      const [mx, my] = rel((a.x + b.x) / 2, (a.y + b.y) / 2);
      x = mx - (start.mx - start.x) * ns / start.s;
      y = my - (start.my - start.y) * ns / start.s;
      s = ns; apply();
    } else if (pts.size === 1 && start.px != null) {
      x = start.x + e.clientX - start.px; y = start.y + e.clientY - start.py; apply();
    }
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (pts.size === 1) { const [a] = [...pts.values()]; start = { px: a.x, py: a.y, x, y }; }
    else if (!pts.size) {
      start = null; if (s <= 1.02) { s = 1; apply(true); }
      if (sw && onSwipe && s === 1) {
        const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - sw.t < 900) onSwipe(dx < 0 ? 1 : -1);
      }
      sw = null;
    }
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  return { zoomBy: f => zoomAt(s * f, 0, 0, true), reset: () => { s = 1; x = 0; y = 0; apply(); } };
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
      <div class="fld"><span class="lbl">Раздел</span><div class="group" id="cf-kind"></div></div>
      ${!isNew ? '<button class="btn-danger" data-act="del">Удалить категорию</button><p class="note">Записи из удалённой категории останутся, но будут «Без категории».</p>' : ''}
    </div>`, 'full');
  $('#cf-name', m).value = f.name;
  if (!secOf(f.kind)) f.kind = 'other';
  const drawKinds = () => {
    $('#cf-kind', m).innerHTML = S.sections.map(x => `<button class="g-row" data-act="kind" data-k="${x.id}">${icon(x.icon)}<span class="grow">${esc(x.name)}</span><span class="chk">${f.kind === x.id ? '✓' : ''}</span></button>`).join('')
      + '<button class="g-row" data-act="newSec"><span class="ic" style="color:var(--accent)">＋</span><span class="grow" style="color:var(--accent)">Новый раздел</span></button>';
  };
  drawKinds();
  bindActs(m, {
    newSec: () => openSectionForm(null, x => { f.kind = x.id; drawKinds(); }),
    cancel: () => closeModal(m),
    icon: () => openStickerPicker((ref, label) => { f.icon = ref; $('#cf-icon', m).innerHTML = icon(ref); if (!$('#cf-name', m).value.trim() && label) $('#cf-name', m).value = label; }),
    kind: el => { f.kind = el.dataset.k; $$('#cf-kind [data-act=kind]', m).forEach(b => { $('.chk', b).textContent = b.dataset.k === f.kind ? '✓' : ''; }); },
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

/* ---------- сетка категорий: выбор, долгое нажатие → режим правки (× и перетаскивание) ---------- */
async function moveCategory(cid, secId, beforeId) {
  const c = S.categories.find(x => x.id === cid); if (!c) return;
  const ordered = [];
  for (const sid of secIds()) {
    const list = S.categories.filter(x => x.id !== cid && kindOf(x) === sid);
    if (sid === secId) { const i = beforeId ? list.findIndex(x => x.id === beforeId) : -1; list.splice(i < 0 ? list.length : i, 0, c); }
    ordered.push(...list);
  }
  c.kind = secId;
  for (let i = 0; i < ordered.length; i++) { const x = ordered[i]; if (x.order !== i || x === c) { x.order = i; await DB.put('categories', x); } }
  await reload();
}

function setupCatGrid(root, { selected, onSelect, onNew }) {
  const st = { editing: false, sel: selected || '', suppress: false };
  const draw = () => {
    let html = st.editing ? `<div class="cat-edit-bar"><span>Перетащите категорию в нужный раздел. <b>×</b> — удалить</span><button type="button" class="link strong" data-cg="done">Готово</button></div>` : '';
    for (const x of S.sections) {
      const cs = S.categories.filter(c => kindOf(c) === x.id);
      if (!cs.length && !st.editing) continue;
      html += `<div class="cat-sec" data-sec="${x.id}"><div class="cat-kind">${icon(x.icon, 'ic sub-ic')} ${esc(x.name)}</div><div class="cat-wrap">${
        cs.map(c => `<button type="button" class="cat ${st.sel === c.id ? 'on' : ''}" data-cid="${c.id}">${st.editing ? '<span class="cat-x" data-cg="del" aria-label="Удалить">×</span>' : ''}${icon(c.icon)}${esc(c.name)}</button>`).join('')
        || '<span class="cat-empty">Перетащите сюда</span>'}</div></div>`;
    }
    if (!st.editing) html += `<div class="cat-wrap" style="margin-top:8px"><button type="button" class="cat add" data-cg="new">＋ Своя категория</button></div>
      <p class="cat-hint">Удерживайте категорию, чтобы удалить её или перенести в другой раздел</p>`;
    root.innerHTML = html;
    root.classList.toggle('editing', st.editing);
  };

  root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('click', async e => {
    if (st.suppress) { st.suppress = false; e.preventDefault(); e.stopPropagation(); return; }
    const t = e.target.closest('[data-cg],[data-cid]');
    if (!t || !root.contains(t)) return;
    e.preventDefault(); e.stopPropagation();
    const cg = t.dataset.cg, cid = t.closest('.cat')?.dataset.cid;
    if (cg === 'done') { st.editing = false; draw(); return; }
    if (cg === 'new') { onNew && onNew(); return; }
    if (cg === 'del') {
      const c = S.categories.find(x => x.id === cid); if (!c) return;
      const n = S.items.filter(i => i.categoryId === cid).length;
      if (!confirm(`Удалить категорию «${c.name}»?${n ? `\nЗаписи (${n}) останутся, но будут «Без категории».` : ''}`)) return;
      await DB.del('categories', cid);
      if (st.sel === cid) { st.sel = ''; onSelect(''); }
      await reload(); draw(); toast('Категория удалена');
      return;
    }
    if (cid && !st.editing) { st.sel = st.sel === cid ? '' : cid; onSelect(st.sel); draw(); }
  });

  let lp = null, drag = null, raf = 0;
  const scroller = () => root.closest('.sheet-body');
  root.addEventListener('pointerdown', e => {
    const chip = e.target.closest('.cat[data-cid]');
    if (!chip || e.target.closest('[data-cg]')) return;
    if (!st.editing) {
      lp = { x: e.clientX, y: e.clientY, t: setTimeout(() => {
        lp = null; st.editing = true; st.suppress = true; draw();
        if (navigator.vibrate) navigator.vibrate(15);
      }, 500) };
      return;
    }
    drag = { chip, cid: chip.dataset.cid, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false };
    try { chip.setPointerCapture(e.pointerId); } catch (err) { /* нет захвата */ }
  });
  const clearMarks = () => { $$('.drop-over', root).forEach(x => x.classList.remove('drop-over')); $$('.drop-before', root).forEach(x => x.classList.remove('drop-before')); };
  const findTarget = () => {
    const el = document.elementFromPoint(drag.x, drag.y);
    const sec = el && el.closest('.cat-sec[data-sec]');
    drag.sec = sec && root.contains(sec) ? sec.dataset.sec : null;
    const b = el && el.closest('.cat[data-cid]');
    drag.before = b && b !== drag.chip && root.contains(b) ? b.dataset.cid : null;
    clearMarks();
    if (sec && drag.sec) sec.classList.add('drop-over');
    if (drag.before) b.classList.add('drop-before');
  };
  const tick = () => {
    if (!drag || !drag.on) return;
    const sc = scroller();
    if (sc) { const r = sc.getBoundingClientRect(); if (drag.y < r.top + 70) sc.scrollTop -= 10; else if (drag.y > r.bottom - 70) sc.scrollTop += 10; }
    findTarget();
    raf = requestAnimationFrame(tick);
  };
  root.addEventListener('pointermove', e => {
    if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) { clearTimeout(lp.t); lp = null; }
    if (!drag) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.on) {
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 6) return;
      drag.on = true;
      const r = drag.chip.getBoundingClientRect();
      drag.dx = drag.x0 - r.left; drag.dy = drag.y0 - r.top;
      drag.ghost = drag.chip.cloneNode(true);
      drag.ghost.classList.add('cat-ghost');
      drag.ghost.style.width = r.width + 'px';
      document.body.appendChild(drag.ghost);
      drag.chip.classList.add('dragging');
      raf = requestAnimationFrame(tick);
    }
    drag.ghost.style.left = (drag.x - drag.dx) + 'px';
    drag.ghost.style.top = (drag.y - drag.dy) + 'px';
  });
  const end = async e => {
    if (lp) { clearTimeout(lp.t); lp = null; }
    if (st.suppress) setTimeout(() => { st.suppress = false; }, 450);
    if (!drag) return;
    const d = drag; drag = null;
    cancelAnimationFrame(raf);
    if (!d.on) return;
    st.suppress = true; setTimeout(() => { st.suppress = false; }, 450);
    d.ghost.remove(); clearMarks();
    if (e.type === 'pointercancel' || !d.sec) { draw(); return; }
    await moveCategory(d.cid, d.sec, d.before);
    draw();
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);

  draw();
  return { select: id => { st.sel = id || ''; draw(); }, redraw: draw };
}

/* ---------- чертёжный план проекта (фото и PDF) ---------- */
const planKey = pid => 'plan:' + pid;
async function filesByKey(key) {
  const list = await p2(store('files').index('itemId').getAll(key));
  return list.sort((a, b) => (a.created || 0) - (b.created || 0));
}
const planFiles = pid => filesByKey(planKey(pid));
const designKey = pid => 'design:' + pid;
const designFiles = pid => filesByKey(designKey(pid));
// «IMG_1234», «image», длинные коды из мессенджеров — не показываем как название
const niceName = a => { const n = (a.name || '').replace(/\.[^.]+$/, ''); return /^(image|img_?\d*|photo|фото-?\d*)$/i.test(n) || /^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(n) || /^\d{8,}/.test(n) ? '' : n; };

function openPlans(p) {
  const urls = [];
  let list = [];
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="close">‹ Назад</button><b>Чертёжный план</b><span></span></div>
    <div class="sheet-body">
      <div class="att-btns">
        <label class="btn-sec">📷 Фото / скан<input type="file" accept="image/*" multiple class="vh" id="pl-photo"></label>
        <label class="btn-sec">📄 PDF-файл<input type="file" accept="application/pdf,.pdf" multiple class="vh" id="pl-pdf"></label>
      </div>
      <div id="pl-list"></div>
    </div>`, 'full');
  m._onClose = () => urls.forEach(u => URL.revokeObjectURL(u));
  const urlOf = a => { if (!a._url) { a._url = URL.createObjectURL(new Blob([a.data], { type: a.type })); urls.push(a._url); } return a._url; };
  const title = a => a.caption || niceName(a) || (isPdf(a) ? 'PDF без названия' : 'Без названия');
  const draw = async () => {
    const old = new Map(list.map(a => [a.id, a._url]));
    list = await planFiles(p.id);
    list.forEach(a => { if (old.get(a.id)) a._url = old.get(a.id); });
    $('#pl-list', m).innerHTML = list.length ? list.map((a, ix) => `<div class="plan-card">
        <button class="plan-prev" data-act="view" data-ix="${ix}">${a.type.startsWith('image/') ? `<img src="${urlOf(a)}" alt="">` : `<div class="plan-file">📕<span>PDF</span></div>`}</button>
        <div class="plan-meta"><div class="grow"><div class="nm">${esc(title(a))}</div><div class="sub">${fmtDate(toISO(new Date(a.created || Date.now())))} · ${fmtSize(a.size || a.data.byteLength)}</div></div>
          <button class="icon-btn" data-act="menu" data-ix="${ix}" aria-label="Действия">${ICONS.dots}</button></div></div>`).join('')
      : `<div class="empty"><div class="empty-ic">📐</div><p><b>Планировки пока нет</b></p><p class="muted">Добавьте фото или скан чертежа, обмерный план, схему электрики или сантехники — фото и PDF.</p></div>`;
  };
  const add = async files => {
    const single = files.length === 1;
    for (const file of files) {
      let type = file.type || guessType(file.name), name = file.name || `план-${Date.now()}.jpg`, data = null;
      if (!type.startsWith('image/') && !isPdf({ type, name })) { toast('Можно добавить только фото или PDF'); continue; }
      if (type.startsWith('image/') && file.size > 4e6) {
        const c = await compressImage(file, 4000, 0.9);
        if (c) { data = c; type = 'image/jpeg'; name = name.replace(/\.(heic|heif|png|jpe?g|webp)$/i, '') + '.jpg'; }
      }
      if (!data) data = await file.arrayBuffer();
      let caption = '';
      if (single) caption = (prompt('Название плана (например: Обмерный план, Электрика, Сантехника)', /^image\.|^IMG_/i.test(name) ? '' : name.replace(/\.[^.]+$/, '')) || '').trim();
      try {
        await DB.put('files', { id: uid(), itemId: planKey(p.id), projectId: p.id, name, type, size: data.byteLength, data, caption, created: Date.now() });
      } catch (err) { alert('Не удалось сохранить: ' + (err && err.message || err) + '\nВозможно, на телефоне мало места.'); return; }
    }
    await draw(); toast('План добавлен');
  };
  $('#pl-photo', m).onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) add(l); };
  $('#pl-pdf', m).onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) add(l); };
  bindActs(m, {
    close: () => closeModal(m),
    view: el => { const a = list[+el.dataset.ix]; openViewer(a, urlOf(a)); },
    menu: el => {
      const a = list[+el.dataset.ix];
      actionSheet(title(a), [
        { label: '✏️ Переименовать', fn: async () => { const v = prompt('Название плана', title(a)); if (v == null) return; a.caption = v.trim(); const { _url, ...rec } = a; await DB.put('files', rec); draw(); } },
        ...(a.type.startsWith('image/') ? [{ label: '🛋 Перенести в дизайн-проект', fn: async () => { const { _url, ...rec } = a; rec.itemId = designKey(p.id); await DB.put('files', rec); draw(); toast('Перенесено в дизайн-проект'); } }] : []),
        { label: '📤 Открыть / сохранить', fn: () => shareFile(new File([a.data], a.name, { type: a.type })) },
        { label: '🗑 Удалить', danger: true, fn: async () => { if (!confirm(`Удалить «${title(a)}»?`)) return; await DB.del('files', a.id); draw(); toast('Удалено'); } }
      ]);
    }
  });
  draw();
}

/* ---------- дизайн-проект: все фото в одном окне ---------- */
function openDesign(p) {
  const urls = [];
  let list = [];
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="close">‹ Назад</button><b>Дизайн-проект</b><span class="muted small" id="ds-n" style="justify-self:end"></span></div>
    <div class="sheet-body">
      <label class="btn-sec wide" style="margin-top:0">📷 Добавить фото<input type="file" accept="image/*" multiple class="vh" id="ds-add"></label>
      <div class="ds-grid" id="ds-grid"></div>
    </div>`, 'full');
  m._onClose = () => urls.forEach(u => URL.revokeObjectURL(u));
  const urlOf = a => { if (!a._url) { a._url = URL.createObjectURL(new Blob([a.data], { type: a.type })); urls.push(a._url); } return a._url; };
  const draw = async () => {
    const old = new Map(list.map(a => [a.id, a._url]));
    list = await designFiles(p.id);
    list.forEach(a => { if (old.get(a.id)) a._url = old.get(a.id); });
    $('#ds-n', m).textContent = list.length ? `${list.length} фото` : '';
    $('#ds-grid', m).innerHTML = list.length
      ? list.map((a, ix) => `<button class="ds-cell" data-act="view" data-ix="${ix}"><img src="${urlOf(a)}" alt="" loading="lazy"></button>`).join('')
      : `<div class="empty" style="grid-column:1/-1"><div class="empty-ic">🛋</div><p><b>Фото дизайна пока нет</b></p><p class="muted">Добавьте визуализации от дизайнера: спальня, кухня, ванная… Можно выбрать сразу много фото.</p></div>`;
  };
  $('#ds-add', m).onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    if (!files.length) return;
    toast('Добавляю…');
    let n = 0;
    for (const file of files) {
      let type = file.type || guessType(file.name), name = file.name || `дизайн-${Date.now()}.jpg`, data = null;
      if (!type.startsWith('image/')) continue;
      if (file.size > 4e6) { const c = await compressImage(file, 3000, 0.88); if (c) { data = c; type = 'image/jpeg'; name = name.replace(/\.(heic|heif|png|jpe?g|webp)$/i, '') + '.jpg'; } }
      if (!data) data = await file.arrayBuffer();
      try { await DB.put('files', { id: uid(), itemId: designKey(p.id), projectId: p.id, name, type, size: data.byteLength, data, caption: '', created: Date.now() + n }); n++; }
      catch (err) { alert('Не удалось сохранить: ' + (err && err.message || err) + '\nВозможно, на телефоне мало места.'); break; }
    }
    await draw(); if (n) toast(`Добавлено фото: ${n}`);
  };
  bindActs(m, {
    close: () => closeModal(m),
    view: el => openGallery(list.slice(), +el.dataset.ix, {
      urlOf,
      onDelete: async a => { await DB.del('files', a.id); await draw(); }
    })
  });
  draw();
}

// Просмотр фото по одному: листать пальцем влево-вправо, увеличивать, сохранить, удалить
function openGallery(list, ix, { urlOf, onDelete }) {
  const m = openModal(`<div class="viewer-head"><button class="link" data-act="close">Закрыть</button><span class="small" style="opacity:.8" id="g-cnt"></span></div>
    <div class="viewer-body"><img class="zoom-el" alt=""></div>
    <div class="viewer-foot"><button class="zb" data-act="zout" aria-label="Уменьшить">－</button><button class="zb" data-act="zin" aria-label="Увеличить">＋</button><button data-act="share">${ICONS.share.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px"')} Сохранить</button>${onDelete ? '<button class="zb" data-act="del" aria-label="Удалить">🗑</button>' : ''}</div>`, 'viewer');
  const img = $('.zoom-el', m), box = $('.viewer-body', m);
  let zoom = null;
  const show = dir => {
    const a = list[ix];
    img.onload = () => zoom && zoom.reset();
    img.src = urlOf(a);
    $('#g-cnt', m).textContent = list.length > 1 ? `${ix + 1} из ${list.length}` : '';
    if (dir) { img.classList.remove('g-in-l', 'g-in-r'); void img.offsetWidth; img.classList.add(dir > 0 ? 'g-in-l' : 'g-in-r'); }
  };
  zoom = enableZoom(img, box, { onSwipe: d => { const n = ix + d; if (n < 0 || n >= list.length) return; ix = n; show(d); } });
  show();
  bindActs(m, {
    close: () => closeModal(m),
    zin: () => zoom.zoomBy(1.5),
    zout: () => zoom.zoomBy(1 / 1.5),
    share: () => { const a = list[ix]; shareFile(new File([a.data], a.name, { type: a.type })); },
    del: async () => {
      if (!confirm('Удалить это фото?')) return;
      await onDelete(list[ix]);
      list.splice(ix, 1);
      if (!list.length) { closeModal(m); return; }
      ix = Math.min(ix, list.length - 1); show(); toast('Удалено');
    }
  });
}

/* ---------- окно «Расходы раздела» ---------- */
function openSectionItems(p, secId) {
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="close">‹ Итоги</button><b class="ellipsis">${icon(secIcon(secId), 'ic sub-ic')} ${esc(secName(secId))}</b><span></span></div>
    <div class="sheet-body" id="sd-body"></div>`, 'full');
  const draw = () => {
    const body = $('#sd-body', m); if (!body) return;
    const all = periodItems(p);
    const it = all.filter(i => kindOf(catOf(i)) === secId);
    const total = sumOf(it), pTotal = sumOf(all);
    const pct = pTotal ? Math.round(total / pTotal * 100) : 0;
    const groups = new Map();
    it.forEach(i => { const k = catKey(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
    const ordered = [...groups.entries()].sort((a, b) => sumOf(b[1]) - sumOf(a[1]));
    body.innerHTML = `<div class="card pad sd-head">
        <div class="kv"><span class="muted">${S.period.mode === 'all' ? 'Всего по разделу' : 'За период: ' + esc(periodLabel())}</span></div>
        <div class="sd-total">${money(total)}</div>
        <div class="kv"><span class="muted">Доля от всех расходов</span><b>${pct}%</b></div>
        <div class="kv"><span class="muted">Записей</span><b>${it.length}</b></div>
        ${p.area > 0 ? `<div class="kv"><span class="muted">За 1 м²</span><b>${money(Math.round(total / p.area))}</b></div>` : ''}
      </div>` + (it.length ? ordered.map(([k, list]) => {
        const c = S.categories.find(x => x.id === k);
        return `<div class="sd-cat"><span>${icon(c ? c.icon : '❔', 'ic sub-ic')} ${esc(c ? c.name : 'Без категории')}</span><b>${money(sumOf(list))}</b></div>
          <div class="table">${list.map(rowHTML).join('')}</div>`;
      }).join('') : '<div class="empty small"><p class="muted">В этом разделе нет расходов за выбранный период</p></div>');
  };
  draw();
  document.addEventListener('catsChanged', draw);
  m._onClose = () => document.removeEventListener('catsChanged', draw);
  bindActs(m, {
    close: () => closeModal(m),
    editItem: el => { const x = S.items.find(i => i.id === el.dataset.id); if (x) openItemForm(x.projectId, x); }
  });
}

/* ---------- окно «Категории и разделы» ---------- */
function openCatsManager() {
  const m = openModal(`<div class="sheet-head"><span></span><b>Категории и разделы</b><button class="link strong" data-act="close">Готово</button></div>
    <div class="sheet-body" id="cm-body"></div>`, 'full');
  const draw = () => { const body = $('#cm-body', m); if (body) body.innerHTML = catsSectionsHTML() + '<p class="note">Нажмите на раздел или категорию, чтобы переименовать, сменить стикер, перенести в другой раздел или удалить.</p>'; };
  draw();
  document.addEventListener('catsChanged', draw);
  m._onClose = () => { document.removeEventListener('catsChanged', draw); render(); };
  bindActs(m, {
    close: () => closeModal(m),
    editSec: el => openSectionForm(secOf(el.dataset.id), draw),
    addSec: () => openSectionForm(null, draw),
    editCat: el => openCatForm(S.categories.find(c => c.id === el.dataset.id), draw),
    addCat: () => openCatForm(null, draw)
  });
}

/* ---------- разделы ---------- */
function openSectionForm(sec, onSaved) {
  const isNew = !sec;
  const f = sec ? { ...sec } : { id: uid(), name: '', icon: '📁' };
  const nCats = isNew ? 0 : S.categories.filter(c => kindOf(c) === f.id).length;
  const m = openModal(`<div class="sheet-head"><button class="link" data-act="cancel">Отмена</button><b>${isNew ? 'Новый раздел' : 'Раздел'}</b><button class="link strong" data-act="save">Готово</button></div>
    <div class="sheet-body">
      <button class="sticker-btn big" data-act="icon" id="sf-icon">${icon(f.icon)}</button>
      <div class="fld"><label>Название раздела</label><input id="sf-name" placeholder="Напр.: Кухня, Балкон, Мебель" autocomplete="off"></div>
      <p class="note" style="margin:0 4px 14px">Раздел объединяет несколько категорий. В «Итогах» видно, сколько ушло на каждый раздел.</p>
      ${!isNew && f.id !== 'other' ? `<button class="btn-danger" data-act="del">Удалить раздел</button>${nCats ? `<p class="note">Категории этого раздела (${nCats}) не удалятся — они перейдут в «${esc(secName('other'))}».</p>` : ''}` : ''}
    </div>`, 'full');
  $('#sf-name', m).value = f.name;
  bindActs(m, {
    cancel: () => closeModal(m),
    icon: () => openStickerPicker((ref, label) => { f.icon = ref; $('#sf-icon', m).innerHTML = icon(ref); if (!$('#sf-name', m).value.trim() && label) $('#sf-name', m).value = label; }),
    del: async () => {
      if (!confirm(`Удалить раздел «${f.name}»?`)) return;
      for (const c of S.categories.filter(c => kindOf(c) === f.id)) { c.kind = 'other'; await DB.put('categories', c); }
      S.sections = S.sections.filter(x => x.id !== f.id);
      await saveSections(); await reload(); closeModal(m); render();
    },
    save: async () => {
      f.name = $('#sf-name', m).value.trim();
      if (!f.name) { toast('Введите название'); return; }
      const i = S.sections.findIndex(x => x.id === f.id);
      if (i >= 0) S.sections[i] = f; else S.sections.push(f);
      await saveSections(); closeModal(m);
      if (onSaved) onSaved(f); else render();
    }
  });
  if (isNew) setTimeout(() => $('#sf-name', m).focus(), 300);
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
  its.forEach(i => { const c = catOf(i); rows.push([fmtDate(i.date), i.name, c?.name || '', secName(kindOf(c)), n(i.qty), i.unit || '', n(i.price), n(i.sum || 0), i.comment || '', (i.files || []).length || '']); });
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
  const head = { app: 'remont-uchet', format: 1, version: APP_VERSION, exported: new Date().toISOString(), settings: S.settings, sections: S.sections, projects: S.projects, items: S.items, categories: S.categories, stickers: S.stickers };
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
    if (Array.isArray(data.sections)) {
      for (const x of data.sections) { const i = S.sections.findIndex(y => y.id === x.id); if (i >= 0) S.sections[i] = x; else S.sections.push(x); }
      await saveSections();
    }
    if (data.settings) { S.settings = Object.assign(S.settings, data.settings); await saveSettings(); }
    await DB.put('meta', { id: 'seeded', v: 1 });
    if ((data.categories || []).some(c => c.kind === 'work')) { await DB.put('meta', { id: 'catsVer', v: 1 }); await migrateCategories(); }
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
  await migrateCategories();
  await loadSections();
  const st = await DB.get('meta', 'settings');
  if (st) Object.assign(S.settings, st.v);
  await reload();

  bindActs($('#app'), APP_ACTS);
  $('#app').addEventListener('input', e => {
    if (e.target.id === 'q') { S.search = e.target.value; renderList(curProject()); }
  });
  $('#app').addEventListener('change', onPeriodInput);
  // свайп влево/вправо — следующий/предыдущий период
  let sw = null;
  $('#app').addEventListener('touchstart', e => {
    sw = null;
    if (S.route.name !== 'project' || S.period.mode === 'all' || e.touches.length !== 1) return;
    if (e.target.closest('.chips, input, textarea, select')) return;
    const t = e.touches[0]; sw = { x: t.clientX, y: t.clientY, t: Date.now() };
  }, { passive: true });
  $('#app').addEventListener('touchend', e => {
    if (!sw) return;
    const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, fast = Date.now() - sw.t < 800;
    sw = null;
    if (fast && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) doShift(dx < 0 ? 1 : -1);
  }, { passive: true });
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
