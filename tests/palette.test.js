// The command palette (⌘/Ctrl+K): actions, answers and apps.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openNewTab, until } = require('./helpers');

test('command palette', async (t) => {
  const tab = await openNewTab(t);
  const { page } = tab;
  const open = async () => { await page.keyboard.press('Control+k'); await page.locator('dialog.cmdk[open]').waitFor(); };
  const close = async () => { await page.keyboard.press('Escape'); await page.locator('dialog.cmdk[open]').waitFor({ state: 'detached' }); };
  const rows = () => page.locator('.cmdk-row').allTextContents();

  await t.test('opens with actions', async () => {
    await open();
    assert.ok((await rows()).length > 3);
    await close();
  });

  await t.test('an action opens that part of Settings', async () => {
    await open();
    await page.keyboard.type('wallp');
    await until(async () => (await rows()).some((r) => /wallpaper/i.test(r)), { what: 'the wallpaper action' });
    await page.keyboard.press('Enter');
    await page.locator('#settingsDialog[open]').waitFor();
    await page.locator('.s-section[data-id="wallpaper"].open').waitFor();
    await page.locator('#settingsDialog.in').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#settingsDialog[open]').waitFor({ state: 'detached' });
  });

  await t.test('answers maths', async () => {
    await open();
    await page.keyboard.type('15% of 80');
    await until(async () => (await rows()).some((r) => /^12(?!\d)/.test(r)), { what: 'the answer row' });
    await close();
  });

  await t.test('finds your apps', async () => {
    const { profile } = await tab.state();
    const name = profile.apps[0]?.name;
    assert.ok(name, 'the first mode has an app');
    await open();
    await page.keyboard.type(name.slice(0, 4));
    await until(async () => (await rows()).some((r) => r.includes(name)), { what: name });
    await close();
  });

  tab.noErrors();
});
