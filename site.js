/* МММ · общий код сайта: организмы Header/Footer/Modal/Toast + поведение страниц. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const PAGE = document.body.dataset.page || 'home';
const HOME = PAGE === 'home';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
function trackGoal(goal, data) { if (window.dataLayer) window.dataLayer.push({ event: goal, ...(data || {}) }); }

const IC = {
  sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  burger: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
  tasks: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  search: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  doc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6"/></svg>',
  ok: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/></svg>',
  alert: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 10v4m0 3h.01"/></svg>',
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/></svg>',
  mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'
};
const ASSETS = {
  mic: 'images/Smart%20Tasks%20Widget/microphone_icon.svg',
  err: 'images/Smart%20Tasks%20Widget/status_icon_error.svg',
  empty: 'images/Smart%20Tasks%20Widget/status_icon_empty.svg'
};

/* ================= ТОСТЫ ================= */
function toastBox() {
  let b = $('#toasts');
  if (!b) { b = document.createElement('div'); b.id = 'toasts'; b.className = 'toasts'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); }
  return b;
}
function toast(msg, type = 'info', action) {
  const box = toastBox();
  while (box.children.length >= 4) box.firstChild.remove();
  const ic = { success: IC.ok, error: IC.alert, info: IC.info, gold: IC.info }[type] || IC.info;
  const el = document.createElement('div');
  el.className = 'ds-toast ds-toast--' + type;
  el.innerHTML = '<span class="ds-toast-ic">' + ic + '</span><div class="ds-toast-body">' + esc(msg) +
    (action ? '<br><button type="button" class="ds-toast-act" data-action="toast-action">' + esc(action.label) + '</button>' : '') +
    '</div><button type="button" class="ds-toast-x" data-action="toast-close" aria-label="Закрыть">×</button><i class="ds-toast-bar"></i>';
  if (action) el._action = action.fn;
  box.appendChild(el);
  const life = type === 'error' ? 6000 : (action ? 6000 : 3600);
  el.querySelector('.ds-toast-bar').style.animationDuration = life + 'ms';
  el._t = setTimeout(() => dismissToast(el), life);
}
function dismissToast(el) { if (!el || el._closing) return; el._closing = true; clearTimeout(el._t); el.classList.add('out'); setTimeout(() => el.remove(), 200); }

