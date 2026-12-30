(function () {
  const { matchAll, toIcs } = globalThis.Matcher;
  const LANG_KEY = 'are-funding-language';
  let t = globalThis.I18N.make('en');
  const form = document.getElementById('profile');
  const NEEDS = { hire: 'Hire someone', equipment: 'Equipment', premises: 'Buildings or premises', development: 'Develop the business', marketing: 'Marketing', training: 'Training', export: 'Sell abroad', energy: 'Save or make energy', circular: 'Reuse and less waste', research: 'Research or new product', cash: 'Working capital', event: 'An event', community: 'Local community project' };
  const NUMBERS = ['budget', 'employees', 'payroll', 'newSalary'];
  const EXAMPLES = {
    cafe: { type: 'company', location: 'are', sector: 'restaurant', legalForm: 'ab', employees: 1, payroll: 38000, newSalary: 30000, budget: 55000, started: 'no', partner: 'no', needs: ['hire', 'equipment'] },
    event: { type: 'company', location: 'are', sector: 'restaurant', legalForm: 'ab', employees: 3, payroll: 90000, budget: 200000, started: 'no', partner: 'no', needs: ['event', 'community'] },
    cheese: { type: 'company', location: 'are', sector: 'foodmaking', legalForm: 'ab', employees: 4, payroll: 130000, budget: 600000, started: 'no', partner: 'no', needs: ['equipment', 'development', 'energy'] },
    village: { type: 'association', location: 'are', sector: 'culture', budget: 300000, started: 'no', partner: 'no', needs: ['community', 'premises', 'event'] },
  };
  const GROUPS = [
    ['now', 'Open now, and your answers fit', ''],
    ['check', 'Possible, with something to check', 'Confirm these points before you spend time applying.'],
    ['later', 'Coming up', 'Not confirmed as open today.'],
    ['closed', 'Closed', 'These would suit you, but you cannot apply now.'],
  ];
  const TYPE = { grant: 'Grant', loan: 'Loan', tax: 'Tax relief' };
  const KEY = 'are-funding-profile';

  function el(tag, props = {}, ...children) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children.filter((c) => c !== null && c !== undefined && c !== ''));
    return n;
  }

  for (const [value, label] of Object.entries(NEEDS)) {
    document.getElementById('needs').append(el('label', {}, el('input', { type: 'checkbox', name: 'needs', value }), el('span', { textContent: label })));
  }

  function read() {
    const data = new FormData(form), p = {};
    for (const [k, v] of data) if (k !== 'needs' && v !== '') p[k] = NUMBERS.includes(k) ? Number(v) : v;
    p.needs = data.getAll('needs');
    if (p.type && !['company', 'starting'].includes(p.type)) for (const k of ['legalForm', 'employees', 'payroll', 'newSalary']) delete p[k];
    if (!p.needs.includes('hire')) delete p.newSalary;
    return p;
  }
  function fill(p) {
    form.reset();
    for (const [k, v] of Object.entries(p)) {
      if (k === 'needs') for (const box of form.querySelectorAll('[name=needs]')) box.checked = v.includes(box.value);
      else if (form.elements[k]) form.elements[k].value = v;
    }
    render();
  }

  const statusText = (f, lang = t) => statusIn(f.status, lang);
  function statusIn(s, t) {
    const date = s.date && t.date(s.date);
    if (s.state === 'open' && s.date) {
      if (s.days === 0) return t('Closes {date} (today)', { date });
      if (s.days === 1) return t('Closes {date} (1 day left)', { date });
      return s.soon ? t('Closes {date} ({days} days left)', { date, days: s.days }) : t('Closes {date}', { date });
    }
    if (s.state === 'upcoming') return t(s.text.startsWith('Prelim') ? 'Opens {date}, closes {closes} (preliminary)' : 'Opens {date}, closes {closes}', { date, closes: t.date(s.closes) });
    if (s.state === 'expected' && s.date) return t('Next expected deadline {date}. Confirm the round first.', { date });
    return t(s.text);
  }

  function calendarButton(r) {
    const b = el('button', { type: 'button', textContent: t('Add date to calendar') });
    b.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([toIcs(r, new Date(), t)], { type: 'text/calendar' }));
      el('a', { href: url, download: `${r.entry.id}.ics` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    return b;
  }

  function card(r) {
    const { entry: e } = r;
    const list = (title, items) => el('div', {}, el('h4', { textContent: title }), el('ul', {}, ...items.map((t) => el('li', { textContent: t }))));
    const login = globalThis.Login.service(e, r.status.state);
    const actions = el('p', { className: 'actions' }, login ? el('a', { className: 'primary', href: login.url, target: '_blank', rel: 'noopener', textContent: t(login.label), title: `${login.name}. ${t(login.note)}` }) : null, el('a', { href: e.url, target: '_blank', rel: 'noopener', textContent: t('Official page, {funder}', { funder: e.funder.split(' + ')[0] }) }));
    if (r.status.date) actions.append(calendarButton(r));
    return el('article', { className: `card ${r.group}`, id: `r-${e.id}` },
      el('p', { className: 'meta', textContent: `${t(TYPE[e.type])} · ${e.funder}${e.together ? ` · ${t('Apply together')}` : ''}` }),
      t.lang === 'sv' ? el('h3', { textContent: e.nameSv }) : el('h3', {}, e.name, ' ', el('span', { lang: 'sv', textContent: e.nameSv })),
      el('p', { textContent: t(e.summary) }),
      el('p', { className: 'amount' }, el('strong', { textContent: r.estimate || t(e.amount) }), r.estimate ? el('span', { textContent: t('Rule: {amount}', { amount: t(e.amount) }) }) : null),
      el('p', { className: `status${r.status.soon ? ' soon' : ''}`, textContent: statusText(r) }),
      r.status.later?.length ? el('p', { className: 'quiet', textContent: t('Later rounds close {dates}.', { dates: t.list(r.status.later.map(t.date)) }) }) : null,
      r.checks.length ? list(t('Check first'), r.checks) : null,
      el('details', {}, el('summary', { textContent: t('Conditions and how to apply') }),
        r.met.length ? list(t('Your answers fit'), r.met) : null, list(t('Also required'), e.conditions.map((c) => t(c))),
        el('p', { textContent: t(e.how) }), 
        ...(e.more ?? []).map((m) => el('p', {}, el('a', { href: m.url, target: '_blank', rel: 'noopener', textContent: t('More official information') }))),
        el('p', { className: 'quiet', textContent: t('Source read {date}', { date: t.date(e.checked) }) })),
      actions);
  }

  function partnerCard({ partner: o, shared, funds }) {
    const fund = (f) => el('li', {},
      el('a', { href: f.entry.url, target: '_blank', rel: 'noopener', textContent: t.lang === 'sv' ? f.entry.nameSv : f.entry.name }), `, ${f.entry.funder}`,
      el('span', { className: 'line', textContent: f.lead === 'user' ? t('You could lead the application.') : t('They would lead. You cannot apply for this one yourself.') }),
      el('span', { className: 'line', textContent: statusText(f) }),
      f.checks.length ? el('span', { className: 'line', textContent: t('Check first: {checks}', { checks: f.checks.join(' ') }) }) : null);
    return el('article', { className: 'card partner', id: `p-${o.id}` },
      el('p', { className: 'made-up', textContent: t('Made-up example') }),
      el('h3', { textContent: t(o.title) }),
      el('dl', {},
        el('dt', { textContent: t('Shared goals') }), el('dd', { textContent: shared.map((n) => t(NEEDS[n])).join(', ') }),
        el('dt', { textContent: t('Brings') }), el('dd', { textContent: t(o.brings) }),
        el('dt', { textContent: t('Wants') }), el('dd', { textContent: t(o.wants) })),
      el('h4', { textContent: t('You could look into together') }), el('ul', {}, ...funds.map(fund)));
  }

  function partnerSection(p) {
    const found = globalThis.Teams.suggest(globalThis.FUNDING, p, globalThis.DEMO_PARTNERS, new Date(), t);
    if (!found.length) return null;
    return el('section', { id: 'partners' }, el('h2', { textContent: t('Apply together: example partners') }),
      el('p', { className: 'tip', textContent: t('These partners are made up to show the idea. To find a real one, ask the Leader Grogrund office or, for food innovation, Jordbruksverket’s innovation support.') }),
      ...found.map(partnerCard));
  }

  function render() {
    const p = read();
    document.getElementById('company-fields').hidden = !!p.type && !['company', 'starting'].includes(p.type);
    document.getElementById('salary-field').hidden = !p.needs.includes('hire');
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
    const summary = document.getElementById('summary'), groups = document.getElementById('groups');
    if (!p.type || !p.needs.length) {
      summary.textContent = t('Enter details about the organisation and its planned activities to identify funding opportunities it may be eligible for.');
      groups.replaceChildren();
      return;
    }
    const results = matchAll(globalThis.FUNDING, p, new Date(), t);
    const by = (g) => results.filter((r) => r.group === g);
    const n = by('now').length, c = by('check').length;
    summary.textContent = t('{n} open and fitting, {c} to check. Amounts are maximums. Do not add them up, because one support can reduce another.', { n, c });
    const out = [];
    if (p.type === 'group') out.push(el('p', { className: 'tip', textContent: t('Most local funds need an organisation number. Forming an association, or applying through an existing one, opens more options.') }));
    for (const [key, title, note] of GROUPS) {
      const items = by(key);
      if (items.length) out.push(el('section', {}, el('h2', { textContent: `${t(title)} (${items.length})` }), note ? el('p', { className: 'quiet', textContent: t(note) }) : null, ...items.map(card)));
      if (key === 'now') { const s = partnerSection(p); if (s) out.push(s); }
    }
    const no = by('no');
    if (no.length) out.push(el('details', { className: 'no' }, el('summary', { textContent: t('Does not fit your answers ({n})', { n: no.length }) }),
      el('ul', {}, ...no.map((r) => el('li', {}, el('a', { href: r.entry.url, target: '_blank', rel: 'noopener', textContent: t.lang === 'sv' ? r.entry.nameSv : r.entry.name }), ` ${t('needs: {rules}', { rules: r.fails.join('; ') })}`)))));
    groups.replaceChildren(...out);
  }

  // The page is written in English; remember each original text so we can switch back and forth.
  for (const o of form.elements.sector.options) o.dataset.en = o.textContent.trim();
  const texts = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (
    n.data.trim() && !n.parentElement.closest('script, #results, #scan-out, #scan-aside, #apply, #scan-list, #scan-count, #scan-sector, #opps, #fund-out, .languages') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
  while (walker.nextNode()) texts.push([walker.currentNode, walker.currentNode.data.trim()]);
  const labelled = [...document.querySelectorAll('[aria-label]')].map((n) => [n, n.getAttribute('aria-label')]);

  function setLanguage(lang) {
    t = globalThis.I18N.make(lang);
    document.documentElement.lang = lang;
    document.title = t('Åre Funding Finder');
    for (const [node, text] of texts) node.data = `${t(text)} `;
    for (const [node, text] of labelled) node.setAttribute('aria-label', t(text));
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    render();
    document.dispatchEvent(new Event('app-language'));
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => {
    setLanguage(b.dataset.lang);
    try { localStorage.setItem(LANG_KEY, b.dataset.lang); } catch { /* private mode */ }
  });

  form.addEventListener('input', render);
  form.addEventListener('submit', (e) => e.preventDefault());
  for (const b of form.querySelectorAll('[data-example]')) b.addEventListener('click', () => fill(EXAMPLES[b.dataset.example]));
  document.getElementById('clear').addEventListener('click', () => fill({}));
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* nothing saved */ }
  let lang = null;
  try { lang = localStorage.getItem(LANG_KEY); } catch { /* nothing saved */ }
  fill(saved);
  setLanguage(['sv', 'en'].includes(lang) ? lang : /^sv\b/i.test(navigator.language) ? 'sv' : 'en');
  globalThis.App = { el, statusText, calendarButton, fill, NEEDS, TYPE, t: () => t };
})();
