// Widgets about the browser and the web: Saved tabs (a tab stash), Frequent & closed (most
// visited sites and recently closed tabs) and Feeds (RSS / Atom, Hacker News by default).
// Same shape as the others (see widgets.js).
import * as store from './store.js';

const uid = () => Math.random().toString(36).slice(2, 10);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const favicon = (url, size = 32) => { try { return `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=${size}`; } catch { return ''; } };
function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
const small = (w) => w.size === '2x2';
const img = (src, cls = '') => { const i = el('img', cls); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = src; return i; };

const I = {
  stash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M3 4.5h18v4H3zM10 12.5h4"/></svg>',
  frequent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><path d="M16.75 13.5v6.5M13.5 16.75H20" stroke-linecap="round"/></svg>',
  feeds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14"/><circle cx="6" cy="18" r="1.4" fill="currentColor"/></svg>',
  open: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="M14 5h5v5M19 5l-8 8M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18V7.5A1.5 1.5 0 0 1 5.5 6H10"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6"/></svg>',
  save: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/></svg>',
};

// One storage listener for every widget here; each draw drops out once its widget is gone.
const watchers = new Map(); // key → Set(fn)
let listening = false;
function watch(key, body, fn) {
  if (!watchers.has(key)) watchers.set(key, new Set());
  const run = () => { if (!body.isConnected) watchers.get(key).delete(run); else fn(); };
  watchers.get(key).add(run);
  if (!listening) {
    listening = true;
    store.onChange((changes) => { for (const k of Object.keys(changes)) for (const f of [...(watchers.get(k) || [])]) f(); });
  }
}

/* ============================ Saved tabs ============================ */

export const STASH_KEY = 'stash:groups'; // with a colon, so backups carry it
const STASH_OPTS = 'stash:opts';
export async function stashOptions() { return { close: true, ...(await store.get(STASH_OPTS))[STASH_OPTS] }; }
async function getStash() { return (await store.get(STASH_KEY))[STASH_KEY] || []; }
async function putStash(list) { await store.set({ [STASH_KEY]: list.slice(0, 60) }); }

