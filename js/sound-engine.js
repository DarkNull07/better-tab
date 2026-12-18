// Ambient sounds, made on the fly with Web Audio (no recordings to download).
// Runs in an offscreen document so the mix keeps playing while you browse; the Sounds widget
// (js/sounds.js) sends it the mix to play. Chrome closes this page by itself once it's silent.

let ctx = null, master = null;
const buffers = {};
const voices = new Map(); // id → { out, stop }
let state = { mix: {}, playing: false, volume: 0.8, endAt: 0 };
let endTimer = 0;

const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- noise ---------- */
// A few seconds of noise that loops without a seam (the end is cross-faded into the start).
function noiseBuffer(kind, seconds = 8) {
  if (buffers[kind]) return buffers[kind];
  const rate = ctx.sampleRate, n = Math.floor(rate * seconds), fade = Math.floor(rate * 0.5);
  const buf = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const tmp = new Float32Array(n + fade);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < tmp.length; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') tmp[i] = w * 0.35;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.09; b6 = w * 0.115926;
      } else { last = (last + 0.02 * w) / 1.02; tmp[i] = last * 3.2; } // brown
    }
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = tmp[i];
    for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = tmp[i] * k + tmp[n + i] * (1 - k); }
  }
  return (buffers[kind] = buf);
}
// Sparse little bursts: raindrops (many, tiny) or crackles (few, sharp). Loops too.
function burstBuffer(kind, seconds, perSecond, [minMs, maxMs]) {
  if (buffers[kind]) return buffers[kind];
  const rate = ctx.sampleRate, n = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const count = Math.round(seconds * perSecond);
    for (let k = 0; k < count; k++) {
      const at = Math.floor(Math.random() * n), len = Math.floor(rate * rand(minMs, maxMs) / 1000);
      const amp = Math.random() ** 2 * 0.9 + 0.1;
      for (let i = 0; i < len && at + i < n; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-5 * i / len);
    }
  }
  return (buffers[kind] = buf);
}
const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(ctx.currentTime, rand(0, buf.duration)); return s; };
const filter = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
/** A slow wobble added to an AudioParam (value ± depth at `rate` Hz). */
function wobble(param, rate, depth) {
  const o = ctx.createOscillator(); o.frequency.value = rate;
  const g = gain(depth);
  o.connect(g).connect(param); o.start(ctx.currentTime, rand(0, 10));
  return o;
}
const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };

/* ---------- the sounds ---------- */
// Each returns the nodes to stop and wires itself into `out`.
const SOUNDS = {
  rain(out) {
    const a = loop(noiseBuffer('pink'));
    chain(a, filter('highpass', 500), filter('lowpass', 8000), gain(0.55), out);
    const b = loop(burstBuffer('drops', 6, 70, [2, 9]));
    chain(b, filter('bandpass', 2600, 0.9), gain(0.35), out);
    return [a, b];
  },
  thunder(out) {
    // a far-off rumble every 15–45 seconds
    let t = 0, alive = true;
    const rumble = () => {
      if (!alive) return;
      const s = ctx.createBufferSource(); s.buffer = noiseBuffer('brown');
      const g = gain(0), now = ctx.currentTime, peak = rand(0.5, 1), dur = rand(4, 8);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(peak, now + rand(0.2, 0.8));
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      chain(s, filter('lowpass', rand(140, 260)), g, out);
      s.start(now, rand(0, 4)); s.stop(now + dur + 0.1);
      t = setTimeout(rumble, rand(15000, 45000));
    };
    t = setTimeout(rumble, rand(1500, 5000));
    return [{ stop() { alive = false; clearTimeout(t); } }];
  },
  ocean(out) {
    const s = loop(noiseBuffer('brown'));
    const lp = filter('lowpass', 700);
    const g = gain(0.5);
    const o1 = wobble(lp.frequency, 0.085, 450), o2 = wobble(g.gain, 0.085, 0.42);
    chain(s, lp, g, out);
    const f = loop(noiseBuffer('pink'));
    const fg = gain(0.08);
    const o3 = wobble(fg.gain, 0.085, 0.07);
    chain(f, filter('highpass', 2500), fg, out);
    return [s, f, o1, o2, o3];
  },
  wind(out) {
    const s = loop(noiseBuffer('pink'));
    const bp = filter('bandpass', 520, 0.9);
    const g = gain(0.7);
    const o = [wobble(bp.frequency, 0.05, 280), wobble(bp.frequency, 0.17, 90), wobble(g.gain, 0.11, 0.3)];
    chain(s, bp, g, out);
    return [s, ...o];
  },
  fire(out) {
    const s = loop(noiseBuffer('brown'));
    chain(s, filter('lowpass', 420), gain(0.6), out);
    const c = loop(burstBuffer('crackle', 9, 5, [1, 6]));
    chain(c, filter('highpass', 1400), gain(1.1), out);
    const p = loop(burstBuffer('pops', 11, 1.2, [8, 30]));
    chain(p, filter('bandpass', 700, 1.2), gain(0.9), out);
    return [s, c, p];
  },
  stream(out) {
    const s = loop(noiseBuffer('pink'));
    chain(s, filter('bandpass', 1300, 0.45), gain(0.55), out);
    const b = loop(noiseBuffer('white'));
    const bp = filter('bandpass', 3800, 2.2);
    const o = [wobble(bp.frequency, 7.3, 1400), wobble(bp.frequency, 3.1, 700)];
    chain(b, bp, gain(0.12), out);
    return [s, b, ...o];
  },
  birds(out) {
    // little chirps now and then, from the left and the right
    let t = 0, alive = true;
    const call = () => {
      if (!alive) return;
      const pan = ctx.createStereoPanner(); pan.pan.value = rand(-0.8, 0.8);
      pan.connect(out);
      let at = ctx.currentTime + 0.05;
      const base = rand(2400, 4800), n = Math.floor(rand(2, 7)), up = Math.random() < 0.5;
      for (let i = 0; i < n; i++) {
        const o = ctx.createOscillator(), g = gain(0), len = rand(0.05, 0.13);
        o.type = 'sine';
        o.frequency.setValueAtTime(base * (up ? 0.85 : 1.15), at);
        o.frequency.exponentialRampToValueAtTime(base * (up ? 1.2 : 0.8), at + len);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(rand(0.05, 0.12), at + len * 0.3);
        g.gain.linearRampToValueAtTime(0, at + len);
        o.connect(g).connect(pan);
        o.start(at); o.stop(at + len + 0.02);
        at += len + rand(0.03, 0.12);
      }
      t = setTimeout(call, rand(1200, 6500));
    };
    t = setTimeout(call, 400);
    return [{ stop() { alive = false; clearTimeout(t); } }];
  },
  white(out) { const s = loop(noiseBuffer('white')); chain(s, filter('lowpass', 9000), gain(0.6), out); return [s]; },
  pink(out) { const s = loop(noiseBuffer('pink')); chain(s, gain(0.9), out); return [s]; },
  brown(out) { const s = loop(noiseBuffer('brown')); chain(s, gain(0.9), out); return [s]; },
};

