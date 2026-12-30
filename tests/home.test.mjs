import test from 'node:test';
import assert from 'node:assert/strict';
for (const f of ['i18n', 'imported', 'funding', 'matcher', 'teams', 'decisions', 'grants', 'companies', 'reports', 'scan', 'follow', 'notify']) await import(`../src/${f}.js`);
const { FUNDING, COMPANIES, GRANTS, Scan, Teams, Follow, Notify, I18N } = globalThis;
const NOW = new Date('2026-12-28T12:00:00Z'), all = COMPANIES.items.map(Scan.expand), over = Scan.overview(FUNDING, all, NOW);
const of = (id) => over.find((o) => o.entry.id === id), org = (n) => all.find((c) => c.org === n);

test('every fund is on the start page, and its organisations match their own pages', () => {
  assert.equal(over.length, FUNDING.length);
  const seen = new Map(all.map((c) => [c.org, { fit: new Set(), doubt: new Set() }]));
  for (const o of over) for (const k of ['fit', 'doubt']) for (const { c } of o[k]) { assert.ok(!seen.get(c.org)[k].has(o.entry.id)); seen.get(c.org)[k].add(o.entry.id); }
  for (const c of all) {
    const r = Scan.roadmap(FUNDING, c, NOW), ids = (x) => x.map((f) => f.entry.id).sort();
    assert.deepEqual([...seen.get(c.org).fit].sort(), ids([...r.funds.filter((f) => !f.warnings.length), ...r.closed]), c.name);
    assert.deepEqual([...seen.get(c.org).doubt].sort(), ids(r.funds.filter((f) => f.warnings.length)), c.name);
  }
});
test('a closed fund stays closed', () => { assert.equal(of('are-event-fund').group, 'closed'); assert.equal(of('are-event-fund').status.state, 'closed'); });
test('landlords are not counted as eligible for region grants', () => {
  assert.ok(of('sme-investment').fit.every(({ c }) => !['property', 'care'].includes(c.sector)));
  assert.ok(of('sme-investment').doubt.length > 0);
});

const road = (now = NOW, entries = FUNDING) => Scan.roadmap(entries, org('5564355161'), now);
test('nothing is new right after following', () => assert.deepEqual(Follow.changes(Follow.snapshot(road()), road()), []));
test('a new fund, a removed fund, an opening and a closing are each reported once', () => {
  const seen = Follow.snapshot(road()), [a, b, c, d] = Object.keys(seen).filter((id) => ['open', 'confirm'].includes(seen[id].state) && !seen[id].soon);
  delete seen[a]; seen[b].state = 'upcoming'; seen.old = { state: 'open', date: null, soon: false, name: 'Old', nameSv: 'Gammal' };
  const r = road(); r.funds = r.funds.map((f) => (f.entry.id === c ? { ...f, status: { ...f.status, state: 'closed' } } : f.entry.id === d ? { ...f, status: { ...f.status, soon: true } } : f));
  const got = Object.fromEntries(Follow.changes(seen, r).map((x) => [x.id, x.kind]));
  assert.deepEqual(got, { [a]: 'new', [b]: 'opened', [c]: 'closed', [d]: 'closing', old: 'gone' });
});
test('a fund that is already closed is not announced as new', () => { const r = road(); const seen = Follow.snapshot(r); delete seen['are-event-fund']; assert.deepEqual(Follow.changes(seen, r), []); });

