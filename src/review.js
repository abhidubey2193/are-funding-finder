// The review page: a person decides about every new or changed fund before it reaches the catalogue.
(function () {
  const LANG_KEY = 'are-funding-language';
  const TEXT = {
    needs: { hire: 'Hire someone', equipment: 'Equipment', premises: 'Buildings or premises', development: 'Develop the business', marketing: 'Marketing', training: 'Training', export: 'Sell abroad', energy: 'Save or make energy', circular: 'Reuse and less waste', research: 'Research or new product', cash: 'Working capital', event: 'An event', community: 'Local community project' },
    types: { company: 'Single businesses', association: 'Associations and other organisations', public: 'Public bodies' },
    fields: { summary: 'What it is for', applicants: 'Who can apply', purposes: 'Purpose', amount: 'Amount', opens: 'Opens', closes: 'Closes', counties: 'Where', condition: 'Condition' },
    problems: {
      quote: 'Left out, because the quote is not on the page: {what}', number: 'Left out, because a number is not in the quote: {what}', missing: 'Not found on the page: {what}',
      'missed-date': 'The AI missed the closing date. A fixed rule found it.', 'assumed-year': 'The page gives no year for a date. We worked it out.', 'date-order': 'The closing date was before the opening date, so it was left out.', 'page-differs': 'The page gives two different opening dates. We use the one at the top.', 'totals-differ': 'The page gives different totals, in SEK million: {what}',
    },
  };
  const main = document.getElementById('review');
  let t = globalThis.I18N.make('en'), data = null, busy = false, message = '';

  function el(tag, props = {}, ...children) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== ''));
    return n;
  }
  const button = (textContent, onClick, className = '') => { const b = el('button', { type: 'button', textContent, className, disabled: busy }); b.addEventListener('click', onClick); return b; };
  const link = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener' });
  const field = (k) => t(TEXT.fields[k.split(' ')[0]] ?? k);
  const said = (f) => (t.lang === 'sv' ? f.sv : f.en);
  const quote = (q) => el('q', { textContent: q, lang: 'sv' });

  async function call(path, body) {
    const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    const out = await res.json();
    if (!res.ok) throw new Error(out.error);
    return out;
  }
  async function act(path, body, done) {
    busy = true; message = path.endsWith('check') ? t('Checking the sources. This takes up to a minute.') : ''; render();
    try { data = await call(path, body); message = done; } catch (e) { message = t('That did not work: {error}', { error: e.message }); }
    busy = false; render();
    document.getElementById('review-status').focus();
  }
  const decide = (p, action, done, edits) => act('/api/updates/decide', { pid: p.pid, action, edits }, done);

  function choices(name, labels, chosen) {
    return el('fieldset', {}, el('legend', { textContent: name }), el('div', { className: 'needs' }, Object.entries(labels).map(([value, label]) => el('label', {}, el('input', { type: 'checkbox', value, checked: chosen.includes(value) }), el('span', { textContent: t(label) })))));
  }
  const picked = (set) => [...set.querySelectorAll('input:checked')].map((i) => i.value);
  const dates = (r) => (r?.closes ? t(r.opens ? '{opens} to {closes}' : 'Closes {closes}', { opens: r.opens && t.date(r.opens), closes: t.date(r.closes) }) : t('No date'));

  function facts(f) {
    const row = (key, value, q) => (q ? el('div', {}, el('dt', { textContent: field(key) }), el('dd', {}, el('strong', { textContent: value }), quote(q))) : null);
    return el('dl', { className: 'facts' },
      f.summary && row('summary', said(f.summary), f.summary.quote), f.applicants && row('applicants', said(f.applicants), f.applicants.quote), f.amount && row('amount', said(f.amount), f.amount.quote),
      f.opens && row('opens', t.date(f.opens.date), f.opens.quote), f.closes && row('closes', t.date(f.closes.date), f.closes.quote),
      f.rolling && row('closes', t('Open all year'), f.rolling.quote), f.place && row('counties', f.place.all ? t('All of Sweden') : t.list(f.place.counties), f.place.quote), f.conditions.map((c) => row('condition', said(c), c.quote)));
  }
  const problems = (f) => (f?.problems.length ? el('div', { className: 'tip' }, el('strong', { textContent: t('Look at this first') }), el('ul', {}, f.problems.map((p) => el('li', { textContent: t(TEXT.problems[p.code], { what: p.values ? t.list(p.values) : field(p.key) }) })))) : null);
  const head = (p, label) => el('div', {}, el('p', { className: 'meta', textContent: label }), el('h3', { textContent: t.lang === 'en' && p.facts?.nameEn ? p.facts.nameEn : p.name }), link(p.url, t('Read the official page')));

  function newCard(p) {
    const types = choices(t('Who can apply'), TEXT.types, p.facts.applicants?.types ?? []), needs = choices(t('What it can pay for'), TEXT.needs, p.facts.purposes?.values ?? []);
    return el('article', { className: 'fund' }, head(p, t('New from {funder}', { funder: p.funder })),
      p.area === 'unclear' ? el('p', { className: 'tip', textContent: t('It is unclear whether this covers Åre. Check the location before you approve.') }) : null,
      p.advice ? el('div', { className: 'advice' }, el('strong', { textContent: t(p.advice.action === 'approve' ? 'Suggestion: approve' : 'Suggestion: leave out') }), el('p', { textContent: said(p.advice) })) : null,
      problems(p.facts), facts(p.facts), el('p', { className: 'quiet', textContent: p.apply ? t('Applicants get a login button to the official application service while the call is open.') : t('The page has no link to an application service yet.') }), types, needs,
      el('p', { className: 'actions' }, button(t('Approve'), () => decide(p, 'approve', t('Approved: {name}', { name: p.name }), { types: picked(types), needs: picked(needs) }), 'primary'), button(t('Leave out'), () => decide(p, 'reject', t('Left out: {name}', { name: p.name }))), p.apply ? link(p.apply, t('Application service')) : null));
  }
  function changedCard(p) {
    const now = globalThis.FUNDING.find((e) => e.id === p.id)?.window.rounds?.[0], next = p.facts?.closes && { opens: p.facts.opens?.date, closes: p.facts.closes.date };
    const differs = next && (next.closes !== now?.closes || (next.opens && next.opens !== now?.opens)), done = t('Saved: {name}', { name: p.name });
    const side = (title, items) => el('div', {}, el('h4', { textContent: title }), items.length ? el('ul', {}, items.map((x) => el('li', { textContent: x, lang: 'sv' }))) : el('p', { className: 'quiet', textContent: t('Nothing') }));
    return el('article', { className: 'fund' }, head(p, p.kind === 'gone' ? t('The official page is gone') : t('The official page has changed')),
      p.kind === 'gone' ? null : [
        p.lost.length ? el('div', { className: 'tip' }, el('strong', { textContent: t('No longer on the page') }), el('ul', {}, p.lost.map((x) => el('li', {}, quote(x))))) : null,
        el('div', { className: 'evidence' }, side(t('Removed'), p.removed), side(t('Added'), p.added)),
        differs ? el('p', {}, t('Dates in the catalogue: {now}. On the page: {next}.', { now: dates(now), next: dates(next) })) : null, problems(p.facts), p.facts ? el('details', {}, el('summary', { textContent: t('What the page says now') }), facts(p.facts)) : null],
      el('p', { className: 'actions' },
        p.kind === 'changed' ? button(t('Still correct'), () => decide(p, 'same', done), differs || p.lost.length ? '' : 'primary') : null,
        p.kind === 'changed' && differs && !p.imported ? button(t('Use the new dates'), () => decide(p, 'dates', done)) : null,
        p.kind === 'changed' && p.imported && p.facts ? button(t('Use the new facts'), () => decide(p, 'replace', done)) : null,
        p.imported ? button(t('Remove from the catalogue'), () => decide(p, 'remove', t('Removed: {name}', { name: p.name }))) : null),
      p.imported ? null : el('p', { className: 'quiet', textContent: t('This entry was written by hand. If anything other than the dates is wrong, it must be corrected in the file src/funding.js.') }));
  }

  function render() {
    document.documentElement.lang = t.lang; document.title = t('Catalogue updates');
    document.getElementById('brand').textContent = t('Åre Funding Finder');
    document.getElementById('bar').ariaLabel = t('Main'); document.getElementById('languages').ariaLabel = t('Language');
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === t.lang));
    const status = el('p', { id: 'review-status', role: 'status', tabIndex: -1, textContent: message });
    if (!data) { main.replaceChildren(el('h1', { textContent: t('Catalogue updates') }), status); return; }
    const { run: r, proposals, left, approved, rejected } = data, changed = proposals.filter((p) => p.kind !== 'new'), fresh = proposals.filter((p) => p.kind === 'new').sort((a, b) => (b.advice?.action === 'approve') - (a.advice?.action === 'approve'));
    const section = (title, cards) => (cards.length ? el('section', { className: 'ranking' }, el('h2', { textContent: title }), cards) : null);
    const more = (title, items) => (items.length ? el('details', { className: 'no' }, el('summary', { textContent: title }), el('ul', {}, items)) : null);
    main.replaceChildren(
      el('div', { className: 'review-head' }, el('h1', { textContent: t('Catalogue updates') }),
        el('p', { textContent: t('Nothing here reaches the catalogue until you approve it. Compare each fact with the quote from the official page.') }),
        el('p', { className: 'actions' }, button(t('Check the sources now'), () => act('/api/updates/check', {}, t('The check is done.')), proposals.length ? '' : 'primary'), r ? el('span', { className: 'quiet', textContent: t('Last checked {date}', { date: t.date(r.date) }) }) : null), status,
        r ? el('p', { className: 'quiet', textContent: t('{watched} known pages were read and {changed} had changed. {found} links were on the lists: {closed} were closed calls and {other} were for other counties. The AI read {ai} pages.', { watched: r.watched, changed: r.changed, found: r.found, closed: r.closed, other: r.otherArea, ai: r.ai }) }) : null,
        r?.waiting ? el('p', { className: 'tip', textContent: t('{n} pages wait for the next check because of the limit per run.', { n: r.waiting }) }) : null,
        r?.errors.length ? el('div', { className: 'tip' }, el('strong', { textContent: t('These could not be checked') }), el('ul', {}, r.errors.map((e) => el('li', { textContent: `${e.what}: ${e.error}` })))) : null),
      ...[section(t('Changed pages ({n})', { n: changed.length }), changed.map(changedCard)), section(t('New calls ({n})', { n: fresh.length }), fresh.map(newCard)),
        proposals.length ? null : el('p', { className: 'empty', textContent: t('Nothing is waiting for you.') }),
        more(t('Not for Åre ({n})', { n: left.length }), left.map((x) => el('li', {}, link(x.url, x.name), ` ${t.list(x.places)}`))),
        more(t('Approved ({n})', { n: approved.length }), approved.map((x) => el('li', {}, link(x.url, t.lang === 'sv' ? x.nameSv : x.name)))),
        more(t('Left out by you ({n})', { n: rejected.length }), rejected.map((x) => el('li', {}, link(x.url, x.name))))].filter(Boolean));
  }

  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { t = globalThis.I18N.make(b.dataset.lang); try { localStorage.setItem(LANG_KEY, b.dataset.lang); } catch { /* private mode */ } render(); });
  let lang = null;
  try { lang = localStorage.getItem(LANG_KEY); } catch { /* nothing saved */ }
  t = globalThis.I18N.make(['sv', 'en'].includes(lang) ? lang : navigator.language.startsWith('sv') ? 'sv' : 'en');
  render();
  call('/api/updates').then((d) => { data = d; render(); }).catch(() => { message = t('This page needs the local server. Run npm start.'); render(); });
})();