/* ---------- mixing ---------- */
function ensureCtx() {
  if (ctx) return;
  ctx = new AudioContext({ latencyHint: 'playback' });
  master = gain(0);
  master.connect(ctx.destination);
}
const curve = (v) => Math.max(0, Math.min(1, v)) ** 2; // a slider that feels even
function setVoice(id, vol) {
  let v = voices.get(id);
  if (vol > 0 && !v && SOUNDS[id]) {
    const out = gain(0);
    out.connect(master);
    v = { out, nodes: SOUNDS[id](out) };
    voices.set(id, v);
  }
  if (!v) return;
  const now = ctx.currentTime;
  v.out.gain.cancelScheduledValues(now);
  v.out.gain.setTargetAtTime(curve(vol), now, 0.25);
  clearTimeout(v.stopT);
  if (vol <= 0) {
    v.stopT = setTimeout(() => {
      for (const n of v.nodes) { try { n.stop(); } catch { /* already stopped */ } }
      v.out.disconnect();
      voices.delete(id);
    }, 1500);
  }
}
async function apply(next) {
  state = { ...state, ...next };
  ensureCtx();
  for (const id of Object.keys(SOUNDS)) setVoice(id, state.playing ? (state.mix[id] || 0) : (voices.has(id) ? state.mix[id] || 0 : 0));
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  if (state.playing) {
    if (ctx.state !== 'running') await ctx.resume();
    master.gain.setTargetAtTime(curve(state.volume ?? 0.8), now, 0.35);
  } else {
    master.gain.setTargetAtTime(0, now, 0.2);
    setTimeout(() => { if (!state.playing) ctx.suspend(); }, 1200);
  }
  clearTimeout(endTimer);
  if (state.playing && state.endAt) endTimer = setTimeout(sleep, Math.max(0, state.endAt - Date.now()));
}
// The sleep timer: fade out over ten seconds, then stop and tell any open tab.
function sleep() {
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0, now + 10);
  setTimeout(() => {
    state = { ...state, playing: false, endAt: 0 };
    apply({});
    chrome.runtime.sendMessage({ target: 'sounds-ui', state }).catch(() => {});
  }, 10200);
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.target !== 'sounds') return;
  if (msg.cmd === 'apply') apply(msg.state).then(() => reply({ ok: true, state }), (e) => reply({ ok: false, error: String(e) }));
  else if (msg.cmd === 'get') reply({ ok: true, state, running: ctx?.state === 'running', voices: [...voices.keys()] });
  return true;
});
