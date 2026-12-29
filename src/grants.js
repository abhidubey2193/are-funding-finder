// Published support to businesses in Åre. Decisions come from decisions.js; cases with unknown outcome are listed here.
// Incomplete: the region has no public list of every recipient.
(function () {
  const F = 'https://forum.regionjh.se/';
  const C = `${F}committees/regionala-utvecklingsnamnden/`;
  const published = globalThis.DECISIONS.items.map((d) => ({ ...d, decision: true }));
  const MEETING = {
    mar: `${C}mote-2026-03-31/protocol/protokoll-regionala-utvecklingsnamnden-2026-03-31justeratpdf?downloadMode=open#page=44`,
    sep: `${C}mote-2026-09-22/agenda/kallelse-regionala-utvecklingsnamnden-skapad-2026-09-15-154103-pdf?downloadMode=open`,
    oct: `${C}mote-2026-10-20/agenda/kallelse-regionala-utvecklingsnamnden-2026-10-20-reviderad-2026-10-19pdf?downloadMode=open`,
    nov: `${C}mote-2026-11-18/agenda/kallelse-regionala-utvecklingsnamnden-2026-11-18pdf?downloadMode=open#page=24`,
    dec1: `${C}mote-2026-12-01/agenda/kallelse-till-regionala-utvecklingsnamnden-2026-12-01pdf?downloadMode=open`,
    dec15: `${C}mote-2026-12-15/agenda/kallelse-regionala-utvecklingsnamnden-2026-12-15-version-3pdf?downloadMode=open`,
  };
  const DATE = { mar: '2026-03-31', sep: '2026-09-22', oct: '2026-10-20', nov: '2026-11-18', dec1: '2026-12-01', dec15: '2026-12-15' };
  // The source gives no organisation numbers here. They come from an exact company-name match in SCB's file.
  const kase = (org, name, ref, meeting) => ({ org, name, ref, date: DATE[meeting], url: MEETING[meeting] });

  globalThis.GRANTS = {
    // An approval is an approved maximum, not a confirmed payment.
    awards: [
      ...published.filter((d) => d.ok),
      { org: '5568374614', name: 'Storlien Högfjällshotell AB', kind: 'New snowmaking system', amount: 3000000, date: null, ref: null, url: 'https://www.svt.se/nyheter/lokalt/jamtland/nu-ska-snon-sakras-i-storlien', fund: null, decision: false },
    ],
    refusals: published.filter((d) => !d.ok),
    cases: [
      kase('5595655670', 'AreFire AB', 'RUN/414/2026, RUN/415/2026', 'nov'),
      kase('5568357619', 'Åre Skidfabrik AB', 'RUN/484/2026', 'nov'),
      kase('5566108311', 'Åre Produktion AB', 'RUN/400/2026', 'sep'),
      kase('5562781772', 'Avanti Alpin i Åre AB', 'RUN/453/2026, RUN/454/2026', 'nov'),
      kase('5567452270', 'Camp Ånn AB', 'RUN/44/2026', 'sep'),
      kase('5594192444', 'Fjällfararnas Vita & Gröna Band AB', 'RUN/409/2026', 'sep'),
      kase('5590866538', 'Hjärtshopen AB', 'RUN/404/2026', 'sep'),
      kase('5566939046', 'Kallbygdens Handel AB', 'RUN/495/2026', 'oct'),
      kase('5569232506', 'Kang Sverige AB', 'RUN/316/2026', 'sep'),
      kase('5566325709', 'M & M Studios AB', 'RUN/552/2026', 'nov'),
      kase(null, 'NOIRA Impact AB', 'RUN/74/2026', 'mar'), // not in SCB's file under this name
      kase('5595932194', 'Päron Family AB', 'RUN/463/2026', 'dec15'),
      kase('5592438419', 'Respin AB', 'RUN/585/2026', 'dec1'),
      kase('5595649988', 'Sarah Erikas Grejer AB', 'RUN/119/2026', 'mar'),
      kase('5595095455', 'Storlien Elservice AB', 'RUN/561/2026', 'nov'),
      kase('5592384928', 'Taktältarna Åre AB', 'RUN/141/2026', 'mar'),
      kase('5592384928', 'Taktältarna Åre AB', 'RUN/536/2026', 'oct'),
    ],
  };
})();
