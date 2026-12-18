// Calm and focus widgets: Sounds (ambient mixes that keep playing while you browse),
// Breathe (guided breathing), Quote (one a day) and Analog clock.
// Same shape as the others (see widgets.js).
import * as store from './store.js';

const uid = () => Math.random().toString(36).slice(2, 10);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const big = (w) => w.size !== '2x2';

const I = {
  sounds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>',
  breathe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><circle cx="12" cy="16" r="4"/><circle cx="8" cy="12" r="4"/><circle cx="16" cy="12" r="4"/></svg>',
  quote: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 7H6.5A2.5 2.5 0 0 0 4 9.5V13a2 2 0 0 0 2 2h2.2c-.3 1.4-1.3 2.4-3 2.8l.5 1.7C9 18.8 10 16.4 10 13.5zm10 0h-3.5A2.5 2.5 0 0 0 14 9.5V13a2 2 0 0 0 2 2h2.2c-.3 1.4-1.3 2.4-3 2.8l.5 1.7c3.3-.7 4.3-3.1 4.3-6z"/></svg>',
  analog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  timer: '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.5 1.6M9.5 2.8h5"/></g></svg>',
  next: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/></g></svg>',
};

/* ============================ Sounds ============================ */

const S = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const SOUNDS = [
  ['rain', 'Rain', S('<path d="M7 14.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.4 3.3 3.3 0 0 1 .3 6.6"/><path d="M8 17.5l-1 2.5M12 16.5l-1 2.5M16 17.5l-1 2.5"/>')],
  ['thunder', 'Thunder', S('<path d="M7 13.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.4 3.3 3.3 0 0 1 .3 6.6"/><path d="M12.5 12l-2.5 4h3l-2 4"/>')],
  ['ocean', 'Waves', S('<path d="M3 9c1.5 0 1.5-1.5 3-1.5S7.5 9 9 9s1.5-1.5 3-1.5S13.5 9 15 9s1.5-1.5 3-1.5S19.5 9 21 9M3 14c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5M3 19c1.5 0 1.5-1.5 3-1.5s1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5"/>')],
  ['wind', 'Wind', S('<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5M3 14h15a2.5 2.5 0 1 1-2.5 2.5M3 11.5h7"/>')],
  ['fire', 'Fire', S('<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2.5-5-3.2-8.5-1.3 1.4-2.1 2.7-2.1 4.5C11 9.5 9.3 8 9 5c-2 2-3 4.6-3 7.5v2.5a6 6 0 0 0 6 6z"/>')],
  ['stream', 'Stream', S('<path d="M12 3.5s-5.5 6-5.5 10a5.5 5.5 0 0 0 11 0c0-4-5.5-10-5.5-10z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>')],
  ['birds', 'Birds', S('<path d="M3 11c2-1.5 4-1.5 6 0 2-1.5 4-1.5 6 0M11 16c1.5-1 3-1 4.5 0 1.5-1 3-1 4.5 0"/>')],
  ['white', 'White noise', S('<path d="M3 12h2l1.5-5 2 10 2-12 2 14 2-11 2 8 1.5-4H21"/>')],
  ['pink', 'Pink noise', S('<path d="M3 12h2.5l2-4 2.5 8 2.5-9 2.5 9 2-5 1.5 1H21"/>')],
  ['brown', 'Brown noise', S('<path d="M3 13c2 0 2.5-4 4.5-4S10 16 12 16s2.5-7 4.5-7S19 13 21 13"/>')],
];
const MIXES = [
  ['Rainy night', { rain: 0.65, thunder: 0.35, brown: 0.2 }],
  ['Seaside', { ocean: 0.7, wind: 0.25, birds: 0.25 }],
  ['Campfire', { fire: 0.7, wind: 0.2, stream: 0.2 }],
  ['Deep focus', { brown: 0.55, rain: 0.3 }],
  ['Forest', { birds: 0.45, stream: 0.4, wind: 0.2 }],
];
const SOUND_KEY = 'sounds';
const offscreenOK = () => !!globalThis.chrome?.offscreen;
async function hasPlayer() {
  try { return (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0; } catch { return false; }
}
let creating = null;
async function ensurePlayer() {
  if (await hasPlayer()) return;
  creating = creating || chrome.offscreen.createDocument({
    url: 'offscreen.html', reasons: ['AUDIO_PLAYBACK'],
    justification: 'Plays the ambient sounds you pick in the Sounds widget while you browse',
  }).catch(() => {}).finally(() => { creating = null; });
  await creating;
}
async function tell(st) {
  for (let i = 0; i < 8; i++) {
    try { const r = await chrome.runtime.sendMessage({ target: 'sounds', cmd: 'apply', state: st }); if (r?.ok) return r; } catch { /* not listening yet */ }
    await new Promise((r) => setTimeout(r, 80));
  }
  return null;
}
export async function soundState() {
  const st = { mix: {}, playing: false, volume: 0.8, endAt: 0, ...(await store.get(SOUND_KEY))[SOUND_KEY] };
  // Chrome closes the player once it's silent, or the browser restarted: then nothing is playing.
  if (st.playing && (!(await hasPlayer()) || (st.endAt && st.endAt < Date.now()))) { st.playing = false; st.endAt = 0; await store.set({ [SOUND_KEY]: st }); }
  return st;
}
export async function applySounds(st) {
  await store.set({ [SOUND_KEY]: st });
  if (!offscreenOK()) return;
  if (!st.playing && !(await hasPlayer())) return;
  await ensurePlayer();
  await tell(st);
}
// One storage listener for every Sounds widget on the page.
const soundWatch = new Set();
let soundListening = false;
function onSoundChange(body, fn) {
  const run = (n) => { if (!body.isConnected) soundWatch.delete(run); else fn(n); };
  soundWatch.add(run);
  if (soundListening) return;
  soundListening = true;
  store.onChange((ch) => { const n = ch[SOUND_KEY]?.newValue; if (n) for (const f of [...soundWatch]) f(n); });
}
// The sleep timer ends in the player: any open tab writes it down.
if (globalThis.chrome?.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.target === 'sounds-ui' && msg.state) store.set({ [SOUND_KEY]: msg.state });
  });
}