/* ================= МЕНЕДЖЕР МОДАЛОК ================= */
let activeModal = null, lastFocus = null;
function openModal(el) {
  if (activeModal && activeModal !== el) closeModal(activeModal, true);
  lastFocus = document.activeElement;
  activeModal = el;
  el.classList.add(el.classList.contains('st-overlay') ? 'is-open' : 'show');
  el.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('lock');
  const f = el.querySelector('input,button,select,[href]');
  if (f) setTimeout(() => f.focus(), 60);
}
function closeModal(el, silent) {
  el = el || activeModal;
  if (!el) return;
  el.classList.remove('show', 'is-open');
  el.setAttribute('aria-hidden', 'true');
  if (activeModal === el) activeModal = null;
  if (!activeModal) document.documentElement.classList.remove('lock');
  if (!silent && lastFocus && lastFocus.focus) lastFocus.focus();
}
function trapFocus(e) {
  if (!activeModal || e.key !== 'Tab') return;
  const els = $$('button,input,select,[href],[tabindex]:not([tabindex="-1"])', activeModal).filter(x => !x.disabled && x.offsetParent !== null);
  if (!els.length) return;
  const first = els[0], last = els[els.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ================= HEADER / FOOTER ================= */
const NAV = [
  ['home', 'Главная', '#home', 'indexV7.html'],
  ['about', 'О компании', '#about', 'indexV7.html#about'],
  ['services', 'Услуги', '#services', 'indexV7.html#services'],
  ['projects', 'Проекты', '#projects', 'indexV7.html#projects'],
  ['partners', 'Партнёрам', '#partners', 'indexV7.html#partners'],
  ['investors', 'Инвесторам', '#investors', 'indexV7.html#investors'],
  ['documents', 'Документы', '#documents', 'indexV7.html#documents'],
  ['contacts', 'Контакты', '#contacts', 'indexV7.html#contacts'],
  ['faq', 'FAQ', 'faq.html', 'faq.html']
];
function renderHeader() {
  const h = $('#siteHeader');
  const links = NAV.map(([id, label, homeHref, faqHref]) => {
    const href = HOME ? homeHref : faqHref;
    const cur = (!HOME && id === 'faq') ? ' aria-current="page"' : '';
    return '<li><a href="' + href + '" data-spy="' + id + '"' + cur + '>' + label + '</a></li>';
  }).join('');
  h.innerHTML =
    '<a class="ds-logo" href="' + (HOME ? '#home' : 'indexV7.html') + '" aria-label="МММ — на главную"><span class="ds-logo-mark"><img src="images/logo.svg" alt="" onerror="this.remove()">М</span>МММ</a>' +
    '<nav class="site-nav" aria-label="Основная навигация"><ul id="navMenu">' + links + '</ul></nav>' +
    '<div class="nav-actions">' +
    (HOME ? '<button id="stOpenBtn" class="st-trigger" type="button" data-action="st-open" aria-label="Открыть панель повторяющихся задач" title="Повторяющиеся задачи">' + IC.tasks + '<span class="st-text">Задачи</span><span class="st-badge" id="stBadge">3</span></button>' : '') +
    '<span id="connStatus" class="conn" data-state="online" role="status" title="Статус соединения"><i aria-hidden="true"></i><span class="conn-text">Онлайн</span></span>' +
    '<button id="installBtn" class="icon-btn" type="button" data-action="pwa-install" aria-label="Установить приложение" title="Установить приложение" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v10m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></button>' +
    '<button id="themeBtn" class="icon-btn" type="button" data-action="theme-toggle" aria-label="Переключить тему"></button>' +
    '<button id="burgerBtn" class="burger" type="button" data-action="menu-toggle" aria-label="Открыть меню" aria-expanded="false" aria-controls="navMenu">' + IC.burger + '</button>' +
    '</div><i id="scrollProgress" class="scroll-progress"></i>';
  syncThemeBtn();
}
function renderFooter() {
  const pre = HOME ? '' : 'indexV7.html';
  $('#siteFooter').innerHTML =
    '<div class="ds-footer-brand"><span class="ds-footer-mark"><img src="images/logo.svg" alt="" onerror="this.remove()">М</span><span class="ds-footer-logo">МММ</span></div>' +
    '<div class="ds-footer-links">' +
    '<a href="' + pre + '#investors">Инвесторам</a><a href="' + pre + '#partners">Партнёрам / Тендеры</a><a href="' + pre + '#documents">Документы</a><a href="faq.html">FAQ</a><a href="design-system.html">Design System</a>' +
    '<button type="button" data-action="open-login">Личный кабинет</button>' +
    '<a href="tel:+74950000000">+7 (495) 000-00-00</a></div>' +
    '<p class="ds-footer-c">© 2026 Строительная компания «Мы Можем Многое». Все права защищены.</p>';
}
function syncThemeBtn() {
  const b = $('#themeBtn'); if (!b) return;
  const dark = (document.documentElement.dataset.theme || 'dark') === 'dark';
  b.innerHTML = dark ? IC.sun : IC.moon;
  b.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
  b.setAttribute('aria-label', b.title);
}
function toggleTheme() {
  const t = (document.documentElement.dataset.theme || 'dark') === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('mmm-theme', t); } catch (e) {}
  syncThemeBtn();
  toast(t === 'dark' ? 'Тёмная тема — палитра сайта' : 'Светлая тема — палитра виджета Smart Tasks', 'gold');
}
function toggleMenu(force) {
  const ul = $('#navMenu'), b = $('#burgerBtn');
  const open = force !== undefined ? force : !ul.classList.contains('show');
  ul.classList.toggle('show', open);
  b.setAttribute('aria-expanded', String(open));
  b.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}

/* ================= ЛОГИН + ДЕМО-КАБИНЕТ ================= */
function renderModals() {
  const wrap = document.createElement('div');
  wrap.innerHTML =
    '<div class="ds-modal" id="loginModal" role="dialog" aria-modal="true" aria-labelledby="loginTitle" aria-hidden="true">' +
    '<div class="ds-modal-box"><button class="ds-modal-close" type="button" data-action="modal-close" data-modal="loginModal" aria-label="Закрыть">×</button>' +
    '<h3 id="loginTitle">Личный кабинет партнёра / инвестора</h3>' +
    '<p>Закрытый раздел: проектная документация, финансовые отчёты, регламенты тендеров.</p>' +
    '<form id="loginForm"><label class="ds-field"><span class="ds-label">Логин</span><input class="ds-input" type="text" name="username" autocomplete="username" required></label>' +
    '<label class="ds-field"><span class="ds-label">Пароль</span><input class="ds-input" type="password" name="password" autocomplete="current-password" required></label>' +
    '<button type="submit" class="ds-btn ds-btn--primary ds-btn--md ds-btn--full" id="loginSubmit"><span>Войти</span></button>' +
    '<p class="ds-modal-status" id="loginStatus" role="status" aria-live="polite"></p>' +
    '<p class="ds-field-msg" style="margin-top:8px">Демо-доступ: <b>investor</b> / <b>mmm2026</b></p></form></div></div>' +
    '<div class="ds-modal" id="accountModal" role="dialog" aria-modal="true" aria-labelledby="accTitle" aria-hidden="true">' +
    '<div class="ds-modal-box"><button class="ds-modal-close" type="button" data-action="modal-close" data-modal="accountModal" aria-label="Закрыть">×</button>' +
    '<h3 id="accTitle">Закрытый раздел инвестора</h3><p><span class="ds-badge ds-badge--gold ds-badge--sm">Демо</span>&nbsp; Доступ подтверждён. Файлы высылаются на корпоративную почту после NDA.</p>' +
    [['Финансовая модель (XLSX)', 'Обновлено 12 ноя 2026 · 2,4 МБ'], ['Отчёт для инвесторов Q3 2026 (PDF)', 'Аудирован · 8,1 МБ'], ['Реестр SPV-проектов (PDF)', '5 активных сделок · 1,2 МБ']].map(d =>
      '<div class="acc-doc"><div><b>' + d[0] + '</b><span>' + d[1] + '</span></div><button type="button" class="ds-btn ds-btn--primary ds-btn--sm" data-action="account-request" data-doc="' + esc(d[0]) + '"><span>Запросить</span></button></div>').join('') +
    '<button type="button" class="ds-btn ds-btn--ghost ds-btn--sm ds-btn--full" data-action="modal-close" data-modal="accountModal" style="margin-top:8px"><span>Выйти</span></button></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
}
async function loginSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget, st = $('#loginStatus'), btn = $('#loginSubmit');
  st.textContent = '';
  const data = Object.fromEntries(new FormData(form).entries());
  btn.disabled = true; btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
  const demo = () => {
    if (data.username === 'investor' && data.password === 'mmm2026') {
      closeModal($('#loginModal')); form.reset();
      openModal($('#accountModal'));
      toast('Демо-вход выполнен. Добро пожаловать в раздел инвестора.', 'success');
      trackGoal('login_demo');
    } else {
      st.textContent = 'Неверный логин или пароль. Демо-доступ: investor / mmm2026. Боевой доступ выдаёт менеджер после проверки компании.';
    }
  };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3000);
    const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data), signal: ctl.signal });
    clearTimeout(t);
    if (res.ok) { window.location.href = '/account'; return; }
    if ([404, 405, 501].includes(res.status)) demo();
    else st.textContent = 'Неверный логин или пароль. Если доступ не оформлен — запросите его у менеджера.';
  } catch (err) { demo(); }
  finally { btn.disabled = false; btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy'); }
}

