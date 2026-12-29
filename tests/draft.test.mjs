import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { SECTIONS, buildFacts, cleanAnswers, hideName, messages, unknownNumbers, writeDraft } from '../scripts/draft.mjs';
import { parse } from '../scripts/read-reports.mjs';

const env = { OPENAI_BASE_URL: 'http://model.test/v1', OPENAI_API_KEY: 'test-key', OPENAI_MODEL: 'm' };
const CHOC = '5564355161';
const NOW = new Date('2026-12-28T12:00:00Z');
const answer = (sections) => async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(sections) } }] }) });

test('the company name and organisation number never reach the model', async () => {
  let sent = '';
  const call = async (_, o) => { sent = o.body; return answer({})(); };
  await writeDraft({ org: CHOC, fund: 'sme-investment', plan: 'Åre Chokladfabrik AB (556435-5161) vill köpa en maskin.', lang: 'sv' }, { fetch: call, env });
  assert.ok(!/chokladfabrik/i.test(sent)); assert.ok(!/556435-?5161/.test(sent)); assert.ok(sent.includes('köpa en maskin'));
  for (const org of Object.keys(globalThis.REPORTS.items)) {
    const c = globalThis.Scan.expand(globalThis.COMPANIES.items.find((i) => i[0] === org));
    const fund = globalThis.Scan.roadmap(globalThis.FUNDING, c, NOW).funds.find((f) => f.entry.type === 'grant' && !f.entry.noDraft);
    const text = JSON.stringify(messages(buildFacts(org, fund.entry.id, '', 'sv', NOW), 'sv')).toLowerCase();
    assert.ok(!text.includes(c.name.toLowerCase()), c.name); assert.ok(!text.includes(org), c.name);
  }
  assert.equal(hideName('Hos Huså Bröd bakar vi', 'Huså Bröd AB'), 'Hos SÖKANDEN bakar vi');
});
test('numbers without a source are blanked out, known ones stay', async () => {
  const d = await writeDraft({ org: CHOC, fund: 'sme-investment', plan: 'Maskin för 450 000 kronor', lang: 'sv' }, { env, fetch: answer({ budget: 'Maskinen kostar 450 000 kronor och ger 7 nya jobb och 2,5 miljoner i ny försäljning.' }) });
  const budget = d.sections.at(-1).text;
  assert.ok(budget.includes('450 000 kronor')); assert.ok(!/\b7\b|2,5/.test(budget)); assert.equal(d.removed.length, 2);
  assert.deepEqual(unknownNumbers('31 december 2025, 3 miljoner', '"2025-12-31" 3000000'), []);
});
test('missing information comes from fixed rules even when the model returns nothing', async () => {
  const d = await writeDraft({ org: CHOC, fund: 'sme-investment', plan: '', lang: 'en' }, { env, fetch: answer({}) });
  assert.ok(d.missing.includes('What it would cost')); assert.ok(d.missing.some((m) => m.startsWith('Apply before you order')));
  assert.equal(d.sections.length, SECTIONS.length); assert.ok(d.sections.every((s) => s.text === '[FILL IN]'));
});
test('no draft for loans, tax relief, ruled-out grants or unknown organisations', () => {
  for (const [org, fund] of [[CHOC, 'almi-business'], [CHOC, 'vaxa'], [CHOC, 'rural-service'], ['1234567890', 'sme-investment'], [CHOC, 'nope']]) assert.throws(() => buildFacts(org, fund, '', 'sv', NOW), { status: 400 });
});
test('annual report figures use the right year, the exact figure and the right sign', () => {
  const ctx = (id, d) => `<xbrli:context id="${id}"><xbrli:period><xbrli:startDate>2000-01-01</xbrli:startDate><xbrli:endDate>${d}</xbrli:endDate></xbrli:period></xbrli:context>`;
  const num = (n, c, v, x = 'scale="0"') => `<ix:nonFraction name="se-gen-base:${n}" contextRef="${c}" ${x}>${v}</ix:nonFraction>`;
  const word = (n, v) => `<ix:nonNumeric name="se-cd-base:${n}" contextRef="a">${v}</ix:nonNumeric>`;
  const r = parse(ctx('a', '2025-12-31') + ctx('b', '2024-12-31') + word('Organisationsnummer', '556435-5161') + word('RakenskapsarSistaDag', '2025-12-31') + num('Nettoomsattning', 'b', '9 999') + num('Nettoomsattning', 'a', '12', 'scale="3"') + num('Nettoomsattning', 'a', '12&#160;345') + num('AretsResultat', 'a', '500', 'scale="0" sign="-"') + num('InventarierVerktygInstallationerForandringAnskaffningsvardenInkop', 'a', '30 000'));
  assert.equal(r.org, CHOC); assert.equal(r.sales, 12345); assert.equal(r.result, -500); assert.equal(r.bought, 30000); assert.equal(r.employees, null);
});
test('the server hides the key and refuses other websites', async (t) => {
  const PORT = 4199, p = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, ...env, OPENAI_BASE_URL: 'http://127.0.0.1:9/v1', PORT } });
  t.after(() => p.kill());
  await new Promise((ok) => p.stdout.once('data', ok));
  const ask = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port: PORT, path, method, headers: { host: `localhost:${PORT}`, ...headers } }, (res) => { res.resume(); ok(res.statusCode); }); r.on('error', no); r.end(body); });
  assert.equal(await ask('/'), 200); assert.equal(await ask('/src/scan.js'), 200);
  for (const path of ['/.env', '/src/../.env', '/src/%2e%2e/.env', '/scripts/serve.mjs', '/package.json']) assert.equal(await ask(path), 404, path);
  const json = { 'content-type': 'application/json' }, body = JSON.stringify({ org: CHOC, fund: 'nope' });
  assert.equal(await ask('/', { headers: { host: 'evil.test' } }), 403);
  assert.equal(await ask('/api/draft', { method: 'POST', headers: { ...json, origin: 'https://evil.test' }, body }), 403);
  assert.equal(await ask('/api/draft', { method: 'POST', headers: json, body }), 403);
  assert.equal(await ask('/api/draft', { method: 'POST', headers: { ...json, origin: `http://localhost:${PORT}` }, body }), 400);
  for (const path of ['/api/chat', '/api/updates/check', '/api/updates/decide']) assert.equal(await ask(path, { method: 'POST', headers: { ...json, origin: 'https://evil.test' }, body: '{}' }), 403, path);
  assert.equal(await ask('/api/updates/decide', { method: 'POST', headers: { ...json, origin: `http://localhost:${PORT}` }, body: '{"pid":"nope","action":"approve"}' }), 400);
  assert.equal(await ask('/api/updates'), 200); assert.equal(await ask('/review.html'), 200); assert.equal(await ask('/data/updates.json'), 404);
});
test('unknown earlier support is left out instead of shown as none', () => {
  assert.equal(buildFacts(CHOC, 'sme-investment', '', 'sv', NOW).facts.earlierSupport, null);
  assert.ok(!messages(buildFacts(CHOC, 'sme-investment', '', 'sv', NOW), 'sv')[1].content.includes('earlierSupport'));
  assert.equal(buildFacts('5566939046', 'rural-service', '', 'sv', NOW).facts.earlierSupport[0].approvedSEK, 134119);
});
test('form-only supports and personal applications get no draft', () => {
  for (const fund of ['new-start-job', 'transport-aid', 'farm-start']) assert.throws(() => buildFacts(CHOC, fund, '', 'sv', NOW), /Unknown/);
});
test('answers from the page are checked, and known refusal reasons become questions', () => {
  assert.deepEqual(cleanAnswers({ needs: ['equipment', 'x', '__proto__'], budget: '5', started: 'maybe', org: 1 }), { needs: ['equipment'] });
  const f = buildFacts(CHOC, 'sme-investment', '', 'en', NOW, { needs: ['equipment'], budget: 300000, started: 'no' });
  assert.equal(f.facts.plannedCostSEK, 300000); assert.ok(!f.missing.includes('What it would cost')); assert.ok(f.missing.some((m) => m.includes('competitors in the local market')));
});