/** Save this window's tabs (not pinned ones, not this page) as a group. Returns how many were saved. */
export async function stashOpenTabs({ close } = {}) {
  if (!globalThis.chrome?.tabs) return 0;
  if (close === undefined) close = (await stashOptions()).close;
  const [all, me] = await Promise.all([chrome.tabs.query({ currentWindow: true }), chrome.tabs.getCurrent()]);
  const tabs = all.filter((t) => t.id !== me?.id && !t.pinned && /^(https?|file|ftp):/i.test(t.url || ''));
  if (!tabs.length) return 0;
  const list = await getStash();
  list.unshift({ id: uid(), at: Date.now(), tabs: tabs.map((t) => ({ url: t.url, title: t.title || hostOf(t.url) })) });
  await putStash(list);
  if (close) { try { await chrome.tabs.remove(tabs.map((t) => t.id)); } catch { /* some already closed */ } }
  return tabs.length;
}
const groupName = (g) => g.name || new Date(g.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const stash = {
  name: 'Saved tabs',
  description: 'Put away the tabs in this window to free up memory, and bring them back any time. Also from the command palette (Ctrl K).',
  icon: I.stash,
  hideName: true,
  size: '2x4',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ open: {} }),
  mount(body, w, api) {
    const d = w.data;
    d.open = d.open || {};
    body.innerHTML = `<div class="st">
      <div class="lw-head"><span class="lw-title">Saved tabs</span><span class="lw-count"></span>
        <button type="button" class="st-save" title="Save the tabs in this window">${I.save}<span>Save tabs</span></button></div>
      <div class="st-list" role="list"></div><p class="st-msg" role="status"></p></div>`;
    const list = body.querySelector('.st-list'), count = body.querySelector('.lw-count'), msg = body.querySelector('.st-msg');
    const saveBtn = body.querySelector('.st-save');
    let opts = { close: true };
    const say = (t) => { msg.textContent = t; msg.classList.add('in'); clearTimeout(say.t); say.t = setTimeout(() => msg.classList.remove('in'), 2400); };
    saveBtn.addEventListener('click', async () => {
      const n = await stashOpenTabs();
      say(n ? `Saved ${n} tab${n === 1 ? '' : 's'}${opts.close ? ' and closed them' : ''}` : 'No other tabs to save in this window');
    });
    async function openGroup(g, { win = false } = {}) {
      const urls = g.tabs.map((t) => t.url);
      if (win) chrome.windows.create({ url: urls, focused: true });
      else for (const u of urls) chrome.tabs.create({ url: u, active: false });
      if (d.removeOnOpen) { await putStash((await getStash()).filter((x) => x.id !== g.id)); }
    }
    async function draw() {
      opts = await stashOptions();
      saveBtn.querySelector('span').textContent = opts.close ? 'Save & close' : 'Save tabs';
      saveBtn.title = opts.close ? 'Save the tabs in this window, then close them' : 'Save the tabs in this window';
      const groups = await getStash();
      const total = groups.reduce((n, g) => n + g.tabs.length, 0);
      count.textContent = total ? String(total) : '';
      list.innerHTML = '';
      if (!groups.length) {
        list.append(el('p', 'lw-empty', 'Too many tabs? Save this window’s tabs here and close them. Bring them back whenever you like.'));
        return;
      }
      for (const [gi, g] of groups.entries()) {
        const open = !small(w) && (d.open[g.id] ?? gi === 0); // the newest group starts open
        const row = el('div', 'st-group' + (open ? ' open' : ''));
        row.setAttribute('role', 'listitem');
        const head = el('div', 'st-ghead');
        const tog = el('button', 'st-tog');
        tog.type = 'button';
        tog.setAttribute('aria-expanded', String(open));
        tog.innerHTML = `<span class="st-chev">${I.chev}</span><span class="st-icons"></span><span class="st-gname"></span><span class="st-gn"></span>`;
        for (const t of g.tabs.slice(0, 3)) tog.querySelector('.st-icons').append(img(favicon(t.url)));
        tog.querySelector('.st-gname').textContent = groupName(g);
        tog.querySelector('.st-gn').textContent = `${g.tabs.length}`;
        tog.title = small(w) ? `Open ${g.tabs.length} tabs` : 'Show the tabs';
        tog.addEventListener('click', () => {
          if (small(w)) { openGroup(g); return; }
          d.open[g.id] = !open; api.save(); draw();
        });
        const go = el('button', 'st-act');
        go.type = 'button'; go.innerHTML = I.open; go.title = 'Open all (Shift: in a new window)';
        go.setAttribute('aria-label', `Open all ${g.tabs.length} tabs`);
        go.addEventListener('click', (e) => openGroup(g, { win: e.shiftKey }));
        const del = el('button', 'st-act');
        del.type = 'button'; del.innerHTML = I.trash; del.title = 'Delete this group';
        del.setAttribute('aria-label', 'Delete this group');
        del.addEventListener('click', async () => { delete d.open[g.id]; api.save(); await putStash((await getStash()).filter((x) => x.id !== g.id)); });
        const acts = el('span', 'st-acts');
        acts.append(go, del);
        head.append(tog, acts);
        row.append(head);
        if (open) {
          const ul = el('ul', 'st-tabs');
          g.tabs.forEach((t, i) => {
            const li = el('li');
            const a = el('a', 'st-tab');
            a.href = t.url;
            a.title = t.url;
            a.append(img(favicon(t.url)), el('span', null, t.title || hostOf(t.url)));
            const rm = el('button', 'st-rm');
            rm.type = 'button'; rm.innerHTML = I.x; rm.title = 'Remove';
            rm.setAttribute('aria-label', `Remove ${t.title}`);
            rm.addEventListener('click', async () => {
              const all = await getStash();
              const gg = all.find((x) => x.id === g.id);
              if (!gg) return;
              gg.tabs.splice(i, 1);
              await putStash(gg.tabs.length ? all : all.filter((x) => x.id !== g.id));
            });
            li.append(a, rm);
            ul.append(li);
          });
          row.append(ul);
        }
        list.append(row);
      }
    }
    watch(STASH_KEY, body, draw);
    watch(STASH_OPTS, body, draw);
    draw();
  },
  settings: (w) => [
    { label: 'Close tabs after saving', hint: 'Frees their memory. Pinned tabs always stay.', custom: (box, changed) => {
      const t = el('input', 'toggle'); t.type = 'checkbox';
      stashOptions().then((o) => { t.checked = o.close; });
      t.addEventListener('change', async () => { await store.set({ [STASH_OPTS]: { ...(await stashOptions()), close: t.checked } }); changed(); });
      box.append(t);
    } },
    { label: 'Remove a group once opened', hint: 'Like a reading list: open it and it’s gone', get: () => !!w.data.removeOnOpen, set: (v) => { w.data.removeOnOpen = v; } },
    { actions: [{ label: 'Save tabs now', run: () => stashOpenTabs() }] },
  ],
};

