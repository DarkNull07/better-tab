// Gmail accounts: every Gmail account signed in on this browser, in Gmail's own order (/u/0, /u/1,
// …). Click one to open its inbox.
//
// Found through Gmail's inbox feed (mail.google.com/mail/u/N/feed/atom), read with the browser's
// own Gmail sign-in: it says which email is signed in at each number. BetterTab asks /u/0, /u/1,
// … until a number isn't signed in. No password or token is involved, and the list is kept only
// on this computer ('gacc:list', left out of backups).
import * as store from './store.js';
import { note } from './quiet-errors.js';

const CACHE = 'gacc:list';
const AT = 'gacc:at';           // when the list was last read, so a new tab doesn't ask Gmail again right away
const FRESH = 2 * 60 * 1000;    // a list younger than this is used as it is
const MAX = 10;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

async function readSlot(u) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    // Don't follow a redirect to Google's sign-in page. That is what pops the account
    // chooser in the Chrome menu. A signed-in inbox answers here on its own.
    const r = await fetch(`https://mail.google.com/mail/u/${u}/feed/atom`, { credentials: 'include', redirect: 'manual', cache: 'no-store', signal: ctrl.signal });
    if (r.type === 'opaqueredirect' || !r.ok) return null;
    const xml = await r.text();
    // <title>Gmail - Inbox for name@gmail.com</title>
    const email = ((xml.match(/<title>([^<]*)<\/title>/) || [])[1]?.match(EMAIL) || xml.match(EMAIL) || [])[0];
    if (!email) return null;
    // <fullcount>3</fullcount>: unread conversations in the inbox
    const unread = parseInt((xml.match(/<fullcount>(\d+)<\/fullcount>/) || [])[1], 10);
    return { index: u, email, unread: Number.isFinite(unread) ? unread : null };
  } catch {
    return FAILED; // offline or timed out: not the same as "nobody signed in here"
  } finally {
    clearTimeout(t);
  }
}
const FAILED = Symbol('failed');

/** [{ index, email, unread }] in /u/N order. Throws when Gmail can't be reached at all.
    The accounts we already know about are asked all at once; only past them, one at a time. */
export async function fetchGoogleAccounts() {
  const known = ((await store.get(CACHE))[CACHE] || []).length;
  const first = await Promise.all(Array.from({ length: Math.min(MAX, known + 1) }, (_, u) => readSlot(u)));
  if (first[0] === FAILED) throw new Error('Gmail unreachable'); // keep the saved list
  const list = [];
  const take = (acc) => {
    if (acc === FAILED) return false;
    // a number past the last account isn't signed in (or Gmail sends it back to /u/0)
    if (!acc || list.some((a) => a.email.toLowerCase() === acc.email.toLowerCase())) return false;
    list.push(acc);
    return true;
  };
  let more = first.every(take);
  for (let u = first.length; more && u < MAX; u++) more = take(await readSlot(u));
  await store.set({ [CACHE]: list, [AT]: Date.now() });
  return list;
}

/** The last list straight away (fresh: false), or a fresh one, falling back to the last.
    fresh: 'auto' only asks Gmail when the saved list is more than a couple of minutes old. */
export async function loadGoogleAccounts({ fresh = true } = {}) {
  const got = await store.get([CACHE, AT]);
  const cached = got[CACHE] || [];
  if (!fresh) return cached;
  if (fresh === 'auto' && cached.length && Date.now() - (got[AT] || 0) < FRESH) return cached;
  try { return await fetchGoogleAccounts(); } catch (e) { note('Gmail accounts not readable right now', e); return cached; }
}

