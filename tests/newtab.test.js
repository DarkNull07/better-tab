// The new tab itself: it opens cleanly, remembers the wallpaper's look, Focus mode, shortcuts, custom CSS.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openNewTab, until } = require('./helpers');

test('new tab', async (t) => {
  const tab = await openNewTab(t);
  const { page } = tab;

  await t.test('opens with the clock, search and apps, and no errors', async () => {
    assert.match(await page.textContent('.time'), /\d/);
    assert.ok(await page.locator('.sr-input').isVisible());
    assert.ok(await page.locator('#dock .tile[data-id]').count() > 0);
    tab.noErrors();
  });

  await t.test("remembers the wallpaper's clock colours, so the next tab needn't work them out", async () => {
    const look = await until(() => page.evaluate(async () => (await chrome.storage.local.get('cache:wall-look'))['cache:wall-look']), { what: 'the saved look' });
    const palette = Object.entries(look).find(([k]) => k.endsWith('|palette'))?.[1].palette;
    assert.equal(palette?.length, 5);
    for (const c of palette) assert.match(c, /^#[0-9a-f]{6}$/);
    assert.ok(Object.keys(look).some((k) => /\|\d+\.\d\d$/.test(k)), 'brightness for this window shape');
  });

  await t.test('Focus mode leaves just the picture and the time', async () => {
    await page.click('#focusBtn');
    await until(() => page.evaluate(() => document.body.classList.contains('focus-mode') && getComputedStyle(document.querySelector('#dock')).visibility === 'hidden'), { what: 'focus on' });
    await page.click('#focusBtn');
    await until(() => page.evaluate(() => !document.body.classList.contains('focus-mode') && getComputedStyle(document.querySelector('#dock')).visibility === 'visible'), { what: 'focus off' });
  });

  await t.test('? shows every keyboard shortcut', async () => {
    await page.mouse.click(700, 120);
    await page.keyboard.press('?');
    await page.locator('dialog.keys-sheet[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('dialog.keys-sheet[open]').waitFor({ state: 'detached' });
  });

  await t.test('custom CSS is applied', async () => {
    await tab.editState((state) => { state.settings.customCss = '.clock { color: rgb(255, 0, 0) !important; }'; });
    await until(() => page.evaluate(() => getComputedStyle(document.querySelector('.clock')).color === 'rgb(255, 0, 0)'), { what: 'the red clock' });
    await tab.editState((state) => { state.settings.customCss = ''; });
  });

  await t.test('night mode', async () => {
    await page.click('#nightBtn');
    await until(() => page.evaluate(() => document.body.classList.contains('night')), { what: 'night on' });
    await page.click('#nightBtn');
    await until(() => page.evaluate(() => !document.body.classList.contains('night')), { what: 'night off' });
  });

  tab.noErrors();
});
