// The calculator behind the Calculator widget, the search bar's answers and the command palette.
// A small, safe expression reader (no eval) with unit and currency conversion:
//   "12% of 80", "2^10", "sqrt(2)", "5 km to mi", "98.6 f to c", "100 usd to inr", "€20 in $".

// Units: factor to the base unit of each kind (temperature is special, money comes from rates).
const UNITS = {};
const kind = (k, map) => { for (const [names, f] of map) for (const n of names.split(' ')) UNITS[n] = { k, f }; };
kind('length', [['mm', 0.001], ['cm', 0.01], ['m meter meters metre metres', 1], ['km', 1000], ['in inch inches', 0.0254], ['ft foot feet', 0.3048], ['yd yard yards', 0.9144], ['mi mile miles', 1609.344], ['nmi', 1852]]);
kind('mass', [['mg', 0.001], ['g gram grams', 1], ['kg kilo kilos', 1000], ['t tonne tonnes', 1e6], ['lb lbs pound pounds', 453.59237], ['oz ounce ounces', 28.349523125], ['st stone', 6350.29318]]);
kind('time', [['ms', 0.001], ['s sec secs second seconds', 1], ['min mins minute minutes', 60], ['h hr hrs hour hours', 3600], ['d day days', 86400], ['wk week weeks', 604800], ['yr year years', 31557600]]);
kind('data', [['b byte bytes', 1], ['kb', 1e3], ['mb', 1e6], ['gb', 1e9], ['tb', 1e12], ['kib', 1024], ['mib', 1048576], ['gib', 1073741824], ['tib', 1099511627776]]);
kind('speed', [['kmh kph', 1 / 3.6], ['mph', 0.44704], ['mps', 1], ['knot knots kn', 0.514444]]);
kind('volume', [['ml', 0.001], ['l liter liters litre litres', 1], ['gal gallon gallons', 3.785411784], ['cup cups', 0.2365882365], ['floz', 0.0295735296], ['tbsp', 0.01478676478], ['tsp', 0.00492892159]]);
kind('area', [['sqm m2', 1], ['sqkm km2', 1e6], ['sqft ft2', 0.09290304], ['acre acres', 4046.8564224], ['ha hectare hectares', 10000]]);
kind('energy', [['j joule joules', 1], ['kj', 1000], ['cal', 4.184], ['kcal', 4184], ['kwh', 3.6e6]]);
for (const n of ['c', '°c', 'celsius', 'f', '°f', 'fahrenheit', 'k', 'kelvin']) UNITS[n] = { k: 'temp', t: n.replace('°', '')[0] };
const toC = (v, t) => (t === 'c' ? v : t === 'f' ? (v - 32) * 5 / 9 : v - 273.15);
const fromC = (v, t) => (t === 'c' ? v : t === 'f' ? v * 9 / 5 + 32 : v + 273.15);

// Money: the codes are known up front so "100 usd to inr" can say "getting rates" before they load.
export const CURRENCIES = 'usd eur gbp inr jpy cny aud cad chf sgd aed hkd krw nzd sek nok dkk zar brl mxn rub try thb idr myr php pkr bdt lkr npr sar qar kwd ils pln czk huf ron vnd egp ngn kes twd'.split(' ');
const SYMBOLS = { '$': 'usd', '€': 'eur', '£': 'gbp', '₹': 'inr', '¥': 'jpy', '₩': 'krw', '₽': 'rub', '₺': 'try', '฿': 'thb', '₱': 'php' };
let rates = null; // { at, rates: { USD: 1, INR: 83.1, ... } } (per US dollar)
function useRates(r) {
  rates = r;
  for (const code of CURRENCIES) {
    const per = r?.rates?.[code.toUpperCase()];
    if (per > 0) UNITS[code] = { k: 'money', f: 1 / per };
  }
}
export const ratesAge = () => (rates ? Date.now() - rates.at : Infinity);

