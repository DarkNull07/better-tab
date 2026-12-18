// Command palette: Ctrl/⌘ K. One box for everything: your apps (every mode), BetterTab's own
// actions, open tabs, and (once allowed) bookmarks and history, plus maths and a web search.
// Arrow keys move, Enter runs, Ctrl/⌘ Enter opens in a new tab, Esc closes.
import { score, parseBang, asUrl } from './search.js';
import { answer, ensureRates } from './calc.js';

const SVG = {
  search: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></g></svg>',
  tab: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M3.5 9.5h17"/></g></svg>',
  globe: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/></g></svg>',
  equals: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 9.5h12M6 14.5h12"/></svg>',
  key: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 4.5 7v5c0 4.2 3.2 7.6 7.5 8.5 4.3-.9 7.5-4.3 7.5-8.5V7z"/><path d="M9 12l2 2 4-4"/></g></svg>',
};
const GROUPS = { answer: 'Answer', apps: 'Apps', actions: 'Actions', tabs: 'Open tabs', bookmarks: 'Bookmarks', history: 'History', web: 'Web' };
const OPT = { permissions: ['bookmarks', 'history'] };
const favicon = (url) => {
  try { return `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=32`; } catch { return ''; }
};
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const has = (s, q) => s.toLowerCase().includes(q);
/** Every word typed appears somewhere in the text (order doesn't matter). */
const allWords = (text, q) => q.split(/\s+/).every((w) => has(text, w));