// Gmail's four-colour M, Drive's triangle, the Google G, and Calendar's date mark.
const GMAIL = '<svg viewBox="0 0 48 36" aria-hidden="true"><path fill="#4285f4" d="M3.3 36h7.6V17.5L0 9.4v23.3C0 34.5 1.5 36 3.3 36z"/><path fill="#34a853" d="M37.1 36h7.6c1.8 0 3.3-1.5 3.3-3.3V9.4l-10.9 8.1z"/><path fill="#fbbc04" d="M37.1 3.4v14.1L48 9.4V5c0-4.1-4.6-6.4-7.9-4z"/><path fill="#ea4335" d="M10.9 17.5V3.4L24 13.2l13.1-9.8v14.1L24 27.3z"/><path fill="#c5221f" d="M0 5v4.4l10.9 8.1V3.4L7.9 1C4.6-1.4 0 .9 0 5z"/></svg>';
const DRIVE = '<svg viewBox="0 0 87.3 78" aria-hidden="true"><path fill="#0066da" d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z"/><path fill="#00ac47" d="M43.65 25 29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z"/><path fill="#ea4335" d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.852 11.5z"/><path fill="#00832d" d="M43.65 25 57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z"/><path fill="#2684fc" d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"/><path fill="#ffba00" d="M73.4 26.5 60.7 4.5c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z"/></svg>';
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/></svg>';
const CALENDAR = '<svg viewBox="0 0 200 200" aria-hidden="true"><g transform="translate(3.75 3.75)"><path fill="#FFFFFF" d="M148.882,43.618l-47.368-5.263l-57.895,5.263L38.355,96.25l5.263,52.632l52.632,6.579l52.632-6.579l5.263-53.947L148.882,43.618z"/><path fill="#1A73E8" d="M65.211,125.276c-3.934-2.658-6.658-6.539-8.145-11.671l9.132-3.763c0.829,3.158,2.276,5.605,4.342,7.342c2.053,1.737,4.553,2.592,7.474,2.592c2.987,0,5.553-0.908,7.697-2.724s3.224-4.132,3.224-6.934c0-2.868-1.132-5.211-3.395-7.026s-5.105-2.724-8.5-2.724h-5.276v-9.039H76.5c2.921,0,5.382-0.789,7.382-2.368c2-1.579,3-3.737,3-6.487c0-2.447-0.895-4.395-2.684-5.855s-4.053-2.197-6.803-2.197c-2.684,0-4.816,0.711-6.395,2.145s-2.724,3.197-3.447,5.276l-9.039-3.763c1.197-3.395,3.395-6.395,6.618-8.987c3.224-2.592,7.342-3.895,12.342-3.895c3.697,0,7.026,0.711,9.974,2.145c2.947,1.434,5.263,3.421,6.934,5.947c1.671,2.539,2.5,5.382,2.5,8.539c0,3.224-0.776,5.947-2.329,8.184c-1.553,2.237-3.461,3.947-5.724,5.145v0.539c2.987,1.25,5.421,3.158,7.342,5.724c1.908,2.566,2.868,5.632,2.868,9.211s-0.908,6.776-2.724,9.579c-1.816,2.803-4.329,5.013-7.513,6.618c-3.197,1.605-6.789,2.421-10.776,2.421C73.408,129.263,69.145,127.934,65.211,125.276z"/><path fill="#1A73E8" d="M121.25,79.961l-9.974,7.25l-5.013-7.605l17.987-12.974h6.895v61.197h-9.895L121.25,79.961z"/><path fill="#EA4335" d="M148.882,196.25l47.368-47.368l-23.684-10.526l-23.684,10.526l-10.526,23.684L148.882,196.25z"/><path fill="#34A853" d="M33.092,172.566l10.526,23.684h105.263v-47.368H43.618L33.092,172.566z"/><path fill="#4285F4" d="M12.039-3.75C3.316-3.75-3.75,3.316-3.75,12.039v136.842l23.684,10.526l23.684-10.526V43.618h105.263l10.526-23.684L148.882-3.75H12.039z"/><path fill="#188038" d="M-3.75,148.882v31.579c0,8.724,7.066,15.789,15.789,15.789h31.579v-47.368H-3.75z"/><path fill="#FBBC04" d="M148.882,43.618v105.263h47.368V43.618l-23.684-10.526L148.882,43.618z"/><path fill="#1967D2" d="M196.25,43.618V12.039c0-8.724-7.066-15.789-15.789-15.789h-31.579v47.368H196.25z"/></g></svg>';
const X = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';

