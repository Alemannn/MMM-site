/* МММ PWA · клиент: регистрация SW, обновления, статус сети, установка,
   очередь заявок, системная тема. Подключается ПОСЛЕ site.js. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const toast = (m, t, a) => {
  const fn = window.MMMUI ? window.MMMUI.toast : (typeof window.toast === 'function' ? window.toast : null);
  if (fn) fn(m, t, a);
};
const DB_NAME = 'mmm-pwa-db', STORE = 'leads', SYNC_TAG = 'mmm-lead-sync';
const ticket = () => 'МММ-2026-' + (1000 + Math.floor(Math.random() * 9000));

/* ---------- IndexedDB (та же схема, что в sw.js) ---------- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'ticket' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const allLeads = db => reqP(db.transaction(STORE).objectStore(STORE).getAll());
const delLead = (db, t) => reqP(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(t));

let swReg = null;
async function enqueueLead(data) {
  const t = ticket(), db = await idb();
  await reqP(db.transaction(STORE, 'readwrite').objectStore(STORE).add({ ticket: t, at: new Date().toISOString(), data: data }));
  registerSync();
  updateQueueUI();
  return t;
}
async function registerSync() {
  if (!('serviceWorker' in navigator)) return false;
  try {
    const reg = swReg || await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(rej, 3000))
    ]);
    if ('sync' in reg) { await reg.sync.register(SYNC_TAG); return true; }
  } catch (_) {}
  return false;                                           // Safari/Firefox → fallback по событию online
}
async function flushQueue() {
  if (!navigator.onLine) return;
  if ('serviceWorker' in navigator) {
    try {
      const reg = swReg || await navigator.serviceWorker.ready;
      if (reg.active) { reg.active.postMessage({ type: 'MMM_FLUSH' }); return; }
    } catch (_) {}
  }
  clientFlush();                                          // браузер без SW
}
async function clientFlush() {
  try {
    const db = await idb(), leads = await allLeads(db), sent = [];
    for (const l of leads) {
      try {
        const r = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(l.data) });
        if (r.ok || [404, 405, 501].includes(r.status)) { await delLead(db, l.ticket); sent.push(l.ticket); }
        else break;
      } catch (_) { break; }
    }
    if (sent.length) toast('Оффлайн-заявки отправлены: ' + sent.join(', '), 'success');
    updateQueueUI();
  } catch (_) {}
}
window.MMMPWA = {
  enqueueLead: enqueueLead, flushQueue: flushQueue,
  queueCount: async () => { try { return (await allLeads(await idb())).length; } catch (_) { return 0; } }
};

/* ---------- статус соединения + очередь ---------- */
let wasOnline = navigator.onLine;
function ensureBar() {
  let b = $('#offlineBar');
  if (!b) {
    b = document.createElement('div');
    b.id = 'offlineBar'; b.className = 'offline-bar'; b.setAttribute('role', 'status'); b.hidden = true;
    b.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 10v4m0 3h.01"/></svg><span id="offlineBarText"></span><b class="offline-queue" id="offlineQueue" hidden></b>';
    document.body.appendChild(b);
  }
  return b;
}
async function updateQueueUI() {
  const n = await window.MMMPWA.queueCount();
  const online = navigator.onLine, bar = ensureBar();
  const q = $('#offlineQueue');
  if (q) { q.hidden = !n; q.textContent = 'В очереди: ' + n; }
  bar.hidden = online && !n;
  $('#offlineBarText').textContent = online
    ? 'Соединение восстановлено — отправляем сохранённые заявки…'
    : 'Оффлайн-режим: показана сохранённая версия. Заявки сохранятся и отправятся автоматически.';
  const lbl = $('#crmSubmit span');
  if (lbl) {
    if (!lbl.dataset.onlineLabel) lbl.dataset.onlineLabel = lbl.textContent;
    lbl.textContent = online ? lbl.dataset.onlineLabel : 'Сохранить заявку оффлайн';
  }
}
function updateConn(notify) {
  const online = navigator.onLine, el = $('#connStatus');
  if (el) {
    el.dataset.state = online ? 'online' : 'offline';
    const t = el.querySelector('.conn-text');
    if (t) t.textContent = online ? 'Онлайн' : 'Оффлайн';
    el.title = online ? 'Соединение активно' : 'Нет соединения — данные из кэша';
  }
  document.body.classList.toggle('is-offline', !online);
  updateQueueUI();
  if (notify && online !== wasOnline) {
    toast(online ? 'Соединение восстановлено' : 'Нет соединения. Приложение работает оффлайн.', online ? 'success' : 'error');
    if (online) flushQueue();
  }
  wasOnline = online;
}
addEventListener('online', () => updateConn(true));
addEventListener('offline', () => updateConn(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateQueueUI(); });

