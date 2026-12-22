// The parts that need no browser: maths, units, currency, bangs and web addresses.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', 'js', f)));

test('maths and percentages', async () => {
  const { calc, answer } = await load('calc.js');
  assert.equal(calc('2+2').value, 4);
  assert.equal(calc('2^10').value, 1024);
  assert.equal(answer('15% of 80').text, '12');
  assert.equal(answer('12% of 80').text, '9.6');
});

test('unit conversions', async () => {
  const { calc } = await load('calc.js');
  assert.ok(Math.abs(calc('5 km to mi').value - 3.10686) < 1e-4);
  assert.ok(Math.abs(calc('98.6 f to c').value - 37) < 1e-9);
  assert.ok(Math.abs(calc('10 acres to ha').value - 4.0468564224) < 1e-9);
});

test('currency waits for rates, then converts', async () => {
  const { answer, _setRates } = await load('calc.js');
  assert.ok(answer('$20 to inr').pending, 'asks for rates first');
  _setRates({ at: Date.now(), rates: { USD: 1, INR: 83.2, EUR: 0.92 } });
  assert.equal(answer('$20 to inr').text, '1,664 INR');
  assert.equal(answer('€20 in $').text, '21.74 USD');
});

test('things that only look like maths are left alone', async () => {
  const { answer } = await load('calc.js');
  for (const q of ['iphone 15', '2024', 'covid 19', '+91 98765 43210', '2026-12-22', 'node.js']) assert.equal(answer(q), null, q);
});

test('bangs, at the start or the end', async () => {
  const { parseBang } = await load('search.js');
  assert.deepEqual([parseBang('!yt lofi beats').engine.id, parseBang('!yt lofi beats').q], ['youtube', 'lofi beats']);
  assert.equal(parseBang('cats !w').engine.id, 'wikipedia');
  assert.equal(parseBang('cats !w').q, 'cats');
  assert.equal(parseBang('!yt'), null, 'still being typed');
  assert.equal(parseBang('!nope hello'), null, 'not a bang');
});

test('web addresses open; words with dots search', async () => {
  const { asUrl } = await load('search.js');
  assert.equal(asUrl('github.com/DarkNull07'), 'https://github.com/DarkNull07');
  assert.equal(asUrl('localhost:3000'), 'http://localhost:3000');
  assert.equal(asUrl('chrome://extensions'), 'chrome://extensions');
  assert.equal(asUrl('node.js'), null);
  assert.equal(asUrl('two words.com'), null);
});
