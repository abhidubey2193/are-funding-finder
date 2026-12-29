// Turns public register facts into a funding roadmap. Same rules as the form, no AI.
// The register says nothing about plans, costs or staff, so nothing here is ever "eligible", only "worth checking".
(function () {
  const { matchAll } = globalThis.Matcher;

  // First match wins. SNI 2025. null = the register cannot settle it, so the question stays open.
  const SECTORS = [
    [/^4934/, null], // ski lifts: classed as transport, but unclear whether the transport exclusion applies
    [/^642/, null], // holding companies: unclear whether the finance exclusion applies
    [/^(01|03)/, 'farming'], [/^(10|11)/, 'foodmaking'], [/^(05|241|49|50|51)/, 'transport'], [/^(52|53)/, null],
    [/^(1[3-9]|2\d|3[0-3]|95)/, 'craft'], [/^4[1-3]/, 'construction'], [/^(4711|473)/, 'grocery'], [/^47/, 'retail'],
    [/^(55|79)/, 'tourism'], [/^56/, 'restaurant'], [/^(5[89]|6[0-3]|69|7[0-4])/, 'tech'], [/^6[4-6]/, 'finance'], [/^68/, 'property'],
    [/^8[5-8]/, 'care'], [/^9[0-3]/, 'culture'],
  ];
  function sector(sni) {
    if (!sni.length) return null;
    const hit = SECTORS.find(([re]) => re.test(sni[0]));
    return hit ? hit[1] : 'other';
  }

  function expand([org, name, form, town, sni, local, noAds]) {
    return { org, name, form, town, sni, local: !!local, noAds: !!noAds, sector: sector(sni), report: globalThis.REPORTS?.items[org] ?? null };
  }
  function profile(c) {
    const association = c.form === 'ideell';
    return { type: association ? 'association' : 'company', location: c.local ? 'are' : null, sector: c.sector, legalForm: association ? null : c.form === 'ab' ? 'ab' : 'other', needs: [], employees: association ? null : c.report?.employees ?? null };
  }

  // Questions only the business can answer, in the order they matter.
  const QUESTIONS = { needs: 'What it wants to fund', budget: 'What it would cost', started: 'Whether anything is already ordered or started', employees: 'How many employees it has', payroll: 'Whether it pays salaries, and how much', location: 'Whether the work takes place in Åre', sector: 'What its main activity is' };

  // Purchases in the last annual report, set against two investment grants that the region also awarded in 2025.
  // Property and care are left out because the region normally does not support them.
  // A clue to ask about, never a verdict: the report does not say what was bought or when it was ordered.
  const twoYearsBefore = (d) => `${Number(d.slice(0, 4)) - 2}${d.slice(4)}`;
  function missed(c, ruledOut, awards) {
    const bought = c.report?.bought, id = bought >= 200000 ? 'sme-investment' : bought >= 20000 && bought <= 60000 ? 'micro-grant' : null;
    if (!id || !c.local || ['property', 'care'].includes(c.sector) || c.report.end < '2025-01-01' || awards.some((a) => !a.date || a.date >= twoYearsBefore(c.report.start)) || ruledOut.some((r) => r.entry.id === id)) return null;
    return { bought, id, start: c.report.start, end: c.report.end };
  }

  // Lower Wilson bound (95%) of the approved share, so 6 of 7 approvals does not beat 45 of 56.
  function strength([yes, no]) {
    const n = yes + no, z = 1.96, p = yes / n;
    return (p + z * z / (2 * n) - z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / (1 + z * z / n);
  }
  // Points for what the data shows, 0 to 100. The weights are our own choice, not calculated from outcomes, so this is not a probability.
  // Tax relief is claimed under fixed rules, so there is no decision record to weigh and the requirements count for more.
  // Conditions we cannot check always give 0, so no fund reaches 100.
  // Funders ask whether the business can be profitable and pay the costs first, so the latest annual report counts for grants and loans.
  const WEIGHTS = { grant: { rules: 30, record: 30, finances: 20, against: 10, conditions: 10 }, tax: { rules: 70, record: 0, finances: 0, against: 15, conditions: 15 } };
  // Share of the points from the annual report: a profit 40%, sales 20%, and own capital 40% times its share of assets.
  function finances(r, max) {
    const solid = r.assets > 0 ? Math.min(1, Math.max(0, r.equity / r.assets)) : 0;
    return { points: Math.round(max * ((r.result > 0 ? 0.4 : 0) + 0.4 * solid + (r.sales > 0 ? 0.2 : 0))), solid: Math.round(solid * 100) };
  }
  function score(f) {
    const w = WEIGHTS[f.entry.type] ?? WEIGHTS.grant, warned = f.warnings.length > 0, left = f.notes.length + f.entry.conditions.length;
    const parts = [
      { key: 'rules', max: w.rules, points: f.total ? Math.round(w.rules * f.confirmed.length / f.total) : 0, text: '{n} of {total} basic requirements confirmed', vars: { n: f.confirmed.length, total: f.total } },
      // The record is about applicants the region does consider. It says little when something already speaks against this one.
      w.record ? { key: 'record', max: w.record, points: f.record && !warned ? Math.round(w.record * strength(f.record)) : 0,
        text: !f.record ? 'No published decisions to go on' : warned ? 'The region’s decisions are not counted, because something speaks against this' : '{yes} approved, {no} refused in the region’s published decisions, 2023–2025', vars: { yes: f.record?.[0], no: f.record?.[1] } } : null,
      w.finances ? (() => {
        if (warned) return { key: 'finances', max: w.finances, points: 0, text: 'Its finances are not counted, because something speaks against this', vars: {} };
        if (!f.report) return { key: 'finances', max: w.finances, points: 0, text: 'No digital annual report found, so its finances are unknown', vars: {} };
        const { points, solid } = finances(f.report, w.finances);
        return { key: 'finances', max: w.finances, points, text: f.report.result > 0 ? 'Latest annual report: a profit, and own capital is {n}% of assets' : 'Latest annual report: no profit, and own capital is {n}% of assets', vars: { n: solid } };
      })() : null,
      { key: 'against', max: w.against, points: warned ? 0 : w.against, text: warned ? 'Something we know speaks against this' : 'Nothing we know speaks against this', vars: {} },
      { key: 'conditions', max: w.conditions, points: left ? 0 : w.conditions, text: left ? '{n} conditions only you can check' : 'No further conditions', vars: { n: left } },
    ].filter(Boolean);
    const total = parts.reduce((n, x) => n + x.points, 0);
    return { total, level: total >= 70 ? 'Strong' : total >= 35 ? 'Medium' : 'Weak', parts };
  }
  const byScore = (a, b) => b.score.total - a.score.total || a.warnings.length - b.warnings.length || Number(b.sectorFit) - Number(a.sectorFit);

  // `answers` (needs, budget, started) is optional and comes from the person using the page.
  function roadmap(entries, company, now, t = globalThis.I18N.make('en'), answers = {}) {
    const base = profile(company), p = { ...base, ...answers };
    const unknown = (v) => v === null || v === undefined || (Array.isArray(v) && !v.length);
    const funds = [], closed = [], ruledOut = [];
    for (const r of matchAll(entries, p, now, t)) {
      if (r.group === 'no') { ruledOut.push(r); continue; }
      if (r.group === 'closed') { closed.push(r); continue; }
      const hard = r.entry.rules.filter((x) => !x.soft);
      const open = [...new Set(hard.filter((x) => unknown(p[x.field])).map((x) => x.field))];
      const notes = r.entry.rules.filter((x) => x.soft && !(x.field in QUESTIONS && x.field !== 'needs' && unknown(p[x.field]))).map((x) => x.ask).filter((ask) => r.checks.includes(t(ask))).map((ask) => t(ask));
      // The fund is limited to certain activities and the register shows one of them.
      const sectorFit = hard.some((x) => x.field === 'sector' && x.op === 'in' && x.value.includes(p.sector))
        && !r.entry.rules.some((x) => x.soft && x.field === 'sector' && x.op === 'eq' && x.value !== p.sector);
      const known = hard.filter((x) => !unknown(p[x.field]));
      funds.push({
        ...r, report: company.report, open, notes, sectorFit, total: hard.length,
        confirmed: known.map((x) => ({ label: t(x.label), byUser: unknown(base[x.field]) })),
        unconfirmed: hard.filter((x) => unknown(p[x.field])).map((x) => t(x.label)),
        // Something we already know that speaks against it, such as a sector the region rarely supports.
        warnings: r.entry.rules.filter((x) => x.soft && !unknown(p[x.field]) && r.checks.includes(t(x.ask))).map((x) => t(x.ask)),
        record: globalThis.DECISIONS.record[r.entry.id] ?? null,
      });
    }
    for (const f of funds) f.score = score(f);
    funds.sort(byScore);
    const asked = new Set(funds.flatMap((f) => f.open));
    const awards = globalThis.GRANTS.awards.filter((g) => g.org === company.org), cases = globalThis.GRANTS.cases;
    return {
      company, missed: missed(company, ruledOut, awards), funds, closed, ruledOut,
      questions: Object.keys(QUESTIONS).filter((k) => asked.has(k)),
      awards, refusals: globalThis.GRANTS.refusals.filter((g) => g.org === company.org),
      cases: cases.filter((g) => g.org === company.org),
    };
  }

  // Every fund, with the organisations it cannot be ruled out for. `doubt` holds those where something known speaks against it.
  // Organisations with the same profile share one calculation. Only the points for finances differ between them.
  function overview(entries, companies, now, t) {
    const groups = new Map(), funds = new Map(entries.map((entry) => [entry.id, { entry, status: globalThis.Matcher.windowStatus(entry, now), group: null, fit: [], doubt: [] }]));
    for (const c of companies) {
      const key = JSON.stringify(profile(c));
      if (groups.has(key)) groups.get(key).push(c); else groups.set(key, [c]);
    }
    for (const same of groups.values()) {
      const r = roadmap(entries, same[0], now, t);
      for (const f of [...r.funds, ...r.closed]) {
        const o = funds.get(f.entry.id);
        o.group = f.group;
        o[f.warnings?.length ? 'doubt' : 'fit'].push(...same.map((c) => { const own = { ...f, report: c.report }; if (f.score) own.score = score(own); return { c, f: own }; }));
      }
    }
    return [...funds.values()];
  }

  const clean = (s) => s.toLocaleLowerCase('sv').replace(/[\s-]+/g, ' ').trim();
  function search(companies, { text = '', sector: s = '', support = false } = {}) {
    const q = clean(text), digits = text.replace(/\D/g, '');
    const linked = new Set([...globalThis.GRANTS.awards, ...globalThis.GRANTS.refusals, ...globalThis.GRANTS.cases].map((g) => g.org));
    return companies.filter((c) => (!q || clean(c.name).includes(q) || (digits.length >= 4 && c.org.includes(digits)))
      && (!s || (s === 'unknown' ? !c.sector : c.sector === s)) && (!support || linked.has(c.org)));
  }

  // Reasons the region has given when refusing support. Asked as questions so the applicant can deal with them first.
  const CAUTIONS = [
    'Would the support hurt competitors in the local market? {n} of {total} published refusals mention this.',
    'Is this a running cost or a normal replacement? The region has refused packaging, furniture and website upkeep.',
    'Do you have a budget and a plan for how to pay for it? The region has refused applications without one.',
  ];
  const cautions = (entry, t) => (entry.id in globalThis.DECISIONS.record && entry.id !== 'rural-service'
    ? CAUTIONS.map((x) => t(x, { n: globalThis.DECISIONS.rejections.competition, total: globalThis.DECISIONS.rejections.total })) : []);

  globalThis.Scan = { CAUTIONS, score, cautions, expand, profile, sector, roadmap, overview, search, QUESTIONS };
})();