/* ---------- установка на домашний экран ---------- */
let installEvt = null;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); installEvt = e;
  const b = $('#installBtn'); if (b) b.hidden = false;
});
document.addEventListener('click', async e => {
  if (!(e.target instanceof Element)) return;
  const b = e.target.closest('[data-action="pwa-install"]');
  if (!b) return;
  if (installEvt) {
    installEvt.prompt();
    const r = await installEvt.userChoice;
    if (r.outcome === 'accepted') toast('Приложение устанавливается…', 'success');
    installEvt = null; b.hidden = true;
  } else if (isIOS && !standalone) {
    toast('Установка на iPhone/iPad: Поделиться → «На экран “Домой”».', 'gold');
  } else {
    toast('Установка: меню браузера → «Установить приложение».', 'info');
  }
});
addEventListener('appinstalled', () => {
  const b = $('#installBtn'); if (b) b.hidden = true;
  toast('МММ установлено на устройство', 'success');
});
if (isIOS && !standalone) { const b = $('#installBtn'); if (b) b.hidden = false; }

/* ---------- тема: системная (prefers-color-scheme) + meta theme-color ---------- */
const COLORS = { dark: '#070D1E', light: '#FAFAF7' };
function syncMeta() {
  const m = $('#metaTheme');
  if (m) m.content = COLORS[document.documentElement.dataset.theme] || COLORS.dark;
}
new MutationObserver(syncMeta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
try {
  if (!localStorage.getItem('mmm-theme')) {               // ручной выбор пользователя важнее системы
    const mq = matchMedia('(prefers-color-scheme: light)');
    if (mq.addEventListener) mq.addEventListener('change', ev => {
      if (!localStorage.getItem('mmm-theme')) document.documentElement.dataset.theme = ev.matches ? 'light' : 'dark';
    });
  }
} catch (_) {}

/* ---------- Service Worker: регистрация, обновления, прогрев кэша ---------- */
let hadController = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
let refreshing = false;
function offerUpdate(worker) {
  toast('Доступна новая версия приложения.', 'gold', { label: 'Обновить', fn: () => worker.postMessage({ type: 'MMM_SKIP_WAITING' }) });
}

function warm(reg) {
  const files = [
    'images/skyscraper.png',
    'images/projects/opt/complex-400.webp',
    'images/projects/opt/complex-800.webp',
    'images/projects/opt/complex-1600.webp',
    'images/projects/opt/gallery-400.webp',
    'images/projects/opt/gallery-800.webp',
    'images/projects/opt/gallery-1600.webp',
    'images/projects/opt/logichub-400.webp',
    'images/projects/opt/logichub-800.webp',
    'images/projects/opt/logichub-1600.webp',
    'images/projects/opt/mmmplaza-400.webp',
    'images/projects/opt/mmmplaza-800.webp',
    'images/projects/opt/mmmplaza-1600.webp',
    'images/projects/opt/park-400.webp',
    'images/projects/opt/park-800.webp',
    'images/projects/opt/park-1600.webp',
    'images/projects/opt/technoprom-400.webp',
    'images/projects/opt/technoprom-800.webp',
    'images/projects/opt/technoprom-1600.webp'
  ];
  const urls = files.map(f => new URL(f, location.href).href);
  const send = () => { if (reg.active) reg.active.postMessage({ type: 'MMM_WARM', urls: urls }); };
  if ('requestIdleCallback' in window) requestIdleCallback(send, { timeout: 4000 }); else setTimeout(send, 2500);
}

if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (nw) nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(nw);
        });
      });
      warm(reg);
      flushQueue();                                       // добить очередь прошлой сессии
    }).catch(err => console.warn('[МММ PWA] SW не зарегистрирован:', err));
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // первый claim — без перезагрузки
    if (refreshing) return;
    refreshing = true; location.reload();
  });
  navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'MMM_SYNCED' && d.tickets && d.tickets.length) {
      toast('Оффлайн-заявки отправлены: ' + d.tickets.join(', '), 'success');
      updateQueueUI();
    }
  });
}
addEventListener('pagehide', () => { try { sessionStorage.setItem('mmm-last-url', location.href); } catch (_) {} });
updateConn(false);
syncMeta();
})();