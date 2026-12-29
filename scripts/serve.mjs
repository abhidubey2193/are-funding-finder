// Server for the app. It keeps the team key out of the browser and only answers this computer.
// With APP_HOST set (see deploy/) it also answers that public address, with daily limits and without the catalogue review.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { writeDraft } from './draft.mjs';
import { chat } from './chat.mjs';
import { writeQuestion } from './question.mjs';
import { check, decide, load, reloadCatalogue, save, summary, swedishDate } from './update.mjs';

const PORT = Number(process.env.PORT) || 4173;
const ROOT = new URL('../', import.meta.url);
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const RENDER = Boolean(process.env.RENDER); // the free host, see deploy/README.md
const PUBLIC = process.env.APP_HOST || process.env.RENDER_EXTERNAL_HOSTNAME || '';
// So nobody can empty the shared credit. On this computer the limits count per start, on a public server per day.
const LIMITS = { chats: Number(process.env.MAX_CHATS) || 300, drafts: Number(process.env.MAX_DRAFTS) || 200 };
const PER_VISITOR = 20; // AI requests per ten minutes, public server only
const USAGE = new URL('data/usage.json', ROOT);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const cache = new Map();
let queue = Promise.resolve(), usage = { day: '', chats: 0, drafts: 0 };
if (PUBLIC) try { usage = JSON.parse(readFileSync(USAGE, 'utf8')); } catch { /* first start */ }
const visitors = new Map();
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

function spend(kind, visitor) {
  if (PUBLIC) {
    const day = swedishDate(), now = Date.now();
    if (usage.day !== day) usage = { day, chats: 0, drafts: 0 };
    if (visitor) {
      for (const [k, v] of visitors) if (now - v.from > 600_000) visitors.delete(k);
      const v = visitors.get(visitor) ?? { from: now, n: 0 };
      if (v.n >= PER_VISITOR) fail(429, 'Too many requests. Try again in ten minutes.');
      v.n += 1; visitors.set(visitor, v);
    }
  }
  if (usage[kind] >= LIMITS[kind]) fail(429, PUBLIC ? 'The limit for today is reached. Try again tomorrow.' : 'Limit reached. Restart the server to continue.');
  usage[kind] += 1;
  if (PUBLIC) { mkdirSync(new URL('.', USAGE), { recursive: true }); writeFileSync(USAGE, JSON.stringify(usage)); }
}

// Changes to the catalogue run one at a time.
const inTurn = (work) => { const next = queue.then(work); queue = next.catch(() => {}); return next; };
const apply = async (state) => { await save(state); await reloadCatalogue(); cache.clear(); return summary(state); };
const runCheck = () => inTurn(async () => apply(await check(await load(), { funding: await reloadCatalogue(), today: swedishDate(), log: console.log })));
async function readJson(req) {
  let text = '';
  for await (const chunk of req) { text += chunk; if (text.length > 12000) throw Object.assign(new Error('Too long'), { status: 413 }); }
  try { return JSON.parse(text) ?? {}; } catch { throw Object.assign(new Error('Bad request'), { status: 400 }); }
}

const server = createServer(async (req, res) => {
  const send = (status, body, type = 'application/json') => { res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
  try {
    // Other websites must not be able to spend the credit through the visitor's browser.
    // Everything that comes through the web server in front carries x-forwarded-for, so it can never pass as local.
    const visitor = (RENDER && req.headers['cf-connecting-ip']) || req.headers['x-forwarded-for']?.split(',').pop().trim(), local = !RENDER && !visitor && HOSTS.includes(req.headers.host), open = Boolean(PUBLIC && visitor && req.headers.host === PUBLIC);
    if (!local && !open) return send(403, { error: 'Not allowed' });
    const { pathname } = new URL(req.url, `http://${req.headers.host}`);
    if (open && /^\/(review\.html|src\/review\.js|api\/updates.*)$/.test(pathname)) return send(404, { error: 'Not found' });
    if (pathname === '/api/updates' && req.method === 'GET') return send(200, summary(await load()));
    if (pathname.startsWith('/api/')) {
      if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' || !(open ? req.headers.origin === `https://${PUBLIC}` : HOSTS.some((h) => req.headers.origin === `http://${h}`))) return send(403, { error: 'Not allowed' });
      const input = await readJson(req);
      if (pathname === '/api/updates/check') return send(200, await runCheck());
      if (pathname === '/api/updates/decide') return send(200, await inTurn(async () => apply(decide(await load(), String(input.pid), input.action, { today: swedishDate(), edits: input.edits ?? {} }))));
      if (pathname === '/api/chat') {
        spend('chats', visitor);
        return send(200, await chat(input));
      }
      const write = { '/api/draft': writeDraft, '/api/question': writeQuestion }[pathname];
      if (!write) return send(404, { error: 'Not found' });
      const key = JSON.stringify([pathname, input.org, input.fund, input.plan || '', input.question || '', input.lang, input.answers ?? null]);
      if (!cache.has(key)) {
        spend('drafts', visitor);
        cache.set(key, await write(input));
        if (cache.size > 500) cache.delete(cache.keys().next().value);
      }
      return send(200, cache.get(key));
    }
    // Only the page and its scripts are served, never .env or anything else in the folder.
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (req.method !== 'GET' || !/^((index|review)\.html|src\/[a-z0-9-]+\.(js|css))$/.test(file)) return send(404, { error: 'Not found' });
    let body = await readFile(new URL(file, ROOT));
    if (open && file === 'index.html') body = body.toString().replace(/\s*<p><a href="review\.html">.*?<\/p>/, '');
    return send(200, body, TYPES[file.split('.').pop()]);
  } catch (e) {
    console.error(e.message);
    return send(e.status || (e.code === 'ENOENT' ? 404 : 500), { error: e.status ? e.message : 'Something went wrong' });
  }
});
server.listen(PORT, RENDER ? '0.0.0.0' : '127.0.0.1', () => console.log(`Open http://localhost:${PORT}`));

// With --daily the sources are checked once per day while the app is running.
if (process.argv.includes('--daily')) {
  const daily = async () => { try { if ((await load()).run?.date !== swedishDate()) await runCheck(); } catch (e) { console.error(`Daily check: ${e.message}`); } };
  daily(); setInterval(daily, 3600_000);
}
