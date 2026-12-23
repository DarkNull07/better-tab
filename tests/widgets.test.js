// Widgets: every one draws at every size it offers, and the ones with moving parts work.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openNewTab, until } = require('./helpers');

const SIZES = ['2x2', '2x4', '3x4', '4x2', '4x3', '4x4'];

test('widgets', async (t) => {
  const tab = await openNewTab(t, { width: 1920, height: 1080 });
  const { page, ctx } = tab;
  const types = await page.evaluate(async () => {
    const { WIDGET_TYPES } = await import('/js/widgets.js');
    return Object.entries(WIDGET_TYPES).filter(([, v]) => !v.hidden)
      .map(([type, v]) => ({ type, sizes: v.sizes?.length ? v.sizes : [v.size || '2x2'], data: v.create?.() ?? {} }));
  });
  const clear = () => tab.editState((state, p) => { p.widgets = []; });

  await t.test(`all ${types.length} widgets draw at every size they offer`, async () => {
    for (const size of SIZES) {
      const these = types.filter((x) => x.sizes.includes(size));
      await tab.editState((state, p) => {
        p.widgets = these.map((x) => ({ id: `w_${x.type}_${size}`, type: x.type, dock: 'free', sz: 2, size, showName: false, data: structuredClone(x.data) }));
      });
      const drawn = await page.evaluate(() => [...document.querySelectorAll('.widget')].map((el) => {
        const r = el.getBoundingClientRect();
        return { cls: el.className, w: r.width, h: r.height, empty: !el.textContent.trim() && !el.querySelector('svg, img, canvas, input, button') };
      }));
      for (const { type } of these) {
        const d = drawn.find((x) => x.cls.includes(`type-${type} `) || x.cls.endsWith(`type-${type}`) || x.cls.includes(`type-${type} `));
        const el = drawn.find((x) => new RegExp(`\\btype-${type}\\b`).test(x.cls) && new RegExp(`\\bsize-${size}\\b`).test(x.cls));
        assert.ok(el, `${type} at ${size} isn't on the page`);
        assert.ok(el.w > 60 && el.h > 60, `${type} at ${size} has no size (${el.w}×${el.h})`);
        assert.ok(!el.empty, `${type} at ${size} is empty`);
        void d;
      }
      tab.noErrors();
    }
    await clear();
  });

  await t.test('Calculator: added from the palette, with units and currency', async () => {
    await tab.addWidget('Calculator');
    await page.fill('.calc-in', '10 acres to ha');
    await until(async () => /4\.04/.test(await page.textContent('.calc-out')), { what: 'the area answer' });
    await page.fill('.calc-in', '$20 to inr');
    await until(async () => /1,664/.test(await page.textContent('.calc-out')), { what: 'the currency answer' });
    await page.press('.calc-in', 'Enter');
    await until(async () => (await page.locator('.calc-hist li').count()) === 1, { what: 'history' });
    await clear();
  });

  await t.test('Feeds: headlines from a feed', async () => {
    await tab.addWidget('Feeds');
    await until(async () => (await page.locator('.rss-item').count()) === 5, { what: 'five headlines' });
    assert.equal(await page.locator('.rss-t').first().textContent(), 'Headline 1');
    await clear();
  });

  await t.test('Saved tabs: saves the open tabs as a group and closes them', async () => {
    await tab.addWidget('Saved tabs');
    for (const p of ['a', 'b']) await (await ctx.newPage()).goto('https://example.com/' + p);
    await page.bringToFront();
    const before = ctx.pages().length;
    await page.click('.st-save');
    await until(() => ctx.pages().length === before - 2, { what: 'the two tabs to close' });
    await until(async () => (await page.locator('.st-group').count()) === 1, { what: 'one saved group' });
    assert.equal(await page.locator('.st-gn').first().textContent(), '2');
    await clear();
  });

  await t.test('Sounds: plays in the background; mixes from its settings', async () => {
    await tab.addWidget('Sounds');
    const player = () => page.evaluate(() => chrome.runtime.sendMessage({ target: 'sounds', cmd: 'get' }).catch(() => null));
    await page.locator('.snd-cell[data-id="rain"] .snd-tile').click();
    const on = await until(async () => { const r = await player(); return r?.running && r; }, { what: 'the player' });
    assert.deepEqual(on.state.mix, { rain: 0.5 });
    assert.equal(await page.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length), 1);
    await page.locator('.widget.type-sounds .lw-title').click({ button: 'right' });
    await page.locator('[role=menuitem]', { hasText: /^Settings$/ }).click();
    await page.locator('.w-menu .w-chip', { hasText: 'Seaside' }).click();
    await until(async () => (await player())?.state.mix.ocean > 0, { what: 'the Seaside mix' });
    await page.keyboard.press('Escape');
    await page.click('.snd-play');
    await until(async () => (await player())?.state.playing === false, { what: 'pause' });
    await clear();
  });

  await t.test('App folder: Open all opens every app in it', async () => {
    await tab.addWidget('App folder');
    const folder = page.locator('.widget.type-folder');
    await folder.locator('.fd-add').click();
    const rows = page.locator('.fd-pick-row');
    await rows.first().waitFor();
    await rows.nth(0).click(); await rows.nth(1).click();
    await page.keyboard.press('Escape');
    await until(async () => (await folder.locator('[data-id]').count()) >= 2, { what: 'two apps in the folder' }).catch(() => {});
    const box = await folder.boundingBox();
    await page.mouse.click(box.x + 10, box.y + box.height - 8, { button: 'right' });
    const before = ctx.pages().length;
    await page.locator('[data-act="open-all"]').click();
    await until(() => ctx.pages().length === before + 2, { what: 'two new tabs' });
    await clear();
  });

  await t.test('Gmail accounts: the app launcher opens each account in Drive, Docs and the rest', async () => {
    await page.evaluate(async () => chrome.storage.local.set({ 'gacc:list': [{ email: 'one@gmail.com', index: 0, unread: 3 }, { email: 'two@example.org', index: 1, unread: 0 }], 'gacc:at': Date.now() }));
    await tab.editState((state, p) => { p.widgets = [{ id: 'w_gm', type: 'gaccounts', dock: 'free', sz: 2, size: '2x4', showName: false, data: { open: 'gmail', hidden: [], showDomain: true, display: 'open', grow: false } }]; });
    const gm = page.locator('.widget.type-gaccounts');
    await until(async () => (await gm.locator('.gm-row').count()) === 2, { what: 'two accounts' });
    assert.equal(await gm.locator('.gm-row').nth(1).getAttribute('href'), 'https://mail.google.com/mail/u/1/#inbox');
    await gm.locator('.gm-apps').click();
    await gm.locator('.gm-launch:not([hidden])').waitFor();
    assert.ok((await gm.locator('.gm-app').allTextContents()).join(',').startsWith('Gmail,Drive,Docs,Sheets,Slides'));
    if (process.env.SHOTS) await gm.screenshot({ path: process.env.SHOTS + '/gm-launch.png' });
    await gm.locator('.gm-app', { hasText: 'Docs' }).click();
    await gm.locator('.gm-launch').waitFor({ state: 'hidden' });
    assert.equal(await gm.locator('.gm-title').textContent(), 'Docs');
    assert.equal(await gm.locator('.gm-row').nth(1).getAttribute('href'), 'https://docs.google.com/document/u/1/');
    assert.equal(await gm.locator('.gm-unread').count(), 0, 'unread counts are for Gmail only');
    if (process.env.SHOTS) await gm.screenshot({ path: process.env.SHOTS + '/gm-docs.png' });
    // Escape closes the launcher; a new tab is back to Gmail
    await gm.locator('.gm-apps').click();
    await page.keyboard.press('Escape');
    await gm.locator('.gm-launch').waitFor({ state: 'hidden' });
    await tab.reload();
    assert.equal(await gm.locator('.gm-title').textContent(), 'Gmail');
    await clear();
  });

  tab.noErrors();
});