/* ============================ Frequent & closed ============================ */

const PERM = { frequent: { permissions: ['topSites'] }, closed: { permissions: ['sessions'] } };
const allowed = async (k) => { try { return await chrome.permissions.contains(PERM[k]); } catch { return false; } };

const browsing = {
  name: 'Frequent & closed',
  description: 'Your most visited sites, and tabs you closed by mistake, one click away.',
  icon: I.frequent,
  hideName: true,
  size: '4x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ tab: 'frequent', hidden: [] }),
  mount(body, w, api) {
    const d = w.data;
    d.hidden = d.hidden || [];
    body.innerHTML = `<div class="bw">
      <div class="lw-head"><div class="bw-seg" role="tablist"><button type="button" role="tab" data-t="frequent">Frequent</button><button type="button" role="tab" data-t="closed">Closed</button></div></div>
      <div class="bw-body"></div></div>`;
    const box = body.querySelector('.bw-body');
    const seg = body.querySelectorAll('.bw-seg button');
    const paintSeg = () => seg.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === (d.tab || 'frequent'))));
    seg.forEach((b) => b.addEventListener('click', () => { d.tab = b.dataset.t; api.save(); paintSeg(); draw(); }));
    paintSeg();
    let turn = 0;
    async function draw() {
      const my = ++turn;
      const tab = d.tab || 'frequent';
      if (!(await allowed(tab))) {
        if (my !== turn) return;
        box.innerHTML = '';
        const m = el('div', 'lw-ask');
        m.append(el('p', null, tab === 'frequent' ? 'See the sites you visit most.' : 'Reopen tabs you closed.'));
        const b = el('button', 'lw-btn', 'Allow');
        b.type = 'button';
        b.addEventListener('click', async () => { try { await chrome.permissions.request(PERM[tab]); } catch { /* declined */ } draw(); });
        m.append(b);
        box.append(m);
        return;
      }
      if (tab === 'frequent') {
        const sites = (await chrome.topSites.get()).filter((s) => !d.hidden.includes(s.url));
        if (my !== turn) return;
        const n = { '2x2': 4, '2x4': 8, '3x4': 9, '4x2': 8, '4x3': 12, '4x4': 16 }[w.size] || 8;
        const grid = el('div', 'bw-grid');
        for (const s of sites.slice(0, n)) {
          const a = el('a', 'bw-site');
          a.href = s.url;
          a.title = `${s.title}\n${s.url}`;
          const ic = el('span', 'bw-ic');
          ic.append(img(favicon(s.url, 64)));
          a.append(ic, el('span', 'bw-name', s.title?.split(/ [|–—-] /)[0] || hostOf(s.url)));
          const rm = el('button', 'bw-hide');
          rm.type = 'button'; rm.innerHTML = I.x; rm.title = 'Don’t show this site';
          rm.setAttribute('aria-label', `Hide ${hostOf(s.url)}`);
          rm.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); d.hidden.push(s.url); api.save(); draw(); });
          a.append(rm);
          grid.append(a);
        }
        box.replaceChildren(sites.length ? grid : el('p', 'lw-empty', 'Sites you visit often will show up here.'));
      } else {
        const items = await chrome.sessions.getRecentlyClosed({ maxResults: 25 });
        if (my !== turn) return;
        const ul = el('ul', 'bw-closed');
        for (const it of items) {
          const tabInfo = it.tab, win = it.window;
          if (tabInfo && (!tabInfo.url || tabInfo.url.startsWith(location.origin))) continue; // this page itself
          const li = el('li');
          const b = el('button', 'bw-row');
          b.type = 'button';
          const when = (it.lastModified || 0) * 1000;
          if (tabInfo) {
            b.append(img(favicon(tabInfo.url)), el('span', 'bw-t', tabInfo.title || hostOf(tabInfo.url)), el('time', null, when ? ago(when) : ''));
            b.title = tabInfo.url;
          } else if (win) {
            const ic = el('span', 'bw-win'); ic.innerHTML = I.stash;
            b.append(ic, el('span', 'bw-t', `Window · ${win.tabs?.length || 0} tabs`), el('time', null, when ? ago(when) : ''));
          } else continue;
          b.addEventListener('click', () => chrome.sessions.restore((tabInfo || win).sessionId));
          li.append(b);
          ul.append(li);
        }
        box.replaceChildren(ul.children.length ? ul : el('p', 'lw-empty', 'Nothing closed yet.'));
      }
    }
    draw();
    // fresh when the tab comes back (you may have closed tabs elsewhere)
    const onVis = () => { if (!body.isConnected) return document.removeEventListener('visibilitychange', onVis); if (!document.hidden) draw(); };
    document.addEventListener('visibilitychange', onVis);
  },
  settings: (w) => [
    { label: 'Show', choice: [['frequent', 'Frequent'], ['closed', 'Closed']], get: () => w.data.tab || 'frequent', set: (v) => { w.data.tab = v; } },
    { note: w.data.hidden?.length ? `${w.data.hidden.length} site${w.data.hidden.length === 1 ? '' : 's'} hidden. Hover a site and press × to hide it.` : 'Hover a site and press × to hide it.' },
    { actions: [{ label: 'Show hidden sites', run: () => { w.data.hidden = []; }, disabled: () => !w.data.hidden?.length }] },
  ],
};

