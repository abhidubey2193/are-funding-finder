// Records the demo video from the running app: node demo/record.mjs (needs npm start, ffmpeg and a headless Chrome in CHROME).
// The voice is macOS "say", or the files from voice.mjs when VOICE_DIR is set.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const APP = 'http://localhost:4173', OUT = fileURLToPath(new URL('.', import.meta.url)), VOICE = process.env.VOICE || 'Daniel', RATE = process.env.RATE || '178';
const WORK = mkdtempSync(join(tmpdir(), 'demo-')), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const spoken = (s) => s.replaceAll('Åre', 'Ohreh').replaceAll('Fjälla', 'Fyella').replaceAll('1,204', 'one thousand two hundred and four');

// [caption and voice, what happens on screen while it is said, chapter]. "before" runs unseen, so waiting for the AI is cut out.
const ASK = `await W.pick('equipment', 600000)`, SME = 'a.who[href="#fund/sme-investment"]', FACTORY = '/#5564355161';
const PARTS = [
  { start: '/', card: 'problem', lines: [
    ['This is the challenge: how do we make sure that no business in Åre misses funding it could be eligible for?', '', 'The challenge'],
    ['The money is there. But it is spread over many websites, each with its own rules, its own words and its own deadlines.', `W.card('spread')`],
    ['To help local businesses, the municipality would have to know every fund, every company and every deadline.', `W.card('people')`],
  ] },
  // The animation in flow.html, one scene per line.
  { flow: true, lines: [
    ['So we built Åre Funding Finder. Public data flows in.', '', 'Our solution: how it all flows'],
    ['The app compares every organisation with the rules of every fund.', ''],
    ['You at the municipality see who could get what.', ''],
    ['You reach out to the right companies.', ''],
    ['They apply, and the funder decides.', ''],
    ['When it is a yes, the money flows to Åre.', ''],
    ['Now, let’s see it for real.', ''],
  ] },
  { start: '/', lines: [
    ['This is your start page. Grants, tax relief and loans, all in one view.', `await W.wait(900); await W.scroll(330, 1600)`, '1. Your overview'],
    ['Filter by type, or show only what is open right now. Each card shows what the money is for, how much, and when to apply.', `await W.click('.chips button:nth-child(3)'); await W.click('.chips button:nth-child(1)'); await W.click('.opp-bar .check input'); await W.wait(200); await W.box('.opp:first-child'); await W.move('.opp .sum'); await W.wait(700); await W.move('.opp .status')`],
    ['And here is the key number for you: how many organisations in Åre may be eligible. Here, it is 1,204.', `await W.show('${SME}'); await W.move('${SME}'); await W.box('${SME}')`],
    ['One click shows who they are, so you know who to contact. The scores differ, because they use each company’s annual report.', `await W.click('${SME}'); await W.wait(900); await W.scroll(230, 900); await W.wait(500); await W.choose('#fund-out select', 'foodmaking'); await W.wait(600); await W.move('.orgs li:nth-child(3) b'); await W.wait(300); await W.move('.orgs li:nth-child(5) b')`, '2. Who you can help'],
    ['Among the food producers, the chocolate factory comes first. Let’s open it.', `await W.move('.orgs li:nth-child(1) b'); await W.box('.orgs li:nth-child(1)')`],
  ] },
  { start: '/#fund/sme-investment', then: '5564355161', lines: [
    ['This is its funding roadmap, built from public records. So you are well prepared before the first call.', `await W.wait(700); await W.move('#scan-out h1')`, '3. The company’s roadmap'],
    ['You see its sales, its 18 employees and its profit, from the latest annual report.', `await W.box('.figures dl'); await W.move('.figures dl > div:nth-child(1) dd'); await W.wait(200); await W.move('.figures dl > div:nth-child(2) dd'); await W.wait(200); await W.move('.figures dl > div:nth-child(3) dd')`],
    ['On the right are earlier decisions, and the dates to remember.', `await W.scroll(230, 800); await W.box('#scan-out aside'); await W.move('#scan-out aside .dates li')`],
    ['Let’s say the company wants new equipment for 600,000 kronor.', `await W.show('.purpose', 40, 500); await W.click('.purpose [value=equipment]'); await W.type('.purpose [name=budget]', '600000', true); await W.choose('.purpose [name=started]', 'no')`, '4. What fits now'],
    ['The best match gets a confidence score of 78 out of 100, with support of up to 300,000 kronor.', `await W.show('.ranking .fund', 60, 900); await W.move('.score-total strong'); await W.wait(1900); await W.move('.fund .amount strong')`],
    ['First of all, the score is based on the prerequisites for that grant. Here, all seven basic requirements are met.', `await W.box('.score li:nth-child(1)'); await W.move('.score li:nth-child(1) b')`],
    ['Then it adds the region’s earlier decisions, and the company’s finances. It is not a promise. The funder always decides.', `await W.box('.score li:nth-child(2)'); await W.move('.score li:nth-child(2) b'); await W.wait(1300); await W.box('.score li:nth-child(3)'); await W.move('.score li:nth-child(3) b'); await W.wait(1300); await W.box('.score'); await W.move('.score-total strong')`],
  ] },
  { start: FACTORY, before: `${ASK}; [...D().querySelectorAll('.ranking .fund a')].find((a) => a.textContent.includes('BankID')).id = 'bankid'; await W.show('.ranking .fund', 60, 50)`, lines: [
    ['Ready to apply? The company clicks Log in with BankID and apply.', `await W.move('#bankid'); await W.box('#bankid')`, '5. Ready to apply'],
    ['That takes them to the official website, and they can take it forward from there.', `await W.box('#bankid')`],
  ] },
  { start: FACTORY, before: `${ASK}; await W.wait(200); [...D().querySelectorAll('.ranking .fund button')].find((b) => b.textContent === 'Ask a question').click(); await W.wait(300); W.q('#apply textarea').value = 'can we buy a used machine, and do we have to pay everything first before we get the money? also how long does it take to get an answer'; W.q('#apply select').value = 'en'; W.q('#apply .actions button.primary').click(); await W.until('#apply a.primary', 60000); await W.wait(300); W.q('#apply').scrollTop = 0`, lines: [
    ['Any questions first? Write them in plain English, just as you would say them.', `await W.move('#apply textarea'); await W.box('#apply textarea')`, '6. Questions to the agency'],
    ['You get a nice draft to send to the agency, to check the details. In Swedish too, if you like.', `W.box(null); await W.moveShow('#apply textarea[rows="12"]', 1100); await W.box('#apply textarea[rows="12"]'); await W.wait(2300); W.box(null); await W.moveShow('#apply a.primary', 700)`],
  ] },
  { start: FACTORY, before: `${ASK}; await W.wait(300); W.q('.ranking .fund button.primary').click(); await W.wait(300); W.q('#apply textarea').value = 'We want to buy a new chocolate moulding machine, so we can make more in our own factory and sell to more shops.'; W.q('#apply .actions button.primary').click(); await W.until('.draft-text', 60000); await W.wait(300); W.q('#apply').scrollTop = 0`, lines: [
    ['For the application itself, describe the plan, and AI writes a first draft. It marks every gap to fill in.', `await W.move('#apply textarea'); await W.wait(1500); await W.moveShow('.draft-text', 1000); await W.areaScroll('.draft-text', 330, 3200)`, '7. The application (made-up plan)'],
  ] },
  { start: '/#5568179179', before: `W.q('#scan-out aside').scrollIntoView(); V().scrollBy(0, -60)`, lines: [
    ['You can also look back. This guide company bought equipment or buildings for 2.1 million kronor, and we found no grant for that.', `await W.box('#scan-out aside .panel.ask'); await W.move('#scan-out aside .panel.ask p')`, '8. Money it may have missed'],
    ['That is a question to ask, not a verdict. And a good reason for you to call them.', ''],
  ] },
  { start: FACTORY, before: ASK, lines: [
    ['Or let the app help you reach out. Click notify, and the message to the company is already written. You send it yourself.', `await W.wait(1500); await W.click('.follow button:nth-child(2)'); await W.wait(400); await W.choose('#apply .pair label:nth-child(1) select', 'sme-investment'); await W.wait(200); await W.choose('#apply .pair label:nth-child(2) select', 'en'); await W.wait(300); await W.moveShow('#apply a.primary')`, '9. Reach out'],
    ['Follow the companies you work with, and see when new support opens or a deadline gets close.', `W.q('#apply').close(); await W.wait(400); await W.click('.follow button:nth-child(1)'); await W.box('.follow')`],
  ] },
  { start: FACTORY, before: `await W.show('#real-partners', 20, 50)`, lines: [
    ['Some funding needs a partner. So the app suggests organisations in Åre that you could bring together.', `await W.move('#real-partners h4 a'); await W.box('#real-partners .fund'); await W.wait(1800); await W.move('#real-partners h5')`, '10. Bring people together'],
  ] },
  { start: '/#companies', lines: [
    ['You can search all 1,703 organisations, and see the next dates and the latest approvals.', `await W.move('#scan-text'); await W.wait(1800); await W.box('#scan-aside .panel'); await W.move('#scan-aside .panel a')`, '11. All organisations'],
  ] },
  { start: '/#plan', lines: [
    ['And when someone comes to you with just an idea, Check a plan shows what could fit.', `await W.wait(900); await W.click('[data-example=cafe]'); await W.wait(700); await W.box('#groups .card'); await W.move('#groups .card .amount')`, '12. Check a plan'],
  ] },
  { start: '/', before: `await W.chat('Can I get help to buy equipment?')`, lines: [
    ['Need a quick answer? Ask Fjälla, our AI helper. It answers from the same funding list.', `await W.move('.chat form input'); await W.wait(1500); await W.chatScroll()`, '13. Ask Fjälla'],
    ['And everything works in Swedish too.', `W.closeChat(); await W.click('[data-lang=sv]'); await W.wait(500); await W.scroll(300, 1100)`, '14. Two languages'],
  ] },
  { start: '/', card: 'proof', lines: [
    ['Over 1,700 organisations scanned, and over 1,000 annual reports read. And the same idea could work for every rural municipality.', `await W.wait(4600); W.card('next')`, 'The result'],
    ['Åre Funding Finder. So no business in Åre misses funding it could have had.', `W.card('end')`],
  ] },
];

