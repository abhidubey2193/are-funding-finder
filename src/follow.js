// What has changed for a followed organisation since the user last marked it as seen. Kept in this browser only.
(function () {
  const KEY = 'are-funding-follow';
  const usable = (s) => ['open', 'confirm'].includes(s);
  function snapshot(r) {
    const out = {};
    for (const f of [...r.funds, ...r.closed]) out[f.entry.id] = { state: f.status.state, date: f.status.date ?? null, soon: !!f.status.soon, name: f.entry.name, nameSv: f.entry.nameSv };
    return out;
  }
  // One change per fund: the most important one.
  function changes(old, r) {
    const now = snapshot(r), out = [];
    for (const [id, s] of Object.entries(now)) {
      const o = old[id], add = (kind) => out.push({ id, kind, name: s.name, nameSv: s.nameSv });
      if (!o) { if (s.state !== 'closed') add('new'); }
      else if (s.state === 'closed') { if (o.state !== 'closed') add('closed'); }
      else if (usable(s.state) && !usable(o.state)) add('opened');
      else if (s.soon && !o.soon) add('closing');
      else if (s.date !== o.date) add('date');
    }
    for (const [id, o] of Object.entries(old)) if (!now[id] && o.state !== 'closed') out.push({ id, kind: 'gone', name: o.name, nameSv: o.nameSv });
    const order = ['closing', 'opened', 'new', 'date', 'closed', 'gone'];
    return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  }
  function load() {
    try { const x = JSON.parse(localStorage.getItem(KEY)); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { return {}; }
  }
  function save(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; } }
  globalThis.Follow = { KEY, snapshot, changes, load, save };
})();
