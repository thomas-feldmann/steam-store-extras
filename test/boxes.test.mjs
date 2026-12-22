import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { remember } from '../src/cache.mjs';
import { expand, load } from '../src/config.mjs';
import * as jobs from '../src/jobs.mjs';
import * as linux from '../src/linux.mjs';
import * as prices from '../src/prices.mjs';

const text = (box) => box.lines.map((line) => line.map((part) => part.text).join(' ')).join('\n');
const price = (amount, currency = 'EUR') => ({ amount, amountInt: Math.round(amount * 100), currency });

test('studio names', () => {
  for (const [a, b] of [['Ubisoft Montreal', 'Ubisoft'], ['CD PROJEKT RED', 'CD Projekt Red S.A.'], ['Larian Studios', 'Larian'], ['DON’T NOD', "Don't Nod"], ['Electronic Arts', 'Electronic Arts Inc.']]) {
    assert.ok(jobs.sameStudio(a, b), `${a} = ${b}`);
    assert.ok(jobs.sameStudio(b, a), `${b} = ${a}`);
  }
  for (const [a, b] of [['Blue Byte', 'Blue Moon Studios'], ['Team Cherry', 'Team17'], ['Studio Games', 'Games'], ['Red Hook Studios', 'Red Barrels'], ['2K', '2K Games Czech'], ['Epic Games', 'Epic Systems'], ['', 'Valve']]) {
    assert.ok(!jobs.sameStudio(a, b), `${a} != ${b}`);
  }
});

test('jobs: only fitting ones, best first, with the owner of a studio', () => {
  const all = [{ company: 'Example Arts', title: 'B', stars: 3, url: 'https://example.com/b' }, { company: 'Example Arts', title: 'A', stars: 5, url: 'https://example.com/a', status: 'applied', location: 'Remote' },
    { company: 'Example Arts', title: 'Low', stars: 1 }, { company: 'Example Arts', title: 'Hidden', stars: 5, status: 'hidden' }, { company: 'Other', title: 'C', stars: 5 }];
  const found = jobs.select(all, ['Paper Boat'], { 'Paper Boat': 'Example Arts' }, 3);
  assert.deepEqual(found.map((job) => job.title), ['A', 'B']);
  assert.match(text(jobs.describe(found, ['Paper Boat'], 'en')), /^2 jobs that fit you at Example Arts\n★★★★★ A Remote applied\n★★★☆☆ B$/);
  assert.equal(text(jobs.describe([], ['Paper Boat'], 'de')), 'Keine passende Stelle bei Paper Boat gefunden.');
});

test('jobs from a file', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'extras-')), 'jobs.json');
  fs.writeFileSync(file, JSON.stringify({ jobs: [{ company: 'Paper Boat Games', title: 'Linux Admin', shown_stars: 4, stars: 1 }] }));
  const box = await jobs.create({ source: file, minStars: 3, aliases: {} }).box({ studios: ['Paper Boat Games'], language: 'en' });
  assert.match(text(box), /1 job that fits/);
});

test('prices: excluded shops and other currencies do not count', () => {
  const since = '2026-01-01T00:00:00Z';
  const deal = (shop, amount, more) => ({ shop: { name: shop }, price: price(amount), cut: 50, url: 'https://example.com', ...more });
  const data = prices.summary({ slug: 'x' }, { deals: [deal('B', 9), deal('Bad', 1), deal('A', 5)] },
    { current: deal('A', 5), lowest: deal('A', 4, { timestamp: '2025-05-05T00:00:00Z' }), bundled: 1 },
    [{ shop: { name: 'A' }, deal: { price: price(4.5) } }, { shop: { name: 'A' }, deal: { price: price(2, 'USD') } }, { shop: { name: 'Bad' }, deal: { price: price(1) } }],
    since, (entry) => entry && entry.shop.name !== 'Bad');
  assert.equal(data.yearLow.amount, 4.5);
  assert.deepEqual(data.deals.map((entry) => entry.shop.name), ['A', 'B']);
  assert.match(text(prices.describe(data, 'en')), /Best price now: €5.00 −50% at A\nLowest price ever: €4.00 at A, 05\/05\/2025\nLowest price in 12 months: €4.50/);
  const free = { current: deal('Steam', 0), lowest: deal('A', 4, { timestamp: since }) };
  assert.equal(text(prices.describe(prices.summary({ slug: 'x' }, {}, free, [], since), 'en')), 'Free at Steam');
  assert.equal(text(prices.describe(null, 'en')), 'Not listed at IsThereAnyDeal.');
});

test('linux', () => {
  assert.match(text(linux.describe('1', { total: 1234, tier: 'gold', score: 0.71, trendingTier: 'platinum' }, 'de')), /Gold · 1\.234 Berichte\nBewertung: 71 %\nAktueller Trend: Platin/);
  assert.equal(text(linux.describe('1', null, 'fr')), 'No reports yet.');
});

test('answers are shared, errors are not remembered', async () => {
  let calls = 0;
  const ask = remember(1, async () => { if (++calls === 1) throw new Error('no'); return calls; });
  await assert.rejects(ask('a'));
  assert.deepEqual(await Promise.all([ask('a'), ask('a')]), [2, 2]);
});

test('configuration', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'extras-')), 'config.json');
  assert.equal(load(file).prices.country, 'DE');
  fs.writeFileSync(file, '{"prices": {"country": "US"}}');
  assert.deepEqual([load(file).prices.country, load(file).prices.enabled], ['US', true]);
  fs.writeFileSync(file, '{"price": {}}');
  assert.throws(() => load(file), /unknown setting price/);
});

test('the home folder in paths, on Windows too', () => {
  assert.equal(expand('~/a.json'), `${os.homedir()}/a.json`);
  assert.equal(expand('~\\.config\\a.json'), `${os.homedir()}\\.config\\a.json`);
  assert.equal(expand('~other/a.json'), '~other/a.json');
});
