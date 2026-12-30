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
  // Activities that could plausibly share a project, with the reason shown on the page. Sector keys come from scan.js.
  // 'local' is an association that the register only calls "other member organisation" (SNI 949). That code is broad:
  // it holds heritage societies and village groups, but also unrelated ones, so two of them do not count as the same activity.
  const RELATED = [
    ['culture', 'tourism', 'Events bring overnight guests'],
    ['culture', 'restaurant', 'Events need food and drink'],
    ['tourism', 'restaurant', 'They can serve the same visitors'],
    ['tourism', 'farming', 'Farms can offer visits and stays'],
    ['tourism', 'foodmaking', 'Visitors can be offered local food'],
    ['farming', 'foodmaking', 'Raw materials from farming can become food products'],
    ['farming', 'restaurant', 'Local produce can go on the menu'],
    ['farming', 'grocery', 'Local produce can be sold in the shop'],
    ['foodmaking', 'restaurant', 'Locally made food can go on the menu'],
    ['foodmaking', 'grocery', 'Locally made food can be sold in the shop'],
    ['craft', 'retail', 'Makers need places to sell'],
    ['craft', 'construction', 'Manufactured parts can be used in building'],
    ['construction', 'property', 'Premises need building work and repairs'],
    ['local', 'culture', 'Local associations can arrange activities together with culture and sport'],
    ['local', 'tourism', 'Local associations can help create things for visitors to do'],
    ['local', 'restaurant', 'Local gatherings need food and drink'],
    ['local', 'grocery', 'A local shop can also be a meeting place'],
    ['local', 'farming', 'Farms can be part of local activities'],
    ['local', 'foodmaking', 'Local activities can show and sell local food'],
  ];
  const activity = (c) => (c.sector === 'other' && c.form === 'ideell' && /^949/.test(c.sni[0]) ? 'local' : c.sector);
  const related = (a, b) => RELATED.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2];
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
      let joint = funds.map((o) => {
        if (o.entry.team === 'innovation' && new Set([...facts(c), ...facts(p)]).size < 2) return null;
        const lead = o.can.has(c.org) ? 'user' : o.can.has(p.org) ? 'partner' : null;
        return lead && { entry: o.entry, status: o.status, lead };
      }).filter(Boolean);
      // A partner needs the same or a related activity, or the skills the food innovation call asks for.
      const same = p.sector === c.sector && p.sector !== 'other', why = same ? null : related(activity(c), activity(p));
      if (!same && !why) joint = joint.filter((f) => f.entry.team === 'innovation');
      if (!joint.length) continue;
      const reasons = [];
      if (same) reasons.push([4, 'sector']);
      if (why) reasons.push([4, 'related']);
      if (joint.some((f) => f.entry.team === 'innovation')) reasons.push([4, 'skills']);
      // These only rank partners that are already relevant. Together they weigh less than one reason above.
      if (p.town === c.town) reasons.push([1, 'town']);
      if ((c.form === 'ideell') !== (p.form === 'ideell')) reasons.push([1, 'mixed']);
      if (supported.has(p.org)) reasons.push([1, 'supported']);
      all.push({ partner: p, reasons: reasons.map((r) => r[1]), why, points: reasons.reduce((n, r) => n + r[0], 0), funds: joint, tie: spread(c.org + p.org) });
    }
    return all.sort((a, b) => b.points - a.points || a.tie - b.tie || a.partner.org.localeCompare(b.partner.org)).slice(0, max);
  }
  globalThis.Teams = { suggest, real, RELATED };
})();