// The other Google apps, drawn small in their own colours: a page for Docs, Sheets, Slides,
// Forms and Keep, and simple marks for the rest.
const page = (c, fold, inner) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${c}" d="M6.5 1.5h8l5 5V21a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 21V3a1.5 1.5 0 0 1 1.5-1.5z"/><path fill="${fold}" d="M14.5 1.5v5h5z"/>${inner}</svg>`;
const DOCS = page('#4285f4', '#a1c2fa', '<path fill="#fff" d="M8 11h8v1.3H8zM8 13.6h8v1.3H8zM8 16.2h5.5v1.3H8z"/>');
const SHEETS = page('#0f9d58', '#87ceac', '<path fill="#fff" d="M8 10.5h8v7.5H8z"/><path fill="#0f9d58" d="M9.1 11.6h2.4v2.2H9.1zM12.5 11.6h2.4v2.2h-2.4zM9.1 14.7h2.4v2.2H9.1zM12.5 14.7h2.4v2.2h-2.4z"/>');
const SLIDES = page('#f4b400', '#fadb80', '<rect x="7.8" y="11" width="8.4" height="6.4" rx=".8" fill="#fff"/><rect x="9.1" y="12.3" width="5.8" height="3.8" fill="#f4b400"/>');
const FORMS = page('#7248b9', '#b9a3dd', '<path fill="#fff" d="M11 11.2h5v1.2h-5zM11 13.9h5v1.2h-5zM11 16.6h5v1.2h-5z"/><circle cx="9" cy="11.8" r=".85" fill="#fff"/><circle cx="9" cy="14.5" r=".85" fill="#fff"/><circle cx="9" cy="17.2" r=".85" fill="#fff"/>');
const KEEP = page('#fbbc04', '#fde293', '<circle cx="12" cy="13.2" r="2.7" fill="#fff"/><path fill="#fff" d="M10.8 15.4h2.4v2.2h-2.4z"/>');
const MEET = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="12.5" height="12" rx="2.2" fill="#00ac47"/><path fill="#0066da" d="M2.5 8.2A2.2 2.2 0 0 1 4.7 6H7v5H2.5z"/><path fill="#00832d" d="M15 10.1l5.6-3.9v11.6L15 13.9z"/></svg>';
const PHOTOS = '<svg viewBox="0 0 24 24" aria-hidden="true">' + [['#fbbc04', 0], ['#ea4335', 90], ['#4285f4', 180], ['#34a853', 270]].map(([c, a]) => `<path fill="${c}" d="M12 12V3.5a4.25 4.25 0 0 1 0 8.5z" transform="rotate(${a} 12 12)"/>`).join('') + '</svg>';
const CONTACTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1a73e8"/><circle cx="12" cy="9.6" r="2.7" fill="#fff"/><path fill="#fff" d="M7.3 16.6c0-2.3 2.1-3.7 4.7-3.7s4.7 1.4 4.7 3.7v.4H7.3z"/></svg>';
const YOUTUBE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="5.2" width="21" height="13.6" rx="4" fill="#ff0000"/><path fill="#fff" d="M10 8.9v6.2l5.3-3.1z"/></svg>';
const GEMINI = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="gm-gem" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#4796e3"/><stop offset=".6" stop-color="#9168c0"/><stop offset="1" stop-color="#d6645d"/></linearGradient></defs><path fill="url(#gm-gem)" d="M12 2c.6 5.3 4.7 9.4 10 10-5.3.6-9.4 4.7-10 10-.6-5.3-4.7-9.4-10-10 5.3-.6 9.4-4.7 10-10z"/></svg>';
const WAFFLE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></g></svg>';