const FRAME = `<!DOCTYPE html><meta charset=utf-8><style>
body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#1c2f4d;font-family:"Avenir Next",sans-serif;color:#fff}
iframe{position:absolute;left:0;top:0;width:1280px;height:652px;border:0;transform:scale(1.5);transform-origin:0 0;background:#f4f7f8}
#cap{position:absolute;left:0;right:0;top:978px;height:102px;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 60px;font-size:34px;font-weight:600;line-height:1.25;box-sizing:border-box}
#cur{position:absolute;left:0;top:0;width:36px;height:36px;z-index:5;transform:translate(1300px,700px);transition:transform .7s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 2px 3px #0008)}
#cur.hit::after{content:"";position:absolute;left:-22px;top:-22px;width:46px;height:46px;border:5px solid #f4a261;border-radius:50%}
#card{position:absolute;left:0;top:0;width:1920px;height:978px;z-index:9;background:linear-gradient(#1c2f4d 0%,#4b4f7c 50%,#c07b82 85%,#f4b183 100%);display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;transition:opacity .5s}
#card h1{font-size:112px;margin:0 0 24px;letter-spacing:-.025em}#card p{font-size:42px;margin:0;max-width:1300px;line-height:1.4}#card svg{width:210px;height:158px;margin-bottom:20px}#card small{font-size:30px;margin-top:56px}#card h2{font-size:76px;margin:0 0 60px;letter-spacing:-.02em}
.row{display:flex;gap:36px}.tile{width:500px;min-height:250px;box-sizing:border-box;padding:44px 36px;border-radius:24px;background:#14263acc;text-align:center;opacity:0;animation:in .5s forwards}.tile b{display:block;font-size:58px;line-height:1.15;color:#ffc79a;margin-bottom:16px}.tile span{font-size:34px;line-height:1.35}@keyframes in{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}
#box{position:absolute;z-index:4;border:6px solid #f4a261;border-radius:18px;box-shadow:0 0 0 3000px #14263a55;opacity:0;transition:opacity .35s;pointer-events:none;box-sizing:border-box}
#stage{position:absolute;left:0;top:0;width:1920px;height:978px;overflow:hidden}#chap{position:absolute;z-index:8;left:0;bottom:102px;background:#f4a261;color:#14263a;font-size:28px;font-weight:700;padding:10px 26px;border-radius:0 14px 0 0}#chap:empty{display:none}</style>
<iframe id=f></iframe><div id=stage><div id=box></div></div><div id=chap></div><div id=cur><svg viewBox="0 0 24 24" width=36 height=36><path d="M3 2l7 19 3-8 8-3z" fill="#fff" stroke="#14263a" stroke-width="1.6"/></svg></div><div id=cap></div><div id=card style="display:none"></div>
<script>
const f=document.getElementById('f'),cur=document.getElementById('cur'),D=()=>f.contentDocument,V=()=>f.contentWindow;
const LOGO='<svg viewBox="0 0 32 24"><path d="M1 23 12 4l6 9 3-5 10 15z" fill="#fff"/><path d="m12 4 3.6 5.4-2.2 1.8-1.8-1.6-2 1.6-.9-1z" fill="#f4a261"/></svg>';
const row=(...x)=>'<div class=row>'+x.map(([a,b],i)=>'<div class=tile style="animation-delay:'+(.25+i*.55)+'s"><b>'+a+'</b><span>'+b+'</span></div>').join('')+'</div>';
const CARDS={
problem:LOGO+'<h1>Funding for Åre</h1><p>How might we ensure that no business in Åre misses funding it could be eligible for, without requiring any input from the businesses themselves?</p><small>Smart Åre Hackathon challenge</small>',
spread:'<h2>The money is there, but hard to find</h2>'+row(['Many websites','Region, state agencies, lenders and EU funds'],['Different rules','Size, activity, place and purpose'],['Different deadlines','Some are open all year, some for a few weeks']),
people:'<h2>To help, the municipality has to know</h2>'+row(['Every fund','What it pays for, and who can apply'],['Every company','Size, activity, finances and history'],['Every deadline','What opens, and what closes soon']),
intro:LOGO+'<h1>Åre Funding Finder</h1><p>Shows the municipality which funding could fit which business, and helps you reach out in time</p>',
how:LOGO+'<h2>Åre Funding Finder</h2>'+row(['1. Scan','Company register, annual reports and published decisions'],['2. Match','Compare each organisation with the rules of each fund'],['3. Roadmap','Past support, what fits now, dates and a draft application']),
proof:'<h2>What we have done so far</h2>'+row(['1,703','organisations scanned'],['1,053','annual reports read'],['0','forms for businesses']),
why:'<h2>Results you can explain</h2>'+row(['AI','reads funding pages, writes drafts and answers questions'],['Clear rules','decide what matches, and show why'],['People','check, apply and decide']),
next:'<h2>From Åre to every rural municipality</h2>'+row(['Same registers','cover all of Sweden'],['Same funders','many of the funds are national'],['New region','add its own funds and decisions']),
end:LOGO+'<h1>Åre Funding Finder</h1><p>So no business in Åre misses funding it could have had</p><small>Guidance, not a decision. The funder always decides.</small>'};
const W={async box(s){const b=document.getElementById('box');if(!s){b.style.opacity=0;return}const r=this.q(s).getBoundingClientRect(),p=8;b.style.left=(r.left-p)*1.5+'px';b.style.top=(r.top-p)*1.5+'px';b.style.width=(r.width+2*p)*1.5+'px';b.style.height=(r.height+2*p)*1.5+'px';b.style.opacity=1},
chap(t){document.getElementById('chap').textContent=t},
wait:ms=>new Promise(r=>setTimeout(r,ms)),
q(s){const e=D().querySelector(s);if(!e)throw new Error('missing '+s);return e},
card(k){const c=document.getElementById('card');if(k){c.innerHTML=CARDS[k];document.getElementById('cur').style.opacity=0;c.style.display='flex';c.style.opacity=1}else{document.getElementById('cur').style.opacity=1;c.style.opacity=0;setTimeout(()=>c.style.display='none',500)}},
async move(s){const e=this.q(s),r=e.getBoundingClientRect(),x=r.left+Math.min(r.width*.5,140),y=r.top+Math.min(r.height*.5,60);if(y<0||y>652)throw new Error('off screen '+s+' '+y);cur.style.transform='translate('+x*1.5+'px,'+y*1.5+'px)';await this.wait(750)},
async click(s){await this.move(s);cur.classList.add('hit');await this.wait(180);this.q(s).click();await this.wait(200);cur.classList.remove('hit')},
async scroll(y,ms,rel){const a=V().scrollY,b=rel?a+y:y,t0=performance.now();return new Promise(r=>{const go=()=>{const t=Math.min(1,(performance.now()-t0)/ms),k=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;V().scrollTo(0,a+(b-a)*k);t<1?setTimeout(go,16):r()};go()})},
async show(s,top=330,ms=1100){await this.scroll(Math.max(0,V().scrollY+this.q(s).getBoundingClientRect().top-top),ms)},
async moveShow(s,top){const d=this.q(s).closest('dialog');const r=this.q(s).getBoundingClientRect(),h=r.height>400?r.top-150:r.bottom-560;if(h>0){const a=d.scrollTop,n=Math.round((top??700)/16);for(let i=1;i<=n;i++){d.scrollTop=a+h*(1-Math.pow(1-i/n,3));await this.wait(16)}}await this.move(s)},
async type(s,text,commit){await this.click(s);const e=this.q(s);e.focus({preventScroll:true});for(const c of text){e.value+=c;e.dispatchEvent(new (V().Event)('input',{bubbles:true}));await this.wait(55)}if(commit)e.dispatchEvent(new (V().Event)('change',{bubbles:true}))},
async choose(s,v){await this.move(s);const e=this.q(s);e.value=v;for(const n of ['input','change'])e.dispatchEvent(new (V().Event)(n,{bubbles:true}));await this.wait(200)},
async until(s,ms){for(let i=0;i<ms/200&&!D().querySelector(s);i++)await this.wait(200);this.q(s)},
async pick(need,cost){this.q('.purpose [value='+need+']').click();await this.wait(150);for(const [s,v] of [['budget',cost],['started','no']]){const e=this.q('.purpose [name='+s+']');e.value=v;e.dispatchEvent(new (V().Event)('change',{bubbles:true}));await this.wait(150)}V().scrollTo(0,0)},
async chat(text){this.q('.chat-open').click();await this.wait(200);this.q('.chat form input').value=text;this.submit('.chat form');await this.answer();await this.wait(300)},
closeChat(){[...D().querySelectorAll('.chat button')].find(b=>b.textContent==='Close').click()},
async areaScroll(s,y,ms){const e=this.q(s),t0=performance.now();for(let k=0;k<1;){k=Math.min(1,(performance.now()-t0)/ms);e.scrollTop=y*k;await this.wait(16)}},
hide(){const go=()=>{for(const b of D().querySelectorAll('#opps .chips button, #opps section > h2')){const t=b.textContent.replace(/ \\(\\d+\\)$/,'');if(t!==b.textContent)b.textContent=t}};go();new (V().MutationObserver)(go).observe(D().getElementById('opps'),{childList:true,subtree:true})},
submit(s){this.q(s).requestSubmit()},
async answer(){for(let i=0;i<150&&D().querySelectorAll('.bubble.assistant').length<2;i++)await this.wait(200);if([...D().querySelectorAll('.bubble')].at(-1).textContent.includes('could not answer'))throw new Error('no chat answer')},
async chatScroll(){const l=this.q('.chat-log');for(let i=0;i<60;i++){l.scrollTop+=6;await this.wait(16)}},
cap(t){this.box(null);document.getElementById('cap').textContent=t}};
</script>`;

