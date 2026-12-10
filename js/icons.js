// Icon pipeline.
//
// Order of preference (the site's own artwork always wins over a look-alike):
//   1. The site's own app icon: PWA manifest icons (maskable first) and
//      apple-touch-icon. Only trusted when the page didn't redirect to another
//      host (e.g. mail.google.com → workspace.google.com would give Google's logo).
//   2. Large site logos (<link rel="icon"> 96px+ or SVG) from the page itself.
//   3. The App Store icon (iTunes Search API, free, no key), but ONLY when the
//      developer's website is this site. Matching by name alone picked up other
//      people's apps (e.g. "Monkeytype" → a cartoon monkey game).
//   4. Brandfetch "icon" (the brand's square social-profile icon), if a client ID
//      is set. Brandfetch only allows hotlinking, so we probe it with a plain <img>
//      and store the URL, never the image bytes.
//   5. The site's favicon, as sharp as we can get it: Google's high-res favicon
//      service, DuckDuckGo's, the page's own <link rel="icon">, /favicon.ico,
//      Chrome's own cache (the icon you see on the tab), then Google's small one.
//   6. A generated letter tile.
//
// Everything except Brandfetch is cached locally as a PNG.
//
// Anything with transparency, or too small to fill a tile, is placed on an
// opaque rounded-square background so every icon looks like an app icon.

const SIZE = 256;
const hasChrome = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL;

// Bump when the lookup order changes so older cached icons get re-checked.
export const ICON_PIPELINE = 6;
// Sources worth looking at again when the pipeline changes (the ones v6 improved).
export const RECHECK_SOURCES = ['favicon', 'faviconhd', 'letter', 'site', 'pagelogo', 'brand'];

export const SOURCE_LABEL = {
  brandfetch: 'Brandfetch',
  maskable: 'Site app icon',
  touch: 'Site app icon',
  appstore: 'App Store icon',
  site: 'Site logo',
  favicon: 'Favicon',
  faviconhd: 'Favicon (HD)',
  pagelogo: 'Site logo',
  brand: 'Name tile in the site’s colour',
  custom: 'Custom',
  letter: 'Letter tile',
};

export function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new Error('Enter a link');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  const u = new URL(s);
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https links work here');
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new Error('That doesn’t look like a website');
  return u.href;
}

export function domainOf(url) {
  return new URL(url).hostname.replace(/^www\./, '');
}