// Opened by the account's number (/u/0, /u/1…), like Gmail's own addresses, so each opens signed
// in as that account. Order is the app launcher's; the first four are the settings choice.
const SERVICES = {
  gmail: { label: 'Gmail', logo: GMAIL, url: (u) => `https://mail.google.com/mail/u/${u}/#inbox` },
  drive: { label: 'Drive', logo: DRIVE, url: (u) => `https://drive.google.com/drive/u/${u}/my-drive` },
  account: { label: 'Google', logo: GOOGLE, url: (u) => `https://myaccount.google.com/u/${u}/` },
  calendar: { label: 'Calendar', logo: CALENDAR, url: (u) => `https://calendar.google.com/calendar/u/${u}/r` },
  docs: { label: 'Docs', logo: DOCS, url: (u) => `https://docs.google.com/document/u/${u}/` },
  sheets: { label: 'Sheets', logo: SHEETS, url: (u) => `https://docs.google.com/spreadsheets/u/${u}/` },
  slides: { label: 'Slides', logo: SLIDES, url: (u) => `https://docs.google.com/presentation/u/${u}/` },
  meet: { label: 'Meet', logo: MEET, url: (u) => `https://meet.google.com/?authuser=${u}` },
  keep: { label: 'Keep', logo: KEEP, url: (u) => `https://keep.google.com/u/${u}/` },
  photos: { label: 'Photos', logo: PHOTOS, url: (u) => `https://photos.google.com/u/${u}/` },
  forms: { label: 'Forms', logo: FORMS, url: (u) => `https://docs.google.com/forms/u/${u}/` },
  contacts: { label: 'Contacts', logo: CONTACTS, url: (u) => `https://contacts.google.com/u/${u}/` },
  youtube: { label: 'YouTube', logo: YOUTUBE, url: (u) => `https://www.youtube.com/?authuser=${u}` },
  gemini: { label: 'Gemini', logo: GEMINI, url: (u) => `https://gemini.google.com/u/${u}/app` },
};
const LAUNCH_ORDER = ['gmail', 'drive', 'docs', 'sheets', 'slides', 'calendar', 'meet', 'keep', 'photos', 'forms', 'contacts', 'youtube', 'gemini', 'account'];

