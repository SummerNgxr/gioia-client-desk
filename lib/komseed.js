/* One-time set-up of the SkinLab Key Opinion Mothers campaign.
   The data (including KOMs' private details) comes from the KOM_SEED setting on the server, never from the code.
   It runs once: afterwards kv "komSeedDone" is set, and the setting can be removed. No emails are sent. */
'use strict';
const zlib = require('zlib');

module.exports = async function komSeed(Core, pool) {
  const raw = process.env.KOM_SEED;
  if (!raw) return;
  try {
    const done = await Core.getKV(pool, 'komSeedDone', null);
    if (done) { console.log('KOM seed: already done on ' + done.at + ', remove KOM_SEED'); return; }
    const D = JSON.parse(raw.trim().startsWith('{') ? raw : zlib.gunzipSync(Buffer.from(raw, 'base64')).toString('utf8'));
    const A = (process.env.ADMIN_EMAIL || '').toLowerCase();
    const run = async (a, p, cid) => Core.runAction(A, { a, p: p || {}, cid }, { noMail: true });
    const state = async () => { const cl = await pool.connect(); try { return await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); } };
    let S = await state();
    const acc = (S.accounts || []).find(a => /skinlab/i.test(a.company || ''));
    if (!acc) { console.log('KOM seed: no SkinLab client account found, nothing done'); return; }
    if (S.clients.some(c => c.aid === acc.id && c.name === D.project)) { console.log('KOM seed: the project already exists, nothing done'); await Core.setKV(pool, 'komSeedDone', { at: new Date().toISOString(), skipped: true }); return; }
    const t0 = new Date().toISOString();

    // services in the catalogue, SkinLab first
    for (const svc of D.services) if (!S.catalogue.some(z => z.name === svc.name)) await run('svc-save', { svc });
    S = await state();
    const sid = n => S.catalogue.find(z => z.name === n).id, SB = sid(D.services[0].name), TB = sid(D.services[1].name);

    // the project, accepted, deposit paid
    const r = await run('q-save', { aid: acc.id, cid: 'new', name: D.project, q: { ids: D.services.map(s => sid(s.name)), start: D.start, months: 1, committed: 1, discount: 0, deposit: { type: 'pct', value: 50, use: 'first' } } });
    const cid = r.out.cid;
    await run('q-accept', {}, cid);
    { S = await state(); const c = S.clients.find(z => z.id === cid), dep = (c.adhoc || []).find(z => z.deposit);
      if (dep) { await run('ah-sent', { id: dep.id }, cid).catch(() => {}); await run('ah-paid', { id: dep.id, date: D.depositPaid, mode: 'bank' }, cid).catch(e => console.log('KOM seed deposit', e.message)); } }

    // the KOM directory
    await run('kom-import', { rows: D.koms });
    S = await state();
    const mgr = (S.team || []).find(m => /^aziel/i.test(m.name || '')), mid = mgr ? mgr.id : '';
    const brands = {}; brands[SB] = D.brands.skinlab; brands[TB] = D.brands.tricholab;
    const goals = {}; goals[SB] = D.goals.skinlab; goals[TB] = D.goals.tricholab;
    await run('kcfg-save', { cfg: Object.assign({}, D.cfg, { manager: mid, brands, engage: { min: 30, goals } }) }, cid);
    const dir = S.koms || [], byIg = ig => (dir.find(k => k.ig === ig) || {}).id;
    await run('sl-add', { ids: D.camp.concat(D.extra).map(byIg).filter(Boolean) }, cid);
    for (const ig of D.camp) if (byIg(ig)) await run('sl-pick', { kid: byIg(ig), on: true }, cid).catch(e => console.log('KOM seed pick', ig, e.message));

    // visits: the first visit per KOM per brand is the filming visit; Melissa's are not counted
    const filmed = new Set();
    for (const v of D.visits) {
      const kid = byIg(v.ig); if (!kid) continue;
      const svc = v.brand === 'TrichoLab' ? TB : SB, fin = ['done', 'cancelled', 'hold'].includes(v.status);
      const status = v.status === 'proposed' ? 'proposed' : v.status === 'asking' || !v.slots.length ? 'asking' : 'confirmed', fk = svc + kid;
      const film = v.ig !== D.noFilm && v.status !== 'cancelled' && !filmed.has(fk);
      if (film && ['done', 'confirmed'].includes(v.status)) filmed.add(fk);
      try {
        await run('ev-save', { kid, svc, film: film || v.status === 'cancelled', treatment: v.treatment, end: v.end, outlet: v.outlet, note: v.note, manager: film ? mid : '', status, slots: v.slots }, cid);
        if (fin) { const st = await state(), c = st.clients.find(z => z.id === cid), e = c.events[c.events.length - 1]; await run('ev-mark', { id: e.id, status: v.status }, cid); }
      } catch (e) { console.log('KOM seed visit', v.ig, v.brand, e.message); }
    }
    // reels already posted
    for (const p of D.posts) { const kid = byIg(p.ig); if (kid) await run('reel-save', { kid, svc: p.brand === 'TrichoLab' ? TB : SB, force: true, f: { url: p.url, date: p.date, stories: p.stories } }, cid).catch(e => console.log('KOM seed reel', p.ig, e.message)); }

    // keep the activity quiet: the set-up's own entries make way for one internal line
    await pool.query("delete from feed where cid=$1 and v->>'at' >= $2", [cid, t0]);
    await pool.query("delete from feed where cid='' and v->>'at' >= $1 and v->>'text' like 'Imported KOMs%'", [t0]);
    await pool.query('insert into feed(cid,v) values($1,$2)', [cid, JSON.stringify({ by: 'system', who: 'Gioia', client: false, internal: true, text: 'Set up the KOM campaign from the team\'s sheets: ' + D.koms.length + ' KOMs, ' + D.visits.length + ' visits, ' + D.posts.length + ' posted reels. Please check and edit.', at: new Date().toISOString() })]);
    await Core.setKV(pool, 'komSeedDone', { at: new Date().toISOString(), cid });
    console.log('KOM seed: done, project ' + cid);
  } catch (e) { console.error('KOM seed failed', e); }
};
