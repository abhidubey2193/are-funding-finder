// Reads digital annual reports (iXBRL) from Bolagsverket's open data, without downloading the 105 MB weekly files:
//   node scripts/read-reports.mjs index <folder>          lists which weekly file holds each Åre company's report (repeat until done)
//   node scripts/read-reports.mjs read <folder> [org...]  fetches those reports, or all that are missing, into src/reports.js
// Descriptions can contain names of people. They are only kept for organisations listed by number, so read those before sharing.
// Use a folder outside the project. Figures come from the report's own tags, not from AI.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import '../src/companies.js';
import '../src/reports.js';

const BASE = 'https://vardefulla-datamangder.bolagsverket.se/arsredovisningar-bulkfiler/arsredovisningar/';
const YEAR = 2026;
const END = Buffer.from([0x50, 0x4b, 5, 6]);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// The server answers 502 or 503 now and then. Only a 404 means that a file does not exist.
async function retry(run) {
  let last;
  for (let i = 0; i < 6; i++) try { return await run(); } catch (e) { last = e; await wait(500 * 2 ** i); }
  throw last;
}
const range = (url, a, b) => retry(async () => {
  const r = await fetch(url, { headers: { Range: `bytes=${a}-${b}` } });
  if (r.status !== 206) throw new Error(`status ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
});
function entries(dir) {
  const out = [];
  for (let i = 0; i + 46 <= dir.length && dir.readUInt32LE(i) === 0x02014b50;) {
    const n = dir.readUInt16LE(i + 28);
    out.push({ name: dir.toString('utf8', i + 46, i + 46 + n), method: dir.readUInt16LE(i + 10), csize: dir.readUInt32LE(i + 20), off: dir.readUInt32LE(i + 42) });
    i += 46 + n + dir.readUInt16LE(i + 30) + dir.readUInt16LE(i + 32);
  }
  return out;
}
const body = (buf, e, at = e.off) => { const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), d = buf.subarray(s, s + e.csize); return e.method ? inflateRawSync(d) : d; };

async function listPart(part) {
  const size = await retry(async () => {
    const r = await fetch(BASE + part, { method: 'HEAD' });
    if (r.status === 404) return 0;
    if (!r.ok) throw new Error(`status ${r.status}`);
    return Number(r.headers.get('content-length'));
  });
  if (!size) return null;
  const tail = await range(BASE + part, Math.max(0, size - 65557), size - 1), e = tail.lastIndexOf(END);
  const len = tail.readUInt32LE(e + 12), off = tail.readUInt32LE(e + 16);
  return entries(await range(BASE + part, off, off + len - 1));
}

async function index(state, save) {
  const are = new Set(globalThis.COMPANIES.items.filter((i) => i[2] !== 'ideell').map((i) => i[0]));
  const weeks = Array.from({ length: 53 }, (_, i) => String(i + 1).padStart(2, '0')).filter((w) => !state.end[w]);
  const stop = Date.now() + 50000;
  await Promise.all([1, 2, 3].map(async () => {
    for (let w; (w = weeks.shift());) for (let k = 1; Date.now() < stop; k++) {
      const part = `${YEAR}/${w}_${k}.zip`;
      if (part in state.done) continue;
      const list = await listPart(part);
      if (!list) { state.end[w] = k - 1 || -1; break; }
      state.done[part] = list.length;
      for (const e of list) if (are.has(e.name.slice(0, 10))) state.hits.push({ ...e, part });
    }
  }));
  save();
}

export function newest(hits) {
  const best = new Map();
  for (const h of hits) { const org = h.name.slice(0, 10), b = best.get(org); if (!b || h.name > b.name || (h.name === b.name && h.part > b.part)) best.set(org, h); }
  return best;
}
export async function fetchReport(hit) {
  const url = BASE + hit.part, buf = await range(url, hit.off, hit.off + 400 + hit.name.length + hit.csize);
  const inner = body(buf, hit, 0), e = inner.lastIndexOf(END);
  const pages = entries(inner.subarray(inner.readUInt32LE(e + 16))).filter((x) => /html?$/i.test(x.name)).map((x) => body(inner, x).toString('utf8'));
  // Some packages also hold the auditor's report. The accounts are the page with the most tagged figures.
  return pages.sort((a, b) => b.split('<ix:nonFraction').length - a.split('<ix:nonFraction').length)[0];
}

// Whole sentences up to 420 characters. Shorter than 60 is usually only a heading.
function shorten(s) {
  if (!s || s.length < 60) return null;
  return s.length <= 420 ? s : s.slice(0, 420).replace(/[^.]*$/, '').trim() || null;
}

const TANGIBLE = ['InventarierVerktygInstallationer', 'MaskinerAndraTekniskaAnlaggningar', 'ByggnaderMark', 'ForbattringsutgifterAnnansFastighet', 'OvrigaMateriellaAnlaggningstillgangar'];
export function parse(html) {
  const contexts = {};
  for (const m of html.matchAll(/<xbrli:context\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/xbrli:context>/g)) contexts[m[1]] = /<xbrldi:/.test(m[2]) ? null : m[2].match(/<xbrli:(?:endDate|instant)>\s*([\d-]{10})/)?.[1];
  const attr = (s, n) => s.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1];
  const text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const all = [];
  for (const m of html.matchAll(/<ix:nonFraction\b([^>]*?)(?:\/>|>([\s\S]*?)<\/ix:nonFraction>)/g)) {
    const raw = text(m[2] || '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    if (raw === '') continue;
    const v = /^[-–—]$/.test(raw) ? 0 : Number(raw.replace('−', '-'));
    if (Number.isFinite(v)) all.push({ name: attr(m[1], 'name')?.split(':').pop(), end: contexts[attr(m[1], 'contextRef')], scale: Number(attr(m[1], 'scale') || 0), value: Math.round(v * 10 ** Number(attr(m[1], 'scale') || 0) * 100) / 100 * (attr(m[1], 'sign') === '-' ? -1 : 1) });
  }
  const word = (name) => { const m = html.match(new RegExp(`<ix:nonNumeric\\b[^>]*name="[^"]*:${name}"[^>]*>([\\s\\S]*?)</ix:nonNumeric>`)); return m ? text(m[1]) : null; };
  const end = word('RakenskapsarSistaDag');
  // The same figure often appears twice, once rounded to thousands. Use the most exact one.
  const get = (name) => all.filter((f) => f.name === name && f.end === end).sort((a, b) => a.scale - b.scale)[0]?.value ?? null;
  const bought = TANGIBLE.map((n) => get(`${n}ForandringAnskaffningsvardenInkop`)).filter((v) => v !== null);
  return {
    org: word('Organisationsnummer')?.replace(/\D/g, '').slice(-10) ?? null, start: word('RakenskapsarForstaDag'), end,
    sales: get('Nettoomsattning'), employees: get('MedelantaletAnstallda'), staffCosts: get('Personalkostnader') === null ? null : Math.abs(get('Personalkostnader')),
    result: get('AretsResultat'), equity: get('EgetKapital'), assets: get('Tillgangar'), bought: bought.length ? bought.reduce((a, b) => a + Math.abs(b), 0) : null,
    about: shorten(word('AllmantVerksamheten')),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , mode, folder, ...orgs] = process.argv;
  if (!['index', 'read'].includes(mode) || !folder) { console.error('Usage: read-reports.mjs index|read <folder> [org...]'); process.exit(1); }
  const file = `${folder}/state.json`, state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { done: {}, end: {}, hits: [] };
  const save = () => writeFileSync(file, JSON.stringify(state));
  if (mode === 'index') { await index(state, save); console.log(`${Object.keys(state.end).length} of 53 weeks, ${newest(state.hits).size} companies with a digital report`); }
  else {
    const best = newest(state.hits), items = { ...globalThis.REPORTS.items }, failed = [];
    const queue = orgs.length ? [...orgs] : [...best.keys()].filter((o) => !items[o] && !state.skipped?.includes(o));
    const stop = Date.now() + 240000;
    await Promise.all([1, 2, 3].map(async () => {
      for (let org; Date.now() < stop && (org = queue.shift());) {
        const hit = best.get(org);
        if (!hit) { console.log(`${org}: no digital report found`); continue; }
        try {
          const { org: own, ...facts } = parse(await fetchReport(hit));
          if (own !== org || !/^\d{4}-\d\d-\d\d$/.test(facts.end || '')) throw new Error(`unsafe to read (${own}, ${facts.end})`);
          items[org] = orgs.length ? facts : { ...facts, about: null };
        } catch (e) { failed.push(`${org}: ${e.message}`); if (e.message.startsWith('unsafe')) (state.skipped ??= []).push(org); }
      }
    }));
    const sorted = Object.fromEntries(Object.entries(items).sort());
    writeFileSync(new URL('../src/reports.js', import.meta.url), `// Generated by scripts/read-reports.mjs. Do not edit. Figures in SEK, from Bolagsverket's open annual reports.\nglobalThis.REPORTS = { date: '${new Date().toISOString().slice(0, 10)}', items: ${`{\n${Object.entries(sorted).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(',\n')}\n}`} };\n`);
    save();
    console.log(`${Object.keys(items).length} reports in total, ${queue.length} left, ${failed.length} failed`, failed.slice(0, 12));
  }
}
