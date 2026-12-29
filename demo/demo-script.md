# Demo script

4 minutes 2 seconds, the same words as in `are-funding-finder-demo.mp4`. It speaks to the people at the municipality. For a live demo, run `npm start` and open http://localhost:4173 first.

## 0:00 The challenge

**Do:** Title cards. In a live pitch, just talk; no clicks.

**Say:** This is the challenge: how do we make sure that no business in Åre misses funding it could be eligible for? The money is there. But it is spread over many websites, each with its own rules, its own words and its own deadlines. To help local businesses, the municipality would have to know every fund, every company and every deadline.

## 0:23 Our solution: how it all flows

**Do:** Open `demo/flow.html` in a browser. The animation plays by itself, in a loop.

**Say:** So we built Åre Funding Finder. Public data flows in. The app compares every organisation with the rules of every fund. You at the municipality see who could get what. You reach out to the right companies. They apply, and the funder decides. When it is a yes, the money flows to Åre. Now, let’s see it for real.

## 0:50 1. Your overview

**Do:** Scroll down the start page. Click Tax relief, then All types, then Open only. Point at one card, then at the 1,204 on "Investment grant for small and medium-sized businesses".

**Say:** This is your start page. Grants, tax relief and loans, all in one view. Filter by type, or show only what is open right now. Each card shows what the money is for, how much, and when to apply. And here is the key number for you: how many organisations in Åre may be eligible. Here, it is 1,204.

## 1:13 2. Who you can help

**Do:** Click the 1,204. Choose Food processing. Point at the scores.

**Say:** One click shows who they are, so you know who to contact. The scores differ, because they use each company’s annual report. Among the food producers, the chocolate factory comes first. Let’s open it.

## 1:26 3. The company’s roadmap

**Do:** Open Åre Chokladfabrik. Point at the figures, then at the right column.

**Say:** This is its funding roadmap, built from public records. So you are well prepared before the first call. You see its sales, its 18 employees and its profit, from the latest annual report. On the right are earlier decisions, and the dates to remember.

## 1:44 4. What fits now

**Do:** Choose Equipment, type 600000, choose No (shown, not said). Go through the points, requirements first.

**Say:** Let’s say the company wants new equipment for 600,000 kronor. The best match gets a confidence score of 78 out of 100, with support of up to 300,000 kronor. First of all, the score is based on the prerequisites for that grant. Here, all seven basic requirements are met. Then it adds the region’s earlier decisions, and the company’s finances. It is not a promise. The funder always decides.

## 2:13 5. Ready to apply

**Do:** Point at Log in with BankID and apply on the first grant.

**Say:** Ready to apply? The company clicks Log in with BankID and apply. That takes them to the official website, and they can take it forward from there.

## 2:24 6. Questions to the agency

**Do:** Click Ask a question, write in your own words, choose English and click Write message. It takes about 3 seconds; the video cuts the wait.

**Say:** Any questions first? Write them in plain English, just as you would say them. You get a nice draft to send to the agency, to check the details. In Swedish too, if you like.

## 2:36 7. The application (made-up plan)

**Do:** Close. Click Write application, type a plan and click Write draft. It takes about 7 seconds; the video cuts the wait.

**Say:** For the application itself, describe the plan, and AI writes a first draft. It marks every gap to fill in.

## 2:44 8. Money it may have missed

**Do:** Open Åreguiderna. Point at Possibly missed support.

**Say:** You can also look back. This guide company bought equipment or buildings for 2.1 million kronor, and we found no grant for that. That is a question to ask, not a verdict. And a good reason for you to call them.

## 2:59 9. Reach out

**Do:** Back to Åre Chokladfabrik. Click Notify the organisation and choose the grant and English. Close, then click Follow.

**Say:** Or let the app help you reach out. Click notify, and the message to the company is already written. You send it yourself. Follow the companies you work with, and see when new support opens or a deadline gets close.

## 3:13 10. Bring people together

**Do:** Clear the answers first, then scroll to Possible partners in Åre.

**Say:** Some funding needs a partner. So the app suggests organisations in Åre that you could bring together.

## 3:21 11. All organisations

**Do:** Click Organisations in the menu.

**Say:** You can search all 1,703 organisations, and see the next dates and the latest approvals.

## 3:28 12. Check a plan

**Do:** Click Check a plan, then Café hiring.

**Say:** And when someone comes to you with just an idea, Check a plan shows what could fit.

## 3:34 13. Ask Fjälla

**Do:** Click Ask Fjälla and ask: "Can I get help to buy equipment?"

**Say:** Need a quick answer? Ask Fjälla, our AI helper. It answers from the same funding list.

## 3:40 14. Two languages

**Do:** Click Svenska.

**Say:** And everything works in Swedish too.

## 3:44 The result

**Do:** Title cards.

**Say:** Over 1,700 organisations scanned, and over 1,000 annual reports read. And the same idea could work for every rural municipality. Åre Funding Finder. So no business in Åre misses funding it could have had.

## If someone asks

- **Is the score a probability?** No. It adds points for confirmed requirements, the region's published decisions, the latest annual report and known problems. The weights are our own choice.
- **Why do scores differ between companies?** A profit, sales and own capital in the latest annual report give up to 20 points. No digital report means 0 of those points, not a bad company.
- **Is "may be eligible" certain?** No. It means public records do not rule the organisation out. The rest has to be confirmed.
- **Where does the data come from?** SCB's company register, digital annual reports from Bolagsverket, published regional decisions and the funders' own pages.
- **Does the app send emails?** No, neither to companies nor to agencies. It opens your own email program, and you add the address.
- **Have the suggested partners agreed?** No. Nobody has been asked. They are picked from public records.

To record the video again, with `npm start` running:

1. `KOKORO=<folder with kokoro-js and its model> node demo/voice.mjs <voice folder>` makes the voice. Skip this to use the built-in Mac voice.
2. `CHROME=<path to chrome-headless-shell> VOICE_DIR=<voice folder> node demo/record.mjs` records the video. Add `REHEARSE=<folder>` to only save one picture per line.
