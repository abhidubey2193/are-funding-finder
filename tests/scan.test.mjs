import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
for (const f of ['i18n', 'imported', 'funding', 'matcher', 'decisions', 'grants', 'companies', 'reports', 'scan']) await import(`../src/${f}.js`);

const { FUNDING, COMPANIES, GRANTS, Scan, I18N } = globalThis;
const NOW = new Date('2026-12-28T12:00:00Z');
const all = COMPANIES.items.map(Scan.expand);
const org = (n) => all.find((c) => c.org === n);
const ids = (r) => r.funds.map((f) => f.entry.id);

test('the company list holds no personal ID numbers, sole traders or duplicates', () => {
  assert.ok(all.length > 1000);
  for (const c of all) { assert.match(c.org, /^\d{2}[2-9]\d{7}$/); assert.ok(['ab', 'ek', 'ideell'].includes(c.form)); }
  assert.equal(new Set(all.map((c) => c.org)).size, all.length);
  assert.ok(COMPANIES.items.every((i) => i.length === 7), 'no extra fields such as street addresses');
  for (const c of [...GRANTS.awards, ...GRANTS.cases]) if (c.org) assert.match(c.org, /^\d{2}[2-9]\d{7}$/);
});
test('Swedish letters survive the import', () => {
  assert.equal(org('5564355161').name, 'ÅRE CHOKLADFABRIK AB');
  assert.ok(!JSON.stringify(COMPANIES).includes('\ufffd'));
});
test('register facts alone never make a fund open and fitting', () => {
  for (const c of all) for (const f of Scan.roadmap(FUNDING, c, NOW).funds) assert.ok(['check', 'later'].includes(f.group), `${c.name} ${f.entry.id}`);
});
test('every fund in a roadmap leaves something for the organisation to confirm', () => {
  for (const c of all) for (const f of Scan.roadmap(FUNDING, c, NOW).funds) assert.ok(f.open.length + f.notes.length > 0 || f.group === 'later' || f.status.state === 'confirm', `${c.name} ${f.entry.id}`);
});
test('industry codes map to the right activity', () => {
  for (const [code, s] of [['10820', 'foodmaking'], ['47112', 'grocery'], ['47634', 'retail'], ['55101', 'tourism'], ['49410', 'transport'], ['49340', null], ['64212', null], ['68203', 'property'], ['56110', 'restaurant'], ['94990', 'other']]) assert.equal(Scan.sector([code]), s, code);
  assert.equal(Scan.sector([]), null);
});
test('hauliers lose the regional deduction, village shops are pointed to service support', () => {
  assert.ok(!ids(Scan.roadmap(FUNDING, org('5564930211'), NOW)).includes('regional-deduction'));
  const shop = Scan.roadmap(FUNDING, org('5566939046'), NOW);
  assert.deepEqual(shop.funds.filter((f) => f.sectorFit).map((f) => f.entry.id), ['rural-service']);
  assert.equal(shop.awards[0].amount, 134119); assert.equal(shop.cases.length, 1);
});
test('tech consultants are not told a farming call is aimed at them', () => {
  const c = all.find((x) => x.sector === 'tech' && x.form === 'ab');
  assert.ok(Scan.roadmap(FUNDING, c, NOW).funds.every((f) => !f.sectorFit));
});
test('support outside the list of organisations is only the one name SCB does not have', () => {
  assert.deepEqual([...GRANTS.awards, ...GRANTS.cases].filter((g) => !org(g.org)).map((g) => g.name), ['NOIRA Impact AB']);
});
test('an address outside Åre leaves the location as a question', () => {
  assert.ok(Scan.roadmap(FUNDING, org('5568374614'), NOW).questions.includes('location'));
});
test('search finds names and organisation numbers', () => {
  assert.equal(Scan.search(all, { text: 'åre chokladfabrik' }).length, 1);
  assert.equal(Scan.search(all, { text: '556435-5161' })[0].org, '5564355161');
  assert.equal(Scan.search(all, { text: 'zzzz' }).length, 0);
});
test('all scan text has a Swedish translation', () => {
  const t = I18N.make('sv'); I18N.missing.clear();
  for (const c of all) Scan.roadmap(FUNDING, c, NOW, t);
  Object.values(Scan.QUESTIONS).forEach((q) => t(q)); [...GRANTS.awards, ...GRANTS.refusals].forEach((g) => { t(g.kind); if (g.why) t(g.why); }); Scan.CAUTIONS.forEach((x) => t(x));
  const code = readFileSync(new URL('../src/scan-app.js', import.meta.url), 'utf8');
  for (const m of code.matchAll(/\bt\('((?:[^'\\]|\\.)+)'/g)) t(m[1]);
  for (const s of ['Limited company', 'Economic association', 'Non-profit association', 'Decision', 'SVT report', 'Grants', 'Loans', 'Tax relief', 'your answer', 'public record', 'Does not fit the records or your answers ({n})', 'Ruled out by public records ({n})', 'Net sales', 'Average number of employees', 'Strong evidence', 'Some evidence', 'Little evidence so far', 'Result for the year', 'Equity', 'Bought equipment and buildings']) t(s);
  assert.deepEqual([...I18N.missing], []);
});
test('possibly missed support is only raised with a purchase, no award and a grant that fits', () => {
  const list = all.map((c) => [c, Scan.roadmap(FUNDING, c, NOW)]).filter(([, r]) => r.missed);
  assert.ok(list.length > 0);
  for (const [c, r] of list) { assert.ok(c.report.bought >= 20000); assert.ok(r.awards.every((a) => a.date && a.date < c.report.start)); assert.ok(c.local); assert.ok(!r.ruledOut.some((x) => x.entry.id === r.missed.id)); }
});
test('employee numbers from annual reports rule out the right funds', () => {
  const r = Scan.roadmap(FUNDING, org('5564355161'), NOW);
  assert.ok(r.ruledOut.some((x) => x.entry.id === 'vaxa')); assert.ok(r.ruledOut.some((x) => x.entry.id === 'almi-micro'));
  assert.ok(!r.questions.includes('employees'));
});
test('only descriptions checked for names are stored, and flags skip sectors the region rarely supports', () => {
  assert.equal(Object.values(globalThis.REPORTS.items).filter((r) => r.about).length, 308);
  for (const c of all) if (Scan.roadmap(FUNDING, c, NOW).missed) assert.ok(!['property', 'care'].includes(c.sector));
});
test('stored descriptions hold no ID numbers, phone numbers or email addresses', () => {
  for (const r of Object.values(globalThis.REPORTS.items)) if (r.about) assert.doesNotMatch(r.about, /\d{6}[-–]?\d{4}|@|\b0\d{1,3}[- ]\d{5}/);
});
test('published decisions are matched by organisation number and refusals never count as support', () => {
  const { items, record, rejections } = globalThis.DECISIONS;
  for (const d of items) {
    assert.ok(org(d.org), d.org); assert.match(d.date, /^20\d\d-\d\d-\d\d$/); assert.ok(d.kind && d.url.startsWith('https://forum.regionjh.se/'));
    if (d.ok) assert.ok(d.amount >= 5000 && d.amount < 1e7, d.ref); else assert.equal(d.amount, null);
    if (d.fund) assert.ok(FUNDING.some((e) => e.id === d.fund), d.fund);
  }
  assert.equal(new Set(items.map((d) => d.org + d.ref)).size, items.length, 'no decision twice');
  assert.ok(GRANTS.awards.every((a) => a.amount > 0)); assert.ok(GRANTS.refusals.length > 0);
  for (const id of Object.keys(record)) assert.ok(FUNDING.some((e) => e.id === id), id);
  assert.ok(rejections.competition < rejections.total);
});
test('the order follows the score, and stronger decision records come first', () => {
  const r = Scan.roadmap(FUNDING, org('5568212202'), NOW).funds.map((f) => f.entry.id);
  const at = (id) => r.indexOf(id);
  assert.ok(at('sme-investment') < at('micro-grant')); assert.ok(at('sme-investment') < at('sustainability'), '45 of 56 outranks 6 of 7');
  for (const c of all.slice(0, 300)) { const w = Scan.roadmap(FUNDING, c, NOW).funds.map((f) => f.score.total); assert.deepEqual(w, [...w].sort((a, b) => b - a)); }
});
test('scores add up, never reach 100 while conditions are open, and drop when something speaks against', () => {
  for (const c of all) for (const f of Scan.roadmap(FUNDING, c, NOW).funds) {
    const { total, parts } = f.score, at = (k) => parts.find((x) => x.key === k);
    assert.equal(total, parts.reduce((n, x) => n + x.points, 0)); assert.equal(parts.reduce((n, x) => n + x.max, 0), 100);
    assert.ok(parts.every((x) => x.points >= 0 && x.points <= x.max && I18N.sv[x.text]));
    if (f.entry.conditions.length) assert.ok(total <= 90);
    if (f.warnings.length) assert.ok(total <= (f.entry.type === 'tax' ? 70 : 35), f.entry.id);
    if (f.entry.type !== 'tax' && !f.record) assert.equal(at('record').points, 0);
  }
  const f = { entry: { type: 'grant', conditions: ['x'] }, total: 2, confirmed: [1], notes: [], warnings: [] };
  assert.ok(Scan.score({ ...f, record: [45, 11] }).total > Scan.score({ ...f, record: [6, 1] }).total); assert.ok(Scan.score({ ...f, record: [6, 1] }).total > Scan.score({ ...f, record: null }).total);
  assert.ok(Scan.score({ ...f, record: [45, 11], confirmed: [1, 2] }).total > Scan.score({ ...f, record: [45, 11] }).total);
});
test('finances come only from the annual report, for grants and loans, and separate the organisations', () => {
  const f = { entry: { type: 'grant', conditions: ['x'] }, total: 2, confirmed: [1], notes: [], warnings: [] }, part = (x) => Scan.score(x).parts.find((p) => p.key === 'finances');
  const points = (report, more) => part({ ...f, report, ...more }).points;
  assert.equal(points({ result: 5, equity: 100, assets: 100, sales: 9 }), 20); assert.equal(points({ result: -5, equity: -50, assets: 100, sales: 0 }), 0);
  assert.equal(points({ result: 5, equity: 50, assets: 100, sales: 9 }), 16); assert.equal(points({ result: 5, equity: null, assets: 0, sales: null }), 8); assert.equal(points(null), 0);
  assert.equal(points({ result: 5, equity: 50, assets: 100, sales: 9 }, { warnings: ['x'] }), 0);
  assert.equal(part({ ...f, entry: { type: 'tax', conditions: [] }, report: { result: 5, equity: 50, assets: 100, sales: 9 } }), undefined);
  const list = Scan.overview(FUNDING, all, NOW).find((o) => o.entry.id === 'sme-investment').fit;
  assert.ok(new Set(list.map((x) => x.f.score.total)).size >= 12);
  for (const { c, f: x } of list) assert.equal(x.score.total, Scan.roadmap(FUNDING, c, NOW).funds.find((y) => y.entry.id === 'sme-investment').score.total, c.name);
});
test('answers narrow the list and are never shown as public records', () => {
  const c = org('5564355161'), r = Scan.roadmap(FUNDING, c, NOW, undefined, { needs: ['equipment'], budget: 300000, started: 'no' });
  const f = r.funds.find((x) => x.entry.id === 'sme-investment');
  assert.equal(f.group, 'now'); assert.equal(f.confirmed.length, f.total); assert.equal(f.confirmed.filter((x) => x.byUser).length, 3);
  assert.ok(r.ruledOut.some((x) => x.entry.id === 'trade-fair'));
  assert.ok(Scan.roadmap(FUNDING, c, NOW, undefined, { needs: ['equipment'], started: 'yes' }).ruledOut.some((x) => x.entry.id === 'sme-investment'));
});