/* ============================ Feeds ============================ */

export const FEED_PRESETS = [
  ['Hacker News', 'https://hnrss.org/frontpage'],
  ['The Verge', 'https://www.theverge.com/rss/index.xml'],
  ['BBC News', 'https://feeds.bbci.co.uk/news/rss.xml'],
  ['TechCrunch', 'https://techcrunch.com/feed/'],
  ['Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index'],
  ['GitHub Blog', 'https://github.blog/feed/'],
  ['r/programming', 'https://www.reddit.com/r/programming/.rss'],
  ['NASA', 'https://www.nasa.gov/feed/'],
];
const FEED_TTL = 20 * 60 * 1000;
const feedMem = new Map(); // url → { at, items, error }

/** RSS 2.0, RSS 1.0 (RDF) and Atom, read with the browser's own XML reader. */
export function parseFeed(text, source = '') {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('not a feed');
  const txt = (n, ...tags) => { for (const t of tags) { const e = n.getElementsByTagName(t)[0]; if (e?.textContent?.trim()) return e.textContent.trim(); } return ''; };
  const title = txt(doc.documentElement, 'title') || source;
  const out = [];
  for (const it of doc.getElementsByTagName('item')) {
    const link = txt(it, 'link') || it.getElementsByTagName('guid')[0]?.textContent || '';
    out.push({ title: txt(it, 'title') || link, link: link.trim(), date: Date.parse(txt(it, 'pubDate', 'dc:date', 'date')) || 0 });
  }
  for (const it of doc.getElementsByTagName('entry')) {
    const links = [...it.getElementsByTagName('link')];
    const link = (links.find((l) => (l.getAttribute('rel') || 'alternate') === 'alternate') || links[0])?.getAttribute('href') || '';
    out.push({ title: txt(it, 'title') || link, link, date: Date.parse(txt(it, 'published', 'updated')) || 0 });
  }
  return { title, items: out.filter((x) => /^https?:/i.test(x.link)).slice(0, 40) };
}
async function loadFeed(url, force = false) {
  const mem = feedMem.get(url);
  if (!force && mem && Date.now() - mem.at < FEED_TTL) return mem;
  const key = 'feed:' + url;
  if (!force && !mem) {
    const cached = (await store.get(key))[key];
    if (cached && Date.now() - cached.at < FEED_TTL) { feedMem.set(url, cached); return cached; }
  }
  try {
    const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error(String(res.status));
    const { title, items } = parseFeed(await res.text());
    const rec = { at: Date.now(), title, items };
    feedMem.set(url, rec);
    store.set({ [key]: rec });
    return rec;
  } catch {
    const old = mem || (await store.get(key))[key];
    const rec = { ...(old || { items: [] }), at: Date.now() - FEED_TTL + 60000, error: true }; // try again in a minute
    feedMem.set(url, rec);
    return rec;
  }
}

