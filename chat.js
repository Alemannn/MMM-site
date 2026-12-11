/* МММ · Conversational UI: ассистент «Прораб».
   Виджет чата + локальный NLU (оффлайн/PWA) + API-клиент к Python-бэкенду.
   Демо-контракт сайта: API недоступен (404/405/501/timeout) -> локальный движок. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const HOME = document.body.dataset.page === 'home';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bridge = () => window.MMM || null;
const track = (g, d) => { const b = bridge(); if (b && b.trackGoal) b.trackGoal(g, d); else if (window.dataLayer) window.dataLayer.push({ event: g, ...(d || {}) }); };
const say = (msg, type) => { const b = bridge(); if (b && b.toast) b.toast(msg, type || 'info'); };
const pick = a => a[Math.floor(Math.random() * a.length)];
const delay = ms => new Promise(r => setTimeout(r, ms));
const API_BASE = window.MMM_CHAT_API || '';
const API_URL = API_BASE + '/api/chat';
const HKEY = 'mmm_chat_history_v1', CKEY = 'mmm_chat_consent_v1', OKEY = 'mmm_chat_outbox_v1',
      RKEY = 'mmm_chat_reminders_v1', BKEY = 'mmm_chat_bare_v1', PKEY = 'mmm_chat_proactive_v1',
      XKEY = 'mmm_chat_ctx_v1', UKEY = 'mmm_chat_uid_v1', SKEY = 'mmm_smart_tasks_v3', AKEY = 'mmm_chat_action';
let uid = store.get(UKEY);
if (!uid) { uid = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.set(UKEY, uid); }
let forcedOnline = null;
const isOnline = () => forcedOnline === null ? navigator.onLine : forcedOnline;
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const pad = n => String(n).padStart(2, '0');
const fmtTime = ts => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fmtWhen = ts => { const d = new Date(ts); return WD[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dayLabel = ts => { const d = new Date(ts); return WD[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
const norm = t => String(t || '').toLowerCase().replace(/ё/g, 'е').trim();
const yes = t => /^(да|ага|верно|подтверждаю|согласен|ок|okay|yes|давай|конечно|отправ)/.test(t);
const no = t => /^(нет|неа|не надо|no|отказ|не отправ)/.test(t);
const FREE_DOMAINS = new Set(['gmail.com', 'mail.ru', 'yandex.ru', 'ya.ru', 'rambler.ru', 'bk.ru', 'inbox.ru', 'list.ru', 'mail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'me.com', 'live.com', 'proton.me', 'protonmail.com']);

const KB = {
  projects: [
    { code: 'technoprom', title: 'Завод «ТехноПром»', type: 'industrial', typeRu: 'Промышленность', status: 'construction', statusRu: 'Строительство', area: '120 000 м²', term: '2024–2026', role: 'Генподряд', img: 'images/projects/opt/technoprom-800.webp' },
    { code: 'north', title: 'Логистический хаб «Север»', type: 'logistics', typeRu: 'Логистика', status: 'delivered', statusRu: 'Сдан', area: '85 000 м²', term: '2022–2024', role: 'EPC-контракт', img: 'images/projects/opt/logichub-800.webp' },
    { code: 'gallery', title: 'ТЦ «Галерея»', type: 'retail', typeRu: 'Ритейл', status: 'design', statusRu: 'Проектирование', area: '64 000 м²', term: '2025–2027', role: 'Техзаказчик', img: 'images/projects/opt/gallery-800.webp' },
    { code: 'plaza', title: 'БЦ «MMM Plaza»', type: 'office', typeRu: 'Офисы', status: 'construction', statusRu: 'Строительство', area: '43 000 м²', term: '2024–2026', role: 'Девелопмент', img: 'images/projects/opt/mmmplaza-800.webp' },
    { code: 'east', title: 'Индустриальный парк «Восток»', type: 'infrastructure', typeRu: 'Инфраструктура', status: 'construction', statusRu: 'Строительство', area: '210 000 м²', term: '2023–2027', role: 'Генподряд', img: 'images/projects/opt/park-800.webp' },
    { code: 'metall', title: 'ПК «Металл»', type: 'industrial', typeRu: 'Промышленность', status: 'delivered', statusRu: 'Сдан', area: '98 000 м²', term: '2021–2023', role: 'Генподряд', img: 'images/projects/opt/complex-800.webp' }
  ],
  tenders: [
    { id: 'T-2026-014', title: 'Поставка металлоконструкций', meta: 'Парк «Восток» · заявки до 30.11.2028' },
    { id: 'T-2026-021', title: 'Субподряд: монолитные работы', meta: 'Завод «ТехноПром» · допуск СРО' },
    { id: 'T-2026-033', title: 'Поставка вентиляционного оборудования', meta: 'БЦ «MMM Plaza» · приём КП' }
  ],
  docs: ['Корпоративная презентация', 'Реквизиты компании', 'Шаблон NDA', 'Устав и лицензии']
};
const TEXTS = {
  greeting: ['Здравствуйте! Я Прораб — ассистент строительной компании МММ. Подскажу по услугам, проектам и тендерам, помогу оставить заявку или создать задачу.', 'Добрый день! На связи Прораб, ассистент МММ. Могу показать проекты, актуальные тендеры и принять заявку на КП. С чего начнём?'],
  help: ['Умею: услуги и проекты МММ, тендеры и заявки, документы по запросу, задачи в Smart Tasks, встречи из Яндекс.Календаря, встречи ВКонтакте. Пишите своими словами — понимаю падежи и синонимы.', 'Вот что я умею: рассказать об услугах, показать проекты и тендеры, принять заявку на КП, запросить документы, создать задачу или напоминание. Выберите кнопку или напишите запрос.'],
  fallback: ['Извините, не понял запрос. Могу рассказать об услугах, показать проекты или тендеры — либо переформулируйте, пожалуйста.', 'Пока не разобрал фразу. Попробуйте, например: «Покажи проекты по логистике» или «Запросить КП».', 'Не уверен, что понял. Уточните, пожалуйста: проекты, тендеры, документы или заявка?'],
  cancelled: ['Отменил. Чем ещё помочь?', 'Хорошо, остановились. Что дальше?'],
  consent: ['Прежде чем принять заявку, нужно Ваше согласие на обработку персональных данных (152-ФЗ): компания, ИНН, ФИО, телефон и email. Данные хранятся в РФ и используются только для связи по заявке. Согласны?'],
  ask: { company: ['Как называется Ваша компания?', 'Укажите название компании — например, ООО «СтройИнвест».'], inn: ['ИНН компании? 10 цифр для юрлица или 12 для ИП.', 'Укажите ИНН — 10 или 12 цифр.'], person: ['Как к Вам обращаться? Фамилия и имя.', 'Представьтесь, пожалуйста: ФИО контактного лица.'], phone: ['Телефон для связи? Формат: +7 (999) 123-45-67.', 'Оставьте телефон — менеджер перезвонит в рабочее время.'], email: ['Корпоративный email? Публичные домены (gmail.com, mail.ru…) не подойдут.', 'Укажите рабочую почту на домене компании.'] },
  bad: { company: ['Название слишком короткое. Укажите полное наименование компании.'], inn: ['ИНН должен содержать 10 или 12 цифр. Попробуйте ещё раз.', 'Не похоже на ИНН: нужно 10 или 12 цифр без пробелов.'], person: ['Укажите, пожалуйста, имя и фамилию контактного лица.'], phone: ['Не разобрал номер. Пример: +7 (999) 123-45-67.'], email: ['Это публичный домен — для B2B-заявки нужна корпоративная почта, например name@company.ru.'] },
  thanks: ['Рад помочь! Если что — я на связи.', 'Пожалуйста! Обращайтесь, достроим и это 🙂'],
  howdy: ['На стройплощадке всё по графику 🙂 Чем помочь?', 'Работаю как кран-балка — без перебоев. Что подсказать?'],
  who: ['Я Прораб — диалоговый ассистент МММ. Понимаю русский язык, помогаю с заявками, тендерами и задачами. Договоры не подписываю — это к менеджеру.'],
  joke: ['Прораб говорит: «Сдаём объект в срок!» Заказчик: «А по документам?» Прораб: «И по документам тоже в срок» 🙂'],
  operator: ['Соединяю с менеджером. Отдел по работе с корпоративными клиентами: +7 (495) 000-00-00, b2b@mmm-stroy.ru (пн–пт, 10:00–19:00).', 'Передаю вопрос человеку. Напишите на b2b@mmm-stroy.ru или позвоните +7 (495) 000-00-00.'],
  badDate: ['Такой даты нет в календаре. Уточните, например: «12 декабря» или «в пятницу».'],
  pastDate: ['Эта дата уже прошла. Ставлю на будущее — уточните дату.'],
  proactive: ['Здравствуйте! Я Прораб, ассистент МММ. Подсказать по актуальным тендерам или проектам?']
};
const QR_MAIN = ['Услуги', 'Проекты', 'Тендеры', 'Запросить КП', 'Что ты умеешь?'];
const R = {
  base(text, extra) { return Object.assign({ text: text, quick_replies: [], carousel: null, card: null, list: null, actions: [] }, extra || {}); },
  qr(text, qr) { return R.base(text, { quick_replies: qr || QR_MAIN }); },
  ask(slot) { return R.base(pick(TEXTS.ask[slot])); },
  invalid(slot) { return R.base(pick(TEXTS.bad[slot] || TEXTS.fallback)); }
};

const INTENT_RULES = [
  ['cancel', /^(отмена|отмени|отменить|стоп|не надо|передумал|хватит|прекрати|не нужно|сброс)\b/],
  ['privacy_delete', /(удали|удалить|сотри|очисти)\w*\s+(мои\s+)?(данн|истори|переписк)|отзови согласие|забудь меня|очисти(ть)? чат/],
  ['operator', /(позови|позвать|соедини|свяжи)\w*\s+(менеджер|оператор|человек|сотрудник)|хочу (живого )?человек|^(оператор|менеджер)\b|живой человек|не хочу (с )?бот/],
  ['greeting', /^(привет|здравствуй|приветствую|здорово|хай|салют|добрый|доброе|начать)\b/],
  ['help', /что ты умеешь|^помощь\b|^команды\b|как (тобой )?пользоваться|что (можно|ты) (спросить|делаешь)|какие (есть )?команды/],
  ['tender_apply', /(подать|оставить|отправить)\w*\s+заявк\w*\s+(на|по)\s+тендер|(хочу|можно)\s+(участвовать|поучаствовать)\s+в\s+тендер|запис\w*\s+(на|в)\s+(тендер|закупк)|возьмите (нас|меня) субподряд|заявк\w*\s+по\s+тендер|t-?2026-?\d{3}/],
  ['tender_list', /тендер|закупк|субподряд/],
  ['create_reminder', /напомни\w*\s+(мне\s+)?через|(отложи|отложить|перенеси|перенести|сдвинь)\w*\s+(напоминан|встреч|событ)|напомни\w*\s+(завтра|в\s+\d)|через\s+\d+\s*(минут|час|день|дня|дней|недел)/],
  ['create_task', /(созда|добав|запиш|завед|сдела)\w*\s+(задач|напоминан)|мне нужно (не забыть|запомнить)|не забудь|напомни\w*\s+мне\s+(?!через)/],
  ['show_calendar', /(покажи|показать|какие|что)\s+(мои\s+)?(встреч|событ|план|расписан)|что у меня (на|в)\s|расписание на|календарь на|план на (неделю|завтра|сегодня)/],
  ['vk_meeting', /(создай|создать|организуй|запланируй)\w*\s+(встреч|событ|созвон)\w*\s+(в\s+)?(вк|вконтакте|vk)|событие (в\s+)?(вк|вконтакте|сообществе)|созвон в вк|анонс в сообществе/],
  ['request_document', /(пришлите|скиньте|дайте|нужен|нужна|хочу|отправьте)\s+(шаблон\s+)?(nda|нда|реквизит|устав|лиценз|презентац|документ)|корпоративн\w+ презентац|где (взять|скачать) (документы|реквизиты)|^документы\b/],
  ['investor_info', /(условия|как)\s+(со)?инвестир|хочу (вложиться|инвестировать|стать инвестором)|доходность|соинвестирован|инвестор/],
  ['create_lead', /(запросить|получить|нужно|нужен|нужна|хочу|пришлите)\s+(кп|коммерческ|расчет|смет)|оставить заявку|свяжитесь со мной|перезвоните|нужен генподряд/],
  ['services_info', /какие (у вас )?услуг|что вы строите|чем (вы )?занимает|(делаете|работаете) ли вы|генеральн\w+ подряд|полный цикл|\bepc\b|^услуги\b/],
  ['projects_search', /(покажи|показать|какие|найди|найти|есть ли)\s+(у вас\s+)?(проект|объект|стройк)|проект\w*\s+(по|в)\s|портфолио|ваши (объекты|проекты)|(строите|построили) ли вы|^проекты\b|покажи все проекты/],
  ['contacts', /где (ваш )?офис|(телефон|почта|email|мейл)\s+(отдела|для|менеджер)|как (с вами )?связаться|(часы|график) работы|как добраться|^контакты\b/],
  ['chitchat', /как (у тебя )?дела|^спасибо|^благодарю|кто ты|ты (робот|бот|человек)|расскажи анекдот/]
];
const STRONG = new Set(['show_calendar', 'tender_apply', 'tender_list', 'create_lead', 'projects_search', 'services_info', 'contacts', 'vk_meeting', 'request_document', 'investor_info', 'greeting', 'create_task', 'create_reminder']);
const detect = t => { for (const [name, re] of INTENT_RULES) if (re.test(t)) return name; return 'fallback'; };
const MONTH_KEYS = { январ: 0, феврал: 1, март: 2, апрел: 3, ма: 4, июн: 5, июл: 6, август: 7, сентябр: 8, октябр: 9, ноябр: 10, декабр: 11 };
const WD_KEYS = { понедельник: 1, вторник: 2, среду: 3, четверг: 4, пятницу: 5, субботу: 6, воскресенье: 0 };
function parseWhen(text) {
  const t = norm(text), now = new Date();
  let d = null, h = 10, m = 0, err = null;
  const tm = t.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (tm) { h = +tm[1]; m = +tm[2]; if (h > 23 || m > 59) err = 'time'; }
  const thr = t.match(/через\s+(\d+)\s*(минут\w*|час\w*|день|дня|дней|недел\w*)/);
  if (thr) { const n = +thr[1], u = thr[2]; const mins = n * (u.startsWith('минут') ? 1 : u.startsWith('час') ? 60 : /^(день|дня|дней)/.test(u) ? 1440 : 10080); return { ts: now.getTime() + mins * 60000, err: null }; }
  if (/послезавтра/.test(t)) d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  else if (/завтра/.test(t)) d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  else if (/сегодня/.test(t)) d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  else if (/вчера/.test(t)) d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const wd = t.match(/(?:в|во|на)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)/);
  if (wd) { const target = WD_KEYS[wd[1]]; d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((target - now.getDay() + 7) % 7)); if (d.toDateString() === now.toDateString() && (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes()))) d.setDate(d.getDate() + 7); }
  const dm = t.match(/\b(\d{1,2})\s+(январ\w*|феврал\w*|март\w*|апрел\w*|ма[йя]\w*|июн\w*|июл\w*|август\w*|сентябр\w*|октябр\w*|ноябр\w*|декабр\w*)/);
  if (dm) { const day = +dm[1]; const key = Object.keys(MONTH_KEYS).find(k => dm[2].startsWith(k)); const mo = key != null ? MONTH_KEYS[key] : null; const test = mo != null ? new Date(now.getFullYear(), mo, day) : null; if (!test || test.getDate() !== day || day < 1 || day > 31) return { ts: null, err: 'date' }; d = test; if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(now.getFullYear() + 1); }
  const dd = t.match(/\b(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\b/);
  if (dd && !dm) { const day = +dd[1], mo = +dd[2] - 1; const test = new Date(+dd[3] || now.getFullYear(), mo, day); if (test.getDate() !== day || test.getMonth() !== mo) return { ts: null, err: 'date' }; d = test; if (!dd[3] && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(now.getFullYear() + 1); }
  if (!d) { if (tm && !err) { d = new Date(now); d.setHours(h, m, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); } else return { ts: null, err: err }; }
  d.setHours(h, m, 0, 0);
  return { ts: d.getTime(), err: err };
}
function taskName(raw) {
  let m = raw.match(/["«']([^"»']{2,80})["»']/);
  if (m) return m[1];
  m = raw.match(/(?:задачу|задача|напоминание|напомни мне)\s+(.+?)(?:\s+(?:на|к|в|через|кажд\w+)\b|$)/i);
  if (m) { const name = m[1].trim().replace(/[.,!]+$/, ''); if (name.length >= 3 && !/^(на|к|в|через|кажд|завтра|сегодня|послезавтра)\b/i.test(name)) return name; }
  return null;
}
function entities(raw) {
  const t = norm(raw), e = {};
  let m = t.match(/t-?2026-?(\d{3})/) || t.match(/тендер\w*\s*(?:№\s*)?(\d{3})/);
  if (m) e.tender_id = 'T-2026-' + m[1];
  const w = parseWhen(t); if (w.ts) e.when = w; if (w.err) e.when_err = w.err;
  m = t.match(/через\s+(\d+)\s*(минут\w*|час\w*|день|дня|дней|недел\w*)/);
  if (m) { const u = m[2]; e.mins = +m[1] * (u.startsWith('минут') ? 1 : u.startsWith('час') ? 60 : /^(день|дня|дней)/.test(u) ? 1440 : 10080); }
  const name = taskName(raw); if (name) e.task_name = name;
  m = t.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/); if (m) e.email = m[0];
  m = raw.match(/(?:\+7|8)[\s(\-]*\d{3}[\s)\-]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/); if (m) e.phone = m[0];
  m = t.replace(/(?:\+7|8)[\s(\-]*\d{3}[\s)\-]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}/g, ' ').match(/\b(\d{10}|\d{12})\b/); if (m) e.inn = m[1];
  for (const [k, v] of [['нда', 'Шаблон NDA'], ['nda', 'Шаблон NDA'], ['реквизит', 'Реквизиты компании'], ['устав', 'Устав и лицензии'], ['лиценз', 'Устав и лицензии'], ['презентац', 'Корпоративная презентация']]) if (t.includes(k)) { e.document = v; break; }
  for (const [k, v] of [['технопром', 'technoprom'], ['север', 'north'], ['галере', 'gallery'], ['plaza', 'plaza'], ['плаза', 'plaza'], ['восток', 'east'], ['металл', 'metall']]) if (t.includes(k)) { e.project = v; break; }
  for (const [k, v] of [['каждый день', 'Каждый день'], ['ежедневн', 'Каждый день'], ['по будням', 'По будням'], ['каждую неделю', 'Каждую неделю'], ['еженедельн', 'Каждую неделю'], ['каждую пятницу', 'Каждую пятницу'], ['по пятницам', 'Каждую пятницу'], ['каждый месяц', 'Каждый месяц'], ['ежемесячн', 'Каждый месяц']]) if (t.includes(k)) { e.freq = v; break; }
  return e;
}

const SLOTS = ['company', 'inn', 'person', 'phone', 'email'];
const LocalEngine = {
  process(raw, ctx) {
    const t = norm(raw), intent = detect(t), e = entities(raw);
    ctx.data = ctx.data || {}; ctx.lastItems = ctx.lastItems || []; ctx.fails = ctx.fails || 0;
    ctx.data.original = raw;
    if (intent === 'cancel') { ctx.state = 'idle'; ctx.data = {}; ctx.fails = 0; return R.qr(pick(TEXTS.cancelled)); }
    if (intent === 'privacy_delete') { ctx.state = 'delete_confirm'; return R.base('Удалить историю диалога, согласие и локальные данные? Действие необратимо.', { quick_replies: ['Да, удалить', 'Нет'] }); }
    if (ctx.state === 'delete_confirm') { if (yes(t)) { ctx.state = 'idle'; return R.base('Готово: история, согласие и данные удалены. Начнём с чистого листа.', { actions: [{ type: 'delete_data' }], quick_replies: ['Начать заново'] }); } ctx.state = 'idle'; return R.qr(pick(TEXTS.cancelled)); }
    if (intent === 'operator') return this.operator();
    if (intent === 'help') return R.qr(pick(TEXTS.help));
    if (ctx.state.startsWith('lead_') && STRONG.has(intent) && ctx.state !== 'lead_consent' && ctx.state !== 'lead_confirm') { const r = this.dispatch(ctx, intent, e, t, raw); r.text += '\n\nПродолжим заявку. ' + pick(TEXTS.ask[ctx.state.slice(5)]); return r; }
    if (ctx.state.startsWith('lead_')) return this.leadStep(ctx, raw, t, e);
    if ((ctx.state === 'task_name' || ctx.state === 'task_when') && STRONG.has(intent)) { ctx.state = 'idle'; return this.dispatch(ctx, intent, e, t, raw); }
    if (ctx.state === 'task_name' || ctx.state === 'task_when') return this.taskStep(ctx, raw, t, e);
    if (ctx.state === 'vk_invite') return this.vkInvite(ctx, raw, t);
    if (ctx.state === 'vk_name_pending') { ctx.state = 'idle'; return this.vkMeeting(ctx, raw, t, { task_name: raw.trim().replace(/^["«]|["»]$/g, '') }); }
    if (ctx.state === 'tender_pick' && STRONG.has(intent)) { ctx.state = 'idle'; return this.dispatch(ctx, intent, e, t, raw); }
    if (ctx.state === 'tender_pick') { const id = e.tender_id || this.matchTender(t); return id ? this.openTender(id) : this.tenderAsk(); }
    const coref = this.coref(ctx, t); if (coref) return coref;
    return this.dispatch(ctx, intent, e, t, raw);
  },
  dispatch(ctx, intent, e, t, raw) {
    switch (intent) {
      case 'greeting': return R.qr(pick(TEXTS.greeting));
      case 'services_info': return R.qr('МММ — полный цикл: генеральный подряд, EPC-контракты, девелопмент, технический заказчик, управление строительством (PM/CM). Один договор — ответственность от концепции до эксплуатации.', ['Проекты', 'Тендеры', 'Запросить КП']);
      case 'projects_search': return this.projects(ctx, t, e);
      case 'tender_list': return this.tenders(ctx);
      case 'tender_apply': { const id = e.tender_id || this.matchTender(t); if (!id) { ctx.state = 'tender_pick'; return this.tenderAsk(); } return this.openTender(id); }
      case 'request_document': return e.document ? this.doc(e.document) : R.base('Документы высылаем на корпоративную почту после проверки компании. Что запросить?', { quick_replies: KB.docs.map(d => ({ label: d, action: d.includes('презентац') ? { type: 'request_presentation' } : { type: 'request_document', name: d } })) });
      case 'investor_info': return this.investor();
      case 'create_lead': return this.leadStart(ctx);
      case 'create_task': return this.taskStart(ctx, raw, e);
      case 'show_calendar': return this.calendar(ctx, e);
      case 'create_reminder': return this.reminder(ctx, t, e);
      case 'vk_meeting': return this.vkMeeting(ctx, raw, t, e);
      case 'contacts': return this.contacts();
      case 'chitchat': { const kind = /спасибо|благодарю/.test(t) ? 'thanks' : /кто ты|ты (робот|бот|человек)/.test(t) ? 'who' : /анекдот/.test(t) ? 'joke' : 'howdy'; return R.qr(pick(TEXTS[kind]), QR_MAIN.slice(0, 4)); }
      default: ctx.fails++; return R.qr(pick(TEXTS.fallback), ctx.fails >= 2 ? ['Оператор', 'Запросить КП', 'Тендеры'] : QR_MAIN);
    }
  },
  leadStart(ctx) { if (!store.get(CKEY)) { ctx.state = 'lead_consent'; return R.base(pick(TEXTS.consent), { quick_replies: ['Согласен', 'Нет'] }); } ctx.state = 'lead_company'; ctx.data.lead = {}; return R.ask('company'); },
  leadStep(ctx, raw, t, e) {
    if (ctx.state === 'lead_consent') { if (yes(t)) { store.set(CKEY, { at: new Date().toISOString(), v: 1 }); ctx.state = 'lead_company'; ctx.data.lead = {}; return R.ask('company'); } if (no(t)) { ctx.state = 'idle'; return R.qr('Без согласия не смогу принять заявку. Могу рассказать об услугах, проектах или тендерах.'); } return R.base(pick(TEXTS.consent), { quick_replies: ['Согласен', 'Нет'] }); }
    if (ctx.state === 'lead_confirm') { if (yes(t)) { const data = Object.assign({}, ctx.data.lead); ctx.state = 'idle'; ctx.data.lead = null; return R.base('Отправляю заявку…', { actions: [{ type: 'submit_lead', data: data }] }); } if (no(t)) { ctx.state = 'idle'; ctx.data.lead = null; return R.qr(pick(TEXTS.cancelled)); } return this.leadConfirm(ctx.data.lead); }
    const slot = ctx.state.slice(5), v = this.validate(slot, raw, e);
    if (!v.ok) return R.invalid(slot);
    ctx.data.lead = ctx.data.lead || {}; ctx.data.lead[slot] = v.value;
    const i = SLOTS.indexOf(slot);
    if (i < SLOTS.length - 1) { ctx.state = 'lead_' + SLOTS[i + 1]; return R.ask(SLOTS[i + 1]); }
    ctx.state = 'lead_confirm'; return this.leadConfirm(ctx.data.lead);
  },
  validate(slot, raw, e) {
    const v = raw.trim();
    if (slot === 'company') return { ok: v.length >= 2, value: v };
    if (slot === 'inn') { const d = (e.inn || v).replace(/\D/g, ''); return { ok: d.length === 10 || d.length === 12, value: d }; }
    if (slot === 'person') return { ok: v.length >= 2, value: v };
    if (slot === 'phone') { let d = v.replace(/\D/g, ''); if (d[0] === '8') d = '7' + d.slice(1); if (d[0] !== '7') d = '7' + d; return { ok: d.length === 11, value: d.length === 11 ? '+7 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11) : v }; }
    if (slot === 'email') { const em = (e.email || '').toLowerCase(); const ok = !!em && em.includes('@') && !FREE_DOMAINS.has(em.split('@')[1]); return { ok: ok, value: em || v }; }
    return { ok: true, value: v };
  },
  leadConfirm(d) { const rows = [['Компания', d.company], ['ИНН', d.inn], ['Контакт', d.person], ['Телефон', d.phone], ['Email', d.email]].filter(r => r[1]); return R.base('Проверьте заявку:\n' + rows.map(r => '• ' + r[0] + ': ' + r[1]).join('\n') + '\nВсё верно?', { quick_replies: ['Да, отправить', 'Нет, отменить'] }); },
  taskStart(ctx, raw, e) { if (e.freq) ctx.data.task_freq = e.freq; ctx.data.task_original = raw; if (!e.task_name) { ctx.state = 'task_name'; return R.base('Как назовём задачу? Например: «Подготовить отчёт по объекту „Восток“».'); } return this.taskFinish(ctx, e.task_name, e); },
  taskStep(ctx, raw, t, e) { if (ctx.state === 'task_name') { ctx.data.task_name = raw.trim().replace(/^["«]|["»]$/g, ''); ctx.state = 'task_when'; return R.base('Когда выполнить «' + ctx.data.task_name + '»? Например: «в пятницу в 10:00», «завтра», «12 декабря».'); } return this.taskFinish(ctx, ctx.data.task_name || 'Задача', e, raw); },
  taskFinish(ctx, name, e, raw) {
    let w = e.when;
    if (!w || !w.ts) { const w0 = parseWhen(ctx.data.task_original || ''); if (w0.err) return R.base(pick(TEXTS.badDate)); if (w0.ts) w = w0; else { const w1 = parseWhen(raw || ''); if (w1.err) return R.base(pick(TEXTS.badDate)); if (w1.ts) w = w1; } }
    if (!w || !w.ts) { ctx.data.task_name = name; ctx.state = 'task_when'; return R.base('Когда выполнить «' + name + '»? Например: «в пятницу в 10:00» или «завтра».'); }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (w.ts < today.getTime()) return R.base(pick(TEXTS.pastDate));
    const freq = e.freq || ctx.data.task_freq || 'Каждую неделю';
    const task = { id: 't' + Date.now(), title: name.charAt(0).toUpperCase() + name.slice(1), meta: 'Ассистент · Прораб', freq: freq, next: w.ts, missed: null };
    ctx.state = 'idle'; ctx.data.task_name = null; ctx.data.task_freq = null; ctx.data.task_original = null;
    return R.base('Задача «' + task.title + '» создана в Smart Tasks. Следующее выполнение: ' + fmtWhen(task.next) + '. Повторение: ' + freq + '.', { card: { title: task.title, badge: 'Задача', rows: [['Следующее', fmtWhen(task.next)], ['Повторение', freq]], buttons: [{ label: 'Открыть задачи', action: { type: 'open_tasks' } }] }, actions: [{ type: 'create_task', task: task }], quick_replies: ['Показать встречи', 'Запросить КП'] });
  },
  calendar(ctx, e) {
    if (e.when_err) return R.base(pick(TEXTS.badDate));
    const ts = e.when && e.when.ts ? e.when.ts : parseWhen('завтра').ts;
    const events = [{ title: 'Планёрка по объекту «Восток»', time: '10:00', meta: 'Переговорная 1 · 1 час' }, { title: 'Встреча с поставщиком металлоконструкций', time: '13:00', meta: 'Офис МММ · 45 минут' }, { title: 'Сдача этапа монолита — «ТехноПром»', time: '16:30', meta: 'Стройплощадка · 2 часа' }];
    ctx.lastItems = events.map(x => Object.assign({ kind: 'event' }, x)); ctx.data.last_calendar = events;
    return R.base('Встречи на ' + dayLabel(ts) + ' (демо Яндекс.Календаря — оффлайн):', { list: { title: 'Встречи · ' + dayLabel(ts), items: events }, quick_replies: ['Перенеси встречу с поставщиком на 15:00', 'Создай задачу', { label: 'Подключить Яндекс.Календарь', action: { type: 'connect_calendar' } }] });
  },
  reminder(ctx, t, e) {
    const mins = e.mins || 15;
    if (/перенеси|перенести|сдвинь/.test(t) && /встреч|событ/.test(t) && ctx.data.last_calendar) {
      const time = (t.match(/\b(\d{1,2}[:.]\d{2})\b/) || [])[1] || '15:00';
      const ev = this.pickEvent(ctx, t); if (!ev) return R.base('Какую встречу перенести? Назовите тему или скажите «первая», «вторая».');
      ev.time = time.replace('.', ':'); return R.base('Перенёс «' + ev.title + '» на ' + ev.time + '. Календарь обновлён (демо).');
    }
    if (/отложи|отложить|перенеси|перенести|сдвинь/.test(t)) { const rs = store.get(RKEY) || []; if (!rs.length) return R.base('Активных напоминаний нет. Создать? Например: «Напомни через 15 минут».', { quick_replies: ['Напомни через 15 минут'] }); const r = rs[rs.length - 1]; r.at += mins * 60000; store.set(RKEY, rs); scheduleReminder(r); return R.base('Отложил напоминание «' + r.text + '» на ' + fmtWhen(r.at) + '.'); }
    const r = { id: 'r' + Date.now(), text: e.task_name || 'Напоминание от ассистента', at: Date.now() + mins * 60000 };
    const rs = store.get(RKEY) || []; rs.push(r); store.set(RKEY, rs); scheduleReminder(r);
    return R.base('Напоминание создано: ' + fmtWhen(r.at) + '. Сработает при открытом сайте; для надёжности подключите Яндекс.Календарь.', { quick_replies: [{ label: 'Подключить Яндекс.Календарь', action: { type: 'connect_calendar' } }, 'Показать встречи'] });
  },
  pickEvent(ctx, t) { const evs = ctx.data.last_calendar || []; const ord = { перв: 0, втор: 1, трет: 2 }; for (const k in ord) if (new RegExp('^' + k).test(t) && evs[ord[k]]) return evs[ord[k]]; for (const ev of evs) { const words = ev.title.toLowerCase().match(/[а-я]{4,}/g) || []; if (words.some(w => t.includes(w.slice(0, 5)))) return ev; } return evs.length === 1 ? evs[0] : null; },
  vkMeeting(ctx, raw, t, e) {
    let name = e.task_name;
    if (!name && e.project) { const p = KB.projects.find(x => x.code === e.project); if (p) name = 'Встреча по проекту ' + p.title; }
    if (!name) { const m = raw.match(/(?:для|по)\s+(?:проекта\s+)?(.+)$/i); if (m && m[1].length >= 3) name = 'Встреча · ' + m[1].trim(); }
    if (!name) { ctx.state = 'vk_name_pending'; return R.base('Как назовём встречу в ВКонтакте? Например: «Обсуждение парка „Восток“».'); }
    const ts = e.when && e.when.ts ? e.when.ts : parseWhen('завтра').ts;
    ctx.data.vk = { name: name, ts: ts }; ctx.state = 'vk_invite';
    return R.base('Встреча «' + name + '» создана в сообществе ВКонтакте (демо VK API). Пригласить участников?', { card: { title: name, badge: 'VK · демо', rows: [['Когда', fmtWhen(ts)], ['Формат', 'Созвон / обсуждение']] }, quick_replies: ['Да, пригласи Иванова и Петрова', 'Нет, готово'] });
  },
  vkInvite(ctx, raw, t) { ctx.state = 'idle'; if (no(t)) return R.qr(pick(TEXTS.cancelled)); const names = (raw.match(/[А-ЯЁ][а-яё]{3,}/g) || []).filter(w => !['Да', 'Нет', 'Пригласи', 'Добавь', 'Всех'].includes(w)).join(', ') || 'участников сообщества'; return R.base('Пригласил: ' + names + ' (демо). Ссылка на встречу — в сообществе.'); },
  matchTender(t) { const m = t.match(/(\d{3})/); if (m && KB.tenders.some(x => x.id === 'T-2026-' + m[1])) return 'T-2026-' + m[1]; for (const [kw, id] of [['металлоконструкц', 'T-2026-014'], ['монолит', 'T-2026-021'], ['вентиляц', 'T-2026-033']]) if (t.includes(kw)) return id; return null; },
  tenders(ctx) { ctx.lastItems = KB.tenders.map(x => Object.assign({ kind: 'tender' }, x)); return R.base('Актуальные закупки МММ:', { carousel: { title: 'Тендеры', items: KB.tenders.map(x => ({ title: x.title, subtitle: x.id, meta: x.meta, buttons: [{ label: 'Подать заявку', action: { type: 'request_tender', id: x.id, title: x.title } }] })) }, quick_replies: ['Запросить КП', 'Документы'] }); },
  tenderAsk() { return R.base('По какому тендеру заявка? Выберите закупку или напишите номер (например, T-2026-014).', { carousel: { title: 'Тендеры', items: KB.tenders.map(x => ({ title: x.title, subtitle: x.id, meta: x.meta, buttons: [{ label: 'Подать заявку', action: { type: 'request_tender', id: x.id, title: x.title } }] })) } }); },
  openTender(id) { const x = KB.tenders.find(t => t.id === id); if (!x) return this.tenderAsk(); return R.base('Открываю форму заявки по тендеру ' + x.id + ' — «' + x.title + '». Прикрепите КП (PDF, DOCX, XLSX, ZIP до 20 МБ) и отправьте.', { actions: [{ type: 'request_tender', id: x.id, title: x.title }], quick_replies: ['Какие ещё тендеры?', 'Документы'] }); },
  doc(name) { if (name.includes('презентац')) return R.base('Открыл форму запроса корпоративной презентации (PDF). Она придёт на корпоративную почту после проверки компании.', { actions: [{ type: 'request_presentation' }] }); return R.base('Открыл форму запроса документа «' + name + '». Менеджер вышлет файл на корпоративную почту после проверки компании.', { actions: [{ type: 'request_document', name: name }] }); },
  investor() { return R.base('Соинвестирование в коммерческие объекты МММ: структура SPV / совместное предприятие, поэтапное финансирование, контроль строительства. Доходность — по запросу, аналитика — после NDA.', { card: { title: 'Соинвестирование', badge: 'Инвесторам', rows: [['Структура', 'SPV / СП'], ['Финансирование', 'Поэтапное'], ['Аналитика', 'После NDA'], ['Доходность', 'По запросу']], buttons: [{ label: 'Запросить условия', action: { type: 'request_investor' } }, { label: 'Шаблон NDA', action: { type: 'request_document', name: 'Шаблон NDA' } }] } }); },
  projects(ctx, t, e) {
    let items = KB.projects.slice();
    for (const [k, type] of [['промышлен', 'industrial'], ['завод', 'industrial'], ['логист', 'logistics'], ['склад', 'logistics'], ['ритейл', 'retail'], ['торгов', 'retail'], ['офис', 'office'], ['инфраструкт', 'infrastructure'], ['парк', 'infrastructure']]) if (t.includes(k)) { items = items.filter(p => p.type === type); break; }
    if (/сдан|построен/.test(t)) items = items.filter(p => p.status === 'delivered');
    if (/проектирован/.test(t)) items = items.filter(p => p.status === 'design');
    if (e.project) items = KB.projects.filter(p => p.code === e.project);
    if (!items.length) return R.base('По такому запросу объектов нет. Показать все проекты?', { quick_replies: ['Покажи все проекты', 'Запросить КП'] });
    ctx.lastItems = items.map(p => Object.assign({ kind: 'project' }, p));
    return R.base('Нашёл объектов: ' + items.length + '. Листайте карточки — в каждой ТЭП, срок и роль МММ.', { carousel: { title: 'Проекты МММ', items: items.map(p => ({ title: p.title, subtitle: p.typeRu + ' · ' + p.statusRu, img: p.img, meta: [['Площадь', p.area], ['Срок', p.term], ['Роль', p.role]], buttons: [{ label: 'Заявка по объекту', action: { type: 'open_form', fields: { project: p.code } } }, { label: 'Подробнее', action: { type: 'navigate', href: 'indexV7.html#projects' } }] })) }, quick_replies: ['Тендеры', 'Запросить КП'] });
  },
  contacts() { return R.base('Контакты МММ. Отдел закупок и тендеров работает пн–пт, 10:00–19:00.', { card: { title: 'Контакты МММ', badge: 'Москва', rows: [['B2B-отдел', '+7 (495) 000-00-00'], ['Тендеры', '+7 (495) 000-00-01'], ['Email B2B', 'b2b@mmm-stroy.ru'], ['Инвесторам', 'invest@mmm-stroy.ru'], ['Часы', 'пн–пт, 10:00–19:00']], buttons: [{ label: 'Позвонить', action: { type: 'navigate', href: 'tel:+74950000000' } }, { label: 'Написать', action: { type: 'navigate', href: 'mailto:b2b@mmm-stroy.ru' } }] } }); },
  operator() { return R.base(pick(TEXTS.operator), { quick_replies: [{ label: 'Позвонить', action: { type: 'navigate', href: 'tel:+74950000000' } }, { label: 'Написать', action: { type: 'navigate', href: 'mailto:b2b@mmm-stroy.ru' } }] }); },
  coref(ctx, t) {
    const items = ctx.lastItems || []; if (!items.length) return null;
    let idx = null; const om = t.match(/^(перв(ый|ая|ое|ую)|втор(ой|ая|ое|ую)|трет(ий|ья|ье|ью)|четверт\w+|пят(ый|ая|ое|ую))\b/);
    if (om) { const stems = ['перв', 'втор', 'трет', 'четверт', 'пят']; idx = stems.findIndex(s => om[0].startsWith(s)); }
    if (idx === null && /^(этот|эту|это|его|ее)\b/.test(t)) idx = ctx.data.last_pick || 0;
    if (idx === null || idx < 0 || idx >= items.length) return null;
    const item = items[idx]; ctx.data.last_pick = idx;
    if (item.kind === 'tender') return this.openTender(item.id);
    if (item.kind === 'project') return R.base('Открываю форму заявки по объекту «' + item.title + '».', { actions: [{ type: 'open_form', fields: { project: item.code } }], quick_replies: ['Тендеры', 'Документы'] });
    if (item.kind === 'event') return R.base('«' + item.title + '» — ' + item.time + ', ' + item.meta + '. Перенести? Напишите «перенеси на 15:00».', { quick_replies: ['Перенеси на 15:00', 'Создай задачу'] });
    return null;
  }
};

class API {
  async processMessage(text, context) {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 3500);
    let res;
    try { res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ user_id: uid, text: text, context: context, page: location.pathname }), signal: ctl.signal }); }
    finally { clearTimeout(to); }
    if ([404, 405, 501].includes(res.status)) { const e = new Error('demo'); e.demo = true; throw e; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }
}

class Message {
  constructor(role, text, ts, status) { this.role = role; this.text = text; this.ts = ts || Date.now(); this.status = status || 'ok'; }
  render() {
    const el = document.createElement('div');
    el.className = 'ds-chat-msg ds-chat-msg--' + this.role + (this.status === 'error' ? ' is-error' : '');
    el.innerHTML = esc(this.text).replace(/\n/g, '<br>') + '<span class="ds-chat-time">' + fmtTime(this.ts) + (this.role === 'user' ? (this.status === 'queued' ? ' · в очереди' : this.status === 'error' ? ' · ошибка' : ' ✓') : '') + '</span>';
    return el;
  }
}
class QuickReplies {
  constructor(options, onSelect) { this.options = options || []; this.onSelect = onSelect; }
  render() {
    const box = document.createElement('div'); box.className = 'ds-chat-qr'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Быстрые ответы');
    this.options.forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ds-chip';
      b.textContent = typeof o === 'string' ? o : o.label;
      b.addEventListener('click', () => this.onSelect(o));
      box.appendChild(b);
    });
    return box;
  }
}
class Carousel {
  constructor(data, onAction) { this.data = data; this.onAction = onAction; }
  render() {
    const wrap = document.createElement('div'); wrap.className = 'ds-chat-carousel';
    const track = document.createElement('div'); track.className = 'ds-chat-carousel-track';
    (this.data.items || []).forEach(it => {
      const card = document.createElement('article'); card.className = 'ds-chat-ccard';
      let html = '';
      if (it.img) html += '<div class="ds-chat-ccard-img"><img src="' + esc(it.img) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()"></div>';
      html += '<div class="ds-chat-ccard-body"><small>' + esc(it.subtitle || '') + '</small><b>' + esc(it.title) + '</b>';
      if (Array.isArray(it.meta)) html += '<div class="ds-chat-ccard-meta">' + it.meta.map(r => esc(r[0]) + ': ' + esc(r[1])).join('<br>') + '</div>';
      else if (it.meta) html += '<div class="ds-chat-ccard-meta">' + esc(it.meta) + '</div>';
      html += '<div class="ds-chat-ccard-actions"></div></div>';
      card.innerHTML = html;
      const acts = card.querySelector('.ds-chat-ccard-actions');
      (it.buttons || []).forEach(btn => acts.appendChild(this.actionBtn(btn)));
      track.appendChild(card);
    });
    wrap.appendChild(track);
    const dots = document.createElement('div'); dots.className = 'ds-chat-dots';
    (this.data.items || []).forEach((_, i) => { const d = document.createElement('i'); if (i === 0) d.className = 'on'; dots.appendChild(d); });
    wrap.appendChild(dots);
    track.addEventListener('scroll', () => { const first = track.firstElementChild; if (!first) return; const step = first.offsetWidth + 10; const idx = Math.round(track.scrollLeft / step); Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i === idx)); }, { passive: true });
    return wrap;
  }
  actionBtn(btn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ds-btn ds-btn--ghost ds-btn--sm';
    b.innerHTML = '<span>' + esc(btn.label) + '</span>';
    b.addEventListener('click', () => this.onAction(btn));
    return b;
  }
}
class TypingIndicator {
  render() { const el = document.createElement('div'); el.className = 'ds-chat-typing'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><i></i><i></i>'; return el; }
}
function buildCard(card, onAction) {
  const el = document.createElement('div'); el.className = 'ds-chat-card';
  let html = (card.badge ? '<span class="ds-badge ds-badge--gold ds-badge--sm">' + esc(card.badge) + '</span>' : '') + '<h4>' + esc(card.title) + '</h4>';
  if (card.rows && card.rows.length) html += '<dl>' + card.rows.map(r => '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>';
  html += '<div class="ds-chat-card-actions"></div>';
  el.innerHTML = html;
  const acts = el.querySelector('.ds-chat-card-actions');
  (card.buttons || []).forEach(btn => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ds-btn ds-btn--primary ds-btn--sm'; b.innerHTML = '<span>' + esc(btn.label) + '</span>'; b.addEventListener('click', () => onAction(btn)); acts.appendChild(b); });
  return el;
}
function buildList(list) {
  const el = document.createElement('div'); el.className = 'ds-chat-list';
  el.innerHTML = '<h4>' + esc(list.title) + '</h4><ul>' + list.items.map(i => '<li>' + esc(i.title) + '<span>' + esc(i.time || '') + (i.meta ? ' · ' + esc(i.meta) : '') + '</span></li>').join('') + '</ul>';
  return el;
}

class ChatBot {
  constructor(widget) {
    this.widget = widget;
    this.ctx = store.get(XKEY) || { state: 'idle', data: {}, lastItems: [], fails: 0 };
    this.history = store.get(HKEY) || [];
    this.mode = 'api'; this.api = new API(); this.busy = false; this.demoNoted = false;
  }
  save() { store.set(HKEY, this.history.slice(-80)); store.set(XKEY, this.ctx); }
  push(m) { m.ts = m.ts || Date.now(); this.history.push(m); this.widget.renderMessage(m); this.save(); if (!this.widget.isOpen) this.widget.bumpUnread(); }
  system(text) { this.push({ role: 'system', kind: 'text', text: text }); }
  welcome() { if (this.history.length) return; this.apply({ text: pick(TEXTS.greeting), quick_replies: QR_MAIN }); }
  async send(text) {
    text = String(text || '').trim(); if (!text || this.busy) return;
    this.push({ role: 'user', kind: 'text', text: text, status: isOnline() ? 'ok' : 'queued' });
    if (!isOnline()) OfflineManager.queue({ text: text, ts: Date.now() });
    this.busy = true; this.widget.typing(true);
    let resp = null;
    if (isOnline() && this.mode === 'api') {
      try { resp = await this.api.processMessage(text, this.ctx); }
      catch (err) {
        this.mode = 'local';
        if (!this.demoNoted) { this.demoNoted = true; this.system(err.demo ? 'Сервер диалогов недоступен — работаю автономно на встроенной базе знаний (как демо-режим сайта).' : 'Не удалось связаться с сервером. Отвечаю локально.'); }
      }
    }
    if (!resp) { await delay(reduced ? 120 : 450 + Math.random() * 350); resp = LocalEngine.process(text, this.ctx); }
    this.widget.typing(false); this.busy = false;
    this.apply(resp);
  }
  apply(resp) {
    if (!resp) return;
    if (resp.context) this.ctx = Object.assign({}, this.ctx, resp.context);
    if (resp.intent) track('chat_intent', { intent: resp.intent, mode: this.mode });
    if (resp.text) this.push({ role: 'bot', kind: 'text', text: resp.text });
    if (resp.list) this.push({ role: 'bot', kind: 'list', payload: resp.list });
    if (resp.carousel) this.push({ role: 'bot', kind: 'carousel', payload: resp.carousel });
    if (resp.card) this.push({ role: 'bot', kind: 'card', payload: resp.card });
    if (resp.quick_replies && resp.quick_replies.length) this.widget.showQR(resp.quick_replies);
    (resp.actions || []).forEach(a => this.execute(a));
    this.save();
  }
  async execute(a) {
    const b = bridge();
    const crossPage = () => { try { sessionStorage.setItem(AKEY, JSON.stringify(a)); } catch (e) {} location.href = 'indexV7.html#cta'; };
    switch (a.type) {
      case 'request_tender': if (b && HOME) b.request.tender(a.id, a.title); else crossPage(); track('chat_tender', { id: a.id }); break;
      case 'request_document': if (b && HOME) b.request.document(a.name); else crossPage(); break;
      case 'request_presentation': if (b && HOME) b.request.presentation(); else crossPage(); break;
      case 'request_investor': if (b && HOME) b.request.investor(); else crossPage(); break;
      case 'open_form': if (b && HOME) b.openForm(a.fields || {}, { scroll: a.scroll !== false, file: !!a.file }); else crossPage(); break;
      case 'create_task': if (b) b.addTask(a.task); else { const d = store.get(SKEY) || { tasks: [] }; d.tasks.push(a.task); store.set(SKEY, d); } say('Задача добавлена в Smart Tasks', 'success'); track('chat_task', { freq: a.task.freq }); break;
      case 'open_tasks': if (b) b.openTasks(); else location.href = 'indexV7.html'; break;
      case 'navigate': { const href = a.href || ''; if (href.startsWith('#') || (HOME && href.startsWith('indexV7.html#'))) { const el = document.getElementById(href.split('#')[1]); if (el) { el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); break; } } location.href = href; break; }
      case 'connect_calendar': if (API_BASE) window.open(API_BASE + '/auth/yandex', '_blank', 'noopener'); else this.system('Подключение Яндекс.Календаря доступно при запущенном бэкенде (OAuth 2.0 через Яндекс.ID). Сейчас — демо-встречи.'); break;
      case 'submit_lead': await this.submitLead(a.data || {}); break;
      case 'clear_history': this.history = []; store.del(HKEY); this.widget.clearLog(); this.welcome(); this.system('История очищена.'); break;
      case 'toggle_proactive': { const off = store.get(PKEY) === 'off'; store.set(PKEY, off ? 'on' : 'off'); this.system('Проактивные подсказки ' + (off ? 'включены' : 'выключены') + '.'); break; }
      case 'delete_data': this.deleteData(); break;
    }
  }
  async submitLead(data) {
    const payload = Object.assign({ source: 'chat-assistant', requestType: 'КП', project: 'other', landing_page: location.pathname }, data);
    const b = bridge();
    if (b && HOME) b.openForm({ company: data.company, inn: data.inn, person: data.person, phone: data.phone, email: data.email }, { scroll: false });
    const card = ticket => ({ title: 'Заявка № ' + ticket, rows: [['Компания', data.company], ['ИНН', data.inn], ['Контакт', data.person], ['Телефон', data.phone], ['Email', data.email]], buttons: [{ label: 'Показать форму', action: { type: 'open_form', fields: data, scroll: true } }] });
    if (!isOnline() && window.MMMPWA) {
      const ticket = await window.MMMPWA.enqueueLead(payload);
      this.apply({ text: 'Заявка № ' + ticket + ' сохранена оффлайн — отправится автоматически при появлении сети (общая очередь PWA).', card: Object.assign(card(ticket), { badge: 'Оффлайн-очередь' }), quick_replies: ['Показать проекты', 'Тендеры'] });
      track('chat_lead', { ticket: ticket, queue: true });
      return;
    }
    const ticket = 'МММ-2026-' + (1000 + Math.floor(Math.random() * 9000));
    let demo = true;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 3500);
      const res = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
      clearTimeout(to); if (res.ok) demo = false;
    } catch (err) {}
    if (demo) { const leads = store.get('mmm_leads') || []; leads.push(Object.assign({ ticket: ticket, at: new Date().toISOString() }, payload)); store.set('mmm_leads', leads); }
    this.apply({ text: demo ? 'Заявка № ' + ticket + ' принята в демо-режиме (API недоступен) — сохранена локально, как на сайте. Менеджер свяжется в течение рабочего дня.' : 'Заявка № ' + ticket + ' отправлена. Менеджер свяжется с Вами в течение рабочего дня.', card: Object.assign(card(ticket), { badge: demo ? 'Демо' : 'Отправлено' }), quick_replies: ['Показать проекты', 'Тендеры'] });
    track('chat_lead', { ticket: ticket, demo: demo });
  }
  deleteData() {
    [HKEY, CKEY, OKEY, RKEY, XKEY].forEach(k => store.del(k));
    this.history = []; this.ctx = { state: 'idle', data: {}, lastItems: [], fails: 0 };
    uid = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.set(UKEY, uid);
    fetch(API_BASE + '/api/forget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: uid }), keepalive: true }).catch(() => {});
    this.widget.clearLog(); this.system('Готово: история, согласие и локальные данные удалены. Контекст на сервере тоже очищен (если был доступен).');
    track('chat_delete');
  }
}

const OfflineManager = {
  queue(m) { const q = store.get(OKEY) || []; q.push(m); store.set(OKEY, q); },
  async flush() {
    const q = store.get(OKEY) || []; if (!q.length) return;
    widget.setConn('syncing');
    let ok = 0; const rest = [];
    for (const m of q) {
      try { const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: uid, text: m.text, context: null, sync: true }) }); if (r.ok || [404, 405, 501].includes(r.status)) ok++; else rest.push(m); }
      catch (e) { rest.push(m); }
    }
    store.set(OKEY, rest); widget.setConn(isOnline() ? 'online' : 'offline');
    if (ok) { say('Синхронизировано сообщений: ' + ok, 'success'); bot.system('Синхронизация завершена: ' + ok + ' сообщ. доставлено на сервер.'); track('chat_sync', { count: ok }); }
  }
};
function scheduleReminder(r) { const d = r.at - Date.now(); if (d > 0 && d < 86400000) setTimeout(() => fireReminder(r.id), d); }
function fireReminder(id) {
  const rs = store.get(RKEY) || []; const i = rs.findIndex(x => x.id === id); if (i < 0) return;
  const r = rs[i]; rs.splice(i, 1); store.set(RKEY, rs);
  say('Напоминание: ' + r.text, 'gold');
  bot.push({ role: 'bot', kind: 'text', text: '⏰ Напоминание: ' + r.text });
  track('chat_reminder_fire');
}

class ChatWidget {
  constructor() { this.isOpen = false; this.unread = 0; this.bot = null; this.typingEl = null; this.mounted = false; this.build(); }
  build() {
    const fab = document.createElement('button');
    fab.type = 'button'; fab.id = 'chatFab'; fab.className = 'ds-chat-fab';
    fab.setAttribute('aria-label', 'Открыть чат с ассистентом МММ'); fab.setAttribute('aria-expanded', 'false'); fab.setAttribute('aria-controls', 'chatPanel');
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8 11h8M8 15h5"/></svg><span class="ds-chat-fab-badge" id="chatBadge" hidden>0</span>';
    document.body.appendChild(fab); this.fab = fab;
    const panel = document.createElement('div');
    panel.id = 'chatPanel'; panel.className = 'ds-chat'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Чат с ассистентом МММ «Прораб»');
    panel.innerHTML =
      '<div class="ds-chat-head">' +
      '<span class="ds-avatar" style="--av:36px" aria-hidden="true">П</span>' +
      '<div class="ds-chat-id"><b>Прораб · ассистент МММ</b><span class="ds-chat-conn" id="chatConn" data-state="online" role="status"><i aria-hidden="true"></i><span id="chatConnText">Онлайн</span></span></div>' +
      '<button type="button" class="ds-chat-hbtn ds-chat-extra" id="chatSettings" aria-label="Настройки ассистента" title="Настройки">⚙</button>' +
      '<button type="button" class="ds-chat-hbtn" id="chatBare" aria-label="Скрыть кнопки управления" title="Скрыть кнопки управления">👁</button>' +
      '<button type="button" class="ds-chat-hbtn ds-chat-extra" id="chatMin" aria-label="Свернуть чат" title="Свернуть">—</button>' +
      '<button type="button" class="ds-chat-hbtn" id="chatClose" aria-label="Закрыть чат" title="Закрыть">×</button>' +
      '</div>' +
      '<div class="ds-chat-note" id="chatNote" hidden>Оффлайн: отвечаю из локальной базы, сообщения встанут в очередь.</div>' +
      '<div class="ds-chat-log" id="chatLog" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '<div id="chatQR"></div>' +
      '<div class="ds-chat-input">' +
      '<button type="button" class="ds-chat-ibtn ds-chat-extra" id="chatAttach" aria-label="Прикрепить файл в форме заявки" title="Прикрепить файл">📎</button>' +
      '<input type="text" class="ds-input" id="chatInput" placeholder="Напишите сообщение…" autocomplete="off" aria-label="Сообщение ассистенту">' +
      '<button type="button" class="ds-chat-ibtn ds-chat-extra" id="chatMic" aria-label="Голосовой ввод" title="Голосовой ввод"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>' +
      '<button type="button" class="ds-chat-ibtn ds-chat-ibtn--send" id="chatSend" aria-label="Отправить сообщение" title="Отправить"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/></svg></button>' +
      '</div>';
    document.body.appendChild(panel);
    this.panel = panel; this.log = $('#chatLog', panel); this.qrBox = $('#chatQR', panel); this.input = $('#chatInput', panel);
    this.conn = $('#chatConn', panel); this.connText = $('#chatConnText', panel); this.note = $('#chatNote', panel); this.badge = $('#chatBadge');
    if (store.get(BKEY)) panel.classList.add('ds-chat--bare');
    fab.addEventListener('click', () => this.toggle());
    $('#chatClose', panel).addEventListener('click', () => this.close());
    $('#chatMin', panel).addEventListener('click', () => this.close());
    $('#chatBare', panel).addEventListener('click', () => this.toggleBare());
    $('#chatSettings', panel).addEventListener('click', () => this.settings());
    $('#chatSend', panel).addEventListener('click', () => this.submitInput());
    $('#chatAttach', panel).addEventListener('click', () => { this.bot.system('Файлы прикрепляются в форме заявки (PDF, DOCX, XLSX, ZIP до 20 МБ) — открыл форму.'); this.bot.execute({ type: 'open_form', file: true }); });
    $('#chatMic', panel).addEventListener('click', () => this.voice());
    this.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.submitInput(); } });
    panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); this.close(); } });
    this.setConn(isOnline() ? 'online' : 'offline');
  }
  attach(bot) { this.bot = bot; }
  submitInput() { const v = this.input.value; this.input.value = ''; this.showQR([]); this.bot.send(v); }
  toggle() { this.isOpen ? this.close() : this.open(); }
  open() {
    this.isOpen = true; this.panel.hidden = false; this.fab.setAttribute('aria-expanded', 'true');
    this.unread = 0; this.updateBadge(); this.fab.classList.remove('has-unread');
    if (!this.mounted) {
      this.mounted = true;
      this.log.innerHTML = '<div class="ds-chat-skel" aria-hidden="true"><div class="ds-sk" style="height:38px;width:80%"></div><div class="ds-sk" style="height:38px;width:60%;align-self:flex-end"></div><div class="ds-sk" style="height:38px;width:70%"></div></div>';
      setTimeout(() => { this.log.innerHTML = ''; if (this.bot.history.length) this.bot.history.forEach(m => this.renderMessage(m)); else this.bot.welcome(); if (this.bot.ctx.state === 'idle') this.showQR(QR_MAIN); this.scroll(); }, reduced ? 0 : 350);
    }
    setTimeout(() => this.input.focus(), 80);
    track('chat_open');
  }
  close() { this.isOpen = false; this.panel.hidden = true; this.fab.setAttribute('aria-expanded', 'false'); this.fab.focus(); }
  toggleBare() { const bare = this.panel.classList.toggle('ds-chat--bare'); store.set(BKEY, bare); const b = $('#chatBare', this.panel); b.setAttribute('aria-label', bare ? 'Показать кнопки управления' : 'Скрыть кнопки управления'); b.title = b.getAttribute('aria-label'); }
  settings() { this.bot.apply({ text: 'Настройки ассистента:', quick_replies: [{ label: 'Очистить историю', action: { type: 'clear_history' } }, { label: 'Удалить мои данные', action: { type: 'delete_data' } }, { label: 'Подсказки вкл/выкл', action: { type: 'toggle_proactive' } }, { label: 'Политика ПДн', action: { type: 'navigate', href: 'privacy.html' } }] }); }
  showQR(options) { this.qrBox.innerHTML = ''; if (!options || !options.length) return; const qr = new QuickReplies(options, o => { if (typeof o === 'string') { this.showQR([]); this.bot.send(o); } else if (o.text) { this.showQR([]); this.bot.send(o.text); } else { this.bot.push({ role: 'user', kind: 'text', text: o.label }); this.showQR([]); this.bot.execute(o.action); } }); this.qrBox.appendChild(qr.render()); this.scroll(); }
  renderMessage(m) {
    let el;
    if (m.kind === 'card') el = buildCard(m.payload, btn => { this.bot.push({ role: 'user', kind: 'text', text: btn.label }); this.bot.execute(btn.action); });
    else if (m.kind === 'carousel') el = new Carousel(m.payload, btn => { this.bot.push({ role: 'user', kind: 'text', text: btn.label }); this.bot.execute(btn.action); }).render();
    else if (m.kind === 'list') el = buildList(m.payload);
    else el = new Message(m.role, m.text, m.ts, m.status).render();
    this.log.appendChild(el); this.scroll();
  }
  clearLog() { this.log.innerHTML = ''; }
  scroll() { this.log.scrollTop = this.log.scrollHeight; }
  typing(on) {
    if (on && !this.typingEl) { this.typingEl = new TypingIndicator().render(); this.log.appendChild(this.typingEl); this.connText.textContent = 'печатает…'; this.scroll(); }
    else if (!on && this.typingEl) { this.typingEl.remove(); this.typingEl = null; this.setConn(isOnline() ? 'online' : 'offline'); }
  }
  setConn(state) { this.conn.dataset.state = state; this.connText.textContent = state === 'offline' ? 'Оффлайн' : state === 'syncing' ? 'Синхронизация…' : 'Онлайн'; this.note.hidden = state !== 'offline'; }
  bumpUnread() { this.unread++; this.updateBadge(); this.fab.classList.add('has-unread'); }
  updateBadge() { this.badge.hidden = this.unread === 0; this.badge.textContent = String(this.unread); }
  voice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!isOnline()) { say('Голосовой ввод требует сети — напишите сообщение текстом.', 'info'); return; }
    if (!SR) { say('Голосовой ввод недоступен в этом браузере — напишите текстом.', 'info'); return; }
    if (this.rec) { this.rec.stop(); return; }
    const r = new SR(); r.lang = 'ru-RU'; r.interimResults = false; r.maxAlternatives = 1; this.rec = r;
    const mic = $('#chatMic', this.panel);
    r.onstart = () => { mic.classList.add('is-listening'); this.connText.textContent = '🎙 слушаю…'; };
    r.onresult = ev => { const text = ev.results[0][0].transcript.trim(); this.input.value = text; track('chat_voice'); this.submitInput(); };
    r.onerror = ev => { say(ev.error === 'not-allowed' ? 'Доступ к микрофону запрещён. Разрешите его в настройках браузера.' : ev.error === 'no-speech' ? 'Речь не обнаружена. Попробуйте ещё раз.' : 'Ошибка распознавания речи.', 'error'); };
    r.onend = () => { mic.classList.remove('is-listening'); this.rec = null; this.setConn(isOnline() ? 'online' : 'offline'); };
    try { r.start(); } catch (e) { this.rec = null; }
  }
}

const widget = new ChatWidget();
const bot = new ChatBot(widget);
widget.attach(bot);
document.body.classList.add('has-chat');
window.addEventListener('online', () => { if (forcedOnline === null) { widget.setConn('online'); OfflineManager.flush(); } });
window.addEventListener('offline', () => { if (forcedOnline === null) { widget.setConn('offline'); bot.system('Соединение потеряно. Отвечаю из локальной базы; сообщения уйдут на сервер после восстановления сети.'); } });
(store.get(RKEY) || []).forEach(scheduleReminder);
if (isOnline()) OfflineManager.flush();
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'MMM_SYNCED' && d.tickets && d.tickets.length) bot.system('Оффлайн-заявки отправлены: ' + d.tickets.join(', ') + '.');
});
if (HOME) { try { const pending = sessionStorage.getItem(AKEY); if (pending) { sessionStorage.removeItem(AKEY); setTimeout(() => { bot.execute(JSON.parse(pending)); bot.system('Открыл форму заявки — продолжите на странице.'); }, 500); } } catch (e) {} }
if (new URLSearchParams(location.search).get('chat') === '1') setTimeout(() => widget.open(), 600);
setTimeout(() => {
  let seen = false; try { seen = sessionStorage.getItem('mmm_chat_seen') === '1'; sessionStorage.setItem('mmm_chat_seen', '1'); } catch (e) {}
  if (!seen && !widget.isOpen && store.get(PKEY) !== 'off') { bot.push({ role: 'bot', kind: 'text', text: pick(TEXTS.proactive) }); track('chat_proactive'); }
}, 20000);
/* ===== Стенд Chatbot.html: сценарные автотесты (этап 6) + управление ===== */
const SELFTEST = [
  ['Привет', 'Прораб'],
  ['что ты умеешь', 'умею'],
  ['какие у вас услуги', 'генеральный подряд'],
  ['покажи проекты', 'Нашёл объектов: 6'],
  ['второй', 'Открываю форму заявки по объекту'],
  ['какие тендеры', 'Актуальные закупки'],
  ['хочу участвовать в тендере 021', 'T-2026-021'],
  ['пришлите реквизиты', 'Реквизиты компании'],
  ['хочу вложиться', 'Соинвестирование'],
  ['создай задачу "Подготовить отчёт" на пятницу в 10:00', 'создана в Smart Tasks'],
  ['покажи встречи на завтра', 'Встречи на'],
  ['перенеси встречу с поставщиком на 15:00', 'Перенёс'],
  ['напомни мне через 15 минут', 'Напоминание создано'],
  ['отложи напоминание на час', 'Отложил'],
  ['покажи встречи на 32 декабря', 'Такой даты нет'],
  ['запросить КП', 'согласие'],
  ['Согласен', 'компани'],
  ['ООО Стенд', 'инн'],
  ['7701234567', ['обращаться', 'ФИО']],
  ['Иванов Иван', 'телефон'],
  ['+7 (999) 123-45-67', ['email', 'почту']],
  ['ivan@gmail.com', ['публичный домен', 'Публичные почты']],
  ['ivan@stand.ru', 'Проверьте заявку'],
  ['Нет, отменить', ['Отменил', 'остановились']],
  ['абракадабра непонятно', ['не понял', 'не разобрал', 'Не уверен']],
  ['где ваш офис', 'Контакты МММ'],
  ['спасибо', ['Рад помочь', 'Пожалуйста']],
  ['отмена', ['Отменил', 'остановились']]
];
async function runSelftest() {
  store.del(CKEY);
  bot.ctx = { state: 'idle', data: {}, lastItems: [], fails: 0 };
  widget.open();
  const post = m => { try { if (window.parent !== window) window.parent.postMessage(m, location.origin); } catch (e) {} };
  post({ type: 'MMM_CHAT_TEST_START', total: SELFTEST.length });
  const results = [];
  for (const [phrase, exp] of SELFTEST) {
    const from = bot.history.length;
    await bot.send(phrase);
    const reply = bot.history.slice(from).filter(m => m.role === 'bot' && m.kind === 'text').map(m => m.text).join(' ');
    const alts = Array.isArray(exp) ? exp : [exp];
    const ok = alts.some(s => reply.toLowerCase().indexOf(s.toLowerCase()) > -1);
    const row = { phrase: phrase, expect: alts.join(' | '), ok: ok, reply: reply.slice(0, 180) };
    results.push(row);
    post({ type: 'MMM_CHAT_TEST_STEP', row: row });
    await delay(140);
  }
  post({ type: 'MMM_CHAT_TEST_DONE', results: results, mode: bot.mode });
  return results;
}
function forceNetwork(online) {
  try {
    if (online === null) delete navigator.onLine;
    else Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
  } catch (e) {}
  forcedOnline = online;
  const on = isOnline();
  widget.setConn(on ? 'online' : 'offline');
  window.dispatchEvent(new Event(on ? 'online' : 'offline'));
  if (on && forcedOnline !== null) OfflineManager.flush();
}
window.MMMChat = {
  open: () => widget.open(), close: () => widget.close(),
  send: t => bot.send(t),
  reset: () => { bot.deleteData(); },
  mode: () => bot.mode,
  state: () => bot.ctx.state,
  selftest: runSelftest,
  setOnline: v => forceNetwork(v),
  setTheme: t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('mmm-theme', t); } catch (e) {} }
};
window.addEventListener('message', e => {
  const d = e.data || {}; if (d.type !== 'MMM_CHAT_DEBUG' || e.origin !== location.origin) return;
  if (d.cmd === 'open') widget.open();
  else if (d.cmd === 'close') widget.close();
  else if (d.cmd === 'reset') bot.deleteData();
  else if (d.cmd === 'offline') forceNetwork(false);
  else if (d.cmd === 'online') forceNetwork(null);
  else if (d.cmd === 'selftest') runSelftest();
  else if (d.cmd === 'theme') window.MMMChat.setTheme(d.value);
});
})();