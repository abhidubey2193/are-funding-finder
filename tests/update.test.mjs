import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import '../src/i18n.js';
import '../src/funding.js';
import '../src/matcher.js';
import '../src/login.js';
import { applyLink, area, datesIn, header, totals, validate } from '../scripts/extract.mjs';
import { check, decide, load, publish, save, summary } from '../scripts/update.mjs';

const TODAY = '2026-12-29', SITE = 'https://site.test', LIST = `${SITE}/list`;
const SOURCE = { id: 'test', funder: 'Test', origin: SITE, list: LIST, link: /href="(\/call\/[^"]+)"/g, import: true };
const body = (title, top, rest = '') => `<main><h1>${title}</h1> ${top} Stöd till företag i länet. Små företag kan söka. Högst 300 000 kronor per projekt. Ansökan öppnar 26 januari och stänger 23 februari. ${rest}</main>`;
const AI = { nameEn: 'Support', summary: { en: 'Support for businesses.', sv: 'Stöd till företag.', quote: 'Stöd till företag i länet.' }, applicants: { types: ['company'], en: 'Small businesses.', sv: 'Små företag.', quote: 'Små företag kan söka.' }, purposes: { values: ['equipment'], quote: 'Stöd till företag i länet.' }, amount: { en: 'At most SEK 300,000.', sv: 'Högst 300 000 kronor.', quote: 'Högst 300 000 kronor per projekt.' }, opens: null, closes: null, conditions: [] };
function site(pages) {
  const asked = [], get = async (url) => (url in pages ? { ok: true, text: async () => pages[url] } : { ok: false, status: 404 });
  return { call: get, asked, ask: async (text) => { asked.push(text); return { raw: structuredClone(AI), tokens: { in: 1, out: 1 } }; } };
}
const go = (state, s, more = {}) => check(state, { funding: [], today: TODAY, sources: [SOURCE], call: s.call, ask: s.ask, ...more });
const PAGES = { [LIST]: '<a href="/call/a">A</a><a href="/call/b">B</a><a href="/call/c">C</a>', [`${SITE}/call/a`]: body('Alfa', 'Öppnar 26 januari 2027 Jämtland Västernorrland'), [`${SITE}/call/b`]: body('Beta', 'Öppnar 26 januari 2027 Blekinge Skåne'), [`${SITE}/call/c`]: body('Gamma', 'Stängd 17 september 2026 Jämtland') };
const pidA = 'new:site.test/call/a';

