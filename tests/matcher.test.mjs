import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/i18n.js';
import '../src/funding.js';
import '../src/matcher.js';
import '../src/partners.js';
import '../src/teams.js';

const { matchAll, windowStatus, toIcs } = globalThis.Matcher;
const F = globalThis.FUNDING;
const NOW = new Date('2026-12-28T12:00:00Z');
const get = (id) => F.find((e) => e.id === id);
const run = (p, now = NOW) => Object.fromEntries(matchAll(F, p, now).map((r) => [r.entry.id, r]));
const cafe = { type: 'company', location: 'are', sector: 'restaurant', legalForm: 'ab', employees: 1, payroll: 60000, newSalary: 42500, budget: 50000, started: 'no', partner: 'no', needs: ['hire', 'equipment'] };

test('regional deduction is 10% and capped at SEK 7,100', () => {
  assert.equal(run(cafe)['regional-deduction'].estimate, 'Up to SEK 6,000 a month');
  assert.equal(run({ ...cafe, payroll: 500000 })['regional-deduction'].estimate, 'Up to SEK 7,100 a month');
});
test("växa-stöd matches Skatteverket's own example of SEK 7,423", () => {
  assert.equal(run(cafe).vaxa.estimate, 'Up to SEK 7,423 a month for this hire');
  assert.equal(run({ ...cafe, employees: 2 }).vaxa.group, 'no');
});
test('transport businesses do not get the regional deduction', () => {
  assert.equal(run({ ...cafe, sector: 'transport' })['regional-deduction'].group, 'no');
});
test('grant size limits decide between small and larger investment grants', () => {
  const small = run(cafe), big = run({ ...cafe, budget: 400000 });
  assert.equal(small['micro-grant'].group, 'now'); assert.equal(small['micro-grant'].estimate, 'Up to SEK 25,000');
  assert.equal(small['sme-investment'].group, 'no');
  assert.equal(big['micro-grant'].group, 'no'); assert.equal(big['sme-investment'].estimate, 'Up to SEK 200,000');
  assert.equal(run({ ...cafe, budget: 9e6 })['sme-investment'].estimate, 'At most EUR 300,000');
});
test('a project that has started rules out regional grants', () => assert.equal(run({ ...cafe, started: 'yes' })['micro-grant'].group, 'no'));
test('missing answers never count as a match', () => {
  for (const r of matchAll(F, {}, NOW)) assert.notEqual(r.group, 'now', r.entry.id);
  assert.equal(run({ ...cafe, budget: null })['micro-grant'].group, 'check');
});
test('closed calls are never shown as open, on any day over two years', () => {
  const profiles = ['company', 'starting', 'association', 'public'].flatMap((type) => ['farming', 'other'].map((sector) => ({ ...cafe, type, sector, partner: 'yes', needs: ['community', 'event', 'research', 'development', 'premises'] })));
  for (let d = 0; d < 730; d += 1) {
    const now = new Date(NOW.getTime() + d * 864e5), today = now.toISOString().slice(0, 10);
    for (const p of profiles) for (const r of matchAll(F, p, now)) {
      if (r.group !== 'now') continue;
      const w = r.entry.window;
      assert.ok(w.kind === 'always' || w.rounds.some((x) => (!x.opens || x.opens <= today) && x.closes >= today), `${r.entry.id} on ${today}`);
      assert.ok(d <= 30, `${r.entry.id} still trusted after ${d} days`);
    }
  }
});
test('the event fund stays closed', () => assert.equal(run({ ...cafe, needs: ['event'] })['are-event-fund'].group, 'closed'));
test('deadlines follow Swedish time', () => {
  const e = get('tvv-tech');
  assert.equal(windowStatus(e, new Date('2027-01-03T22:30:00Z')).state, 'upcoming');
  assert.equal(windowStatus(e, new Date('2027-01-03T23:30:00Z')).state, 'open');
  assert.equal(windowStatus(e, new Date('2027-01-25T14:59:00Z')).state, 'open');
  assert.equal(windowStatus(e, new Date('2027-01-25T15:00:00Z')).state, 'closed');
});
test('a passed round moves on to the next one', () => {
  assert.equal(windowStatus(get('regional-project'), NOW).date, '2026-12-31');
  assert.equal(windowStatus(get('regional-project'), new Date('2027-01-02T12:00:00Z')).date, '2027-03-01');
});
test('yearly deadlines are expected, not open', () => {
  assert.deepEqual([windowStatus(get('bygdemedel'), NOW).state, windowStatus(get('bygdemedel'), NOW).date], ['expected', '2027-10-31']);
});
test('calendar file has the deadline and official link', () => {
  const ics = toIcs(run({ type: 'association', location: 'are', needs: ['community'] })['regional-project'], NOW);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/); assert.match(ics, /regionjh\.se/);
});
test('every entry has an official source, evidence and valid rules', () => {
  assert.equal(new Set(F.map((e) => e.id)).size, F.length);
  for (const e of F) {
    assert.match(e.url, /^https:\/\/([\w-]+\.)*(skatteverket|regionjh|almi|leadergrogrund|lansstyrelsen|are|jordbruksverket|tillvaxtverket|naturvardsverket|arbetsformedlingen|norrlandsfonden)\.se\//);
    assert.ok(e.evidence.length && e.conditions.length && e.how);
    for (const r of e.rules) assert.ok(!r.soft || r.ask, `${e.id}: ${r.label}`);
  }
});
test('grants for outside help do not estimate from the whole budget', () => {
  const r = run({ ...cafe, budget: 600000, needs: ['equipment', 'development', 'energy', 'export'] });
  for (const id of ['sustainability', 'business-development', 'trade-fair']) assert.equal(r[id].estimate, null);
});
test('conditions we never ask about are shown as checks', () => {
  assert.equal(run({ type: 'association', location: 'are', needs: ['community'] })['regional-project'].group, 'check');
  assert.equal(run({ ...cafe, sector: 'foodmaking', partner: 'yes', needs: ['development'] })['eip-food'].group, 'check');
});

const { sv, make, missing } = globalThis.I18N;
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('every catalogue, page and script text has a Swedish translation', () => {
  const texts = F.flatMap((e) => [e.summary, e.amount, e.window.kind === 'closed' || e.window.text ? e.window.text : null, e.how, ...e.conditions, ...e.rules.flatMap((r) => [r.label, r.ask])]).filter(Boolean);
  texts.push(...globalThis.DEMO_PARTNERS.flatMap((o) => [o.title, o.brings, o.wants]));
  const html = read('index.html').replace(/<div class="languages"[\s\S]*?<\/div>/, '');
  texts.push(...[...html.split('<body>')[1].replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/>([^<]+)</g)].map((m) => m[1].trim()).filter(Boolean));
  const code = read('src/app.js') + read('src/matcher.js');
  texts.push(...[...code.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]));
  texts.push(...[...code.matchAll(/(?:text: |\? |: )'([A-Z][^']* [^']*)'/g)].map((m) => m[1]).filter((x) => !['Not open yet', 'Preliminary dates', 'Yearly deadline; confirm the next round'].includes(x)));
  assert.deepEqual([...new Set(texts)].filter((x) => !Object.hasOwn(sv, x)), []);
});
test('translations keep the same placeholders and numbers', () => {
  for (const [en, s] of Object.entries(sv)) {
    assert.deepEqual((s.match(/\{\w+\}/g) || []).sort(), (en.match(/\{\w+\}/g) || []).sort(), en);
    const nums = (x) => (x.replace(/(\d)[,\u00a0 ](?=\d{3}\b)/g, '$1').replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g) || []).sort();
    assert.deepEqual(nums(s), nums(en), en);
  }
});
test('language changes the words, never the matches', () => {
  const t = make('sv');
  for (const p of [cafe, {}, { type: 'association', location: 'are', needs: ['community', 'event'] }]) {
    const pick = (r) => [r.entry.id, r.group, r.status.state, r.checks.length, r.fails.length];
    assert.deepEqual(matchAll(F, p, NOW, t).map(pick), matchAll(F, p, NOW).map(pick));
  }
  assert.deepEqual([...missing], []);
  const r = matchAll(F, cafe, NOW, t).find((x) => x.entry.id === 'vaxa');
  assert.equal(r.estimate.replace(/\s/g, ' '), 'Upp till 7 423 kronor per månad för den här anställningen');
});