class Tab {
  static async open(port) { const t = new Tab(), info = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(); t.ws = new WebSocket(info.webSocketDebuggerUrl); t.n = 0; t.wait = new Map(); t.on = {}; await new Promise((r) => { t.ws.onopen = r; });
    t.ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [ok, no] = t.wait.get(m.id); t.wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } else t.on[m.method]?.(m.params); }; return t; }
  send(method, params = {}) { return new Promise((ok, no) => { this.wait.set(++this.n, [ok, no]); this.ws.send(JSON.stringify({ id: this.n, method, params })); }); }
  async run(code) { const r = await this.send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'failed'); return r.result.value; }
}
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

const voicesOf = (part, i, dir) => part.lines.map(([text], k) => { const ready = process.env.VOICE_DIR && join(process.env.VOICE_DIR, `v${i}-${k}.wav`), file = ready || join(dir, `v${k}.aiff`); if (!ready) execFileSync('say', ['-v', VOICE, '-r', RATE, '-o', file, spoken(text)]); return { file, len: seconds(file) }; });
const mixSound = (marks) => `${marks.map((m, k) => `[${k + 1}:a]aresample=48000,adelay=${Math.round(m.at * 1000)}:all=1[a${k}]`).join(';')};${marks.map((_, k) => `[a${k}]`).join('')}amix=inputs=${marks.length}:normalize=0,apad[a]`;
const ENCODE = ['-c:v', 'h264_videotoolbox', '-b:v', '6000k', '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-b:a', '160k'];

