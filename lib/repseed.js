/* One-time: Yu Cheng's November 2026 report (figures from Melissa, covers from the Drive folder).
   Runs once (kv "repSeeds"), saved but not shared, so an admin checks it and clicks Share with the client. No emails are sent. */
'use strict';

const ID = 'yc-2026-11';

// ads figures live in their own ads report now: move any still inside a monthly social media report (runs every boot; does nothing once moved)
async function repSplit(Core, pool) {
  try {
    const A = (process.env.ADMIN_EMAIL || '').toLowerCase(), cl = await pool.connect();
    let S; try { S = await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); }
    for (const c of (S.clients || [])) { const has = Object.values(c.reports || {}).some(r => r.ads !== undefined || r.adsLabel !== undefined || r.adsNote !== undefined); if (!has) continue;
      const r = await Core.runAction(A, { a: 'rep-split', p: {}, cid: c.id }, { noMail: true }); console.log('Report split: ' + (c.name || c.id) + ', ' + ((r && r.out && r.out.n) || 0) + ' month(s) of ads moved'); }
  } catch (e) { console.error('Report split', e.message || e); }
}
// once: line up each Advertising report with the actual ad spend recorded on the Ad spend card after it (kv "adSync")
async function adSync(Core, pool) {
  try {
    if (await Core.getKV(pool, 'adSync', 0)) return;
    const A = (process.env.ADMIN_EMAIL || '').toLowerCase(), cl = await pool.connect();
    let S; try { S = await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); }
    for (const c of (S.clients || [])) { if (!c.ads || !c.adReports) continue; const r = await Core.runAction(A, { a: 'ads-sync', p: {}, cid: c.id }, { noMail: true }); const n = (r && r.out && r.out.n) || 0; if (n) console.log('Ad sync: ' + (c.name || c.id) + ', ' + n + ' month(s) lined up with the Ad spend card'); }
    await Core.setKV(pool, 'adSync', 1);
  } catch (e) { console.error('Ad sync', e.message || e); }
}
module.exports = async function (Core, pool) { await repSeed(Core, pool); await repSplit(Core, pool); await adSync(Core, pool); };
async function repSeed(Core, pool) {
  try {
    const done = await Core.getKV(pool, 'repSeeds', []);
    if (done.includes(ID)) return;
    const A = (process.env.ADMIN_EMAIL || '').toLowerCase();
    const run = async (a, p, cid) => Core.runAction(A, { a, p: p || {}, cid }, { noMail: true });
    const state = async () => { const cl = await pool.connect(); try { return await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); } };
    const S = await state();
    const ycs = (S.clients || []).filter(c => /yu\s*cheng/i.test(c.company || '') && c.quote && c.quote.status === 'accepted');
    const c = ycs.find(c => (c.quote.lines || []).some(l => /social/i.test((l.id || '') + ' ' + (l.name || '')))) || ycs[0];
    if (!c) { console.log('Report seed ' + ID + ': Yu Cheng project not found'); return; }
    if ((c.reports || {})['2026-11']) { console.log('Report seed ' + ID + ': November already there, left alone'); await Core.setKV(pool, 'repSeeds', done.concat(ID)); return; }
    await run('rep-save', { ym: '2026-11', rep: {
      source: 'Figures from Meta Business Suite',
      posts: [
        { date: '2026-11-23', title: 'Better Feng Shui = Higher Renovation Costs?', ig: { reach: 143, views: 386, likes: 13, comments: 2, shares: 1, saves: 1, eng: 12.6 }, fb: { views: 272, viewers: 139, likes: 2, comments: 0, shares: 3, eng: 3.6 } },
        { date: '2026-11-30', title: '4 Feng Shui Myths You Can Stop Believing', ig: { reach: 173, views: 502, likes: 14, comments: 0, shares: 0, saves: 0, eng: 9.2 }, fb: { views: 287, viewers: 148, likes: 5, comments: 0, shares: 4, clicks: 2, eng: 6.1 } }],
      ads: { spend: 484.49, results: 35, label: 'Leads' } } }, c.id);
    const covers = require('./repseed-covers.json');
    const posts = (((await state()).clients.find(z => z.id === c.id) || {}).reports || {})['2026-11'].posts || [];
    for (const i of [0, 1]) if (posts[i] && covers[i]) await run('rep-cover', { ym: '2026-11', id: posts[i].id, data: covers[i] }, c.id);
    await Core.setKV(pool, 'repSeeds', done.concat(ID));
    console.log('Report seed ' + ID + ': November report saved for ' + (c.name || c.id) + ' (not shared yet)');
  } catch (e) { console.error('Report seed ' + ID, e.message || e); }
}