const P = globalThis.DEMO_PARTNERS;
const suggest = (p, now = NOW) => globalThis.Teams.suggest(F, p, P, now);
const fundsWith = (p, id) => Object.fromEntries((globalThis.Teams.suggest(F, p, P.filter((o) => o.id === id), NOW)[0]?.funds || []).map((f) => [f.entry.id, f.lead]));
const team = { ...cafe, needs: ['event', 'community'], partner: 'no' };
test('an association can lead a project that a business cannot apply for itself', () => {
  assert.equal(run(team)['leader-project'].group, 'no');
  assert.deepEqual(fundsWith(team, 'village'), { 'leader-business': 'user', 'leader-project': 'partner', 'leader-study': 'partner' });
});
test('a village group without organisation number never leads', () => {
  for (const s of suggest({ type: 'group', location: 'are', sector: 'culture', needs: ['community', 'event'] })) for (const f of s.funds) assert.equal(f.lead, 'partner');
});
test('food innovation needs two different competences', () => {
  const maker = { ...cafe, sector: 'foodmaking', needs: ['development', 'research'], partner: 'no' };
  assert.equal(fundsWith(maker, 'adviser')['eip-food'], 'user');
  assert.equal(fundsWith(maker, 'farm')['eip-food'], undefined);
  assert.equal(fundsWith({ ...maker, sector: 'tourism' }, 'farm')['eip-food'], undefined);
});
test('advisers and researchers do not count as Leader partners who benefit', () => {
  assert.deepEqual(Object.keys(fundsWith({ ...cafe, needs: ['development'], partner: 'no' }, 'adviser')).filter((k) => k.startsWith('leader')), []);
});
test('partners appear only when useful, share a goal and are made up', () => {
  assert.deepEqual(suggest(cafe), []);
  assert.deepEqual(suggest({ ...team, partner: 'yes' }), []);
  assert.deepEqual(suggest({ ...team, location: 'outside' }), []);
  const got = suggest(team);
  assert.ok(got.length > 0 && got.length <= 3);
  for (const s of got) assert.ok(s.shared.length && s.partner.madeUp);
});
test('joint suggestions never include a closed call', () => {
  const maker = { ...cafe, sector: 'foodmaking', needs: ['development', 'research'], partner: 'no' };
  const has = (now) => suggest(maker, now).some((s) => s.funds.some((f) => f.entry.id === 'eip-food'));
  assert.equal(has(NOW), true);
  assert.equal(has(new Date('2027-01-23T12:00:00Z')), false);
});
test('a planned round without exact dates is never shown as open', () => {
  const r = run({ type: 'company', location: 'are', started: 'no', needs: ['energy'] }).klimatklivet;
  assert.equal(r.group, 'later'); assert.equal(r.status.date, undefined); assert.equal(toIcs(r), null);
});
test('farm grants open in January, are capped, and are only for farms', () => {
  const farm = { ...cafe, sector: 'farming', budget: 3e6, needs: ['premises'] }, jan = new Date('2027-01-10T12:00:00Z');
  assert.equal(run(farm)['farm-diversify'].group, 'later');
  assert.equal(run(farm, jan)['farm-diversify'].group, 'now');
  assert.equal(run(farm, jan)['farm-diversify'].estimate, 'Up to SEK 800,000');
  assert.equal(run(cafe)['farm-diversify'].group, 'no');
});
test('transport aid and new start jobs always leave something to check', () => {
  assert.equal(run({ ...cafe, sector: 'craft' })['transport-aid'].group, 'check');
  assert.equal(run(cafe)['new-start-job'].group, 'check');
});
test('every further source has its own evidence', () => {
  for (const e of F) for (const m of e.more ?? []) { assert.match(m.url, /^https:/); assert.ok(m.evidence.length); }
});