const sounds = {
  name: 'Sounds',
  description: 'Rain, waves, fire, birds and noise to focus or relax. Mix them; they keep playing while you browse.',
  icon: I.sounds,
  hideName: true,
  size: '4x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({}),
  mount(body, w) {
    body.innerHTML = `<div class="snd">
      <div class="lw-head"><span class="lw-title">Sounds</span>
        <button type="button" class="snd-timer" title="Stop after…"><span class="snd-timer-ic">${I.timer}</span><span class="snd-timer-t">Timer</span></button>
        <button type="button" class="snd-play" aria-label="Play">${I.play}</button></div>
      <div class="snd-mixes"></div>
      <div class="snd-grid" role="group" aria-label="Sounds"></div></div>`;
    const grid = body.querySelector('.snd-grid'), playBtn = body.querySelector('.snd-play'), timerBtn = body.querySelector('.snd-timer');
    const mixes = body.querySelector('.snd-mixes');
    let st = { mix: {}, playing: false, volume: 0.8, endAt: 0 };
    let saveT = 0;
    const commit = (immediate = false) => {
      clearTimeout(saveT);
      paint();
      const go = () => applySounds(st);
      if (immediate) go(); else saveT = setTimeout(go, 120);
    };
    const anyOn = () => Object.values(st.mix).some((v) => v > 0);
    function paint() {
      body.querySelector('.snd').classList.toggle('playing', st.playing);
      playBtn.innerHTML = st.playing ? I.pause : I.play;
      playBtn.setAttribute('aria-label', st.playing ? 'Pause' : 'Play');
      playBtn.disabled = !anyOn();
      const left = st.playing && st.endAt ? Math.max(0, Math.ceil((st.endAt - Date.now()) / 60000)) : 0;
      timerBtn.querySelector('.snd-timer-t').textContent = left ? `${left} min` : 'Timer';
      timerBtn.classList.toggle('on', !!left);
      for (const tile of grid.children) {
        const v = st.mix[tile.dataset.id] || 0;
        tile.classList.toggle('on', v > 0);
        const b = tile.querySelector('.snd-tile');
        b.setAttribute('aria-pressed', String(v > 0));
        const name = SOUNDS_BY[tile.dataset.id][1];
        b.title = v > 0 ? `${name}: ${Math.round(v * 100)}% · drag up or down to change` : `${name}: off`;
        b.setAttribute('aria-label', v > 0 ? `${name}, ${Math.round(v * 100)} percent` : `${name}, off`);
        tile.style.setProperty('--v', v);
      }
      for (const b of mixes.children) {
        const m = MIXES.find((x) => x[0] === b.dataset.name)[1];
        const same = Object.keys(SOUNDS_BY).every((id) => Math.abs((st.mix[id] || 0) - (m[id] || 0)) < 0.01);
        b.setAttribute('aria-pressed', String(same));
      }
    }
    // Each tile: click to turn on or off; drag up or down (or scroll, or ↑ ↓) for its volume.
    const setVol = (id, v) => {
      v = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
      st.mix = { ...st.mix, [id]: v };
      if (v > 0) { st.last = { ...st.last, [id]: v }; st.playing = true; }
      if (!anyOn()) st.playing = false;
      commit();
    };
    for (const [id, name, svg] of SOUNDS) {
      const cell = el('div', 'snd-cell');
      cell.dataset.id = id;
      const b = el('button', 'snd-tile');
      b.type = 'button';
      b.innerHTML = `${svg}<span></span><i class="snd-level" aria-hidden="true"></i>`;
      b.querySelector('span').textContent = name;
      let drag = null;
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        drag = { y: e.clientY, v: st.mix[id] || 0, moved: false };
        b.setPointerCapture(e.pointerId);
      });
      b.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dy = drag.y - e.clientY;
        if (!drag.moved && Math.abs(dy) < 5) return;
        drag.moved = true;
        cell.classList.add('dragging');
        setVol(id, drag.v + dy / 90);
      });
      const end = () => { if (drag?.moved) setTimeout(() => { drag = null; }, 0); else drag = null; cell.classList.remove('dragging'); };
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', end);
      b.addEventListener('click', (e) => {
        if (drag?.moved) { e.preventDefault(); drag = null; return; }
        const on = (st.mix[id] || 0) > 0;
        if (on) { st.last = { ...st.last, [id]: st.mix[id] }; st.mix = { ...st.mix, [id]: 0 }; } else { st.mix = { ...st.mix, [id]: st.last?.[id] || 0.5 }; st.playing = true; }
        if (!anyOn()) st.playing = false;
        commit(true);
      });
      b.addEventListener('wheel', (e) => { if (!(st.mix[id] > 0)) return; e.preventDefault(); setVol(id, (st.mix[id] || 0) - Math.sign(e.deltaY) * 0.05); }, { passive: false });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setVol(id, (st.mix[id] || 0) + 0.1); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setVol(id, (st.mix[id] || 0) - 0.1); }
      });
      cell.append(b);
      grid.append(cell);
    }
    for (const [name, mix] of MIXES) {
      const b = el('button', 'snd-mix', name);
      b.type = 'button';
      b.dataset.name = name;
      b.addEventListener('click', () => { st.mix = { ...mix }; st.playing = true; commit(true); });
      mixes.append(b);
    }
    mixes.hidden = w.size === '2x2' || w.size === '4x2';
    playBtn.addEventListener('click', () => { if (!anyOn()) return; st.playing = !st.playing; if (!st.playing) st.endAt = 0; commit(true); });
    const STEPS = [0, 15, 30, 60, 90];
    timerBtn.addEventListener('click', () => {
      const left = st.endAt ? Math.ceil((st.endAt - Date.now()) / 60000) : 0;
      const next = STEPS.find((m) => m > left) ?? 0;
      st.endAt = next ? Date.now() + next * 60000 : 0;
      if (next && anyOn()) st.playing = true;
      commit(true);
    });
    soundState().then((s) => { st = s; paint(); });
    // other tabs, and the sleep timer
    onSoundChange(body, (n) => { st = { ...st, ...n }; paint(); });
    const tick = setInterval(() => { if (!body.isConnected) return clearInterval(tick); if (st.endAt && !document.hidden) paint(); }, 30000);
    if (!offscreenOK()) { grid.replaceChildren(el('p', 'lw-empty', 'Sounds need Chrome 116 or newer.')); }
  },
  // Mixes live here too, so they're one click away at every size (the card shows them only when there's room).
  settings: () => [
    {
      label: 'Mixes', hint: 'Start a ready-made mix',
      custom(box) {
        const chips = el('div', 'w-chips');
        const same = (a, b) => Object.keys({ ...a, ...b }).every((k) => (a[k] || 0) === (b[k] || 0));
        soundState().then((s) => {
          for (const [name, mix] of MIXES) {
            const b = el('button', 'w-chip', name);
            b.type = 'button';
            b.setAttribute('aria-pressed', String(s.playing && same(s.mix, mix)));
            b.addEventListener('click', async () => {
              chips.querySelectorAll('.w-chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
              const cur = await soundState();
              await applySounds({ ...cur, mix: { ...mix }, playing: true });
            });
            chips.append(b);
          }
        });
        box.append(chips);
      },
    },
  ],
};
const SOUNDS_BY = Object.fromEntries(SOUNDS.map((s) => [s[0], s]));

