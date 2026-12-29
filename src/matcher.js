// Pure matching logic: no DOM, no network. Same input and time always give the same answer.
(function () {
  const DAY = 86400000;
  const STALE_DAYS = 30;
  const CLOSING_SOON_DAYS = 14;

  // Swedish wall-clock time, because deadlines are Swedish.
  function stockholm(now) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  }
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

  function windowStatus(entry, now) {
    const status = sourceStatus(entry, now);
    return entry.pending && status.state === 'open' ? { state: 'confirm', date: status.date, text: 'The official page has changed. Check it before you apply' } : status;
  }
  function sourceStatus(entry, now) {
    const { date, time } = stockholm(now);
    const w = entry.window;
    if (w.kind === 'closed') return { state: 'closed', text: w.text };
    if (w.kind === 'planned') return { state: 'expected', text: w.text };
    if (w.kind === 'annual') {
      const year = Number(date.slice(0, 4));
      const deadline = `${date.slice(5) <= w.monthDay ? year : year + 1}-${w.monthDay}`;
      return { state: 'expected', date: deadline, text: 'Yearly deadline; confirm the next round' };
    }
    if (w.kind === 'rounds') {
      const live = w.rounds.filter((r) => r.closes > date || (r.closes === date && (!r.closeTime || time < r.closeTime)));
      if (!live.length) return { state: 'closed', text: 'The last known round has closed' };
      const open = live.find((r) => !r.opens || r.opens <= date);
      if (!open) return { state: 'upcoming', date: live[0].opens, closes: live[0].closes, text: w.preliminary ? 'Preliminary dates' : 'Not open yet' };
      if (w.preliminary) return { state: 'confirm', date: open.closes, text: 'Planned to be open now; confirm that it opened' };
      if (daysBetween(entry.checked, date) > STALE_DAYS) return { state: 'confirm', date: open.closes, text: 'Our information is over 30 days old' };
      const days = daysBetween(date, open.closes);
      return { state: 'open', date: open.closes, days, soon: days <= CLOSING_SOON_DAYS, text: 'Closes', later: live.filter((r) => r !== open && (!r.opens || r.opens <= date)).map((r) => r.closes) };
    }
    if (w.kind === 'always' && daysBetween(entry.checked, date) > STALE_DAYS) return { state: 'confirm', text: 'Our information is over 30 days old' };
    return { state: w.kind === 'always' ? 'open' : 'confirm', text: w.text };
  }

  const blank = (v) => v === undefined || v === null || v === '' || v === 'unknown' || (Array.isArray(v) && !v.length);

  // Labels are translated by `t` (see i18n.js); the matching itself does not depend on language.
  // true = met, false = not met, null = not answered
  function test(rule, profile) {
    const v = profile[rule.field];
    if (blank(v)) return null;
    switch (rule.op) {
      case 'eq': return v === rule.value;
      case 'in': return rule.value.includes(v);
      case 'notIn': return !rule.value.includes(v);
      case 'any': return rule.value.some((x) => v.includes(x));
      case 'lt': return v < rule.value;
      case 'lte': return v <= rule.value;
      case 'gt': return v > rule.value;
      case 'gte': return v >= rule.value;
      default: throw new Error(`Unknown operator ${rule.op}`);
    }
  }

  function estimate(entry, p, t) {
    const e = entry.estimate;
    if (!e) return null;
    if (e.kind === 'regional') return p.payroll > 0 ? t('Up to {amount} a month', { amount: t.sek(Math.min(p.payroll * 0.1, 7100)) }) : null;
    if (e.kind === 'vaxa') return p.newSalary > 0 ? t('Up to {amount} a month for this hire', { amount: t.sek(Math.min(p.newSalary, 35000) * 0.2121 + 1e-6) }) : null;
    if (!(p.budget > 0)) return null;
    const rate = e.kind === 'large' ? (blank(p.employees) ? null : p.employees < 50 ? 0.4 : 0.3) : e.rate;
    if (!rate) return null;
    const amount = p.budget * rate;
    // Near or above the euro ceiling we show the ceiling itself instead of guessing an exchange rate.
    if (e.eurCap && amount > 3000000) return t('At most EUR {amount}', { amount: e.eurCap.toLocaleString(t.locale) });
    return t('Up to {amount}', { amount: t.sek(Math.min(amount, e.cap ?? Infinity)) });
  }

  function matchOne(entry, profile, now, t = globalThis.I18N.make('en')) {
    const status = windowStatus(entry, now);
    const met = [], checks = [], fails = [];
    for (const rule of entry.rules) {
      const r = test(rule, profile);
      if (r === true) met.push(t(rule.label));
      else if (rule.soft) checks.push(t(rule.ask));
      else {
        const label = t(rule.label);
        if (r === null) checks.push(t('Not answered: {rule}', { rule: label.charAt(0).toLowerCase() + label.slice(1) }));
        else fails.push(label);
      }
    }
    let group;
    if (fails.length) group = 'no';
    else if (status.state === 'closed') group = 'closed';
    else if (status.state === 'upcoming' || status.state === 'expected') group = 'later';
    else group = status.state === 'open' && !checks.length ? 'now' : 'check';
    return { entry, status, group, met, checks, fails, estimate: fails.length ? null : estimate(entry, profile, t) };
  }

  const TYPE_ORDER = { tax: 0, grant: 1, loan: 2 };
  function matchAll(entries, profile, now = new Date(), t = undefined) {
    return entries.map((e) => matchOne(e, profile, now, t)).sort((a, b) =>
      Number(!!b.status.soon) - Number(!!a.status.soon)
      || TYPE_ORDER[a.entry.type] - TYPE_ORDER[b.entry.type]
      || a.checks.length - b.checks.length
      || (a.status.date || '9999').localeCompare(b.status.date || '9999'));
  }

  function toIcs(result, now = new Date(), t = globalThis.I18N.make('en')) {
    const { entry, status } = result;
    if (!status.date) return null;
    const d = status.date.replaceAll('-', '');
    const next = new Date(Date.parse(status.date) + DAY).toISOString().slice(0, 10).replaceAll('-', '');
    const esc = (s) => s.replace(/([\\;,])/g, '\\$1');
    const name = t.lang === 'sv' ? entry.nameSv : entry.name;
    const title = status.state === 'upcoming' ? t('Opens: {name}', { name }) : status.state === 'open' ? t('Deadline: {name}', { name }) : t('Expected deadline, confirm: {name}', { name });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Are Funding Finder//EN', 'BEGIN:VEVENT', `UID:${entry.id}-${d}@funding-finder`,
      `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(t('Check the official page: {url}', { url: entry.url }))}`,
      'BEGIN:VALARM', 'TRIGGER:-P7D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(name)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }

  globalThis.Matcher = { matchAll, matchOne, windowStatus, estimate, toIcs, stockholm };
})();