/* ================= SCROLL ================= */
function initScroll() {
  const header = $('#siteHeader'), prog = $('#scrollProgress'), bg = $('#heroBg');
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      header.classList.toggle('scrolled', y > 10);
      const max = document.documentElement.scrollHeight - innerHeight;
      if (prog) prog.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
      if (bg && !reduced && y < innerHeight * 1.2) bg.style.transform = 'translateY(' + (y * 0.18).toFixed(1) + 'px)';
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (HOME && 'IntersectionObserver' in window) {
    const map = {};
    $$('.site-nav a[data-spy]').forEach(a => { map[a.dataset.spy] = a; });
    const spy = new IntersectionObserver(es => {
      es.forEach(en => {
        if (!en.isIntersecting) return;
        $$('.site-nav a').forEach(a => a.classList.remove('is-current'));
        const a = map[en.target.id]; if (a) a.classList.add('is-current');
        document.body.dataset.spy = en.target.id;
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    ['home', 'about', 'services', 'projects', 'partners', 'investors', 'documents', 'contacts'].forEach(id => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }
}
function countUp(el) {
  const target = +el.dataset.count, suf = el.dataset.suffix || '';
  if (reduced) { el.textContent = target.toLocaleString('ru-RU') + suf; return; }
  const t0 = performance.now(), dur = 900;
  const tick = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(target * e).toLocaleString('ru-RU') + suf; if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function initReveal() {
  const els = $$('.reveal,[data-count]');
  if (!('IntersectionObserver' in window)) { els.forEach(el => { el.classList.add('in'); if (el.dataset.count) countUp(el); }); return; }
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    if (en.target.dataset.count) countUp(en.target);
    io.unobserve(en.target);
  }), { threshold: .15 });
  els.forEach(el => io.observe(el));
}

/* ================= ПРОЕКТЫ ================= */
const filterState = { type: 'all', status: 'all', scale: 'all', q: '' };
function skySVG(seed) {
  const hs = [[38, 66, 50, 80, 44, 60], [52, 44, 72, 58, 86, 40], [64, 50, 42, 76, 54, 68]][seed % 3];
  let x = 8, b = '';
  hs.forEach((h, i) => {
    const w = 26 + (i % 3) * 8;
    b += '<rect x="' + x + '" y="' + (100 - h) + '" width="' + w + '" height="' + h + '" fill="none" stroke="rgba(197,160,89,.75)" stroke-width="1"/>';
    for (let wy = 100 - h + 7; wy < 94; wy += 9) for (let wx = x + 5; wx < x + w - 4; wx += 8) b += '<rect x="' + wx + '" y="' + wy + '" width="3" height="3" fill="rgba(197,160,89,' + ((wx + wy) % 3 ? '.28' : '.6') + ')"/>';
    x += w + 9;
  });
  return '<svg viewBox="0 0 240 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="240" height="100" fill="rgba(95,168,232,.08)"/><path d="M198 100V30h3v70M180 33h42M201 30l-18 6M201 30l24 8" stroke="rgba(197,160,89,.9)" stroke-width="1.2" fill="none"/>' + b + '<line x1="0" y1="99.5" x2="240" y2="99.5" stroke="rgba(197,160,89,.9)"/></svg>';
}
function applyFilters() {
  const cards = $$('.ds-pcard[data-type]');
  let visible = 0;
  cards.forEach(card => {
    const typeOk = filterState.type === 'all' || card.dataset.type === filterState.type;
    const statusOk = filterState.status === 'all' || card.dataset.status === filterState.status;
    const scale = Number(card.dataset.scale || 0);
    let scaleOk = true;
    if (filterState.scale === 'small') scaleOk = scale < 50000;
    if (filterState.scale === 'medium') scaleOk = scale >= 50000 && scale <= 100000;
    if (filterState.scale === 'large') scaleOk = scale > 100000;
    const qOk = !filterState.q || card.textContent.toLowerCase().includes(filterState.q);
    const show = typeOk && statusOk && scaleOk && qOk;
    card.hidden = !show;
    if (show) visible++;
  });
  const empty = $('#projectsEmpty'); if (empty) empty.hidden = visible > 0;
  const cnt = $('#projectsCount'); if (cnt) cnt.textContent = 'Показано ' + visible + ' из ' + cards.length;
}
function resetFilters() {
  filterState.type = 'all'; filterState.status = 'all'; filterState.scale = 'all'; filterState.q = '';
  $$('.filter-group').forEach(g => $$('.ds-chip', g).forEach((c, i) => { c.classList.toggle('is-active', i === 0); c.setAttribute('aria-pressed', String(i === 0)); }));
  const sc = $('#scaleFilter'); if (sc) sc.value = 'all';
  const q = $('#projectSearch'); if (q) q.value = '';
  applyFilters();
}
function initProjects() {
  $$('.ds-pcard-img').forEach((box, i) => { box.insertAdjacentHTML('afterbegin', skySVG(i)); const img = $('img', box); if (img) img.addEventListener('error', () => img.remove()); });
  applyFilters();
}

/* ================= CRM-ФОРМА ================= */
const FREE_DOMAINS = new Set(['gmail.com', 'mail.ru', 'yandex.ru', 'ya.ru', 'rambler.ru', 'bk.ru', 'inbox.ru', 'list.ru', 'mail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'me.com', 'live.com', 'proton.me', 'protonmail.com']);
function isCorporateEmail(v) { const p = v.split('@'); return p.length === 2 && p[1].includes('.') && !FREE_DOMAINS.has(p[1].toLowerCase()); }
function phoneMask(input) {
  const raw = input.value, pos = input.selectionStart ?? raw.length, before = raw.slice(0, pos).replace(/\D/g, '').length;
  let d = raw.replace(/\D/g, ''); if (!d) { input.value = ''; return; }
  if (d[0] === '8') d = '7' + d.slice(1); if (d[0] !== '7') d = '7' + d; d = d.slice(0, 11);
  let out = '+7';
  if (d.length > 1) out += ' (' + d.slice(1, 4);
  if (d.length >= 5) out += ') ' + d.slice(4, 7);
  if (d.length >= 8) out += '-' + d.slice(7, 9);
  if (d.length >= 10) out += '-' + d.slice(9, 11);
  input.value = out;
  let tp = out.length, seen = 0;
  for (let i = 0; i < out.length; i++) { if (/\d/.test(out[i])) seen++; if (seen === before) { tp = i + 1; break; } }
  if (before === 0) tp = 0;
  try { input.setSelectionRange(tp, tp); } catch (e) {}
}
function captureMarketing() {
  const params = new URLSearchParams(location.search);
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(k => { const el = $('input[name="' + k + '"]'); if (el) el.value = params.get(k) || ''; });
  const lp = $('#landingPageField'); if (lp) lp.value = location.pathname + location.search;
  const rf = $('#referrerField'); if (rf) rf.value = document.referrer || '';
}
function setContext(text) { const el = $('#formContext'); if (!el) return; el.textContent = text; el.hidden = false; }
function clearContext() { const el = $('#formContext'); if (!el) return; el.textContent = ''; el.hidden = true; }
function scrollToCta() { const c = $('#cta'); if (c) c.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
function setRequestType(t) { const s = $('#requestType'); if (s) { s.value = t; syncFileField(); } }
function setProjectOther() { const s = $('#project'); if (s) s.value = 'other'; }
function syncFileField() { const f = $('#fileField'), s = $('#requestType'); if (f && s) f.hidden = s.value !== 'Тендер'; }
function requestTender(id, title) { setRequestType('Тендер'); $('#tenderIdField').value = id; $('#documentField').value = ''; setContext('Заявка по тендеру ' + id + ' — ' + title); trackGoal('tender_request', { tender_id: id }); scrollToCta(); }
function requestDocument(name) { setRequestType('Документ'); $('#documentField').value = name; $('#tenderIdField').value = ''; setProjectOther(); setContext('Запрос документа: ' + name); trackGoal('document_request', { document: name }); scrollToCta(); }
function requestPresentation() { setRequestType('Презентация'); $('#documentField').value = 'Корпоративная презентация'; $('#tenderIdField').value = ''; setProjectOther(); setContext('Запрос корпоративной презентации (PDF)'); trackGoal('presentation_request'); scrollToCta(); }
function requestInvestor() { setRequestType('Инвестиции'); $('#documentField').value = ''; $('#tenderIdField').value = ''; setProjectOther(); setContext('Запрос условий соинвестирования'); trackGoal('investor_request'); scrollToCta(); }
const DRAFT_KEY = 'mmm_lead_draft_v1';
const DRAFT_FIELDS = ['company', 'inn', 'person', 'position', 'phone', 'email', 'requestType', 'project'];
let draftTimer = null;
function saveDraft() {
  const form = $('#crmForm'); if (!form) return;
  const data = {};
  DRAFT_FIELDS.forEach(k => { const el = form.elements[k]; if (el && el.value) data[k] = el.value; });
  if (Object.keys(data).length) store.set(DRAFT_KEY, data); else store.del(DRAFT_KEY);
}
function restoreDraft() {
  const data = store.get(DRAFT_KEY); if (!data) return;
  const form = $('#crmForm'); let any = false;
  DRAFT_FIELDS.forEach(k => { const el = form.elements[k]; if (el && data[k]) { el.value = data[k]; any = true; } });
  if (any) { syncFileField(); toast('Черновик формы восстановлен из браузера.', 'info'); }
}
const FILE_OK = ['pdf', 'docx', 'xlsx', 'zip'];
function validateFile(input) {
  const chip = $('#fileChip');
  const f = input.files && input.files[0];
  if (!f) { chip.hidden = true; return; }
  const ext = f.name.split('.').pop().toLowerCase();
  if (!FILE_OK.includes(ext)) { input.value = ''; chip.hidden = true; toast('Формат .' + ext + ' не поддерживается. Допустимы PDF, DOCX, XLSX, ZIP.', 'error'); return; }
  if (f.size > 20 * 1024 * 1024) { input.value = ''; chip.hidden = true; toast('Файл больше 20 МБ. Сожмите его или разбейте на части.', 'error'); return; }
  $('#fileName').textContent = f.name;
  $('#fileSize').textContent = f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(f.size / 1024)) + ' КБ';
  chip.hidden = false;
}
async function submitForm(e) {
  e.preventDefault();
  const form = e.currentTarget, status = $('#formStatus'), btn = $('#crmSubmit');
  status.classList.remove('error'); status.textContent = '';
  if (form.website && form.website.value) return;
  if (!form.reportValidity()) return;
  const email = $('#email'), emailErr = $('#emailError');
  
  if (!isCorporateEmail(email.value.trim())) {
    email.classList.add('is-invalid'); email.setAttribute('aria-invalid', 'true'); emailErr.hidden = false; email.focus();
    return;
  }
  email.classList.remove('is-invalid'); email.removeAttribute('aria-invalid'); emailErr.hidden = true;
  const data = Object.fromEntries(new FormData(form).entries());
  delete data.website; delete data.file;
  const f = $('#leadFile').files[0];
  
  if (f && !$('#fileField').hidden) { data.file_name = f.name; data.file_size = f.size; }
  
  if (!navigator.onLine && window.MMMPWA) {
  btn.disabled = true; btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
  const t = await window.MMMPWA.enqueueLead(data);
  btn.disabled = false; btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy');
  status.textContent = 'Заявка № ' + t + ' сохранена оффлайн — отправится автоматически при появлении сети.';
  toast('Заявка сохранена в очередь оффлайн', 'success');
  trackGoal('form_queue', { requestType: data.requestType, tender_id: data.tender_id || undefined });
  form.reset(); store.del(DRAFT_KEY); clearContext();
  $('#tenderIdField').value = ''; $('#documentField').value = '';
  $('#fileChip').hidden = true; syncFileField(); captureMarketing();
  return;
  }

  btn.disabled = true; btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
  const success = (ticket, demoMode) => {
    status.textContent = demoMode
      ? 'Заявка № ' + ticket + ' принята (демо-режим: API недоступен, сохранено локально). Менеджер свяжется в течение рабочего дня.'
      : 'Спасибо! Заявка № ' + ticket + ' отправлена. Менеджер свяжется с вами в течение рабочего дня.';
    toast('Заявка № ' + ticket + ' принята. Подтверждение — на корпоративную почту.', 'success');
    trackGoal('form_submit', { requestType: data.requestType, tender_id: data.tender_id || undefined });
    form.reset(); store.del(DRAFT_KEY); clearContext();
    $('#tenderIdField').value = ''; $('#documentField').value = '';
    $('#fileChip').hidden = true; syncFileField(); captureMarketing();
  };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
    const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data), signal: ctl.signal });
    clearTimeout(t);
    if (res.ok) { success('МММ-2026-' + (1000 + Math.floor(Math.random() * 9000)), false); }
    else if ([404, 405, 501].includes(res.status)) { await new Promise(r => setTimeout(r, 900)); demoLead(data, success); }
    else throw new Error('HTTP ' + res.status);
  } catch (err) { await new Promise(r => setTimeout(r, 900)); demoLead(data, success); }
  finally { btn.disabled = false; btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy'); }
}
function demoLead(data, success) {
  const ticket = 'МММ-2026-' + (1000 + Math.floor(Math.random() * 9000));
  const leads = store.get('mmm_leads') || [];
  leads.push({ ticket, at: new Date().toISOString(), ...data });
  store.set('mmm_leads', leads);
  success(ticket, true);
}
function initForm() {
  const form = $('#crmForm'); if (!form) return;
  captureMarketing(); restoreDraft(); syncFileField();
  form.addEventListener('submit', submitForm);
  $('#phone').addEventListener('input', e => phoneMask(e.target));
  const email = $('#email');
  const checkEmail = () => {
    const v = email.value.trim(); if (!v) return;
    const bad = !isCorporateEmail(v);
    email.classList.toggle('is-invalid', bad);
    email.setAttribute('aria-invalid', String(bad));
    $('#emailError').hidden = !bad;
  };
  email.addEventListener('blur', checkEmail);
  email.addEventListener('input', () => { if (email.classList.contains('is-invalid')) checkEmail(); });
  $('#requestType').addEventListener('change', syncFileField);
  $('#leadFile').addEventListener('change', e => validateFile(e.target));
  form.addEventListener('input', () => { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 400); });
}

/* ================= FAQ ================= */
function initFaq() {
  document.addEventListener('toggle', e => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.open) return;
    const grp = d.closest('.faq-group');
    if (grp) $$('details[open]', grp).forEach(o => { if (o !== d) o.open = false; });
  }, true);
}

