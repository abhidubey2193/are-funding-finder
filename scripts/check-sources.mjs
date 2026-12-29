// Fetches every official page and checks that the phrases our data relies on are still there.
import '../src/imported.js';
import '../src/funding.js';
import { fetchPage, has, toText } from './page.mjs';

const pages = new Map();
const load = (url) => { if (!pages.has(url)) pages.set(url, fetchPage(url).then((h) => toText(h, { whole: true }))); return pages.get(url); };
const results = await Promise.all(globalThis.FUNDING.map(async (e) => {
  try {
    const missing = [];
    for (const p of [e, ...(e.more ?? [])]) { const text = await load(p.url); missing.push(...p.evidence.filter((s) => !has(text, s))); }
    return [!missing.length, missing.length ? `CHANGED  ${e.id}: not found: ${missing.join(' | ')}` : `ok       ${e.id}`];
  } catch (err) { return [false, `FAILED   ${e.id}: ${err.message}`]; }
}));
for (const [, line] of results) console.log(line);
const ok = results.filter(([x]) => x).length;
console.log(`\n${ok} of ${results.length} entries confirmed`);
process.exitCode = ok === results.length ? 0 : 1;