export function createPalette(ctx) {
  const dlg = document.createElement('dialog');
  dlg.className = 'cmdk';
  dlg.setAttribute('aria-label', 'Command palette');
  dlg.innerHTML = `
    <div class="cmdk-panel">
      <div class="cmdk-bar">${SVG.search}<input class="cmdk-in" type="text" spellcheck="false" autocomplete="off"
        placeholder="Search apps, tabs, actions…" role="combobox" aria-expanded="true" aria-controls="cmdkList" aria-autocomplete="list"><kbd>esc</kbd></div>
      <div class="cmdk-list" id="cmdkList" role="listbox"></div>
      <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>${ctx.mac ? '⌘' : 'Ctrl'}</kbd><kbd>↵</kbd> new tab</span><span class="cmdk-foot-r"><kbd>!</kbd> bangs · <kbd>=</kbd> maths</span></div>
    </div>`;
  document.body.append(dlg);
  const input = dlg.querySelector('.cmdk-in');
  const list = dlg.querySelector('.cmdk-list');
  let items = [];
  let sel = 0;
  let seq = 0;
  let tabsCache = null;
  let allowed = null; // bookmarks + history permission

  async function checkAllowed() {
    try { allowed = await chrome.permissions.contains(OPT); } catch { allowed = false; }
    return allowed;
  }

  function open(text = '') {
    if (dlg.open) { input.select(); return; }
    tabsCache = null;
    input.value = text;
    dlg.classList.remove('out');
    dlg.showModal();
    input.focus();
    checkAllowed().then(() => refresh());
    refresh();
  }
  function close() {
    if (!dlg.open || dlg.classList.contains('out')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dlg.close(); return; }
    dlg.classList.add('out');
    setTimeout(() => { dlg.close(); dlg.classList.remove('out'); }, 160);
  }
  const toggle = () => (dlg.open ? close() : open());
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // the backdrop

  async function openTabs() {
    if (tabsCache) return tabsCache;
    try {
      const [all, me] = await Promise.all([chrome.tabs.query({}), chrome.tabs.getCurrent()]);
      tabsCache = all.filter((t) => t.id !== me?.id && t.url && !t.url.startsWith(location.origin))
        .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
    } catch { tabsCache = []; }
    return tabsCache;
  }
  const openUrl = (url, newTab) => ctx.openUrl(url, newTab);
  async function switchTo(t) {
    try {
      await chrome.tabs.update(t.id, { active: true });
      await chrome.windows.update(t.windowId, { focused: true });
      // like the address bar's "Switch to this tab": the new tab you came from goes away
      const me = await chrome.tabs.getCurrent();
      if (me && me.id !== t.id) chrome.tabs.remove(me.id);
    } catch { /* tab closed meanwhile */ }
  }

  /* ---------- building the list ---------- */
  async function refresh() {
    const my = ++seq;
    const raw = input.value.trim();
    const q = raw.toLowerCase();
    const out = [];
    // Maths and conversions.
    const a = answer(raw.replace(/^=\s*/, ''));
    if (a?.pending) ensureRates().then(() => { if (my === seq) refresh(); });
    else if (a) out.push({ group: 'answer', icon: SVG.equals, title: a.text, sub: 'Copy the answer', big: true, run: () => ctx.copy(a.copy) });
    // Apps (all modes).
    if (q) {
      for (const { app, s } of ctx.apps().map((app) => ({ app, s: score(app, q) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).slice(0, 6)) {
        out.push({ group: 'apps', img: ctx.iconFor(app), title: app.name, sub: hostOf(app.url), url: app.url, run: (nt) => ctx.openApp(app, nt) });
      }
    }
    // BetterTab actions.
    const acts = ctx.actions().map((act) => ({ act, s: q ? Math.max(score({ name: act.title, url: '' }, q), ...(act.keywords || []).map((k) => score({ name: k, url: '' }, q) - 5), allWords(act.title + ' ' + (act.keywords || []).join(' '), q) ? 50 : 0) : 1 }))
      .filter((x) => x.s > 0 && (q || x.act.top)).sort((x, y) => y.s - x.s).slice(0, q ? 7 : 12);
    for (const { act } of acts) out.push({ group: 'actions', icon: act.icon, title: act.title, sub: act.sub, kbd: act.kbd, run: act.run });
    paint(out, raw);
    // Open tabs, bookmarks and history arrive a moment later.
    const later = [];
    const tabs = await openTabs();
    if (my !== seq) return;
    for (const t of (q ? tabs.filter((t) => allWords(`${t.title} ${t.url}`, q)) : tabs).slice(0, q ? 5 : 6)) {
      later.push({ group: 'tabs', img: t.favIconUrl && !t.favIconUrl.startsWith('chrome') ? t.favIconUrl : favicon(t.url), title: t.title || hostOf(t.url), sub: hostOf(t.url), kbd: 'Switch', run: () => switchTo(t) });
    }
    if (q && allowed) {
      try {
        const [bms, his] = await Promise.all([
          chrome.bookmarks.search(raw).catch(() => []),
          chrome.history.search({ text: raw, maxResults: 8, startTime: 0 }).catch(() => []),
        ]);
        if (my !== seq) return;
        const seen = new Set();
        for (const b of bms.filter((b) => b.url).slice(0, 5)) {
          seen.add(b.url);
          later.push({ group: 'bookmarks', img: favicon(b.url), title: b.title || hostOf(b.url), sub: hostOf(b.url), url: b.url, run: (nt) => openUrl(b.url, nt) });
        }
        for (const h of his.filter((h) => !seen.has(h.url)).slice(0, 5)) {
          later.push({ group: 'history', img: favicon(h.url), title: h.title || hostOf(h.url), sub: hostOf(h.url), url: h.url, run: (nt) => openUrl(h.url, nt) });
        }
      } catch { /* permission withdrawn */ }
    }
    if (q && allowed === false) {
      later.push({ group: 'bookmarks', icon: SVG.key, title: 'Search bookmarks and history too', sub: 'Asks Chrome once', keep: true, run: async () => {
        try { allowed = await chrome.permissions.request(OPT); } catch { allowed = false; }
        refresh();
      } });
    }
    // The web, last: a bang, a web address, or the search service.
    if (q) {
      const bang = parseBang(raw);
      const url = !bang && asUrl(raw);
      if (url) later.push({ group: 'web', icon: SVG.globe, title: `Open ${url.replace(/^https?:\/\//, '')}`, url, run: (nt) => openUrl(url, nt) });
      const e = bang?.engine || ctx.engine();
      const text = bang ? bang.q : raw;
      later.push({ group: 'web', icon: SVG.search, title: text ? `Search ${e.name} for “${text}”` : `Open ${e.name}`, run: (nt) => openUrl(text ? e.url(encodeURIComponent(text)) : `https://${e.host}`, nt) });
    }
    if (my === seq) paint(out.concat(later), raw, true);
  }

  function paint(next, raw, final = false) {
    const keepTitle = items[sel]?.title;
    items = next;
    // With something typed, the first app (or the answer) is picked; while results arrive the pick stays put.
    const again = final && keepTitle ? items.findIndex((it) => it.title === keepTitle) : -1;
    sel = again >= 0 && input.dataset.typed !== '1' ? again : 0;
    input.dataset.typed = '0';
    list.innerHTML = '';
    let group = '';
    items.forEach((it, i) => {
      if (it.group !== group) {
        group = it.group;
        const h = document.createElement('div');
        h.className = 'cmdk-group';
        h.textContent = GROUPS[group] || '';
        list.append(h);
      }
      const b = document.createElement('div');
      b.className = 'cmdk-row' + (it.big ? ' big' : '') + (i === sel ? ' sel' : '');
      b.setAttribute('role', 'option');
      b.id = 'cmdk-' + i;
      b.setAttribute('aria-selected', String(i === sel));
      const ic = document.createElement('span');
      ic.className = 'cmdk-ic';
      if (it.img) { const img = document.createElement('img'); img.alt = ''; img.src = it.img; img.loading = 'lazy'; img.onerror = () => { ic.innerHTML = SVG.globe; }; ic.append(img); } else ic.innerHTML = it.icon || '';
      const t = document.createElement('span');
      t.className = 'cmdk-t';
      t.textContent = it.title;
      b.append(ic, t);
      if (it.sub) { const s = document.createElement('span'); s.className = 'cmdk-sub'; s.textContent = it.sub; b.append(s); }
      if (it.kbd) { const k = document.createElement('span'); k.className = 'cmdk-kind'; k.textContent = it.kbd; b.append(k); }
      b.addEventListener('pointermove', () => { if (sel !== i) select(i, false); });
      b.addEventListener('click', (e) => run(i, e.ctrlKey || e.metaKey));
      list.append(b);
    });
    if (!items.length && raw) {
      const p = document.createElement('div');
      p.className = 'cmdk-empty';
      p.textContent = 'Nothing found';
      list.append(p);
    }
    input.setAttribute('aria-activedescendant', items.length ? 'cmdk-' + sel : '');
  }
  function select(i, scroll = true) {
    if (!items.length) return;
    sel = (i + items.length) % items.length;
    list.querySelectorAll('.cmdk-row').forEach((r, k) => { r.classList.toggle('sel', k === sel); r.setAttribute('aria-selected', String(k === sel)); });
    input.setAttribute('aria-activedescendant', 'cmdk-' + sel);
    if (scroll) list.querySelector('.cmdk-row.sel')?.scrollIntoView({ block: 'nearest' });
  }
  async function run(i, newTab = false) {
    const it = items[i];
    if (!it) return;
    if (!it.keep) close();
    await it.run(newTab);
  }

  input.addEventListener('input', () => { input.dataset.typed = '1'; refresh(); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); select(sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); select(sel - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(sel, e.ctrlKey || e.metaKey); }
    else if (e.key === 'Tab') { e.preventDefault(); select(sel + (e.shiftKey ? -1 : 1)); }
  });

  return { open, close, toggle, get isOpen() { return dlg.open; } };
}

/* ---------- Keyboard shortcuts sheet (press ?) ---------- */
export function createShortcutSheet({ mac }) {
  const mod = mac ? '⌘' : 'Ctrl';
  const rows = [
    ['Search', [[[mod, 'K'], 'Command palette: apps, tabs, bookmarks, actions'], [['/'], 'Search the web and your apps'], [['Type'], 'Start typing anywhere to search'], [['↑'], 'Pick a suggestion while searching']]],
    ['In the search bar', [[['Enter'], 'Open the top app, a web address, or search'], [['Shift', 'Enter'], 'Always search the web'], [['!yt', 'cats'], 'Search one place just this once (type ! for the list)'], [['12% of 80'], 'Maths, units and money are answered as you type']]],
    ['Everywhere', [[['?'], 'These shortcuts'], [['Esc'], 'Close whatever is open'], [[mod, 'Enter'], 'In the palette: open in a new tab']]],
  ];
  const dlg = document.createElement('dialog');
  dlg.className = 'keys-sheet';
  dlg.setAttribute('aria-label', 'Keyboard shortcuts');
  dlg.innerHTML = `<div class="ks-head"><h2>Keyboard shortcuts</h2><button type="button" class="ks-x" aria-label="Close"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="ks-body"></div>`;
  const body = dlg.querySelector('.ks-body');
  for (const [title, list] of rows) {
    const sec = document.createElement('section');
    const h = document.createElement('h3'); h.textContent = title; sec.append(h);
    for (const [keys, what] of list) {
      const r = document.createElement('div'); r.className = 'ks-row';
      const k = document.createElement('span'); k.className = 'ks-keys';
      for (const key of keys) { const kb = document.createElement('kbd'); kb.textContent = key; k.append(kb); }
      const t = document.createElement('span'); t.textContent = what;
      r.append(t, k); sec.append(r);
    }
    body.append(sec);
  }
  document.body.append(dlg);
  dlg.querySelector('.ks-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return { open: () => { if (!dlg.open) dlg.showModal(); }, close: () => dlg.close() };
}
