// Todoist: your tasks for today (or the next 7 days, your Inbox, or any filter), with a tick to
// complete them, an undo, and a quick-add line that understands Todoist's own shorthand
// ("Call mum tomorrow 6pm p1 #Home").
//
// Connects with your personal API token (Todoist → Settings → Integrations → Developer).
// The token is kept under 'todoist:auth' in this browser only (left out of backups) and is sent
// only to api.todoist.com. Every Todoist widget shares it.
import * as store from './store.js';
import { note } from './quiet-errors.js';

const API = 'https://api.todoist.com/api/v1';
const AUTH = 'todoist:auth';
const memo = new Map(); // 'widget id|view' -> { at, key, tasks, projects } so a redraw (or switching back to a view) is instant
const forget = (id) => { for (const k of memo.keys()) if (k.startsWith(id + '|')) memo.delete(k); };

const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#e44332"/><path fill="#fff" d="M7 11.2l8.6-5 .4.2 8.6 5c.4.2.4.8 0 1L16 17.4c-.2.1-.5.1-.7 0L7 12.4c-.5-.3-.5-.9 0-1.2zm0 5l8.3 4.8c.2.1.5.1.7 0l8.6-5v1.9L16 22.8c-.2.1-.5.1-.7 0L7 18v-1.8zm0 4.8l8.3 4.8c.2.1.5.1.7 0l8.6-5v1.9L16 27.6c-.2.1-.5.1-.7 0L7 22.8V21z" opacity=".95"/></svg>';
const I = {
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5 5 5-5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.5l4.2 4.2 8.8-9.2"/></svg>',
  tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>',
};

const VIEWS = [
  ['today', 'Today', 'today | overdue'],
  ['week', 'Next 7 days', 'overdue | 7 days'],
  ['inbox', 'Inbox', '#Inbox'],
  ['all', 'All tasks', 'all'],
  ['filter', 'Custom', ''],
];
const viewOf = (d) => VIEWS.find(([v]) => v === (d.view || 'today')) || VIEWS[0];
// Todoist's priority 4 is what the app calls P1.
const PRIO = { 4: ['p1', 'Priority 1'], 3: ['p2', 'Priority 2'], 2: ['p3', 'Priority 3'], 1: ['p4', ''] };

const getAuth = async () => (await store.get(AUTH))[AUTH] || null;
const setAuth = (v) => (v ? store.set({ [AUTH]: v }) : store.remove(AUTH));

