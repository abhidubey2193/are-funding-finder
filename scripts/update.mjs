// Keeps the funding catalogue current. `npm run update` checks the sources once.
// 1 fetch pages, 2 skip unchanged text, 3 drop calls for other counties, 4 let the model read what is left, 5 wait for a person.
import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { fetchPage, has, toText } from './page.mjs';
import { NEEDS, TYPES, applyLink, area, askModel, header, toEntry, validate } from './extract.mjs';

const ROOT = new URL('../', import.meta.url);
const FILES = { state: new URL('data/updates.json', ROOT), out: new URL('src/imported.js', ROOT) };
const MAX_AI = 40; // per run, so a redesigned site cannot empty the shared credit
const REGION = 'https://www.regionjh.se', JV = 'https://jordbruksverket.se', ALMI = 'https://www.almi.se', TVV = 'https://tillvaxtverket.se';

// `import: true` reads everything open now. The others start from today's links and report only new ones.
export const SOURCES = [
  { id: 'tillvaxtverket', funder: 'Tillväxtverket', origin: TVV, list: `${TVV}/tillvaxtverket/sokfinansiering/utlysningar.1139.html`, link: /lp-filterable-list-item-content__heading"><a href="(\/[^"?#]+\.\d+\.html)"/g, paged: /href="[^"]*?\?(page[\w]+)=\d+"/, import: true },
  { id: 'region', funder: 'Region Jämtland Härjedalen', origin: REGION, list: `${REGION}/utveckling--finansiering/stod--finansiering/foretagsstod`, link: /href="(\/utveckling--finansiering\/stod--finansiering\/foretagsstod\/stoderbjudanden\/[^"?#]+)"/g, also: [`${REGION}/utveckling--finansiering/stod--finansiering/foretagsstod/alla-foretagsstod`], import: true },
  { id: 'almi', funder: 'Almi', origin: ALMI, list: `${ALMI}/lan-finansiering/vem-kan-soka-almis-lan/`, link: /href="(\/lan-finansiering\/[a-z0-9-]+\/)"/g },
  { id: 'jordbruksverket', funder: 'Jordbruksverket', origin: JV, list: `${JV}/stod/utlysningar-och-upphandlingar`, link: /href="(\/stod\/utlysningar-och-upphandlingar\/[^"?#.]+)"/g },
];

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const key = (url) => url.match(/\.(\d+)\.html/)?.[1] ?? url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const empty = () => ({ rev: 0, run: null, pages: {}, links: {}, proposals: {}, left: [], approved: {}, windows: {}, checked: {} });

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}
export function sentences(before, after) {
  const cut = (s) => new Set(s.split(/(?<=[.!?:])\s+/).map((x) => x.trim()).filter(Boolean)), a = cut(before), b = cut(after);
  return { removed: [...a].filter((x) => !b.has(x)).slice(0, 12), added: [...b].filter((x) => !a.has(x)).slice(0, 12) };
}

async function links(source, call, fail) {
  const grab = (h) => [...new Set([...h.matchAll(source.link)].map((m) => source.origin + m[1]))];
  const first = await fetchPage(source.list, call), found = new Set([first, ...await Promise.all((source.also ?? []).map((u) => fetchPage(u, call)))].flatMap(grab)), param = source.paged && first.match(source.paged)?.[1];
  // An empty list means the site was redesigned, not that every call is gone.
  if (!found.size) throw new Error('No links found. The page may have been redesigned.');
  if (param) {
    const last = Math.min(30, Math.max(1, ...[...first.matchAll(new RegExp(`${param}=(\\d+)`, 'g'))].map((m) => Number(m[1]))));
    // The site shuffles calls with the same date between requests, so one pass can miss some. Read again until all are seen.
    let total = Infinity;
    for (let pass = 0; pass < 8 && found.size < total; pass += 1) {
      const pages = await Promise.all(Array.from({ length: last }, (_, i) => fetchPage(`${source.list}?${param}=${i + 1}`, call)));
      total = pages.reduce((n, h) => n + grab(h).length, 0);
      pages.flatMap(grab).forEach((u) => found.add(u));
    }
    if (found.size < total) fail(source.id, new Error(`${total - found.size} calls on the list could not be seen`));
  }
  return [...found];
}

export async function check(state, { funding, today, sources = SOURCES, call = fetch, ask = askModel, maxAi = MAX_AI, log = () => {} }) {
  const s = { ...empty(), ...structuredClone(state) };
  const run = { at: new Date().toISOString(), date: today, watched: 0, unchanged: 0, changed: 0, found: 0, closed: 0, otherArea: 0, ai: 0, tokensIn: 0, tokensOut: 0, waiting: 0, errors: [] };
  const answers = new Map(); // several funds can share a page; it is read once
  const read = (text) => { const h = hash(text); if (!answers.has(h)) answers.set(h, readOnce(text)); return answers.get(h); };
  const readOnce = async (text) => {
    if (run.ai >= maxAi) { run.waiting += 1; return null; }
    run.ai += 1;
    const { raw, tokens } = await ask(text);
    run.tokensIn += tokens.in; run.tokensOut += tokens.out;
    return validate(raw, text, { today });
  };
  const fail = (what, e) => { run.errors.push({ what, error: e.message }); log(`! ${what}: ${e.message}`); };

  // A. Pages behind entries that are already in the catalogue.
  const fetched = new Map(), get = (url) => { if (!fetched.has(url)) fetched.set(url, fetchPage(url, call).then((h) => toText(h))); return fetched.get(url); };
  await pool(funding, 6, async (e) => {
    try {
      let same = true;
      for (const p of [e, ...(e.more ?? [])]) {
        run.watched += 1;
        const old = s.pages[p.url];
        let text;
        try { text = await get(p.url); } catch (err) {
          if (![404, 410].includes(err.status)) throw err;
          s.proposals[`gone:${e.id}`] = { kind: 'gone', id: e.id, name: e.nameSv, url: p.url, found: today };
          same = false; continue;
        }
        const now = hash(text), pid = `changed:${e.id}:${key(p.url)}`, known = s.proposals[pid];
        if (s.proposals[`gone:${e.id}`]?.url === p.url) delete s.proposals[`gone:${e.id}`]; // the page is back
        if (!old) {
          // First visit: accept the page only if the phrases we rely on are there.
          const lost = p.evidence.filter((q) => !has(text, q));
          if (!lost.length) { s.pages[p.url] = { hash: now, text }; run.unchanged += 1; same = false; continue; } // the date stays the day a person read it
          s.proposals[pid] = { kind: 'changed', id: e.id, name: e.nameSv, url: p.url, found: today, lost, removed: [], added: [], next: { hash: now, text } };
          run.changed += 1; same = false; continue;
        }
        if (old.hash === now) { run.unchanged += 1; delete s.proposals[pid]; continue; }
        same = false; run.changed += 1;
        if (known?.next.hash === now && known.facts) continue; // already read and waiting for a person
        const facts = await read(text).catch((err) => { fail(e.id, err); return null; });
        s.proposals[pid] = { kind: 'changed', id: e.id, name: e.nameSv, url: p.url, found: today, lost: p.evidence.filter((q) => !has(text, q)), ...sentences(old.text, text), facts, next: { hash: now, text } };
      }
      // The whole text is the same as when a person last approved it, so the entry is still current.
      if (same && !Object.values(s.proposals).some((p) => p.id === e.id && !p.done)) s.checked[e.id] = today;
    } catch (err) { fail(e.id, err); }
  });

  // B. New calls.
  const known = new Set(funding.flatMap((e) => [e.url, ...(e.more ?? []).map((m) => m.url)]).map(key));
  for (const source of sources) {
    let found;
    try { found = await links(source, call, fail); } catch (err) { fail(source.id, err); continue; }
    const before = s.links[source.id], open = (u) => { const p = s.proposals[`new:${key(u)}`]; return p && !p.done; };
    const fresh = found.filter((u) => !known.has(key(u)) && (source.import || open(u) || (before && !before.includes(u)))), later = new Set();
    run.found += found.length;
    const left = [];
    await pool(fresh, 6, async (url) => {
      try {
        const html = await fetchPage(url, call), text = toText(html), now = hash(text), pid = `new:${key(url)}`, old = s.proposals[pid];
        const name = toText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '', { whole: true }) || url, top = header(text);
        if (top?.state === 'Stängd') { run.closed += 1; if (old && !old.done) delete s.proposals[pid]; return; }
        const base = { kind: 'new', id: `${source.id}-${key(url).replace(/\W+/g, '-').slice(-60)}`, name, url, funder: source.funder };
        if (top && area(top, text) === 'drop') { run.otherArea += 1; if (old && !old.done) delete s.proposals[pid]; left.push({ name, url, places: top.counties, quote: top.quote }); return; }
        if (old?.done === 'area' && old.hash === now) { run.otherArea += 1; left.push(old.left); return; }
        if (old && !old.done) old.apply = applyLink(html);
        if (old?.hash === now) return; // read before, also when a person said no
        const facts = await read(text);
        if (!facts) { later.add(url); return; }
        const where = source.id === 'region' ? 'keep' : area(facts.place, text);
        if (where === 'drop') { const out = { name, url, places: facts.place.counties, quote: facts.place.quote }; run.otherArea += 1; left.push(out); s.proposals[pid] = { ...base, hash: now, done: 'area', left: out }; return; }
        s.proposals[pid] = { ...base, found: today, area: where, hash: now, text, facts, apply: applyLink(html) };
        log(`+ ${name}`);
      } catch (err) { later.add(url); fail(url, err); }
    });
    s.links[source.id] = found.filter((u) => !later.has(u)); // pages we could not read stay new for the next run
    s.left = [...s.left.filter((x) => x.source !== source.id), ...left.map((x) => ({ ...x, source: source.id }))];
  }
  s.run = run;
  return s;
}

// What a person decided. Nothing reaches the catalogue in any other way.
export function decide(state, pid, action, { today, edits = {} }) {
  const s = structuredClone(state), p = s.proposals[pid], bad = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  if (!Object.hasOwn(s.proposals, pid) || p.done) bad('Unknown or already decided');
  if (p.kind === 'new') {
    if (action === 'approve') {
      const chosen = (v, allowed, old) => (Array.isArray(v) ? allowed.filter((x) => v.includes(x)) : old ?? []);
      const facts = { ...p.facts, applicants: p.facts.applicants && { ...p.facts.applicants, types: chosen(edits.types, TYPES, p.facts.applicants.types) }, purposes: { ...(p.facts.purposes ?? {}), values: chosen(edits.needs, NEEDS, p.facts.purposes?.values) } };
      s.approved[p.id] = toEntry(facts, { ...p, today });
      s.pages[p.url] = { hash: p.hash, text: p.text };
    } else if (action !== 'reject') bad('Unknown decision');
    s.proposals[pid] = { kind: 'new', id: p.id, name: p.name, url: p.url, hash: p.hash, done: action, decided: today };
    return s;
  }
  if (action === 'remove' && s.approved[p.id]) { delete s.approved[p.id]; delete s.proposals[pid]; return s; }
  if (p.kind !== 'changed') bad('Unknown decision');
  if (action === 'dates') {
    if (!p.facts?.closes) bad('No closing date was found');
    s.windows[p.id] = { kind: 'rounds', rounds: [{ ...(p.facts.opens ? { opens: p.facts.opens.date } : {}), closes: p.facts.closes.date, ...(p.facts.closes.time ? { closeTime: p.facts.closes.time } : {}) }] };
  } else if (action === 'replace' && s.approved[p.id] && p.facts) {
    const { entry } = s.approved[p.id];
    s.approved[p.id] = toEntry(p.facts, { id: p.id, apply: entry.apply, url: entry.url, name: entry.nameSv, funder: entry.funder, today });
  } else if (action !== 'same') bad('Unknown decision');
  s.pages[p.url] = p.next; s.checked[p.id] = today;
  delete s.proposals[pid];
  return s;
}

// The page reads this file. Funds whose official page changed are marked until someone has looked.
export function publish(state) {
  const approved = Object.values(state.approved);
  const data = {
    entries: approved.map((a) => a.entry), sv: Object.assign({}, ...approved.map((a) => a.sv)), windows: state.windows, checked: state.checked,
    pending: [...new Set(Object.values(state.proposals).filter((p) => p.kind !== 'new').map((p) => p.id))],
  };
  return `// Written by scripts/update.mjs from decisions on the review page. Do not edit.\nglobalThis.IMPORTED = ${JSON.stringify(data, null, 1)};\n`;
}
export function summary(state) {
  const proposals = Object.entries(state.proposals).filter(([, p]) => !p.done).map(([pid, { text, next, ...p }]) => ({ pid, ...p, imported: !!state.approved[p.id] }));
  return { run: state.run, proposals, left: state.left, approved: Object.values(state.approved).map((a) => ({ id: a.entry.id, name: a.entry.name, nameSv: a.entry.nameSv, url: a.entry.url })), rejected: Object.values(state.proposals).filter((p) => p.done === 'reject').map((p) => ({ name: p.name, url: p.url })) };
}

export async function load(files = FILES) {
  try { return { ...empty(), ...JSON.parse(await readFile(files.state, 'utf8')) }; } catch (e) { if (e.code === 'ENOENT') return empty(); throw e; }
}
export async function save(state, files = FILES) {
  // A check takes a while. Do not write over decisions made in the meantime.
  if ((await load(files)).rev !== state.rev) throw Object.assign(new Error('The catalogue was changed at the same time. Try again.'), { status: 409 });
  state.rev += 1;
  // Written beside the old file and swapped in, so a crash never leaves half a catalogue.
  for (const [file, text] of [[files.state, `${JSON.stringify(state, null, 1)}\n`], [files.out, publish(state)]]) { const tmp = new URL(`${file.href}.tmp`); await writeFile(tmp, text); await rename(tmp, file); }
}
let round = 0;
export async function reloadCatalogue() {
  round += 1;
  for (const f of ['i18n', 'imported', 'funding']) await import(`../src/${f}.js?r=${round}`);
  return globalThis.FUNDING;
}
export const swedishDate = (now = new Date()) => now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const state = await check(await load(), { funding: await reloadCatalogue(), today: swedishDate(), log: console.log });
  await save(state);
  const r = state.run;
  console.log(`\n${r.watched} known pages checked: ${r.unchanged} unchanged, ${r.changed} changed.\n${r.found} links on the lists: ${r.closed} closed, ${r.otherArea} for other counties.\n${r.ai} pages read by the model (${r.tokensIn} tokens in, ${r.tokensOut} out).\n${summary(state).proposals.length} items wait for a decision at http://localhost:4173/review.html`);
  if (r.waiting) console.log(`${r.waiting} pages were left for the next run because of the limit of ${MAX_AI}.`);
  if (r.errors.length) { console.log(`${r.errors.length} problems.`); process.exitCode = 1; }
}
