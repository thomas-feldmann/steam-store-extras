// Prices of other shops from IsThereAnyDeal. The key stays in this process and never enters the store page.
import fs from 'node:fs';
import { getJson, remember } from './cache.mjs';
import { expand } from './config.mjs';

const API = 'https://api.isthereanydeal.com';
const TEXT = {
  en: { all: 'All prices and history ›', now: 'Best price now:', at: 'at', code: 'with the code', low: 'Lowest price ever:', year: 'Lowest price in 12 months:',
    record: 'as cheap as it has ever been', bundles: (n) => `Was in ${n} ${n === 1 ? 'bundle' : 'bundles'} so far.`, none: 'Not listed at IsThereAnyDeal.', free: 'Free' },
  de: { all: 'Alle Preise und Verlauf ›', now: 'Bester Preis jetzt:', at: 'bei', code: 'mit Gutschein', low: 'Tiefstpreis aller Zeiten:', year: 'Tiefstpreis der letzten 12 Monate:',
    record: 'jetzt so günstig wie nie', bundles: (n) => `War schon in ${n} ${n === 1 ? 'Bundle' : 'Bundles'}.`, none: 'Bei IsThereAnyDeal nicht gefunden.', free: 'Kostenlos' },
};

export function create({ keyFile, country, excludeShops }) {
  const key = fs.readFileSync(expand(keyFile), 'utf8').trim();
  const excluded = excludeShops.map((name) => name.toLowerCase());
  const allowed = (deal) => deal && !excluded.includes(String(deal.shop?.name).toLowerCase());
  const api = (path, body) => getJson(`${API}${path}${path.includes('?') ? '&' : '?'}key=${key}`,
    body && { method: 'POST', body: JSON.stringify(body) });
  const shopFilter = remember(24 * 60, async () => {
    if (!excluded.length) return '';
    const shops = await getJson(`${API}/service/shops/v1?country=${country}`);
    return `&shops=${shops.filter((shop) => !excluded.includes(shop.title.toLowerCase())).map((shop) => shop.id)}`;
  });
  const find = remember(30, async (page) => {
    const [kind, id] = page.split('/');
    const found = await api(`/games/lookup/v1?${{ app: 'appid', sub: 'subid', bundle: 'bundleid' }[kind]}=${id}`);
    if (!found?.found) return null;
    const game = found.game.id;
    const filter = await shopFilter('all');
    const since = `${new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 19)}Z`;
    const [prices, overview, history] = await Promise.all([
      api(`/games/prices/v3?country=${country}${filter}`, [game]),
      api(`/games/overview/v2?country=${country}${filter}`, [game]),
      // The 12 month low of prices/v3 ignores the shop filter, so it is worked out from the history.
      api(`/games/history/v2?id=${game}&country=${country}${filter}&since=${encodeURIComponent(since)}`).catch(() => []),
    ]);
    return summary(found.game, prices?.[0], overview?.prices?.[0], history, since, allowed);
  });
  return { order: 1, kinds: ['app', 'sub', 'bundle'], box: async ({ page, language }) => describe(await find(page), language) };
}

export function summary(game, prices = {}, overview = {}, history, since, allowed = Boolean) {
  const now = allowed(overview.current) ? overview.current : null;
  const low = allowed(overview.lowest) ? overview.lowest : null;
  const currency = (now || low)?.price.currency;
  // Some shops sell in dollars. Their entries in the history are not converted and cannot be compared.
  const year = (Array.isArray(history) ? history : []).filter(allowed).map((entry) => entry.deal?.price).filter((price) => price?.currency === currency);
  if (low && new Date(low.timestamp) >= new Date(since)) year.push(low.price);
  return {
    url: overview.urls?.game || `https://isthereanydeal.com/game/${game.slug}/info/`,
    now, low, bundles: overview.bundled || 0,
    yearLow: year.sort((a, b) => a.amountInt - b.amountInt)[0] || null,
    deals: (prices.deals || []).filter(allowed).sort((a, b) => a.price.amountInt - b.price.amountInt).slice(0, 5),
  };
}

export function describe(data, language) {
  const t = TEXT[language] || TEXT.en;
  const locale = language === 'de' ? 'de-DE' : 'en-GB';
  const money = (price) => price.amount.toLocaleString(locale, { style: 'currency', currency: price.currency });
  const cut = (deal) => (deal.cut ? [{ text: `−${deal.cut}%`, badge: true }] : []);
  const box = { id: 'prices', title: 'IsThereAnyDeal', accent: '#4f94bc', lines: [] };
  if (!data) return { ...box, lines: [[{ text: t.none, dim: true }]] };
  const { now, low, yearLow, deals, bundles } = data;
  if (now?.price.amountInt === 0) return { ...box, link: { text: t.all, url: data.url }, lines: [[{ text: t.free, strong: true, big: true }, { text: t.at }, { text: now.shop.name, url: now.url }]] };
  if (now) box.lines.push([{ text: t.now }, { text: money(now.price), strong: true, big: true }, ...cut(now), { text: t.at }, { text: now.shop.name, url: now.url },
    ...(now.voucher ? [{ text: t.code }, { text: now.voucher, strong: true }] : [])]);
  if (low) box.lines.push([{ text: t.low }, { text: money(low.price), strong: true }, { text: `${t.at} ${low.shop.name}, ${new Date(low.timestamp).toLocaleDateString(locale)}` },
    ...(now && now.price.amountInt <= low.price.amountInt ? [{ text: t.record, strong: true, color: '#beee11' }] : [])]);
  if (yearLow) box.lines.push([{ text: `${t.year} ${money(yearLow)}` }]);
  if (deals.length > 1) box.lines.push(deals.map((deal) => ({ text: `${deal.shop.name}: ${money(deal.price)}${deal.cut ? ` −${deal.cut}%` : ''}`, url: deal.url, chip: true })));
  if (bundles) box.lines.push([{ text: t.bundles(bundles), dim: true }]);
  return { ...box, link: { text: t.all, url: data.url } };
}