// The animation is painted one frame at a time by several browsers, so it is smooth however slow the computer is.
async function renderFlow(part, i) {
  const dir = join(WORK, `p${i}`), rehearse = process.env.REHEARSE, FPS = 30, HANDS = 5, keep = process.env.FRAMES || dir; mkdirSync(dir); mkdirSync(keep, { recursive: true });
  let from = 0.9;
  const marks = (rehearse ? part.lines.map(() => ({ file: '', len: 4 })) : voicesOf(part, i, dir)).map((v, k) => { const m = { text: part.lines[k][0], at: from, ...v }; from += v.len + 0.5; return m; });
  const len = from + 1.2, starts = marks.map((m, k) => (k ? m.at - 0.35 : 0)), total = Math.ceil(len * FPS);
  const page = FRAME.replace(/<iframe id=f>.*?<div id=cur>.*?<\/div>/s, '<iframe id=f src="/demo-flow" style="width:1920px;height:978px;transform:none;background:#101d33"></iframe><div id=chap></div>');
  await Promise.all(Array.from({ length: HANDS }, (_, h) => withBrowser(async (port) => {
    const t = await Tab.open(port);
    await t.send('Page.enable'); await t.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await t.send('Fetch.enable', { patterns: [{ urlPattern: `${APP}/demo-*` }] });
    t.on['Fetch.requestPaused'] = (p) => t.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(p.request.url.endsWith('flow') ? readFileSync(join(OUT, 'flow.html')) : page).toString('base64') });
    await t.send('Page.navigate', { url: `${APP}/demo-frame` }); await sleep(1500);
    await t.run(`V().setTimes(${JSON.stringify(starts)}, ${len}); document.getElementById('chap').textContent = ${JSON.stringify(part.lines[0][2])}`);
    const frames = rehearse ? marks.flatMap((m) => [m.at + 1.2, m.at + 3.6]).map((s) => Math.round(s * FPS)).filter((_, k) => k % HANDS === h) : Array.from({ length: total }, (_, k) => k).filter((k) => k % HANDS === h);
    for (const n of frames) {
      const file = rehearse ? join(rehearse, `${i}-${String(n).padStart(5, '0')}.jpg`) : join(keep, `f${String(n).padStart(5, '0')}.jpg`); if (!rehearse && existsSync(file)) continue;
      const at = n / FPS, line = marks.findLast((m, k) => at >= starts[k]);
      await t.run(`document.getElementById('cap').textContent = ${JSON.stringify(line.text)}; V().draw(${at})`);
      const { data } = await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
    }
  }, 20 + h)));
  return () => {
    const out = join(WORK, `part${i}.mp4`);
    ff('-framerate', String(FPS), '-i', join(keep, 'f%05d.jpg'), ...marks.flatMap((m) => ['-i', m.file]), '-filter_complex', `[0:v]scale=1920:1080,format=yuv420p,fade=t=in:d=0.5,fade=t=out:st=${(len - 0.8).toFixed(2)}:d=0.8[v];${mixSound(marks)}`, '-map', '[v]', '-map', '[a]', '-t', len.toFixed(3), ...ENCODE, out);
    console.log(`part ${i}: ${len.toFixed(1)} s, ${total} drawn frames`);
    return { out, len, marks };
  };
}

