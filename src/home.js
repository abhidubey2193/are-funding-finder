// The start page (every opportunity) and the list of organisations behind each one.
(function () {
  function make({ $, el, t: getT, link, button, quiet, fundName, sectorLabel, town, orgNo, statusText, overview, followed }) {
    const TYPES = { grant: 'Grants', tax: 'Tax relief', loan: 'Loans' }, STATES = ['open', 'confirm', 'upcoming', 'expected', 'closed'], PAGE = 100;
    let type = 'all', openOnly = false, list = { id: null, text: '', sector: '', all: false };
    const num = (n) => n.toLocaleString(getT().locale);
    const usable = (o) => ['open', 'confirm'].includes(o.status.state);

    function countText(o) {
      const t = getT(), n = o.fit.length || o.doubt.length, vars = { n: num(n) };
      if (!n) return t('No organisation in Åre fits');
      if (o.group === 'closed') return t('Closed. {n} organisations in Åre could fit if it opens again', vars);
      if (!o.fit.length) return t('{n} organisations in Åre could fit, but check one thing first', vars);
      if (!usable(o)) return t(n === 1 ? '1 organisation in Åre may be eligible when it opens' : '{n} organisations in Åre may be eligible when it opens', vars);
      return t(n === 1 ? '1 organisation in Åre may be eligible' : '{n} organisations in Åre may be eligible', vars);
    }
    function card(o) {
      const t = getT(), e = o.entry, n = o.fit.length + o.doubt.length;
      return el('li', { className: `opp${o.group === 'closed' ? ' shut' : ''}` },
        el('p', { className: `status ${o.status.state}${o.status.soon ? ' soon' : ''}`, textContent: statusText(o) }),
        el('h3', { textContent: fundName(e) }), el('p', { className: 'meta', textContent: e.funder }),
        el('p', { textContent: t(e.summary) }), el('p', { className: 'sum', textContent: t(e.amount) }),
        el('p', {}, link(e.url, t('Official page'))),
        n ? el('a', { className: 'who', href: `#fund/${e.id}`, textContent: countText(o) }) : el('p', { className: 'who none', textContent: countText(o) }));
    }
    function renderHome() {
      const t = getT(), all = overview().filter((o) => !openOnly || usable(o));
      const chip = (k, label) => {
        const b = button(`${t(label)} (${k === 'all' ? all.length : all.filter((o) => o.entry.type === k).length})`, () => { type = k; renderHome(); $('opps').querySelector('.chips [aria-pressed=true]').focus(); });
        b.setAttribute('aria-pressed', String(type === k));
        return b;
      };
      const box = el('input', { type: 'checkbox', checked: openOnly });
      box.addEventListener('change', () => { openOnly = box.checked; renderHome(); $('opps').querySelector('.check input').focus(); });
      const chips = el('div', { className: 'chips', role: 'group' }, chip('all', 'All types'), ...Object.entries(TYPES).map(([k, v]) => chip(k, v)));
      chips.setAttribute('aria-label', t('Type of support'));
      const order = (a, b) => Number(!!b.status.soon) - Number(!!a.status.soon) || STATES.indexOf(a.status.state) - STATES.indexOf(b.status.state) || b.fit.length - a.fit.length;
      $('opps').replaceChildren(...[followed(),
        el('div', { className: 'opp-bar' }, chips, el('label', { className: 'check' }, box, el('span', { textContent: t('Open only') }))),
        quiet(t('The numbers count organisations that public records do not rule out. They still have to confirm the rest, and the funder decides.')),
        ...Object.entries(TYPES).filter(([k]) => type === 'all' || type === k).map(([k, label]) => {
          const items = all.filter((o) => o.entry.type === k).sort(order);
          return items.length ? el('section', {}, el('h2', { textContent: `${t(label)} (${items.length})` }), el('ul', { className: 'opp-list' }, ...items.map(card))) : null;
        })].filter(Boolean));
    }

    // ---- Organisations for one opportunity ----
    function row({ c, f }) {
      const t = getT();
      return el('li', {}, el('a', { className: 'row org', href: `#${c.org}` },
        el('strong', { textContent: c.name }), el('span', { textContent: [orgNo(c.org), sectorLabel(c.sector), town(c.town)].join(' · ') }),
        c.noAds ? el('span', { textContent: t('Has opted out of advertising') }) : null,
        f.score ? el('b', { textContent: t('Score {n} of 100', { n: f.score.total }) }) : null));
    }
    function renderFund(id) {
      const t = getT(), o = overview().find((x) => x.entry.id === id), e = o.entry;
      if (list.id !== id) list = { id, text: '', sector: '', all: false };
      const everyone = [...o.fit, ...o.doubt], out = el('div', { className: 'org-out' });
      const search = el('input', { type: 'search', value: list.text, autocomplete: 'off' }), sector = el('select', {}, el('option', { value: '', textContent: t('All activities') }),
        ...[...new Set(everyone.map((x) => x.c.sector ?? 'unknown'))].map((s) => [s, sectorLabel(s === 'unknown' ? null : s)]).sort((a, b) => a[1].localeCompare(b[1], t.locale)).map(([value, textContent]) => el('option', { value, textContent })));
      sector.value = list.sector;
      const count = el('p', { className: 'quiet' });
      count.setAttribute('role', 'status');
      const byScore = (a, b) => (b.f.score?.total ?? 0) - (a.f.score?.total ?? 0) || a.c.name.localeCompare(b.c.name, 'sv');
      function fill() {
        const keep = new Set(globalThis.Scan.search(everyone.map((x) => x.c), { text: list.text, sector: list.sector }));
        const part = (items) => items.filter((x) => keep.has(x.c)).sort(byScore), fit = part(o.fit), doubt = part(o.doubt);
        count.textContent = list.text.trim() || list.sector ? t('{n} of {total} organisations', { n: num(fit.length + doubt.length), total: num(everyone.length) }) : '';
        const rows = (items) => el('ul', { className: 'orgs' }, ...(list.all ? items : items.slice(0, PAGE)).map(row));
        const more = (items) => (!list.all && items.length > PAGE ? button(t('Show all {n}', { n: num(items.length) }), () => { list.all = true; fill(); }) : null);
        const reasons = [...new Set(doubt.flatMap((x) => x.f.warnings))];
        out.replaceChildren(...[
          fit.length ? el('section', {}, el('h2', { textContent: `${t(o.group === 'closed' ? 'Could fit if it opens again' : 'May be eligible')} (${num(fit.length)})` }), rows(fit), more(fit)) : null,
          doubt.length ? el('section', {}, el('h2', { textContent: `${t('Something to check first')} (${num(doubt.length)})` }), ...reasons.map((x) => el('p', { className: 'tip', textContent: x })), rows(doubt), more(doubt)) : null,
          fit.length + doubt.length ? null : el('p', { className: 'empty', textContent: t('No organisation matches the search.') })].filter(Boolean));
      }
      search.addEventListener('input', () => { list.text = search.value; fill(); });
      sector.addEventListener('input', () => { list.sector = sector.value; fill(); });
      fill();
      $('fund-out').replaceChildren(
        el('div', { className: 'company-head' }, el('a', { className: 'back', href: '#', textContent: t('All opportunities') }), el('h1', { textContent: fundName(e), tabIndex: -1 }),
          el('p', { textContent: `${t({ grant: 'Grant', tax: 'Tax relief', loan: 'Loan' }[e.type])} · ${e.funder}` }),
          el('p', { className: `status ${o.status.state}${o.status.soon ? ' soon' : ''}`, textContent: statusText(o) }),
          el('p', {}, `${t(e.summary)} `, el('strong', { textContent: t(e.amount) })),
          el('p', {}, link(e.url, t('Official page')))),
        el('p', { className: 'lead', textContent: countText(o) }),
        quiet(t('Public records do not rule these organisations out. They still have to confirm what they want to fund and the other conditions, and the funder decides.')),
        el('div', { className: 'filters' }, el('label', {}, el('span', { textContent: t('Company name or organisation number') }), search), el('label', {}, el('span', { textContent: t('Main activity') }), sector)),
        count, out);
    }
    return { renderHome, renderFund, countText };
  }
  globalThis.Home = { make };
})();
