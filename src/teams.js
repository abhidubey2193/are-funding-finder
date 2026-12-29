// Finds partners that could make a joint application possible. Uses the same fund rules as matcher.js.
(function () {
  const { matchOne } = globalThis.Matcher;
  const MAX = 3;
  const isFood = (p) => ['farming', 'foodmaking'].includes(p.sector);
  const skillsOf = (p) => p.skills || (isFood(p) ? ['farmfood'] : []);

  // Which team rule applies to which fund. Funds not listed here get no partner suggestions.
  const TEAM_RULES = {
    // Leader: the applicant must work with someone else who also benefits.
    leader: (user, partner) => partner.benefits,
    // EIP: at least two organisations that together have at least two of the three competences.
    innovation: (user, partner) => user.type !== 'group' && new Set([...skillsOf(user), ...skillsOf(partner)]).size >= 2,
  };

  function jointFund(entry, user, partner, now, t) {
    if (!entry.team || !TEAM_RULES[entry.team](user, partner)) return null;
    const place = entry.rules.find((r) => r.field === 'location' && !r.soft);
    if (place && !place.value.includes(user.location)) return null;
    const needs = user.needs.filter((n) => partner.needs.includes(n));
    const as = (lead) => matchOne(entry, { ...lead, needs, partner: 'yes' }, now, t);
    const usable = (r) => r.group !== 'no' && r.group !== 'closed';
    const own = as(user);
    if (usable(own)) return { ...own, lead: 'user' };
    const theirs = as(partner);
    return usable(theirs) ? { ...theirs, lead: 'partner' } : null;
  }

  function suggest(entries, user, partners, now = new Date(), t = undefined) {
    if (!user.type || !user.needs?.length || user.partner === 'yes') return [];
    const all = partners.map((partner) => ({
      partner,
      shared: user.needs.filter((n) => partner.needs.includes(n)),
      funds: entries.map((e) => jointFund(e, user, partner, now, t)).filter(Boolean),
    })).filter((s) => s.shared.length && s.funds.length);

    // Pick partners that open different funds first, then those that share the most goals.
    const picked = [], covered = new Set();
    while (picked.length < MAX && all.length) {
      const fresh = (s) => s.funds.filter((f) => !covered.has(f.entry.id)).length;
      all.sort((a, b) => fresh(b) - fresh(a) || b.shared.length - a.shared.length || partners.indexOf(a.partner) - partners.indexOf(b.partner));
      const next = all.shift();
      next.funds.forEach((f) => covered.add(f.entry.id));
      picked.push(next);
    }
    return picked;
  }
  // ---- Real organisations, from public records only ----
  // The register cannot show shared goals or interest, so a suggestion only says what the records show.
  const facts = (c) => [...(isFood(c) ? ['farmfood'] : []), ...(c.sni.some((s) => /^72/.test(s)) ? ['research'] : [])];
  const spread = (s) => { let h = 7; for (const x of s) h = (h * 31 + x.charCodeAt(0)) % 100003; return h; }; // so ties do not always favour names early in the alphabet
  // `overview` comes from Scan.overview. `needs` is what the user has said they want to fund, if anything.
  function real(c, companies, overview, { needs = [], supported = new Set(), max = 4 } = {}) {
    if (!c.local) return [];
    const funds = overview.filter((o) => o.entry.team && o.group && o.group !== 'closed'
      && (!needs.length || o.entry.rules.every((r) => r.field !== 'needs' || r.soft || r.value.some((v) => needs.includes(v)))))
      .map((o) => ({ entry: o.entry, status: o.status, can: new Set(o.fit.map((x) => x.c.org)) }));
    const all = [];
    for (const p of companies) {
      if (p.org === c.org || !p.local || p.noAds || !p.sector) continue;
      const joint = funds.map((o) => {
        if (o.entry.team === 'innovation' && new Set([...facts(c), ...facts(p)]).size < 2) return null;
        const lead = o.can.has(c.org) ? 'user' : o.can.has(p.org) ? 'partner' : null;
        return lead && { entry: o.entry, status: o.status, lead };
      }).filter(Boolean);
      if (!joint.length) continue;
      const mixed = (c.form === 'ideell') !== (p.form === 'ideell'), reasons = [];
      if (joint.some((f) => f.entry.team === 'innovation')) reasons.push([4, 'skills']);
      if (p.town === c.town) reasons.push([2, 'town']);
      if (mixed) reasons.push([2, 'mixed']);
      if (p.sector === c.sector && p.sector !== 'other') reasons.push([1, 'sector']);
      if (supported.has(p.org)) reasons.push([1, 'supported']);
      if (reasons.length) all.push({ partner: p, reasons: reasons.map((r) => r[1]), points: reasons.reduce((n, r) => n + r[0], 0), funds: joint, tie: spread(c.org + p.org) });
    }
    all.sort((a, b) => b.points - a.points || a.tie - b.tie || a.partner.org.localeCompare(b.partner.org));
    // Different activities first, so the list is not four of the same kind.
    const picked = [], used = new Set();
    for (const s of all) if (picked.length < max && !used.has(s.partner.sector)) { used.add(s.partner.sector); picked.push(s); }
    for (const s of all) if (picked.length < max && !picked.includes(s)) picked.push(s);
    return picked.sort((a, b) => b.points - a.points);
  }
  globalThis.Teams = { suggest, real };
})();
