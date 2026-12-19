// Open jobs at the studio behind the game, if they fit you. The ratings come from PDF-to-Job or from a JSON file.
import fs from 'node:fs/promises';
import { getJson, remember } from './cache.mjs';
import { expand } from './config.mjs';

const SHOWN = 5;
const TEXT = {
  en: { title: 'Jobs at this studio', some: (n, who) => `${n} ${n === 1 ? 'job that fits' : 'jobs that fit'} you at ${who}`, none: (who) => `No job found that fits you at ${who}.`, more: (n) => `and ${n} more`, applied: 'applied' },
  de: { title: 'Stellen bei diesem Studio', some: (n, who) => `${n} ${n === 1 ? 'passende Stelle' : 'passende Stellen'} bei ${who}`, none: (who) => `Keine passende Stelle bei ${who} gefunden.`, more: (n) => `und ${n} weitere`, applied: 'beworben' },
};
const LEGAL = /\b(gmbh|ltd|limited|inc|llc|s\.?a\.?s?|ab|oy|bv|plc|corp|corporation|co|company|kg|ag|srl|sp\. ?z ?o\.? ?o\.?)\b\.?/g;
// Words that many studios share. They only count if the rest of the name is the same too.
const COMMON = /\b(the|studios?|games?|gaming|entertainment|interactive|software|digital|productions?|publishing)\b/g;

const plain = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)|[™®©]/g, ' ').replace(LEGAL, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const core = (name) => plain(name).replace(COMMON, ' ').replace(/\s+/g, ' ').trim();

/** "Ubisoft Montreal" belongs to "Ubisoft", but "Blue Byte" does not belong to "Blue Moon". */
export function sameStudio(one, other) {
  const [a, b] = [plain(one), plain(other)];
  if (!a || !b) return false;
  if (a === b) return true;
  const [x, y] = [core(one), core(other)].sort((m, n) => m.length - n.length);
  if (x.length < 4) return false;
  return x === y || (x.length >= 5 && !x.includes(' ') && y.startsWith(`${x} `));
}

export function create({ source, minStars, aliases }) {
  if (!source) throw new Error('jobs.source is missing: the address of PDF-to-Job or a JSON file');
  const load = remember(10, async () => {
    const data = /^https?:/.test(source) ? await getJson(`${source.replace(/\/+$/, '')}/api/jobs?stars=${minStars}`)
      : JSON.parse(await fs.readFile(expand(source), 'utf8'));
    return (Array.isArray(data) ? data : data.jobs).map((job) => ({ ...job, stars: job.shown_stars ?? job.stars ?? 0 }));
  });
  return { order: 3, kinds: ['app'], box: async ({ studios, language }) => (studios.length ? describe(select(await load('all'), studios, aliases, minStars), studios, language) : null) };
}

export function select(jobs, studios, aliases = {}, minStars = 0) {
  const wanted = [...studios];
  for (const [name, owner] of Object.entries(aliases)) if (studios.some((studio) => sameStudio(name, studio))) wanted.push(owner);
  return jobs.filter((job) => job.stars >= minStars && job.status !== 'hidden' && wanted.some((studio) => sameStudio(studio, job.company)))
    .sort((a, b) => b.stars - a.stars || a.title.localeCompare(b.title));
}

export function describe(jobs, studios, language) {
  const t = TEXT[language] || TEXT.en;
  const box = { id: 'jobs', title: t.title, accent: '#c98f3c', lines: [] };
  if (!jobs.length) return { ...box, lines: [[{ text: t.none(studios.slice(0, 2).join(' / ')), dim: true }]] };
  box.lines.push([{ text: t.some(jobs.length, [...new Set(jobs.map((job) => job.company))].slice(0, 2).join(' / ')), strong: true }]);
  for (const job of jobs.slice(0, SHOWN)) {
    box.lines.push([{ text: '★'.repeat(job.stars) + '☆'.repeat(5 - job.stars), color: '#e0a458' }, { text: job.title, url: job.url }, ...(job.location ? [{ text: job.location, dim: true }] : []),
      ...(['applied', 'interview', 'offer'].includes(job.status) ? [{ text: t.applied, badge: true }] : [])]);
  }
  if (jobs.length > SHOWN) box.lines.push([{ text: t.more(jobs.length - SHOWN), dim: true }]);
  return box;
}