test('the location line is read without AI, also for counties that start with Å, Ä or Ö', () => {
  assert.deepEqual(header('Titel Öppnar 26 januari 2027 Örebro Östergötland Text').counties, ['Örebro', 'Östergötland']);
  assert.equal(header('Titel Stänger 31 mars 2027 Hela Sverige Text').all, true);
  assert.equal(header('Titel Stängd Stockholm Har ni').state, 'Stängd');
});
test('a call is only dropped when it names other counties and never mentions Jämtland', () => {
  const at = (...counties) => ({ all: false, counties });
  assert.equal(area(at('Skåne'), 'Text'), 'drop'); assert.equal(area(at('Skåne'), 'Även Åre kommun'), 'unclear');
  assert.equal(area(at('Jämtland'), ''), 'keep'); assert.equal(area({ all: true, counties: [] }, ''), 'keep'); assert.equal(area(null, ''), 'unclear');
});
test('dates without a year move to the next one and are marked', () => {
  assert.deepEqual(datesIn('stänger 23 februari', TODAY), [{ date: '2027-02-23', assumed: true }]);
  assert.deepEqual(datesIn('31 december 2027', TODAY), [{ date: '2027-12-31', assumed: false }]);
});
test('made-up quotes and numbers are left out, and a missed closing date is found', () => {
  const text = 'Öppnar 26 januari 2027 Jämtland Stöd till företag i länet. Små företag kan söka. Högst 300 000 kronor per projekt. Ansökan stänger 23 februari.';
  const f = validate({ ...AI, summary: { ...AI.summary, quote: 'Finns inte på sidan.' }, amount: { ...AI.amount, en: 'At most SEK 500,000.' } }, text, { today: TODAY });
  assert.equal(f.summary, null); assert.equal(f.amount, null); assert.equal(f.closes.date, '2027-02-23');
  assert.deepEqual(['quote', 'number', 'missed-date'].filter((c) => !f.problems.some((p) => p.code === c)), []);
});
test('a page that gives two totals is flagged', () => {
  assert.deepEqual(totals('Totalt finns ca: 84 MKR att söka. Totalt finns ca: 74 MKR att söka.'), ['84', '74']);
  assert.deepEqual(totals('Totalt finns cirka 41 miljoner kronor att söka. Totalt finns 41 MKR kvar.'), ['41']);
});
test('login buttons lead only to known official services, and never for closed or future rounds', () => {
  const { Login: { service, SERVICES }, FUNDING, I18N: { sv } } = globalThis;
  for (const e of FUNDING.filter((x) => x.apply)) assert.ok(service(e, 'open'), e.id);
  for (const s of ['closed', 'upcoming', 'expected', 'planned']) assert.equal(service(FUNDING.find((e) => e.id === 'almi-micro'), s), null);
  assert.equal(service({ apply: 'https://minansokan.se.evil.test/' }, 'open'), null);
  assert.deepEqual([...SERVICES.map((s) => s[3]), 'Log in with BankID and apply', 'Go to the application'].filter((x) => !sv[x]), []);
});
test('the application link comes from the page', () => {
  assert.equal(applyLink('<a href="http://www.minansokan.se/">x</a><a href="https://minansokan.se/ma2020client/#/application-call/22481">y</a>'), 'https://minansokan.se/ma2020client/#/application-call/22481');
  assert.equal(applyLink('<a href="https://minansokan.se/ma2020client/#/contact-us">x</a>'), null); assert.equal(applyLink(''), null);
});
test('offers that say they are open all year need no closing date', () => {
  const f = validate({ ...AI }, 'Stöd till företag i länet. Små företag kan söka. Högst 300 000 kronor per projekt. Stöderbjudandet är öppet för ansökningar året om.', { today: TODAY });
  assert.ok(f.rolling); assert.ok(!f.problems.some((p) => p.key === 'closes'));
});
test('only open calls for Åre reach the model, once per change', async () => {
  const s = site({ ...PAGES }), first = await go({}, s);
  assert.equal(s.asked.length, 1); assert.deepEqual(Object.keys(first.proposals), [pidA]);
  assert.equal(first.run.closed, 1); assert.deepEqual(first.left.map((x) => x.name), ['Beta']);
  const second = await go(first, s); assert.equal(s.asked.length, 1);
  const no = decide(second, pidA, 'reject', { today: TODAY }), third = await go(no, s);
  assert.equal(s.asked.length, 1); assert.equal(summary(third).proposals.length, 0);
  const changed = site({ ...PAGES, [`${SITE}/call/a`]: body('Alfa', 'Öppnar 26 januari 2027 Jämtland', 'Nytt.') });
  assert.equal(summary(await go(third, changed)).proposals.length, 1); assert.equal(changed.asked.length, 1);
});
test('watched sources report only new links, and failed pages are tried again', async () => {
  const src = [{ ...SOURCE, import: false }], first = await go({}, site({ ...PAGES }), { sources: src });
  assert.equal(Object.keys(first.proposals).length, 0);
  const more = { ...PAGES, [LIST]: `${PAGES[LIST]}<a href="/call/d">D</a>`, [`${SITE}/call/d`]: body('Delta', 'Öppnar 26 januari 2027 Jämtland') };
  const down = await go(first, { ...site(more), ask: async () => { throw new Error('down'); } }, { sources: src });
  assert.equal(down.run.errors.length, 1); assert.equal(Object.keys(down.proposals).length, 0);
  assert.equal(Object.keys((await go(down, site(more), { sources: src })).proposals).length, 1);
});
test('an empty list is an error, not an empty catalogue', async () => {
  const s = await go({}, site({ [LIST]: '<main></main>' }));
  assert.equal(s.run.errors.length, 1); assert.equal(s.left.length, 0);
});
test('nothing reaches the catalogue before a person approves it', async () => {
  const s = site({ ...PAGES }), state = await go({}, s);
  const out = (x) => { const c = {}; vm.runInNewContext(publish(x), c); return JSON.parse(JSON.stringify(c.IMPORTED)); };
  assert.deepEqual(out(state).entries, []);
  const yes = decide(state, pidA, 'approve', { today: TODAY, edits: { needs: ['hire', 'nonsense'] } }), [e] = out(yes).entries;
  assert.deepEqual(e.rules.find((r) => r.field === 'needs').value, ['hire']); assert.equal(e.checked, TODAY);
  const { sv } = globalThis.I18N, texts = [e.summary, e.amount, e.how, ...e.conditions, ...e.rules.flatMap((r) => [r.label, r.ask])].filter(Boolean);
  assert.deepEqual(texts.filter((x) => !sv[x] && !out(yes).sv[x]), []);
  const r = globalThis.Matcher.matchOne(e, { type: 'company', location: 'are', needs: ['hire'] }, new Date('2027-02-01T12:00:00Z'));
  assert.equal(r.status.state, 'confirm'); // read over 30 days ago
  assert.equal(globalThis.Matcher.matchOne({ ...e, checked: '2027-02-01' }, { type: 'company', location: 'are', needs: ['hire'] }, new Date('2027-02-01T12:00:00Z')).group, 'check');
  assert.throws(() => decide(yes, pidA, 'approve', { today: TODAY })); assert.throws(() => decide(state, '__proto__', 'approve', { today: TODAY }));
});
test('a changed page is marked until someone has looked, and new dates can be used', async () => {
  const url = `${SITE}/fund`, entry = { id: 'x', nameSv: 'X', url, evidence: ['Små företag kan söka'], checked: '2026-12-01' }, opt = { funding: [entry], sources: [] };
  const first = await go({}, site({ [url]: body('X', '') }), opt);
  assert.equal(Object.keys(first.proposals).length, 0); assert.equal(first.checked.x, undefined);
  const same = await go(first, site({ [url]: body('X', '') }), opt); assert.equal(same.checked.x, TODAY);
  const changed = site({ [url]: body('X', '').replace('23 februari', '9 mars') }), s = await go(first, changed, opt), [pid] = Object.keys(s.proposals);
  assert.match(publish(s), /"pending": \[\s*"x"/); assert.equal(s.proposals[pid].added.length, 1);
  await go(s, changed, opt); assert.equal(changed.asked.length, 1);
  const d = decide(s, pid, 'dates', { today: TODAY }); assert.equal(d.windows.x.rounds[0].closes, '2027-03-09'); assert.equal(Object.keys(d.proposals).length, 0);
  assert.equal(Object.keys((await go(s, site({ [url]: body('X', '') }), opt)).proposals).length, 0); // changed back
  const gone = await go(first, site({}), opt); assert.equal(gone.proposals['gone:x'].kind, 'gone');
  assert.equal(Object.keys((await go(gone, site({ [url]: body('X', '') }), opt)).proposals).length, 0); // back again
  const open = { ...entry, name: 'X', type: 'grant', rules: [], conditions: [], checked: TODAY, window: { kind: 'always', text: 'Open' } };
  assert.equal(globalThis.Matcher.windowStatus(open, new Date(`${TODAY}T12:00:00Z`)).state, 'open');
  assert.equal(globalThis.Matcher.windowStatus({ ...open, pending: true }, new Date(`${TODAY}T12:00:00Z`)).state, 'confirm');
});
test('a page shared by two funds is read once, and form fields are not a change', async () => {
  const url = `${SITE}/fund`, entry = { id: 'x', nameSv: 'X', url, evidence: ['Små företag kan söka'], checked: '2026-12-01' }, opt = { funding: [entry, { ...entry, id: 'y' }], sources: [] };
  const first = await go({}, site({ [url]: body('X', '', '<form>Email</form>') }), opt);
  assert.equal(Object.keys((await go(first, site({ [url]: body('X', '', '<form>LinkedIn</form>') }), opt)).proposals).length, 0);
  const s = site({ [url]: body('X', '', 'Nytt.') }), next = await go(first, s, opt);
  assert.equal(Object.keys(next.proposals).length, 2); assert.equal(s.asked.length, 1);
});
test('a decision made during a check is not overwritten', async () => {
  const dir = await mkdtemp(`${tmpdir()}/are-`); await mkdir(`${dir}/data`);
  const files = { state: pathToFileURL(`${dir}/data/s.json`), out: pathToFileURL(`${dir}/i.js`) };
  const a = await load(files), b = await load(files);
  await save(a, files); await assert.rejects(save(b, files), /same time/);
});
test('the review page is fully translated', () => {
  const { sv } = globalThis.I18N, code = readFileSync(new URL('../src/review.js', import.meta.url), 'utf8'), labels = code.slice(code.indexOf('const TEXT'), code.indexOf('const main'));
  const texts = [...[...code.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]), ...[...labels.matchAll(/: '([^']+)'/g)].map((m) => m[1]), '{opens} to {closes}', 'Closes {closes}', 'The official page is gone', 'The official page has changed'];
  assert.deepEqual([...new Set(texts)].filter((x) => !Object.hasOwn(sv, x)), []);
});
