(function () {
  const { Scan, Follow, FUNDING, COMPANIES, DECISIONS, GRANTS, App } = globalThis;
  const { el, statusText, calendarButton, NEEDS, TYPE } = App;
  const companies = COMPANIES.items.map(Scan.expand);
  const byOrg = new Map(companies.map((c) => [c.org, c]));
  const PAGE = 24, TOP = 3;
  const $ = (id) => document.getElementById(id);
  let t = App.t(), fundId = null, following = globalThis.Follow.load(), cached = null, selected = null, shown = PAGE, answers = {}, tab = 'grant';
  const FORM = { ab: 'Limited company', ek: 'Economic association', ideell: 'Non-profit association' };
  const link = (href, textContent, className = '') => el('a', { href, textContent, className, target: '_blank', rel: 'noopener' });
  const button = (textContent, onClick, className = '') => { const b = el('button', { type: 'button', textContent, className }); b.addEventListener('click', onClick); return b; };
  const orgNo = (o) => `${o.slice(0, 6)}-${o.slice(6)}`;
  const fundName = (e) => (t.lang === 'sv' ? e.nameSv : e.name);
  const sectorLabel = (s) => (s ? t([...document.querySelector('#profile [name=sector]').options].find((o) => o.value === s).dataset.en) : t('Unknown activity'));
  const town = (s) => s.toLocaleLowerCase('sv').replace(/(^|[\s-])\p{L}/gu, (m) => m.toLocaleUpperCase('sv'));
  const quiet = (textContent) => el('p', { className: 'quiet', textContent });
  const panel = (title, ...body) => el('section', { className: 'panel' }, el('h3', { textContent: title }), ...body);
  const list = (items, className = '') => el('ul', { className }, ...items.map((x) => el('li', {}, x)));

  const overview = () => (cached ??= Scan.overview(FUNDING, companies.filter((c) => c.local), new Date(), t)); // the counts say "in Åre"
  const supported = new Set(GRANTS.awards.map((g) => g.org));
  const home = globalThis.Home.make({ $, el, t: () => t, link, button, quiet, fundName, sectorLabel, town, orgNo, statusText, overview, followed: followedSection });

  // ---- Following ----
  const CHANGE = { new: 'New support that may fit', opened: 'Now open', closing: 'Closes soon', date: 'New date', closed: 'Has closed', gone: 'No longer fits or is no longer listed' };
  const news = (c) => (following[c.org] ? Follow.changes(following[c.org].seen, Scan.roadmap(FUNDING, c, new Date(), t)) : []);
  function setFollow(c, on) {
    following = Follow.load(); // another tab may have changed it
    if (on) following[c.org] = { since: new Date().toLocaleDateString('sv-SE'), seen: Follow.snapshot(Scan.roadmap(FUNDING, c, new Date(), t)) }; else delete following[c.org];
    Follow.save(following);
  }
  function followButton(c) {
    const on = !!following[c.org], b = button(t(on ? 'Following' : 'Follow'), () => { setFollow(c, !on); renderOut(); $('scan-out').querySelector('.follow button').focus(); }, on ? '' : 'primary');
    b.setAttribute('aria-pressed', String(on));
    return el('div', { className: 'follow' }, b, button(t('Notify the organisation'), () => openNotify(c)), quiet(t(on ? 'New support, opening dates and deadlines show up here and on the start page. Saved in this browser only.' : 'Follow to see new support, opening dates and deadlines for this organisation.')));
  }
  // The message is written here and sent from the user's own email program.
  function openNotify(c) {
    const box = $('apply'), T = { sv: globalThis.I18N.make('sv'), en: globalThis.I18N.make('en') };
    const funds = Scan.roadmap(FUNDING, c, new Date(), t).funds, first = funds.find((f) => f.entry.id === lastFund) ?? funds[0];
    const fund = el('select', {}, ...['grant', 'tax', 'loan'].map((k) => el('optgroup', { label: t({ grant: 'Grants', tax: 'Tax relief', loan: 'Loans' }[k]) }, ...funds.filter((f) => f.entry.type === k).map((f) => el('option', { value: f.entry.id, textContent: fundName(f.entry) })))));
    const lang = el('select', {}, el('option', { value: 'sv', textContent: 'Svenska' }), el('option', { value: 'en', textContent: 'English' }));
    const subject = el('input', { type: 'text' }), body = el('textarea', { rows: 14 }), mail = el('a', { className: 'primary', textContent: t('Open in email') });
    const status = el('p', { className: 'quiet' });
    status.setAttribute('role', 'status');
    fund.value = first.entry.id; lang.value = 'sv';
    const link2 = () => { mail.href = globalThis.Notify.mailto({ subject: subject.value, body: body.value }); };
    const write = () => {
      const tt = T[lang.value], f = Scan.roadmap(FUNDING, c, new Date(), tt).funds.find((x) => x.entry.id === fund.value), m = globalThis.Notify.message(c, f, tt, statusText(f, tt));
      subject.value = m.subject; body.value = m.body; subject.lang = body.lang = lang.value; status.textContent = ''; link2();
    };
    for (const x of [fund, lang]) x.addEventListener('change', write);
    for (const x of [subject, body]) x.addEventListener('input', link2);
    const copy = button(t('Copy message'), async () => { try { await navigator.clipboard.writeText(`${subject.value}\n\n${body.value}`); status.textContent = t('Copied'); } catch { body.select(); } });
    write();
    const field = (label, input) => el('label', {}, el('span', { textContent: t(label) }), input);
    box.replaceChildren(...[
      el('div', { className: 'apply-head' }, el('div', {}, el('h2', { id: 'apply-title', textContent: t('Notify the organisation') }), el('p', { className: 'quiet', textContent: c.name })), button(t('Close'), () => box.close())),
      c.noAds ? el('p', { className: 'tip', textContent: t('This organisation has opted out of advertising in SCB’s register. Do not contact it with marketing.') }) : null,
      el('div', { className: 'pair' }, field('Support', fund), field('Language', lang)), field('Subject', subject), field('Message', body),
      quiet(t('Nothing is sent from here. Your email program opens with the message, and you add the address yourself, because the public register has no email addresses.')),
      el('p', { className: 'actions' }, mail, copy), status].filter(Boolean));
    box.showModal();
    fund.focus();
  }
  function newsSection(c) {
    const items = news(c);
    if (!items.length) return null;
    return el('section', { className: 'panel ask news' }, el('h2', { textContent: t('New since {date}', { date: t.date(following[c.org].since) }) }),
      el('ul', {}, ...items.map((x) => el('li', {}, el('strong', { textContent: `${t(CHANGE[x.kind])}: ` }), t.lang === 'sv' ? x.nameSv : x.name))),
      el('p', {}, button(t('Mark as seen'), () => { setFollow(c, true); renderOut(); $('scan-out').querySelector('h1').focus(); })));
  }
  function followedSection() {
    const list = Object.keys(following).map((o) => byOrg.get(o)).filter(Boolean).map((c) => ({ c, n: news(c).length })).sort((a, b) => b.n - a.n || a.c.name.localeCompare(b.c.name, 'sv'));
    return list.length ? el('section', { className: 'followed' }, el('h2', { textContent: t('Organisations you follow') }),
      el('ul', {}, ...list.map(({ c, n }) => el('li', {}, el('a', { href: `#${c.org}`, className: n ? 'has-news' : '' }, el('strong', { textContent: c.name }), el('span', { textContent: n ? t(n === 1 ? '1 thing is new' : '{n} things are new', { n }) : t('Nothing new') })))))) : null;
  }

  // ---- Possible partners ----
  function partnerSection(c) {
    const found = globalThis.Teams.real(c, companies, overview(), { needs: answers.needs, supported });
    const chosen = !!answers.needs?.length;
    if (!found.length) {
      if (!c.local) return null;
      const wrongNeeds = chosen && globalThis.Teams.real(c, companies, overview(), { supported }).length;
      return el('section', { className: 'ranking', id: 'real-partners' }, el('h3', { textContent: t('Possible partners in Åre') }),
        wrongNeeds ? quiet(t('None of the joint support we cover fits what you chose to fund. Change your choices to see possible partners.')) : el('p', { className: 'quiet' }, t('The public records do not tell us enough to suggest a partner with the same or a related activity. The Leader Grogrund office can help you find a partner.'), ' ', link('https://leadergrogrund.se/kom-igang/', 'Leader Grogrund')));
    }
    const REASON = {
      skills: () => t('Together you have two of the skills the food innovation call asks for: farming or food, and research'), town: (p) => t('Also based in {town}', { town: town(p.town) }),
      mixed: () => t('A company and an association can reach different groups'), related: (p, why) => t(why), sector: (p) => t('Same main activity: {sector}', { sector: sectorLabel(p.sector) }), supported: () => t('Has been granted public support before'),
    };
    return el('section', { className: 'ranking', id: 'real-partners' }, el('h3', { textContent: t('Possible partners in Åre') }),
      quiet(t('Some support needs a partner. These are real organisations picked from public records. They have not been asked and may not be interested. Ask if they would also benefit, because the funder requires it.')),
      chosen ? null : el('div', { className: 'ask-needs' }, quiet(t('Choose what you want to fund to get sharper suggestions.')), button(t('Choose what to fund'), () => { const box = $('scan-out').querySelector('.purpose input'); box.closest('.purpose').scrollIntoView(); box.focus({ preventScroll: true }); })),
      quiet(t('Points come from public records only. The same or a related activity, or complementary skills for the food innovation call, counts most. Same town, company plus association and earlier support add a little. Points do not show whether a joint project makes sense.')),
      el('ul', { className: 'mates' }, ...found.map(({ partner: p, reasons, why, points, funds }) => el('li', { className: 'fund' },
        el('div', {}, el('h4', {}, el('a', { href: `#${p.org}`, textContent: p.name })), el('p', { className: 'meta', textContent: `${sectorLabel(p.sector)} · ${town(p.town)}` }), el('p', { className: 'meta', textContent: t('Match points: {points}', { points }) })),
        list(reasons.map((x) => REASON[x](p, why)), 'yes'),
        el('div', {}, el('h5', { textContent: t('You could look into together') }), ...['user', 'partner'].map((lead) => {
          const of = funds.filter((f) => f.lead === lead);
          return of.length ? el('p', {}, ...of.flatMap((f, i) => [i ? ', ' : '', link(f.entry.url, fundName(f.entry))]), `. ${t(lead === 'user' ? 'You could lead the application.' : 'They would lead the application.')}`) : null;
        }))))));
  }

  // ---- Organisations ----
  function renderList() {
    const found = Scan.search(companies, { text: $('scan-text').value, sector: $('scan-sector').value, support: $('scan-support').checked });
    $('scan-count').textContent = found.length ? t('{n} of {total} organisations', { n: found.length.toLocaleString(t.locale), total: companies.length.toLocaleString(t.locale) })
      : t('No match. Try part of the name, or the organisation number. Sole traders are not included.');
    $('scan-list').replaceChildren(...found.slice(0, shown).map((c) => el('li', {}, el('a', { className: 'row', href: `#${c.org}` }, el('strong', { textContent: c.name }), el('span', { textContent: `${sectorLabel(c.sector)} · ${town(c.town)}` })))));
    $('scan-more').hidden = found.length <= shown;
  }
  function renderAside() {
    const all = overview().filter((f) => f.group !== 'closed');
    const dated = all.filter((f) => f.status.date).sort((a, b) => a.status.date.localeCompare(b.status.date));
    const recent = GRANTS.awards.filter((g) => g.date && byOrg.has(g.org)).slice(0, 6);
    $('scan-aside').replaceChildren(
      panel(t('Next dates'), el('ul', { className: 'dates' }, ...dated.slice(0, 6).map((f) => el('li', {}, link(f.entry.url, fundName(f.entry)), el('span', { textContent: statusText(f) }))))),
      panel(t('Latest approvals in Åre'), el('ul', { className: 'dates' }, ...recent.map((g) => el('li', {}, el('a', { href: `#${g.org}`, textContent: byOrg.get(g.org).name }), el('span', { textContent: `${t.sek(g.amount)} · ${t(g.kind)}` })))),
        quiet(t('{n} published approvals since December 2020. The list is incomplete.', { n: GRANTS.awards.length }))),
      panel(t('Who is included'), quiet(t('Limited companies, economic associations and non-profit associations with a postal address in Åre, from SCB’s register, {date}. Sole traders and trading partnerships are left out to protect personal data. Businesses that work in Åre but are registered elsewhere are mostly missing.', { date: t.date(COMPANIES.date) }))));
  }

  // ---- Company page ----
  function evidence(f) {
    const { total, level, parts } = f.score, bar = el('span', { className: 'bar-line' }, el('i', {}));
    bar.setAttribute('aria-hidden', 'true'); bar.firstChild.style.width = `${total}%`;
    return el('div', { className: `score ${level.toLowerCase()}` },
      el('div', { className: 'score-total' }, el('span', { className: 'meta', textContent: t('Confidence score') }), el('strong', { textContent: t('{n} of 100', { n: total }) }), bar, el('span', { textContent: t({ Strong: 'Strong evidence', Medium: 'Some evidence', Weak: 'Little evidence so far' }[level]) })),
      el('ul', {}, ...parts.map((x) => el('li', {}, el('b', { className: x.points ? '' : 'zero', textContent: t('{n} of {max} points', { n: x.points, max: x.max }) }), el('span', { textContent: t(x.text, x.vars) })))));
  }
  function why(f) {
    const known = f.confirmed.map((x) => `${x.label} (${t(x.byUser ? 'your answer' : 'public record')})`);
    return el('details', {}, el('summary', { textContent: t('What is confirmed and what is not') }),
      el('div', { className: 'why' },
        known.length ? el('div', {}, el('h5', { textContent: t('Confirmed') }), list(known, 'yes')) : null,
        f.unconfirmed.length ? el('div', {}, el('h5', { textContent: t('Not confirmed yet') }), list([...new Set(f.unconfirmed)], 'open')) : null,
        el('div', {}, el('h5', { textContent: t('Also required') }), list([...f.notes, ...f.entry.conditions.map((x) => t(x))], 'open'))),
      el('p', { textContent: t(f.entry.how) }));
  }
  function loginStep(f) {
    const s = globalThis.Login.service(f.entry, f.status.state);
    return s && { link: link(s.url, t(s.label), 'as-button'), note: quiet(`${t('Opens {name}, the official service.', { name: s.name })} ${t(s.note)} ${t('This app never sees your login.')}`) };
  }
  function fundCard(f, c, i) {
    const e = f.entry, canDraft = e.type === 'grant' && !e.noDraft, login = loginStep(f);
    return el('li', { className: `fund${i === 0 ? ' first' : ''}` },
      el('div', { className: 'fund-top' }, el('div', {}, el('h4', { textContent: fundName(e) }), el('p', { className: 'meta', textContent: e.funder })),
        el('p', { className: `status ${f.status.state}${f.status.soon ? ' soon' : ''}`, textContent: statusText(f) })),
      el('p', { textContent: t(e.summary) }),
      el('p', { className: 'amount' }, el('strong', { textContent: f.estimate || t(e.amount) }), f.estimate ? el('span', { textContent: t('Rule: {amount}', { amount: t(e.amount) }) }) : null),
      ...f.warnings.map((w) => el('p', { className: 'tip', textContent: w })),
      evidence(f), why(f),
      el('p', { className: 'actions' }, canDraft ? button(t('Write application'), () => openApply(f, c), 'primary') : null, login?.link, button(t('Ask a question'), () => openAsk(f, c)), link(e.url, t('Official page')), f.status.date ? calendarButton(f) : null), login?.note);
  }
  function fundSection(r, c) {
    const of = (type) => r.funds.filter((f) => f.entry.type === type);
    const tabs = el('div', { className: 'tabs', role: 'group' }, ...['grant', 'tax', 'loan'].map((k) => {
      const b = button(`${t({ grant: 'Grants', tax: 'Tax relief', loan: 'Loans' }[k])} (${of(k).length})`, () => { tab = k; renderOut(); $('scan-out').querySelector('.tabs [aria-pressed=true]').focus(); });
      b.setAttribute('aria-pressed', String(k === tab));
      return b;
    }));
    tabs.setAttribute('aria-label', t('Type of support'));
    const items = of(tab), now = items.filter((f) => f.group !== 'later'), later = items.filter((f) => f.group === 'later');
    const cards = (x, first = false) => el('ol', { className: 'funds' }, ...x.map((f, i) => fundCard(f, c, first ? i : -1)));
    return el('section', { className: 'ranking' }, el('h3', { textContent: t('Highest score first') }),
      quiet(t('The score adds points for confirmed requirements, the region’s published decisions and the latest annual report. The weights are ours. It is not a percentage chance of getting the money. The funder decides.')), tabs,
      now.length ? cards(now.slice(0, TOP), true) : el('p', { className: 'empty', textContent: t('Nothing here fits what is known. Try another purpose above, or another type of support.') }),
      now.length > TOP ? el('details', { className: 'more' }, el('summary', { textContent: t('Show {n} more', { n: now.length - TOP }) }), cards(now.slice(TOP))) : null,
      later.length ? el('details', { className: 'more' }, el('summary', { textContent: t('Coming up, not open today ({n})', { n: later.length }) }), cards(later)) : null);
  }
  function purposeSection(c, hasAnswers) {
    const update = (focus) => { renderOut(); $('scan-out').querySelector(focus)?.focus(); };
    const needs = el('div', { className: 'needs' }, ...Object.entries(NEEDS).map(([k, label]) => {
      const box = el('input', { type: 'checkbox', value: k, checked: !!answers.needs?.includes(k) });
      box.addEventListener('change', () => {
        const next = new Set(answers.needs);
        if (box.checked) next.add(k); else next.delete(k);
        if (next.size) answers.needs = [...next]; else delete answers.needs;
        update(`.purpose [value=${k}]`);
      });
      return el('label', {}, box, el('span', { textContent: t(label) }));
    }));
    const budget = el('input', { type: 'number', min: 0, step: 1000, inputMode: 'numeric', name: 'budget', value: answers.budget ?? '' });
    budget.addEventListener('change', () => { if (Number(budget.value) > 0) answers.budget = Number(budget.value); else delete answers.budget; update('.purpose [name=budget]'); });
    const started = el('select', { name: 'started' }, el('option', { value: '', textContent: t('Choose') }), el('option', { value: 'no', textContent: t('No') }), el('option', { value: 'yes', textContent: t('Yes') }));
    started.value = answers.started ?? '';
    started.addEventListener('change', () => { if (started.value) answers.started = started.value; else delete answers.started; update('.purpose [name=started]'); });
    return el('section', { className: 'purpose' }, el('h3', { textContent: t('What do you want to fund?') }),
      quiet(t('Optional. Public records cannot tell us this, and it makes the list much sharper.')), needs,
      el('div', { className: 'pair' }, el('label', {}, el('span', { textContent: t('Planned cost, SEK') }), budget), el('label', {}, el('span', { textContent: t('Have you ordered or started?') }), started),
        hasAnswers ? button(t('Clear answers'), () => { answers = {}; update('.purpose input'); }) : null));
  }

  function reportSection(c) {
    const r = c.report, facts = link(`https://www.bolagsfakta.se/${c.org}-x`, t('See the company on Bolagsfakta'));
    if (!r) return el('section', { className: 'figures' }, quiet(t('We have not found a digital annual report from 2026, so there are no figures here.')), c.form === 'ideell' ? null : facts);
    const rows = [['Net sales', r.sales, t.sek], ['Average number of employees', r.employees, (n) => n.toLocaleString(t.locale)], ['Result for the year', r.result, t.sek], ['Equity', r.equity, t.sek], ['Bought equipment and buildings', r.bought, t.sek]].filter(([, v]) => v !== null && v !== undefined);
    return el('section', { className: 'figures' }, r.about ? el('p', { lang: 'sv', className: 'about', textContent: r.about }) : null,
      el('dl', {}, ...rows.map(([k, v, f]) => el('div', {}, el('dt', { textContent: t(k) }), el('dd', { textContent: f(v) })))),
      el('p', { className: 'quiet' }, `${t('Year ending {date}. Filed digitally with Bolagsverket.', { date: t.date(r.end) })} `, facts));
  }
  function supportSection(r) {
    const name = (g) => (g.as ? ` ${t('The decision uses the name {name}.', { name: g.as })}` : null);
    const awards = r.awards.map((g) => el('li', {}, el('strong', { textContent: t.sek(g.amount) }), ` ${t(g.kind)}${g.date ? `, ${t.date(g.date)}` : ''}. `,
      link(g.url, t(g.decision ? 'Decision' : 'SVT report')), g.decision ? name(g) : ` ${t('We have not seen the decision itself.')}`));
    const refusals = r.refusals.map((g) => el('li', {}, el('strong', { textContent: t(g.kind) }), `, ${t.date(g.date)}. ${g.why ? `${t(g.why)} ` : ''}`, link(g.url, t('Decision')), name(g)));
    const cases = r.cases.map((g) => el('li', {}, `${g.ref}, ${t.date(g.date)}. `, link(g.url, t('Meeting record'))));
    const part = (title, items, note) => (items.length ? [el('h4', { textContent: title }), el('ul', {}, ...items), note ? quiet(note) : null] : []);
    if (!awards.length && !refusals.length && !cases.length) return panel(t('Earlier decisions'), quiet(t('None found under this organisation number. The published records are incomplete, so this does not mean there were none.')));
    return panel(t('Earlier decisions'), ...part(t('Approved'), awards, t('Approved amounts, not confirmed payments. Earlier support can limit new support, so tell the funder about it.')),
      ...part(t('Refused'), refusals), ...part(t('Outcome unknown'), cases, t('The company is named in a case title. That does not mean it received support.')));
  }
  function missedSection(r) {
    const m = r.missed;
    if (!m) return null;
    const e = FUNDING.find((x) => x.id === m.id);
    return el('section', { className: 'panel ask' }, el('h3', { textContent: t('Possibly missed support') }), el('p', {}, t('It bought equipment or buildings for {sum} between {start} and {end}. We found no award for that. Purchases of that size could have been worth checking against ', { sum: t.sek(m.bought), start: t.date(m.start), end: t.date(m.end) }), link(e.url, fundName(e)), '.'),
      quiet(t('This is a question to ask, not a finding. We used today’s rules, and the report does not say what was bought. Support cannot be granted afterwards, but it is worth knowing before the next purchase.')));
  }
  function datesSection(r) {
    const dated = r.funds.filter((f) => f.status.date).sort((a, b) => a.status.date.localeCompare(b.status.date));
    return dated.length ? panel(t('Dates'), el('ul', { className: 'dates' }, ...dated.map((f) => el('li', {}, el('strong', { textContent: fundName(f.entry) }), el('span', { textContent: statusText(f) }))))) : null;
  }

  function renderCompany(c) {
    const r = Scan.roadmap(FUNDING, c, new Date(), t, answers), hasAnswers = Object.keys(answers).length > 0;
    return [
      el('div', { className: 'company-head' }, el('a', { className: 'back', href: lastFund ? `#fund/${lastFund}` : '#companies', textContent: lastFund ? fundName(FUNDING.find((e) => e.id === lastFund)) : t('All organisations') }),
        el('h1', { textContent: c.name, tabIndex: -1 }),
        el('p', { textContent: [orgNo(c.org), t(FORM[c.form]), sectorLabel(c.sector), town(c.town)].filter(Boolean).join(' · ') }),
        c.local ? null : el('p', { className: 'tip', textContent: t('The registered address is outside Åre. It is listed because of a support case linked to Åre.') }),
        c.noAds ? el('p', { className: 'tip', textContent: t('This organisation has opted out of advertising in SCB’s register. Do not contact it with marketing.') }) : null,
        followButton(c), newsSection(c), reportSection(c)),
      el('div', { className: 'columns' },
        el('div', { className: 'main-col' }, purposeSection(c, hasAnswers), fundSection(r, c), partnerSection(c),
          r.ruledOut.length ? el('details', { className: 'no' }, el('summary', { textContent: t(hasAnswers ? 'Does not fit the records or your answers ({n})' : 'Ruled out by public records ({n})', { n: r.ruledOut.length }) }),
            el('ul', {}, ...r.ruledOut.map((x) => el('li', {}, link(x.entry.url, fundName(x.entry)), ` ${t('needs: {rules}', { rules: x.fails.join('; ') })}`)))) : null),
        el('aside', {}, ...[missedSection(r), supportSection(r), datesSection(r)].filter(Boolean))),
    ];
  }

  // ---- Question to the funder: AI words it, the user sends it ----
  function openAsk(f, c) {
    const box = $('apply'), e = f.entry, question = el('textarea', { rows: 4, maxLength: 1000 }), out = el('div', {}), status = el('p', { className: 'quiet' });
    status.setAttribute('role', 'status');
    const lang = el('select', {}, el('option', { value: 'sv', textContent: 'Svenska' }), el('option', { value: 'en', textContent: 'English' }));
    const field = (label, input) => el('label', {}, el('span', { textContent: t(label) }), input);
    const go = button(t('Write message'), async () => {
      if (!question.value.trim()) { status.textContent = t('Write your question first.'); question.focus(); return; }
      go.disabled = true; out.replaceChildren(); status.textContent = t('Writing the message…');
      try {
        const res = await fetch('/api/question', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ org: c.org, fund: e.id, question: question.value.trim(), lang: lang.value }) });
        if (!res.ok) throw new Error(String(res.status));
        const d = await res.json(), subject = el('input', { type: 'text', value: d.subject, lang: lang.value }), body = el('textarea', { rows: 12, value: d.body, lang: lang.value }), mail = el('a', { className: 'primary', textContent: t('Open in email') });
        const relink = () => { mail.href = globalThis.Notify.mailto({ subject: subject.value, body: body.value }); };
        for (const x of [subject, body]) x.addEventListener('input', relink);
        relink();
        const copy = button(t('Copy message'), async () => { try { await navigator.clipboard.writeText(`${subject.value}\n\n${body.value}`); copy.textContent = t('Copied'); } catch { body.select(); } });
        out.replaceChildren(el('p', { className: 'tip', textContent: t('Written by AI from your question. Check it before you send it.') }), field('Subject', subject), field('Message', body),
          quiet(t('Nothing is sent from here. Your email program opens with the message. The funder’s contact details are on the official page.')), el('p', { className: 'actions' }, mail, copy, link(d.url, t('Official page'))));
        status.textContent = t('Message ready.');
      } catch { status.textContent = t('The message could not be written. Please try again in a while.'); }
      go.disabled = false;
    }, 'primary');
    box.replaceChildren(
      el('div', { className: 'apply-head' }, el('div', {}, el('h2', { id: 'apply-title', textContent: t('Ask {funder} a question', { funder: e.funder }) }), el('p', { className: 'quiet', textContent: `${fundName(e)} · ${c.name}` })), button(t('Close'), () => box.close())),
      field('What do you want to know? Use your own words.', question), field('Language of the message', lang),
      quiet(t('The question is sent to the team’s AI service. The company name and organisation number are not. Do not write names of people.')),
      el('p', { className: 'actions' }, go), status, out);
    box.showModal();
    question.focus();
  }

  // ---- Application ----
  function openApply(f, c) {
    const box = $('apply'), e = f.entry;
    const plan = el('textarea', { rows: 6, maxLength: 1500 });
    const out = el('div', {}), status = el('p', { className: 'quiet' });
    status.setAttribute('role', 'status');
    const cautions = Scan.cautions(e, t);
    const go = button(t('Write draft'), async () => {
      go.disabled = true; out.replaceChildren(); status.textContent = t('Writing the draft…');
      try {
        const res = await fetch('/api/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ org: c.org, fund: e.id, plan: plan.value.trim(), lang: t.lang, answers }) });
        if (!res.ok) throw new Error(String(res.status));
        renderDraft(await res.json(), c, out, f);
        status.textContent = t('Draft ready.');
      } catch { status.textContent = t('The draft could not be written. Please try again in a while.'); }
      go.disabled = false;
    }, 'primary');
    const given = [answers.needs?.map((n) => t(NEEDS[n])).join(', '), answers.budget && t.sek(answers.budget)].filter(Boolean).join(' · ');
    box.replaceChildren(...[
      el('div', { className: 'apply-head' }, el('div', {}, el('h2', { id: 'apply-title', textContent: fundName(e) }), el('p', { className: 'quiet', textContent: `${c.name}${given ? ` · ${given}` : ''}` })), button(t('Close'), () => box.close())),
      cautions.length ? el('div', { className: 'tip' }, el('h3', { textContent: t('Think about this first') }), list(cautions)) : null,
      el('label', {}, el('span', { textContent: t('What do you want to do, why, and for which customers?') }), plan),
      quiet(t('The plan is sent to the team’s AI service. The company name and organisation number are not. Do not write names of people.')),
      el('p', { className: 'actions' }, go, link(e.url, t('Official page'))), status, out].filter(Boolean));
    box.showModal();
    plan.focus();
  }
  function renderDraft(d, c, out, f) {
    const login = loginStep(f);
    const text = [d.grant, `${t('Applicant')}: ${d.company}, ${orgNo(c.org)}`, ...d.sections.map((s) => `${s.heading}\n${s.text}`)].join('\n\n');
    const area = el('textarea', { className: 'draft-text', value: text, rows: 20 });
    area.setAttribute('aria-label', t('Draft text'));
    const copy = button(t('Copy draft'), async () => { try { await navigator.clipboard.writeText(area.value); copy.textContent = t('Copied'); } catch { area.select(); } }, 'primary');
    const save = button(t('Save as text file'), () => {
      const url = URL.createObjectURL(new Blob([area.value], { type: 'text/plain' }));
      el('a', { href: url, download: `${d.grant} - ${d.company}.txt` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const gaps = (text.match(/\[[^\]]+\]/g) ?? []).length;
    out.replaceChildren(...[
      el('p', { className: 'tip', textContent: `${t('Written by AI from public records and your plan. Check every sentence before using it.')} ${gaps ? t('Gaps left to fill in: {n}.', { n: gaps }) : ''}` }),
      d.removed.length ? el('p', { className: 'tip', textContent: t('{n} numbers without a source were removed from the draft.', { n: d.removed.length }) }) : null,
      area, el('p', { className: 'actions' }, copy, save),
      el('h3', { textContent: t('Confirm before you send it') }), list(d.missing, 'open'),
      el('p', { textContent: d.how }), el('p', { className: 'actions' }, login?.link, link(d.url, t('Official page'))), login?.note].filter(Boolean));
  }

  // ---- Navigation: the address holds the company, so Back and links work ----
  function renderOut() {
    if (!selected) return;
    $('scan-out').replaceChildren(...renderCompany(byOrg.get(selected)));
  }
  // Addresses: # (opportunities), #fund/<id>, #companies, #<organisation number>, #plan.
  const VIEWS = { home: 'start', fund: 'fund', scan: 'scan', plan: 'plan' }, places = new Map();
  const trail = []; // pages opened on the way here
  let page = null, lastFund = null;
  history.scrollRestoration = 'manual';
  function read() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (byOrg.has(h)) return { view: 'scan', org: h };
    if (h === 'companies') return { view: 'scan' };
    if (h === 'plan') return { view: 'plan' };
    const id = h.startsWith('fund/') ? h.slice(5) : null;
    return id && FUNDING.some((e) => e.id === id) ? { view: 'fund', id } : { view: 'home' };
  }
  function route() {
    const { view, org = null, id = null } = read(), before = page;
    page = location.hash.slice(1);
    if (org !== selected) { answers = {}; tab = 'grant'; }
    selected = org; fundId = id;
    if (id) lastFund = id; else if (!org) lastFund = null;
    for (const [k, node] of Object.entries(VIEWS)) $(node).hidden = k !== view;
    $('hero').hidden = view !== 'home';
    $('scan-home').hidden = !!selected; $('scan-out').hidden = !selected;
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === (view === 'fund' ? 'home' : view)));
    if (view === 'home') home.renderHome();
    if (view === 'fund') home.renderFund(id);
    if (selected) renderOut(); else $('scan-out').replaceChildren();
    // Going back to the page this one was opened from returns to the same place in it.
    const step = trail.lastIndexOf(page);
    if (step >= 0) trail.length = step + 1; else trail.push(page);
    scrollTo(0, step >= 0 ? places.get(page) ?? 0 : 0);
    if (before !== null) (org || id ? $(VIEWS[view]).querySelector(`#${org ? 'scan' : 'fund'}-out h1`) : null)?.focus({ preventScroll: true });
  }
  document.addEventListener('click', () => { if (page !== null) places.set(page, scrollY); }, true);

  const sectors = $('scan-sector');
  function renderSectors() {
    const keep = sectors.value;
    const used = [...new Set(companies.map((c) => c.sector).filter(Boolean))].sort((a, b) => sectorLabel(a).localeCompare(sectorLabel(b), t.locale));
    sectors.replaceChildren(el('option', { value: '', textContent: t('All activities') }), ...used.map((s) => el('option', { value: s, textContent: sectorLabel(s) })), el('option', { value: 'unknown', textContent: t('Unknown activity') }));
    sectors.value = keep;
  }
  const refilter = () => { shown = PAGE; renderList(); };
  for (const id of ['scan-text', 'scan-sector', 'scan-support']) $(id).addEventListener('input', refilter);
  $('scan-filters').addEventListener('submit', (e) => { e.preventDefault(); const first = $('scan-list').querySelector('a'); if (first && $('scan-text').value.trim()) location.hash = first.hash; });
  $('scan-more').addEventListener('click', () => { shown += PAGE; renderList(); });
  for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { const to = { home: '', scan: 'companies', plan: 'plan' }[b.dataset.view]; places.delete(to); location.hash = to; });
  addEventListener('hashchange', route);
  document.addEventListener('app-language', () => { t = App.t(); cached = null; renderSectors(); renderList(); renderAside(); renderOut(); if (fundId) home.renderFund(fundId); else home.renderHome(); });
  renderSectors(); renderList(); renderAside(); route();
  globalThis.ScanApp = { current: () => ({ org: selected, answers }) };
})();