export function prettyName(url) {
  const host = domainOf(url).split('.');
  const skip = new Set(['m', 'app', 'web', 'my', 'en', 'in', 'us', 'uk', 'www']);
  let label = host.length > 1 ? host[host.length - 2] : host[0];
  if (['co', 'com', 'org', 'net', 'gov', 'ac'].includes(label) && host.length > 2) label = host[host.length - 3];
  if (host.length > 2 && !skip.has(host[0]) && host[0] !== label && host[0].length > 2) {
    // e.g. mail.google.com -> "Mail"
    label = host[0];
  }
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function brandfetchUrl(pageUrl, clientId) {
  const d = encodeURIComponent(domainOf(pageUrl));
  return `https://cdn.brandfetch.io/domain/${d}/w/256/h/256/fallback/404/type/icon?c=${encodeURIComponent(clientId)}`;
}

/* ---------- network helpers ---------- */

async function fetchT(url, opts = {}, ms = 7000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

function decodeBlob(blob) {
  return new Promise((resolve, reject) => {
    const u = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { img._objectUrl = u; resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Could not decode image')); };
    img.src = u;
  });
}

async function loadImage(url) {
  const r = await fetchT(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html') || type.includes('json')) throw new Error('Not an image');
  const blob = await r.blob();
  if (blob.size < 60) throw new Error('Empty image');
  return decodeBlob(blob);
}

function imgSize(img) {
  // SVGs without width/height report 0 — they are vectors, so treat as large.
  return Math.min(img.naturalWidth || 512, img.naturalHeight || 512);
}

/** Probe an image by hotlinking it (used for Brandfetch, which forbids downloading). */
export function probeHotlink(url, min = 64, ms = 6000) {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'strict-origin-when-cross-origin';
    const done = (ok) => { clearTimeout(t); img.onload = img.onerror = null; resolve(ok); };
    const t = setTimeout(() => done(false), ms);
    img.onload = () => done(imgSize(img) >= min);
    img.onerror = () => done(false);
    img.src = url;
  });
}

/* ---------- page scan ---------- */

function parseSizes(s) {
  if (!s) return 0;
  if (/any/i.test(s)) return 512;
  let best = 0;
  for (const m of s.matchAll(/(\d+)\s*x\s*(\d+)/gi)) best = Math.max(best, Math.min(+m[1], +m[2]));
  return best;
}

/** Fetch the page once and collect its name + icon candidates. */
export async function scanPage(pageUrl) {
  const result = { name: '', candidates: [], trusted: true };
  let doc, base;
  try {
    const r = await fetchT(pageUrl, { headers: { Accept: 'text/html' } }, 8000);
    if (!r.ok) return result;
    base = r.url || pageUrl;
    // Landed on a different host (login page, marketing page…)? Its icons and
    // name belong to that page, not to the app the user asked for.
    const bare = (u) => new URL(u).hostname.replace(/^www\./, '');
    if (bare(base) !== bare(pageUrl)) { result.trusted = false; return result; }
    const html = await r.text();
    doc = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    return result;
  }
  const abs = (h) => { try { return new URL(h, base).href; } catch { return null; } };
  const meta = (sel) => doc.querySelector(sel)?.getAttribute('content')?.trim() || '';

  result.name = meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]') || meta('meta[name="apple-mobile-web-app-title"]');

  let manifestUrl = null;
  for (const l of doc.querySelectorAll('link[rel][href]')) {
    const rel = l.getAttribute('rel').toLowerCase();
    const href = abs(l.getAttribute('href'));
    if (!href) continue;
    const isSvg = /\.svg(\?|#|$)/i.test(href) || (l.getAttribute('type') || '').includes('svg');
    const size = parseSizes(l.getAttribute('sizes'));
    if (rel.includes('apple-touch-icon')) {
      result.candidates.push({ url: href, size: size || 180, kind: 'touch' });
    } else if (rel === 'manifest') {
      manifestUrl = href;
    } else if (/(^|\s)icon(\s|$)/.test(rel)) {
      // Big ones are logos; small ones are the favicon the tab shows (used later, as a favicon).
      if (size >= 96 || isSvg) result.candidates.push({ url: href, size: size || 512, kind: 'site' });
      else result.candidates.push({ url: href, size: size || 32, kind: 'linkicon' });
    }
  }

  if (manifestUrl) {
    try {
      const r = await fetchT(manifestUrl, {}, 5000);
      if (r.ok) {
        const m = await r.json();
        if (!result.name) result.name = (m.short_name || m.name || '').trim();
        for (const ic of m.icons || []) {
          if (!ic.src) continue;
          const size = parseSizes(ic.sizes);
          if (size && size < 96) continue;
          const purpose = String(ic.purpose || 'any');
          if (/monochrome/.test(purpose) && !/any|maskable/.test(purpose)) continue;
          result.candidates.push({ url: new URL(ic.src, manifestUrl).href, size: size || 192, kind: /maskable/.test(purpose) ? 'maskable' : 'site' });
        }
      }
    } catch { /* ignore broken manifests */ }
  }

  // The logo on the page itself (<img> named like a logo) and Windows' tile image: a sharper
  // stand-in for sites whose favicon is tiny (e.g. a university portal).
  const tile = meta('meta[name="msapplication-TileImage"]');
  if (tile && abs(tile)) result.candidates.push({ url: abs(tile), size: 144, kind: 'pagelogo' });
  let logos = 0;
  for (const im of doc.querySelectorAll('img[src]')) {
    const hint = `${im.getAttribute('src')} ${im.getAttribute('alt') || ''} ${im.className || ''} ${im.id || ''}`.toLowerCase();
    if (!/logo|emblem|brand/.test(hint) || /footer|partner|sponsor|payment|badge|banner/.test(hint)) continue;
    const href = abs(im.getAttribute('src'));
    if (!href || href.startsWith('data:')) continue;
    result.candidates.push({ url: href, size: 0, kind: 'pagelogo' });
    if (++logos >= 4) break;
  }

  if (result.name.length > 28) result.name = '';
  return result;
}

/* ---------- App Store icons ---------- */

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

function regDomain(host) {
  const p = host.replace(/^www\./, '').split('.');
  const second = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu']);
  if (p.length > 2 && second.has(p[p.length - 2]) && p[p.length - 1].length === 2) return p.slice(-3).join('.');
  return p.slice(-2).join('.');
}

/**
 * Find the app's App Store icon by name. Only accepts a result whose title
 * matches the name AND whose developer is this site (website or maker name),
 * so a same-named app from someone else is never used.
 */
export async function appStoreIconUrl(pageUrl, name) {
  const n = norm(name);
  if (n.length < 2) return null;
  const site = regDomain(new URL(pageUrl).hostname);
  const siteLabel = norm(site.split('.')[0]);
  const region = (navigator.language || 'en-US').split('-')[1];
  const countries = [...new Set([(region || 'us').toLowerCase(), 'us'])];
  for (const cc of countries) {
    let data;
    try {
      const r = await fetchT(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=software&limit=15&country=${cc}`, {}, 6000);
      if (!r.ok) continue;
      data = await r.json();
    } catch { continue; }
    let best = null, bestScore = 0;
    for (const it of data.results || []) {
      const t = norm(it.trackName);
      let score = t === n ? 6 : t.startsWith(n) ? 4 : t.includes(n) ? 2 : 0;
      if (!score) continue;
      let seller = '';
      try { seller = regDomain(new URL(it.sellerUrl).hostname); } catch { /* no website listed */ }
      // The developer must be this site: its listed website, or (for an exact title) its maker's name.
      const sameSite = seller === site;
      const sameName = siteLabel.length > 2 && norm(it.artistName).includes(siteLabel) && t === n;
      if (!sameSite && !sameName) continue;
      score += 3;
      const ok = score >= 5;
      if (ok && score > bestScore) { best = it; bestScore = score; }
    }
    if (best) return best.artworkUrl512 || best.artworkUrl100 || null;
  }
  return null;
}

function rankCandidates(cands) {
  const order = { maskable: 0, touch: 1, site: 2, pagelogo: 3, linkicon: 4 };
  const seen = new Set();
  return cands
    .filter((c) => c.url && !seen.has(c.url) && seen.add(c.url))
    .sort((a, b) => (order[a.kind] - order[b.kind]) || (b.size - a.size)); // (stable: page logos keep page order)
}

/* ---------- rendering ---------- */

function analyse(img) {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  let transparent = 0, r = 0, gr = 0, b = 0, cnt = 0, sat = 0;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 235) transparent++;
    if (a > 128) {
      r += d[i]; gr += d[i + 1]; b += d[i + 2]; cnt++;
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      sat += mx ? (mx - mn) / mx : 0;
    }
  }
  const corner = (x, y) => d[(y * n + x) * 4 + 3];
  const cornersClear = [corner(1, 1), corner(n - 2, 1), corner(1, n - 2), corner(n - 2, n - 2)].filter((a) => a < 200).length;
  cnt = cnt || 1;
  const avg = [r / cnt, gr / cnt, b / cnt];
  const lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255;
  return { transparentRatio: transparent / (n * n), cornersClear, avg, lum, sat: sat / cnt };
}

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Turn any image into an opaque square app icon (returned as a PNG data URL).
 * `kind` hints how much padding a transparent logo needs.
 */
export function renderTile(img, kind = 'site', { keep = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const info = analyse(img);
  const size = imgSize(img);
  const opaque = info.transparentRatio < 0.02 && info.cornersClear === 0;

  // Small favicons (under 64px) are enlarged in smooth 2× steps first (see upscale).
  const small = size < 64 && img.naturalWidth && img.naturalHeight;
  const src = small ? upscale(img) : img;
  if (small && opaque) {
    // A small but full-bleed icon (a coloured square with a mark): it fills the tile like an app icon.
    g.drawImage(src, 0, 0, SIZE, SIZE);
    if (!keep && img._objectUrl) URL.revokeObjectURL(img._objectUrl);
    return c.toDataURL('image/png');
  }
  if (opaque && size >= 96 && kind !== 'favicon') {
    // Already a proper app icon: fill the square (cover-crop if not square).
    const w = img.naturalWidth || SIZE, h = img.naturalHeight || SIZE;
    const s = Math.max(SIZE / w, SIZE / h);
    g.drawImage(img, (SIZE - w * s) / 2, (SIZE - h * s) / 2, w * s, h * s);
  } else {
    // Transparent or tiny: put the logo on a solid tile.
    const [r, gg, b] = info.avg;
    let top, bottom;
    if (info.lum > 0.72) {
      top = '#2b2f36'; bottom = '#16181c';             // light logo → dark tile
    } else if (info.sat > 0.35) {
      const tint = (v, k) => Math.round(v + (255 - v) * k);
      top = `rgb(${tint(r, 0.93)},${tint(gg, 0.93)},${tint(b, 0.93)})`;
      bottom = `rgb(${tint(r, 0.86)},${tint(gg, 0.86)},${tint(b, 0.86)})`; // colourful logo → soft tinted white
    } else {
      top = '#ffffff'; bottom = '#eceef1';             // dark/mono logo → white tile
    }
    const grad = g.createLinearGradient(0, 0, 0, SIZE);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, SIZE, SIZE);

    const share = kind === 'favicon' || small ? 0.56 : 0.62;
    const w = src.naturalWidth || src.width || SIZE, h = src.naturalHeight || src.height || SIZE;
    const scale = Math.min((SIZE * share) / w, (SIZE * share) / h);
    g.drawImage(src, (SIZE - w * scale) / 2, (SIZE - h * scale) / 2, w * scale, h * scale);
  }
  if (!keep && img._objectUrl) URL.revokeObjectURL(img._objectUrl);
  return c.toDataURL('image/png');
}

/**
 * Enlarge a small image in 2× steps with high-quality smoothing until it's at least 128px.
 * Doubling one step at a time keeps edges far cleaner than one big jump (which either blurs to
 * mush or, with whole-number nearest-neighbour scaling, turns into blocks). Returns a canvas.
 */
function upscale(img) {
  let w = img.naturalWidth, h = img.naturalHeight;
  let c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0);
  while (Math.max(w, h) < 128) {
    const n = document.createElement('canvas');
    n.width = w * 2; n.height = h * 2;
    const g = n.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, n.width, n.height);
    c = n; w = n.width; h = n.height;
  }
  return c;
}

/** The colour a small logo is mostly made of: its most common vivid colour, else its average. */
function brandColor(img) {
  const n = 32;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  const bins = new Map();
  let r = 0, gg = 0, b = 0, k = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 160) continue;
    r += d[i]; gg += d[i + 1]; b += d[i + 2]; k++;
    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
    if (mx - mn < 40 || mx < 40) continue; // greys, white and near-black aren't the brand colour
    const key = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | (d[i + 2] >> 5);
    const e = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2];
    bins.set(key, e);
  }
  let best = null;
  for (const e of bins.values()) if (!best || e.n > best.n) best = e;
  if (best && best.n >= 6) return [best.r / best.n, best.g / best.n, best.b / best.n];
  if (!k) return null;
  const avg = [r / k, gg / k, b / k];
  const lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255;
  return lum > 0.8 || lum < 0.12 ? null : avg; // white or black logos get the neutral slate tile
}

/**
 * For a site whose only icon is a tiny favicon: a crisp tile in the logo's own colour with the
 * app's name on it (short names like "VTOP" in full, otherwise its initials). Clearer than any
 * enlargement of 16 pixels.
 */
export function brandTile(img, name) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const col = brandColor(img);
  const shade = (v, k) => Math.round(Math.max(0, Math.min(255, v * k)));
  const [r, gg, b] = col || [52, 60, 72];
  // Light brand colours are darkened until white letters read clearly on them.
  const lum = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255;
  const k = lum > 0.55 ? 0.55 / lum : 1;
  const grad = g.createLinearGradient(0, 0, SIZE * 0.4, SIZE);
  grad.addColorStop(0, `rgb(${shade(r, k * 1.12)},${shade(gg, k * 1.12)},${shade(b, k * 1.12)})`);
  grad.addColorStop(1, `rgb(${shade(r, k * 0.78)},${shade(gg, k * 0.78)},${shade(b, k * 0.78)})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
  const clean = String(name || '?').trim();
  const words = clean.split(/[\s._-]+/).filter(Boolean);
  const label = clean.length <= 4 && !/\s/.test(clean) ? clean.toUpperCase()
    : words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : clean.charAt(0).toUpperCase();
  const px = { 1: 128, 2: 104, 3: 86, 4: 70 }[label.length] || 64;
  g.fillStyle = '#fff';
  g.font = `700 ${px}px Inter, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = label.length > 2 ? '-2px' : '0px';
  g.shadowColor = 'rgba(0,0,0,.18)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 2;
  g.fillText(label, SIZE / 2, SIZE / 2 + px * 0.05);
  return c.toDataURL('image/png');
}

// The artwork on its own. App Store images come as JPEGs with a white mat around the
// rounded icon, so a near-white colour touching the edge is cleared.
function renderBare(img) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  const size = imgSize(img);
  const w = img.naturalWidth || SIZE, h = img.naturalHeight || SIZE;
  const share = size <= 32 ? 0.8 : 1;
  let s = Math.min((SIZE * share) / w, (SIZE * share) / h);
  if (size <= 32) { g.imageSmoothingEnabled = false; s = Math.max(1, Math.round(s)); }
  g.drawImage(img, (SIZE - w * s) / 2, (SIZE - h * s) / 2, w * s, h * s);
  const image = g.getImageData(0, 0, SIZE, SIZE);
  if (clearWhiteEdge(image)) g.putImageData(image, 0, 0);
  return c.toDataURL('image/png');
}

function clearWhiteEdge(image) {
  const d = image.data, w = image.width, n = w * w;
  const at = (x, y) => (y * w + x) * 4;
  let r = 0, g = 0, b = 0;
  for (const i of [at(1, 1), at(w - 2, 1), at(1, w - 2), at(w - 2, w - 2)]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  r /= 4; g /= 4; b /= 4;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.9 || (mx ? (mx - mn) / mx : 0) > 0.12) return false;
  const near = (i) => d[i + 3] > 200 && Math.abs(d[i] - r) < 28 && Math.abs(d[i + 1] - g) < 28 && Math.abs(d[i + 2] - b) < 28;
  const seen = new Uint8Array(n);
  const q = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= w) return;
    const p = y * w + x;
    if (seen[p] || !near(p * 4)) return;
    seen[p] = 1;
    d[p * 4 + 3] = 0;
    q.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, w - 1); }
  for (let y = 1; y < w - 1; y++) { push(0, y); push(w - 1, y); }
  for (let k = 0; k < q.length; k++) {
    const p = q[k], x = p % w, y = (p / w) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return true;
}

const LETTER_COLORS = [
  ['#5b8def', '#3a63c7'], ['#ef6b5b', '#c7463a'], ['#3fbf8f', '#2a9670'], ['#b46bef', '#8a46c7'],
  ['#efb15b', '#c78a3a'], ['#4fb3c8', '#2f8ea2'], ['#ef5b9c', '#c73a78'], ['#6b7bef', '#4653c7'],
];

export function letterTile(name) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const label = (name || '?').trim();
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = LETTER_COLORS[h % LETTER_COLORS.length];
  const grad = g.createLinearGradient(0, 0, SIZE, SIZE);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE, SIZE);
  g.fillStyle = '#fff';
  g.font = '600 128px Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label.charAt(0).toUpperCase(), SIZE / 2, SIZE / 2 + 6);
  return c.toDataURL('image/png');
}

/* ---------- public API ---------- */

/**
 * Work out the best icon for a site.
 * Returns { kind: 'remote', url, source } for Brandfetch (hotlinked)
 *      or { kind: 'data', dataUrl, source } for anything cached locally.
 */
export async function resolveIcon(pageUrl, { brandfetchId = '', skipBrandfetch = false, page = null, name = '', withBare = false } = {}) {
  // Brandfetch is checked after the App Store and the site's own app icon.
  const brandfetch = brandfetchId && !skipBrandfetch
    ? async () => {
      const url = brandfetchUrl(pageUrl, brandfetchId);
      return (await probeHotlink(url, 64)) ? { kind: 'remote', url, source: 'brandfetch' } : null;
    }
    : null;
  return resolveLocalIcon(pageUrl, { page, name, afterOwnIcon: brandfetch, withBare });
}

export async function resolveLocalIcon(pageUrl, { page = null, name = '', afterOwnIcon = null, withBare = false } = {}) {
  page = page || (await scanPage(pageUrl));
  const domain = domainOf(pageUrl);
  const ranked = page.trusted === false ? [] : rankCandidates(page.candidates || []);

  const tryLoad = async (url, kind, min) => {
    try {
      const img = await loadImage(url);
      if (imgSize(img) < min) { if (img._objectUrl) URL.revokeObjectURL(img._objectUrl); return null; }
      const dataUrl = renderTile(img, kind, { keep: true });
      const bare = withBare ? renderBare(img) : undefined;
      if (img._objectUrl) URL.revokeObjectURL(img._objectUrl);
      return { kind: 'data', dataUrl, source: kind, bare };
    } catch { return null; }
  };
  const drop = (img) => { if (img?._objectUrl) URL.revokeObjectURL(img._objectUrl); };
  const render = (img, kind) => {
    const dataUrl = renderTile(img, kind, { keep: true });
    const bare = withBare ? renderBare(img) : undefined;
    drop(img);
    return { kind: 'data', dataUrl, source: kind, bare };
  };

  // 1. The site's own app icon (maskable PWA icon / apple-touch-icon).
  const appIcons = ranked.filter((c) => c.kind === 'maskable' || c.kind === 'touch');
  if (page.trusted !== false && !appIcons.some((c) => c.kind === 'touch')) {
    appIcons.push({ url: new URL(pageUrl).origin + '/apple-touch-icon.png', kind: 'touch' });
  }
  for (const c of appIcons) {
    const res = await tryLoad(c.url, c.kind, 96);
    if (res) return res;
  }

  // 2. Large site logos from the page itself.
  for (const c of ranked.filter((x) => x.kind === 'site')) {
    const res = await tryLoad(c.url, 'site', 96);
    if (res) return res;
  }

  // 3. App Store icon, only from the site's own developer.
  try {
    const art = await appStoreIconUrl(pageUrl, name || page.name || prettyName(pageUrl));
    if (art) {
      const res = await tryLoad(art, 'appstore', 96);
      if (res) return res;
    }
  } catch { /* App Store lookup is best-effort */ }

  // 4. Brandfetch (when a client ID is set).
  if (afterOwnIcon) {
    const res = await afterOwnIcon();
    if (res) return res;
  }

  // 5. The favicon, sharpest first. Each service answers 404 (not a stand-in globe) when it has
  //    nothing, except Google's small one, which is why that one is last.
  const origin = new URL(pageUrl).origin;
  const favicons = [
    [`https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=${encodeURIComponent(origin)}&size=256`, 16, 'faviconhd'],
    ...ranked.filter((x) => x.kind === 'pagelogo').map((c) => [c.url, 96, 'pagelogo']),
    [`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`, 32],
    ...ranked.filter((x) => x.kind === 'linkicon').map((c) => [c.url, 16]),
    [origin + '/favicon.ico', 16],
  ];
  if (hasChrome) favicons.push([chromeFavicon(pageUrl), 1, 'favicon', true]);
  // (asked for at its real size: Google's bigger sizes are the same 16px icon blown up and blurred)
  favicons.push([`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`, 16]);
  // The first sharp one (64px+) wins. Small ones are only kept as a fallback, and the largest of
  // them is used, so a 32px icon beats a 16px one found earlier.
  let best = null;
  for (const [url, min, kind = 'favicon', notGlobe = false] of favicons) {
    // Chrome answers with its grey globe for a site it hasn't seen: that's no icon at all.
    if (notGlobe && await isDefaultFavicon(url)) continue;
    let img;
    try { img = await loadImage(url); } catch { continue; }
    const size = imgSize(img);
    const w = img.naturalWidth || 1, h = img.naturalHeight || 1;
    // A page logo must be roughly square, or it's a wordmark/banner that would be tiny on a tile.
    const shapeOk = kind !== 'pagelogo' || (w / h > 0.6 && w / h < 1.7);
    if (size < min || !shapeOk) { drop(img); continue; }
    if (size >= 64) { drop(best?.img); return render(img, kind); }
    if (!best || size > best.size) { drop(best?.img); best = { img, size, kind }; } else drop(img);
  }
  if (best && best.size <= 24) {
    // Only a tiny icon: a crisp tile in its colour reads better than 16 blown-up pixels.
    const dataUrl = brandTile(best.img, name || page.name || prettyName(pageUrl));
    const bare = withBare ? renderBare(best.img) : undefined;
    drop(best.img);
    return { kind: 'data', dataUrl, source: 'brand', bare };
  }
  if (best) return render(best.img, best.kind);
  return { kind: 'data', dataUrl: letterTile(name || prettyName(pageUrl)), source: 'letter' };
}

/* ---------- Chrome's own favicon cache ---------- */

function chromeFavicon(pageUrl) {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', pageUrl);
  u.searchParams.set('size', '64');
  return u.href;
}
// A small fingerprint of an image, to compare it with Chrome's stand-in globe.
async function fingerprint(url) {
  const img = await loadImage(url);
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 16, 16);
  if (img._objectUrl) URL.revokeObjectURL(img._objectUrl);
  return Array.from(g.getImageData(0, 0, 16, 16).data, (v) => v >> 4).join('');
}
let globe = null;
async function isDefaultFavicon(url) {
  try {
    globe = globe || fingerprint(chromeFavicon('https://bettertab-no-such-site.invalid/'));
    const [a, b] = await Promise.all([globe, fingerprint(url)]);
    return a === b;
  } catch { return true; }
}

/** Custom icon from a pasted image link. */
export async function iconFromImageUrl(url) {
  const img = await loadImage(normalizeUrl(url));
  return { kind: 'data', dataUrl: renderTile(img, 'custom'), source: 'custom' };
}

/** Custom icon from an uploaded file. */
export async function iconFromFile(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Pick an image file');
  const img = await decodeBlob(file);
  return { kind: 'data', dataUrl: renderTile(img, 'custom'), source: 'custom' };
}
