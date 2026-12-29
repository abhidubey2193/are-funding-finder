// Reads official pages as plain text. Shared by the source check and the catalogue update.
const NAMED = { aring: 'å', auml: 'ä', ouml: 'ö', Aring: 'Å', Auml: 'Ä', Ouml: 'Ö', eacute: 'é', ndash: '–', mdash: '—', rsquo: '’', quot: '"', nbsp: ' ', amp: '&', shy: '', lt: '<', gt: '>' };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&(\w+);/g, (m, n) => NAMED[n] ?? m);

export function toText(html, { whole = false } = {}) {
  // Contact forms hold hidden spam traps that change on every visit.
  const body = whole ? html : (html.match(/<main[\s\S]*<\/main>/i)?.[0] ?? html).replace(/<form\b[\s\S]*?<\/form>/gi, ' ');
  return decode(body.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}
// Tags split words differently from page to page, so quotes are compared without spaces.
const tight = (s) => s.toLowerCase().replace(/[\s\u00ad\u200b\u2060\ufeff]+/g, '').replace(/[“”„"]/g, '"').replace(/[’‘]/g, "'");
export const has = (text, quote) => tight(quote).length > 2 && tight(text).includes(tight(quote));

export async function fetchPage(url, call = fetch) {
  const res = await call(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.text();
}