/* ================= SMART TASKS ================= */
const ST_KEY = 'mmm_smart_tasks_v3';
const ST_SEED = [
	{ id: 't1', title: 'Подготовить еженедельный отчёт для команды', meta: 'Работа · Аналитика', freq: 'Каждую пятницу', next: new Date(2026, 11, 4, 10, 0).getTime(), missed: { label: '27 ноя · 10:00' } },
	{ id: 't2', title: 'Проверить почту', meta: 'Работа · Входящие', freq: 'Каждый день', next: new Date(2026, 11, 4, 9, 0).getTime(), missed: null },
	{ id: 't3', title: 'Оплатить сервисы', meta: 'Финансы', freq: 'Каждый месяц', next: new Date(2027, 0, 1, 12, 0).getTime(), missed: null }
];
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const pad = n => String(n).padStart(2, '0');
function fmtDate(ts) { const d = new Date(ts); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function toLocalInput(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function advance(ts, freq) {
  const d = new Date(ts);
  if (freq === 'Каждый день') d.setDate(d.getDate() + 1);
  else if (freq === 'По будням') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
  else if (freq === 'Каждую неделю') d.setDate(d.getDate() + 7);
  else if (freq === 'Каждую пятницу') { d.setDate(d.getDate() + 1); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); }
  else if (freq === 'Каждый месяц') { const day = d.getDate(); d.setMonth(d.getMonth() + 1); if (d.getDate() !== day) d.setDate(0); }
  else d.setDate(d.getDate() + 7);
  return d.getTime();
}
function defaultNext(freq) { const n = new Date(); n.setSeconds(0, 0); n.setMinutes(n.getMinutes() + 30); return advance(n.getTime(), freq); }
const ST = { state: 'loading', tasks: [], done: new Set(), recognition: null, listening: false };
function stSave() { store.set(ST_KEY, { tasks: ST.tasks }); }
function stBadge() { const b = $('#stBadge'); if (b) b.textContent = ST.tasks.length; }
function renderStShell() {
  const el = document.createElement('div');
  el.className = 'st-overlay'; el.id = 'stOverlay'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<div class="st-panel" role="dialog" aria-modal="true" aria-labelledby="stTitle">' +
    '<button class="st-close" type="button" data-action="st-close" aria-label="Закрыть">✕</button>' +
    '<div class="ds-st-head"><h3 class="ds-st-title" id="stTitle">Smart Tasks</h3><div class="ds-st-tools">' +
    '<button class="ds-st-icon" type="button" id="stMicBtn" data-action="st-mic" aria-label="Голосовое создание задачи" title="Голосовое создание">' +
    '<img src="' + ASSETS.mic + '" alt="" width="24" height="25" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-flex\'">' +
    '<span class="st-mic-fallback">' + IC.mic + '</span></button>' +
    '<button class="ds-btn ds-btn--solid ds-btn--sm" type="button" data-action="st-create-open" id="stCreateBtn"><span>Создать</span></button></div></div>' +
    '<p class="ds-st-sub" id="stSub">Загружаем повторяющиеся задачи…</p>' +
    '<div class="st-demo" id="stDemo"><span class="st-demo-label">Демо состояний:</span>' +
    [['success', 'Success'], ['loading', 'Loading'], ['error', 'Error'], ['empty', 'Empty']].map(s => '<button type="button" class="ds-chip" data-action="st-demo" data-state="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>' +
    '<div class="st-content" id="stContent"></div>' +
    '<div class="st-create" id="stCreate" hidden><h3>Новая повторяющаяся задача</h3>' +
    '<label class="ds-field"><span class="ds-label">Название</span><input class="ds-input" type="text" id="stNewTitle" placeholder="Например: Проверить почту" maxlength="80"></label>' +
    '<label class="ds-field"><span class="ds-label">Частота</span><select class="ds-select" id="stNewFreq">' +
    ['Каждый день', 'По будням', 'Каждую неделю', 'Каждую пятницу', 'Каждый месяц'].map(f => '<option' + (f === 'Каждую неделю' ? ' selected' : '') + '>' + f + '</option>').join('') + '</select></label>' +
    '<label class="ds-field"><span class="ds-label">Дата и время первого выполнения</span><input class="ds-input" type="datetime-local" id="stNewDate"></label>' +
    '<div class="st-create-actions"><button type="button" class="ds-btn ds-btn--ghost ds-btn--sm" data-action="st-create-cancel" id="stCreateCancel"><span>Отмена</span></button>' +
    '<button type="button" class="ds-btn ds-btn--solid ds-btn--sm" data-action="st-create-confirm" id="stCreateConfirm"><span>Создать</span></button></div></div>' +
    '</div>';
  document.body.appendChild(el);
  el.addEventListener('click', e => { if (e.target === el) stClose(); });
  $('#stNewFreq').addEventListener('change', e => { $('#stNewDate').value = toLocalInput(defaultNext(e.target.value)); });
  $('#stCreate').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName !== 'SELECT') { e.preventDefault(); stCreateSubmit(); }
    if (e.key === 'Escape') { e.stopPropagation(); stCreateClose(); }
  });
}
function stTaskHTML(t) {
  const done = ST.done.has(t.id);
  return '<div class="ds-task' + (t.missed ? ' is-missed' : '') + (done ? ' is-done' : '') + '" data-id="' + t.id + '">' +
    (t.missed ? '<div class="ds-task-tag">Есть пропуск</div>' : '') +
    '<h3 class="ds-task-title">' + esc(t.title) + '</h3>' +
    (t.meta ? '<div class="ds-task-meta">' + esc(t.meta) + '</div>' : '') +
    '<span class="ds-task-freq">' + esc(t.freq) + '</span>' +
    '<div class="ds-task-next">' + (t.missed ? '<strong>Пропущено: ' + esc(t.missed.label) + '</strong><br>' : '') + 'Следующее: ' + fmtDate(t.next) + '</div>' +
    (done ? '<span class="ds-badge ds-badge--success ds-badge--sm">Выполнено ✓</span>' :
      '<div class="ds-task-actions"><button type="button" class="ds-btn ds-btn--solid ds-btn--sm" data-action="st-done" data-id="' + t.id + '"><span>Выполнить</span></button>' +
      '<button type="button" class="ds-btn ds-btn--ghost ds-btn--sm" data-action="st-skip" data-id="' + t.id + '"><span>Пропустить</span></button></div>') +
    '</div>';
}
function stSkeleton() {
  return '<div class="ds-sk-card" aria-hidden="true"><div class="ds-sk" style="height:14px;width:70%"></div><div class="ds-sk" style="height:10px;width:50%;margin-top:10px"></div><div class="ds-sk" style="height:18px;width:90px;margin-top:10px"></div><div class="ds-sk" style="height:10px;width:60%;margin-top:12px"></div><div style="display:flex;gap:8px;margin-top:12px"><div class="ds-sk" style="height:44px;flex:1"></div><div class="ds-sk" style="height:44px;flex:1"></div></div></div>';
}
function stRender() {
  const c = $('#stContent'), sub = $('#stSub');
  $$('#stDemo .ds-chip').forEach(b => b.classList.toggle('is-active', b.dataset.state === ST.state));
  c.removeAttribute('aria-busy');
  if (ST.state === 'loading') {
    sub.textContent = 'Загружаем повторяющиеся задачи…';
    c.setAttribute('aria-busy', 'true');
    c.innerHTML = stSkeleton() + stSkeleton() + stSkeleton();
  } else if (ST.state === 'error') {
    sub.textContent = 'Ошибка загрузки';
    c.innerHTML = '<div class="ds-st-state" role="alert"><span class="ds-st-ic ds-st-ic--error">' +
      '<img src="' + ASSETS.err + '" alt="" width="56" height="56" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'">' + IC.alert + '</span>' +
      '<h4>Не удалось загрузить задачи</h4><p>Проверьте подключение к интернету и попробуйте ещё раз.</p><div class="ds-st-actions"><button type="button" class="ds-btn ds-btn--solid ds-btn--sm" data-action="st-retry"><span>Повторить запрос</span></button><button type="button" class="ds-btn ds-btn--link ds-btn--sm" data-action="st-settings"><span>Настройки</span></button></div></div>';
  } else if (ST.state === 'empty') {
    sub.textContent = 'Список пуст'; stBadge();
    c.innerHTML = '<div class="ds-st-state"><span class="ds-st-ic ds-st-ic--empty">' +
      '<img src="' + ASSETS.empty + '" alt="" width="56" height="56" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'">' + IC.tasks + '</span>' +
      '<h4>Пока нет повторяющихся задач</h4><p>Создайте первую задачу с повторением — и важные дела не останутся без внимания.</p><div class="ds-st-actions"><button type="button" class="ds-btn ds-btn--solid ds-btn--sm" data-action="st-create-open"><span>Создать задачу</span></button></div></div>';
  } else {
    sub.textContent = 'Повторяющиеся задачи · ' + ST.tasks.length; stBadge();
    c.innerHTML = ST.tasks.map(stTaskHTML).join('');
  }
}
function stLoad() {
  ST.state = 'loading'; stRender();
  setTimeout(() => {
    const saved = store.get(ST_KEY);
    ST.tasks = (saved && Array.isArray(saved.tasks)) ? saved.tasks : ST_SEED.map(t => ({ ...t }));
    ST.done.clear();
    ST.state = ST.tasks.length ? 'success' : 'empty';
    stRender(); if (!saved) stSave();
  }, 700);
}
function stOpen() { openModal($('#stOverlay')); stLoad(); }
function stClose() { stCreateClose(); stStopVoice(); closeModal($('#stOverlay')); }
function stDone(id) {
  const t = ST.tasks.find(x => x.id === id); if (!t) return;
  const snapshot = { ...t, missed: t.missed ? { ...t.missed } : null };
  t.next = advance(t.next, t.freq); t.missed = null;
  ST.done.add(id); stRender(); stSave();
  toast('Задача выполнена. Следующее повторение: ' + fmtDate(t.next), 'success', {
    label: 'Отменить', fn: () => {
      const i = ST.tasks.findIndex(x => x.id === id);
      if (i > -1) ST.tasks[i] = snapshot;
      ST.done.delete(id); stRender(); stSave();
    }
  });
}
function stSkip(id) {
  const t = ST.tasks.find(x => x.id === id); if (!t) return;
  t.missed = null; t.next = advance(t.next, t.freq);
  stRender(); stSave();
  toast('Пропущено. Перенесено на ' + fmtDate(t.next), 'info');
}
function stCreateOpen(prefill) {
  const m = $('#stCreate');
  $('#stNewTitle').value = (prefill && prefill.title) || '';
  $('#stNewFreq').value = (prefill && prefill.freq) || 'Каждую неделю';
  $('#stNewDate').value = toLocalInput((prefill && prefill.next) || defaultNext($('#stNewFreq').value));
  m.hidden = false;
  setTimeout(() => $('#stNewTitle').focus(), 50);
}
function stCreateClose() { const m = $('#stCreate'); if (m && !m.hidden) { m.hidden = true; const b = $('#stCreateBtn'); if (b) b.focus(); } }
function stCreateSubmit() {
  const title = $('#stNewTitle').value.trim();
  if (!title) { $('#stNewTitle').focus(); toast('Укажите название задачи.', 'error'); return; }
  const freq = $('#stNewFreq').value, dv = $('#stNewDate').value;
  if (!dv) { $('#stNewDate').focus(); toast('Укажите дату первого выполнения.', 'error'); return; }
  const next = new Date(dv).getTime();
  if (isNaN(next)) { $('#stNewDate').focus(); return; }
  ST.tasks.push({ id: 't' + Date.now(), title: title.charAt(0).toUpperCase() + title.slice(1), meta: 'Пользовательская', freq, next, missed: null });
  stCreateClose(); ST.state = 'success'; stRender(); stSave();
  toast('Задача создана · следующее: ' + fmtDate(next), 'success');
}
function stStopVoice() {
  ST.listening = false;
  const b = $('#stMicBtn'); if (b) b.classList.remove('is-listening');
  if (ST.state === 'success') $('#stSub').textContent = 'Повторяющиеся задачи · ' + ST.tasks.length;
}
function stVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { stCreateOpen(); toast('Голосовой ввод недоступен в этом браузере — создайте задачу вручную.', 'info'); return; }
  if (!ST.recognition) {
    const r = new SR(); r.lang = 'ru-RU'; r.interimResults = false; r.maxAlternatives = 1;
    r.onstart = () => { ST.listening = true; $('#stMicBtn').classList.add('is-listening'); $('#stSub').textContent = '🎙 Слушаю… говорите название задачи'; };
    r.onresult = ev => {
      const text = ev.results[0][0].transcript.trim();
      $('#stSub').textContent = 'Распознано: «' + text + '»';
      const low = text.toLowerCase();
      let freq = 'Каждую неделю';
      if (low.includes('каждый день') || low.includes('ежедневн')) freq = 'Каждый день';
      else if (low.includes('каждый месяц') || low.includes('ежемесячн')) freq = 'Каждый месяц';
      else if (low.includes('каждую пятницу') || low.includes('по пятницам')) freq = 'Каждую пятницу';
      else if (low.includes('по будням')) freq = 'По будням';
      stCreateOpen({ title: text.charAt(0).toUpperCase() + text.slice(1), freq, next: defaultNext(freq) });
    };
    r.onerror = ev => {
      const msg = ev.error === 'no-speech' ? 'Речь не обнаружена. Попробуйте ещё раз.' :
        ev.error === 'not-allowed' ? 'Доступ к микрофону запрещён. Разрешите его в настройках браузера.' :
        ev.error === 'network' ? 'Ошибка сети при распознавании. Проверьте подключение.' : 'Ошибка распознавания речи.';
      toast(msg, 'error'); stStopVoice();
    };
    r.onend = stStopVoice;
    ST.recognition = r;
  }
  if (ST.listening) { ST.recognition.stop(); return; }
  try { ST.recognition.start(); } catch (e) { ST.recognition.stop(); setTimeout(() => { try { ST.recognition.start(); } catch (_) {} }, 120); }
}
function stDemo(state) {
  if (state === 'success') { ST.tasks = ST_SEED.map(t => ({ ...t })); ST.done.clear(); ST.state = 'success'; stRender(); }
  else if (state === 'loading') stLoad();
  else if (state === 'empty') { ST.tasks = []; ST.state = 'empty'; stRender(); }
  else { ST.state = 'error'; stRender(); }
}
function initSmartTasks() {
  renderStShell();
  if (new URLSearchParams(location.search).get('demo') === '1') {
    setTimeout(() => {
      openModal($('#stOverlay'));
      const states = ['loading', 'error', 'empty', 'success']; let i = 0;
      const tick = () => { if (i >= states.length) return; stDemo(states[i++]); setTimeout(tick, 1600); };
      tick();
    }, 400);
  }
}