// Exchange rates, once every 12 hours, from open.er-api.com (free, no key). Cached in storage.
const RATES_KEY = 'fx:rates';
const RATES_TTL = 12 * 3600e3;
let ratesLoading = null;
export function ensureRates() {
  if (rates && ratesAge() < RATES_TTL) return Promise.resolve(true);
  if (ratesLoading) return ratesLoading;
  const local = globalThis.chrome?.storage?.local;
  ratesLoading = (async () => {
    try {
      const got = local ? (await local.get(RATES_KEY))[RATES_KEY] : null;
      if (got?.rates) useRates(got);
      if (rates && ratesAge() < RATES_TTL) return true;
      const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
      const j = await res.json();
      if (j?.result !== 'success' || !j.rates) return !!rates;
      const fresh = { at: Date.now(), rates: j.rates };
      useRates(fresh);
      if (local) await local.set({ [RATES_KEY]: fresh });
      return true;
    } catch { return !!rates; } finally { ratesLoading = null; }
  })();
  return ratesLoading;
}
export const _setRates = useRates; // tests

// Functions and constants the reader knows.
const FNS = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sind: (x) => Math.sin(x * Math.PI / 180), cosd: (x) => Math.cos(x * Math.PI / 180), tand: (x) => Math.tan(x * Math.PI / 180),
};
export function evaluate(src, ans = 0) {
  const s = src.replace(/[×x](?=\s*[\d(.])/g, '*').replace(/[÷]/g, '/').replace(/[−–]/g, '-').replace(/,(?=\d{3}\b)/g, '').replace(/\*\*/g, '^');
  const toks = [];
  const re = /\s*(?:(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|([a-zA-Zπ_]\w*)|(\S))/gy;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (m[1] !== undefined) toks.push({ n: parseFloat(m[1]) });
    else if (m[2] !== undefined) toks.push({ id: m[2].toLowerCase() });
    else if (m[3] !== undefined) toks.push({ op: m[3] });
  }
  let i = 0;
  const peek = () => toks[i];
  const isOp = (o) => toks[i]?.op === o;
  const fail = () => { throw new Error('?'); };
  // expr := term (('+'|'-') term)*
  function expr() {
    let v = term();
    while (isOp('+') || isOp('-')) { const o = toks[i++].op; const r = term(); v = o === '+' ? v + r : v - r; }
    return v;
  }
  // term := power (('*'|'/'|'of'|implicit) power)*
  function term() {
    let v = unary();
    for (;;) {
      if (isOp('*')) { i++; v *= unary(); }
      else if (isOp('/')) { i++; v /= unary(); }
      else if (peek()?.id === 'of' || peek()?.id === 'mod') { const id = toks[i++].id; const r = unary(); v = id === 'of' ? v * r : ((v % r) + r) % r; }
      else if (peek() && (peek().n !== undefined || peek().op === '(' || (peek().id && peek().id !== 'to' && peek().id !== 'in'))) v *= unary(); // 2pi, 3(4)
      else return v;
    }
  }
  function unary() {
    if (isOp('-')) { i++; return -unary(); }
    if (isOp('+')) { i++; return unary(); }
    return power();
  }
  function power() {
    const b = postfix();
    if (isOp('^')) { i++; return b ** unary(); } // right-associative
    return b;
  }
  function postfix() {
    let v = atom();
    for (;;) {
      if (isOp('%')) { i++; v /= 100; }
      else if (isOp('!')) {
        i++;
        if (v < 0 || v > 170 || !Number.isInteger(v)) fail();
        let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f;
      } else return v;
    }
  }
  function atom() {
    const t = toks[i++];
    if (!t) fail();
    if (t.n !== undefined) return t.n;
    if (t.op === '(') { const v = expr(); if (!isOp(')')) fail(); i++; return v; }
    if (t.id) {
      if (t.id === 'pi' || t.id === 'π') return Math.PI;
      if (t.id === 'e') return Math.E;
      if (t.id === 'ans') return ans;
      if (FNS[t.id]) {
        const arg = isOp('(') ? (i++, (() => { const v = expr(); if (!isOp(')')) fail(); i++; return v; })()) : unary();
        return FNS[t.id](arg);
      }
    }
    return fail();
  }
  const v = expr();
  if (i !== toks.length) fail();
  return v;
}

// "$100" and "100€" read as "100 usd" / "100 eur".
function moneyWords(src) {
  let s = src;
  for (const [sym, code] of Object.entries(SYMBOLS)) {
    const esc = sym.replace(/[$]/g, '\\$');
    s = s.replace(new RegExp(`${esc}\\s*(\\d[\\d,.]*)`, 'g'), `$1 ${code}`)
      .replace(new RegExp(`(\\d)\\s*${esc}`, 'g'), `$1 ${code}`)
      .replace(new RegExp(`(\\s(?:to|in|as)\\s+)${esc}(?=\\s*$)`, 'i'), `$1${code}`);
  }
  return s;
}

/** "<expression> <unit> to <unit>" converts; anything else is plain maths.
    Returns { value, unit? }, or { pending: 'rates' } for money before the rates are in. Throws if it can't read it. */
export function calc(src, ans) {
  const s = moneyWords(src.trim());
  const m = s.match(/^(.*?)\s*([a-z°]+\d?)\s+(?:to|in|as)\s+([a-z°]+\d?)\s*$/i);
  if (m && m[1].trim()) {
    const from = m[2].toLowerCase(), to = m[3].toLowerCase();
    const a = UNITS[from], b = UNITS[to];
    if (a && b && a.k === b.k) {
      const v = evaluate(m[1], ans);
      const out = a.k === 'temp' ? fromC(toC(v, a.t), b.t) : v * a.f / b.f;
      return { value: out, unit: a.k === 'money' ? to.toUpperCase() : m[3], money: a.k === 'money' };
    }
    if (CURRENCIES.includes(from) && CURRENCIES.includes(to) && !(a && b)) { evaluate(m[1], ans); return { pending: 'rates' }; }
  }
  return { value: evaluate(s, ans) };
}

export function fmtNum(v, { money = false } = {}) {
  if (!Number.isFinite(v)) return Number.isNaN(v) ? 'Not a number' : (v > 0 ? '∞' : '−∞');
  const clean = Number(v.toPrecision(12));
  if (Math.abs(clean) >= 1e15 || (clean !== 0 && Math.abs(clean) < 1e-6)) return clean.toExponential(6).replace(/\.?0+e/, 'e');
  return clean.toLocaleString(undefined, { maximumFractionDigits: money ? 2 : 10, minimumFractionDigits: money && clean % 1 ? 2 : 0 });
}

/** Text worth answering inline (search bar, palette): maths or a conversion, not just a number or a word. */
export function looksLikeMath(q) {
  const s = q.trim();
  if (!s || s.length > 120 || !/\d/.test(s) && !/\b(pi|e)\b/i.test(s)) return false;
  if (/^[-+]?[\d.,]+$/.test(s)) return false;                       // a plain number
  if (/^\+?\d[\d\s-]{6,}$/.test(s)) return false;                     // a phone number
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) return false;                // a date
  return /[-+*/^%!×÷()]|\b(?:to|in|as|of|mod|sqrt|cbrt|abs|round|floor|ceil|ln|log2?|exp|a?sin|a?cos|a?tan|sind|cosd|tand)\b|[$€£₹¥]/i.test(s);
}

/** The answer for search and the palette: { text, copy } or { pending } or null. */
export function answer(q) {
  if (!looksLikeMath(q)) return null;
  try {
    const r = calc(q, 0);
    if (r.pending) return { pending: r.pending };
    if (!Number.isFinite(r.value)) return null;
    const text = fmtNum(r.value, { money: r.money }) + (r.unit ? ' ' + r.unit : '');
    if (text.replace(/,/g, '') === q.trim().replace(/,/g, '')) return null; // "-5" = "-5"
    return { text, copy: String(Number(r.value.toPrecision(12))), unit: r.unit || '' };
  } catch { return null; }
}
