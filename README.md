# Åre Funding Finder

A prototype for the Smart Åre Hackathon challenge "Funding for Åre". It scans 1,703 companies and associations from public records and gives each one a funding roadmap, with no questionnaire. "Find matching funding" is an optional form for testing a specific plan.

Run `npm start` and open http://localhost:4173. There is nothing to install. It needs a `.env` file like `.env.example`. You can also open `index.html` directly, but then application drafts do not work.

- `npm test` runs the matching tests (Node 20 or later).
- `npm run check-sources` fetches every official page and checks that the facts we rely on are still there.
- `npm run update` checks the sources and collects changes for review. See below.

## Catalogue updates

`npm run update`, the button on `review.html`, or the first start of the day (`npm start` checks once per day while it runs):

1. Reads every official page behind the catalogue and compares its text with the last version a person accepted. Unchanged pages cost no AI tokens.
2. Reads the call list at Tillväxtverket. Closed calls and calls for other counties are dropped from the page's own status line, without AI. Dropped calls are listed on the review page.
3. Sends new and changed pages to the team model, once per version and at most 40 per run. Every fact needs an exact quote. Fixed rules check quotes, numbers, dates and contradicting totals.
4. Waits for a person. Only approved calls are written to `src/imported.js`. While a changed page waits, its fund is shown as "confirm", never as open.

Company matching never uses AI, so the number of companies does not affect the cost.

- Tillväxtverket and Region Jämtland Härjedalen's business grants are read in full. For Almi and Jordbruksverket only links added after the first check are reported. Skatteverket, Leader and the other sources are watched for changes on pages we already use, but new pages there are not found. EU Funding & Tenders is not connected.
- `data/updates.json` holds page texts, proposals and decisions. Use "Still correct" only after comparing the page.
- "Use the new dates" overrides the dates in `src/funding.js`. Also update the evidence phrases there, or `npm run check-sources` will report them.
- The review page has no login. It only answers this computer. Add a login before putting it on a server.

## Start page

Made for people at the municipality. It shows every grant, tax relief and loan with its status and how many organisations may be eligible. The number opens the full list, with scores. It counts organisations that public records do not rule out. Those where something known speaks against them are listed separately and left out of the number.

A page can be followed. The app then shows what has changed since it was last marked as seen: new support, openings, deadlines and closures. This is saved in the browser only, and no messages are sent. "Notify the organisation" (`src/notify.js`) prepares a message about one fund and opens it in the user's own email program. The app sends nothing and holds no email addresses. `src/follow.js` does the comparison and `src/home.js` draws the start page.

## The scan

- `src/companies.js`: generated from the free SCB company file at Bolagsverket's open data site. To refresh it, download `https://vardefulla-datamangder.bolagsverket.se/scb/scb_bulkfil.zip` outside this folder, run `node scripts/build-companies.mjs <path to zip>`, then delete the zip. It covers all of Sweden, including sole traders.
- `src/decisions.js`: Region Jämtland Härjedalen's published decisions for organisations in the list, 2020-12 to 2025-10, matched by organisation number. Approvals and refusals are kept apart. `record` counts approvals and refusals in the whole county per grant, from board meetings April 2023 to December 2025.
- `src/grants.js`: joins those decisions with one SVT report and the cases with unknown outcome.
- `src/scan.js`: turns register facts into a profile and runs the same rules as the form. Register facts can rule a fund out, but never show that an organisation is eligible.

Each fund gets a confidence score of 0 to 100 (`score` in `src/scan.js`): confirmed requirements (30), the region's published decisions (30, lower Wilson bound, so small samples count for less), the latest annual report (20: a profit 8, sales 4, own capital as a share of assets 8; grants and loans only), nothing known against it (10) and further conditions (10, always 0 while any are open). Tax relief has no decision record, so requirements count for 70. We chose the weights; they are not calculated from outcomes, so the score is not a chance of approval. If something speaks against the applicant, the decision record and the finances are not counted. Published decisions are incomplete, and applicants who were advised not to apply are not in them. Grants from other funders have no decision record.

Statistics come from Bolagsverket's annual reports. The app links to Bolagsfakta for comparison but does not copy from it, because its terms do not allow automated collection.

Included: limited companies, economic associations and non-profit associations with a postal address in Åre, plus five registered elsewhere that have a support case linked to Åre. Left out to protect personal data: sole traders and trading partnerships. Housing associations and joint property associations are also left out. No street addresses are stored.

