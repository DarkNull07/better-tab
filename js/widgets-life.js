// Everyday widgets that work offline: Countdown, Time left, Habits, Calculator and Timetable.
// Same shape as the others (see widgets.js): create() gives the starting data, mount() draws it,
// settings() lists what the Settings panel offers.

const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const DAY = 86400000;
const daysBetween = (a, b) => Math.round((midnight(b) - midnight(a)) / DAY); // calendar days, DST-safe enough
const narrow = (w) => w.size === '2x2' || w.size === '2x4';
const tall = (w) => w.size === '2x4' || w.size === '3x4' || w.size === '4x3' || w.size === '4x4';
const fmtDate = (d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => d.toLocaleDateString(undefined, opts);
const toMin = (hhmm) => { const [h, m] = (hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const fmtHM = (hhmm) => new Date(2000, 0, 1, ...hhmm.split(':').map(Number)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
function fmtLeft(min) {
  min = Math.max(0, Math.round(min));
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return m ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'}`;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// One clock for every widget here that shows time passing: every 30s, and when the tab comes back.
// Skipped while the tab is hidden, and a widget drops out once it's no longer on the page.
const tickers = new Set();
let tickTimer = null;
function onTick(body, fn) {
  const run = () => { if (!body.isConnected) tickers.delete(run); else fn(); };
  tickers.add(run);
  if (!tickTimer) {
    tickTimer = setInterval(() => { if (!document.hidden) for (const f of [...tickers]) f(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const f of [...tickers]) f(); });
  }
}

const I = {
  countdown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h10M7 20.5h10M8 3.5v3.2a4 4 0 0 0 1.6 3.2L12 12l2.4-2.1A4 4 0 0 0 16 6.7V3.5M8 20.5v-3.2a4 4 0 0 1 1.6-3.2L12 12l2.4 2.1a4 4 0 0 1 1.6 3.2v3.2"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16" opacity=".35"/><path d="M4 7h11M4 12h6M4 17h14"/></svg>',
  habits: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="7" r="2.2"/><circle cx="12" cy="7" r="2.2"/><circle cx="18" cy="7" r="2.2" opacity=".4"/><circle cx="6" cy="16" r="2.2"/><circle cx="12" cy="16" r="2.2" opacity=".4"/><circle cx="18" cy="16" r="2.2"/></svg>',
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/></svg>',
  timetable: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 10v10M8 3.5v3M16 3.5v3"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
  flame: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M12.6 2.5c.4 3-1.3 4.6-2.8 6.2C8.4 10.2 7 11.7 7 14.3A5 5 0 0 0 12 19.5a5 5 0 0 0 5-5c0-2.1-1-3.8-2-4.9.1 1.6-.5 2.8-1.6 3.3.6-2.8-.1-6.6-.8-10.4z"/></svg>',
};

// A small list editor for the Settings panel: one row per item, × to remove, and an add row.
// fields: [{ key, type: 'text'|'date'|'time'|'select', placeholder, options, width }]
function listEditor(box, { items, fields, blank, addLabel, changed, empty, sort }) {
  box.classList.add('lw-edit');
  const draw = () => {
    box.innerHTML = '';
    if (sort) items.sort(sort);
    if (!items.length && empty) box.append(el('p', 'lw-edit-empty', empty));
    items.forEach((it, i) => {
      const row = el('div', 'lw-edit-row');
      for (const f of fields) row.append(field(f, it[f.key], (v) => { it[f.key] = v; changed(); if (f.resort) draw(); }));
      const rm = el('button', 'lw-edit-btn');
      rm.type = 'button';
      rm.innerHTML = I.x;
      rm.title = 'Remove';
      rm.setAttribute('aria-label', `Remove ${it.name || 'this'}`);
      rm.addEventListener('click', () => { items.splice(i, 1); changed(); draw(); });
      row.append(rm);
      box.append(row);
    });
    const add = el('button', 'lw-edit-add');
    add.type = 'button';
    add.innerHTML = `${I.plus}<span></span>`;
    add.lastChild.textContent = addLabel;
    add.addEventListener('click', () => {
      const it = { id: uid(), ...blank() };
      items.push(it);
      changed(); draw();
      // straight into the new row's first text box
      box.querySelectorAll('.lw-edit-row')[items.indexOf(it)]?.querySelector('input[type=text]')?.focus();
    });
    box.append(add);
  };
  draw();
}
function field(f, value, set) {
  if (f.type === 'select') {
    const s = el('select', 'lw-in');
    s.setAttribute('aria-label', f.label || f.key);
    for (const [v, name] of f.options) { const o = el('option', null, name); o.value = v; s.append(o); }
    s.value = String(value ?? '');
    s.addEventListener('change', () => set(f.number ? +s.value : s.value));
    if (f.width) s.style.flex = `0 0 ${f.width}px`;
    return s;
  }
  const inp = el('input', 'lw-in');
  inp.type = f.type || 'text';
  if (f.type === 'text' || !f.type) { inp.maxLength = f.max || 40; inp.spellcheck = false; }
  inp.value = value ?? '';
  inp.placeholder = f.placeholder || '';
  inp.setAttribute('aria-label', f.label || f.placeholder || f.key);
  if (f.width) inp.style.flex = `0 0 ${f.width}px`;
  inp.addEventListener('change', () => set(inp.value.trim()));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
  return inp;
}

/* ============================ Countdown ============================ */

function countdownText(date, now = new Date()) {
  const days = daysBetween(now, date);
  if (days === 0) return { big: 'Today', unit: '' };
  if (days === 1) return { big: 'Tomorrow', unit: '' };
  if (days < 0) return { big: String(-days), unit: -days === 1 ? 'day ago' : 'days ago' };
  if (days >= 100) {
    const weeks = Math.floor(days / 7);
    if (days >= 365) return { big: (days / 365).toFixed(days >= 730 ? 0 : 1).replace(/\.0$/, ''), unit: 'years', sub: `${days} days` };
    return { big: String(days), unit: 'days', sub: `${weeks} weeks` };
  }
  return { big: String(days), unit: days === 1 ? 'day' : 'days', sub: days >= 14 ? `${Math.floor(days / 7)} weeks ${days % 7 ? `${days % 7} days` : ''}`.trim() : '' };
}

const countdown = {
  name: 'Countdown',
  description: 'Days left until exams, trips, birthdays. The closest one is front and centre.',
  icon: I.countdown,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ events: [] }),
  mount(body, w, api) {
    const d = w.data;
    d.events = d.events || [];
    const draw = () => {
      body.innerHTML = '';
      const today = midnight();
      // Upcoming first, closest first; anything that passed more than a day ago is left out.
      const list = d.events.filter((e) => e.date && daysBetween(today, fromKey(e.date)) >= -1)
        .sort((a, b) => a.date.localeCompare(b.date));
      const root = el('div', 'cd');
      body.append(root);
      if (!list.length) {
        root.classList.add('cd-empty');
        root.append(el('div', 'cd-empty-icon'), el('p', null, d.events.length ? 'Everything you were counting down to has passed.' : 'Count down to an exam, a trip or a birthday.'));
        root.firstChild.innerHTML = I.countdown;
        const b = el('button', 'lw-btn', 'Add a date');
        b.type = 'button';
        b.addEventListener('click', () => api.openSettings?.());
        root.append(b);
        return;
      }
      const [first, ...rest] = list;
      const date = fromKey(first.date);
      const t = countdownText(date);
      const hero = el('div', 'cd-hero');
      const num = el('div', 'cd-num' + (t.unit ? '' : ' cd-word'), t.big);
      const unit = el('div', 'cd-unit', t.unit);
      const name = el('div', 'cd-name', first.name || 'Untitled');
      const when = el('div', 'cd-when', fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short', ...(date.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) }) + (t.sub ? ` · ${t.sub}` : ''));
      hero.append(num, unit, name, when);
      // How much of the wait is behind you, from when the date was added.
      const since = first.added ? fromKey(first.added) : null;
      if (since && date > since) {
        const p = Math.min(1, Math.max(0, (Date.now() - since) / (date - since)));
        const bar = el('div', 'cd-bar');
        bar.style.setProperty('--p', p.toFixed(4));
        hero.append(bar);
      }
      root.append(hero);
      const room = w.size === '2x2' ? 0 : w.size === '4x2' ? 3 : w.size === '4x3' ? 5 : w.size === '2x4' ? 4 : 7;
      if (room && rest.length) {
        const ul = el('ul', 'cd-list');
        for (const e of rest.slice(0, room)) {
          const li = el('li');
          const days = daysBetween(today, fromKey(e.date));
          li.append(el('span', 'cd-li-name', e.name || 'Untitled'), el('span', 'cd-li-days', days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days}d`));
          li.title = fmtDate(fromKey(e.date), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
          ul.append(li);
        }
        root.append(ul);
      }
      root.classList.toggle('cd-side', (w.size === '4x2' || w.size === '4x3') && rest.length > 0);
    };
    draw();
    let lastDay = dayKey(new Date());
    onTick(body, () => { const k = dayKey(new Date()); if (k !== lastDay) { lastDay = k; draw(); } });
  },
  settings: (w) => [
    {
      label: 'Dates', custom: (box, changed) => listEditor(box, {
        items: w.data.events,
        empty: 'Nothing yet. Add an exam, a trip, a birthday…',
        fields: [
          { key: 'name', placeholder: 'What’s happening', label: 'Name' },
          { key: 'date', type: 'date', label: 'Date', width: 132, resort: true },
        ],
        blank: () => ({ name: '', date: dayKey(addDays(new Date(), 7)), added: dayKey(new Date()) }),
        sort: (a, b) => (a.date || '').localeCompare(b.date || ''),
        addLabel: 'Add a date',
        changed,
      }),
    },
  ],
};

/* ============================ Time left ============================ */

function spans(d, now = new Date()) {
  const today = midnight(now);
  const ws = d.weekStart ?? 1; // Monday
  const weekStart = addDays(today, -((today.getDay() - ws + 7) % 7));
  const out = [];
  const add = (id, label, from, to) => out.push({ id, label, from, to, p: Math.min(1, Math.max(0, (now - from) / (to - from))), left: (to - now) / 60000 });
  if (d.show?.day !== false) add('day', 'Today', today, addDays(today, 1));
  if (d.show?.week !== false) add('week', 'This week', weekStart, addDays(weekStart, 7));
  if (d.show?.month !== false) add('month', now.toLocaleDateString(undefined, { month: 'long' }), new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1));
  if (d.show?.year !== false) add('year', String(now.getFullYear()), new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear() + 1, 0, 1));
  for (const r of d.ranges || []) {
    if (!r.from || !r.to) continue;
    const from = fromKey(r.from), to = addDays(fromKey(r.to), 1);
    if (to > from) add('r' + r.id, r.name || 'Custom', from, to);
  }
  return out;
}

const progress = {
  name: 'Time left',
  description: 'How much of today, the week, the month and the year is left, plus your own ranges like a semester.',
  icon: I.progress,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ show: { day: true, week: true, month: true, year: true }, weekStart: 1, ranges: [] }),
  mount(body, w) {
    const d = w.data;
    const root = el('div', 'tl');
    body.append(root);
    const rows = new Map();
    const draw = (first = false) => {
      const list = spans(d);
      root.classList.toggle('tl-few', list.length <= 2);
      if (!list.length) { root.replaceChildren(el('p', 'tl-none', 'Pick what to show in Settings.')); return; }
      // Rebuild only when the set of rows changes; otherwise just move the bars.
      const key = list.map((s) => s.id + s.label).join('|');
      if (root.dataset.key !== key) {
        root.dataset.key = key;
        root.replaceChildren();
        rows.clear();
        for (const s of list) {
          const row = el('div', 'tl-row');
          row.innerHTML = '<div class="tl-top"><span class="tl-label"></span><span class="tl-pct"></span></div><div class="tl-bar"><i></i></div><div class="tl-left"></div>';
          row.querySelector('.tl-label').textContent = s.label;
          root.append(row);
          rows.set(s.id, row);
        }
      }
      for (const s of list) {
        const row = rows.get(s.id);
        row.querySelector('.tl-pct').textContent = `${Math.floor(s.p * 100)}%`;
        row.querySelector('.tl-left').textContent = s.p >= 1 ? 'Done' : `${fmtLeft(s.left)} left`;
        row.style.setProperty('--p', s.p.toFixed(4));
        row.classList.toggle('done', s.p >= 1);
      }
      if (first && !reduceMotion()) {
        root.classList.add('tl-enter');
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('tl-enter')));
      }
    };
    draw(true);
    onTick(body, () => draw());
  },
  settings: (w) => {
    const d = w.data;
    d.show = d.show || {};
    d.ranges = d.ranges || [];
    const flag = (k, label) => ({ label, get: () => d.show[k] !== false, set: (v) => { d.show[k] = v; } });
    return [
      { label: 'Show', chips: [flag('day', 'Day'), flag('week', 'Week'), flag('month', 'Month'), flag('year', 'Year')] },
      { label: 'Weeks start on', choice: [['1', 'Monday'], ['0', 'Sunday'], ['6', 'Saturday']], get: () => String(d.weekStart ?? 1), set: (v) => { d.weekStart = +v; } },
      {
        label: 'Your own', hint: 'A semester, a project, a trip: from the first day to the last',
        custom: (box, changed) => listEditor(box, {
          items: d.ranges,
          fields: [
            { key: 'name', placeholder: 'Name', label: 'Name' },
            { key: 'from', type: 'date', label: 'First day', width: 122 },
            { key: 'to', type: 'date', label: 'Last day', width: 122 },
          ],
          blank: () => ({ name: '', from: dayKey(new Date()), to: dayKey(addDays(new Date(), 90)) }),
          addLabel: 'Add a range',
          changed,
        }),
      },
    ];
  },
};

/* ============================ Habits ============================ */

function streakOf(log) {
  if (!log) return 0;
  let n = 0;
  let day = midnight();
  if (!log[dayKey(day)]) day = addDays(day, -1); // today isn't over: yesterday still counts
  while (log[dayKey(day)]) { n++; day = addDays(day, -1); }
  return n;
}

const habits = {
  name: 'Habits',
  description: 'Tick off daily habits and keep your streaks going.',
  icon: I.habits,
  hideName: true,
  size: '4x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ habits: [], log: {} }),
  mount(body, w, api) {
    const d = w.data;
    d.habits = d.habits || [];
    d.log = d.log || {};
    const root = el('div', 'hb');
    body.append(root);
    // 2×2 is a checklist for today; 2×4 stacks each name over its dots; wider ones show the week.
    const nDays = () => (w.size === '2x2' ? 1 : w.size === '2x4' || w.size === '3x4' ? 5 : 7);
    root.classList.toggle('hb-stack', w.size === '2x4');
    root.classList.toggle('hb-one', w.size === '2x2');

    function prune() {
      // Keep about four months of ticks: enough for any streak worth showing, small to store.
      const cutoff = dayKey(addDays(new Date(), -120));
      for (const id of Object.keys(d.log)) {
        if (!d.habits.some((h) => h.id === id)) { delete d.log[id]; continue; }
        for (const k of Object.keys(d.log[id])) if (k < cutoff) delete d.log[id][k];
      }
    }
    function addHabit(name) {
      name = name.trim();
      if (!name) return;
      d.habits.push({ id: uid(), name });
      api.save();
      draw();
    }

    function draw() {
      root.innerHTML = '';
      const days = [...Array(nDays())].map((_, i) => addDays(midnight(), i - nDays() + 1));
      const todayK = dayKey(new Date());
      const doneToday = d.habits.filter((h) => d.log[h.id]?.[todayK]).length;

      const head = el('div', 'hb-head');
      const title = el('div', 'hb-title');
      title.append(el('b', null, 'Habits'), el('span', 'hb-sum', d.habits.length ? `${doneToday}/${d.habits.length} today` : ''));
      const cols = el('div', 'hb-days');
      for (const day of days) {
        const c = el('span', dayKey(day) === todayK ? 'today' : '', day.toLocaleDateString(undefined, { weekday: 'narrow' }));
        c.title = fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' });
        cols.append(c);
      }
      head.append(title, cols);
      root.append(head);
      root.style.setProperty('--n', days.length);

      const ul = el('ul', 'hb-list');
      for (const h of d.habits) {
        const li = el('li', 'hb-row');
        const name = el('span', 'hb-name', h.name);
        const streak = streakOf(d.log[h.id]);
        const st = el('span', 'hb-streak' + (streak >= 3 ? ' hot' : ''));
        st.innerHTML = streak ? `${I.flame}<span>${streak}</span>` : '';
        st.title = streak ? `${streak}-day streak` : '';
        const label = el('div', 'hb-label');
        label.append(name, st);
        const dots = el('div', 'hb-days');
        for (const day of days) {
          const k = dayKey(day);
          const b = el('button', 'hb-dot' + (k === todayK ? ' today' : ''));
          b.type = 'button';
          const on = !!d.log[h.id]?.[k];
          b.setAttribute('aria-pressed', String(on));
          b.setAttribute('aria-label', `${h.name}, ${fmtDate(day, { weekday: 'long' })}`);
          b.addEventListener('click', () => {
            d.log[h.id] = d.log[h.id] || {};
            if (d.log[h.id][k]) delete d.log[h.id][k];
            else d.log[h.id][k] = 1;
            prune();
            api.save();
            const was = b.getAttribute('aria-pressed') === 'true';
            draw();
            if (!was && !reduceMotion()) {
              root.querySelector(`.hb-row[data-id="${h.id}"] .hb-dot[data-k="${k}"]`)
                ?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.18)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
            }
          });
          b.dataset.k = k;
          dots.append(b);
        }
        li.dataset.id = h.id;
        li.append(label, dots);
        ul.append(li);
      }
      root.append(ul);

      // Add one right here: + opens a field at the bottom.
      const form = el('form', 'hb-add');
      form.innerHTML = `<button type="button" class="hb-plus" aria-label="Add a habit">${I.plus}<span>Add habit</span></button><input type="text" maxlength="32" placeholder="Read 20 pages" aria-label="New habit" hidden>`;
      const plus = form.querySelector('button'), input = form.querySelector('input');
      plus.addEventListener('click', () => { plus.hidden = true; input.hidden = false; input.focus(); });
      input.addEventListener('blur', () => { if (!input.value.trim()) { input.hidden = true; plus.hidden = false; } });
      input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; input.blur(); } });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        addHabit(input.value);
        // keep the field open for the next one
        const again = root.querySelector('.hb-add input');
        root.querySelector('.hb-plus').hidden = true;
        again.hidden = false;
        again.focus();
      });
      root.append(form);
      if (!d.habits.length) root.classList.add('hb-empty'); else root.classList.remove('hb-empty');
    }
    draw();
    let lastDay = dayKey(new Date());
    onTick(body, () => { const k = dayKey(new Date()); if (k !== lastDay && !root.contains(document.activeElement)) { lastDay = k; draw(); } });
  },
  settings: (w) => [
    {
      label: 'Habits', hint: 'Rename by typing over one',
      custom: (box, changed) => listEditor(box, {
        items: w.data.habits,
        empty: 'No habits yet.',
        fields: [{ key: 'name', placeholder: 'Habit', label: 'Habit', max: 32 }],
        blank: () => ({ name: '' }),
        addLabel: 'Add a habit',
        changed,
      }),
    },
  ],
};

/* ============================ Calculator ============================ */

// Units for "5 km to mi": factor to the base unit of each kind (temperature is special).
const UNITS = {};
const kind = (k, map) => { for (const [names, f] of map) for (const n of names.split(' ')) UNITS[n] = { k, f }; };
kind('length', [['mm', 0.001], ['cm', 0.01], ['m meter meters metre metres', 1], ['km', 1000], ['in inch inches', 0.0254], ['ft foot feet', 0.3048], ['yd yard yards', 0.9144], ['mi mile miles', 1609.344]]);
kind('mass', [['mg', 0.001], ['g gram grams', 1], ['kg kilo kilos', 1000], ['lb lbs pound pounds', 453.59237], ['oz ounce ounces', 28.349523125]]);
kind('time', [['ms', 0.001], ['s sec secs second seconds', 1], ['min mins minute minutes', 60], ['h hr hrs hour hours', 3600], ['d day days', 86400], ['wk week weeks', 604800]]);
kind('data', [['b byte bytes', 1], ['kb', 1e3], ['mb', 1e6], ['gb', 1e9], ['tb', 1e12], ['kib', 1024], ['mib', 1048576], ['gib', 1073741824]]);
kind('speed', [['kmh kph', 1 / 3.6], ['mph', 0.44704], ['mps', 1]]);
kind('volume', [['ml', 0.001], ['l liter liters litre litres', 1], ['gal gallon gallons', 3.785411784], ['cup cups', 0.2365882365]]);
for (const n of ['c', '°c', 'celsius', 'f', '°f', 'fahrenheit', 'k', 'kelvin']) UNITS[n] = { k: 'temp', t: n.replace('°', '')[0] };
const toC = (v, t) => (t === 'c' ? v : t === 'f' ? (v - 32) * 5 / 9 : v - 273.15);
const fromC = (v, t) => (t === 'c' ? v : t === 'f' ? v * 9 / 5 + 32 : v + 273.15);

// A small, safe expression reader (no eval): + − × ÷ ^ %, parentheses, "of", factorial,
// functions and constants. Throws on anything it doesn't understand.
const FNS = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sind: (x) => Math.sin(x * Math.PI / 180), cosd: (x) => Math.cos(x * Math.PI / 180), tand: (x) => Math.tan(x * Math.PI / 180),
};
function evaluate(src, ans = 0) {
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
// "<expression> <unit> to <unit>" converts; anything else is plain maths.
function calc(src, ans) {
  const m = src.trim().match(/^(.*?)\s*([a-z°]+)\s+(?:to|in|as)\s+([a-z°]+)\s*$/i);
  if (m && m[1].trim()) {
    const a = UNITS[m[2].toLowerCase()], b = UNITS[m[3].toLowerCase()];
    if (a && b && a.k === b.k) {
      const v = evaluate(m[1], ans);
      const out = a.k === 'temp' ? fromC(toC(v, a.t), b.t) : v * a.f / b.f;
      return { value: out, unit: m[3] };
    }
  }
  return { value: evaluate(src, ans) };
}
function fmtNum(v) {
  if (!Number.isFinite(v)) return Number.isNaN(v) ? 'Not a number' : (v > 0 ? '∞' : '−∞');
  const clean = Number(v.toPrecision(12));
  if (Math.abs(clean) >= 1e15 || (clean !== 0 && Math.abs(clean) < 1e-6)) return clean.toExponential(6).replace(/\.?0+e/, 'e');
  return clean.toLocaleString(undefined, { maximumFractionDigits: 10 });
}

const calculator = {
  name: 'Calculator',
  description: 'Type maths and see the answer as you go. Converts units too: “5 km to mi”, “180 lb in kg”, “98.6 f to c”.',
  icon: I.calc,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ history: [] }),
  editFocus: '.calc-in',
  mount(body, w, api) {
    const d = w.data;
    d.history = d.history || [];
    body.innerHTML = `
      <div class="calc">
        <div class="calc-screen">
          <input class="calc-in" type="text" inputmode="decimal" placeholder="12% of 80" aria-label="Calculation" spellcheck="false" autocomplete="off">
          <output class="calc-out" aria-live="polite"></output>
        </div>
        <ul class="calc-hist" aria-label="Earlier results"></ul>
        <div class="calc-copied" role="status"></div>
      </div>`;
    const input = body.querySelector('.calc-in'), out = body.querySelector('.calc-out'), hist = body.querySelector('.calc-hist');
    const copied = body.querySelector('.calc-copied');
    const ans = () => d.history[0]?.value ?? 0;
    let last = null;
    const show = () => {
      const src = input.value;
      last = null;
      out.classList.remove('err');
      if (!src.trim()) { out.textContent = d.history.length ? '' : 'Try 2^10, sqrt(2), 5 km to mi'; out.classList.add('hint'); return; }
      out.classList.remove('hint');
      try {
        last = calc(src, ans());
        out.textContent = '= ' + fmtNum(last.value) + (last.unit ? ' ' + last.unit : '');
      } catch {
        out.textContent = '';
      }
    };
    const copy = async (text) => {
      try { await navigator.clipboard.writeText(text); copied.textContent = 'Copied'; } catch { copied.textContent = ''; }
      copied.classList.add('in');
      setTimeout(() => copied.classList.remove('in'), 1100);
    };
    const drawHist = () => {
      hist.innerHTML = '';
      for (const h of d.history.slice(0, 30)) {
        const li = el('li');
        const b = el('button');
        b.type = 'button';
        b.title = 'Use this result (Shift-click to copy)';
        b.append(el('span', 'calc-h-expr', h.expr), el('span', 'calc-h-val', fmtNum(h.value) + (h.unit ? ' ' + h.unit : '')));
        b.addEventListener('click', (e) => {
          const v = String(Number(h.value.toPrecision(12)));
          if (e.shiftKey) return copy(v);
          const at = input.selectionStart ?? input.value.length;
          input.value = input.value.slice(0, at) + v + input.value.slice(input.selectionEnd ?? at);
          input.focus();
          show();
        });
        li.append(b);
        hist.append(li);
      }
    };
    input.addEventListener('input', show);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!last) { if (input.value.trim() && !reduceMotion()) input.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 240 }); return; }
        d.history.unshift({ expr: input.value.trim(), value: last.value, unit: last.unit });
        d.history.length = Math.min(d.history.length, 30);
        api.save();
        input.value = '';
        drawHist(); show();
        out.textContent = '= ' + fmtNum(d.history[0].value) + (d.history[0].unit ? ' ' + d.history[0].unit : '');
        out.classList.remove('hint');
      } else if (e.key === 'Escape') { input.value = ''; show(); }
      else if (e.key === 'ArrowUp' && !input.value && d.history[0]) { e.preventDefault(); input.value = d.history[0].expr; show(); }
    });
    out.addEventListener('click', () => { const t = out.textContent.replace(/^= /, ''); if (t && !out.classList.contains('hint')) copy(t.replace(/,/g, '').split(' ')[0]); });
    out.title = 'Click to copy';
    drawHist(); show();
  },
  settings: (w) => [
    { actions: [{ label: 'Clear history', run: () => { w.data.history = []; }, disabled: () => !w.data.history?.length }] },
  ],
};

/* ============================ Timetable ============================ */

const WEEK = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const dayNames = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
// "Mon 09:00-09:50 Maths @ A-101" (one per line; "@ room" optional, 24h or 9:00am).
function parseTimetable(text) {
  const out = [];
  const time = (t) => {
    const m = t.trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
    if (!m) return null;
    let h = +m[1];
    if (m[3] === 'pm' && h < 12) h += 12;
    if (m[3] === 'am' && h === 12) h = 0;
    return h < 24 && (+m[2] || 0) < 60 ? `${pad(h)}:${m[2] || '00'}` : null;
  };
  for (const line of text.split('\n')) {
    const m = line.trim().match(/^([a-z]{3})[a-z]*\.?\s+([\d:apm\s]+?)\s*[-–]\s*([\d:apm\s]+?)\s+(.+)$/i);
    if (!m) continue;
    const day = dayNames[m[1].toLowerCase()];
    const start = time(m[2]), end = time(m[3]);
    if (day === undefined || !start || !end) continue;
    const [name, room] = m[4].split(/\s+@\s+/);
    out.push({ id: uid(), day, start, end, name: name.trim(), room: (room || '').trim() });
  }
  return out;
}

const timetable = {
  name: 'Timetable',
  description: 'Your class or meeting schedule: what’s on now, what’s next and when it starts.',
  icon: I.timetable,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ classes: [] }),
  mount(body, w, api) {
    const d = w.data;
    d.classes = d.classes || [];
    const root = el('div', 'tt');
    body.append(root);
    let peek = null; // a day picked in the day strip (tall sizes)

    const ofDay = (day) => d.classes.filter((c) => c.day === day && c.start && c.end).sort((a, b) => toMin(a.start) - toMin(b.start));
    function nextAfter(now) {
      // The next class from now, looking up to a week ahead.
      const mins = now.getHours() * 60 + now.getMinutes();
      for (let k = 0; k < 7; k++) {
        const day = (now.getDay() + k) % 7;
        const c = ofDay(day).find((x) => k > 0 || toMin(x.start) > mins);
        if (c) return { c, k };
      }
      return null;
    }
    function card(kindLabel, c, sub, p) {
      const box = el('div', 'tt-card tt-' + kindLabel.toLowerCase().replace(/\W+/g, ''));
      const top = el('div', 'tt-kind', kindLabel);
      const name = el('div', 'tt-name', c.name || 'Untitled');
      const meta = el('div', 'tt-meta', [fmtHM(c.start) + '–' + fmtHM(c.end), c.room].filter(Boolean).join(' · '));
      box.append(top, name, meta);
      if (sub) box.append(el('div', 'tt-sub', sub));
      if (p != null) { const bar = el('div', 'tt-bar'); bar.style.setProperty('--p', p.toFixed(4)); box.append(bar); }
      return box;
    }
    function draw() {
      root.innerHTML = '';
      root.className = 'tt';
      if (!d.classes.length) {
        root.classList.add('tt-empty');
        root.innerHTML = I.timetable;
        root.append(el('p', null, 'Add your classes or meetings to see what’s now and next.'));
        const b = el('button', 'lw-btn', 'Set up timetable');
        b.type = 'button';
        b.addEventListener('click', () => api.openSettings?.());
        root.append(b);
        return;
      }
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const today = ofDay(now.getDay());
      const cur = today.find((c) => toMin(c.start) <= mins && mins < toMin(c.end));
      const nx = nextAfter(now);
      const cards = el('div', 'tt-cards');
      if (cur) cards.append(card('Now', cur, `ends in ${fmtLeft(toMin(cur.end) - mins)}`, (mins - toMin(cur.start)) / (toMin(cur.end) - toMin(cur.start))));
      if (nx && (!cur || w.size !== '2x2')) {
        const when = nx.k === 0 ? `in ${fmtLeft(toMin(nx.c.start) - mins)}` : nx.k === 1 ? 'tomorrow' : addDays(now, nx.k).toLocaleDateString(undefined, { weekday: 'long' });
        cards.append(card(nx.k === 0 ? 'Next' : 'Next up', nx.c, when));
      }
      if (!cur && !today.some((c) => toMin(c.end) > mins)) cards.prepend(el('div', 'tt-free', today.length ? 'Done for today' : 'Nothing today'));
      root.append(cards);

      if (tall(w)) {
        // The day: every class, past ones faded. A strip of days to look at another one.
        const strip = el('div', 'tt-strip');
        const showDay = peek ?? now.getDay();
        for (const [n, name] of WEEK) {
          if ((n === 6 || n === 0) && !ofDay(n).length && n !== now.getDay()) continue;
          const b = el('button', null, w.size === '2x4' ? name[0] : name);
          b.type = 'button';
          b.title = name;
          b.setAttribute('aria-pressed', String(n === showDay));
          if (n === now.getDay()) b.classList.add('today');
          b.addEventListener('click', () => { peek = n === now.getDay() ? null : n; draw(); });
          strip.append(b);
        }
        const ul = el('ul', 'tt-day');
        const list = ofDay(showDay);
        if (!list.length) ul.append(el('li', 'tt-day-none', 'No classes'));
        for (const c of list) {
          const li = el('li');
          const isToday = showDay === now.getDay();
          if (isToday && toMin(c.end) <= mins) li.classList.add('past');
          if (c === cur) li.classList.add('now');
          li.append(el('span', 'tt-t', fmtHM(c.start)), el('span', 'tt-n', c.name || 'Untitled'), el('span', 'tt-r', c.room || ''));
          ul.append(li);
        }
        root.append(strip, ul);
      }
    }
    draw();
    onTick(body, () => { if (!root.contains(document.activeElement)) draw(); });
  },
  settings: (w) => {
    const d = w.data;
    d.classes = d.classes || [];
    const nextHour = `${pad(Math.min(23, new Date().getHours() + 1))}:00`;
    return [
      {
        label: 'Classes',
        custom: (outer, changed, redraw) => {
          const box = el('div');
          outer.append(box);
          listEditor(box, {
            items: d.classes,
            empty: 'No classes yet. Add them one by one, or paste a whole week below.',
            fields: [
              { key: 'day', type: 'select', number: true, options: WEEK.map(([n, s]) => [String(n), s]), width: 64, label: 'Day', resort: true },
              { key: 'start', type: 'time', width: 92, label: 'Starts', resort: true },
              { key: 'end', type: 'time', width: 92, label: 'Ends' },
              { key: 'name', placeholder: 'Subject', label: 'Subject' },
              { key: 'room', placeholder: 'Room', label: 'Room', width: 70, max: 16 },
            ],
            blank: () => ({ day: new Date().getDay(), start: nextHour, end: `${pad(Math.min(23, new Date().getHours() + 1))}:50`, name: '', room: '' }),
            sort: (a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || toMin(a.start) - toMin(b.start),
            addLabel: 'Add a class',
            changed,
          });
          box.classList.add('tt-edit');
          // Paste a week at once.
          const det = el('details', 'tt-paste');
          det.innerHTML = '<summary>Paste a whole week</summary><textarea rows="5" spellcheck="false" placeholder="Mon 09:00-09:50 Maths @ A-101\nMon 10:00-10:50 Physics\nTue 2pm-3:30pm Lab @ L-12"></textarea><div class="tt-paste-row"><span class="tt-paste-note"></span><button type="button" class="lw-btn">Add</button></div>';
          const ta = det.querySelector('textarea'), note = det.querySelector('.tt-paste-note');
          det.querySelector('button').addEventListener('click', () => {
            const got = parseTimetable(ta.value);
            if (!got.length) { note.textContent = 'Couldn’t read any lines. Use “Mon 09:00-09:50 Subject @ Room”.'; return; }
            d.classes.push(...got);
            changed();
            redraw();
          });
          outer.append(det);
        },
      },
    ];
  },
};

export const lifeWidgets = { countdown, progress, habits, calculator, timetable };
export const _test = { evaluate, calc, fmtNum, parseTimetable, countdownText, streakOf };