/* ============================ Breathe ============================ */

const PATTERNS = {
  calm: { name: 'Calm', sub: 'In 4 · out 6', steps: [['in', 4], ['out', 6]] },
  box: { name: 'Box', sub: '4 · 4 · 4 · 4', steps: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
  478: { name: '4-7-8', sub: 'In 4 · hold 7 · out 8', steps: [['in', 4], ['hold', 7], ['out', 8]] },
  coherent: { name: 'Even', sub: 'In 5.5 · out 5.5', steps: [['in', 5.5], ['out', 5.5]] },
};
const SAY = { in: 'Breathe in', out: 'Breathe out', hold: 'Hold' };

const breathe = {
  name: 'Breathe',
  description: 'A minute or two of slow breathing, paced by a gentle flower. Calm, box and 4-7-8 patterns.',
  icon: I.breathe,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ pattern: 'calm', minutes: 1, sessions: 0 }),
  mount(body, w, api) {
    const d = w.data;
    const pat = () => PATTERNS[d.pattern] || PATTERNS.calm;
    body.innerHTML = `<div class="br">
      <div class="br-stage"><div class="br-flower" aria-hidden="true">${'<i></i>'.repeat(6)}</div></div>
      <div class="br-side"><div class="br-say" aria-live="polite"></div><div class="br-sub"></div>
      <button type="button" class="lw-btn br-go">Start</button></div></div>`;
    const root = body.querySelector('.br'), flower = body.querySelector('.br-flower');
    const sayEl = body.querySelector('.br-say'), sub = body.querySelector('.br-sub'), go = body.querySelector('.br-go');
    let timer = 0, endAt = 0, running = false;
    const rest = () => {
      root.classList.remove('running');
      flower.style.transition = 'transform .9s cubic-bezier(.3,.7,.2,1)';
      flower.style.transform = '';
      sayEl.textContent = pat().name;
      sub.textContent = d.sessions ? `${pat().sub} · ${d.sessions} done` : pat().sub;
      go.textContent = 'Start';
    };
    const stop = (done = false) => {
      running = false;
      clearTimeout(timer);
      rest();
      if (done) { d.sessions = (d.sessions || 0) + 1; api.save(); sayEl.textContent = 'Well done'; sub.textContent = `${d.minutes || 1} min · ${d.sessions} done`; }
    };
    function step(i) {
      if (!running || !body.isConnected) return stop();
      const steps = pat().steps;
      const [kind, secs] = steps[i % steps.length];
      if (kind === 'in' && Date.now() >= endAt) return stop(true);
      sayEl.textContent = SAY[kind];
      if (kind !== 'hold') {
        flower.style.transition = reduceMotion() ? `opacity ${secs}s ease-in-out` : `transform ${secs}s cubic-bezier(.45,0,.55,1)`;
        flower.style.transform = kind === 'in' ? 'scale(1) rotate(60deg)' : '';
        root.classList.toggle('full', kind === 'in');
      }
      timer = setTimeout(() => step(i + 1), secs * 1000);
    }
    go.addEventListener('click', () => {
      if (running) return stop();
      running = true;
      endAt = Date.now() + (d.minutes || 1) * 60000;
      root.classList.add('running');
      go.textContent = 'Stop';
      sub.textContent = `${pat().name} · ${d.minutes || 1} min`;
      step(0);
    });
    rest();
  },
  settings: (w) => [
    { label: 'Pattern', choice: Object.entries(PATTERNS).map(([k, p]) => [k, p.name]), hint: () => (PATTERNS[w.data.pattern] || PATTERNS.calm).sub, get: () => w.data.pattern || 'calm', set: (v) => { w.data.pattern = v; } },
    { label: 'Length', stepper: { min: 1, max: 10, unit: 'min' }, get: () => w.data.minutes || 1, set: (v) => { w.data.minutes = v; } },
  ],
};

