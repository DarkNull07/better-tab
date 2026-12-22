// The search bar: type anywhere, suggestions, answers, bangs and web addresses.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openNewTab, until } = require('./helpers');

test('search', async (t) => {
  const tab = await openNewTab(t);
  const { page } = tab;
  const hint = () => page.textContent('.sr-hint-inner');
  const type = async (text) => { await page.fill('.sr-input', text); };

  await t.test('typing anywhere on the page starts a search, with suggestions', async () => {
    await page.mouse.click(700, 150);
    await page.keyboard.type('pasta');
    assert.equal(await page.inputValue('.sr-input'), 'pasta');
    const rows = await until(async () => { const r = await page.locator('.sr-row').allTextContents(); return r.length && r; }, { what: 'suggestions' });
    assert.ok(rows.includes('pasta recipe'), rows.join(', '));
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.textContent('.sr-row.sel'), 'pasta recipe');
    assert.match(await hint(), /pasta recipe/);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  });

  await t.test('maths and currency are answered in the bar', async () => {
    await type('15% of 80');
    await until(async () => /12/.test(await page.textContent('.sr-answer')), { what: 'the answer' });
    assert.match(await hint(), /copy/i);
    await type('$20 to inr');
    await until(async () => /1,664 INR/.test(await page.textContent('.sr-answer')), { what: 'the currency answer' });
  });

  await t.test('bangs: a list while typing, Tab to finish one', async () => {
    await type('!y');
    const rows = await until(async () => { const r = await page.locator('.sr-row').allTextContents(); return r.length && r; }, { what: 'the bang list' });
    assert.ok(rows.some((r) => r.startsWith('!yt')), rows.join(', '));
    await page.keyboard.press('Tab');
    assert.equal(await page.inputValue('.sr-input'), '!y ');
    await page.keyboard.type('lofi');
    await until(() => page.evaluate(() => document.querySelector('.search').classList.contains('banged')), { what: 'the bang to show' });
  });

  await t.test('a web address opens; node.js still searches', async () => {
    await type('github.com/DarkNull07');
    await until(async () => /open github\.com\/DarkNull07/i.test(await hint()), { what: 'the open hint' });
    await type('node.js');
    await until(async () => /search/i.test(await hint()) && !/open/i.test(await hint()), { what: 'the search hint' });
  });

  await t.test('Enter on "cats !w" searches Wikipedia', async () => {
    await page.route('https://en.wikipedia.org/**', (r) => r.fulfill({ status: 200, body: 'wiki' }));
    await type('cats !w');
    await Promise.all([page.waitForURL(/wikipedia\.org.*cats/), page.keyboard.press('Enter')]);
  });

  tab.noErrors();
});