## Applying

`src/login.js` links to the funder's own application service while a fund is open, and says how you log in there. The app has no login of its own: BankID needs an agreement with a bank or a BankID partner. Entries where another step comes first, such as Leader, have no login button.

## Application drafts

- `scripts/serve.mjs` serves the page to this computer only and keeps the team key out of the browser. It writes at most 200 drafts per start. With `APP_HOST` set it answers a public address instead (see `deploy/README.md`).
- `scripts/question.mjs` turns a question in the user's own words into a message to the funder. The company name and ID numbers are not sent to the model, and the app never sends the message.
- `scripts/draft.mjs` sends the grant, public facts and the optional plan to the team model. The company name and organisation number are not sent.
- The list of missing information comes from fixed rules, not from the model. Numbers in a draft that are not in the facts or the plan are blanked out. Wrong wording can still get through, so a person must check every draft.

## Fjälla, the chat helper

`scripts/chat.mjs` answers questions from the catalogue and the public facts of the open company page, with the team model. The company name, ID numbers and email addresses are removed first. Funds it mentions are checked against the catalogue and shown with their real status, and numbers that are not in the data are taken out. It keeps no history on the server and answers at most 300 questions per start. Wrong wording can still get through.

## Annual reports

- `src/reports.js` holds figures from 1,053 digital reports filed in 2026. They are read from the report's own tags, not by AI.
- To read more: `node scripts/read-reports.mjs index <folder>` until all weeks are listed, then `node scripts/read-reports.mjs read <folder>` until none are left. It adds to the file and stops after four minutes. Use a folder outside this project.
- Descriptions are stored only when you name the organisations (`read <folder> <organisation numbers>`), because they can contain names of people. Read them before sharing. 308 are stored: 745 of the 1,053 reports have no description, name a person who signed the report, or contain ID or organisation numbers. The rest were scanned for other names.
- "Possibly missed support" compares purchases in the report with two investment grants, except for property and care, which the region normally does not support. It is a question to ask, not a finding.

## How it works

- `src/funding.js`: 37 hand-read entries, each with rules, dates, official links and exact phrases from the sources.
- `src/matcher.js`: fixed rules, no AI. A failed rule excludes an entry. An unanswered one is shown as something to check.
- `src/i18n.js`: all Swedish text, keyed by the English text. The page follows the browser language until someone picks one. `npm test` fails if a translation is missing.
- `src/teams.js`: partners for joint applications. Company pages suggest real organisations, using only public records. A partner must have the same or a related activity (the `RELATED` table, one reason per pair), or complementary skills for the food innovation call: 4 points each. Same town, company plus association and earlier support add 1 point each, so they only rank partners that are already relevant. Weak matches are left out, so a page can show fewer than four partners or none. Organisations that opted out of advertising are never suggested, and nobody is contacted. "Find matching funding" still uses the made-up partners in `src/partners.js`.
- Closed rounds are never shown as open. Open entries drop to "confirm" when our information is more than 30 days old.

After re-reading the sources, update the entries and the `CHECKED` date in `src/funding.js`. A passing source check does not catch new conditions, so do not change the date on that alone.

## Known gaps

- "In Åre" means a postal address there, not a confirmed workplace. SCB's API has workplaces by municipality but needs a personal key.
- Annual reports cover the 1,053 organisations with a digital report from 2026. Paper reports are not included.
- The region had published only a few decision documents for 2026, so support for the newest purchases may be missing. Nine documents could not be opened. Decisions from 2021 and early 2022 are scans read with text recognition.
- Missed support uses today's rules, not the rules that applied at the time.
- Verksamt's finance guide (38 entries) was compared on 28 December 2026. Its other pages were not. Left out: entries for other counties, export guarantees, large EU programmes, and film support, which moves to Filminstitutet on 1 January 2027.

- Not every fund is covered. The EU Funding and Tenders portal, most farm investment support and the national foundations listed on are.se are left out.
- Turnover, earlier state aid and staff history are listed as conditions but not asked about.
- Partner matching covers the three Leader supports and the food innovation call, not every joint fund.
- Related activities are our own judgement, not a rule from any funder. Associations with the broad SNI code 949 count as local associations, although some have another purpose. Organisations registered as "Other" with any other code usually get no partner suggestions.
- The Swedish text has not been reviewed by a native speaker or by any funder.
- No funder has reviewed the rules.