const supported = new Set(GRANTS.awards.map((g) => g.org));
test('partner suggestions are real, local, relevant and never the organisation itself', () => {
  for (const c of all) for (const s of Teams.real(c, all, over, { supported })) {
    assert.ok(s.partner.local && !s.partner.noAds && s.partner.sector && s.partner.org !== c.org);
    assert.ok(s.reasons.length && s.funds.length);
    for (const f of s.funds) {
      assert.ok(f.entry.team); assert.notEqual(f.status.state, 'closed');
      assert.ok(of(f.entry.id).fit.some((x) => x.c.org === (f.lead === 'user' ? c.org : s.partner.org)), 'the lead must fit the fund');
    }
    if (s.reasons.includes('town')) assert.equal(s.partner.town, c.town);
    if (s.reasons.includes('supported')) assert.ok(supported.has(s.partner.org));
  }
});
test('associations lead the Leader funds that companies cannot apply for', () => {
  const s = Teams.real(org('5564355161'), all, over).find((x) => x.partner.form === 'ideell');
  assert.equal(s.funds.find((f) => f.entry.id === 'leader-project').lead, 'partner');
});
const local = (c) => c.sector === 'other' && c.form === 'ideell' && /^949/.test(c.sni[0]);
const isRelated = (a, b) => { const k = (c) => (local(c) ? 'local' : c.sector); return Teams.RELATED.some(([x, y]) => (x === k(a) && y === k(b)) || (x === k(b) && y === k(a))); };
test('every partner has the same or a related activity, or skills for the food innovation call', () => {
  for (const c of all) for (const s of Teams.real(c, all, over, { supported })) {
    const same = s.partner.sector === c.sector && c.sector !== 'other', rel = isRelated(c, s.partner), skills = s.reasons.includes('skills');
    assert.ok(same || rel || skills, `${c.name} and ${s.partner.name}`);
    assert.equal(s.reasons.includes('sector'), same); assert.equal(s.reasons.includes('related'), !same && rel); assert.equal(!!s.why, !same && rel);
    if (!same && !rel) assert.ok(s.funds.every((f) => f.entry.team === 'innovation'), 'skills alone only count for the food innovation call');
    assert.ok(s.points >= 4 && s.points === s.reasons.reduce((n, r) => n + (['sector', 'related', 'skills'].includes(r) ? 4 : 1), 0));
  }
});
test('Eagles MC no longer gets partners from unrelated sectors', () => {
  const got = Teams.real(org('8932028015'), all, over, { supported });
  assert.ok(got.length);
  for (const s of got) assert.ok(['culture', 'tourism', 'restaurant'].includes(s.partner.sector) || local(s.partner), `${s.partner.name}: ${s.partner.sector}`);
});
test('town, form and earlier support alone never make a partner, and weak lists are not filled up', () => {
  const c = org('8932028015'), like = (n, sector, sni) => ({ ...c, org: n, name: n, form: 'ab', sector, sni: [sni] });
  const few = [c, like('1', 'tourism', '55101'), like('2', 'tech', '62010'), like('3', 'craft', '25110')];
  const can = over.map((o) => ({ ...o, fit: few.map((x) => ({ c: x })) })), opts = { supported: new Set(['1', '2', '3']) };
  assert.deepEqual(Teams.real(c, few, can, opts).map((s) => s.partner.org), ['1']);
  assert.deepEqual(Teams.real(c, [c, few[2], few[3]], can, opts), []);
  assert.deepEqual(Teams.real(c, few.map((x) => ({ ...x, noAds: true })), can, opts), []);
});
test('the related table uses real sectors, has no doubles and is translated', () => {
  const known = new Set([...all.map((c) => c.sector), 'local']);
  for (const [a, b, why] of Teams.RELATED) { assert.ok(known.has(a) && known.has(b) && a !== b); assert.ok(I18N.sv[why], why); }
  assert.equal(new Set(Teams.RELATED.map(([a, b]) => [a, b].sort().join())).size, Teams.RELATED.length);
});
test('stated needs that no joint fund covers give no partners', () => assert.deepEqual(Teams.real(org('5564355161'), all, over, { needs: ['export'] }), []));

test('a message names the fund, its official page and what to check, in both languages', () => {
  for (const lang of ['sv', 'en']) {
    const t = I18N.make(lang), c = org('5564355161');
    for (const f of Scan.roadmap(FUNDING, c, NOW, t).funds) {
      const m = Notify.message(c, f, t, 'STATUS');
      assert.ok(m.subject.includes(c.name) && m.body.includes(f.entry.url) && m.body.includes('STATUS'));
      for (const x of f.entry.conditions) assert.ok(m.body.includes(t(x)));
      assert.equal(/when it opens|när det öppnar/.test(m.body.split('\n\n')[1]), !['open', 'confirm'].includes(f.status.state));
      assert.doesNotMatch(m.body, /\{\w+\}|undefined|null/);
      const url = new URL(Notify.mailto(m)); assert.equal(url.pathname, ''); assert.equal(new URLSearchParams(url.search).get('body').replace(/\r/g, ''), m.body);
    }
  }
});

test('the region\u2019s general rules and stated limits also hold for imported funds', () => {
  for (const o of over.filter((x) => x.entry.url.includes('/foretagsstod/stoderbjudanden/') && x.entry.rules.some((r) => r.value?.includes?.('property')))) assert.ok(o.fit.every(({ c }) => !['property', 'care', 'farming'].includes(c.sector)), o.entry.id);
  const big = FUNDING.find((e) => e.id === 'tillvaxtverket-3519');
  if (!big) return;
  const has = (budget) => Scan.roadmap(FUNDING, org('5564355161'), NOW, undefined, { budget }).funds.some((f) => f.entry.id === big.id);
  assert.equal(has(300000), false); assert.equal(has(30000000), true);
});