const feeds = {
  name: 'Feeds',
  description: 'Headlines from Hacker News and any site with an RSS or Atom feed.',
  icon: I.feeds,
  hideName: true,
  size: '2x4',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ feeds: [{ id: uid(), name: 'Hacker News', url: 'https://hnrss.org/frontpage' }], view: 'all', read: [] }),
  mount(body, w, api) {
    const d = w.data;
    d.feeds = d.feeds || [];
    d.read = d.read || [];
    body.innerHTML = `<div class="rss">
      <div class="lw-head"><span class="lw-title"></span><span class="lw-count"></span>
        <button type="button" class="lw-icon-btn rss-refresh" title="Refresh" aria-label="Refresh">${I.refresh}</button></div>
      <div class="rss-chips" role="tablist"></div>
      <ul class="rss-list"></ul></div>`;
    const list = body.querySelector('.rss-list'), chips = body.querySelector('.rss-chips'), title = body.querySelector('.lw-title');
    const refreshBtn = body.querySelector('.rss-refresh');
    const view = () => (d.feeds.some((f) => f.id === d.view) ? d.view : 'all');
    function drawChips() {
      chips.innerHTML = '';
      chips.hidden = d.feeds.length < 2 || small(w);
      if (chips.hidden) return;
      for (const [id, name] of [['all', 'All'], ...d.feeds.map((f) => [f.id, f.name || hostOf(f.url)])]) {
        const b = el('button', 'rss-chip', name);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(view() === id));
        b.addEventListener('click', () => { d.view = id; api.save(); drawChips(); draw(); });
        chips.append(b);
      }
    }
    let turn = 0;
    async function draw(force = false) {
      const my = ++turn;
      const shown = view() === 'all' ? d.feeds : d.feeds.filter((f) => f.id === view());
      title.textContent = view() === 'all' ? (d.feeds.length === 1 ? d.feeds[0].name || 'Feeds' : 'Feeds') : shown[0]?.name || 'Feeds';
      if (!d.feeds.length) {
        list.innerHTML = '';
        const li = el('li', 'lw-ask');
        li.append(el('p', null, 'Add a feed to see its headlines.'));
        const b = el('button', 'lw-btn', 'Add feeds'); b.type = 'button'; b.addEventListener('click', () => api.openSettings());
        li.append(b); list.append(li);
        return;
      }
      if (!list.children.length || force) list.classList.add('loading');
      const recs = await Promise.all(shown.map((f) => loadFeed(f.url, force).then((r) => ({ f, r }))));
      if (my !== turn) return;
      list.classList.remove('loading');
      const items = recs.flatMap(({ f, r }) => r.items.map((it) => ({ ...it, src: f.name || r.title || hostOf(f.url) })))
        .sort((a, b) => b.date - a.date);
      const failed = recs.filter(({ r }) => r.error && !r.items.length).map(({ f }) => f.name || hostOf(f.url));
      list.innerHTML = '';
      const unread = items.filter((it) => !d.read.includes(it.link)).length;
      body.querySelector('.lw-count').textContent = unread ? String(unread) : '';
      for (const it of items.slice(0, 40)) {
        const li = el('li');
        const a = el('a', 'rss-item' + (d.read.includes(it.link) ? ' read' : ''));
        a.href = it.link;
        a.append(el('span', 'rss-t', it.title));
        const meta = el('span', 'rss-meta');
        if (d.feeds.length > 1 && view() === 'all') meta.append(el('span', 'rss-src', it.src));
        if (it.date) meta.append(el('time', null, ago(it.date)));
        if (meta.childNodes.length && !small(w)) a.append(meta);
        const mark = () => { if (!d.read.includes(it.link)) { d.read.unshift(it.link); d.read.length = Math.min(d.read.length, 400); a.classList.add('read'); api.save(); } };
        a.addEventListener('click', mark);
        a.addEventListener('auxclick', mark);
        li.append(a);
        list.append(li);
      }
      if (!items.length) list.append(el('li', 'lw-empty', failed.length ? `Couldn’t load ${failed.join(', ')}. Check the address in Settings.` : 'Nothing new.'));
      else if (failed.length) list.append(el('li', 'rss-err', `Couldn’t load ${failed.join(', ')}`));
    }
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.classList.add('spin');
      await draw(true);
      setTimeout(() => refreshBtn.classList.remove('spin'), 400);
    });
    drawChips();
    draw();
    // every 20 minutes while the page is visible, and when the tab comes back
    const t = setInterval(() => { if (!body.isConnected) return clearInterval(t); if (!document.hidden) draw(); }, FEED_TTL);
    const onVis = () => { if (!body.isConnected) return document.removeEventListener('visibilitychange', onVis); if (!document.hidden) draw(); };
    document.addEventListener('visibilitychange', onVis);
  },
  settings: (w) => {
    const d = w.data;
    return [
      { label: 'Feeds', hint: 'A name and the feed’s address (RSS or Atom)', custom: (box, changed, redraw) => {
        box.classList.add('lw-edit');
        const drawList = () => {
          box.innerHTML = '';
          for (const f of d.feeds) {
            const row = el('div', 'lw-edit-row rss-edit-row');
            const name = el('input', 'lw-in'); name.type = 'text'; name.value = f.name || ''; name.placeholder = 'Name'; name.maxLength = 30; name.style.flex = '0 0 34%';
            const url = el('input', 'lw-in'); url.type = 'url'; url.value = f.url; url.placeholder = 'https://…/feed'; url.spellcheck = false;
            name.addEventListener('change', () => { f.name = name.value.trim(); changed(); });
            url.addEventListener('change', () => { f.url = url.value.trim(); changed(); });
            const rm = el('button', 'lw-edit-btn'); rm.type = 'button'; rm.innerHTML = I.x; rm.title = 'Remove';
            rm.setAttribute('aria-label', `Remove ${f.name || f.url}`);
            rm.addEventListener('click', () => { d.feeds = d.feeds.filter((x) => x !== f); changed(); drawList(); });
            row.append(name, url, rm);
            box.append(row);
          }
          const add = el('button', 'lw-edit-add'); add.type = 'button';
          add.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg><span>Add a feed</span>';
          add.addEventListener('click', () => { d.feeds.push({ id: uid(), name: '', url: '' }); changed(); drawList(); box.querySelectorAll('.rss-edit-row input[type=url]')[d.feeds.length - 1]?.focus(); });
          box.append(add);
          const sugg = el('div', 'rss-presets');
          for (const [name, url] of FEED_PRESETS) {
            if (d.feeds.some((f) => f.url === url)) continue;
            const b = el('button', 'w-chip', '+ ' + name); b.type = 'button';
            b.addEventListener('click', () => { d.feeds.push({ id: uid(), name, url }); changed(); drawList(); redraw(); });
            sugg.append(b);
          }
          if (sugg.children.length) box.append(sugg);
        };
        drawList();
      } },
      { actions: [{ label: 'Mark all as read', run: () => { const all = d.feeds.flatMap((f) => feedMem.get(f.url)?.items || []).map((x) => x.link); d.read = [...new Set([...all, ...d.read])].slice(0, 400); } }] },
    ];
  },
};

export const browseWidgets = { stash, browsing, feeds };
