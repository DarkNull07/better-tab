// Shared setup for the browser tests: a fresh Chrome profile with BetterTab loaded, the real
// network shut off (so a test never depends on a website), and canned answers for the few
// services the tests use. Set HEADED=1 to watch it.
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const EXT = path.resolve(__dirname, '..');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const RSS = (n = 5) => `<?xml version="1.0"?><rss version="2.0"><channel><title>Hacker News: Front Page</title>${
  Array.from({ length: n }, (_, i) => `<item><title>Headline ${i + 1}</title><link>https://example.com/${i + 1}</link><pubDate>${new Date(Date.now() - (i + 1) * 3600e3).toUTCString()}</pubDate></item>`).join('')
}</channel></rss>`;

/** Opens a new tab with BetterTab. Closes everything when the test file ends. */
async function openNewTab(t, { width = 1440, height = 900 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bettertab-'));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: !process.env.HEADED,
    channel: 'chromium',
    // No real network at all: Chrome's own preconnects included. Pages and services the tests
    // use are answered by the routes below, which come before any of this.
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'],
    viewport: { width, height },
    permissions: ['geolocation'],
    geolocation: { latitude: 12.97, longitude: 77.59 }, // a fixed spot, so Chrome doesn't ask its location service
  });
  t.after(async () => { await ctx.close().catch(() => {}); fs.rmSync(dir, { recursive: true, force: true }); });

  // Routes run newest first: the catch-all goes in first so the ones below win.
  await ctx.route(/^https?:\/\//, (r) => r.abort());
  await ctx.route('https://suggestqueries.google.com/**', (r) => {
    const q = new URL(r.request().url()).searchParams.get('q');
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([q, [q + ' recipe', q + ' near me', q + ' meaning', 'best ' + q]]) });
  });
  await ctx.route('https://open.er-api.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: 'success', rates: { USD: 1, INR: 83.2, EUR: 0.92, GBP: 0.79 } }) }));
  await ctx.route('https://hnrss.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/rss+xml', body: RSS() }));
  await ctx.route('https://example.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: `<title>Example ${r.request().url().split('/').pop()}</title>hi` }));

  await wait(800); // the extension starts
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|Network location provider/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto('chrome://newtab/');
  await ready(page);

  const tab = {
    ctx, page, errors,
    /** No uncaught errors so far. */
    noErrors() { assert.deepEqual(errors, [], 'errors on the page'); },
    /** Reload and wait for the page to settle. */
    async reload() { await page.reload(); await ready(page); },
    /** Waits until the page has finished saving (the state stops changing). */
    async settle() {
      const read = () => page.evaluate(async () => JSON.stringify((await chrome.storage.local.get('state')).state));
      let last = await read();
      for (let i = 0; i < 20; i++) {
        await wait(250);
        const now = await read();
        if (now === last) return;
        last = now;
      }
    },
    /** The saved state, and the mode that's showing. */
    async state() {
      const state = await page.evaluate(async () => (await chrome.storage.local.get('state')).state);
      return { state, profile: state.profiles.find((p) => p.id === state.activeProfile) };
    },
    /** Change the saved state with fn(state, profile), save it, and reload. */
    async editState(fn) {
      await tab.settle();
      const { state, profile } = await tab.state();
      await fn(state, profile);
      await page.evaluate(async (s) => { await chrome.storage.local.set({ state: s }); }, state);
      await tab.reload();
    },
    /** Add a widget the way a person would: ⌘K, "Add widget: <name>", Enter. */
    async addWidget(name) {
      await page.keyboard.press('Control+k');
      await page.locator('dialog.cmdk[open]').waitFor();
      await page.keyboard.type('Add widget: ' + name);
      await page.locator('.cmdk-row.sel', { hasText: name }).waitFor();
      await page.keyboard.press('Enter');
      await page.locator('dialog.cmdk[open]').waitFor({ state: 'detached' }).catch(() => {});
      await wait(500);
    },
  };
  return tab;
}

async function ready(page) {
  await page.locator('.sr-input').waitFor({ state: 'attached' });
  await page.locator('#dock .tile').first().waitFor();
  await wait(900); // entrance animations, the clock's reveal
}

/** Waits until fn() returns something truthy (or throws after `timeout` ms), and returns it. */
async function until(fn, { timeout = 6000, what = 'condition' } = {}) {
  const end = Date.now() + timeout;
  let last;
  for (;;) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e; }
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what} (last: ${last instanceof Error ? last.message : JSON.stringify(last)})`);
    await wait(100);
  }
}

module.exports = { openNewTab, wait, until, EXT, RSS };