/* ============================ Quote ============================ */

// Short, well-sourced lines (no misattributions). Add your own in Settings.
export const QUOTES = [
  ['The only way to do great work is to love what you do.', 'Steve Jobs'],
  ['Focus is about saying no.', 'Steve Jobs'],
  ['Real artists ship.', 'Steve Jobs'],
  ['Simplicity is prerequisite for reliability.', 'Edsger W. Dijkstra'],
  ['Talk is cheap. Show me the code.', 'Linus Torvalds'],
  ['Programs must be written for people to read, and only incidentally for machines to execute.', 'Harold Abelson'],
  ['Premature optimization is the root of all evil.', 'Donald Knuth'],
  ['Make it work, make it right, make it fast.', 'Kent Beck'],
  ['There are only two hard things in Computer Science: cache invalidation and naming things.', 'Phil Karlton'],
  ['The best way to predict the future is to invent it.', 'Alan Kay'],
  ['Simple things should be simple, complex things should be possible.', 'Alan Kay'],
  ['Any sufficiently advanced technology is indistinguishable from magic.', 'Arthur C. Clarke'],
  ['The most dangerous phrase in the language is “We’ve always done it this way.”', 'Grace Hopper'],
  ['What I cannot create, I do not understand.', 'Richard Feynman'],
  ['The first principle is that you must not fool yourself — and you are the easiest person to fool.', 'Richard Feynman'],
  ['If I have seen further it is by standing on the shoulders of Giants.', 'Isaac Newton'],
  ['Imagination is more important than knowledge.', 'Albert Einstein'],
  ['Life is like riding a bicycle. To keep your balance you must keep moving.', 'Albert Einstein'],
  ['Waste no more time arguing about what a good man should be. Be one.', 'Marcus Aurelius'],
  ['The impediment to action advances action. What stands in the way becomes the way.', 'Marcus Aurelius'],
  ['We suffer more often in imagination than in reality.', 'Seneca'],
  ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['The journey of a thousand miles begins with one step.', 'Lao Tzu'],
  ['Not all those who wander are lost.', 'J. R. R. Tolkien'],
  ['How we spend our days is, of course, how we spend our lives.', 'Annie Dillard'],
  ['Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.', 'Antoine de Saint-Exupéry'],
  ['Less, but better.', 'Dieter Rams'],
  ['Good design is as little design as possible.', 'Dieter Rams'],
  ['The details are not the details. They make the design.', 'Charles Eames'],
  ['Start where you are. Use what you have. Do what you can.', 'Arthur Ashe'],
  ['Small deeds done are better than great deeds planned.', 'Peter Marshall'],
  ['A ship in harbor is safe, but that is not what ships are built for.', 'John A. Shedd'],
  ['You miss 100% of the shots you don’t take.', 'Wayne Gretzky'],
  ['Almost everything will work again if you unplug it for a few minutes, including you.', 'Anne Lamott'],
  ['You can’t use up creativity. The more you use, the more you have.', 'Maya Angelou'],
  ['We are all in the gutter, but some of us are looking at the stars.', 'Oscar Wilde'],
  ['To live is the rarest thing in the world. Most people exist, that is all.', 'Oscar Wilde'],
  ['Hope is the thing with feathers that perches in the soul.', 'Emily Dickinson'],
  ['Fall seven times, stand up eight.', 'Japanese proverb'],
  ['The best time to plant a tree was twenty years ago. The second best time is now.', 'Proverb'],
  ['Well begun is half done.', 'Proverb'],
  ['Slow is smooth, and smooth is fast.', 'Military saying'],
  ['Discipline equals freedom.', 'Jocko Willink'],
  ['Stay hungry. Stay foolish.', 'Stewart Brand'],
];
const dayNo = () => { const n = new Date(); return Math.floor((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000); };

const quote = {
  name: 'Quote',
  description: 'A thoughtful line for the day. Add your own favourites too.',
  icon: I.quote,
  hideName: true,
  size: '4x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ mine: [], source: 'all', skip: 0, day: 0 }),
  mount(body, w, api) {
    const d = w.data;
    d.mine = d.mine || [];
    if (d.day !== dayNo()) { d.day = dayNo(); d.skip = 0; }
    const pool = () => {
      const mine = d.mine.filter((q) => q.text?.trim()).map((q) => [q.text.trim(), q.by?.trim() || '']);
      return d.source === 'mine' && mine.length ? mine : d.source === 'builtin' ? QUOTES : [...QUOTES, ...mine];
    };
    body.innerHTML = `<figure class="qt"><blockquote class="qt-text"></blockquote><figcaption class="qt-by"></figcaption>
      <div class="qt-tools"><button type="button" class="lw-icon-btn qt-copy" title="Copy" aria-label="Copy the quote">${I.copy}</button><button type="button" class="lw-icon-btn qt-next" title="Another one" aria-label="Another quote">${I.next}</button></div></figure>`;
    const text = body.querySelector('.qt-text'), by = body.querySelector('.qt-by');
    const pick = () => { const p = pool(); return p[(d.day * 7 + d.skip) % p.length] || ['', '']; };
    const draw = (animate = false) => {
      const [t, a] = pick();
      const paint = () => {
        text.textContent = t;
        by.textContent = a ? `— ${a}` : '';
        body.querySelector('.qt').dataset.len = t.length > 110 ? 'long' : t.length > 60 ? 'mid' : 'short';
      };
      if (!animate || reduceMotion()) return paint();
      const fig = body.querySelector('.qt');
      fig.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 160, easing: 'ease-in' }).finished.then(() => {
        paint();
        fig.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    };
    body.querySelector('.qt-next').addEventListener('click', () => { d.skip = (d.skip || 0) + 1; api.save(); draw(true); });
    body.querySelector('.qt-copy').addEventListener('click', async (e) => {
      const [t, a] = pick();
      try { await navigator.clipboard.writeText(a ? `“${t}” — ${a}` : t); e.currentTarget.classList.add('done'); setTimeout(() => body.querySelector('.qt-copy')?.classList.remove('done'), 1000); } catch { /* no clipboard */ }
    });
    draw();
  },
  settings: (w) => [
    { label: 'Quotes from', choice: [['all', 'Both'], ['builtin', 'Built-in'], ['mine', 'Mine']], get: () => w.data.source || 'all', set: (v) => { w.data.source = v; w.data.skip = 0; } },
    { label: 'Your quotes', custom: (box, changed) => {
      box.classList.add('lw-edit');
      const draw = () => {
        box.innerHTML = '';
        w.data.mine = w.data.mine || [];
        w.data.mine.forEach((q, i) => {
          const row = el('div', 'lw-edit-row qt-edit-row');
          const t = el('input', 'lw-in'); t.type = 'text'; t.maxLength = 220; t.placeholder = 'The quote'; t.value = q.text || '';
          const a = el('input', 'lw-in'); a.type = 'text'; a.maxLength = 40; a.placeholder = 'Who said it'; a.value = q.by || ''; a.style.flex = '0 0 34%';
          t.addEventListener('change', () => { q.text = t.value.trim(); changed(); });
          a.addEventListener('change', () => { q.by = a.value.trim(); changed(); });
          const rm = el('button', 'lw-edit-btn'); rm.type = 'button'; rm.title = 'Remove'; rm.setAttribute('aria-label', 'Remove this quote');
          rm.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
          rm.addEventListener('click', () => { w.data.mine.splice(i, 1); changed(); draw(); });
          row.append(t, a, rm);
          box.append(row);
        });
        const add = el('button', 'lw-edit-add'); add.type = 'button';
        add.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M12 5v14M5 12h14"/></svg><span>Add a quote</span>';
        add.addEventListener('click', () => { w.data.mine.push({ id: uid(), text: '', by: '' }); changed(); draw(); box.querySelectorAll('.qt-edit-row input')[(w.data.mine.length - 1) * 2]?.focus(); });
        box.append(add);
      };
      draw();
    } },
  ],
};

/* ============================ Analog clock ============================ */

// The hands are plain elements turned by CSS animations set to the current time: the
// compositor moves them, so a ticking second hand costs next to nothing.
function partsIn(zone) {
  const now = new Date();
  if (!zone) return { h: now.getHours(), m: now.getMinutes(), s: now.getSeconds() + now.getMilliseconds() / 1000 };
  try {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now);
    const g = (t) => +f.find((p) => p.type === t).value;
    return { h: g('hour'), m: g('minute'), s: g('second') + now.getMilliseconds() / 1000 };
  } catch { return partsIn(''); }
}
const zoneName = (z) => (z ? z.split('/').pop().replace(/_/g, ' ') : '');

