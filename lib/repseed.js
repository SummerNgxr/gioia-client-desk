/* One-time: Yu Cheng's November 2026 report (figures from Melissa, covers from the Drive folder).
   Runs once (kv "repSeeds"), saved but not shared, so an admin checks it and clicks Share with the client. No emails are sent. */
'use strict';

const ID = 'yc-2026-11';

module.exports = async function repSeed(Core, pool) {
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
};
