// Fjälla, the chat helper at the bottom of the page.
(function () {
  const { App, FUNDING, Matcher, I18N } = globalThis, { el } = App, MAX = 600;
  const START = ['What can I apply for now?', 'Can I get help to buy equipment?', 'What does the score mean?'];
  let t = App.t(), talk = [], busy = false;
  const open = el('button', { type: 'button', className: 'chat-open' }), box = el('section', { className: 'chat', hidden: true, id: 'chat' });
  open.innerHTML = '<svg viewBox="0 0 32 24" width="28" height="21" aria-hidden="true"><path d="M1 23 12 4l6 9 3-5 10 15z" fill="currentColor"/><path d="m12 4 3.6 5.4-2.2 1.8-1.8-1.6-2 1.6-.9-1z" fill="#f4a261"/></svg><span></span>';
  open.setAttribute('aria-controls', 'chat');
  const title = el('h2', {}), about = el('p', { className: 'quiet' }), close = el('button', { type: 'button' }), log = el('div', { className: 'chat-log', role: 'log', tabIndex: 0 }), starters = el('div', { className: 'chat-start' });
  const text = el('input', { type: 'text', maxLength: MAX, autocomplete: 'off' }), send = el('button', { type: 'submit', className: 'primary' }), form = el('form', {}, text, send), note = el('p', { className: 'quiet' });
  box.append(el('div', { className: 'chat-head' }, el('div', {}, title, about), close), log, starters, form, note);
  document.body.append(box, open);

  function bubble(m) {
    const links = (m.funds ?? []).map((id) => FUNDING.find((e) => e.id === id)).filter(Boolean);
    return el('div', { className: `bubble ${m.role}` }, el('span', { className: 'sr', textContent: m.role === 'user' ? t('You') : 'Fjälla' }), ...m.text.split(/\n+/).filter(Boolean).map((x) => el('p', { textContent: x })),
      links.length ? el('ul', {}, ...links.map((e) => el('li', {}, el('a', { href: e.url, target: '_blank', rel: 'noopener', textContent: t.lang === 'sv' ? e.nameSv : e.name }), el('span', { textContent: App.statusText({ status: Matcher.windowStatus(e, new Date()) }) })))) : null);
  }
  function render() {
    open.querySelector('span').textContent = t('Ask Fjälla'); open.setAttribute('aria-expanded', String(!box.hidden)); open.hidden = !box.hidden;
    box.setAttribute('aria-label', t('Ask Fjälla')); title.textContent = 'Fjälla';
    about.textContent = t('An AI helper for funding in Åre'); close.textContent = t('Close'); send.textContent = t('Send'); send.disabled = busy;
    log.setAttribute('aria-label', t('Conversation')); text.setAttribute('aria-label', t('Your question')); text.placeholder = t('Your question');
    note.textContent = t('Fjälla can be wrong, so check the official page. Your messages go to the team’s AI service. Do not write personal information.');
    log.replaceChildren(bubble({ role: 'assistant', text: t('Hi! I’m Fjälla. Ask me about grants, tax relief and loans.') }), ...talk.map(bubble), ...(busy ? [el('p', { className: 'quiet', textContent: t('Fjälla is thinking…') })] : []));
    starters.hidden = talk.length > 0;
    starters.replaceChildren(...START.map((q) => { const b = el('button', { type: 'button', textContent: t(q) }); b.addEventListener('click', () => ask(t(q))); return b; }));
    const last = log.lastElementChild; // a long answer is shown from its first line
    log.scrollTop = last.offsetTop - log.offsetTop;
  }
  async function ask(question) {
    if (busy || !question.trim()) return;
    talk.push({ role: 'user', text: question.trim() }); busy = true; text.value = ''; render(); text.focus();
    const mine = talk;
    let reply;
    try {
      const { org, answers } = globalThis.ScanApp.current();
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: talk.filter((m) => !m.failed).slice(-7).map(({ role, text: x }) => ({ role, text: x.slice(0, 900) })), org, answers, lang: t.lang }) });
      if (!res.ok) throw new Error(String(res.status));
      const d = await res.json();
      reply = { role: 'assistant', text: d.answer, funds: d.funds };
    } catch (e) {
      reply = { role: 'assistant', failed: true, text: e.message === '429' ? t('I have answered as many questions as I can for now.') : t('I could not answer. Please try again in a while.') };
    }
    busy = false;
    if (talk === mine) talk.push(reply); // another company may have been opened meanwhile
    render();
  }
  const toggle = (show) => { box.hidden = !show; render(); (show ? text : open).focus(); };
  open.addEventListener('click', () => toggle(true)); close.addEventListener('click', () => toggle(false));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(text.value); });
  document.addEventListener('app-language', () => { t = App.t(); render(); });
  // Answers about one company must not follow along to the next.
  let org = globalThis.ScanApp.current().org;
  addEventListener('hashchange', () => { const next = globalThis.ScanApp.current().org; if (next !== org) { org = next; talk = []; render(); } });
  render();
})();