async function record(port, part, i) {
  const dir = join(WORK, `p${i}`), rehearse = process.env.REHEARSE; mkdirSync(dir);
  const voices = rehearse ? part.lines.map(() => ({ file: '', len: 0 })) : voicesOf(part, i, dir);
  const t = await Tab.open(port), frames = [];
  await t.send('Page.enable'); await t.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await t.send('Fetch.enable', { patterns: [{ urlPattern: `${APP}/demo-frame` }] });
  t.on['Fetch.requestPaused'] = (p) => t.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(FRAME).toString('base64') });
  await t.send('Page.navigate', { url: `${APP}/demo-frame` }); await sleep(800);
  await t.run(`localStorage.setItem('are-funding-language','en'); document.getElementById('f').src=${JSON.stringify(part.start)}; ${part.card ? `W.card('${part.card}');` : ''}`);
  await sleep(3000);
  if (part.then) await t.run(`V().location.hash=${JSON.stringify(part.then)}`);
  await sleep(800);
  // The list is still growing, so the totals per type are left out of the video.
  await t.run('W.hide()');
  if (part.before) await t.run(`await (async()=>{${part.before}})()`);
  await sleep(300);
  await t.run(`W.chap(${JSON.stringify(part.lines[0][2])}); W.cap(${JSON.stringify(part.lines[0][0])})`); await sleep(200);
  t.on['Page.screencastFrame'] = (p) => { frames.push([p.metadata.timestamp * 1000, Buffer.from(p.data, 'base64')]); t.send('Page.screencastFrameAck', { sessionId: p.sessionId }); };
  await t.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 });
  while (!frames.length) await sleep(20);
  // REHEARSE=<folder>: no voice and no video, one picture per line.
  if (rehearse) {
    for (const [k, [text, action, chapter]] of part.lines.entries()) {
      await t.run(`W.cap(${JSON.stringify(text)});${chapter ? `W.chap(${JSON.stringify(chapter)});` : ''}${action}`).catch((e) => console.log(`part ${i} line ${k}: ${e.message.split('\n')[0]}`));
      await sleep(700);
      writeFileSync(join(rehearse, `${String(i).padStart(2, '0')}-${k}.jpg`), Buffer.from((await t.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
    }
    return;
  }
  const t0 = Date.now(), marks = [];
  await sleep(250);
  for (const [k, [text, action, chapter]] of part.lines.entries()) {
    await t.run(`W.cap(${JSON.stringify(text)});${chapter ? `W.chap(${JSON.stringify(chapter)})` : ''}`);
    const at = Date.now(); marks.push({ text, at: (at - t0) / 1000, ...voices[k] });
    await Promise.all([action ? t.run(action).then(() => { const over = (Date.now() - at) / 1000 - voices[k].len; if (over > 1.5) console.log(`part ${i} line ${k}: the action ran ${over.toFixed(1)} s past the voice`); }) : null, sleep(voices[k].len * 1000 + 320)]);
  }
  await sleep(part === PARTS.at(-1) ? 1500 : 150);
  const end = Date.now();
  await t.send('Page.stopScreencast');
  // Files are built after every part is recorded, because that work would freeze the others.
  return () => {
  // The first frame stands for everything before t0.
  const list = frames.filter(([ts], k) => ts <= end && (ts >= t0 || (frames[k + 1]?.[0] ?? Infinity) > t0)).map(([ts, b]) => [Math.max(ts, t0), b]);
  const txt = list.map(([ts, b], k) => { const file = join(dir, `f${k}.jpg`); writeFileSync(file, b); return `file '${file}'\nduration ${(((list[k + 1]?.[0] ?? end) - ts) / 1000).toFixed(4)}`; });
  writeFileSync(join(dir, 'list.txt'), `${txt.join('\n')}\nfile '${join(dir, `f${list.length - 1}.jpg`)}'\n`);
  const len = (end - t0) / 1000, out = join(WORK, `part${i}.mp4`);
  ff('-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), ...marks.flatMap((m) => ['-i', m.file]), '-filter_complex',
    `[0:v]fps=30,scale=1920:1080,format=yuv420p[v];${mixSound(marks)}`,
    '-map', '[v]', '-map', '[a]', '-t', len.toFixed(3), ...ENCODE, out);
  console.log(`part ${i}: ${len.toFixed(1)} s, ${list.length} frames`);
  return { out, len, marks };
  };
}

// Each part has its own browser, so that one cannot hold up another.
async function withBrowser(work, i, flags = []) {
  const profile = mkdtempSync(join(tmpdir(), 'demo-chrome-')), port = 9333 + i * 100 + Math.floor(Math.random() * 100);
  const chrome = spawn(process.env.CHROME, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--window-size=1920,1080', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...flags, 'about:blank'], { stdio: 'ignore' });
  try {
    for (let n = 0; n < 50; n++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await sleep(200); } }
    return await work(port);
  } finally { chrome.kill(); await sleep(500); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
try {
  const only = process.env.ONLY; // a rehearsal can be limited to one part
  const runs = await Promise.allSettled(PARTS.map((p, i) => (p.flow || (only && Number(only) !== i) ? null : withBrowser((port) => record(port, p, i), i)))), failed = runs.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason; // after every browser has closed
  for (const [i, p] of PARTS.entries()) if (p.flow && (!only || Number(only) === i)) runs[i] = { value: await renderFlow(p, i) };
  const recorded = runs.map((r) => r.value);
  if (process.env.REHEARSE) process.exit();
  const parts = recorded.map((build) => build());
  writeFileSync(join(WORK, 'all.txt'), parts.map((p) => `file '${p.out}'`).join('\n'));
  ff('-f', 'concat', '-safe', '0', '-i', join(WORK, 'all.txt'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', join(OUT, 'are-funding-finder-demo.mp4'));
  const stamp = (s) => new Date(s * 1000).toISOString().slice(11, 23).replace('.', ','), srt = []; let from = 0;
  for (const p of parts) { for (const m of p.marks) srt.push(`${srt.length + 1}\n${stamp(from + m.at)} --> ${stamp(from + m.at + m.len)}\n${m.text}\n`); from += seconds(p.out); }
  writeFileSync(join(OUT, 'are-funding-finder-demo.srt'), srt.join('\n'));
  console.log('total', seconds(join(OUT, 'are-funding-finder-demo.mp4')).toFixed(1), 's');
} finally { rmSync(WORK, { recursive: true, force: true }); }
