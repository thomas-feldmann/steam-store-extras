#!/usr/bin/env node
import { load } from './config.mjs';
import * as steam from './steam.mjs';
import * as prices from './prices.mjs';
import * as linux from './linux.mjs';
import * as jobs from './jobs.mjs';

const STORE = /^https:\/\/store\.steampowered\.com\/(app|sub|bundle)\/(\d+)/;
const log = (...text) => console.log(new Date().toLocaleTimeString('en-GB'), ...text);

const config = load(process.argv[2]);
const boxes = [];
for (const [name, module] of Object.entries({ prices, linux, jobs })) {
  if (!config[name].enabled) continue;
  try {
    boxes.push({ name, ...module.create(config[name]) });
  } catch (e) {
    log(`${name} is off: ${e.message}`);
  }
}
if (!boxes.length) {
  log('Nothing to show. Please check the configuration.');
  process.exit(1);
}

const done = new Map(); // Page → address that already has its boxes
const busy = new Set();
let reachable = null;

async function fill(page, kind, id) {
  const game = await steam.run(page, steam.inspect);
  if (!game) return log(`${kind}/${id}: no place for the boxes`);
  const language = (config.language === 'auto' ? game.language : config.language).slice(0, 2);
  await Promise.all(boxes.filter((box) => box.kinds.includes(kind)).map(async (box) => {
    try {
      const content = await box.box({ kind, id, page: `${kind}/${id}`, studios: game.studios, language });
      if (content) await steam.run(page, steam.draw, content, box.order);
    } catch (e) {
      log(`${kind}/${id}: ${box.name}: ${e.message}`);
    }
  }));
  log(`${kind}/${id}: done`);
}

async function look(page) {
  const [, kind, id] = STORE.exec(page.url) || [];
  if (!kind || busy.has(page.id)) return;
  busy.add(page.id);
  try {
    // After a reload the address is the same, but the boxes are gone.
    if (done.get(page.id) === page.url && await steam.run(page, steam.present)) return;
    const again = done.get(page.id) === page.url;
    done.set(page.id, page.url);
    if (!again || !(await steam.run(page, () => !document.querySelector('#game_area_purchase, .game_area_purchase_game')))) await fill(page, kind, id);
  } catch (e) {
    done.delete(page.id);
    log(`${kind}/${id}: ${e.message}`);
  } finally {
    busy.delete(page.id);
  }
}

async function round() {
  try {
    const pages = await steam.pages(config.devtools);
    if (reachable !== true) log('Connected to Steam');
    reachable = true;
    for (const id of done.keys()) if (!pages.some((page) => page.id === id)) done.delete(id);
    pages.forEach(look);
  } catch {
    if (reachable !== false) log('Waiting for Steam (is the debugging interface on?)');
    reachable = false;
    done.clear();
  }
  setTimeout(round, reachable ? 2000 : 5000);
}

log(`steam-store-extras: ${boxes.map((box) => box.name).join(', ')}`);
round();