const analog = {
  name: 'Analog clock',
  description: 'A classic clock face, for here or anywhere in the world.',
  icon: I.analog,
  hideName: true,
  size: '2x2',
  sizes: ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'],
  create: () => ({ face: 'ticks', seconds: true, zone: '', light: true }),
  mount(body, w) {
    const d = w.data;
    const ticks = Array.from({ length: 60 }, (_, i) => {
      const hour = i % 5 === 0;
      if (d.face === 'minimal' && !(i % 15 === 0)) return '';
      if (d.face === 'numbers' && !hour) return '';
      const a = i * 6 * Math.PI / 180, r1 = hour ? 84 : 88, r2 = 93;
      return `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}" class="${hour ? 'hr' : 'mn'}"/>`;
    }).join('');
    const nums = d.face === 'numbers' ? Array.from({ length: 12 }, (_, i) => {
      const n = i + 1, a = n * 30 * Math.PI / 180;
      return `<text x="${100 + 76 * Math.sin(a)}" y="${100 - 76 * Math.cos(a)}">${n}</text>`;
    }).join('') : '';
    body.innerHTML = `<div class="ac ${d.light === false ? 'dark' : 'light'}">
      <div class="ac-face"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97" class="ac-bg"/>${ticks}${nums}</svg>
        <i class="ac-hand ac-h"></i><i class="ac-hand ac-m"></i>${d.seconds !== false ? '<i class="ac-hand ac-s"></i>' : ''}<i class="ac-dot"></i></div>
      <div class="ac-info"><div class="ac-city"></div><div class="ac-digital"></div><div class="ac-day"></div></div></div>`;
    const face = body.querySelector('.ac-face');
    const info = body.querySelector('.ac-info');
    const sync = () => {
      const { h, m, s } = partsIn(d.zone);
      const sec = s, min = m * 60 + s, hr = (h % 12) * 3600 + m * 60 + s;
      face.style.setProperty('--ds', `-${sec}s`);
      face.style.setProperty('--dm', `-${min}s`);
      face.style.setProperty('--dh', `-${hr}s`);
      face.setAttribute('aria-label', new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: d.zone || undefined }));
      face.setAttribute('role', 'img');
      body.querySelector('.ac-city').textContent = zoneName(d.zone) || 'Local time';
      body.querySelector('.ac-digital').textContent = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: d.zone || undefined });
      body.querySelector('.ac-day').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: d.zone || undefined });
    };
    info.hidden = w.size === '2x2' || w.size === '2x4' || w.size === '3x4';
    sync();
    // a sleeping laptop can leave the hands behind: set them again when the tab comes back
    const onVis = () => { if (!body.isConnected) return document.removeEventListener('visibilitychange', onVis); if (!document.hidden) sync(); };
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(() => { if (!body.isConnected) return clearInterval(t); if (!document.hidden && !info.hidden) sync(); }, 30000);
  },
  settings: (w) => [
    { label: 'Face', choice: [['ticks', 'Ticks'], ['numbers', 'Numbers'], ['minimal', 'Minimal']], get: () => w.data.face || 'ticks', set: (v) => { w.data.face = v; } },
    { label: 'Colour', choice: [['light', 'Light'], ['dark', 'Dark']], get: () => (w.data.light === false ? 'dark' : 'light'), set: (v) => { w.data.light = v === 'light'; } },
    { label: 'Second hand', get: () => w.data.seconds !== false, set: (v) => { w.data.seconds = v; } },
    { label: 'Time zone', hint: 'Leave empty for local time. Type a city, like Tokyo', custom: (box, changed) => {
      const inp = el('input', 'lw-in'); inp.type = 'text'; inp.placeholder = 'Local time'; inp.spellcheck = false;
      inp.value = w.data.zone ? zoneName(w.data.zone) : '';
      const zones = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return []; } })();
      const list = el('datalist'); list.id = 'acz-' + w.id;
      for (const z of zones) { const o = el('option'); o.value = zoneName(z); list.append(o); }
      inp.setAttribute('list', list.id);
      inp.addEventListener('change', () => {
        const v = inp.value.trim().toLowerCase();
        const z = !v ? '' : zones.find((x) => zoneName(x).toLowerCase() === v || x.toLowerCase() === v) || zones.find((x) => zoneName(x).toLowerCase().startsWith(v));
        if (z === undefined) { inp.value = w.data.zone ? zoneName(w.data.zone) : ''; return; }
        w.data.zone = z; inp.value = zoneName(z); changed();
      });
      box.append(inp, list);
    } },
  ],
};

export const calmWidgets = { sounds, breathe, quote, analog };
export const _test = { QUOTES, PATTERNS, partsIn };