/* ================= ДЕЛЕГИРОВАНИЕ ================= */
document.addEventListener('click', e => {
  const navLink = e.target.closest('.site-nav a');
  if (navLink) toggleMenu(false);
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const a = t.dataset.action;
  if (a === 'menu-toggle') toggleMenu();
  else if (a === 'theme-toggle') toggleTheme();
  else if (a === 'toast-close') dismissToast(t.closest('.ds-toast'));
  else if (a === 'toast-action') { const el = t.closest('.ds-toast'); if (el && el._action) el._action(); dismissToast(el); }
  else if (a === 'open-login') { const m = $('#loginModal'); if (m) openModal(m); }
  else if (a === 'modal-close') closeModal($('#' + t.dataset.modal));
  else if (a === 'account-request') { closeModal($('#accountModal')); if (HOME) requestDocument(t.dataset.doc); else location.href = 'indexV7.html#cta'; }
  else if (a === 'request-presentation') requestPresentation();
  else if (a === 'request-document') requestDocument(t.dataset.doc);
  else if (a === 'request-investor') requestInvestor();
  else if (a === 'request-tender') requestTender(t.dataset.id, t.dataset.title);
  else if (a === 'filter-chip') {
    const grp = t.dataset.group, val = t.dataset.value;
    const wasActive = t.classList.contains('is-active');
    const target = (wasActive && val !== 'all') ? 'all' : val;
    filterState[grp] = target;
    $$('.ds-chip[data-group="' + grp + '"]').forEach(c => { const on = c.dataset.value === target; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', String(on)); });
    applyFilters();
  }
  else if (a === 'filter-reset') resetFilters();
  else if (a === 'search-apply') { const q = $('#projectSearch'); if (q) { q.focus(); applyFilters(); } }
  else if (a === 'file-clear') { $('#leadFile').value = ''; $('#fileChip').hidden = true; }
  else if (a === 'st-open') stOpen();
  else if (a === 'st-close') stClose();
  else if (a === 'st-demo') stDemo(t.dataset.state);
  else if (a === 'st-done') stDone(t.dataset.id);
  else if (a === 'st-skip') stSkip(t.dataset.id);
  else if (a === 'st-create-open') stCreateOpen();
  else if (a === 'st-create-cancel') stCreateClose();
  else if (a === 'st-create-confirm') stCreateSubmit();
  else if (a === 'st-mic') stVoice();
  else if (a === 'st-retry') stLoad();
  else if (a === 'st-settings') toast('Раздел настроек повторений в разработке.', 'info');
});
document.addEventListener('input', e => {
  if (e.target.id === 'projectSearch') { filterState.q = e.target.value.trim().toLowerCase(); applyFilters(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'scaleFilter') { filterState.scale = e.target.value; applyFilters(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const create = $('#stCreate');
    if (create && !create.hidden) { stCreateClose(); return; }
    if (activeModal) { if (activeModal.id === 'stOverlay') stClose(); else closeModal(activeModal); return; }
    toggleMenu(false);
  }
  trapFocus(e);
});
document.addEventListener('submit', e => { if (e.target.id === 'loginForm') loginSubmit(e); });

/* ================= СТАРТ ================= */
renderHeader();
renderFooter();
renderModals();
$$('.ds-modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) closeModal(m); }));
initScroll();
initReveal();
if (HOME) { initProjects(); initForm(); initSmartTasks(); }
else initFaq();

/* ================= МОСТ ДЛЯ PWA И ЧАТ-АССИСТЕНТА ================= */
window.MMMUI = { toast: toast };
window.MMM = {
home: HOME,
toast: toast, trackGoal: trackGoal,
request: { tender: requestTender, document: requestDocument, presentation: requestPresentation, investor: requestInvestor },
openForm(fields, opts) {
opts = opts || {};
const f = $('#crmForm'); if (!f) return false;
if (fields) Object.keys(fields).forEach(k => { if (f.elements[k]) f.elements[k].value = fields[k]; });
if (opts.file) setRequestType('Тендер');
syncFileField(); saveDraft();
if (opts.scroll !== false) scrollToCta();
if (opts.file) setTimeout(() => { const i = $('#leadFile'); if (i) i.focus(); }, 400);
return true;
},
addTask(t) {
const data = store.get(ST_KEY) || { tasks: ST_SEED.map(x => ({ ...x })) };
data.tasks.push(t); store.set(ST_KEY, data);
if (HOME) { ST.tasks = data.tasks; if (ST.state !== 'loading') ST.state = 'success'; if ($('#stContent')) stRender(); stBadge(); }
return true;
},
openTasks() { if (HOME) stOpen(); else location.href = 'indexV7.html'; }
};

})();