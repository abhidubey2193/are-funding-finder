// Prepares a message to an organisation about one fund. The app never sends anything: it opens the user's own email program.
// Fixed text from the catalogue and the public records, no AI.
(function () {
  function message(c, f, t, status) {
    const e = f.entry, fund = t.lang === 'sv' ? e.nameSv : e.name;
    const check = [...new Set([...f.unconfirmed, ...f.notes, ...f.warnings, ...e.conditions.map((x) => t(x))])];
    return {
      subject: t('{fund}: support that may fit {company}', { fund, company: c.name }),
      body: [t('Hello,'),
        t(['open', 'confirm'].includes(f.status.state) ? 'Public records suggest that {company} may be eligible for this support:' : 'Public records suggest that {company} may be eligible for this support when it opens:', { company: c.name }),
        [`${fund} (${e.funder})`, t(e.summary), `${t('Amount')}: ${t(e.amount)}`, `${t('Status')}: ${status}`].join('\n'),
        `${t('To check before you apply')}:\n${check.map((x) => `- ${x}`).join('\n')}`,
        `${t('How to apply')}: ${t(e.how)}\n${e.url}`,
        t('This is guidance, not a decision. The funder decides, and the official page always applies.'),
        `${t('Kind regards,')}\n[${t('your name')}]`].join('\n\n'),
    };
  }
  const mailto = ({ subject, body }) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
  globalThis.Notify = { message, mailto };
})();
