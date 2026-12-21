/* One-time: lead statuses from a client's earlier tracking sheet, passed in the Railway variable LEADS_IMPORT
   (JSON: { company, leads: [...] }). The lead details stay out of the code; set the variable back to "" once it has run. */
'use strict';
module.exports = async function leadImport(Core, pool) {
  const raw = process.env.LEADS_IMPORT || ''; if (!raw.trim()) return;
  try {
    const J = JSON.parse(raw), A = (process.env.ADMIN_EMAIL || '').toLowerCase(), key = 'leadImport:' + (J.id || 'x');
    if (await Core.getKV(pool, key, false)) { console.log('Lead import ' + J.id + ': already done'); return; }
    const cl = await pool.connect(); let S; try { S = await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); }
    const re = new RegExp(J.company || 'yu\\s*cheng', 'i'), c = (S.clients || []).find(z => re.test(z.company || '') && z.leadsSheet);
    if (!c) { console.log('Lead import: no project with a leads sheet for ' + J.company); return; }
    await Core.syncLeads(c.id);
    const rows = (await Core.getKV(pool, 'leads:' + c.id, { rows: [] })).rows || [];
    // compact form: [last 8 digits of the phone, steps (c contacted, 1 1st replied, f followed up, 2 2nd replied, m met, x closed, n no response, a not applicable), met date, last reply date, note]
    if (J.c) { const dig8 = v => String(v || '').replace(/\D/g, '').slice(-8), ST = { c: 'contacted', 1: 'replied1', f: 'followed', 2: 'replied2', m: 'met', x: 'closed', n: 'mia', a: 'na' };
      J.leads = J.c.map(([ph, steps, met, last, note]) => { const l = rows.find(x => dig8(x.phone) === ph) || {}, at = l.at || new Date().toISOString(), T = d => d ? d + 'T08:00:00.000Z' : at, ok = d => (d > at ? d : at);
        const hist = String(steps || '').split('').map(k => { const st = ST[k]; const h = { st, at: at };
          if (st === 'contacted') h.info = 'contacted by WhatsApp'; if (st === 'met' || st === 'closed') { h.at = ok(T(met)); if (st === 'met') h.info = 'met on ' + met; }
          if (st === 'mia' || st === 'na') { h.at = ok(T(last)); if (st === 'mia') h.info = 'no response' + (last ? ' (last reply ' + last + ')' : ''); } return h; }).filter(h => h.st);
        const lastStep = hist.filter(h => !['met', 'closed', 'mia', 'na'].includes(h.st)).slice(-1)[0]; if (last && lastStep && !hist.some(h => h.st === 'mia')) lastStep.info = (lastStep.info ? lastStep.info + '; ' : '') + 'last reply ' + last;
        hist.sort((a, b) => a.at.localeCompare(b.at));
        return { phone: ph, st: hist.length ? hist[hist.length - 1].st : 'new', met: met || null, hist, note: note || null, noteAt: at, at: hist.length ? hist[hist.length - 1].at : at }; }); }
    const r = await Core.runAction(A, { a: 'lead-import', p: { rows, leads: J.leads || [], by: J.by || 'Gioia' }, cid: c.id }, { noMail: true });
    // these leads are history: no "not contacted in 48 hours" reminder for them
    const dig = v => String(v || '').replace(/\D/g, '').slice(-8), sent = await Core.getKV(pool, 'leadRem:' + c.id, {}), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    (J.leads || []).forEach(z => { const l = rows.find(x => (z.email && String(x.email || '').toLowerCase() === String(z.email).toLowerCase()) || (z.phone && dig(x.phone) === dig(z.phone))); if (l) sent[l.id + ':new'] = day; });
    await Core.setKV(pool, 'leadRem:' + c.id, sent);
    const out = (r && r.out) || {}; if (!(out.miss || []).length) await Core.setKV(pool, 'leadImport:' + (J.id || 'x'), true);
    console.log('Lead import ' + J.id + ': ' + (out.n || 0) + ' leads set' + ((out.miss || []).length ? '; not found in the leads sheet yet: ' + out.miss.length : ''));
  } catch (e) { console.error('Lead import', e.message || e); }
};
