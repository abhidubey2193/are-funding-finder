import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('the public server opens the app, hides the review and limits AI use', async () => {
  // A copy, so the counter file does not end up in the project.
  const dir = mkdtempSync(join(tmpdir(), 'are-public-')), root = fileURLToPath(new URL('..', import.meta.url));
  for (const f of ['src', 'scripts', 'data', 'index.html', 'review.html', 'package.json']) cpSync(join(root, f), join(dir, f), { recursive: true });
  const ai = createServer((q, s) => { q.resume(); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ choices: [{ message: { content: '{"answer":"Hello","funds":[]}' } }], usage: { total_tokens: 1 } })); });
  await new Promise((r) => ai.listen(0, '127.0.0.1', r));
  const PORT = 4198, HOST = 'funding.example';
  const start = async () => { const p = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PORT, APP_HOST: HOST, MAX_CHATS: '22', OPENAI_API_KEY: 'x', OPENAI_MODEL: 'x', OPENAI_BASE_URL: `http://127.0.0.1:${ai.address().port}` } }); await new Promise((r) => p.stdout.once('data', r)); return p; };
  const stop = (p) => new Promise((r) => { p.once('exit', r); p.kill(); });
  const ask = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port: PORT, path, method, headers: { host: HOST, 'x-forwarded-for': '1.1.1.1', ...headers } }, (s) => { let text = ''; s.on('data', (d) => { text += d; }).on('end', () => ok({ status: s.statusCode, text })); }); r.on('error', no); r.end(body); });
  const chat = (from, origin = `https://${HOST}`) => ask('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', origin, 'x-forwarded-for': from }, body: JSON.stringify({ messages: [{ role: 'user', text: 'Can I get help to buy equipment?' }], lang: 'en' }) }).then((r) => r.status);
  let p = await start();
  try {
    const home = await ask('/');
    assert.equal(home.status, 200); assert.ok(!home.text.includes('review.html'));
    assert.equal((await ask('/src/funding.js')).status, 200);
    for (const path of ['/review.html', '/src/review.js', '/api/updates', '/.env', '/data/usage.json']) assert.equal((await ask(path)).status, 404, path);
    for (const path of ['/api/updates/check', '/api/updates/decide']) assert.equal((await ask(path, { method: 'POST', headers: { 'content-type': 'application/json', origin: `https://${HOST}` }, body: '{}' })).status, 404, path);
    assert.equal((await ask('/', { headers: { host: 'other.example' } })).status, 403);
    assert.equal((await ask('/review.html', { headers: { host: `localhost:${PORT}` } })).status, 403, 'a visitor cannot pass as local');
    assert.equal(await chat('1.1.1.1', 'https://other.example'), 403);
    for (let i = 0; i < 20; i += 1) assert.equal(await chat('1.1.1.1'), 200);
    assert.equal(await chat('1.1.1.1'), 429, 'per visitor');
    assert.equal(await chat('2.2.2.2'), 200);
    await stop(p); p = await start();
    assert.equal(await chat('3.3.3.3'), 200);
    assert.equal(await chat('4.4.4.4'), 429, 'per day, also after a restart');
  } finally { await stop(p); ai.close(); rmSync(dir, { recursive: true, force: true }); }
});