async function td(token, path, { method = 'GET', body } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(API + path, {
      method,
      credentials: 'omit',
      cache: 'no-store',
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const e = new Error(res.status === 401 || res.status === 403 ? 'Todoist didn’t accept the token.' : `Todoist said ${res.status}`);
      e.status = res.status;
      throw e;
    }
    return res.status === 204 ? null : res.json().catch(() => null);
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Todoist took too long to answer.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

/** Every page of a paged list ({ results, next_cursor }), up to `max` items. */
async function all(token, path, max = 200) {
  const out = [];
  let cursor = null;
  do {
    const sep = path.includes('?') ? '&' : '?';
    const j = await td(token, `${path}${cursor ? `${sep}cursor=${encodeURIComponent(cursor)}` : ''}`);
    const page = Array.isArray(j) ? j : j?.results || [];
    out.push(...page);
    cursor = Array.isArray(j) ? null : j?.next_cursor;
  } while (cursor && out.length < max);
  return out;
}

async function load(token, d) {
  const [, , query] = viewOf(d);
  const q = d.view === 'filter' ? (d.filter || '').trim() || 'today | overdue' : query;
  const [tasks, projects] = await Promise.all([
    q === 'all' ? all(token, '/tasks?limit=100') : all(token, `/tasks/filter?limit=100&query=${encodeURIComponent(q)}`),
    all(token, '/projects?limit=200').catch(() => []),
  ]);
  return { tasks, projects: Object.fromEntries(projects.map((p) => [p.id, p.name])) };
}

/* ---------- dates and text ---------- */

const plain = (s) => String(s || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`~]/g, '').trim();
function dayOf(due) {
  if (!due) return null;
  const s = due.datetime || due.date;
  const day = String(due.date || s).slice(0, 10);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(day + 'T00:00') - t) / 86400000);
  const time = due.datetime ? new Date(due.datetime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  const name = diff < 0 ? (diff === -1 ? 'Yesterday' : `${-diff}d overdue`)
    : diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow'
      : diff < 7 ? new Date(day + 'T12:00').toLocaleDateString(undefined, { weekday: 'long' })
        : new Date(day + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return { text: time ? `${name} ${time}` : name, late: diff < 0 || (diff === 0 && due.datetime && new Date(due.datetime) < new Date()), today: diff === 0, recurring: !!due.is_recurring, sort: s };
}
function sortTasks(list) {
  return [...list].sort((a, b) => {
    const da = a.due ? (a.due.datetime || a.due.date) : '9999';
    const db = b.due ? (b.due.datetime || b.due.date) : '9999';
    return da.slice(0, 10).localeCompare(db.slice(0, 10)) || (b.priority - a.priority) || da.localeCompare(db) || (a.child_order ?? 0) - (b.child_order ?? 0);
  });
}

/* ---------- the widget ---------- */

export const todoistWidgets = {
  todoist: {
    name: 'Todoist',
    description: 'Today’s tasks from Todoist. Tick them off, or add one with Todoist’s shorthand.',
    icon: LOGO,
    hideName: true,
    theme: {}, // its own look ("Default"): white with Todoist red
    size: '2x4',
    sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
    create: () => ({ view: 'today', showProject: true }),
    mount(body, w, api) {
      const d = w.data;
      body.innerHTML = `
        <div class="td">
          <div class="td-head">
            <span class="td-logo">${LOGO}</span><button type="button" class="td-title" aria-haspopup="menu" aria-expanded="false" title="Switch list"><span class="td-title-t"></span>${I.chev}</button><span class="td-count"></span>
            <button type="button" class="td-btn td-add" aria-label="Add a task" title="Add a task">${I.plus}</button>
            <button type="button" class="td-btn td-refresh" aria-label="Refresh" title="Refresh">${I.refresh}</button>
          </div>
          <form class="td-quick" hidden autocomplete="off">
            <input class="td-input" type="text" placeholder="Call mum tomorrow 6pm p1 #Home" aria-label="New task" spellcheck="false">
          </form>
          <ul class="td-list" aria-live="polite"></ul>
          <div class="td-msg" hidden></div>
          <div class="td-views" role="menu" aria-label="Show" hidden></div>
          <div class="td-undo" hidden><span></span><button type="button">Undo</button></div>
        </div>`;
      const $ = (s) => body.querySelector(s);
      const list = $('.td-list'), msg = $('.td-msg'), quick = $('.td-quick'), input = $('.td-input');
      const views = $('.td-views'), titleBtn = $('.td-title');
      const setTitle = () => { $('.td-title-t').textContent = d.view === 'filter' ? (d.filter || 'Custom') : viewOf(d)[1]; };
      setTitle();
      const viewKey = () => JSON.stringify([d.view || 'today', d.filter || '']);
      const mkey = () => `${w.id}|${viewKey()}`;

      // The title is a menu: switch between Today, Next 7 days, Inbox and All tasks right here.
      function closeViews() {
        if (views.hidden) return;
        views.hidden = true;
        titleBtn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', outside, true);
      }
      const outside = (e) => { if (!views.contains(e.target) && !titleBtn.contains(e.target)) closeViews(); };
      function openViews() {
        const cur = d.view || 'today';
        const opts = VIEWS.filter(([v]) => v !== 'filter' || d.filter);
        views.innerHTML = '';
        for (const [v, name] of opts) {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'menuitemradio');
          b.setAttribute('aria-checked', String(v === cur));
          b.innerHTML = `<span></span>${v === cur ? I.check : ''}`;
          b.firstChild.textContent = v === 'filter' ? d.filter : name;
          b.addEventListener('click', () => { closeViews(); switchTo(v); });
          views.append(b);
        }
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.setAttribute('role', 'menuitem');
        edit.className = 'td-views-edit';
        edit.textContent = d.filter ? 'Edit filter…' : 'Custom filter…';
        edit.addEventListener('click', () => { closeViews(); api.openSettings?.(); });
        views.append(edit);
        views.hidden = false;
        titleBtn.setAttribute('aria-expanded', 'true');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          views.animate([{ opacity: 0, transform: 'scale(.94) translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.32,.72,0,1)' });
        }
        views.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
        document.addEventListener('pointerdown', outside, true);
      }
      titleBtn.addEventListener('click', () => (views.hidden ? openViews() : closeViews()));
      views.addEventListener('keydown', (e) => {
        const items = [...views.querySelectorAll('button')];
        const i = items.indexOf(document.activeElement);
        if (e.key === 'Escape') { e.stopPropagation(); closeViews(); titleBtn.focus(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); }
      });
      function switchTo(v) {
        if (v === (d.view || 'today')) return;
        d.view = v;
        api.save();
        setTitle();
        data = null;
        list.replaceChildren();
        $('.td-count').textContent = '';
        go();
      }
      let token = null, data = null, loading = false;

      function message(text, action, onAction) {
        list.hidden = true;
        msg.hidden = false;
        msg.innerHTML = `<p></p>${action ? '<button type="button"></button>' : ''}`;
        msg.querySelector('p').textContent = text;
        if (action) { const b = msg.querySelector('button'); b.textContent = action; b.addEventListener('click', onAction); }
        $('.td-count').textContent = '';
      }

      function draw(fan = false) {
        if (!data) return;
        const tasks = sortTasks(data.tasks);
        $('.td-count').textContent = tasks.length ? String(tasks.length) : '';
        if (!tasks.length) { message(d.view === 'today' || !d.view ? 'All clear for today. 🎉' : d.view === 'inbox' ? 'Inbox zero. 🎉' : 'Nothing here.'); return; }
        msg.hidden = true;
        list.hidden = false;
        list.replaceChildren(...tasks.map((t, i) => row(t, fan ? i : -1)));
      }

      function row(t, i) {
        const li = document.createElement('li');
        li.className = 'td-item';
        li.dataset.id = t.id;
        const [pcls, ptitle] = PRIO[t.priority] || PRIO[1];
        const due = dayOf(t.due);
        li.innerHTML = `
          <button type="button" class="td-check ${pcls}" role="checkbox" aria-checked="false">${I.tick}</button>
          <a class="td-main" target="_blank" rel="noopener"><span class="td-text"></span><span class="td-meta"></span></a>`;
        const check = li.querySelector('.td-check');
        check.title = ptitle ? `Complete · ${ptitle}` : 'Complete';
        check.setAttribute('aria-label', `Complete “${plain(t.content)}”`);
        const a = li.querySelector('.td-main');
        a.href = `https://app.todoist.com/app/task/${encodeURIComponent(t.id)}`;
        a.title = plain(t.content) + (t.description ? `\n\n${plain(t.description)}` : '');
        li.querySelector('.td-text').textContent = plain(t.content);
        const meta = li.querySelector('.td-meta');
        if (due) {
          const s = document.createElement('span');
          s.className = 'td-due' + (due.late ? ' late' : due.today ? ' today' : '');
          s.textContent = (due.recurring ? '↻ ' : '') + due.text;
          meta.append(s);
        }
        const proj = data.projects[t.project_id];
        if (d.showProject !== false && proj && proj !== 'Inbox' && d.view !== 'inbox') {
          const s = document.createElement('span');
          s.className = 'td-proj';
          s.textContent = '# ' + proj;
          meta.append(s);
        }
        for (const l of (d.showLabels ? t.labels || [] : [])) {
          const s = document.createElement('span');
          s.className = 'td-label';
          s.textContent = '@' + l;
          meta.append(s);
        }
        if (!meta.childElementCount) meta.remove();
        if (i >= 0) { li.classList.add('fan'); li.style.animationDelay = `${Math.min(i, 10) * 30}ms`; }
        check.addEventListener('click', () => complete(t, li, check));
        return li;
      }

      // Tick: fills at once (feedback on the press), then the row folds away. Undo for a few seconds.
      let undoT = 0;
      async function complete(t, li, check) {
        if (li.classList.contains('done')) return;
        li.classList.add('done');
        check.setAttribute('aria-checked', 'true');
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        try {
          await td(token, `/tasks/${encodeURIComponent(t.id)}/close`, { method: 'POST' });
        } catch (e) {
          li.classList.remove('done');
          check.setAttribute('aria-checked', 'false');
          showUndo(`Couldn’t complete it: ${e.message}`, null);
          return;
        }
        setTimeout(async () => {
          if (!reduce && li.isConnected) {
            await li.animate([{ opacity: 1, height: li.offsetHeight + 'px' }, { opacity: 0, height: '0px', paddingTop: '0px', paddingBottom: '0px' }],
              { duration: 260, easing: 'cubic-bezier(.32,.72,0,1)' }).finished.catch(() => {});
          }
          // a repeating task moves to its next date instead of going away: load it again
          if (t.due?.is_recurring) go(true);
          else { data.tasks = data.tasks.filter((x) => x.id !== t.id); memo.set(mkey(), { ...memo.get(mkey()), tasks: data.tasks }); draw(); }
        }, 380);
        showUndo('Completed', async () => {
          await td(token, `/tasks/${encodeURIComponent(t.id)}/reopen`, { method: 'POST' }).catch(note);
          go(true);
        });
      }
      function showUndo(text, onUndo) {
        const box = $('.td-undo');
        box.querySelector('span').textContent = text;
        const b = box.querySelector('button');
        b.hidden = !onUndo;
        b.onclick = async () => { box.hidden = true; await onUndo?.(); };
        box.hidden = false;
        clearTimeout(undoT);
        undoT = setTimeout(() => { box.hidden = true; }, 5000);
      }

      // Quick add: Todoist reads the date, priority, #project and @label out of the text itself.
      $('.td-add').addEventListener('click', () => {
        if (!token) return api.connect?.();
        quick.hidden = !quick.hidden;
        if (!quick.hidden) input.focus();
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { quick.hidden = true; input.value = ''; } });
      quick.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text || !token) return;
        input.disabled = true;
        try {
          await td(token, '/tasks/quick', { method: 'POST', body: { text } });
          input.value = '';
          showUndo('Added', null);
          go(true);
        } catch (err) {
          showUndo(`Couldn’t add it: ${err.message}`, null);
        } finally {
          input.disabled = false;
          input.focus();
        }
      });

      $('.td-refresh').addEventListener('click', () => go(true));

      async function go(force = false) {
        const auth = await getAuth();
        token = auth?.token || null;
        if (!token) return message('Connect Todoist to see your tasks here.', 'Connect', () => api.connect?.());
        const key = viewKey(), mk = mkey();
        const hit = memo.get(mk);
        if (hit) {
          data = hit; draw();
          if (!force && Date.now() - hit.at < 2 * 60000) return;
        }
        if (loading === key) return;
        loading = key;
        $('.td-refresh').classList.add('spin');
        try {
          const got = await load(token, d);
          memo.set(mk, { ...got, at: Date.now(), key });
          if (key !== viewKey()) return; // switched to another list meanwhile
          data = memo.get(mk);
          if (body.isConnected) draw(!hit);
        } catch (e) {
          if (!body.isConnected || key !== viewKey()) return;
          if (e.status === 401 || e.status === 403) message('Todoist didn’t accept the token. It may have been reset.', 'Reconnect', () => api.connect?.());
          else if (!data) message(e.message || 'Couldn’t reach Todoist right now.', 'Try again', () => go(true));
        } finally {
          if (loading === key) loading = false;
          if (!loading) $('.td-refresh').classList.remove('spin');
        }
      }

      const every = Math.max(5, d.every || 10) * 60000;
      const timer = setInterval(() => { if (!body.isConnected) return clearInterval(timer); if (!document.hidden) go(true); }, every);
      const onVis = () => { if (!body.isConnected) document.removeEventListener('visibilitychange', onVis); else if (!document.hidden) go(); };
      document.addEventListener('visibilitychange', onVis);
      const force = !!w._force; delete w._force;
      go(force);
    },
    connect: {
      title: 'Connect Todoist',
      render(box, w, { done, close }) {
        getAuth().then((auth) => {
          box.innerHTML = `
            <ol class="wcn-steps">
              <li>Open <a href="https://app.todoist.com/app/settings/integrations/developer" target="_blank" rel="noopener">Todoist → Settings → Integrations → Developer</a>.</li>
              <li>Copy your <b>API token</b> and paste it here.</li>
            </ol>
            <input class="w-input wcn-input td-token" type="password" placeholder="API token" aria-label="Todoist API token" autocomplete="off" spellcheck="false">
            <p class="wcn-hint">${auth ? `Connected as ${esc(auth.name || 'you')}. ` : ''}The token stays in this browser, goes only to Todoist, and isn’t included in backups.</p>
            <div class="wcn-actions">
              ${auth ? '<button type="button" class="btn danger-ghost wcn-off">Disconnect</button>' : ''}
              <span></span>
              <button type="button" class="btn ghost wcn-cancel">Cancel</button>
              <button type="button" class="btn primary wcn-go">${auth ? 'Save' : 'Connect'}</button>
            </div>`;
          const input = box.querySelector('.td-token'), hint = box.querySelector('.wcn-hint'), go = box.querySelector('.wcn-go');
          setTimeout(() => input.focus(), 50);
          const submit = async () => {
            const t = input.value.trim() || auth?.token;
            const fail = (m) => { hint.textContent = m; hint.classList.add('err'); };
            if (!t) return fail('Paste your API token.');
            if (!/^[A-Za-z0-9_-]{20,}$/.test(t)) return fail('That doesn’t look like a Todoist API token (a long string of letters and numbers).');
            go.disabled = true; go.textContent = 'Checking…';
            try {
              const me = await td(t, '/user');
              await setAuth({ token: t, name: me?.full_name || me?.email || '' });
              memo.clear();
              done();
            } catch (err) {
              go.disabled = false; go.textContent = auth ? 'Save' : 'Connect';
              fail(err.status === 401 || err.status === 403 ? 'Todoist didn’t accept that token.' : `Couldn’t reach Todoist: ${err.message}`);
            }
          };
          go.addEventListener('click', submit);
          input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });
          box.querySelector('.wcn-cancel').addEventListener('click', close);
          box.querySelector('.wcn-off')?.addEventListener('click', async () => { await setAuth(null); memo.clear(); done(); });
        });
      },
    },
    chips: (w) => [
      { label: 'Project', title: 'Which project each task is in', get: () => w.data.showProject !== false, set: (v) => { w.data.showProject = v; } },
      { label: 'Labels', title: 'The task’s @labels', get: () => !!w.data.showLabels, set: (v) => { w.data.showLabels = v; } },
    ],
    settings: (w) => {
      const d = w.data;
      return [
        { label: 'Show', choice: VIEWS.slice(0, 3).map(([v, n]) => [v, n]), redraw: true, get: () => (VIEWS.slice(0, 3).some(([v]) => v === (d.view || 'today')) ? d.view || 'today' : ''), set: (v) => { d.view = v; } },
        { label: 'Or', choice: VIEWS.slice(3).map(([v, n]) => [v, n]), redraw: true, get: () => (VIEWS.slice(3).some(([v]) => v === d.view) ? d.view : ''), set: (v) => { d.view = v; } },
        ...(d.view === 'filter' ? [{ label: 'Filter', text: true, placeholder: 'today & #Work', hint: 'Any Todoist filter, like “p1 & 7 days” or “#Work”.', get: () => d.filter, set: (v) => { d.filter = v; } }] : []),
        { label: 'Refresh every', choice: [['5', '5m'], ['10', '10m'], ['30', '30m']], get: () => String(d.every || 10), set: (v) => { d.every = +v; } },
        {
          actions: [
            { label: 'Refresh now', run: () => { forget(w.id); w._force = true; } },
            { label: 'Open Todoist', run: () => { open('https://app.todoist.com/app/today', '_blank', 'noopener'); } },
          ],
        },
      ];
    },
  },
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
