// How well a game runs on Linux, from the reports of players on ProtonDB.
import { getJson, remember } from './cache.mjs';

const COLORS = { platinum: '#b8e3f7', gold: '#e8c35a', silver: '#c4ccd4', bronze: '#d8a675', borked: '#e66c6c', pending: '#aeb8c2' };
const TEXT = {
  en: { link: 'Reports and tips ›', tier: 'Compatibility:', reports: (n) => `${n} reports`, score: 'Score:', trend: 'Recent trend:', best: 'Best reported:', few: 'Few reports, so this is uncertain.', none: 'No reports yet.',
    tiers: { platinum: 'Platinum', gold: 'Gold', silver: 'Silver', bronze: 'Bronze', borked: 'Does not run', pending: 'Not clear yet' } },
  de: { link: 'Berichte und Tipps ›', tier: 'Kompatibilität:', reports: (n) => `${n} Berichte`, score: 'Bewertung:', trend: 'Aktueller Trend:', best: 'Beste gemeldete Einstufung:', few: 'Wenige Berichte, daher noch unsicher.', none: 'Noch keine Erfahrungsberichte.',
    tiers: { platinum: 'Platin', gold: 'Gold', silver: 'Silber', bronze: 'Bronze', borked: 'Nicht spielbar', pending: 'Noch unklar' } },
};

export function create() {
  const find = remember(30, (id) => getJson(`https://www.protondb.com/api/v1/reports/summaries/${id}.json`));
  return { order: 2, kinds: ['app'], box: async ({ id, language }) => describe(id, await find(id), language) };
}

export function describe(id, data, language) {
  const t = TEXT[language] || TEXT.en;
  const box = { id: 'linux', title: 'Linux (ProtonDB)', accent: '#6d8d62', link: { text: t.link, url: `https://www.protondb.com/app/${id}` }, lines: [] };
  if (!data?.total) return { ...box, lines: [[{ text: t.none, dim: true }]] };
  const name = (tier) => t.tiers[tier] || tier;
  const tier = data.tier || 'pending';
  box.lines.push([{ text: t.tier }, { text: name(tier), strong: true, big: true, color: COLORS[tier] }, { text: `· ${t.reports(data.total.toLocaleString(language === 'de' ? 'de-DE' : 'en-GB'))}` }]);
  if (typeof data.score === 'number') box.lines.push([{ text: `${t.score} ${Math.round(data.score * 100)} %` }]);
  if (data.trendingTier && data.trendingTier !== tier) box.lines.push([{ text: `${t.trend} ${name(data.trendingTier)}` }]);
  if (data.bestReportedTier && data.bestReportedTier !== tier) box.lines.push([{ text: `${t.best} ${name(data.bestReportedTier)}` }]);
  if (data.confidence === 'inadequate') box.lines.push([{ text: t.few, dim: true }]);
  return box;
}