export const googleWidgets = {
  gaccounts: {
    name: 'Gmail accounts',
    description: 'Every Gmail account signed in on this browser. Click one to open its inbox, or pick Drive, Docs, Sheets and more from the app launcher.',
    icon: GMAIL,
    theme: {}, // its own look ("Default"): white, like Gmail
    hideName: true, // it has its own heading with the Gmail logo
    size: '2x2',
    sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
    create: () => ({ open: 'gmail', hidden: [], showDomain: true }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="gm">
          <div class="gm-head"><span class="gm-logo">${GMAIL}</span><span class="gm-title">Gmail</span><span class="gm-total" hidden></span>
            <button type="button" class="gm-apps" title="Open another Google app" aria-label="Google apps" aria-haspopup="true" aria-expanded="false">${WAFFLE}</button></div>
          <div class="gm-launch" role="menu" aria-label="Google apps" hidden></div>
          <ul class="gm-list" aria-label="Gmail accounts"></ul>
          <div class="gm-empty" hidden><p></p><a class="gm-open" target="_blank" rel="noopener" href="https://mail.google.com/mail/u/0/#inbox">Open Gmail</a></div>
        </div>`;
      const list = body.querySelector('.gm-list'), empty = body.querySelector('.gm-empty');
      let all = [];
      // An app picked from the launcher, for this tab only (Settings → Click opens is the usual one).
      let pick = null;
      const svcId = () => (SERVICES[pick] ? pick : SERVICES[d.open] ? d.open : 'gmail');

      // The app launcher: Google's nine dots. Pick an app and each account opens in it.
      const launch = body.querySelector('.gm-launch'), appsBtn = body.querySelector('.gm-apps');
      for (const id of LAUNCH_ORDER) {
        const s = SERVICES[id];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gm-app';
        b.dataset.id = id;
        b.setAttribute('role', 'menuitemradio');
        b.innerHTML = `<span class="gm-app-ic">${s.logo}</span><span class="gm-app-t"></span>`;
        b.querySelector('.gm-app-t').textContent = s.label;
        b.addEventListener('click', () => { pick = id; showLaunch(false); draw(); appsBtn.focus({ preventScroll: true }); });
        launch.append(b);
      }
      function showLaunch(on) {
        launch.hidden = !on;
        appsBtn.setAttribute('aria-expanded', String(on));
        body.querySelector('.gm').classList.toggle('gm-picking', on);
        for (const b of launch.children) b.setAttribute('aria-checked', String(b.dataset.id === svcId()));
        if (on) launch.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
      }
      appsBtn.addEventListener('click', (e) => { e.stopPropagation(); showLaunch(launch.hidden); });
      launch.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); showLaunch(false); appsBtn.focus(); return; }
        const items = [...launch.children], i = items.indexOf(document.activeElement);
        const cols = Math.max(1, Math.round(launch.clientWidth / (items[0]?.offsetWidth || 1)));
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
        if (step && i >= 0) { e.preventDefault(); items[Math.min(items.length - 1, Math.max(0, i + step))].focus(); }
      });

      function draw(accounts = all) {
        all = accounts;
        const hidden = new Set((d.hidden || []).map((e) => e.toLowerCase()));
        const shown = all.filter((a) => !hidden.has(a.email.toLowerCase()));
        const svc = SERVICES[svcId()];
        body.querySelector('.gm-logo').innerHTML = svc.logo;
        body.querySelector('.gm-title').textContent = svc.label;
        list.setAttribute('aria-label', `${svc.label} accounts`);
        const open = empty.querySelector('.gm-open');
        open.href = svc.url(0);
        open.textContent = `Open ${svc.label}`;
        list.classList.toggle('gm-nodomain', d.showDomain === false);
        empty.hidden = shown.length > 0;
        list.hidden = !shown.length;
        empty.querySelector('p').textContent = all.length
          ? 'All your accounts are hidden. Show them again from Settings.'
          : 'Sign in to Gmail in this browser and your accounts show up here.';
        list.replaceChildren(...shown.map((acc) => {
          const li = document.createElement('li');
          li.className = 'gm-item';
          const a = document.createElement('a');
          a.className = 'gm-row';
          a.href = svc.url(acc.index);
          a.title = `Open ${svc.label} for ${acc.email}`;
          if (d.newTab) { a.target = '_blank'; a.rel = 'noopener'; }
          const [user, domain] = acc.email.split('@');
          a.innerHTML = '<span class="gm-av" aria-hidden="true"></span><span class="gm-mail"><b></b><span></span></span>';
          a.querySelector('b').textContent = user;
          a.querySelector('.gm-mail span').textContent = '@' + domain;
          // A soft initial, tinted per account, so accounts are told apart at a glance.
          const av = a.querySelector('.gm-av');
          av.textContent = (user[0] || '?').toUpperCase();
          av.style.setProperty('--h', hue(acc.email));
          if (d.showUnread !== false && svcId() === 'gmail') {
            if (acc.unread > 0) {
              const n = document.createElement('span');
              n.className = 'gm-unread';
              n.textContent = acc.unread > 999 ? '999+' : String(acc.unread);
              n.title = `${acc.unread} unread`;
              a.append(n);
              a.title += ` · ${acc.unread} unread`;
            }
          }
          // take it off this list (Settings → "Show hidden accounts" brings it back)
          const x = document.createElement('button');
          x.type = 'button';
          x.className = 'gm-x';
          x.innerHTML = X;
          x.title = 'Remove from this list';
          x.setAttribute('aria-label', `Remove ${acc.email} from this list`);
          x.addEventListener('click', () => {
            d.hidden = [...new Set([...(d.hidden || []), acc.email])];
            api.save();
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
              li.animate([{ opacity: 1, height: li.offsetHeight + 'px', marginBottom: '2px' }, { opacity: 0, height: '0px', marginBottom: '0px' }], { duration: 220, easing: 'ease' }).finished.then(() => draw(), () => draw());
            } else draw();
          });
          li.append(a, x);
          return li;
        }));
        api.setCount('');
        // the header shows the total unread across the accounts shown
        const total = shown.reduce((n, a) => n + (a.unread > 0 ? a.unread : 0), 0);
        const tot = body.querySelector('.gm-total');
        tot.hidden = !(total > 0 && d.showUnread !== false && svcId() === 'gmail');
        tot.textContent = total > 999 ? '999+' : String(total);
        tot.title = `${total} unread in all`;
      }

      // What we had straight away, then a fresh look; again when you come back to the tab and every few minutes.
      // Several new tabs open in a row share one fresh read: 'auto' skips Gmail when the list is recent.
      const refresh = (fresh = 'auto') => { if (body.isConnected) loadGoogleAccounts({ fresh }).then((l) => { if (body.isConnected) draw(l); }, note); };
      loadGoogleAccounts({ fresh: false }).then((l) => draw(l), note);
      refresh();
      growOnHover(body, d);
      const every = setInterval(() => { if (!body.isConnected) clearInterval(every); else if (!document.hidden) refresh(true); }, 5 * 60 * 1000);
      const onVis = () => { if (!body.isConnected) document.removeEventListener('visibilitychange', onVis); else if (!document.hidden) refresh(); };
      document.addEventListener('visibilitychange', onVis);
    },
    settings: (w) => [
      { label: 'Click opens', hint: 'The nine dots by the title open any other Google app', choice: ['gmail', 'drive', 'account', 'calendar'].map((id) => [id, SERVICES[id].label]), get: () => w.data.open || 'gmail', set: (v) => { w.data.open = v; } },
      { label: 'Show the part after @', hint: 'Like @gmail.com', get: () => w.data.showDomain !== false, set: (v) => { w.data.showDomain = v; } },
      { label: 'Unread counts', hint: 'From Gmail’s inbox feed, refreshed every few minutes', get: () => w.data.showUnread !== false, set: (v) => { w.data.showUnread = v; } },
      { label: 'Show as', redraw: true, choice: [['hover', 'Icon · hover'], ['open', 'Always open'], ['icon', 'Icon · click']], get: () => w.data.display || 'hover', set: (v) => { w.data.display = v; } },
      ...((w.data.display || 'hover') === 'open' ? [{ label: 'Grow on hover', hint: 'Opens up taller and a little wider to show every account', get: () => w.data.grow !== false, set: (v) => { w.data.grow = v; } }] : []),
      { label: 'Open in a new tab', get: () => !!w.data.newTab, set: (v) => { w.data.newTab = v; } },
      { note: 'Accounts show in Gmail’s order. Hover one and press × to remove it from this list (you stay signed in).' },
      { actions: [{ label: 'Show hidden accounts', disabled: () => !(w.data.hidden || []).length, run: () => { w.data.hidden = []; } }] },
    ],
  },
};

/* ---------- small helpers ---------- */

function hue(str) {
  let h = 0;
  for (const ch of String(str).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

/**
 * How the card sits on the page (Settings → Show as):
 *   hover: a small Gmail icon (with the unread total) that opens into the full card on hover
 *   open:  always the full card; it still grows on hover to show every account (Grow on hover)
 *   icon:  a small icon that opens on click and closes when you click elsewhere
 *
 * Opening grows into whichever side has room (down first, then up; right, else left), taller to
 * show every account and a little wider so long addresses fit, clear of the top bar and the dock.
 * Width, height and translate are CSS transitions, which pick up from wherever they are when
 * redirected, so moving in and out quickly never jumps (interruptible, like a spring).
 * A short intent delay keeps it from popping open as the pointer passes over it.
 */
const CHIP = 64;
function growOnHover(body, d) {
  const el = body.closest('.widget');
  if (!el) return;
  const list = body.querySelector('.gm-list');
  const mode = () => d.display || 'hover';
  const chipMode = () => mode() !== 'open';
  let enterT = 0, leaveT = 0, open = false, mask = null, held = false;

  // The full size the grid gives the card (inline sizes taken off for a moment, without animating).
  function natural() {
    const keep = [el.style.width, el.style.height, el.style.translate];
    el.classList.add('gm-instant');
    el.style.width = el.style.height = el.style.translate = '';
    const r = el.getBoundingClientRect();
    [el.style.width, el.style.height, el.style.translate] = keep;
    void el.offsetWidth;
    el.classList.remove('gm-instant');
    return r;
  }
  // Resting: the icon sits in the corner of the card's spot nearest the screen edge.
  function rest(instant = false) {
    open = false;
    el.classList.remove('gm-grown');
    if (!chipMode()) {
      if (instant) clearInline();
      else shrinkTo(null);
      return;
    }
    const r = natural();
    const right = r.left + r.width / 2 > innerWidth / 2;
    el.classList.add('gm-chip');
    if (instant) el.classList.add('gm-instant');
    el.style.width = CHIP + 'px';
    el.style.height = CHIP + 'px';
    el.style.translate = `${right ? r.width - CHIP : 0}px 0px`;
    if (instant) { void el.offsetWidth; el.classList.remove('gm-instant'); }
    restoreMask();
  }
  function clearInline() {
    el.classList.remove('gm-growing', 'gm-grown', 'gm-chip');
    el.style.width = el.style.height = el.style.translate = '';
    restoreMask();
  }
  function restoreMask() { if (mask) { el.style.maskImage = el.style.webkitMaskImage = mask; mask = null; } }
  function shrinkTo() {
    const r = natural();
    el.style.width = r.width + 'px';
    el.style.height = r.height + 'px';
    el.style.translate = '0px 0px';
    const end = (e) => { if (e.target === el && e.propertyName === 'height') finish(); };
    const finish = () => { el.removeEventListener('transitionend', end); if (!open) clearInline(); };
    el.addEventListener('transitionend', end);
    setTimeout(finish, 700); // in case no transition ran
  }

  function expand() {
    if (open || document.body.classList.contains('dragging-widget') || el.classList.contains('dragging')) return;
    if (mode() === 'open' && d.grow === false) return;
    const r = natural();
    if (!r.width) return;
    // How much taller than the full card: enough for every row, as far as the room allows.
    el.classList.remove('gm-chip');
    const needH = Math.max(0, list.hidden ? 0 : list.scrollHeight - list.clientHeight);
    // How much wider: a little always, more when an address is cut off (up to +45%).
    let needW = 36;
    for (const m of body.querySelectorAll('.gm-mail')) needW = Math.max(needW, m.scrollWidth - m.clientWidth + 28);
    needW = Math.min(needW, r.width * 0.45);
    const top = (document.querySelector('.topbar')?.getBoundingClientRect().bottom || 70) + 6;
    const bottom = (document.getElementById('dockStack')?.getBoundingClientRect().top || innerHeight) - 12;
    const below = Math.max(0, bottom - r.bottom), above = Math.max(0, r.top - top);
    const addH = Math.min(needH, below + above);
    const down = Math.min(addH, below), up = addH - down;
    const right = Math.max(0, innerWidth - 12 - r.right), left = Math.max(0, r.left - 12);
    const addW = Math.min(needW, right + left);
    const goRight = Math.min(addW, right), goLeft = addW - goRight;
    open = true;
    // The edge-fade mask is measured for the closed size: lift it while open.
    if (el.style.maskImage) { mask = el.style.maskImage; el.style.maskImage = el.style.webkitMaskImage = ''; }
    if (!el.style.width) { // from the plain card: pin its size first so the change animates
      el.style.width = r.width + 'px';
      el.style.height = r.height + 'px';
      void el.offsetWidth;
    }
    el.classList.add('gm-growing', 'gm-grown');
    el.style.width = (r.width + addW) + 'px';
    el.style.height = (r.height + addH) + 'px';
    el.style.translate = `${-goLeft}px ${-up}px`;
  }

  const hoverable = matchMedia('(hover: hover)').matches;
  el.classList.add('gm-growing');
  rest(true);
  // Placed by the widget layer after mounting: settle into the right corner once it's there.
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!open && !held && el.isConnected) rest(true); }));
  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse' || mode() === 'icon' || held) return;
    clearTimeout(leaveT);
    enterT = setTimeout(expand, mode() === 'hover' ? 90 : 140);
  });
  el.addEventListener('pointerleave', () => {
    clearTimeout(enterT);
    if (mode() === 'icon' || held) return;
    leaveT = setTimeout(() => rest(), 180);
  });
  // Icon (or a touch screen): click the icon to open, click anywhere else to close.
  el.addEventListener('click', (e) => {
    if (!el.classList.contains('gm-chip') || (hoverable && mode() === 'hover')) return;
    e.preventDefault();
    expand();
    const away = (ev) => { if (!el.contains(ev.target)) { removeEventListener('pointerdown', away, true); rest(); } };
    setTimeout(() => addEventListener('pointerdown', away, true), 0);
  });
  // Picking the card up to move it: back to its real size first, so it's measured and dropped
  // in the right place; it goes back to resting once it's put down.
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button')) return;
    clearTimeout(enterT);
    held = true;
    open = false;
    el.classList.add('gm-instant');
    clearInline();
    void el.offsetWidth;
    el.classList.remove('gm-instant');
    const up = () => {
      removeEventListener('pointerup', up);
      setTimeout(() => { held = false; if (el.isConnected && !el.matches(':hover')) rest(true); }, 450);
    };
    addEventListener('pointerup', up);
  });
  const onResize = () => { if (!el.isConnected) return removeEventListener('resize', onResize); if (!held) rest(true); };
  addEventListener('resize', onResize);
}
