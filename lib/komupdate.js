/* One-time updates to a KOM campaign, from the KOM_UPDATE setting on the server (the data stays out of the code).
   Each update has an id and runs once (kv "komUpdates"). No emails are sent. */
'use strict';

module.exports = async function komUpdate(Core, pool) {
  const raw = process.env.KOM_UPDATE;
  if (!raw || !raw.trim()) return;
  try {
    const U = JSON.parse(raw), doneList = await Core.getKV(pool, 'komUpdates', []);
    if (doneList.some(z => z.id === U.id)) { console.log('KOM update ' + U.id + ': already done, remove KOM_UPDATE'); return; }
    const A = (process.env.ADMIN_EMAIL || '').toLowerCase(), errs = [];
    const run = async (a, p, cid) => Core.runAction(A, { a, p: p || {}, cid }, { noMail: true });
    const state = async () => { const cl = await pool.connect(); try { return await Core.buildState(cl, await Core.identify(cl, A)); } finally { cl.release(); } };
    let S = await state();
    const proj = () => S.clients.find(c => c.name === U.project && /skinlab/i.test(c.company || ''));
    let c = proj(); if (!c) { console.log('KOM update ' + U.id + ': project not found'); return; }
    const cid = c.id, t0 = new Date().toISOString();
    const svcOf = brand => ((c.quote.lines || []).find(l => l.visits && new RegExp(brand, 'i').test(l.name)) || {}).id;
    const kidOf = ig => (S.koms.find(k => k.ig === ig) || {}).id;
    const eng = (kid, svc) => Object.assign({ pay: 'free', amount: 0, product: '', note: '', skip: false, reel: {} }, (c.kom.eng || {})[svc + ':' + kid] || {});
    const mgr = (S.team || []).find(m => /^aziel/i.test(m.name || ''));
    for (const o of U.ops) {
      S = await state(); c = proj();
      const svc = o.brand ? svcOf(o.brand) : '', kid = o.ig ? kidOf(o.ig) : '';
      try {
        if (o.ig && !kid) throw new Error('not in the directory');
        if (o.a === 'rules') { const k = c.kom, brands = {}; Object.keys(k.brands || {}).forEach(id => { brands[id] = Object.assign({}, k.brands[id]); });
          Object.keys(o.reels || {}).forEach(b => { const id = svcOf(b); brands[id] = Object.assign({}, brands[id] || {}, { reels: o.reels[b] }); });
          await run('kcfg-save', { cfg: Object.assign({}, k, { limit: o.limit !== undefined ? o.limit : k.limit, mgrFee: o.mgrFee !== undefined ? o.mgrFee : k.mgrFee, brands, engage: { min: k.engage.min, goals: k.engage.goals } }) }, cid); }
        else if (o.a === 'add') { if (!(c.kom.list || []).some(z => z.kid === kid)) await run('sl-add', { ids: [kid] }, cid); await run('sl-pick', { kid, on: true }, cid); }
        else if (o.a === 'asking') await run('ev-save', { kid, svc, film: true, status: 'asking', outlet: '', note: o.note || '', manager: mgr ? mgr.id : '', slots: [] }, cid);
        else if (o.a === 'cancelOpen') { for (const e of (c.events || []).filter(e => e.kid === kid && e.svc === svc && ['asking', 'proposed', 'counter'].includes(e.status))) await run('ev-mark', { id: e.id, status: 'cancelled', note: o.note || '' }, cid); }
        else if (o.a === 'visit') await run('ev-save', { kid, svc, film: o.film !== false, status: 'confirmed', outlet: o.outlet || '', treatment: o.treatment || '', end: o.end || '', note: o.note || '', manager: o.film !== false && mgr ? mgr.id : '', slots: [{ date: o.date, time: o.time || '', outlet: o.outlet || '' }] }, cid);
        else if (o.a === 'pay' || o.a === 'skip') { const g = eng(kid, svc); await run('eng-save', { kid, svc, f: { pay: o.a === 'pay' ? 'paid' : g.pay, amount: o.a === 'pay' ? o.amount : g.amount, product: g.product, note: g.note, skip: o.a === 'skip' ? true : g.skip } }, cid); }
        else if (o.a === 'repost') { const r = eng(kid, svc).reel; if (r.status !== 'posted' || !r.url) throw new Error('not posted yet'); await run('reel-save', { kid, svc, force: true, f: { url: r.url, date: r.postedAt, stories: r.stories || '' } }, cid); }
        else if (o.a === 'post') { const r = eng(kid, svc).reel; await run('reel-save', { kid, svc, force: true, f: { url: o.url, date: o.date || r.postedAt, stories: o.stories !== undefined ? o.stories : r.stories || '' } }, cid); }
        else if (o.a === 'insights') await run('reel-save', { kid, svc, force: true, f: { insights: o.link, insNote: o.note || '', nums: o.nums || {} } }, cid);
        else if (o.a === 'import') await run('kom-import', { rows: o.rows });
        else if (o.a === 'evset') { // correct one visit: found by KOM, brand and date ('' = the one with no date)
          let mid = '';
          if (o.manager) { const m = (S.team || []).find(z => z.kind !== 'kom' && new RegExp('^' + o.manager, 'i').test(z.name || '')); if (!m) throw new Error('no team member ' + o.manager); mid = m.id; }
          await Core.tx(async cl => { const r = await cl.query('select v from clients where id=$1', [cid]), v = r.rows[0].v;
            const e = (v.events || []).find(z => z.kid === kid && z.svc === svc && (z.date || '') === (o.date || '') && (!o.status0 || z.status === o.status0)); if (!e) throw new Error('visit not found ' + o.date);
            Object.assign(e, o.set || {}); if (mid) e.manager = mid;
            await cl.query('update clients set v=$2 where id=$1', [cid, JSON.stringify(v)]); }); }
        else if (o.a === 'mgrkeys') { // tie the onsite manager fees added by hand to their visits, one fee per KOM per day
          const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], short = n => String(n || '').replace(/\s+KOMs?\b.*$/i, '');
          await Core.tx(async cl => { const fees = await Core.getKV(cl, 'fees', []), drop = new Set(), byKey = {};
            fees.filter(f => f.cid === cid && /^Onsite manager · /.test(f.item || '') && !f.visitKey).forEach(f => {
              const p = f.item.split(' · '), brand = p[1], kom = p[2], dm = (p[3] || '').split(' '), date = o.year + '-' + String(MON.indexOf(dm[1]) + 1).padStart(2, '0') + '-' + String(dm[0]).padStart(2, '0');
              const e = (c.events || []).find(z => z.kom === kom && z.date === date && z.status === 'done'); if (!e) { errs.push('no visit for ' + f.item); return; }
              const key = e.kid + ':' + date + ':' + f.member, first = byKey[key];
              if (first) { drop.add(f.id); if (!first.brands.includes(brand)) first.brands.push(brand); }
              else { byKey[key] = f; f.visitKey = key; f.brands = [brand]; }
            });
            Object.values(byKey).forEach(f => { const p = f.item.split(' · '); f.item = 'Onsite manager · ' + p[2] + ' · ' + f.brands.join(' + ') + ' · ' + p[3]; });
            await Core.setKV(cl, 'fees', fees.filter(f => !drop.has(f.id))); }); }
        else if (o.a === 'steps') { const steps = {}; Object.keys(o.steps || {}).forEach(st => { const m = (S.team || []).find(z => z.kind !== 'kom' && new RegExp('^' + o.steps[st], 'i').test(z.name || '')); if (!m) throw new Error('no team member ' + o.steps[st]); steps[st] = m.id; });
          await run('ksteps-save', { steps }, cid); }
        else if (o.a === 'merge') { const T = S.team || [], from = T.find(z => z.name === o.from && (!o.fromKind || z.kind === o.fromKind)), into = from && T.find(z => z.id !== from.id && z.name === o.into && (!o.fromKind || z.kind !== o.fromKind));
          if (!from || !into) throw new Error('profiles not found ' + o.from + ' / ' + o.into); await run('team-merge', { from: from.id, into: into.id }); }
        else if (o.a === 'black') await run('kom-black', { id: kid, on: true, reason: o.reason });
        else if (o.a === 'sldel') { if ((c.kom.list || []).some(z => z.kid === kid && z.state === 'picked')) await run('sl-pick', { kid, on: false }, cid); await run('sl-del', { kid }, cid); }
        else if (o.a === 'clearnote') { // placeholder notes from the import, which showed as if someone wrote them
          await Core.tx(async cl => { const r = await cl.query('select v from clients where id=$1', [cid]), v = r.rows[0].v, re = new RegExp(o.match, 'i'); let n = 0;
            Object.values((v.kom || {}).eng || {}).forEach(g => ((g.reel || {}).drafts || []).forEach(d => { if (d.note && re.test(d.note)) { d.note = ''; n++; } }));
            await cl.query('update clients set v=$2 where id=$1', [cid, JSON.stringify(v)]); console.log('KOM update ' + U.id + ': cleared ' + n + ' notes'); }); }
        else if (o.a === 'preinform') { // visits confirmed before the new journey: the KOM was told outside the portal, so "Inform" counts as done
          await Core.tx(async cl => { const r = await cl.query('select v from clients where id=$1', [cid]), v = r.rows[0].v; let n = 0;
            (v.events || []).forEach(e => { if (!e.kid || e.status !== 'confirmed' || (e.sent || {}).conf || (e.ticks || {}).inform) return; e.ticks = Object.assign({}, e.ticks, { inform: { pre: true, by: '', at: t0 } }); n++; });
            await cl.query('update clients set v=$2 where id=$1', [cid, JSON.stringify(v)]); console.log('KOM update ' + U.id + ': ' + n + ' visits marked as already informed'); }); }
        else if (o.a === 'rename') { // across every SkinLab project: deliverable and task names, e.g. Tricolab → TrichoLab
          const re = new RegExp(o.from, 'g'); let n = 0;
          for (const p of S.clients.filter(z => /skinlab/i.test(z.company || ''))) {
            for (const l of [...(p.quote.lines || []), ...(p.extra || [])]) if (re.test(l.name)) { re.lastIndex = 0; await run('svc-rename', { sid: l.id, name: l.name.replace(re, o.to) }, p.id); n++; } else re.lastIndex = 0;
            for (const t of p.tasks || []) if (re.test(t.title)) { re.lastIndex = 0; await run('t-rename', { id: t.id, title: t.title.replace(re, o.to) }, p.id); n++; } else re.lastIndex = 0;
          }
          console.log('KOM update ' + U.id + ': renamed ' + n + ' deliverables and tasks'); }
        else if (o.a === 'imported') { // drafts added by the 14 Dec import: labelled as imported, not as sent by the person who ran the import
          await Core.tx(async cl => { const r = await cl.query('select v from clients where id=$1', [cid]), v = r.rows[0].v, g = ((v.kom || {}).eng || {})[svc + ':' + kid]; let n = 0;
            ((g && g.reel && g.reel.drafts) || []).forEach(d => { if (String(d.at || '').slice(0, 10) === o.day) { d.imported = o.day; n++; } });
            await cl.query('update clients set v=$2 where id=$1', [cid, JSON.stringify(v)]); console.log('KOM update ' + U.id + ': ' + o.ig + ' ' + o.brand + ' ' + n + ' imported draft(s) labelled'); }); }
        else if (o.a === 'memref') { // clinic numbers move from the KOM directory to the client's own reference on this project
          await Core.tx(async cl => { const koms = await Core.getKV(cl, 'koms', []), r = await cl.query('select v from clients where id=$1', [cid]), v = r.rows[0].v, list = ((v.kom || {}).list || []);
            koms.forEach(k => { if (!k.member) return; const e = list.find(z => z.kid === k.id); if (e && !e.ref) e.ref = k.member; delete k.member; });
            await Core.setKV(cl, 'koms', koms); await cl.query('update clients set v=$2 where id=$1', [cid, JSON.stringify(v)]); }); }
        else if (o.a === 'svcflag') { const sv = S.catalogue.find(z => z.name === o.name); if (!sv) throw new Error('no service ' + o.name); await run('svc-save', { svc: Object.assign({}, sv, o.set) }); }
        else if (o.a === 'fee') { // a one-off fee for someone on the team (added without an email or a welcome if they are not on it yet)
          let m = (S.team || []).find(z => z.kind !== 'kom' && new RegExp('^' + o.who, 'i').test(z.name || ''));
          if (!m) { const r = await run('team-add', { name: o.name || o.who, welcome: false }); S = await state(); m = S.team.find(z => z.id === r.out.id); }
          await Core.tx(async cl => { const fees = await Core.getKV(cl, 'fees', []); if (fees.some(f => f.cid === cid && f.member === m.id && f.item === o.item)) return;
            fees.push({ id: 'f' + require('crypto').randomBytes(6).toString('hex'), kind: 'item', member: m.id, cid, svc: '', m: 0, taskId: '', stage: null, item: o.item, note: o.note || '', amount: o.amount, rule: 'all', pct: 0, base: 0, paid: 0, notified: 0, created: new Date().toISOString(), acc: o.acc });
            await Core.setKV(cl, 'fees', fees); }); }
        else if (o.a === 'draftWa') { const r = eng(kid, svc).reel; if (r.status === 'review') continue; await run('reel-save', { kid, svc, force: true, f: { draftWa: true, note: o.note || '' } }, cid); }
        else if (o.a === 'note') await run('note-add', { aid: c.aid, text: o.text });
        else throw new Error('unknown op');
      } catch (e) { errs.push(o.a + ' ' + (o.ig || '') + ' ' + (o.brand || '') + ': ' + e.message); }
    }
    await pool.query("delete from feed where cid=$1 and v->>'at' >= $2", [cid, t0]);
    await pool.query("delete from feed where cid='' and v->>'at' >= $1 and v->>'text' like 'Imported KOMs%'", [t0]);
    await pool.query('insert into feed(cid,v) values($1,$2)', [cid, JSON.stringify({ by: 'system', who: 'Gioia', client: false, internal: true, text: U.log || 'Updated the KOM campaign from the team\'s latest list.', at: new Date().toISOString() })]);
    doneList.push({ id: U.id, at: new Date().toISOString(), errs }); await Core.setKV(pool, 'komUpdates', doneList);
    console.log('KOM update ' + U.id + ': done' + (errs.length ? ', problems: ' + errs.join(' | ') : ''));
  } catch (e) { console.error('KOM update failed', e); }
};
