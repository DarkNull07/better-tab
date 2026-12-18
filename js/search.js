// Search bar: one box for your apps and the web.
// Typing shows matching apps; Enter opens the top app, or searches with the
// chosen service. Shift+Enter always searches. The chosen service is remembered.
// Also: !bangs ("!yt cats" searches YouTube once), web addresses open directly,
// maths and conversions are answered as you type (Enter copies), and suggestions
// from the search service can be picked with the arrow keys.
import { answer, ensureRates } from './calc.js';

export const ENGINES = [
  { id: 'google', ph: 'Search Google or jump to an app', name: 'Google', host: 'google.com', url: (q) => `https://www.google.com/search?q=${q}` },
  { id: 'claude', ph: 'Ask Claude anything or open an app', name: 'Claude', host: 'claude.ai', url: (q) => `https://claude.ai/new?q=${q}` },
  { id: 'chatgpt', ph: 'Ask ChatGPT anything or open an app', name: 'ChatGPT', host: 'chatgpt.com', url: (q) => `https://chatgpt.com/?q=${q}` },
  { id: 'gemini', ph: 'Ask Gemini anything or open an app', name: 'Gemini', host: 'gemini.google.com', url: (q) => `https://gemini.google.com/app?q=${q}`, copy: true },
  { id: 'perplexity', ph: 'Ask Perplexity or open an app', name: 'Perplexity', host: 'perplexity.ai', url: (q) => `https://www.perplexity.ai/search?q=${q}` },
  { id: 'youtube', ph: 'Find a video or open an app', name: 'YouTube', host: 'youtube.com', url: (q) => `https://www.youtube.com/results?search_query=${q}` },
  { id: 'duckduckgo', ph: 'Search privately or jump to an app', name: 'DuckDuckGo', host: 'duckduckgo.com', url: (q) => `https://duckduckgo.com/?q=${q}` },
  { id: 'bing', ph: 'Search Bing or jump to an app', name: 'Bing', host: 'bing.com', url: (q) => `https://www.bing.com/search?q=${q}` },
  { id: 'yahoo', ph: 'Search Yahoo or jump to an app', name: 'Yahoo', host: 'yahoo.com', url: (q) => `https://search.yahoo.com/search?p=${q}` },
  { id: 'brave', ph: 'Search Brave or jump to an app', name: 'Brave Search', host: 'search.brave.com', url: (q) => `https://search.brave.com/search?q=${q}` },
  { id: 'wikipedia', ph: 'Look something up or open an app', name: 'Wikipedia', host: 'wikipedia.org', url: (q) => `https://en.wikipedia.org/w/index.php?search=${q}` },
  { id: 'maps', ph: 'Find a place or open an app', name: 'Google Maps', host: 'maps.google.com', url: (q) => `https://www.google.com/maps/search/${q}` },
  { id: 'amazon', ph: 'Shop Amazon or open an app', name: 'Amazon', host: 'amazon.in', url: (q) => `https://www.amazon.in/s?k=${q}` },
  { id: 'github', ph: 'Find code on GitHub or open an app', name: 'GitHub', host: 'github.com', url: (q) => `https://github.com/search?q=${q}` },
  { id: 'reddit', ph: 'Search Reddit or open an app', name: 'Reddit', host: 'reddit.com', url: (q) => `https://www.reddit.com/search/?q=${q}` },
];

