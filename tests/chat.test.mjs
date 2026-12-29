import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chat, cleanMessages, context } from '../scripts/chat.mjs';

const env = { OPENAI_BASE_URL: 'http://model.test/v1', OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' }, CHOC = '5564355161', now = new Date('2026-12-29T12:00:00Z');
const reply = (o, seen = {}) => async (_, req) => { seen.body = req.body; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(o) } }] }) }; };
const ask = (text, o, more = {}, seen) => chat({ messages: [{ role: 'user', text }], lang: 'en', ...more }, { fetch: reply(o, seen), env, now });

test('names, ID numbers and email addresses never reach the model', async () => {
  const seen = {};
  await ask('Åre Chokladfabrik AB, 556435-5161, 19800101-1234, a@b.se: what now?', { answer: 'Hi', funds: [] }, { org: CHOC }, seen);
  for (const x of [/chokladfabrik/i, /556435-?5161/, /800101/, /a@b\.se/]) assert.doesNotMatch(seen.body, x);
});
test('unknown funds and numbers are taken out', async () => {
  const d = await ask('Hi', { answer: 'You can get SEK 987,654 from **this**.', funds: ['vaxa', 'made-up', 'vaxa'] });
  assert.deepEqual(d.funds, ['vaxa']); assert.doesNotMatch(d.answer, /987|\*/); assert.match(d.answer, /official page/);
});
test('a closed fund is given to the model as closed', () => {
  const f = context({ lang: 'en' }, now).funds.find((x) => x.id === 'are-event-fund');
  assert.doesNotMatch(f.status, /^OPEN/);
});
test('odd input is refused', async () => {
  assert.throws(() => cleanMessages([])); assert.throws(() => cleanMessages([{ role: 'assistant', text: 'x' }])); assert.throws(() => cleanMessages('x'));
  await assert.rejects(ask('Hi', { answer: 'x' }, { org: 'nope' })); await assert.rejects(ask('Hi', { no: 1 }));
  assert.equal(cleanMessages([{ role: 'system', text: 'x'.repeat(9999) }])[0].role, 'user');
});
test('all chat text has a Swedish translation', () => {
  const code = readFileSync(new URL('../src/chat.js', import.meta.url), 'utf8'), { sv } = globalThis.I18N;
  const texts = [...[...code.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]), ...[...code.match(/START = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])];
  assert.deepEqual(texts.filter((x) => !Object.hasOwn(sv, x)), []);
});
