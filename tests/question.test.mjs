import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { writeQuestion } from '../scripts/question.mjs';
const env = { OPENAI_BASE_URL: 'http://model.test/v1', OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' }, CHOC = '5564355161';
const ask = (question, reply, more = {}, seen = {}) => writeQuestion({ org: CHOC, fund: 'sme-investment', question, lang: 'en', ...more }, { env, fetch: async (_, o) => { seen.body = o.body; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) }; } });

test('the name and ID numbers stay here, and the name is put back in the message', async () => {
  const seen = {}, d = await ask('Åre Chokladfabrik AB (556435-5161, a@b.se) asks: can we buy a used machine?', { subject: 'Used machine', message: 'Can SÖKANDEN buy a used machine?' }, {}, seen);
  for (const x of [/chokladfabrik/i, /556435-?5161/, /a@b\.se/]) assert.doesNotMatch(seen.body, x);
  assert.match(d.body, /^Hello,\n\nWe are ÅRE CHOKLADFABRIK AB in Åre/); assert.match(d.body, /Can ÅRE CHOKLADFABRIK AB buy/); assert.match(d.body, /\[your name\]/);
});
test('numbers the user did not give are taken out', async () => {
  const d = await ask('Can we buy a machine for 450 000 kronor?', { subject: 'x', message: 'It costs 450 000 kronor and creates 7 jobs.' });
  assert.match(d.body, /450 000/); assert.match(d.body, /\[CHECK NUMBER\] jobs/);
});
test('an empty question, an unknown fund and an unusable answer are refused; loans work', async () => {
  await assert.rejects(ask('  ', { message: 'x' }), { status: 400 }); await assert.rejects(ask('x', { message: 'x' }, { fund: 'nope' }), { status: 400 }); await assert.rejects(ask('x', { message: 'x' }, { org: '1' }), { status: 400 });
  await assert.rejects(ask('x', { no: 1 }), { status: 502 });
  assert.match((await ask('x', { message: 'x' }, { fund: 'almi-business', lang: 'sv' })).subject, /^Fråga om/);
});
test('all text in the dialog has a Swedish translation', () => {
  const code = readFileSync(new URL('../src/scan-app.js', import.meta.url), 'utf8'), part = code.slice(code.indexOf('function openAsk'), code.indexOf('// ---- Application ----'));
  const texts = [...part.matchAll(/(?:\bt|field)\('([^']+)'/g)].map((m) => m[1]);
  assert.ok(texts.length > 12); assert.deepEqual(texts.filter((x) => !Object.hasOwn(globalThis.I18N.sv, x)), []);
});