// "!yt cats" or "cats !yt": search somewhere else just this once. Engines by id, plus a few extras.
const extra = (name, host, url) => ({ name, host, url });
export const BANGS = {
  g: 'google', c: 'claude', gpt: 'chatgpt', gem: 'gemini', p: 'perplexity', yt: 'youtube', d: 'duckduckgo', ddg: 'duckduckgo',
  b: 'bing', y: 'yahoo', br: 'brave', w: 'wikipedia', m: 'maps', a: 'amazon', gh: 'github', r: 'reddit',
  i: extra('Google Images', 'images.google.com', (q) => `https://www.google.com/search?tbm=isch&q=${q}`),
  n: extra('Google News', 'news.google.com', (q) => `https://news.google.com/search?q=${q}`),
  tr: extra('Google Translate', 'translate.google.com', (q) => `https://translate.google.com/?sl=auto&tl=en&op=translate&text=${q}`),
  def: extra('Dictionary', 'google.com', (q) => `https://www.google.com/search?q=define+${q}`),
  mail: extra('Gmail', 'mail.google.com', (q) => `https://mail.google.com/mail/u/0/#search/${q}`),
  drive: extra('Google Drive', 'drive.google.com', (q) => `https://drive.google.com/drive/search?q=${q}`),
  so: extra('Stack Overflow', 'stackoverflow.com', (q) => `https://stackoverflow.com/search?q=${q}`),
  mdn: extra('MDN', 'developer.mozilla.org', (q) => `https://developer.mozilla.org/en-US/search?q=${q}`),
  npm: extra('npm', 'npmjs.com', (q) => `https://www.npmjs.com/search?q=${q}`),
  pypi: extra('PyPI', 'pypi.org', (q) => `https://pypi.org/search/?q=${q}`),
  x: extra('X', 'x.com', (q) => `https://x.com/search?q=${q}`),
  li: extra('LinkedIn', 'linkedin.com', (q) => `https://www.linkedin.com/search/results/all/?keywords=${q}`),
  imdb: extra('IMDb', 'imdb.com', (q) => `https://www.imdb.com/find/?q=${q}`),
  nf: extra('Netflix', 'netflix.com', (q) => `https://www.netflix.com/search?q=${q}`),
  sp: extra('Spotify', 'open.spotify.com', (q) => `https://open.spotify.com/search/${q}`),
  pin: extra('Pinterest', 'pinterest.com', (q) => `https://www.pinterest.com/search/pins/?q=${q}`),
};
export const bangEngine = (key) => {
  const b = BANGS[key?.toLowerCase()];
  return !b ? null : typeof b === 'string' ? ENGINES.find((e) => e.id === b) : { id: '!' + key.toLowerCase(), ...b };
};
/** "!yt cats" / "cats !yt" → { engine, q, bang }; anything else → null. */
export function parseBang(text) {
  // "!yt" alone is still being typed (the list of bangs shows); "!yt " with a space is ready.
  const m = text.match(/^!(\S+)\s+(.*)$/s) || text.match(/^(.+?)\s+!(\S+)\s*$/s);
  if (!m) return null;
  const [key, q] = text.startsWith('!') ? [m[1], m[2] || ''] : [m[2], m[1]];
  const engine = bangEngine(key);
  return engine ? { engine, q: q.trim(), bang: key.toLowerCase() } : null;
}

