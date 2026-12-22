// Apps on the widget grid: drag one off the bar, it stays there, and it can go back.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openNewTab, until, wait } = require('./helpers');

test('apps on the grid', async (t) => {
  const tab = await openNewTab(t);
  const { page } = tab;
  const tiles = page.locator('#dock .tile[data-id]');
  const bar = async () => tiles.evaluateAll((ts) => ts.map((x) => x.getAttribute('aria-label')));
  const onGrid = () => page.locator('.widget.type-app .wa-name').allTextContents();
  // Like a person: press, move, and let go once the drop spot lights up.
  const drag = async (from, to, lit) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 60, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await until(() => page.evaluate((sel) => !!document.querySelector(sel), lit), { what: `${lit} to light up`, timeout: 4000 });
    await page.mouse.up();
    await wait(300);
  };
  // Where to press: once it has stopped moving (the bar animates apps in and out).
  const centre = async (loc) => {
    await loc.hover({ trial: true });
    const b = await loc.boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const first = (await bar())[1];
  const tile = () => page.locator(`#dock .tile[data-id][aria-label="${first}"]`);

  // Drag it to an empty spot on the grid; it leaves the bar.
  const toGrid = async () => {
    await page.locator('.menu:not([hidden])').waitFor({ state: 'detached' }).catch(() => {});
    await drag(await centre(tile()), { x: 300, y: 300 }, '.w-slot.on');
    await until(async () => (await onGrid()).includes(first) && !(await bar()).includes(first), { what: `${first} on the grid, off the bar` });
  };

  await t.test('dragging an app onto the grid moves it off the bar', async () => {
    await toGrid();
    assert.deepEqual(await onGrid(), [first]);
  });

  await t.test('it stays there after a reload', async () => {
    await tab.reload();
    assert.deepEqual(await onGrid(), [first]);
    assert.ok(!(await bar()).includes(first));
  });

  await t.test('dragging it back onto the bar returns it', async () => {
    await drag(await centre(page.locator('.widget.type-app').first()), await centre(page.locator('#dock')), '#dock.drop-home');
    await until(async () => (await bar()).includes(first), { what: 'the app back on the bar' });
    assert.deepEqual(await onGrid(), []);
  });

  await t.test('right-click → Move back to the bar', async () => {
    await toGrid();
    await page.locator('.widget.type-app').first().click({ button: 'right' });
    await page.locator('.menu:not([hidden]) button', { hasText: 'Move back to the bar' }).click();
    await until(async () => (await onGrid()).length === 0 && (await bar()).includes(first), { what: 'the app back on the bar' });
  });

  await t.test('hiding widgets puts grid apps back on the bar for the moment', async () => {
    await toGrid();
    await page.click('#widgetsBtn');
    await until(async () => (await bar()).includes(first), { what: 'the app on the bar' });
    await page.click('#widgetsBtn');
    await until(async () => !(await bar()).includes(first), { what: 'the app back on the grid' });
  });

  tab.noErrors();
});
