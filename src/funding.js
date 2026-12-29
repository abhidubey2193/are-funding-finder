// Funding catalogue for Åre. Every entry was read on the official page in `url`.
// `evidence` holds exact phrases from that page, and `more` lists further official pages with theirs; `npm run check-sources` verifies they are still there.
// Rules: hard rules exclude an entry when they fail; soft rules only ask the user to check.
(function () {
  const CHECKED = '2026-12-28';
  const SME = { field: 'employees', op: 'lt', value: 250, label: 'Fewer than 250 employees' };
  const COMPANY = { field: 'type', op: 'in', value: ['company', 'starting'], label: 'For businesses' };
  const ORG = { field: 'type', op: 'in', value: ['association', 'public'], label: 'For associations and other organisations, not single businesses' };
  const COUNTY = { field: 'location', op: 'in', value: ['are', 'jamtland'], label: 'Based in Jämtland county' };
  const need = (...value) => ({ field: 'needs', op: 'any', value, label: 'Matches what you want to fund' });
  const REGION = [
    COMPANY, COUNTY, SME,
    { field: 'type', op: 'notIn', value: ['starting'], soft: true, label: 'Registered workplace in the county', ask: 'You need a registered workplace in Jämtland county. Ask the region when to apply if you have not registered yet.' },
    { field: 'sector', op: 'notIn', value: ['farming'], label: 'Not primary farming, fishing or aquaculture' },
    { field: 'started', op: 'eq', value: 'no', label: 'Nothing ordered or started before you apply' },
    { field: 'sector', op: 'notIn', value: ['care', 'property'], soft: true, label: 'Sector normally supported', ask: 'Publicly commissioned care or schooling, and letting premises, are normally not supported.' },
  ];
  const REGION_CONDITIONS = [
    'Apply before you order, sign or start anything.',
    'Pay and benefits must at least match the collective agreement.',
    'The business should be able to become profitable and create at least one full-time job.',
    'Paid out afterwards, so you need to cover the costs first.',
  ];
  const R = 'https://www.regionjh.se/utveckling--finansiering/stod--finansiering/';
  const RO = R + 'foretagsstod/stoderbjudanden/';
  const OPEN_ALL_YEAR = 'Stöderbjudandet är öppet för ansökningar året om';
  // The funder's own application service, read from the official pages 29 December 2026. Left out where another step comes first.
  const JV_SERVICE = 'https://minasidor.app.jordbruksverket.se', ALMI_SERVICE = 'https://etjanster.almi.se/oversikt/flow/1006';
  const APPLY = {
    'almi-micro': ALMI_SERVICE, 'almi-business': ALMI_SERVICE, 'almi-green': ALMI_SERVICE, 'almi-innovation': ALMI_SERVICE, 'almi-growth': ALMI_SERVICE, 'almi-export': ALMI_SERVICE,
    'farm-start': JV_SERVICE, 'farm-diversify': JV_SERVICE, 'food-processing': JV_SERVICE, 'eip-food': JV_SERVICE,
    bygdemedel: 'https://www.lansstyrelsen.se/e-portal/sok-e-tjanster/ansok-om-bygdemedel.html',
    'new-start-job': 'https://arbetsformedlingen.se/for-arbetsgivare/kom-igang-med-din-rekrytering/fa-stod-i-rekryteringen/nystartsjobb/ansokan-om-nystartsjobb',
    vaxa: 'https://www.skatteverket.se/foretag/arbetsgivare/arbetsgivaravgifterochskatteavdrag/vaxastod/ansokomvaxastod.4.4a54dc8b19aa6175a151f63.html',
  };
  const MIN = 'https://minansokan.se/ma2020client/';
  const SKV = 'https://www.skatteverket.se/foretag/arbetsgivare/arbetsgivaravgifterochskatteavdrag/';
  const ALMI = 'https://www.almi.se/lan-finansiering/';
  const ALMI_CONDITIONS = ['This is a loan: it must be repaid with interest.', 'Almi makes an individual credit assessment.', 'The company must be registered before Almi can decide.'];
  const LEADER = 'https://leadergrogrund.se/kom-igang/';
  const LEADER_WINDOW = { kind: 'confirm', text: 'Contact the Leader office first; the board decides at regular meetings' };
  const LEADER_CONDITIONS = ['You need to work with someone else who also benefits.', 'The project must include voluntary work.', 'Support for a single business that only develops itself is not granted.'];
  const PARTNER = { field: 'partner', op: 'eq', value: 'yes', soft: true, label: 'A partner who also benefits', ask: 'You need at least one partner. Find one before applying.' };
  const LEADER_AREA = [
    { field: 'location', op: 'in', value: ['are', 'jamtland'], label: 'Project in the Leader area' },
    { field: 'location', op: 'eq', value: 'are', soft: true, label: 'Åre is in the Leader area', ask: 'Leader Grogrund covers Berg, Härjedalen, Krokom, Åre and rural Östersund. Check that your place is included.' },
  ];

  const KLIV = 'https://www.naturvardsverket.se/amnesomraden/klimatomstallningen/klimatklivet/';
  const LST = 'https://www.lansstyrelsen.se/jamtland/natur-och-landsbygd/stod-till-jordbruk-och-landsbygd/';
  const JV = 'https://jordbruksverket.se/stod/';
  const FARM = { field: 'sector', op: 'in', value: ['farming'], label: 'Farming, horticulture or reindeer husbandry' };
  const FARM_COST = { field: 'budget', op: 'gte', value: 100000, label: 'Costs of at least SEK 100,000' };
  const FARM_STARTED = { field: 'started', op: 'eq', value: 'no', label: 'Nothing ordered or started before you apply' };
  const FARM_ROUNDS = { kind: 'rounds', rounds: [{ opens: '2027-01-01', closes: '2027-02-28' }, { opens: '2027-03-01', closes: '2027-04-30' }] };
  const FARM_HOW = 'Apply in Jordbruksverket’s service. Länsstyrelsen in Jämtland decides.';
  const FARM_CONDITIONS = ['Only costs invoiced and paid after you apply count.', 'Applications are scored, and you need at least 300 points.'];

  globalThis.FUNDING = [
    {
      id: 'regional-deduction', type: 'tax', funder: 'Skatteverket', name: 'Regional support', nameSv: 'Regionalt stöd',
      summary: 'Deduct 10% of the contribution base from your employer contributions each month.',
      amount: '10%, up to SEK 7,100 a month', estimate: { kind: 'regional' },
      window: { kind: 'always', text: 'Claim it in each monthly employer declaration' },
      rules: [
        COMPANY, COUNTY,
        { field: 'sector', op: 'notIn', value: ['transport', 'finance'], label: 'Not transport, steel, coal, finance or insurance' },
        { field: 'payroll', op: 'gt', value: 0, label: 'You pay salaries' },
      ],
      conditions: ['Only for work at a permanent establishment in the support area.', 'Contributions cannot go below the 10.21% pension fee, so staff aged 67 or over at the start of the year do not count.', 'Any activity at all in transport, steel or coal rules the business out.'],
      how: 'Enter the base in box 471 and the deduction in box 476.',
      url: SKV + 'regionaltstod.4.6491ed82199c4722dae19af.html', evidence: ['Avdraget får vara högst 7 100 kronor per månad', 'dra av 10 procent av avgiftsunderlaget', 'Strömsunds, Åre och Östersunds kommuner', 'stål, kol, transport'],
    },
    {
      id: 'vaxa', type: 'tax', funder: 'Skatteverket', name: 'First-employees support', nameSv: 'Växa-stöd',
      summary: 'Get most of the employer contributions back for your first one or two employees, for up to 24 months.',
      amount: 'Down to 10.21% on pay up to SEK 35,000 a month', estimate: { kind: 'vaxa' },
      window: { kind: 'always', text: 'Apply for repayment after declaring' },
      rules: [
        COMPANY, need('hire'),
        { field: 'employees', op: 'lte', value: 1, label: 'No more than one employee before this hire' },
      ],
      conditions: ['At most one employee at any time since 1 January 2024. Earlier staff can rule you out.', 'The job must be for at least three months in a row and 20 hours a week.', 'Owners and close relatives do not qualify.', 'Regional support for the same person lowers what you get back, so do not add the two together.'],
      how: 'Declare full contributions, then apply to Skatteverket for repayment.',
      url: SKV + 'vaxastod/reglerforvaxastod.4.361dc8c15312eff6fd37447.html', evidence: ['35 000 kronor x (31,42 procent - 10,21 procent)', 'minst 20 timmar per vecka', 'upp till 24 kalendermånader i följd'],
    },
    {
      id: 'rd-deduction', type: 'tax', funder: 'Skatteverket', name: 'Research and development deduction', nameSv: 'Forskningsavdrag',
      summary: 'Lower employer contributions for staff who do commercial research or development.',
      amount: '20% of the pay concerned', window: { kind: 'always', text: 'Claim it in each monthly employer declaration' },
      rules: [COMPANY, need('research'), { field: 'payroll', op: 'gt', value: 0, label: 'You pay salaries' }],
      conditions: ['The person must spend at least 50% of their time, and 15 hours a month, on qualified R&D.', 'Ordinary product improvement does not count.', 'Use this before regional support if you qualify for both.'],
      how: 'Claim it in the employer declaration and keep documentation.',
      url: SKV + 'forskningsavdrag.4.8dcbbe4142d38302d7cb4.html', evidence: ['20 procent av ersättningen', 'på minst 50 procent'],
    },
    {
      id: 'micro-grant', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Small investment grant', nameSv: 'Mikrostöd',
      summary: 'For machines, equipment, product development, marketing or training linked to a development step.',
      amount: 'Up to 50% of costs between SEK 20,000 and 60,000', estimate: { kind: 'share', rate: 0.5 },
      window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('equipment', 'development', 'marketing', 'training'), { field: 'budget', op: 'gte', value: 20000, label: 'Costs of at least SEK 20,000' }, { field: 'budget', op: 'lte', value: 60000, label: 'Costs of at most SEK 60,000' }],
      conditions: ['Normally granted once per business.', ...REGION_CONDITIONS, 'Counts towards the EU limit of EUR 300,000 in minor aid over three years.'],
      how: 'Apply through Min ansökan and attach quotes.', apply: MIN,
      url: RO + 'stod-till-mindre-investeringar-mikrostod', evidence: ['minst 20 000 kronor och maximalt 60 000 kronor', 'maximala stödnivån 50 %', OPEN_ALL_YEAR],
    },
    {
      id: 'sme-investment', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Investment grant for small and medium-sized businesses', nameSv: 'Stöd till investeringar i små och medelstora företag',
      summary: 'For buildings, equipment or facilities.',
      amount: 'Up to 50%, at most EUR 300,000', estimate: { kind: 'share', rate: 0.5, eurCap: 300000 },
      window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('equipment', 'premises', 'energy'), { field: 'budget', op: 'gte', value: 200000, label: 'Costs of at least SEK 200,000' }],
      conditions: [...REGION_CONDITIONS, 'Counts towards the EU limit of EUR 300,000 in minor aid over three years.'],
      how: 'Apply through Min ansökan and attach quotes.', apply: MIN,
      url: RO + 'stod-till-investeringar-i-sma-och-medelstora-foretag', evidence: ['maximala stödnivån i det här erbjudandet är 50 %', '200 000 kronor', OPEN_ALL_YEAR],
    },
    {
      id: 'large-investment', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Larger investment grant', nameSv: 'Stöd till större investeringar',
      summary: 'For larger investments that matter to the regional economy, including tourist accommodation.',
      amount: 'Up to 40% for small and 30% for medium-sized businesses', estimate: { kind: 'large' },
      window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('equipment', 'premises'), { field: 'budget', op: 'gte', value: 200000, soft: true, label: 'A larger investment', ask: 'The page gives no minimum, but this is meant for larger investments. Ask which grant fits yours.' }],
      conditions: ['Must be important for regional development.', 'Investments that reach markets outside the region, or create relatively many jobs, come first.', ...REGION_CONDITIONS],
      how: 'Talk to the region first, then apply through Min ansökan.', apply: MIN,
      url: RO + 'stod-till-storre-investeringar', evidence: ['40 % för små företag, 30 % för medelstora företag', 'Kommersiellt turistiskt boende', OPEN_ALL_YEAR],
    },
    {
      id: 'business-development', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Business development grant', nameSv: 'Stöd till företagsutveckling',
      summary: 'Buy outside expertise, such as a market study, skills analysis or help to go international.',
      amount: 'Up to 50% of the cost of outside help', window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('development', 'export', 'marketing')],
      conditions: ['Training your own staff is normally not covered.', ...REGION_CONDITIONS], how: 'Apply through Min ansökan and attach quotes.', apply: MIN,
      url: RO + 'stod-till-foretagsutveckling', evidence: ['maximala stödnivån 50 % av kostnaderna', OPEN_ALL_YEAR],
    },
    {
      id: 'sustainability', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Sustainability analysis grant', nameSv: 'Stöd till hållbarhetsanalys',
      summary: 'Buy an analysis, for example of energy savings, circular products or social impact.',
      amount: 'Up to 75% of the analysis, from SEK 20,000 in costs', window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('energy', 'circular'), { field: 'budget', op: 'gte', value: 20000, label: 'Costs of at least SEK 20,000' }],
      conditions: ['Covers the outside analysis, not the equipment you buy afterwards.', ...REGION_CONDITIONS], how: 'Apply through Min ansökan and attach quotes.', apply: MIN,
      url: RO + 'stod-till-hallbarhetsanalys', evidence: ['maximala stödnivån 75 %', 'planeringsunderlag för energieffektivisering', OPEN_ALL_YEAR],
    },
    {
      id: 'trade-fair', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Trade fair grant', nameSv: 'Stöd till deltagande i mässa',
      summary: 'Exhibit at a trade fair for the first time to reach new markets.',
      amount: 'Up to 50%; travel and lodging up to SEK 20,000', window: { kind: 'always', text: 'Open all year' },
      rules: [...REGION, need('export', 'marketing')],
      conditions: ['For a first visit to the fair.', ...REGION_CONDITIONS], how: 'Apply through Min ansökan and attach quotes.', apply: MIN,
      url: RO + 'stod-till-deltagande-i-massa', evidence: ['resa och logi upp till 20 000 kronor', 'maximala stödnivån 50 %', OPEN_ALL_YEAR],
    },
    {
      id: 'circular', type: 'grant', funder: 'Region Jämtland Härjedalen + EU', name: 'Extra funds for circular business', nameSv: 'Cirkulär omställning',
      summary: 'Extra EU money for reusing materials, recovering heat, cutting waste or new circular services.',
      amount: 'Depends on which regional grant it is combined with',
      window: { kind: 'confirm', text: 'Funds are time-limited, and the region’s pages give different end years (2026 and 2027). Confirm before applying.' },
      rules: [...REGION, need('circular', 'energy')],
      conditions: ['You must show that EU funds were used.', 'Larger purchases must follow public procurement principles.', ...REGION_CONDITIONS], how: 'Contact the region, then apply through Min ansökan.', apply: MIN,
      url: R + 'foretagsstod/eu-satsningar/cirkular-omstallning', evidence: ['Medlen finns tillgängliga under en begränsad period', '2024 – 2026'],
    },
    {
      id: 'international', type: 'grant', funder: 'Region Jämtland Härjedalen + EU', name: 'Extra funds for going international', nameSv: 'Internationell konkurrenskraft',
      summary: 'Extra EU money for export plans, certification, international fairs or adapting products.',
      amount: 'Depends on which regional grant it is combined with',
      window: { kind: 'confirm', text: 'Funds are time-limited, and the region’s pages give different end years (2027 and 2028). Confirm before applying.' },
      rules: [...REGION, need('export')],
      conditions: ['You must show that EU funds were used.', 'Larger purchases must follow public procurement principles.', ...REGION_CONDITIONS], how: 'Contact the region, then apply through Min ansökan.', apply: MIN,
      url: R + 'foretagsstod/eu-satsningar/internationell-konkurrenskraft', evidence: ['Medlen finns tillgängliga under en begränsad period', '2025–2027'],
    },
    {
      id: 'rural-service', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Rural shop and fuel support', nameSv: 'Stöd till kommersiell service',
      summary: 'Investment and operating support for village shops and fuel stations where services are sparse.',
      amount: 'Decided case by case', window: { kind: 'confirm', text: 'No dates on the page; ask the region' },
      rules: [COMPANY, COUNTY, { field: 'sector', op: 'in', value: ['grocery'], label: 'Village shop or fuel station' }],
      conditions: ['Seasonal shops do not qualify; you must be open all year.', 'Distance to the nearest other shop matters.'], how: 'Apply through Min ansökan.', apply: MIN,
      url: R + 'foretagsstod/kommersiell-service-i-landsbygd', evidence: ['Säsongsbutiker kan inte erhålla stöd', 'Investeringsbidrag kan lämnas'],
    },
    {
      id: 'regional-project', type: 'grant', funder: 'Region Jämtland Härjedalen', name: 'Regional project funding', nameSv: 'Projektstöd',
      summary: 'For time-limited projects that help businesses across the county.',
      amount: 'Up to 50% of project costs', estimate: { kind: 'share', rate: 0.5 },
      window: { kind: 'rounds', rounds: [{ closes: '2026-11-26' }, { closes: '2026-12-31' }, { closes: '2027-03-01' }, { closes: '2027-03-19' }] },
      rules: [ORG, COUNTY, need('community', 'event'), { field: 'needs', op: 'any', value: [], soft: true, label: 'Helps businesses', ask: 'The project must help businesses in one or more industries, directly or indirectly.' }],
      conditions: ['Businesses must be a direct or indirect target group.', 'Ordinary operations are not funded.', 'Paid out afterwards.', 'Contact the region early; dialogue is expected.'], how: 'Discuss the idea with the region, then apply through Min ansökan.', apply: MIN,
      url: R + 'projektstod/beslutsdatum', evidence: ['2026-12-31', '2027-03-01', '2027-03-19'],
    },
    {
      id: 'almi-micro', type: 'loan', funder: 'Almi', name: 'Micro loan', nameSv: 'Mikrolån',
      summary: 'A small loan with simpler security requirements. Co-funding is not always needed.',
      amount: 'Up to SEK 250,000', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, { field: 'employees', op: 'lte', value: 9, label: 'At most nine employees' }, need('equipment', 'development', 'marketing', 'hire', 'cash')],
      conditions: ['Turnover or balance sheet below EUR 2 million.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'mikrolan/', evidence: ['upp till 250 000 kronor', 'max nio anställda'],
    },
    {
      id: 'almi-business', type: 'loan', funder: 'Almi', name: 'Business loan', nameSv: 'Företagslån',
      summary: 'For established businesses that want to invest, grow or change direction.',
      amount: 'No fixed limit; Almi normally covers 30–50%', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, SME, { field: 'type', op: 'eq', value: 'company', label: 'Established business' }, need('equipment', 'premises', 'marketing', 'hire', 'development')],
      conditions: ['Co-funding is often required, for example from a bank.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'foretagslan/', evidence: ['30 till 50 procent av kapitalbehovet', 'driver ett etablerat företag'],
    },
    {
      id: 'almi-green', type: 'loan', funder: 'Almi', name: 'Green loan', nameSv: 'Grönt lån',
      summary: 'For energy savings, solar panels, chargers or circular solutions.',
      amount: 'Up to SEK 20 million', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, SME, need('energy', 'circular')],
      conditions: ['Must meet EU criteria for sustainable investments.', 'Co-funding is required.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'gront-lan/', evidence: ['upp till 20 miljoner kronor', 'solpaneler'],
    },
    {
      id: 'almi-innovation', type: 'loan', funder: 'Almi', name: 'Innovation loan', nameSv: 'Innovationslån',
      summary: 'For prototypes, tests and other steps before a new idea reaches the market.',
      amount: 'SEK 50,000–500,000, up to 50% of the project', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, SME, need('research', 'development'), { field: 'needs', op: 'any', value: ['research'], soft: true, label: 'Something genuinely new', ask: 'This is for new products, services or processes with higher risk than a normal investment.' }],
      conditions: ['Co-funding is required.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'innovationslan/', evidence: ['minst 50 000 kronor och högst 500 000 kronor', 'upp till 50 procent'],
    },
    {
      id: 'almi-growth', type: 'loan', funder: 'Almi', name: 'Growth loan', nameSv: 'Tillväxtlån',
      summary: 'For innovative limited companies expanding faster than the bank will fund.',
      amount: 'Up to SEK 10 million', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, SME, { field: 'type', op: 'eq', value: 'company', label: 'Established business' }, { field: 'legalForm', op: 'eq', value: 'ab', label: 'Limited company (aktiebolag)' }, need('research', 'export'), { field: 'needs', op: 'any', value: [], soft: true, label: 'Innovative and growing', ask: 'You need a clear expansion plan.' }],
      conditions: ['Co-funding is normally required.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'tillvaxtlan/', evidence: ['upp till 10 miljoner kronor', 'aktiebolag'],
    },
    {
      id: 'almi-export', type: 'loan', funder: 'Almi', name: 'Export loan', nameSv: 'Exportlån',
      summary: 'For stock, production or customer credit when you sell abroad.',
      amount: 'No fixed limit; Almi normally covers 30–50%', window: { kind: 'always', text: 'Apply any time' },
      rules: [COMPANY, SME, need('export')],
      conditions: ['Best suited to established businesses with a clear export plan.', 'Co-funding is normally required.', ...ALMI_CONDITIONS], how: 'One application covers all Almi loans.',
      url: ALMI + 'exportlan/', evidence: ['Det finns ingen fast övre gräns för hur mycket du kan låna med Exportlån'],
    },
    {
      id: 'leader-business', type: 'grant', funder: 'Leader Grogrund', name: 'Leader support for entrepreneurs', nameSv: 'Projektstöd till företag', together: true, team: 'leader',
      summary: 'For business projects run with others that also benefit the local area.',
      amount: 'SEK 24,000–300,000; your share is 30–60%', window: LEADER_WINDOW,
      rules: [{ field: 'type', op: 'in', value: ['company', 'starting', 'association'], label: 'Business or association' }, { field: 'type', op: 'in', value: ['company', 'starting'], soft: true, label: 'Benefits entrepreneurs', ask: 'An association can apply only if the benefit goes to entrepreneurs.' }, ...LEADER_AREA, PARTNER, need('community', 'event', 'development', 'premises')],
      conditions: LEADER_CONDITIONS, how: 'Send an expression of interest to Leader Grogrund, then apply in Jordbruksverket’s service.',
      url: LEADER, evidence: ['Kan även sökas av föreningar om nyttan hamnar hos entreprenörer', 'Största belopp som är sökbart är 300 000 kronor', 'Sökande behöver samarbeta med någon annan', '(30-60 %)'],
    },
    {
      id: 'leader-project', type: 'grant', funder: 'Leader Grogrund', name: 'Leader project support', nameSv: 'Projektstöd', together: true, team: 'leader',
      summary: 'For larger local development projects with broad public benefit.',
      amount: 'SEK 24,000–800,000; your share is 0–60%', window: LEADER_WINDOW,
      rules: [ORG, ...LEADER_AREA, PARTNER, need('community', 'event', 'premises')],
      conditions: LEADER_CONDITIONS, how: 'Send an expression of interest to Leader Grogrund, then apply in Jordbruksverket’s service.',
      url: LEADER, evidence: ['Maximalt belopp att söka är 800 000 kr', '(0-60 %)'],
    },
    {
      id: 'leader-study', type: 'grant', funder: 'Leader Grogrund', name: 'Leader feasibility study', nameSv: 'Förstudiestöd', together: true, team: 'leader',
      summary: 'Investigate a bigger idea before you commit, for up to six months.',
      amount: 'SEK 24,000–200,000; your share is 0–60%', window: LEADER_WINDOW,
      rules: [ORG, ...LEADER_AREA, PARTNER, need('community', 'event')],
      conditions: LEADER_CONDITIONS, how: 'Send an expression of interest to Leader Grogrund, then apply in Jordbruksverket’s service.',
      url: LEADER, evidence: ['Maximalt belopp att söka är 200 000 kr', 'längst vara sex månader'],
    },
    {
      id: 'bygdemedel', type: 'grant', funder: 'Länsstyrelsen Jämtland', name: 'Hydropower community funds', nameSv: 'Bygdemedel',
      summary: 'For lasting community investments, such as a village hall, trail or sports facility, in places affected by hydropower.',
      amount: 'Decided case by case', window: { kind: 'annual', monthDay: '10-31' },
      rules: [{ field: 'type', op: 'in', value: ['association'], label: 'Open association with an organisation number' }, COUNTY, need('community', 'premises', 'energy'), { field: 'needs', op: 'any', value: [], soft: true, label: 'Area affected by hydropower', ask: 'Check with Länsstyrelsen that your area is affected by hydropower.' }],
      conditions: ['Nothing used in a commercial business.', 'Operating costs, own work and movable items such as vehicles are not covered.'], how: 'Apply in Länsstyrelsen’s e-service.',
      url: 'https://www.lansstyrelsen.se/jamtland/stat-och-kommun/samhallsbyggnad/utveckling-av-landsbygder/utveckling-med-bygdemedel.html', evidence: ['sista ansökningsdatum 31 oktober', 'affärsverksamhet'],
    },
    {
      id: 'are-association', type: 'grant', funder: 'Åre kommun', name: 'Association grants', nameSv: 'Föreningsbidrag',
      summary: 'Yearly grants for youth activities, premises, and disability and pensioner associations.',
      amount: 'Set by the municipality’s grant rules', window: { kind: 'annual', monthDay: '03-30' },
      rules: [{ field: 'type', op: 'in', value: ['association'], label: 'Association' }, { field: 'location', op: 'eq', value: 'are', label: 'Active in Åre municipality' }, need('community', 'premises')],
      conditions: ['Register the association with the municipality first.', 'Attach last year’s activity report and accounts.'], how: 'Apply through Åre kommun’s association service.', apply: 'https://are.e-serve.se/facilities/foreningsserviceare',
      url: 'https://are.se/kultur-och-fritid/foreningar-och-foreningsliv/foreningsstod-och-bidrag', evidence: ['senast den 30 mars', 'Lokalbidrag'],
    },
    {
      id: 'are-start', type: 'grant', funder: 'Åre kommun', name: 'Start-up grant for new associations', nameSv: 'Startbidrag',
      summary: 'Helps cover the first costs of a new association.', amount: 'Set by the municipality’s grant rules',
      window: { kind: 'always', text: 'Applications taken all year' },
      rules: [{ field: 'type', op: 'in', value: ['association', 'group'], label: 'New association' }, { field: 'location', op: 'eq', value: 'are', label: 'Active in Åre municipality' }, need('community', 'event'), { field: 'type', op: 'eq', value: 'none', soft: true, label: 'Newly formed', ask: 'Only for new associations. The association must be registered with the municipality.' }],
      conditions: ['Register the association with the municipality first.'], how: 'Apply through Åre kommun’s association service.', apply: 'https://are.e-serve.se/facilities/foreningsserviceare',
      url: 'https://are.se/kultur-och-fritid/foreningar-och-foreningsliv/foreningsstod-och-bidrag', evidence: ['Löpande ansökningar gäller för', 'Startbidrag'],
    },
    {
      id: 'are-culture', type: 'grant', funder: 'Åre kommun', name: 'Cultural event grant', nameSv: 'Kulturarrangemangsbidrag',
      summary: 'For associations arranging cultural activities for people in Åre, especially children and young people.', amount: 'Set by the municipality’s grant rules',
      window: { kind: 'always', text: 'Applications taken all year' },
      rules: [{ field: 'type', op: 'in', value: ['association'], label: 'Association' }, { field: 'location', op: 'eq', value: 'are', label: 'Active in Åre municipality' }, need('event')],
      conditions: ['Register the association with the municipality first.', 'The event must be cultural.'], how: 'Apply through Åre kommun’s association service.', apply: 'https://are.e-serve.se/facilities/foreningsserviceare',
      url: 'https://are.se/kultur-och-fritid/foreningar-och-foreningsliv/foreningsstod-och-bidrag', evidence: ['Löpande ansökningar gäller för', 'Kulturarrangemangsbidrag'],
    },
    {
      id: 'are-event-fund', type: 'grant', funder: 'Åre kommun', name: 'Event fund', nameSv: 'Evenemangsfonden',
      summary: 'Development support for new or growing events in Åre.', amount: 'Not stated',
      window: { kind: 'closed', text: 'The municipality says you cannot apply at the moment' },
      rules: [{ field: 'location', op: 'eq', value: 'are', label: 'Event in Åre municipality' }, need('event')],
      conditions: ['Another page on are.se still links to the application form. The event page says the fund is closed for now.'], how: 'Watch the event page for news.',
      url: 'https://are.se/foretag-och-jobb/arrangera-evenemang/arrangera-evenemang---sa-har-kommer-du-igang', evidence: ['För närvarande går det inte att söka ekonomiskt stöd genom evenemangsfonden'],
    },
    {
      id: 'eip-food', type: 'grant', funder: 'Jordbruksverket + EU', name: 'Innovation across the food chain', nameSv: 'Ökad innovation och samverkan i hela livsmedelskedjan', together: true, team: 'innovation',
      summary: 'For groups developing new products, services or ways of working that benefit farming.',
      amount: 'Share of a SEK 30 million call', window: { kind: 'rounds', rounds: [{ opens: '2026-11-16', closes: '2027-01-22' }] },
      rules: [{ field: 'type', op: 'in', value: ['company', 'association', 'public'], label: 'Business or organisation' }, { field: 'sector', op: 'in', value: ['farming', 'foodmaking', 'restaurant', 'grocery', 'tech'], label: 'Linked to farming or food' }, need('research', 'development'), PARTNER, { field: 'sector', op: 'eq', value: 'farming', soft: true, label: 'Benefits farming', ask: 'The benefit must reach farming, horticulture or reindeer husbandry, not only food processing or sales.' }],
      conditions: ['Form an innovation group of at least two organisations and sign a cooperation agreement first.', 'The benefit must reach farming, horticulture or reindeer husbandry.'], how: 'Contact the innovation support team, then apply in Jordbruksverket’s service.',
      url: 'https://jordbruksverket.se/stod/utlysningar-och-upphandlingar/okad-innovation-och-samverkan-i-hela-livsmedelskedjan', evidence: ['mellan den 16 november 2026 och den 22 januari 2027', '30 miljoner kronor'],
    },
    {
      id: 'tvv-tech', type: 'grant', funder: 'Tillväxtverket', name: 'Helping businesses use new technology', nameSv: 'Tillämpning av ny teknik', together: true,
      summary: 'For business-support organisations that together help small businesses adopt new technology.',
      amount: 'SEK 2–5 million per project, up to 100%', window: { kind: 'rounds', rounds: [{ opens: '2027-01-04', closes: '2027-01-25', closeTime: '16:00' }] },
      rules: [ORG, need('community'), PARTNER, { field: 'needs', op: 'any', value: [], soft: true, label: 'Business-support organisation', ask: 'Only for organisations whose work includes supporting businesses.' }],
      conditions: ['Two to five partners from at least two parts of Sweden.', 'The project must finish by 15 November 2027.'], how: 'Apply through Min ansökan.', apply: MIN,
      url: 'https://tillvaxtverket.se/tillvaxtverket/sokfinansiering/utlysningar/utlysningar/tillampningavnytekniksomhavstangforomstallningochproduktivitet.13471.html', evidence: ['öppnar 4 januari och stänger 25 januari klockan 16:00', 'minst två och högst fem'],
    },
    {
      id: 'klimatklivet', type: 'grant', funder: 'Naturvårdsverket', name: 'Climate investment support', nameSv: 'Klimatklivet',
      summary: 'For physical investments that cut greenhouse gas emissions, such as replacing fossil fuel in heating, machines or transport.',
      amount: 'Usually 20–65% of the investment, at most 70%',
      window: { kind: 'planned', text: 'Not open now. Two rounds are planned for 2027: one in April and one from 30 August to 10 September. The dates are preliminary and depend on budget decisions.' },
      rules: [
        { field: 'type', op: 'in', value: ['company', 'association', 'public'], label: 'Business or organisation, not a private person' }, need('energy'),
        { field: 'started', op: 'eq', value: 'no', label: 'Nothing ordered or started before the decision' },
        { field: 'needs', op: 'any', value: [], soft: true, label: 'Cuts emissions', ask: 'The investment must cut emissions, and must not be profitable enough to happen without support.' },
      ],
      conditions: ['You need a calculation of how much emissions will fall.', 'Solar panels and other electricity production are not covered.', 'Nothing may be ordered before the decision, not only before you apply.', 'Public charging stations have a separate tender, planned for 18 to 29 October 2027.'],
      how: 'Prepare the emissions calculation and quotes before the round opens.',
      url: KLIV + 'klimatklivets-ansokningsomgangar/', evidence: ['Ansökningsomgångarna nedan är preliminära', '30 augusti', '10 september'],
      more: [
        { url: KLIV + 'sa-fungerar-klimatklivet/hur-mycket-stod-kan-jag-fa', evidence: ['upp till 70 procent av investeringskostnaden och ligger vanligtvis mellan 20 och 65 procent'] },
        { url: KLIV + 'sa-fungerar-klimatklivet/kan-mitt-projekt-fa-stod', evidence: ['Åtgärden får påbörjas först efter att beslut har fattats', 'Alla typer av organisationer kan få stöd', 'Investeringar för att producera el kan inte få stöd'] },
      ],
    },
    {
      id: 'transport-aid', type: 'grant', funder: 'Tillväxtverket', name: 'Transport aid', nameSv: 'Transportbidrag', noDraft: true,
      summary: 'Money back on long freight journeys for manufacturers in the four northernmost counties.',
      amount: '20% of approved freight costs for production in Åre (5–40% elsewhere)',
      window: { kind: 'rounds', rounds: [{ closes: '2027-03-31' }] },
      rules: [COMPANY, COUNTY, { field: 'sector', op: 'in', value: ['craft', 'foodmaking'], label: 'Manufacturing' },
        { field: 'needs', op: 'any', value: [], soft: true, label: 'Long freight journeys', ask: 'The goods must be substantially processed at your site in the county and travel more than 401 km.' }],
      conditions: ['This round covers transport from 1 July to 31 December 2026. For January to June the deadline is 30 September.', 'The freight invoice must be made out to your company.', 'Parcel services are generally not covered.', 'Some goods are excluded, such as timber, firewood, paper and metal.'],
      how: 'Fill in Tillväxtverket’s freight cost template, then apply through Min ansökan.', apply: MIN,
      url: 'https://tillvaxtverket.se/tillvaxtverket/sokfinansiering/utlysningar/utlysningar/transportbidrag.3521.html', evidence: ['Stänger 31 mars 2027', 'mellan 5 och 40 procent', 'längre än 401 km', 'sista ansökningsdag den 30 september'],
    },
    {
      id: 'new-start-job', type: 'grant', funder: 'Arbetsförmedlingen', name: 'New start job', nameSv: 'Nystartsjobb', noDraft: true,
      summary: 'Support when you hire someone who has been out of work for a long time or is new in Sweden.',
      amount: '1, 2 or 2.5 times the employer contribution, on pay up to SEK 20,000 a month', window: { kind: 'always', text: 'Apply any time' },
      rules: [
        { field: 'type', op: 'in', value: ['company', 'starting', 'association', 'public'], label: 'Employer' }, need('hire'),
        { field: 'needs', op: 'any', value: [], soft: true, label: 'The person you hire', ask: 'It depends on the person you hire: how long they have been out of work, or whether they are new in Sweden.' },
      ],
      conditions: ['The job must not begin before the decision.', 'Pay must follow the collective agreement.', 'Given for six months up to two years, decided for at most one year at a time.'],
      how: 'Apply to Arbetsförmedlingen in good time; handling is slower than usual right now.',
      url: 'https://arbetsformedlingen.se/for-arbetsgivare/anstall-med-stod/nystartsjobb', evidence: ['Anställningen får inte börja innan beslut', '1, 2 och 2,5 gånger arbetsgivaravgiften', 'upp till 20 000 kronor per månad'],
    },
    {
      id: 'farm-start', type: 'grant', funder: 'Jordbruksverket + EU', name: 'Start-up support for young farmers', nameSv: 'Startstöd', noDraft: true,
      summary: 'For people aged 40 or under who start, take over or scale up a farm, horticulture or reindeer business.',
      amount: 'SEK 150,000 for half-time or 300,000 for full-time work', window: { kind: 'rounds', rounds: [{ opens: '2027-01-01', closes: '2027-02-15' }] },
      rules: [COMPANY, COUNTY, FARM, { field: 'needs', op: 'any', value: [], soft: true, label: 'Aged 40 or under', ask: 'A person applies, not the company: an owner aged 40 or under who started or took over within the last 24 months.' }],
      conditions: ['The business must focus on primary production.', 'You need a business plan for three to five years.', 'Länsstyrelsen has at least SEK 1.35 million for this round, and plans no more rounds.'],
      how: FARM_HOW,
      url: LST + 'startstod-2023-2027.html', evidence: ['1 januari- 15 februari 2027', 'planeras inga ytterligare utlysningar', '1 350 000 kronor'],
      more: [{ url: JV + 'jordbruk-tradgard-och-rennaring/nystartade-foretag-och-unga-jordbrukare/startstod', evidence: ['senast 24 månader efter', 'Det är bara fysiska personer som kan få stödet', '300 000 kronor'] }],
    },
    {
      id: 'farm-diversify', type: 'grant', funder: 'Jordbruksverket + EU', name: 'Farm diversification grant', nameSv: 'Investeringsstöd för diversifiering',
      summary: 'For farms that invest in something beyond farming, such as tourism, a farm shop or contract work.',
      amount: '40% of the costs, at most SEK 800,000 over three years', estimate: { kind: 'share', rate: 0.4, cap: 800000 }, window: FARM_ROUNDS,
      rules: [COMPANY, COUNTY, FARM, need('equipment', 'premises', 'development'), FARM_COST, FARM_STARTED],
      conditions: ['Businesses that mainly breed horses do not qualify.', 'Food processing has its own grant.', ...FARM_CONDITIONS],
      how: FARM_HOW,
      url: LST + 'investeringsstod-for-diversifiering-till-annat-an-jordbruk.html', evidence: ['1 januari – 28 februari 2027', '1 mars – 30 april 2027'],
      more: [{ url: JV + 'jordbruk-tradgard-och-rennaring/investeringsstod-for-jordbruk-tradgard-och-rennaring/diversifiering-till-annat-an-jordbruk', evidence: ['maximalt 800 000 kronor', '40 procent av de utgifter', 'minst 100 000 kronor'] }],
    },
    {
      id: 'food-processing', type: 'grant', funder: 'Jordbruksverket + EU', name: 'Food processing investment grant', nameSv: 'Investeringsstöd för förädling av jordbruksprodukter',
      summary: 'For buildings and equipment used to turn farm products into food.',
      amount: '40% of the costs, at most SEK 1.2 million over three years', estimate: { kind: 'share', rate: 0.4, cap: 1200000 }, window: FARM_ROUNDS,
      rules: [COMPANY, COUNTY, { field: 'sector', op: 'in', value: ['farming', 'foodmaking'], label: 'Farming or food processing' }, need('equipment', 'premises'), FARM_COST, FARM_STARTED,
        { field: 'needs', op: 'any', value: [], soft: true, label: 'Approved ingredients', ask: 'The ingredients must be on Jordbruksverket’s list of farm products. If you are not a farm, you must have fewer than 50 employees.' }],
      conditions: ['Equipment for selling the products is not covered.', 'Fish processing is not covered.', ...FARM_CONDITIONS],
      how: FARM_HOW,
      url: LST + 'investeringsstod-for-foradling-av-jordbruksprodukter.html', evidence: ['1 januari – 28 februari 2027', '1 mars – 30 april 2027'],
      more: [{ url: JV + 'livsmedel/foradling-av-jordbruks--tradgards--eller-rennaringsprodukter/foradling-av-jordbruksprodukter', evidence: ['maximalt 1 200 000 kronor', '40 procent av de utgifter', 'färre än 50 anställda'] }],
    },
    {
      id: 'norrlandsfonden', type: 'loan', funder: 'Norrlandsfonden', name: 'Norrlandsfonden top loan', nameSv: 'Topplån från Norrlandsfonden',
      summary: 'A flexible loan for starting, growing, investing or taking over a business in northern Sweden.',
      amount: 'No amount on the page; agreed case by case', window: { kind: 'always', text: 'Contact the fund any time' },
      rules: [COMPANY, COUNTY, need('equipment', 'premises', 'development', 'marketing', 'export', 'cash')],
      conditions: ['This is a loan: it must be repaid with interest.', 'The fund looks for businesses that want to grow, and assesses each one individually.'],
      how: 'Call or email the analyst responsible for your municipality. You do not need to prepare anything first.',
      url: 'https://norrlandsfonden.se/samarbete-med-foretagare/', evidence: ['nyetableringar eller investeringar i nya produkter', 'ansvarig för din kommun'],
      more: [{ url: 'https://norrlandsfonden.se/att-lana/', evidence: ['Norrbotten, Västerbotten, Västernorrland, Jämtland eller Gävleborg'] }],
    },
  ].map((e) => ({ ...e, apply: e.apply ?? APPLY[e.id], checked: CHECKED }));

  // Calls and dates approved on the review page. `pending` funds have a changed official page that nobody has looked at yet.
  // The region's general rules hold for every business grant it offers, but its page for each grant does not repeat them.
  // Source: RQ, read 29 December 2026: "Ovanstånde gäller generellt för företagsstöden."
  const RQ = R + 'foretagsstod/fragor-och-svar-om-foretagsstod';
  const REGION_GENERAL = [REGION.find((r) => r.soft && r.field === 'sector'),
    { field: 'sector', op: 'notIn', value: ['farming'], soft: true, label: 'Sector normally supported', ask: 'The region has limited options to support primary farming, fishing and aquaculture.' }];
  const REGION_SOURCE = { url: RQ, evidence: ['Stöd ges i princip inte till fastighetsbolag som hyr ut lokaler', 'får som regel inte stöd', 'begränsade möjligheter att ge stöd till jordbrukets primärproduktion'] };
  // Limits on the official page that the automatic reading left out.
  const LIMITS = { 'tillvaxtverket-3519': { summary: 'Can co-finance investments above SEK 25 million.', rule: { field: 'budget', op: 'gte', value: 25000001, label: 'An investment above SEK 25 million' }, condition: 'Only for investments above SEK 25 million. For smaller ones, apply to the region.', evidence: 'över 25 miljoner kronor ska du ansöka till Tillväxtverket' } };
  const complete = (e) => {
    const limit = LIMITS[e.id], region = e.url.startsWith(RO);
    return { ...e, rules: [...e.rules, ...(region ? REGION_GENERAL : []), ...(limit ? [limit.rule] : [])], ...(limit ? { summary: limit.summary, conditions: [limit.condition, ...e.conditions], evidence: [...(e.evidence ?? []), limit.evidence] } : {}), ...(region ? { more: [...(e.more ?? []), REGION_SOURCE] } : {}) };
  };
  const more = globalThis.IMPORTED;
  if (more) {
    globalThis.FUNDING = [...globalThis.FUNDING, ...more.entries.map(complete)].map((e) => ({ ...e, window: more.windows[e.id] ?? e.window, checked: more.checked[e.id] ?? e.checked, pending: more.pending.includes(e.id) }));
    if (globalThis.I18N) for (const [en, sv] of Object.entries(more.sv)) if (!Object.hasOwn(globalThis.I18N.sv, en)) globalThis.I18N.sv[en] = sv;
  }
})();