// Something typed that is a web address: open it instead of searching for it.
const TLDS = new Set('com org net io dev app ai co me in uk us de fr jp cn ru br au ca edu gov info xyz gg tv so sh ly fm to be nl it es se ch eu ac nz sg hk kr tw ie at pl pt no dk fi cz gr il za mx ar cl id my ph th vn tr ua ro hu'.split(' '));
export function asUrl(q) {
  const s = q.trim();
  if (!s || /\s/.test(s)) return null;
  if (/^(https?|ftp|file|chrome|edge|about|chrome-extension):/i.test(s)) return s;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/\S*)?$/i.test(s)) return 'http://' + s;
  const m = s.match(/^((?:[\w-]+\.)+([a-z]{2,}))(:\d+)?([/?#]\S*)?$/i);
  if (m && (TLDS.has(m[2].toLowerCase()) || /^www\./i.test(s))) return 'https://' + s;
  return null;
}

// Suggestions from the service you search with (Google's for most; DuckDuckGo's for DuckDuckGo).
const sugCache = new Map();
async function fetchSuggestions(q, engineId, signal) {
  const key = engineId + '|' + q;
  if (sugCache.has(key)) return sugCache.get(key);
  const enc = encodeURIComponent(q);
  const url = engineId === 'duckduckgo' || engineId === 'brave'
    ? `https://duckduckgo.com/ac/?q=${enc}&type=list`
    : `https://suggestqueries.google.com/complete/search?client=firefox${engineId === 'youtube' ? '&ds=yt' : ''}&q=${enc}`;
  const res = await fetch(url, { signal, credentials: 'omit' });
  const j = await res.json();
  const list = (Array.isArray(j) && Array.isArray(j[1]) ? j[1] : []).filter((x) => typeof x === 'string' && x.toLowerCase() !== q.toLowerCase()).slice(0, 5);
  sugCache.set(key, list);
  if (sugCache.size > 60) sugCache.delete(sugCache.keys().next().value);
  return list;
}

const ICON = {
  search: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></g></svg>',
  chev: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M7 10l5 5 5-5"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h13M13 6l6 6-6 6"/></svg>',
  small: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l4.5 4.5"/></g></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/></g></svg>',
};

/** How well an app matches what's typed (0 = no match). */
export function score(app, q) {
  const n = app.name.toLowerCase();
  if (!q) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 90 - (n.length - q.length) * 0.1;
  const words = n.split(/[\s\-_.]+/);
  if (words.some((w) => w.startsWith(q))) return 80;
  let host = '';
  try { host = new URL(app.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  if (host.startsWith(q)) return 72;
  if (n.includes(q)) return 60;
  if (words.map((w) => w[0]).join('').startsWith(q)) return 55;   // "pv" → Prime Video
  let i = 0;
  for (const ch of n) if (ch === q[i]) i++;
  return i === q.length ? 30 : 0;                                   // letters in order
}

export function createSearch({ root, getApps, iconFor, getEngine, setEngine, getOptions = () => ({}) }) {
  root.innerHTML = `
    <div class="sr-results" id="srResults" aria-live="polite">
      <div class="sr-sec sr-apps-sec" hidden><div class="sr-label">Apps</div><div class="sr-apps" role="listbox"></div></div>
      <div class="sr-sec sr-list-sec" hidden><div class="sr-label sr-list-label"></div><div class="sr-list" role="listbox"></div></div>
      <button type="button" class="sr-answer" hidden><span class="sr-ans-eq">=</span><span class="sr-ans-val"></span><span class="sr-ans-tip">Copy</span></button>
    </div>
    <div class="sr-menu" id="srMenu" role="listbox" aria-label="Search with"></div>
    <div class="sr-bar">
      <span class="sr-glass-icon">${ICON.search}</span><button type="button" class="sr-engine" aria-label="Choose where to search" aria-haspopup="listbox"><span class="sr-ename"></span><span class="sr-chev">${ICON.chev}</span></button>
      <input type="text" class="sr-input" placeholder="Search" spellcheck="false" autocomplete="off" aria-label="Search apps and the web">
      <span class="sr-go" aria-hidden="true">${ICON.arrow}</span>
    </div>
    <div class="sr-hint"><div class="sr-hint-inner"></div></div>`;
  const bar = root.querySelector('.sr-bar');
  const input = root.querySelector('.sr-input');
  const engineBtn = root.querySelector('.sr-engine');
  const engineName = engineBtn.querySelector('.sr-ename');
  const menu = root.querySelector('.sr-menu');
  const results = root.querySelector('.sr-results');
  const appsSec = results.querySelector('.sr-apps-sec');
  const appsBox = results.querySelector('.sr-apps');
  const listSec = results.querySelector('.sr-list-sec');
  const listLabel = results.querySelector('.sr-list-label');
  const listBox = results.querySelector('.sr-list');
  const ansBtn = results.querySelector('.sr-answer');
  const hint = root.querySelector('.sr-hint-inner');
  let matches = [];
  let sel = 0;            // index in matches; matches.length = the "search" option
  let lastKey = '';
  let rows = [];          // the list under the apps: suggestions or !bangs. Best first (drawn nearest the bar).
  let row = -1;           // picked row with ↑ ↓, -1 = none
  let ans = null;         // { text, copy } for maths
  let url = null;         // a web address to open
  let bang = null;        // { engine, q, bang }
  let sugTimer = 0, sugAbort = null, copiedAt = 0;

  const engine = () => ENGINES.find((e) => e.id === getEngine()) || ENGINES[0];
  const target = () => bang?.engine || engine();
  const query = () => (bang ? bang.q : input.value.trim());

  function paintEngine() {
    const e = target();
    engineName.textContent = e.name;
    root.classList.toggle('banged', !!bang);
    engineBtn.title = bang ? `!${bang.bang}: searching ${e.name} this time` : `Searching with ${e.name}`;
    input.placeholder = root.classList.contains('open') ? engine().ph : 'Search';
  }

  /* ---------- open / close with a liquid squish ---------- */
  // The placeholder changes while the bar morphs, so it's hidden until the shape settles.
  let phTimer;
  function hidePlaceholder() {
    root.classList.add('ph-wait');
    clearTimeout(phTimer);
    phTimer = setTimeout(() => root.classList.remove('ph-wait'), 380);
  }
  function open() {
    if (root.classList.contains('open')) return;
    hidePlaceholder();
    root.classList.add('open');
    bar.classList.remove('squish');
    void bar.offsetWidth;
    bar.classList.add('squish');
    paintEngine();
  }
  function close(force = false) {
    if (!force && input.value.trim()) return;
    hidePlaceholder();
    root.classList.remove('open', 'menu-open', 'has-results');
    if (force) input.value = '';
    matches = []; rows = []; row = -1; ans = null; url = null; bang = null;
    clearTimeout(sugTimer); sugAbort?.abort();
    paintEngine();
    renderHint();
  }

  /* ---------- engine menu ---------- */
  function renderMenu() {
    menu.innerHTML = '';
    for (const e of ENGINES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sr-opt';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(e.id === engine().id));
      b.innerHTML = `<span></span>${e.id === engine().id ? ICON.check : ''}`;
      b.querySelector('span').textContent = e.name;
      b.addEventListener('click', () => {
        setEngine(e.id);
        root.classList.remove('menu-open');
        paintEngine(); update();
        input.focus();
      });
      menu.append(b);
    }
  }
  engineBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const on = !root.classList.contains('menu-open');
    if (on) renderMenu();
    root.classList.toggle('menu-open', on);
    if (on) menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  });

  /* ---------- results ---------- */
  function update() {
    const raw = input.value.trim();
    bang = parseBang(input.value.replace(/^\s+/, ''));
    const q = (bang ? '' : raw).toLowerCase();
    const key = raw.toLowerCase();
    matches = q && getOptions().apps !== false ? getApps()
      .map((a) => ({ a, s: score(a, q) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s)
      .slice(0, 7)
      .map((x) => x.a) : [];
    if (key !== lastKey) { sel = 0; row = -1; }
    lastKey = key;
    // Maths and conversions; a web address.
    const a = bang ? null : answer(raw);
    ans = a && !a.pending ? a : a?.pending ? { text: 'Getting exchange rates…', pending: true } : null;
    if (a?.pending) ensureRates().then(() => { if (input.value.trim() === raw) update(); });
    url = bang || ans ? null : asUrl(raw);
    // "!" and a few letters: the bangs that start with them.
    const bangTyping = /^!\S*$/.test(raw) && !bang ? raw.slice(1).toLowerCase() : null;
    if (bangTyping !== null) {
      rows = Object.keys(BANGS).filter((k) => k.startsWith(bangTyping))
        .sort((a, b) => (a === bangTyping ? -1 : b === bangTyping ? 1 : a.length - b.length))
        .slice(0, 6).map((k) => ({ kind: 'bang', key: k, engine: bangEngine(k) }));
      clearTimeout(sugTimer); sugAbort?.abort();
      drawList('Search somewhere else');
    } else {
      rows = rows.filter((r) => r.kind === 'sug'); // kept until fresh ones arrive, so the list doesn't flicker
      drawList('Suggestions');
      askSuggestions();
    }
    paintEngine();
    const prev = new Map([...appsBox.children].map((el, i) => [el.dataset.url, { el, i }]));
    const next = matches.map((app, i) => {
      const had = prev.get(app.url);
      let b = had?.el;
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.dataset.url = app.url;
        b.innerHTML = '<img alt=""><span></span>';
        b.querySelector('img').src = iconFor(app);
        b.querySelector('span').textContent = app.name;
        b.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the box
        b.addEventListener('click', () => go(app.url));
        b.addEventListener('animationend', () => b.classList.remove('enter'));
      }
      const moved = !had || had.i !== i;
      const playing = !moved && b.classList.contains('enter');
      b.className = 'sr-app' + (i === sel && row < 0 ? ' sel' : '') + (playing ? ' enter' : '');
      if (moved) { b.style.setProperty('--i', had ? 0 : i); void b.offsetWidth; b.classList.add('enter'); }
      return b;
    });
    appsBox.replaceChildren(...next);
    appsSec.hidden = !matches.length;
    ansBtn.hidden = !ans;
    if (ans) {
      ansBtn.querySelector('.sr-ans-val').textContent = ans.text;
      ansBtn.classList.toggle('pending', !!ans.pending);
      ansBtn.classList.toggle('copied', Date.now() - copiedAt < 1200);
    }
    paintResults();
    renderHint();
  }
  function paintResults() {
    root.classList.toggle('has-results', matches.length > 0 || rows.length > 0 || !!ans);
  }

  function drawList(label) {
    listLabel.textContent = label;
    listBox.replaceChildren(...rows.map((r, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sr-row' + (i === row ? ' sel' : '');
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(i === row));
      if (r.kind === 'bang') {
        b.innerHTML = `<span class="sr-row-ic">${ICON.bolt}</span><kbd></kbd><span class="sr-row-t"></span>`;
        b.querySelector('kbd').textContent = '!' + r.key;
        b.querySelector('.sr-row-t').textContent = r.engine.name;
      } else {
        // the part you typed stays plain, the rest is bold (like the address bar)
        b.innerHTML = `<span class="sr-row-ic">${ICON.small}</span><span class="sr-row-t"><span></span><b></b></span>`;
        const typed = query();
        const same = r.text.toLowerCase().startsWith(typed.toLowerCase());
        b.querySelector('.sr-row-t span').textContent = same ? r.text.slice(0, typed.length) : '';
        b.querySelector('.sr-row-t b').textContent = same ? r.text.slice(typed.length) : r.text;
      }
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => pick(r));
      return b;
    }));
    listSec.hidden = !rows.length;
  }
  function askSuggestions() {
    clearTimeout(sugTimer);
    const q = query();
    if (getOptions().suggest === false || q.length < 2 || ans || url || q.length > 80) { sugAbort?.abort(); if (rows.length) { rows = []; drawList('Suggestions'); } return; }
    const id = target().id;
    sugTimer = setTimeout(async () => {
      sugAbort?.abort();
      const ctl = (sugAbort = new AbortController());
      try {
        const list = await fetchSuggestions(q, id, ctl.signal);
        if (ctl.signal.aborted || query() !== q) return;
        const keep = rows[row]?.text;
        rows = list.map((text) => ({ kind: 'sug', text, for: q.toLowerCase() }));
        row = keep ? rows.findIndex((r) => r.text === keep) : -1;
        drawList('Suggestions');
        paintResults();
        renderHint();
      } catch { /* offline or blocked: no suggestions */ }
    }, sugCache.has(id + '|' + q) ? 0 : 140);
  }
  function pick(r) {
    if (r.kind === 'bang') { input.value = `!${r.key} `; input.focus(); update(); return; }
    search(r.text);
  }

  function renderHint() {
    const q = input.value.trim();
    const e = target();
    if (!q || getOptions().hints === false) { hint.innerHTML = ''; root.classList.remove('has-hint'); return; }
    root.classList.add('has-hint');
    const shift = `<span class="sr-sep">·</span><kbd>Shift</kbd> <kbd>Enter</kbd> to search ${esc(e.name)}`;
    const app = row < 0 ? matches[sel] : null;
    const r = rows[row];
    if (r) hint.innerHTML = r.kind === 'bang' ? `Press <kbd>Enter</kbd> to use <b>!${esc(r.key)}</b>` : `Press <kbd>Enter</kbd> to search ${esc(e.name)} for <b>${esc(r.text)}</b>`;
    else if (/^!\S*$/.test(q) && !bang && rows.length) hint.innerHTML = `Press <kbd>Tab</kbd> to use <b>!${esc(rows[0].key)}</b>`;
    else if (ans && !ans.pending) hint.innerHTML = Date.now() - copiedAt < 1200 ? `Copied <b>${esc(ans.copy)}</b>` : `Press <kbd>Enter</kbd> to copy <b>${esc(ans.text)}</b>${shift}`;
    else if (app) { hint.innerHTML = `Press <kbd>Enter</kbd> to open <b></b>${shift}`; hint.querySelector('b').textContent = app.name; }
    else if (url) hint.innerHTML = `Press <kbd>Enter</kbd> to open <b>${esc(url.replace(/^https?:\/\//, '').slice(0, 48))}</b>${shift}`;
    else if (bang && !bang.q) hint.innerHTML = `Type what to search on ${esc(e.name)}, or press <kbd>Enter</kbd> to open it`;
    else hint.innerHTML = `Press <kbd>Enter</kbd> to search ${esc(e.name)}${rows.length ? '<span class="sr-sep">·</span><kbd>↑</kbd> for suggestions' : ''}`;
  }

  /* ---------- go ---------- */
  function go(to) {
    // The browser's own pages can't be opened by a page: ask the tabs API instead.
    if (/^(chrome|edge|about|brave):/i.test(to) && globalThis.chrome?.tabs) {
      if (getOptions().newTab) chrome.tabs.create({ url: to }); else chrome.tabs.update({ url: to });
      close(true); input.blur();
      return;
    }
    if (getOptions().newTab) { window.open(to, '_blank', 'noopener'); close(true); input.blur(); } else location.assign(to);
  }
  async function search(text = query()) {
    const e = target();
    if (!text) { if (bang) go(`https://${e.host}`); return; }
    if (e.copy) { try { await navigator.clipboard.writeText(text); } catch { /* no clipboard */ } }
    go(e.url(encodeURIComponent(text)));
  }
  async function copyAnswer() {
    if (!ans || ans.pending) return;
    try { await navigator.clipboard.writeText(ans.copy); copiedAt = Date.now(); } catch { copiedAt = 0; }
    update();
    setTimeout(() => { if (root.classList.contains('open')) update(); }, 1250);
  }
  ansBtn.addEventListener('mousedown', (e) => e.preventDefault());
  ansBtn.addEventListener('click', copyAnswer);

  input.addEventListener('focus', open);
  bar.addEventListener('click', () => input.focus());
  input.addEventListener('input', () => { root.classList.remove('menu-open'); update(); });
  const moveRow = (to) => {
    row = Math.max(-1, Math.min(rows.length - 1, to));
    listBox.querySelectorAll('.sr-row').forEach((b, i) => { b.classList.toggle('sel', i === row); b.setAttribute('aria-selected', String(i === row)); });
    appsBox.querySelectorAll('.sr-app').forEach((b, i) => b.classList.toggle('sel', i === sel && row < 0));
    renderHint();
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.isComposing) return;
    const bangTyping = /^!\S*$/.test(input.value.trim()) && !bang && rows.length;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (ev.shiftKey) { search(); return; }
      const app = matches[sel];
      if (rows[row]) pick(rows[row]);
      else if (bangTyping) pick(rows[0]);
      else if (ans) copyAnswer();
      else if (app) go(app.url);
      else if (url) go(url);
      else search();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      if (root.classList.contains('menu-open')) { root.classList.remove('menu-open'); return; }
      if (row >= 0) { moveRow(-1); return; }
      close(true); input.blur();
    } else if (ev.key === 'ArrowUp' && rows.length) {
      // the list sits above the bar, best first nearest the bar: ↑ walks away from the box
      ev.preventDefault(); moveRow(row + 1);
    } else if (ev.key === 'ArrowDown' && row >= 0) {
      ev.preventDefault(); moveRow(row - 1);
    } else if (ev.key === 'Tab' && bangTyping && !ev.shiftKey) {
      ev.preventDefault(); pick(rows[Math.max(row, 0)]);
    } else if ((ev.key === 'ArrowRight' && input.selectionStart === input.value.length && matches.length) || (ev.key === 'Tab' && !ev.shiftKey && matches.length)) {
      ev.preventDefault();
      row = -1; sel = (sel + 1) % (matches.length + 1); update();
    } else if ((ev.key === 'ArrowLeft' && input.selectionStart === input.value.length && sel > 0) || (ev.key === 'Tab' && ev.shiftKey && matches.length)) {
      ev.preventDefault();
      row = -1; sel = (sel - 1 + matches.length + 1) % (matches.length + 1); update();
    }
  });
  input.addEventListener('blur', () => setTimeout(() => {
    if (!root.contains(document.activeElement)) { root.classList.remove('menu-open'); close(); }
  }, 120));
  document.addEventListener('pointerdown', (e) => {
    if (!root.contains(e.target) && root.classList.contains('open')) { input.blur(); close(true); }
  });

  // Start typing anywhere on the page to search.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (root.hidden || document.querySelector('dialog[open], .notes-overlay:not([hidden])') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === '/' || (getOptions().anywhere !== false && e.key.length === 1 && /\S/.test(e.key) && e.key !== '?')) {
      if (e.key === '/') e.preventDefault();
      input.focus();
    }
  });

  paintEngine();
  return {
    refresh: () => { paintEngine(); if (root.classList.contains('open')) update(); },
    focus: (text) => { if (root.hidden) return false; input.focus(); if (text != null) { input.value = text; update(); } return true; },
  };
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
