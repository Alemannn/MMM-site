/* МММ PWA · Service Worker.
   РЕЛИЗ = смена VERSION: старые кэши удалятся, пользователь получит тост «Обновить». */
'use strict';

const VERSION = 'v1.3.0';
const PREFIX = 'mmm';
const C = {
  shell: PREFIX + '-shell-' + VERSION,
  pages: PREFIX + '-pages-' + VERSION,
  static: PREFIX + '-static-' + VERSION,
  images: PREFIX + '-images-' + VERSION,
  fonts: PREFIX + '-fonts-' + VERSION
};
const CURRENT = Object.values(C);
const IMG_RE = /\.(png|jpe?g|jfif|webp|avif|gif|svg|ico)$/i;
const asset = p => new URL(p, self.location).href;
const OFFLINE_URL = asset('offline.html');
const HOME_URL = asset('indexV7.html');
const NAV_TIMEOUT = 3000;
const SYNC_TAG = 'mmm-lead-sync';
const LIMITS = { [C.images]: 60, [C.fonts]: 30, [C.pages]: 25, [C.static]: 80 };

/* App Shell: критичное — при ошибке установка повторится; остальное — по возможности */
const CRITICAL = ['indexV7.html', 'offline.html', 'tokens.css', 'components.css', 'pwa.css',
'chat.css', 'site.js', 'chat.js', 'pwa.js', 'manifest.json', 'icons/icon.svg'].map(asset);
const OPTIONAL = ['./', 'faq.html', 'images/logo.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png'].map(asset);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(C.shell);
    await Promise.all(CRITICAL.map(u => cache.add(u)));
    await Promise.all(OPTIONAL.map(u => cache.add(u).catch(() => {})));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const name of await caches.keys())
      if (name.startsWith(PREFIX + '-') && !CURRENT.includes(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'MMM_SKIP_WAITING') self.skipWaiting();
  else if (d.type === 'MMM_WARM' && Array.isArray(d.urls)) e.waitUntil(warm(d.urls));
  else if (d.type === 'MMM_FLUSH') e.waitUntil(flushLeads());
});

/* ---------- маршрутизация ---------- */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // POST — очередь IndexedDB + sync
  const url = new URL(req.url);
  if (!url.protocol.startsWith('http')) return;
  if (url.origin === self.location.origin && url.pathname.includes('/api/')) return; // API — только сеть
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(networkFirstPage(req)); return;         // HTML — Network First
  }
  if (url.origin === self.location.origin) {
    if (req.destination === 'image' || IMG_RE.test(url.pathname)) {
      e.respondWith(cacheFirst(req, C.images, true)); return;   // фото — Cache First
    }
    e.respondWith(swr(req, C.static, e)); return;         // css/js — Stale-While-Revalidate
  }
  if (url.hostname.endsWith('gstatic.com')) { e.respondWith(cacheFirst(req, C.fonts, false)); return; }
  if (url.hostname.endsWith('googleapis.com')) e.respondWith(swr(req, C.fonts, e));
});

/* ---------- стратегии ---------- */
async function networkFirstPage(req) {
  try {
    const res = await fetchTimeout(req, NAV_TIMEOUT);
    if (res.ok && res.type === 'basic') {
      const cache = await caches.open(C.pages);
      await cache.put(req, res.clone());
      trim(C.pages);
    }
    if (res.ok) return res;
    throw new Error('HTTP ' + res.status);
  } catch (_) {
    const hit = await caches.match(req, { ignoreSearch: true }); // ?pwa=1, ?demo=1 → та же страница
    return hit || (await caches.match(OFFLINE_URL)) ||
      new Response('<h1>Оффлайн</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}
async function cacheFirst(req, name, placeholder) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    await putSafe(cache, req, res);
    trim(name);
    return res;
  } catch (_) {
    return placeholder ? svgPlaceholder() : Response.error();
  }
}
async function swr(req, name, e) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const net = fetch(req).then(async res => { await putSafe(cache, req, res); trim(name); return res; }).catch(() => null);
  if (hit) { e.waitUntil(net); return hit; }              // показываем кэш, обновляем фоном
  return (await net) || Response.error();
}
function fetchTimeout(req, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(req, { signal: ctl.signal }).finally(() => clearTimeout(t));
}
async function putSafe(cache, req, res) {
  if (!res || res.status === 206 || res.type === 'opaqueredirect') return;
  if (!res.ok && res.type !== 'opaque') return;           // opaque (шрифты) кэшировать можно
  try { await cache.put(req, res.clone()); } catch (_) {}
}
async function trim(name) {
  try {
    const max = LIMITS[name]; if (!max) return;
    const cache = await caches.open(name);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
  } catch (_) {}
}
async function warm(urls) {                               // прогрев фото (lazy-изображения не попадут в кэш сами)
  const cache = await caches.open(C.images);
  await Promise.all(urls
    .filter(u => { try { return new URL(u).origin === self.location.origin; } catch (_) { return false; } })
    .map(u => cache.add(u).catch(() => {})));
  trim(C.images);
}
function svgPlaceholder() {                               // оффлайн-заглушка фото: фирменный чертёж
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#0D1731"/><path d="M20 170V90h30v80M70 170V60h34v110M124 170V110h28v60M172 170V40h36v130M228 170V95h30v75M278 170V70h26v100" stroke="#C5A059" stroke-width="2" fill="none"/><line x1="0" y1="170" x2="320" y2="170" stroke="#C5A059"/></svg>';
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
}

/* ---------- очередь B2B-заявок: IndexedDB + Background Sync ---------- */
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('mmm-pwa-db', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('leads', { keyPath: 'ticket' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

let flushPromise = null;                                  // мьютекс: sync и message не отправят дважды
function flushLeads() {
  if (!flushPromise) flushPromise = doFlush().finally(() => { flushPromise = null; });
  return flushPromise;
}
async function doFlush() {
  const db = await openDB();
  const leads = await reqP(db.transaction('leads').objectStore('leads').getAll());
  const sent = [];
  try {
    for (const l of leads) {
      const res = await fetch('/api/lead', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(l.data)
      });
      /* Демо: API нет (404/405/501) — считаем доставленным, как demoLead на сайте.
         В проде оставьте только res.ok. */
      if (res.ok || [404, 405, 501].includes(res.status)) {
        await reqP(db.transaction('leads', 'readwrite').objectStore('leads').delete(l.ticket));
        sent.push(l.ticket);
      } else throw new Error('HTTP ' + res.status);
    }
  } catch (err) {
    if (sent.length) notifySynced(sent);
    throw err;                                            // Background Sync повторит позже
  }
  if (sent.length) notifySynced(sent);
}
async function notifySynced(tickets) {
  const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  ws.forEach(w => w.postMessage({ type: 'MMM_SYNCED', tickets }));
}
self.addEventListener('sync', e => { if (e.tag === SYNC_TAG) e.waitUntil(flushLeads()); });

/* ---------- push (задел; нужен сервер с VAPID — см. документацию) ---------- */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'МММ', {
    body: d.body || 'Новое событие в проектах МММ',
    icon: asset('icons/icon-192.png'), badge: asset('icons/icon-192.png'),
    tag: d.tag || 'mmm-news', data: { url: d.url || HOME_URL }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || HOME_URL;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) { w.focus(); if ('navigate' in w) w.navigate(url); return; }
    return self.clients.openWindow(url);
  }));
});