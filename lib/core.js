/* Client Desk core: data, permissions and every action. Runs on the server (Postgres) and in the prototype (in memory). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.CoreFactory = factory;
})(this, function (pool, L, CFG) {
'use strict';
CFG = CFG || {};
const hex = n => { const b = CFG.randomBytes(n); return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); };
const DEFAULT_BRAND = { mark: 'CLIENT DESK', tagline: '', company: '', address: '', terms: '' };
const rid = p => p + hex(6);
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 300);
const int = v => Math.floor(Number(v) || 0);
const isoToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Singapore' }).toUpperCase().replace(/ /g, '-');
class Refuse extends Error {}
const refuse = msg => { throw new Refuse(msg); };

/* ---------- storage ---------- */
const getKV = async (cl, k, d) => { const r = await cl.query('select v from kv where k=$1', [k]); return r.rows[0] ? r.rows[0].v : d; };
const setKV = (cl, k, v) => cl.query('insert into kv(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, JSON.stringify(v)]);
const getClient = async (cl, id) => { const r = await cl.query('select v from clients where id=$1', [id]); return r.rows[0] ? L.normalizeClient(r.rows[0].v) : null; };
const saveClient = (cl, c) => cl.query('insert into clients(id,v) values($1,$2) on conflict(id) do update set v=excluded.v', [c.id, JSON.stringify(c)]);
const allProjects = async cl => (await cl.query('select v from clients')).rows.map(r => L.normalizeClient(r.v));
const projectsOf = async (cl, aid) => (await cl.query("select v from clients where v->>'aid'=$1", [aid])).rows.map(r => L.normalizeClient(r.v));
const delProject = async (cl, id) => { await cl.query('delete from clients where id=$1', [id]); await cl.query('delete from feed where cid=$1', [id]); };
const getAccount = async (cl, id) => { const r = await cl.query('select v from accounts where id=$1', [id]); return r.rows[0] ? r.rows[0].v : null; };
const saveAccount = (cl, a) => cl.query('insert into accounts(id,v) values($1,$2) on conflict(id) do update set v=excluded.v', [a.id, JSON.stringify(a)]);
const allAccounts = async cl => (await cl.query('select v from accounts')).rows.map(r => r.v);
const ACCT = ['company', 'contact', 'email', 'phone', 'website'];
const syncAccount = (c, a) => { ACCT.forEach(k => { c[k] = a[k] || ''; }); c.contacts = (a.contacts || []).map(z => Object.assign({}, z)); c.aid = a.id;
  // brands and who looks after them live on the account too
  c.brands = (a.brands || []).slice(); c.looks = (a.looks || []).slice(); c.brandMail = a.brandMail !== false; c.billTo = (a.billTo || []).slice(); return c; };
const makeAccount = o => Object.assign({ id: rid('a'), company: '', contact: '', email: '', phone: '', website: '', notes: '', noteLog: [], archived: false }, o);
/* every quotation and invoice number is unique; key names the one being changed so it doesn't clash with itself */
async function numberTaken(cl, no, key) {
  for (const c of await allProjects(cl)) {
    if (c.quote.no === no && key !== 'q:' + c.id) return 'quotation ' + no + ' (' + c.company + ')';
    for (const i of c.invoices) if (i.no === no && key !== 'i:' + c.id + ':' + i.m) return 'invoice ' + no + ' (' + c.company + ')';
    for (const a of c.adhoc) if (a.no === no && key !== 'a:' + c.id + ':' + a.id) return 'invoice ' + no + ' (' + c.company + ')';
    for (const r of L.renewals(c)) if (r.no === no && key !== 'r:' + c.id + ':' + r.id) return 'renewal ' + no + ' (' + c.company + ')';
  }
  return '';
}
/* how an invoice was paid; "deposit" draws on the security deposit, with any remainder paid another way */
const PAYMODE = { paynow: 'PayNow', bank: 'bank transfer', deposit: 'security deposit', other: 'other' };
/* record a payment on an invoice: all of what is still owed, or part of it (status "partial" until it is fully paid) */
function payWith(x, inv, total, p) {
  const date = isDate(str(p.date, 10)) ? str(p.date, 10) : isoToday(), mode = PAYMODE[p.mode] ? p.mode : 'bank', note = str(p.note, 200), ref = str(p.ref, 80);
  const parts = inv.parts = inv.parts || [], before = parts.reduce((a, q) => a + q.amount, 0), due = Math.max(0, total - before);
  if (total <= 0 && !parts.length) { inv.pay = { mode, date, note, ref, by: x.me.name, prev: inv.status }; inv.status = 'paid'; inv.paidAt = date + 'T12:00:00.000Z'; return ' (nothing to pay, ' + date + ')'; }
  if (due <= 0) refuse('This invoice is already paid in full.');
  const want = p.amount === undefined || p.amount === '' || p.amount === null ? due : Math.round(Number(p.amount) * 100) / 100;
  if (!(want > 0)) refuse('Enter the amount received.');
  if (want > due + 0.001) refuse('Only ' + L.money(due) + ' is still owed on this invoice.');
  if (!parts.length) inv.prevStatus = inv.status === 'partial' ? 'sent' : inv.status;
  const part = { id: rid('y'), amount: want, date, mode, ref, note, by: x.me.name, at: x.now };
  let how = ' (' + L.money(want) + ', ' + PAYMODE[mode] + (ref ? ', ref ' + ref : '') + ', ' + date + ')';
  if (mode === 'deposit') {
    const di = L.depositInv(x.c), bal = L.depBalance(x.c); if (!di || !L.depSecurity(x.c) || bal <= 0) refuse('There is no security deposit balance to use.');
    const use = Math.min(bal, want), rest = want - use;
    if (rest > 0 && !['paynow', 'bank', 'other'].includes(p.mode2)) refuse('The deposit covers ' + L.money(use) + '. Choose how the remaining ' + L.money(rest) + ' was paid.');
    const u = { id: rid('u'), type: 'utilise', amount: use, date, inv: inv.no, by: x.me.name, at: x.now }; (di.uses = di.uses || []).push(u);
    Object.assign(part, { fromDeposit: use, mode2: rest > 0 ? p.mode2 : '', useId: u.id });
    how = ' (' + L.money(use) + ' from security deposit ' + di.no + (rest > 0 ? ', ' + L.money(rest) + ' by ' + PAYMODE[p.mode2] : '') + (ref ? ', ref ' + ref : '') + ', ' + date + ')';
  }
  parts.push(part);
  const paid = before + want;
  if (paid >= total - 0.001) {
    const dep = parts.reduce((a, q) => a + (q.fromDeposit || 0), 0), last = parts[parts.length - 1];
    inv.pay = { mode: dep && parts.length === 1 ? 'deposit' : last.mode === 'deposit' ? (last.mode2 || 'bank') : last.mode, date, note, ref, by: x.me.name, prev: inv.prevStatus || 'sent', fromDeposit: dep, mode2: parts.length === 1 ? part.mode2 || '' : '' };
    if (dep && parts.length === 1) inv.pay.mode = 'deposit';
    inv.status = 'paid'; inv.paidAt = date + 'T12:00:00.000Z';
    return how + (parts.length > 1 ? '. Now paid in full' : '');
  }
  inv.status = 'partial';
  return how + '. ' + L.money(total - paid) + ' still owed';
}
/* after a payment is taken back: the invoice is paid, part paid or unpaid again */
function repay(inv, total) {
  const parts = inv.parts || [], paid = parts.reduce((a, q) => a + q.amount, 0);
  if (paid >= total - 0.001 && parts.length) return;
  inv.pay = null; inv.paidAt = ''; inv.status = paid > 0 ? 'partial' : (inv.prevStatus || 'sent');
}
/* after a task or step changes hands: tell the previous person, and settle any unpaid fee they had on it
   fee: "move" to the new person, "remove", or "keep" (the default, so nothing is lost by accident) */
function reassigned(x, t, stage, prev, next, fee, nextLabel) {
  if (!prev || prev === next) return {};
  const pm = x.team.find(z => z.id === prev), nm = next ? x.team.find(z => z.id === next) : null, to = nextLabel || (nm ? nm.name : 'the team');
  const fees = x.fees.filter(f => f.taskId === t.id && f.member === prev && (stage === null ? f.stage === null || f.stage === undefined : f.stage === stage));
  let moved = 0, removed = 0, kept = 0;
  fees.forEach(f => {
    if (f.paid) { kept++; return; }
    if (fee === 'move' && nm) { f.member = nm.id; f.notified = 0; moved++; }
    else if (fee === 'remove') { x.fees = x.fees.filter(z => z !== f); removed++; }
    else kept++;
  });
  if (moved || removed) x.save.fees = true;
  const what = (stage === null ? '"' + t.title + '"' : 'Step ' + (stage + 1) + ' of "' + t.title + '"');
  if (pm) x.log(what + ' has been reassigned to ' + to + ', so it is no longer on your list', { internal: true, priv: pm.id, tid: t.id });
  if (moved) x.log('Moved ' + pm.name + '\'s fee for ' + what + ' to ' + nm.name, { internal: true });
  if (removed) x.log('Removed ' + pm.name + '\'s fee for ' + what, { internal: true });
  if (kept && fees.length) x.log(pm.name + ' keeps their fee for ' + what, { internal: true });
  x.reassign = { prev, what, to, tid: t.id, open: L.taskOpen(x.c, t) };
  return x.reassign;
}
// vendors, live streamers and KOMs all see only the tasks given to them, if they sign in at all
const DEFAULT_TIERS = [{ id: 'exp', name: 'Experienced', rate: 25, pct: 20 }, { id: 'std', name: 'Standard', rate: 20, pct: 10 }];
const VKINDS = ['vendor', 'streamer', 'kom'], ROLE_NAME = { admin: 'an admin', team: 'a team member', vendor: 'a vendor', streamer: 'a live streamer', kom: 'a KOM' };
const VENDOR_OK = ['t-status', 't-stage-set', 't-step', 't-step-undo', 't-submit', 't-done', 't-desc', 't-comment', 't-comment-del', 'f-link', 'f-add', 'f-del'];
const mineTask = (t, id) => !!t && (t.assignee === id || (t.stages || []).some(s => s.assignee === id));
/* a team member works only on projects where they have a task, a step or a fee */
const assignedTo = (c, id, fees) => c.tasks.some(t => t.assignee === id || (t.stages || []).some(s => s.assignee === id)) || fees.some(f => f.cid === c.id && f.member === id && !f.exp) || (!!c.kom && (c.kom.manager === id || Object.values(c.kom.steps || {}).includes(id))) || (c.events || []).some(e => e.manager === id || e.attendee === id);
const cleanNo = v => str(v, 40).replace(/\s+/g, ' ');
async function tx(fn) {
  const cl = await pool.connect();
  try {
    await cl.query('begin');
    await cl.query('select pg_advisory_xact_lock(7)'); // one change at a time: simple and safe at this scale
    const out = await fn(cl);
    await cl.query('commit');
    return out;
  } catch (e) { await cl.query('rollback'); throw e; } finally { cl.release(); }
}
function makeClient(o, quoteNo) {
  return Object.assign({ id: rid('c'), aid: '', name: '', prep: 'closed', company: '', contact: '', email: '', phone: '', website: '', invoices: [], tasks: [], files: [], adhoc: [], extra: [],
    quote: { no: String(quoteNo), date: today(), status: 'pending', start: new Date().toISOString().slice(0, 7), months: 6, committed: 3, renewed: false, lines: [], discount: 0 } }, o);
}
async function init() {
  await pool.query("create table if not exists accounts(id text primary key, v jsonb not null)");
  await pool.query('create table if not exists kv(k text primary key, v jsonb not null)');
  await pool.query('create table if not exists clients(id text primary key, v jsonb not null)');
  await pool.query('create table if not exists feed(id bigserial primary key, cid text not null, v jsonb not null)');
  await tx(async cl => {
    if (!(await getKV(cl, 'booted', false))) {
      // First boot. Starter data comes from the SEED_JSON variable so no client or pricing data lives in the code.
      let seed = {};
      try { seed = JSON.parse(CFG.seedJson || '{}'); } catch (e) { console.error('SEED_JSON is not valid JSON, starting empty'); }
      const catalogue = (seed.catalogue || []).map(s => Object.assign({ id: rid('s'), note: '', bullets: [], tasks: [] }, s));
      await setKV(cl, 'catalogue', catalogue);
      await setKV(cl, 'brand', Object.assign({}, DEFAULT_BRAND, seed.brand || {}));
      await setKV(cl, 'team', []);
      await setKV(cl, 'seen', {});
      let next = int(seed.nextQuote) || 1001;
      for (const sc of seed.clients || []) {
        const q = sc.quote || {};
        const c = makeClient({ name: str(sc.project), company: str(sc.company), contact: str(sc.contact), website: str(sc.website), email: str(sc.email).toLowerCase() }, q.no || next++);
        Object.assign(c.quote, { date: q.date || c.quote.date, start: q.start || c.quote.start, months: int(q.months) || 6, committed: int(q.committed) || 3, discount: int(q.discount) });
        c.quote.lines = (q.lines || []).map(id => catalogue.find(s => s.id === id)).filter(Boolean).map(L.clone);
        if (q.accepted && c.quote.lines.length) { L.acceptQuote(c); c.quote.acceptedAt = new Date().toISOString(); }
        (q.paid || []).forEach(m => { const i = L.inv(c, int(m)); if (i) i.status = 'paid'; });
        await saveClient(cl, c);
      }
      await setKV(cl, 'nextQuote', next);
      await setKV(cl, 'booted', true);
    }
    if (!(await getKV(cl, 'migratedV2', false))) {
      // keep an untouched copy of the data as it was before the version 2 upgrade
      if (!(await getKV(cl, 'backupPreV2', null))) { const kv = (await cl.query('select k, v from kv')).rows.filter(r => !/^backup/.test(r.k)); await setKV(cl, 'backupPreV2', { at: new Date().toISOString(), clients: (await cl.query('select v from clients')).rows.map(r => r.v), kv }); }
      await migrateV2(cl);
    }
    if (!(await getKV(cl, 'migratedV13', false))) {
      // Summer Pte Ltd is a test profile with test invoices marked paid; remove it anyway at the owner's request, keeping a backup copy
      const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const accts = (await cl.query('select v from accounts')).rows.map(r => r.v).filter(a => norm(a.company) === 'summerpteltd');
      let fees = await getKV(cl, 'fees', []); const logos = await getKV(cl, 'logos', {}), backup = { at: new Date().toISOString(), accounts: [], clients: [], fees: [] };
      for (const a of accts) {
        const ps = await projectsOf(cl, a.id), ids = ps.map(c => c.id);
        backup.accounts.push(a); backup.clients.push(...ps); backup.fees.push(...fees.filter(f => ids.includes(f.cid)));
        for (const c of ps) await delProject(cl, c.id);
        await cl.query('delete from accounts where id=$1', [a.id]);
        fees = fees.filter(f => !ids.includes(f.cid)); delete logos[a.id];
        console.log('V13: deleted ' + a.company + ' and ' + ps.length + ' project(s)');
      }
      if (backup.accounts.length) { await setKV(cl, 'backupPreV13', backup); await setKV(cl, 'fees', fees); await setKV(cl, 'logos', logos); }
      await setKV(cl, 'migratedV13', true);
    }
    if (!(await getKV(cl, 'migratedV12', false))) {
      // one-time removal of the two test clients (Summer Pte Ltd, Melissa Pte Ltd), keeping a backup copy first; skipped if either has paid invoices
      const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''), targets = ['summerpteltd', 'melissapteltd'];
      const accts = (await cl.query('select v from accounts')).rows.map(r => r.v).filter(a => targets.includes(norm(a.company)));
      const backup = { at: new Date().toISOString(), accounts: [], clients: [], fees: [] };
      let fees = await getKV(cl, 'fees', []); const logos = await getKV(cl, 'logos', {});
      for (const a of accts) {
        const ps = await projectsOf(cl, a.id);
        if (ps.some(c => c.invoices.some(i => i.status === 'paid') || c.adhoc.some(i => i.status === 'paid'))) { console.log('V12: kept ' + a.company + ' (has paid invoices)'); continue; }
        const ids = ps.map(c => c.id);
        backup.accounts.push(a); backup.clients.push(...ps); backup.fees.push(...fees.filter(f => ids.includes(f.cid)));
        for (const c of ps) await delProject(cl, c.id);
        await cl.query('delete from accounts where id=$1', [a.id]);
        fees = fees.filter(f => !ids.includes(f.cid)); delete logos[a.id];
        console.log('V12: deleted ' + a.company + ' and ' + ps.length + ' project(s)');
      }
      if (backup.accounts.length) { await setKV(cl, 'backupPreV12', backup); await setKV(cl, 'fees', fees); await setKV(cl, 'logos', logos); }
      await setKV(cl, 'migratedV12', true);
    }
    if (!(await getKV(cl, 'migratedV11', false))) {
      // client steps written as "Client: review..." or "Client: ...approval" were saved as draft steps; give them the right kind and status
      for (const c of await allProjects(cl)) {
        let changed = false;
        (c.tasks || []).forEach(t => { if (!L.staged(t)) return; t.stages.forEach(s => { if (s.owner === 'client' && s.kind === 'draft') { const k = L.stepKind('draft', s.title); if (k !== 'draft') { s.kind = k; changed = true; } } }); if (changed) { t.approve = t.stages.some(z => z.kind === 'approve'); const cs = L.curStage(t); if (cs && cs.owner === 'client') L.syncStage(t); } });
        if (changed) await saveClient(cl, c);
      }
      await setKV(cl, 'migratedV11', true);
    }
    if (!(await getKV(cl, 'migratedV10', false))) {
      // add the deposit clause (1.3) to the standard terms in Settings, after clause 1.2; accepted proposals keep their own copy
      const b = await getKV(cl, 'brand', DEFAULT_BRAND), t = String(b.terms || ''), cls = (String(CFG.terms || '').split('\n').find(l => l.startsWith('1.3 Deposit')) || '').trim();
      if (cls && t && !/\n\s*1\.3\s/.test('\n' + t)) {
        const ls = t.split('\n'), i = ls.findIndex(l => /^\s*1\.2\s/.test(l));
        if (i >= 0) { ls.splice(i + 1, 0, cls); await setKV(cl, 'brand', Object.assign({}, b, { terms: ls.join('\n') })); }
      }
      await setKV(cl, 'migratedV10', true);
    }
    if (!(await getKV(cl, 'migratedV9', false))) {
      // when each accepted quotation was accepted: from the portal signature, or else from the activity log
      const log = (await cl.query('select v,cid from feed order by id desc limit 5000')).rows;
      for (const c of await allProjects(cl)) {
        const q = c.quote; if (q.status !== 'accepted' || q.acceptedAt) continue;
        let at = q.acceptedBy && q.acceptedBy.at;
        if (!at) { const hit = log.filter(r => r.cid === c.id && (String(r.v.text || '').startsWith('Quotation ' + q.no + ' accepted') || String(r.v.text || '').includes('quotation ' + q.no + ' (Accepted)'))).pop(); at = hit && hit.v.at; }
        if (at) { q.acceptedAt = at; await saveClient(cl, c); }
      }
      await setKV(cl, 'migratedV9', true);
    }
    if (!(await getKV(cl, 'migratedV8', false))) {
      // Gioia's standard Terms and Conditions (from the signed quotation), only where Settings has none yet
      const b = await getKV(cl, 'brand', DEFAULT_BRAND);
      if (!str(b.terms, 30000).trim() && CFG.terms) await setKV(cl, 'brand', Object.assign({}, b, { terms: str(CFG.terms, 30000).trim() }));
      // quotations accepted before the portal had terms: keep a copy of the standard terms with them
      const terms = str((await getKV(cl, 'brand', DEFAULT_BRAND)).terms, 30000).trim();
      if (terms) for (const c of await allProjects(cl)) {
        let changed = false; const q = c.quote;
        if (q.status === 'accepted') { if (q.acceptedBy) { if (!q.acceptedBy.terms) { q.acceptedBy.terms = terms; changed = true; } } else if (!q.terms) { q.terms = terms; changed = true; } }
        (c.renewals || []).forEach(r => { if (r.status === 'accepted' && r.acceptedBy && !r.acceptedBy.terms) { r.acceptedBy.terms = terms; changed = true; } });
        if (changed) await saveClient(cl, c);
      }
      await setKV(cl, 'migratedV8', true);
    }
    if (CFG.starters && !(await getKV(cl, 'migratedV7', false))) {
      // starter templates from the prototype; anything with the same name already in the app is left alone
      const team = await getKV(cl, 'team', []), now = new Date().toISOString(), id = p => p + hex(4);
      const st = await getKV(cl, 'stepTemplates', []), pt = await getKV(cl, 'prepTemplates', []), has = (l, n) => l.some(t => t.name.toLowerCase() === n.toLowerCase());
      (CFG.starters.stepTemplates || []).forEach(t => { if (has(st, t.name)) return; const s = L.toStages(t.steps, team); st.push({ id: id('t'), name: t.name, steps: L.stepsText(s, team), count: s.length, at: now, by: '', byName: 'Gioia' }); });
      (CFG.starters.prepTemplates || []).forEach(t => { if (has(pt, t.name)) return; pt.push({ id: id('pt'), name: t.name, tasks: t.tasks.map(k => ({ title: k.title, owner: k.owner, steps: k.steps ? L.stepsText(L.toStages(k.steps, team), team) : '' })), at: now, by: '', byName: 'Gioia' }); });
      await setKV(cl, 'stepTemplates', st); await setKV(cl, 'prepTemplates', pt); await setKV(cl, 'migratedV7', true);
    }
    if (!(await getKV(cl, 'liveTemplates', false))) {
      // ready-made catalogue services for TikTok live streams: a one-time media brief and the sessions themselves
      const cat = await getKV(cl, 'catalogue', []), steps = 'Client: Send the promotion for this session\nTeam: Confirm the streamer and the date\nTeam: Send the brief to the streamer\nTeam: Live stream day\nClient: Upload a screenshot of the sales figure (within 7 days)\nTeam: Record the hours, sales and Google review';
      const st = L.parseSteps(steps).map(z => z);
      if (!cat.some(z => z.id === 'livebrief')) cat.push({ id: 'livebrief', name: 'Media brief and live stream Q&A', price: 500, billing: 'once', note: 'One-time fee per brand.', visits: false, live: false, bullets: ['Media brief for the brand\'s live streams', 'Live stream Q&A preparation for the streamers'], prep: [], tasks: [['Media brief', 'gioia', true], ['Live stream Q&A', 'gioia', false]] });
      if (!cat.some(z => z.id === 'livesess')) cat.push({ id: 'livesess', name: 'Live stream sessions', price: 0, billing: 'once', note: 'Billed after each session, 7 days after the live stream.', visits: false, live: true, liveRate: 30, livePct: 25, bullets: ['TikTok live stream sessions, each with a live streamer and a model', 'Billed after each session: S$30 per hour plus 25% commission on sales', 'The model leaves a Google review after each session'], prep: [], tasks: [1, 2, 3, 4, 5].map(n => ['Live #' + n, 'gioia', false, st]) });
      await setKV(cl, 'catalogue', cat); await setKV(cl, 'liveTemplates', true);
    }
    if (!(await getKV(cl, 'migratedV6', false))) {
      // one team: vendors become ordinary team members (their company and payment details are kept)
      const team = await getKV(cl, 'team', []); team.forEach(m => { if (m.kind === 'vendor') { delete m.kind; m.admin = false; } }); await setKV(cl, 'team', team);
      await setKV(cl, 'migratedV6', true);
    }
    if (!(await getKV(cl, 'migratedV5', false))) {
      // invoices print payment details; start with Gioia's bank and PayNow details (editable in Settings)
      const b = await getKV(cl, 'brand', DEFAULT_BRAND);
      if (!b.pay && CFG.payDefault) await setKV(cl, 'brand', Object.assign({}, b, { pay: CFG.payDefault.pay, qr: CFG.payDefault.qr }));
      await setKV(cl, 'migratedV5', true);
    }
    if (!(await getKV(cl, 'migratedV4', false))) {
      for (const c of await allProjects(cl)) { if (c.quote.committed !== c.quote.months || !c.quote.renewed) { c.quote.committed = c.quote.months; c.quote.renewed = true; await saveClient(cl, c); } }
      await setKV(cl, 'migratedV4', true);
    }
    if (!(await getKV(cl, 'migratedV3', false))) {
      for (const a of await allAccounts(cl)) { a.noteLog = a.noteLog || []; if (a.notes) a.noteLog.push({ id: rid('n'), text: a.notes, by: '', byName: 'Earlier notes', at: '' }); delete a.notes; await saveAccount(cl, a); }
      await setKV(cl, 'migratedV3', true);
    }
    // The first admin always comes from ADMIN_EMAIL, so there is a way in on day one.
    const admin = str(CFG.adminEmail).toLowerCase();
    if (admin) {
      const team = await getKV(cl, 'team', []);
      if (!team.some(m => m.email === admin)) { team.push({ id: rid('m'), name: str(CFG.adminName) || 'Admin', email: admin, admin: true }); await setKV(cl, 'team', team); }
    }
  });
}

/* Version 2: a client account can hold several projects, and team fees are paid for work done. */
async function migrateV2(cl) {
  for (const c of await allProjects(cl)) {
    if (c.aid) continue;
    const a = makeAccount({ company: c.company, contact: c.contact, email: c.email, phone: c.phone, website: c.website, notes: c.notes || '' });
    await saveAccount(cl, a);
    c.aid = a.id; delete c.notes; c.prep = c.prep || 'closed';
    if (!c.name) c.name = String(c.quote.start || '').slice(0, 4) + ' ' + (CFG.firstProjectName || 'Digital Marketing Retainer');
    await saveClient(cl, c);
  }
  const fees = await getKV(cl, 'fees', []), payouts = await getKV(cl, 'payouts', []);
  fees.forEach(f => {
    if (f.kind) return;
    f.kind = f.item ? 'item' : 'month'; f.rule = 'prorata'; f.paid = f.status === 'paid' ? f.amount : 0;
    if (f.paid) payouts.push({ id: rid('p'), member: f.member, date: String(f.paidOn || '').slice(0, 10), lines: [{ feeId: f.id, amount: f.paid }], total: f.paid, note: 'Recorded before payouts' });
    delete f.status; delete f.payable; delete f.paidOn;
  });
  await setKV(cl, 'fees', fees); await setKV(cl, 'payouts', payouts);
  if (!(await getKV(cl, 'invFormat', ''))) await setKV(cl, 'invFormat', '{quote}-{nn}');
  await setKV(cl, 'migratedV2', true);
}

/* ---------- who is signed in ---------- */
async function identify(cl, email) {
  email = str(email).toLowerCase();
  if (!email) return null;
  const team = await getKV(cl, 'team', []);
  const m = team.find(x => x.email && x.email === email);
  if (m) return { role: m.admin ? 'admin' : 'team', vendor: !m.admin && VKINDS.includes(m.kind), id: m.id, name: m.name, key: 'm:' + m.id, email };
  const r = await cl.query("select v from accounts where lower(v->>'email')=$1 or exists (select 1 from jsonb_array_elements(coalesce(v->'contacts', '[]'::jsonb)) e where lower(e->>'email')=$1) limit 1", [email]);
  if (r.rows[0]) { const a = r.rows[0].v, xc = (a.contacts || []).find(z => z.email === email && String(a.email || '').toLowerCase() !== email), all = await projectsOf(cl, a.id), ps = [...all.filter(L.hasAccess), ...all.filter(z => !L.hasAccess(z) && L.shared(z))]; return { role: ps.length ? 'client' : 'pending', aid: a.id, cids: ps.map(c => c.id), cid: (ps[0] || {}).id || '', name: xc ? xc.name || email : a.contact || a.company, key: 'c:' + a.id + (xc ? ':' + email : ''), email }; }
  return { role: 'none', email };
}
async function buildState(cl, me) {
  const brand = await getKV(cl, 'brand', DEFAULT_BRAND);
  if (!me) return { me: null, googleReady: !!CFG.googleReady, devLogin: !!CFG.devLogin, brand: { mark: brand.mark, tagline: brand.tagline } };
  if (me.role === 'none' || me.role === 'pending') return { me: { role: me.role, email: me.email }, brand: { mark: brand.mark, tagline: brand.tagline } };
  const team = await getKV(cl, 'team', []);
  const seen = (await getKV(cl, 'seen', {}))[me.key] || '', read = (await getKV(cl, 'readMarks', {}))[me.key] || [], tours = (await getKV(cl, 'tours', {}))[me.key] || {};
  const staff = me.role !== 'client';
  const allFees = await getKV(cl, 'fees', []);
  let clients = staff ? await allProjects(cl) : (await projectsOf(cl, me.aid)).filter(z => me.cids.includes(z.id));
  if (me.role === 'team') clients = clients.filter(z => assignedTo(z, me.id, allFees));
  { const cat0 = await getKV(cl, 'catalogue', []), vis = visitSvc(cat0); clients.forEach(z => { z.hasVisits = hasVisits(z, vis); z.engSvcs = engageSvcs(z, cat0); if (z.kom || z.hasVisits || z.engSvcs.length) z.komBrands = komBrands(z, cat0); }); }
  clients.sort((a, b) => (a.company + a.name).localeCompare(b.company + b.name));
  let feed = (await cl.query(staff ? 'select v,cid from feed order by id desc limit 400' : 'select v,cid from feed where cid = any($1) order by id desc limit 400', staff ? [] : [clients.map(c => c.id)])).rows.map(r => Object.assign({ cid: r.cid }, r.v));
  let accounts = staff ? (await allAccounts(cl)).filter(a => me.role === 'admin' || clients.some(z => z.aid === a.id)) : [await getAccount(cl, me.aid)].filter(Boolean).map(a => Object.assign({}, a, { notes: '', noteLog: [] }));
  let fees = await getKV(cl, 'fees', []), payouts = await getKV(cl, 'payouts', []);
  if (me.vendor) accounts = accounts.map(a => ({ id: a.id, company: a.company, contact: a.contact, noteLog: [] }));
  if (me.role === 'team') { const ok = clients.map(z => z.id); feed = feed.filter(e => ok.includes(e.cid) || e.priv === me.id); fees = fees.filter(f => f.member === me.id).map(f => Object.assign({}, f, { base: 0, pct: 0 })); payouts = payouts.filter(p => p.member === me.id); feed = feed.filter(e => e.priv ? e.priv === me.id : e.by === me.key || (e.to || []).includes(me.id)); }
  if (me.role === 'client') { fees = []; payouts = []; }
  // KOMs: the team sees the directory (admins also the private notes, children and address); a client sees only the KOMs on their shortlists
  let koms = await getKV(cl, 'koms', []);
  if (me.vendor) koms = [];
  else if (me.role === 'team') { const on = new Set(clients.flatMap(c => ((c.kom || {}).list || []).map(z => z.kid))); koms = koms.filter(k => on.has(k.id)).map(k => { const o = Object.assign({}, k); ['kids', 'address', 'notes', 'fits', 'joined', 'black'].forEach(f => delete o[f]); return o; }); }
  else if (me.role === 'client') { const on = new Set(clients.flatMap(c => ((c.kom || {}).list || []).map(z => z.kid))); koms = koms.filter(k => on.has(k.id)).map(k => ({ id: k.id, name: k.name, ig: k.ig || '', tiktok: k.tiktok || '', followers: k.followers || '', collab: k.collab || '' }));
    clients.forEach(c => { if (c.kom) { delete c.kom.fee; delete c.kom.mgrFee; Object.values(c.kom.eng || {}).forEach(g => { delete g.amount; delete g.pay; delete g.note; if (g.reel) { delete g.reel.feeId; if (g.reel.thread) g.reel.thread = g.reel.thread.filter(m => m.kind !== 'internal'); } }); } (c.events || []).forEach(e => { delete e.sent; }); }); }
  const funds = me.role === 'admin' ? await getKV(cl, 'funds', { open: {}, tx: [] }) : null;
  const bizexp = me.role === 'admin' ? await getKV(cl, 'bizexp', []) : [], tiers = me.role === 'admin' ? await getKV(cl, 'tiers', DEFAULT_TIERS) : [];
  let bills = staff ? await getKV(cl, 'bills', []) : []; if (me.role !== 'admin') bills = bills.filter(b => b.member === me.id);
  const meRec = staff ? team.find(m => m.id === me.id) : null;
  if (me.role !== 'admin') clients.forEach(c => { c.tasks.forEach(t => { delete t.value; }); c.expenses = []; c.trash = []; });
  if (me.role === 'client') clients.forEach(c => c.tasks.forEach(t => { t.comments = t.comments.filter(m => !m.internal); }));
  // leads from ads: admins and the client's own people see the list; the team does not
  for (const c of clients) { if (c.leadsSheet && (me.role === 'admin' || me.role === 'client')) c.leads = await getKV(cl, 'leads:' + c.id, { rows: [] }); if (me.role !== 'admin' && c.leadsSheet) c.leadsSheet = { linked: true }; if (me.role !== 'admin' && me.role !== 'client') { delete c.leadStat; delete c.leadNotes; delete c.leadLog; } }
  // monthly reports: clients see only the months that have been shared with them
  if (me.role === 'client') clients.forEach(c => { ['reports', 'adReports'].forEach(key => { const r = {}; Object.keys(c[key] || {}).forEach(k => { if (c[key][k].pub) r[k] = c[key][k]; }); c[key] = r; }); });
  // live stream sessions: the streamer's rate stays with admins, and a session invoice reaches the client on its date (7 days after the session)
  if (me.role !== 'admin') clients.forEach(c => c.tasks.forEach(t => { if (t.live) { ['rate', 'fee', 'fee2', 'srate', 'spct', 'lpct'].forEach(k => delete t.live[k]); } }));
  if (me.role === 'client') { const td = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); clients.forEach(c => { c.adhoc = c.adhoc.filter(a => !(a.live && a.status === 'pending' && a.date > td)); c.tasks.forEach(t => { if (t.live) delete t.live.bill; }); }); }
  if (me.vendor) clients.forEach(c => { c.tasks = c.tasks.filter(t => mineTask(t, me.id)); const keep = new Set(c.tasks.flatMap(t => (t.files || []).map(L.fkey))); c.files = c.files.filter(f => keep.has(L.fkey(f))); c.email = ''; c.phone = ''; });
  if (me.role === 'team') {
    // Team members never receive prices, so they cannot be read from the browser either.
    clients.forEach(c => { c.quote.discount = 0; c.quote.discounts = []; L.renewals(c).forEach(r => { r.discounts = []; r.lines.forEach(s => { s.price = 0; }); }); [...c.quote.lines, ...c.extra].forEach(s => { s.price = 0; }); c.adhoc.forEach(a => { a.amount = 0; if (a.s) a.s.price = 0; }); });
    feed = feed.filter(e => !e.fin);
  }
  if (me.role === 'client') feed = feed.filter(e => !e.internal);
  if (me.role === 'admin') feed = feed.filter(e => !e.rem || e.priv === me.id);
  // profile photos: the one a person uploaded, else their Google photo, unless they turned photos off
  const pics = await getKV(cl, 'pics', {}), picOf = e => { const p = pics[String(e || '').toLowerCase()]; return !p || p.off ? '' : p.custom || p.google || ''; };
  const myPic = pics[String(me.email || '').toLowerCase()] || {}, mpic = m => (m.email && picOf(m.email)) || picOf('m:' + m.id);
  const logos = await getKV(cl, 'logos', {});
  clients.forEach(c => { c.pic = picOf(c.email); c.logo = logos[c.aid] || ''; });
  accounts.forEach(a => { a.logo = logos[a.id] || ''; });
  return {
    me: Object.assign({ role: me.role, id: me.id || '', aid: me.aid || '', cid: me.cid || '', name: me.name, key: me.key, email: me.email, pic: picOf(me.email), picMode: myPic.off ? 'off' : myPic.custom ? 'custom' : 'google', hasGoogle: !!myPic.google }, me.vendor ? { vendor: true } : {}), brand, seen, read, tours, clients, accounts, feed, payouts, bills, bizexp, funds, tiers, koms, komMsgs: staff && !me.vendor ? await getKV(cl, 'komMsgs', {}) : {}, myBank: meRec && meRec.bank || null, myPay: meRec && me.role !== 'admin' ? meRec.pay || '' : '',
    team: staff ? (me.role === 'admin' ? team.map(m => Object.assign({}, m, { pic: mpic(m) })) : team.map(m => ({ id: m.id, name: m.name, pic: mpic(m) }))) : team.map(m => ({ id: m.id, name: m.name, pic: mpic(m) })),
    catalogue: me.role === 'admin' ? await getKV(cl, 'catalogue', []) : [],
    fees, nextQuote: me.role === 'admin' ? await getKV(cl, 'nextQuote', 1001) : 0, invFormat: me.role === 'admin' ? await getKV(cl, 'invFormat', '{quote}-{nn}') : '', appUrl: CFG.appUrl || '', emailOn: !(await getKV(cl, 'emailOff', {}))[me.role === 'client' ? (me.key || 'c:' + me.aid) : 'm:' + me.id],
    google: me.role === 'admin' ? { sa: (CFG.drive && CFG.drive.account) || '', mail: !!(CFG.mailer && CFG.mailer.mailReady), drive: !!(CFG.drive && CFG.drive.driveReady), from: CFG.emailFrom || '', sim: !!(CFG.mailer && CFG.mailer.sim), log: (await getKV(cl, 'mailLog', [])).slice(0, 60), backup: await getKV(cl, 'lastBackup', null), remindOn: !(await getKV(cl, 'remindersOff', false)), remindCfg: await remindCfg(cl), remindLast: await getKV(cl, 'lastRemindInfo', null) } : null,
    templates: staff && !me.vendor ? await getKV(cl, 'stepTemplates', []) : [], prepTemplates: staff && !me.vendor ? await getKV(cl, 'prepTemplates', []) : [], uploads: !!(CFG.drive && CFG.drive.driveReady), email: !!(CFG.mailer && CFG.mailer.mailReady)
  };
}

/* ---------- project import: a plan Claude drafts, previewed before anything is created ---------- */
const lc = v => str(v, 200).toLowerCase();
const monthList = (spec, s, c) => {
  if (s.adhoc || s.billing === 'general') return [0];
  if (s.billing !== 'monthly') return [1];
  const all = Array.from({ length: c.quote.months }, (_, i) => i + 1);
  if (spec === undefined || spec === null || spec === 'all') return all;
  const arr = (Array.isArray(spec) ? spec : [spec]).map(int).filter(m => m >= 1 && m <= c.quote.months);
  if (!arr.length) refuse('Month ' + JSON.stringify(spec) + ' is outside the ' + c.quote.months + '-month term.');
  return [...new Set(arr)];
};
function dueFor(pt, c, m) {
  if (pt.due) { const d = str(pt.due, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) refuse('Due date "' + pt.due + '" must look like 2026-12-15.'); return d; }
  if (pt.dueDay && m) { const x = L.ym(c, m), last = new Date(x.y, x.mo + 1, 0).getDate(), day = Math.min(last, Math.max(1, int(pt.dueDay))); return x.y + '-' + L.pad(x.mo + 1) + '-' + L.pad(day); }
  return '';
}
async function applyPlan(x, plan, dry) {
  plan = plan && typeof plan === 'object' ? plan : refuse('The plan is empty.');
  const out = { warnings: [], tasks: [], fees: [] };
  const person = name => { const n = lc(name); if (!n) return null; return x.team.find(m => lc(m.name) === n || m.email === n || lc(m.name).split(' ')[0] === n) || refuse('There is no team member called "' + name + '". The team is: ' + x.team.map(m => m.name).join(', ') + '.'); };
  const k = plan.client || refuse('The plan needs a "client".');
  let c, isNew = false, acct = null, next = await getKV(x.cl, 'nextQuote', 1001);
  if (k.existing) {
    const accts = await allAccounts(x.cl);
    acct = accts.find(v => lc(v.company) === lc(k.existing)) || refuse('There is no client called "' + k.existing + '". Clients: ' + accts.map(v => v.company).join(', ') + '.');
    const ps = await projectsOf(x.cl, acct.id);
    if (k.project && !k.newProject) c = ps.find(v => lc(v.name) === lc(k.project)) || refuse(acct.company + ' has no project called "' + k.project + '". Projects: ' + ps.map(v => v.name).join(', ') + '. Use "newProject": true to start one.');
    else if (k.newProject) { c = syncAccount(makeClient({ name: str(k.project) || 'New project' }, next), acct); isNew = true; }
    else if (ps.length === 1) c = ps[0];
    else refuse(acct.company + ' has ' + ps.length + ' projects. Name one with "project": ' + ps.map(v => '"' + v.name + '"').join(', ') + '.');
  } else {
    const company = str(k.company) || refuse('The client needs a "company" name, or use "existing" to add to a current client.');
    acct = makeAccount({ company, contact: str(k.contact), email: str(k.email).toLowerCase(), phone: str(k.phone), website: str(k.website), noteLog: str(k.notes, 5000) ? [{ id: rid('n'), text: str(k.notes, 5000), by: x.me.id, byName: x.me.name, at: x.now }] : [] });
    c = syncAccount(makeClient({ name: str(k.project) || 'New project' }, next), acct); isNew = true;
  }
  const q = plan.quotation;
  if (q) {
    if (c.quote.status === 'accepted') refuse(c.company + ' already has an accepted quotation. Leave "quotation" out of the plan to add tasks and fees to it.');
    const lines = (Array.isArray(q.lines) ? q.lines : []).map((ln, i) => {
      let s;
      if (ln.service) { const base = x.catalogue.find(z => z.id === ln.service || lc(z.name) === lc(ln.service) || lc(L.short(z)) === lc(ln.service)) || refuse('There is no service "' + ln.service + '" in the catalogue. Services: ' + x.catalogue.map(z => z.id + ' (' + L.short(z) + ')').join(', ') + '.'); s = L.clone(base); }
      else { s = { id: 'p' + hex(3) + i, name: str(ln.name, 120) || refuse('Each custom line needs a "name".'), price: 0, billing: 'monthly', note: '', bullets: [], tasks: [] }; }
      if (ln.name) s.name = str(ln.name, 120);
      if (ln.price !== undefined) s.price = Math.max(0, int(ln.price));
      if (ln.billing) s.billing = ln.billing === 'once' ? 'once' : 'monthly';
      if (Array.isArray(ln.bullets)) s.bullets = ln.bullets.map(b => str(b)).filter(Boolean).slice(0, 12);
      if (ln.note !== undefined) s.note = str(ln.note);
      if (ln.templateTasks === false) s.tasks = [];
      return s;
    });
    if (!lines.length) refuse('The quotation needs at least one line.');
    const ids = new Set(); lines.forEach(s => { if (ids.has(s.id)) refuse('"' + L.short(s) + '" appears twice in the quotation.'); ids.add(s.id); });
    Object.assign(c.quote, { lines, date: today() });
    if (q.start) { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(q.start)) refuse('Quotation "start" must look like 2026-12.'); c.quote.start = q.start; }
    c.quote.months = Math.min(24, Math.max(1, int(q.months) || c.quote.months)); c.quote.committed = Math.min(c.quote.months, Math.max(1, int(q.committed) || c.quote.months)); c.quote.discount = Math.max(0, int(q.discount));
    const st = q.status || 'draft'; if (!['draft', 'sent', 'accepted'].includes(st)) refuse('Quotation "status" must be draft, sent or accepted.');
    if (st === 'sent') c.quote.status = 'sent';
    if (st === 'accepted') { L.acceptQuote(c, x.invFormat); c.quote.acceptedAt = x.now; }
    out.quote = { no: c.quote.no, status: c.quote.status, start: L.mName(c, 1), end: L.mName(c, c.quote.months), months: c.quote.months, committed: c.quote.committed, discount: c.quote.discount, lines: lines.map(s => ({ name: s.name, billing: s.billing, price: s.price, templateTasks: s.tasks.length })), month1: L.invTotal(c, 1), month2: c.quote.months > 1 ? L.invTotal(c, 2) : 0, invoices: c.invoices.length };
  }
  for (const m of Array.isArray(plan.paid) ? plan.paid : []) { const i = L.inv(c, int(m)) || refuse('Can\'t mark month ' + m + ' as paid: ' + (c.invoices.length ? 'there is no such invoice.' : 'the quotation is not accepted.')); i.status = 'paid'; }
  const findWs = name => { if (lc(name) === 'general') return ensureGeneral(c); const list = [...c.quote.lines, ...c.extra]; return list.find(s => s.id === name || lc(s.name) === lc(name) || lc(L.short(s)) === lc(name)) || refuse('"' + name + '" is not one of ' + c.company + '\'s deliverables: ' + list.map(s => L.short(s)).join(', ') + ', or "general".'); };
  const untouched = t => ['todo', 'cdraft'].includes(t.status) && !t.comments.length && !t.files.length && (t.history || []).length === 0 && !(t.stage > 0);
  for (const r of Array.isArray(plan.replaceTemplateTasks) ? plan.replaceTemplateTasks : []) {
    const s = findWs(r.service || r), months = monthList(r.months, s, c), before = c.tasks.length;
    c.tasks = c.tasks.filter(t => !(t.svc === s.id && months.includes(t.m) && untouched(t)));
    out.warnings.push('Removed ' + (before - c.tasks.length) + ' untouched template tasks from ' + L.short(s) + '. Tasks with progress were kept.');
  }
  let n = 0;
  for (const pt of Array.isArray(plan.tasks) ? plan.tasks : []) {
    const s = findWs(pt.service || 'general'), months = monthList(pt.month !== undefined ? pt.month : pt.months, s, c), title = str(pt.title, 160) || refuse('Every task needs a "title".');
    const steps = L.toStages(Array.isArray(pt.steps) ? pt.steps.join('\n') : str(pt.steps, 4000)), owner = steps.length ? 'gioia' : pt.owner === 'client' ? 'client' : 'gioia';
    const who = owner === 'gioia' ? person(pt.assignee) : null;
    for (const m of months) {
      const t = L.newTask(c.id + '-i' + hex(4), s.id, m, [title, owner, owner === 'gioia' && !steps.length && pt.approve !== false, steps], s.adhoc || '');
      Object.assign(t, { desc: str(pt.desc, 3000), assignee: who ? who.id : '', due: dueFor(pt, c, m) }); hist(x, t, 'Created from a project plan'); c.tasks.push(t); n++;
    }
    out.tasks.push({ ws: L.short(s), title, months: months.length, when: s.billing === 'monthly' && !s.adhoc ? (months.length === c.quote.months ? 'every month' : months.map(m => L.mName(c, m)).join(', ')) : '', owner: owner === 'client' ? 'Client' : who ? who.name : 'Unassigned', steps: steps.length, due: pt.due || (pt.dueDay ? 'day ' + int(pt.dueDay) + ' of the month' : '') });
  }
  const fees = [];
  for (const pf of Array.isArray(plan.fees) ? plan.fees : []) {
    const m = person(pf.member) || refuse('Every fee needs a "member".'), custom = !!pf.item, s = custom ? null : findWs(pf.service || refuse('Every fee needs a "service" or an "item".'));
    const months = custom ? [0] : monthList(pf.month !== undefined ? pf.month : pf.months, s, c);
    const pct = !custom && pf.percent !== undefined ? Math.min(100, Math.max(0, Number(pf.percent) || 0)) : 0, base = s ? L.feeBase(c, s) : 0;
    const amount = pct ? Math.round(base * pct / 100) : Math.floor(Number(pf.amount) || 0);
    if (!(amount > 0)) refuse('The fee for ' + m.name + ' on ' + (custom ? pf.item : L.short(s)) + ' works out to $0. Give an "amount" or a "percent" of a priced service.');
    months.forEach(mm => fees.push({ id: rid('f'), kind: custom ? 'item' : 'month', rule: pf.rule === 'all' ? 'all' : 'prorata', member: m.id, cid: c.id, svc: custom ? '' : s.id, item: custom ? str(pf.item, 120) : '', m: mm, amount, pct, base: pct ? base : 0, note: str(pf.note, 300), paid: 0, created: x.now }));
    out.fees.push({ member: m.name, label: custom ? str(pf.item, 120) : L.short(s), each: amount, months: months.length, pct, total: amount * months.length });
  }
  const months = c.quote.renewed ? c.quote.months : c.quote.committed;
  const value = c.quote.lines.reduce((a, s) => a + s.price * (s.billing === 'once' ? 1 : months), 0) - (c.quote.discount && c.quote.lines.some(s => s.billing === 'monthly') ? c.quote.discount * Math.max(0, months - 1) : 0);
  const feeTotal = fees.reduce((a, f) => a + f.amount, 0) + x.fees.filter(f => f.cid === c.id).reduce((a, f) => a + f.amount, 0);
  Object.assign(out, { client: { company: c.company, project: c.name, contact: c.contact, email: c.email, isNew }, newTasks: n, costing: { value, fees: feeTotal, margin: value - feeTotal, months } });
  if (!dry) {
    if (isNew) await setKV(x.cl, 'nextQuote', next + 1);
    if (!k.existing) await saveAccount(x.cl, acct);
    x.c = c; fees.forEach(f => x.fees.push(f)); if (fees.length) x.save.fees = true;
    fees.forEach(f => x.log('Assigned you a fee of ' + L.money(f.amount) + ' for ' + (f.item || L.short(L.ql(c, f.svc))) + (f.m ? ', ' + L.mName(c, f.m) : ''), { internal: true, priv: f.member, cid: c.id }));
    x.log((isNew ? 'Project created for ' : 'Project plan added to ') + c.company + ': ' + n + ' tasks' + (fees.length ? ', ' + fees.length + ' team fees' : '') + (out.quote ? ', quotation ' + out.quote.no + ' (' + L.STATUS[c.quote.status] + ')' : ''), { internal: true });
    out.cid = c.id;
  }
  return out;
}

/* ---------- actions ---------- */
const ADMIN = ['admin'], STAFF = ['admin', 'team'], ALL = ['admin', 'team', 'client'];
const task = (x, id) => x.c.tasks.find(t => t.id === id) || refuse('That task no longer exists.');
const openTask = (x, id) => { const t = task(x, id); if (!L.taskOpen(x.c, t)) refuse('That task is locked until its invoice is paid.'); return t; };
function ensurePrep(c) { if (!c.extra.find(s => s.id === 'prep')) c.extra.unshift({ id: 'prep', name: 'Preparation', billing: 'prep', price: 0, note: '', bullets: ['Set-up work before the first month starts'], tasks: [] }); return c.extra.find(s => s.id === 'prep'); }
/* amount of a fee already on an invoice that is waiting to be paid */
const billedOpen = (bills, feeId) => bills.filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).reduce((a, b) => a + b.lines.filter(l => l.feeId === feeId).reduce((s, l) => s + l.amount, 0), 0);
/* Expense claims. "Paid by" on an expense is the business (Gioia, The Ladies Cue, The Babies Cue) or a team member.
   When a team member paid it themselves, the expense gets a linked claim: a one-off item in their Fees & payouts (reimb + exp),
   which they tick in Create invoice, and which is marked paid back when that invoice (or a payout) is paid.
   The cost is the expense itself: the claim is a repayment, never a second cost (the P&L leaves claims out). */
const BIZ_PAYERS = ['Gioia', 'The Ladies Cue', 'The Babies Cue'];
function paidByOf(x, p, e) {
  // older screens send only the name: keep the member link if the name has not changed
  const id = p.payer !== undefined ? str(p.payer, 40) : e && e.payer && str(p.paidBy, 80) === e.paidBy ? e.payer : '';
  if (id) { const m = x.team.find(z => z.id === id) || refuse('That team member is no longer on the team. Choose who paid again.'); return { paidBy: m.name, payer: m.id }; }
  return { paidBy: str(p.paidBy, 80) || 'Gioia', payer: '' };
}
const claimItem = e => 'Expense claim · ' + e.name + ' · ' + (+e.date.slice(8, 10)) + ' ' + L.MONTHS[+e.date.slice(5, 7) - 1].slice(0, 3) + ' ' + e.date.slice(0, 4);
// keeps the expense's claim in step with it; sets x.claimId to the claim's fee id, or '' when nobody needs paying back
async function syncClaim(x, e, cid, fund) {
  const f = e.claim ? x.fees.find(z => z.id === e.claim) : null, m = e.payer ? x.team.find(z => z.id === e.payer) : null;
  const billed = f ? billedOpen(await getKV(x.cl, 'bills', []), f.id) : 0, locked = !!f && ((f.paid || 0) > 0 || billed > 0), who = f && (x.team.find(z => z.id === f.member) || {}).name || 'them';
  x.claimId = '';
  if (!m) {
    if (!f) return;
    if (locked) refuse((f.paid ? 'This expense has already been paid back to ' + who : 'This expense is on an invoice ' + who + ' sent') + ', so it must stay paid by ' + who + '.');
    x.fees = x.fees.filter(z => z !== f); x.save.fees = true; return;
  }
  const rec = { member: m.id, cid: cid || '', amount: e.amount, item: claimItem(e), acc: e.date.slice(0, 7), xid: e.id, fund: fund || '' };
  if (f) {
    if (locked && f.member !== m.id) refuse('This expense has already been ' + (f.paid ? 'paid back to ' : 'put on an invoice by ') + who + ', so it must stay paid by ' + who + '.');
    if (locked && f.amount !== e.amount) refuse('This expense has already been ' + (f.paid ? 'paid back to ' : 'put on an invoice by ') + who + ', so its amount cannot change.');
    Object.assign(f, rec); x.save.fees = true; x.claimId = f.id; return;
  }
  const n = Object.assign({ id: rid('f'), kind: 'item', reimb: true, exp: true, svc: '', m: 0, taskId: '', stage: null, rule: 'all', pct: 0, base: 0, note: '', paid: 0, notified: 0, created: x.now }, rec);
  x.fees.push(n); x.save.fees = true; x.claimId = n.id;
  x.log('Added an expense you paid, ' + e.name + ' (' + L.money(e.amount) + '), to your Fees & payouts. Add it to your next invoice to be paid back', { internal: true, priv: m.id, cid: cid || '' });
}
// an expense that is removed takes its claim with it, unless the claim is paid or on an invoice
async function dropClaim(x, e) {
  const f = e.claim && x.fees.find(z => z.id === e.claim); if (!f) return;
  const who = (x.team.find(z => z.id === f.member) || {}).name || 'them';
  if ((f.paid || 0) > 0) refuse('This expense has already been paid back to ' + who + ', so it cannot be removed.');
  if (billedOpen(await getKV(x.cl, 'bills', []), f.id) > 0) refuse('This expense is on an invoice ' + who + ' sent. Query or pay that invoice first.');
  x.fees = x.fees.filter(z => z !== f); x.save.fees = true;
}
const member = (x, id) => (x.team.find(m => m.id === id) || refuse('That team member no longer exists.'));
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
const komHandle = v => { let s = String(v || '').trim().toLowerCase().replace(/\?.*$/, '').replace(/^https?:\/\//, '').replace(/^(www\.)?(instagram|tiktok)\.com\//, '').replace(/^@+/, ''); s = s.split('/')[0].split(/\s/)[0]; return /^n\.?a\.?$/.test(s) ? '' : s.slice(0, 60); };
const komOf = c => { const k = Object.assign({ limit: 0, share: '', reelDays: 7, rounds: 2, postDays: 3, brief: '', tags: '', shoot: '', manager: '', outlets: [], pay: 'free', fee: 0, mgrFee: 0, onsite: 0 }, c.kom || {}); k.list = k.list || []; k.eng = k.eng || {}; k.brands = k.brands || {}; k.engage = Object.assign({ min: 30, goals: {}, reels: [] }, k.engage || {}); return k; };
// each brand is a service on the project ticked Includes visits; a KOM's reel and pay are kept per brand
const komBrands = (c, cat) => { const vis = visitSvc(cat); return [...((c.quote || {}).lines || []), ...(c.extra || [])].filter(l => l.visits || vis.has(l.id) || vis.has(String(l.id).replace(/-x\d+$/, ''))).map(l => ({ id: l.id, name: l.name })); };
const ekey = (kid, svc) => svc ? svc + ':' + kid : kid;
// who does each step of a KOM visit: the admin assigns a team member per step; otherwise it is the visit's on-site manager
const KSTEPS = ['arrange', 'remind', 'visit', 'reel', 'ins'];
const stepOwner = (c, e, step) => ((c.kom || {}).steps || {})[step] || e.manager || (c.kom || {}).manager || e.attendee || '';
// engagement goals are per brand: the project's KOM brands, or (engagement on its own) the engagement service itself
const engBrands = (c, cat) => { const kb = komBrands(c, cat); return kb.length ? kb : engageSvcs(c, cat).map(id => ({ id, name: c.company })); };
// the onsite manager's fee for a filming visit: one fee per visit (each treatment), so two visits on the same day pay two fees
const brandShort = n => String(n || '').replace(/\s+KOMs?\b.*$/i, '');
// visits per KOM (Campaign rules): a booking past the package needs an admin, who sees a warning and books it anyway
const visitLimit = (x, c, kid, svc, skip, over) => {
  if (!kid || !svc || !c.kom) return; const r = L.kVisitRule(c, svc); if (!r.visits) return;
  const used = L.kVisitsUsed(c, kid, svc, skip); if (used < r.visits) return;
  const who = (c.events || []).find(e => e.kid === kid) || {}, b = brandShort((komBrands(c, x.catalogue).find(z => z.id === svc) || {}).name) || 'this brand';
  const msg = (who.kom || 'This KOM') + ' has already had her ' + r.visits + ' ' + b + ' visit' + (r.visits === 1 ? '' : 's') + ' in the package.';
  if (x.me.role === 'admin') { if (over) return true; refuse(msg + ' Book it anyway to add an extra visit.'); }
  refuse(msg + (x.staff ? ' Only an admin can book an extra visit.' : ' Gioia will check this with you.'));
};
// this visit's fee: tagged with the visit's id; older fees (one per KOM per day, before this) belong to the first brand they were made for
const visitFee = (x, c, e) => { const pre = e.kid + ':' + e.date + ':', brand = brandShort((komBrands(c, x.catalogue).find(b => b.id === e.svc) || {}).name);
  return x.fees.find(z => z.cid === c.id && z.ev === e.id) || x.fees.find(z => z.cid === c.id && !z.ev && z.visitKey && z.visitKey.startsWith(pre) && (!(z.brands || []).length || !brand || z.brands[0] === brand)); };
const mgrFeeFor = (x, c, e) => {
  const k = komOf(c), fee = e.mgrFee != null ? +e.mgrFee : k.mgrFee; if (!(fee > 0) || e.film === false || !e.manager || !e.kid || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return;
  const m = x.team.find(z => z.id === e.manager); if (!m) return;
  const key = e.kid + ':' + e.date + ':' + e.manager, brand = brandShort((komBrands(c, x.catalogue).find(b => b.id === e.svc) || {}).name);
  const label = (bs => 'On-site manager · ' + e.kom + (bs.length ? ' · ' + bs.join(' + ') : '') + (e.treatment ? ' · ' + e.treatment : '') + ' · ' + (+e.date.slice(8, 10)) + ' ' + L.MONTHS[+e.date.slice(5, 7) - 1].slice(0, 3));
  let f = visitFee(x, c, e);
  if (f) { if (!f.ev) { f.ev = e.id; x.save.fees = true; } return; }
  f = { id: rid('f'), kind: 'item', member: m.id, cid: c.id, svc: '', m: 0, taskId: '', stage: null, item: label(brand ? [brand] : []), note: 'On-site manager fee', amount: fee, rule: 'all', pct: 0, base: 0, paid: 0, notified: 0, created: x.now, acc: e.date.slice(0, 7), visitKey: key, ev: e.id, brands: brand ? [brand] : [] };
  x.fees.push(f); x.save.fees = true; x.log('Fee of ' + L.money(fee) + ' to pay ' + m.name + ' for managing ' + e.kom + '\'s visit (in Fees & payouts)', { internal: true, fin: true });
};
// the KOM journey's starting steps; each campaign can change them, and so can each appointment or content item
// calendar invites for a booked KOM visit: one email with an iCalendar invite to the KOM, the on-site manager (filming visits), the client (the brand's people) and Gioia's projects inbox.
const INVITE_CC = 'projects@gioia.asia';
// Changing the date, time, outlet or manager sends the update; cancelling or removing the visit sends the cancellation.
const icsEsc = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsFold = l => { const out = []; let r = l; while (r.length > 74) { out.push(r.slice(0, 74)); r = ' ' + r.slice(74); } out.push(r); return out.join('\r\n'); };
const icsUtc = (d, t, addMin) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = (t || '10:00').split(':').map(Number); return new Date(Date.UTC(y, m - 1, dd, h - 8, mi + (addMin || 0))).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; };
const minsBetween = (a, b) => { const f = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; }; return f(b) - f(a); };
async function buildInvite(x, c, e, kind) { // kind: 'new' | 'update' | 'cancel'; returns { mail, to } or { missing }
  const dir = await getKV(x.cl, 'koms', []), kd = dir.find(z => z.id === e.kid) || {}, k = komOf(c), film = e.film !== false;
  const mgr = film ? x.team.find(z => z.id === (e.manager || k.manager)) : null, admins = x.team.filter(z => z.admin && z.email);
  // the client: the people who look after this visit's brand (Details → Brands, with brand emails on); otherwise every client contact
  const cAll = (c.email ? [{ name: c.contact || c.company, em: c.email }] : []).concat((c.contacts || []).filter(z => z.email && z.mail !== false).map(z => ({ name: z.name || c.company, em: z.email })));
  const bKey = e.svc ? L.svcBrand(c, e.svc) : '', own = bKey ? L.brandOwners(c, bKey).filter(z => z.brandMail).map(z => String(z.email).toLowerCase()) : [], cPick = cAll.filter(w => own.includes(String(w.em).toLowerCase())), clientTo = cPick.length ? cPick : cAll;
  const brand = brandShort((komBrands(c, x.catalogue).find(b => b.id === e.svc) || {}).name) || c.company;
  const ppl = [], add = (name, em) => { em = String(em || '').trim().toLowerCase(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) && !ppl.some(z => z.em === em)) ppl.push({ name, em }); };
  add(kd.name || e.kom, kd.email); if (mgr) add(mgr.name, mgr.email); clientTo.forEach(w => add(w.name, w.em)); add('Gioia Projects', INVITE_CC);
  const missing = [...(kd.email ? [] : [(kd.name || e.kom) + ' (no email in the KOM directory)']), ...(mgr && !mgr.email ? [mgr.name + ' (no email on the Team page)'] : [])];
  if (!ppl.length) return { missing };
  const inv = e.invite || { seq: -1 }, seq = kind === 'new' && !e.invite ? 0 : (inv.seq || 0) + 1, len = e.end && minsBetween(e.time, e.end) > 0 ? minsBetween(e.time, e.end) : 60;
  const title = brand + ' appointment (' + (kd.name || e.kom) + ')', where = e.outlet || '';
  const desc = ['Hi ' + String(kd.name || e.kom).split(' ')[0] + ', your ' + brand + ' appointment is ' + (kind === 'cancel' ? 'cancelled' : 'confirmed') + '.', e.treatment ? 'Treatment: ' + e.treatment : '', where ? 'Outlet: ' + where : '', mgr ? 'On-site manager: ' + mgr.name + (mgr.phone ? ' (' + mgr.phone + ')' : '') : '', e.note ? e.note : ''].filter(Boolean).join('\n');
  const org = CFG.emailFrom || INVITE_CC, now = new Date(x.now).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ics = ['BEGIN:VCALENDAR', 'PRODID:-//Gioia//Client Desk//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:' + (kind === 'cancel' ? 'CANCEL' : 'REQUEST'), 'BEGIN:VEVENT',
    'UID:visit-' + e.id + '@gioia.sg', 'SEQUENCE:' + seq, 'DTSTAMP:' + now, 'DTSTART:' + icsUtc(e.date, e.time), 'DTEND:' + icsUtc(e.date, e.time, len),
    'SUMMARY:' + icsEsc(title), 'LOCATION:' + icsEsc(where), 'DESCRIPTION:' + icsEsc(desc), 'ORGANIZER;CN=' + icsEsc('Gioia') + ':mailto:' + org,
    ...ppl.map(z => 'ATTENDEE;CN=' + icsEsc(z.name) + ';ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:' + z.em),
    'STATUS:' + (kind === 'cancel' ? 'CANCELLED' : 'CONFIRMED'), ...(kind === 'cancel' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(title), 'TRIGGER:-P1D', 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR'].map(icsFold).join('\r\n');
  const when = L.MONTHS[+e.date.slice(5, 7) - 1].slice(0, 3), h = +e.time.slice(0, 2), mm = e.time.slice(3), dl = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(e.date + 'T00:00:00Z').getUTCDay()] + ' ' + (+e.date.slice(8, 10)) + ' ' + when + ', ' + ((h % 12) || 12) + (mm !== '00' ? ':' + mm : '') + (h < 12 ? 'am' : 'pm');
  const head = { new: 'Invitation', update: 'Updated invitation', cancel: 'Cancelled' }[kind];
  e.invite = { seq, to: ppl.map(z => z.em), at: x.now, by: x.me.name }; if (kind === 'cancel') e.invite.cancelled = true;
  return { to: ppl.map(z => z.em), missing, mail: { to: ppl.map(z => z.em).join(', '), key: 'inv:' + e.id, name: '', external: true, force: true, subject: head + ': ' + title + ' @ ' + dl,
    lines: [kind === 'cancel' ? 'This appointment has been cancelled.' : kind === 'update' ? 'This appointment has changed. The invite in your calendar is updated.' : 'You are invited to this appointment. It will appear in your calendar.', { html: '<div style="background:#f7f3ea;border-radius:12px;padding:14px 16px;margin:0 0 16px"><div style="font:700 16px Georgia,serif;margin:0 0 6px">' + escH(title) + '</div><div style="font-size:14px;line-height:1.6">' + escH(dl) + (where ? '<br>' + escH(where) : '') + (e.treatment ? '<br>' + escH(e.treatment) : '') + (mgr ? '<br>On-site manager: ' + escH(mgr.name) : '') + '</div></div>', text: title + '\n' + dl + (where ? '\n' + where : '') + (e.treatment ? '\n' + e.treatment : '') }],
    ics: { method: kind === 'cancel' ? 'CANCEL' : 'REQUEST', data: ics } },
    gev: { summary: title, location: where, description: desc, start: { dateTime: e.date + 'T' + e.time + ':00', timeZone: 'Asia/Singapore' }, end: { dateTime: new Date(Date.parse(e.date + 'T' + e.time + ':00Z') + len * 60000).toISOString().slice(0, 19), timeZone: 'Asia/Singapore' },
      attendees: ppl.filter(z => z.em !== String(org).toLowerCase()).map(z => ({ email: z.em, displayName: z.name })), reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 1440 }] }, guestsCanSeeOtherGuests: true } };
}
const sgDay = x => new Date(Date.parse(x.now) + 8 * 3600e3).toISOString().slice(0, 10);
const autoInvite = (x, e) => !!(e.kid && e.date && e.time && e.date >= sgDay(x) && !(e.invite && !e.invite.cancelled));
// the on-site manager is confirmed for a booked visit: record who, tick the step, then send the calendar invite (or the update if one already went out)
async function mgrConfirmed(x, c, e) {
  e.mgrOk = { by: x.me.name, at: x.now }; delete e.mgrAsk; e.ticks = e.ticks || {}; e.ticks.mgr = { by: x.me.name, at: x.now };
  const m = x.team.find(z => z.id === e.manager); x.log('On-site manager for ' + e.kom + '\'s visit, ' + e.date + ': ' + (m ? m.name : 'not set'), { cal: true, internal: true });
  if (e.status !== 'confirmed' || !e.date || !e.time) return null;
  const kind = e.invite && !e.invite.cancelled ? 'update' : 'new'; if (kind === 'new' && !autoInvite(x, e)) return null;
  const r = await visitInvite(x, c, e, kind); if (r.sent) { if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); x.log('Calendar invite ' + (kind === 'update' ? 'updated' : 'sent') + ' for ' + e.kom + '\'s visit, ' + e.date + ' (' + r.to.length + ' people)' + (r.missing.length ? '. Not sent to: ' + r.missing.join(', ') : ''), { cal: true, internal: true }); }
  return r;
}
// send the invite: as a real event on the sender's own Google Calendar (projects@gioia.asia), which Google then sends to the guests,
// or, when the portal has no calendar access yet, as an invite email. A visit stays with whichever way its first invite went, so guests never get two events.
async function visitInvite(x, c, e, kind) {
  const prev = e.invite ? Object.assign({}, e.invite) : null, r = await buildInvite(x, c, e, kind); if (!r.mail) return r;
  const cal = CFG.mailer && CFG.mailer.calendar, useCal = cal && (prev && !prev.cancelled ? !!prev.gcal : true);
  if (useCal) { try { const id = await cal(kind === 'cancel' ? 'cancel' : prev && prev.gcal && !prev.cancelled ? 'update' : 'new', prev && !prev.cancelled ? prev.gcal : '', r.gev);
      if (kind !== 'cancel') e.invite.gcal = id || (prev && prev.gcal) || ''; else e.invite.gcal = prev && prev.gcal; e.invite.via = 'calendar'; return Object.assign(r, { mail: null, sent: true, via: 'calendar' }); }
    catch (err) { console.error('Calendar event failed, sending the invite by email instead:', err.message); if (prev && prev.gcal) e.invite.gcal = prev.gcal; } }
  return Object.assign(r, { sent: true, via: 'email' });
}
const KTPL = { visit: [['times', 'Collect available dates and times from the KOM'], ['outlet', 'Confirm the appointment with the outlet', 'client'], ['mgr', 'Confirm which team member is the on-site manager'], ['inform', 'Inform the KOM and on-site manager'], ['visit', 'Complete the visit']], content: [['brief', 'Share the brief with the KOM'], ['draft', 'Receive the draft from the KOM'], ['review', 'Review the draft: approve or ask for changes', 'client'], ['post', 'KOM posts the reel'], ['saved', 'Save the published link and insights']] };
Object.keys(KTPL).forEach(kd => { KTPL[kd] = KTPL[kd].map(([id, title, who]) => ({ id, title, who: who || 'team', assignee: '' })); });
const engOf = (k, kid, svc) => { kid = ekey(kid, svc); const g = k.eng[kid] = Object.assign({ pay: k.pay || 'free', amount: k.fee || 0, product: '', note: '' }, k.eng[kid] || {}); g.reel = Object.assign({ status: 'waiting', drafts: [], rounds: [] }, g.reel || {}); return g; };
// a live stream service: the client's hourly rate and the commission on sales, from the project's line or the catalogue
const liveCfg = (cat, c, svc) => { const s = L.ql(c, svc), k = (cat || []).find(z => z.id === svc); if (!((s && s.live) || (k && k.live))) return null; return { rate: (s && s.liveRate) || (k && k.liveRate) || 30, pct: (s && s.livePct) || (k && k.livePct) || 25 }; };
// a project has visits (KOM or site appointments) when one of its services is marked "Includes visits" in the catalogue
const visitSvc = cat => new Set((cat || []).filter(s => s.visits).map(s => s.id));
// services ticked "KOM engagement": tracked in the engagement section of the KOMs tab
const engageSvcs = (c, cat) => { const e = new Set((cat || []).filter(s => s.engage).map(s => s.id)); return [...((c.quote || {}).lines || []), ...(c.extra || [])].filter(l => l.engage || e.has(l.id) || e.has(String(l.id).replace(/-x\d+$/, ''))).map(l => l.id); };
const hasVisits = (c, vis) => [...((c.quote || {}).lines || []), ...(c.extra || [])].some(l => l.visits || vis.has(l.id) || vis.has(String(l.id).replace(/-x\d+$/, ''))) || (c.events || []).length > 0 || !!c.kom;
const stageAt = (t, i) => (L.staged(t) && t.stages[int(i)]) || refuse('That step no longer exists.');
const feeLabel = (c, f) => f.kind === 'item' ? f.item : f.kind === 'task' ? (() => { const t = c && c.tasks.find(z => z.id === f.taskId); return t ? '"' + t.title + '"' + (f.stage !== null && f.stage !== undefined && f.stage !== '' && t.stages && t.stages[f.stage] ? ', step ' + (int(f.stage) + 1) : '') : 'a removed task'; })() : f.proj ? 'the whole project' + (c && f.m ? ', ' + L.mName(c, f.m) : '') : (c && L.feeSvc(c, f) ? L.short(L.feeSvc(c, f)) + (f.m ? ', ' + L.mName(c, f.m) : '') : 'this work');
function applyRenewal(x, r, who) {
  // add the renewal's months to the project: invoices, each service's tasks (this project's own task list) and repeating monthly fees
  const c = x.c, q = c.quote, n0 = q.months; r.from = n0 + 1; r.to = n0 + r.months;
  q.months = r.to; q.committed = q.months; q.renewed = true; r.status = 'accepted'; r.acceptedBy = Object.assign({ at: x.now }, who);
  for (let m = r.from; m <= r.to; m++) c.invoices.push({ m, no: L.invNo(x.invFormat, q.no, m), status: 'pending' });
  let k = 0;
  r.lines.forEach(s => { const ms = s.billing === 'once' ? [r.from] : Array.from({ length: r.months }, (_, i) => r.from + i); ms.forEach(m => (s.tasks || []).forEach(def => c.tasks.push(L.taskFromDef(c, c.id + '-r' + hex(3) + (++k), s, m, def)))); });
  x.fees.filter(f => f.cid === c.id && f.kind === 'month' && f.m === n0).forEach(f => { if (!r.lines.some(s => s.id === f.svc && s.billing === 'monthly')) return; for (let m = r.from; m <= r.to; m++) x.fees.push(Object.assign({}, f, { id: rid('f'), m, paid: 0, notified: 0, created: x.now })); x.save.fees = true; });
  x.log('Renewal ' + r.no + ' accepted (' + who.how + '). ' + L.mName(c, r.from) + ' to ' + L.mName(c, r.to) + ' added: ' + r.months + ' invoices and their tasks', { fin: true });
}
function ensureGeneral(c) { if (!c.extra.find(s => s.id === 'general')) c.extra.push({ id: 'general', name: 'General (ad-hoc)', billing: 'general', price: 0, note: '', bullets: ['Ad-hoc tasks outside the quoted services'], tasks: [] }); return c.extra.find(s => s.id === 'general'); }
function advance(x, t, approved) {
  const s = t.stages[t.stage], n = t.stage + 1, total = t.stages.length;
  s.done = true; s.by = x.staff ? x.me.name : (x.me.name || x.c.contact || 'Client'); s.at = x.now; t.stage = n; t.status = 'todo'; L.syncStage(t);
  hist(x, t, (approved ? 'Approved step ' : 'Completed step ') + n + ' of ' + total + ': ' + s.title);
  const nx = L.curStage(t);
  x.log((approved ? 'Approved' : 'Completed') + ' step ' + n + ' of ' + total + ' on "' + t.title + '"' + (nx ? '. Next: ' + nx.title + (nx.owner === 'client' ? ' (client)' : ' (team)') : '. All steps completed'));
}
const hist = (x, t, text) => { (t.history = t.history || []).push({ text, by: x.staff ? x.me.name : (x.me.name || x.c.contact || 'Client'), at: x.now }); };
const draftQuote = x => { if (['accepted', 'cancelled'].includes(x.c.quote.status)) refuse('This quotation is already ' + x.c.quote.status + '.'); return x.c.quote; };
const A = {
  'create-client': { roles: ADMIN, async fn(x, p) {
    const company = str(p.company) || refuse('Enter the company name to create the client.'), email = str(p.email).toLowerCase();
    if (email && (await allAccounts(x.cl)).some(a => a.email === email)) refuse('Another client already signs in with ' + email + '.');
    const a = makeAccount({ company, contact: str(p.contact), email, phone: str(p.phone), website: str(p.website) }); await saveAccount(x.cl, a);
    x.log('Client account created for ' + company, { internal: true, cid: 'a:' + a.id });
    return { aid: a.id };
  } },
  'save-details': { roles: ALL, client: true, async fn(x, p) {
    // Details live on the client account and are copied to each of its projects.
    const a = await getAccount(x.cl, x.c.aid) || refuse('That client no longer exists.');
    ['company', 'contact', 'phone', 'website'].forEach(k => { a[k] = str(p[k]); });
    if (x.staff) {
      const email = str(p.email).toLowerCase();
      if (email && email !== a.email && (await allAccounts(x.cl)).some(o => o.id !== a.id && o.email === email)) refuse('Another client already signs in with ' + email + '.');
      a.email = email; if (p.project !== undefined && x.me.role === 'admin') x.c.name = str(p.project, 120) || x.c.name;
    }
    if (!a.company) refuse('The company name can\'t be empty.');
    await saveAccount(x.cl, a);
    for (const o of await projectsOf(x.cl, a.id)) if (o.id !== x.c.id) await saveClient(x.cl, syncAccount(o, a));
    syncAccount(x.c, a); x.log(x.staff ? 'Client details updated' : 'Updated their details');
  } },
  // fix an accepted project's first month or length (a wrong year, or 1 month entered as 6): month numbers stay, only their calendar months move
  'q-retime': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, q = c.quote; if (q.status !== 'accepted') refuse('Change the start month in the quotation itself until it is accepted.');
    if (L.renewals(c).some(r => r.status === 'accepted')) refuse('This project has been renewed, so its months can no longer be moved.');
    const start = str(p.start, 7), months = int(p.months);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)) refuse('Choose the first month.'); if (!(months >= 1 && months <= 60)) refuse('The length must be between 1 and 60 months.');
    const gone = c.invoices.filter(i => i.m > months);
    if (gone.some(i => i.status !== 'pending' || (i.parts || []).length)) refuse('An invoice after month ' + months + ' has been sent or paid, so the project cannot be shortened that far.');
    const lost = c.tasks.filter(t => t.m > months);
    if (lost.some(t => t.status === 'done' || (t.files || []).length || (t.comments || []).length)) refuse('Work after month ' + months + ' has already started (a task is done or has files or comments). Move or remove those tasks first.');
    if (x.fees.some(f => f.cid === c.id && (f.paid || 0) > 0 && ((f.kind !== 'task' && f.kind !== 'item' && f.m > months) || (f.kind === 'task' && lost.some(t => t.id === f.taskId))))) refuse('A fee after month ' + months + ' has been paid, so the project cannot be shortened that far.');
    const was = q.start + ', ' + q.months + ' months';
    if (months > q.months) for (let m = q.months + 1; m <= months; m++) c.invoices.push({ m, no: L.invNo(x.invFormat, q.no, m), status: 'pending' });
    c.invoices = c.invoices.filter(i => i.m <= months); c.tasks = c.tasks.filter(t => !(t.m > months));
    const nf = x.fees.length; x.fees = x.fees.filter(f => !(f.cid === c.id && ((f.kind !== 'task' && f.kind !== 'item' && f.m > months) || (f.kind === 'task' && lost.some(t => t.id === f.taskId))))); if (x.fees.length !== nf) x.save.fees = true;
    q.start = start; q.months = months; q.committed = Math.min(q.committed || months, months);
    x.log('Contract changed from ' + was + ' to ' + start + ', ' + months + ' month' + (months === 1 ? '' : 's'), { fin: true, internal: true });
  } },
  // quick invoice: bill anyone without setting up a client. Filed under a project when it belongs to one,
  // otherwise under a hidden billing-only record for that company ("One-off invoices"). Numbered QI-001, QI-002…
  'qi-save': { roles: ADMIN, async fn(x, p) {
    const to = p.to || {}, company = str(to.company, 120), lines = (Array.isArray(p.lines) ? p.lines : []).slice(0, 20).map(l => ({ name: str(l && l.name, 200), amount: Math.round((Number(l && l.amount) || 0) * 100) / 100 })).filter(l => l.name && l.amount);
    if (!lines.length) refuse('Add at least one line with a description and an amount.');
    const gst = ['excl', 'incl'].includes(p.gst) ? p.gst : 'none', rate = Math.min(30, Math.max(0, Number(p.rate) || 9)), sub = Math.round(lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;
    const gstAmt = gst === 'excl' ? Math.round(sub * rate) / 100 : gst === 'incl' ? Math.round(sub * rate / (100 + rate) * 100) / 100 : 0, total = gst === 'excl' ? Math.round((sub + gstAmt) * 100) / 100 : sub;
    const date = isDate(str(p.date, 10)) ? str(p.date, 10) : new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), due = isDate(str(p.due, 10)) ? str(p.due, 10) : '', acc = /^\d{4}-\d{2}$/.test(str(p.acc, 7)) ? str(p.acc, 7) : date.slice(0, 7);
    if (due && due < date) refuse('The due date cannot be before the invoice date.');
    let c, old = null;
    if (p.id) { // editing: find it wherever it is filed
      const r = await x.cl.query("select v from clients where exists (select 1 from jsonb_array_elements(coalesce(v->'adhoc', '[]'::jsonb)) e where e->>'id'=$1) limit 1", [str(p.id, 80)]);
      c = r.rows[0] ? r.rows[0].v : refuse('That invoice no longer exists.'); old = c.adhoc.find(a => a.id === p.id);
      if (!old.quick) refuse('Only quick invoices can be edited here.'); if (old.status === 'paid' || (old.parts || []).length) refuse('This invoice has a payment, so it can no longer change.');
    }
    if (!c && p.cid) c = await getClient(x.cl, str(p.cid, 60)) || refuse('That project no longer exists.');
    if (!c) {
      if (!company) refuse('Enter who the invoice is to.');
      const accts = await allAccounts(x.cl); let a = accts.find(z => z.oneoff && z.company.toLowerCase() === company.toLowerCase());
      if (!a) { a = makeAccount({ company, contact: str(to.contact, 80), oneoff: true }); await saveAccount(x.cl, a); }
      const ps = await projectsOf(x.cl, a.id); c = ps[0];
      if (!c) { c = makeClient({ aid: a.id, name: 'One-off invoices', company, contact: a.contact, oneoff: true }, 'QI'); c.quote.status = 'accepted'; c.quote.months = 0; }
    }
    const cc = [...new Set(String(to.cc || '').split(/[\s,;]+/).map(z => z.trim().toLowerCase()).filter(Boolean))].slice(0, 10);
    cc.forEach(z => { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(z)) refuse('"' + z + '" is not an email address. Separate CC emails with commas.'); });
    const fund = ['gioia', 'tlc', 'tbc'].includes(p.fund) ? p.fund : '';
    const info = { to: { company: company || c.company, contact: str(to.contact, 80) || c.contact || '', email: str(to.email, 120), cc: cc.join(', '), address: str(to.address, 400) }, lines, gst, rate, sub, gstAmt, total, note: str(p.note, 1000), fund };
    const fz = (Array.isArray(p.fees) ? p.fees : []).slice(0, 20).map(f => ({ member: str(f && f.member, 40), note: str(f && f.note, 160), amount: Math.round((Number(f && f.amount) || 0) * 100) / 100 }));
    fz.forEach(f => { if (!f.member || !x.team.some(m => m.id === f.member)) refuse('Choose who each fee is for.'); if (!(f.amount > 0)) refuse('Enter the amount for each fee.'); });
    const addFees = inv => { fz.forEach(f => x.fees.push({ id: rid('f'), kind: 'item', member: f.member, cid: c.id, svc: '', m: 0, taskId: '', stage: null, item: inv.no + ' · ' + (f.note || inv.name), note: f.note, amount: f.amount, rule: p.frule === 'now' ? 'all' : 'inv', pct: 0, base: 0, paid: 0, notified: 0, created: x.now, qi: inv.id, acc })); if (fz.length) x.save.fees = true; };
    if (old) { addFees(old);
      if (old && c.oneoff && info.to.company.toLowerCase() !== c.company.toLowerCase()) refuse('To bill a different company, delete this invoice and make a new one.');
      Object.assign(old, { name: lines.length === 1 ? lines[0].name : lines[0].name + ' and ' + (lines.length - 1) + ' more', amount: total, date, due, acc, quick: info }); x.fees.forEach(f => { if (f.qi === old.id && !(f.paid > 0)) { f.acc = acc; x.save.fees = true; } });
      x.c = c; x.log('Quick invoice ' + old.no + ' updated (' + L.money(total) + ')', { fin: true, internal: true }); return { id: old.id };
    }
    const n = await getKV(x.cl, 'nextQI', 1); await setKV(x.cl, 'nextQI', n + 1);
    const a2 = { id: c.id + '-qi' + rid(''), no: 'QI-' + String(n).padStart(3, '0'), name: lines.length === 1 ? lines[0].name : lines[0].name + ' and ' + (lines.length - 1) + ' more', amount: total, status: 'pending', date, due, acc, s: null, quick: info };
    c.adhoc.push(a2); x.c = c; addFees(a2);
    x.log('Quick invoice ' + a2.no + ' to ' + info.to.company + ' (' + L.money(total) + ')', { fin: true, internal: true });
    return { id: a2.id, cid: c.id };
  } },
  'qi-fund': { roles: ADMIN, client: true, fn(x, p) {
    const a = x.c.adhoc.find(z => z.id === p.id && z.quick) || refuse('That invoice no longer exists.'), f = ['gioia', 'tlc', 'tbc'].includes(p.fund) ? p.fund : '';
    a.quick.fund = f; x.log('Invoice ' + a.no + ': money goes to ' + (f ? FUND_NAME[f] : 'no Funds account'), { fin: true, internal: true });
  } },
  'qi-del': { roles: ADMIN, client: true, fn(x, p) {
    const a = x.c.adhoc.find(z => z.id === p.id && z.quick) || refuse('That invoice no longer exists.');
    if (a.status === 'paid' || (a.parts || []).length) refuse('This invoice has a payment, so it cannot be deleted. Void it instead.');
    if (x.fees.some(f => f.qi === a.id && (f.paid || 0) > 0)) refuse('A fee on this invoice has already been paid, so it cannot be deleted.');
    const nf = x.fees.length; x.fees = x.fees.filter(f => f.qi !== a.id); if (x.fees.length !== nf) x.save.fees = true;
    x.c.adhoc = x.c.adhoc.filter(z => z !== a); x.log('Deleted quick invoice ' + a.no, { fin: true, internal: true });
  } },
  // more people at the client who can sign in (each with their own Google login); details live on the account
  'contact-add': { roles: ADMIN, client: true, async fn(x, p) {
    const a = await getAccount(x.cl, x.c.aid) || refuse('That client no longer exists.'), email = str(p.email, 120).toLowerCase(), name = str(p.name, 80);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) refuse('Enter their Google email.');
    if (email === String(a.email || '').toLowerCase() || (a.contacts || []).some(z => z.email === email)) refuse(email + ' can already sign in for ' + a.company + '.');
    if (x.team.some(m => String(m.email || '').toLowerCase() === email)) refuse(email + ' belongs to someone on your team.');
    if ((await allAccounts(x.cl)).some(o => o.id !== a.id && (String(o.email || '').toLowerCase() === email || (o.contacts || []).some(z => z.email === email)))) refuse('Another client already signs in with ' + email + '.');
    (a.contacts = a.contacts || []).push({ name, email, mail: p.mail !== false }); await saveAccount(x.cl, a);
    for (const o of await projectsOf(x.cl, a.id)) if (o.id !== x.c.id) await saveClient(x.cl, syncAccount(o, a));
    syncAccount(x.c, a); x.log('Added ' + (name || email) + ' as a client contact', { internal: true });
  } },
  'contact-set': { roles: ADMIN, client: true, async fn(x, p) {
    const a = await getAccount(x.cl, x.c.aid) || refuse('That client no longer exists.'), email = str(p.email, 120).toLowerCase(), z = (a.contacts || []).find(k => k.email === email) || refuse('That contact no longer exists.');
    if (p.remove) { a.contacts = a.contacts.filter(k => k !== z); x.log('Removed ' + (z.name || z.email) + ' as a client contact', { internal: true }); }
    else { if (p.mail !== undefined) z.mail = !!p.mail; if (p.name !== undefined) z.name = str(p.name, 80); }
    await saveAccount(x.cl, a);
    for (const o of await projectsOf(x.cl, a.id)) if (o.id !== x.c.id) await saveClient(x.cl, syncAccount(o, a));
    syncAccount(x.c, a);
  } },
  // monthly reports: social media posts (Instagram and Facebook) and ads, one per month, shared with the client when ready
  'rep-save': { roles: ADMIN, client: true, fn(x, p) {
    const ym = str(p.ym, 7); if (!/^\d{4}-\d{2}$/.test(ym)) refuse('Choose the month.');
    const kind = p.kind === 'ads' ? 'ads' : 'social', reps = kind === 'ads' ? (x.c.adReports = x.c.adReports || {}) : (x.c.reports = x.c.reports || {}), old = reps[ym] || { posts: [] }, r = p.rep || {};
    const num = v => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(/[,%\s]/g, '')); if (!isFinite(n) || n < 0) refuse('Numbers only, please (for example 1447 or 12.6).'); return Math.round(n * 100) / 100; };
    const block = (o, keys) => { const out = {}; keys.forEach(k => { out[k] = num((o || {})[k]); }); return out; };
    const posts = (Array.isArray(r.posts) ? r.posts : []).slice(0, 40).map(q => { const id = str(q.id, 30) || rid('rp'), was = (old.posts || []).find(z => z.id === id) || {};
      const d = str(q.date, 10); if (d && !isDate(d)) refuse('Check the date of "' + (q.title || 'a post') + '".');
      return { id, date: d, title: str(q.title, 200), link: str(q.link, 500), cover: was.cover || '', ig: block(q.ig, ['reach', 'views', 'likes', 'comments', 'shares', 'saves', 'eng']), fb: block(q.fb, ['views', 'viewers', 'likes', 'comments', 'shares', 'clicks', 'eng']) }; });
    if (kind === 'ads') { const o = Object.assign({}, old); delete o.posts; reps[ym] = Object.assign(o, { ym, summary: str(r.summary, 3000), ads: block(r.ads, ['reach', 'impressions', 'clicks', 'results', 'spend']), adsLabel: str((r.ads || {}).label, 60), adsNote: str((r.ads || {}).note, 1000), at: x.now }); }
    else reps[ym] = Object.assign({}, old, { ym, summary: str(r.summary, 3000), source: str(r.source, 200), posts, at: x.now });
    // and the other way: spend and results typed in the report become the month's actual ad spend on the Ad spend card
    const mo = kind === 'ads' && x.c.ads && (x.c.ads.months || {})[ym], A2 = kind === 'ads' ? reps[ym].ads : null;
    if (mo && A2 && A2.spend !== null) Object.assign(mo, { actual: A2.spend, actualRes: A2.results !== null ? A2.results : mo.actualRes === undefined ? null : mo.actualRes, actualAt: x.now });
    x.log('Updated the ' + ym + (kind === 'ads' ? ' ads' : ' social media') + ' report', { internal: true }); return { ym, kind };
  } },
  'rep-cover': { roles: ADMIN, client: true, fn(x, p) {
    const r = (x.c.reports || {})[str(p.ym, 7)] || refuse('Save the report first.'), q = r.posts.find(z => z.id === p.id) || refuse('Save the post first.');
    if (p.remove) { q.cover = ''; return; }
    const d = String(p.data || ''); if (!/^data:image\/(jpeg|png|webp);base64,/.test(d) || d.length > 180000) refuse('That picture could not be used. Try a PNG or JPG.');
    q.cover = d;
  } },
  'rep-pub': { roles: ADMIN, client: true, fn(x, p) {
    const kind = p.kind === 'ads' ? 'ads' : 'social', ym = str(p.ym, 7), r = ((kind === 'ads' ? x.c.adReports : x.c.reports) || {})[ym] || refuse('That report no longer exists.');
    if (p.on && (kind === 'ads' ? !Object.values(r.ads || {}).some(v => v !== null) : !(r.posts || []).length)) refuse(kind === 'ads' ? 'Add the ad results first.' : 'Add a post first.');
    const was = !!r.pub; r.pub = !!p.on; if (r.pub && !was) r.pubAt = x.now;
    const what = (kind === 'ads' ? 'ads' : 'social media') + ' report';
    x.log(r.pub ? 'Shared the ' + L.MONTHS[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4) + ' ' + what : 'Took back the ' + ym + ' ' + what, { internal: !r.pub }); return { first: r.pub && !was, ym, kind };
  } },
  // leads from ads: link the client's leads Google Sheet; the portal reads it every few minutes
  'leads-check': { roles: ADMIN, client: true, fn(x) { if (!x.c.leadsSheet) refuse('No leads sheet is linked.'); setTimeout(() => syncLeads(x.c.id).catch(() => {}), 100); } },
  'leads-link': { roles: ADMIN, client: true, fn(x, p) { const u = str(p.url, 400).trim(); if (!u) { delete x.c.leadsSheet; x.log('Unlinked the leads sheet', { internal: true }); return; }
    const m = u.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/) || u.match(/^([A-Za-z0-9_-]{20,})$/); if (!m) refuse('Paste the Google Sheet link (it has /spreadsheets/d/ in it).');
    x.c.leadsSheet = { id: m[1], at: new Date().toISOString() }; x.log('Linked the leads sheet', { internal: true }); setTimeout(() => syncLeads(x.c.id).catch(() => {}), 300); } },
  // leads from ads: the client (or an admin) keeps each lead's follow-up status; Closed carries the amount closed
  // a lead's status, with what goes with it: the contact date and when to follow up, the appointment, the meeting, the amount closed, notes.
  // Every change is kept in the lead's activity (shown with its notes).
  'lead-status': { roles: ['admin', 'client'], client: true, fn(x, p) { const id = str(p.id, 20), st = str(p.st, 12); if (!x.c.leadsSheet) refuse('No leads sheet is linked.');
    if (!LEAD_ST.includes(st)) refuse('Choose a status.');
    const day = v => { const d = str(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''; }, tm = v => { const t = str(v, 5); return /^\d{2}:\d{2}$/.test(t) ? t : ''; };
    const amt = st === 'closed' ? Math.round((Number(String(p.amt || '').replace(/[^\d.]/g, '')) || 0) * 100) / 100 : null; 
    const m = x.c.leadStat = x.c.leadStat || {}, old = m[id] || {}, now = new Date().toISOString(), who = x.me.name || x.me.email, today = SGDAY();
    const rec = { st, at: now, by: who }; if (old.appt) rec.appt = old.appt; // the appointment stays with the lead, so Met Client can reuse it
    let info = '';
    if (st === 'contacted' || st === 'followed') { rec.date = day(p.date) || today; info = (st === 'contacted' ? 'contacted on ' : 'followed up on ') + rec.date; }
    if (['contacted', 'followed', 'mia', 'kiv'].includes(st)) { const n = Math.max(0, Math.min(90, Math.floor(Number(p.days) || 0))); if (n) { rec.remindOn = addDays(rec.date || today, n); rec.days = n; info += (info ? '; ' : '') + 'reminder on ' + rec.remindOn; } }
    if (st === 'booked') { const d = day(p.date); if (!d) refuse('Choose the date of the appointment.'); rec.appt = { date: d, time: tm(p.time), loc: str(p.loc, 160).trim() }; info = 'appointment ' + d + (rec.appt.time ? ' ' + rec.appt.time : '') + (rec.appt.loc ? ' at ' + rec.appt.loc : ''); }
    if (st === 'met') { const d = day(p.date); if (!d) refuse('Choose when you met.'); rec.met = { date: d, time: tm(p.time) }; info = 'met on ' + d + (rec.met.time ? ' ' + rec.met.time : ''); }
    if (amt) { rec.amt = amt; info = '$' + amt.toFixed(2); }
    if (st === 'closed' && old.st === 'closed' && old.met) rec.met = old.met;
    if (st === 'met' || st === 'closed') { if (old.met && !rec.met) rec.met = old.met; }
    if (st === 'new') delete m[id]; else m[id] = rec;
    const lg = x.c.leadLog = x.c.leadLog || {}; (lg[id] = lg[id] || []).push(Object.assign({ at: now, by: who, st }, info ? { info } : {}));
    if (p.note && str(p.note, 2000).trim()) { const n = x.c.leadNotes = x.c.leadNotes || {}; (n[id] = n[id] || []).push({ t: str(p.note, 2000).trim(), at: now, by: who, st }); }
    // kept in the lead's own activity, not the project feed: no bell for each status, and the team never sees lead names
  } },
  // one-time: statuses and history carried over from the client's earlier tracking sheet. Matches each lead by email or phone.
  'lead-import': { roles: ADMIN, client: true, fn(x, p) { const rows = (p.rows || []).slice(0, 500), list = p.leads || [], m = x.c.leadStat = x.c.leadStat || {}, lg = x.c.leadLog = x.c.leadLog || {}, nt = x.c.leadNotes = x.c.leadNotes || {}, by = str(p.by, 60) || 'Imported';
    const dig = v => String(v || '').replace(/\D/g, '').slice(-8); let n = 0; const miss = [];
    list.forEach(z => { const em = str(z.email, 160).toLowerCase(), ph = dig(z.phone), l = rows.find(r => (em && String(r.email || '').toLowerCase() === em) || (ph && dig(r.phone) === ph)); if (!l) { miss.push(str(z.name, 60)); return; }
      if (!LEAD_ST.includes(z.st)) return; const rec = { st: z.st, at: str(z.at, 40) || new Date().toISOString(), by };
      if (z.met) rec.met = { date: str(z.met, 10), time: '' }; if (z.amt) rec.amt = Number(z.amt) || 0;
      if (z.st === 'new') delete m[l.id]; else m[l.id] = rec;
      lg[l.id] = (z.hist || []).map(h => Object.assign({ at: str(h.at, 40), by, st: str(h.st, 12) }, h.info ? { info: str(h.info, 200) } : {}));
      if (z.note) nt[l.id] = (nt[l.id] || []).concat([{ t: str(z.note, 1000), at: str(z.noteAt, 40) || rec.at, by }]);
      n++; });
    x.log('Imported the status of ' + n + ' leads from the earlier tracking sheet', { internal: true }); return { n, miss }; } },
  // leads from ads: notes on a lead (the client's people and admins), newest last
  'lead-note': { roles: ['admin', 'client'], client: true, fn(x, p) { const id = str(p.id, 20), t = str(p.t, 1000).trim(); if (!x.c.leadsSheet) refuse('No leads sheet is linked.');
    const n = x.c.leadNotes = x.c.leadNotes || {}, list = n[id] = n[id] || [];
    if (p.del) { const i = list.findIndex(z => z.at === str(p.del, 40)); if (i < 0) refuse('That note is already gone.'); if (x.me.role !== 'admin' && list[i].by !== (x.me.name || x.me.email)) refuse('Only the person who wrote a note can delete it.'); list.splice(i, 1); if (!list.length) delete n[id]; return; }
    if (!t) refuse('Write the note first.'); list.push({ t, at: new Date().toISOString(), by: x.me.name || x.me.email }); } },
  // which reports a project has: social media, ads, KOMs, live stream (admins tick them; otherwise worked out from its services)
  'rep-types': { roles: ADMIN, client: true, fn(x, p) { const t = p.types || {}; x.c.repTypes = { social: !!t.social, ads: !!t.ads, kom: !!t.kom, live: !!t.live }; x.log('Updated the report types', { internal: true }); } },
  // one-time: ads figures move out of the monthly social media report into their own ads report
  'rep-split': { roles: ADMIN, client: true, fn(x) { const reps = x.c.reports || {}, ad = x.c.adReports = x.c.adReports || {}; let n = 0;
    Object.keys(reps).forEach(ym => { const r = reps[ym], has = Object.values(r.ads || {}).some(v => v !== null && v !== undefined) || r.adsLabel || r.adsNote; if (!has) { delete r.ads; delete r.adsLabel; delete r.adsNote; return; }
      if (!ad[ym]) ad[ym] = { ym, ads: r.ads || {}, adsLabel: r.adsLabel || '', adsNote: r.adsNote || '', summary: '', pub: !!r.pub, pubAt: r.pubAt || '', at: x.now }; delete r.ads; delete r.adsLabel; delete r.adsNote; n++;
      if (!(r.posts || []).length) delete reps[ym]; });
    if (!Object.keys(ad).length) delete x.c.adReports; return { n }; } },
  'rep-del': { roles: ADMIN, client: true, fn(x, p) { const ym = str(p.ym, 7), key = p.kind === 'ads' ? 'adReports' : 'reports'; if (!(x.c[key] || {})[ym]) refuse('That report no longer exists.'); if (x.c[key][ym].pub) refuse('Take the report back from the client before deleting it.'); delete x.c[key][ym]; x.log('Deleted the ' + ym + ' report', { internal: true }); } },
  // brands: the account's brands, who looks after each, who gets brand emails, who gets proposals/invoices/payments, and each deliverable's brand in this project
  'brands-save': { roles: ADMIN, client: true, async fn(x, p) {
    const a = await getAccount(x.cl, x.c.aid) || refuse('That client no longer exists.');
    const brands = [...new Set((Array.isArray(p.brands) ? p.brands : []).map(b => str(b, 40)).filter(Boolean))].slice(0, 12);
    const emails = [String(a.email || '').toLowerCase()].concat((a.contacts || []).map(z => z.email)), ppl = p.people || {};
    const pick = v => (Array.isArray(v) ? v : []).filter(b => brands.includes(b));
    const me0 = ppl[String(a.email || '').toLowerCase()]; if (me0) { a.looks = pick(me0.brands); a.brandMail = me0.brandMail !== false; } else a.looks = (a.looks || []).filter(b => brands.includes(b));
    (a.contacts || []).forEach(z => { const v = ppl[z.email]; if (v) { z.brands = pick(v.brands); z.brandMail = v.brandMail !== false; } else z.brands = (z.brands || []).filter(b => brands.includes(b)); });
    a.brands = brands; a.billTo = (Array.isArray(p.billTo) ? p.billTo : []).map(e => str(e, 120).toLowerCase()).filter(e => emails.includes(e));
    await saveAccount(x.cl, a);
    for (const o of await projectsOf(x.cl, a.id)) if (o.id !== x.c.id) await saveClient(x.cl, syncAccount(o, a));
    syncAccount(x.c, a);
    if (p.svcBrand && typeof p.svcBrand === 'object') { const m = {}; Object.keys(p.svcBrand).forEach(id => { const v = str(p.svcBrand[id], 40); if (L.ql(x.c, id) && (v === '-' || brands.includes(v))) m[id] = v; }); x.c.svcBrand = m; }
    x.log('Updated the brands and who looks after them', { internal: true });
  } },
  // live stream sessions: schedule, people, promotion and results on a task; results make the client's session invoice and the streamer's fee
  'live-save': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, t = c.tasks.find(z => z.id === p.id) || refuse('That session no longer exists.'), cfg = liveCfg(x.catalogue, c, t.svc) || refuse('This task is not a live stream session.');
    const v = t.live = t.live || {}, f = p.f || {};
    if (!x.staff) { if (f.promo === undefined) refuse('You can update the promotion only.'); v.promo = str(f.promo, 3000); x.log('Updated the promotion for ' + t.title); return; }
    const was = JSON.stringify(v);
    if (f.date !== undefined) { const d = str(f.date, 10); if (d && !isDate(d)) refuse('Choose a valid date.'); v.date = d; }
    ['report', 'from', 'to'].forEach(k => { if (f[k] !== undefined) { const h = str(f[k], 5); if (h && !/^\d{2}:\d{2}$/.test(h)) refuse('Choose a valid time.'); v[k] = h; } });
    [['venue', 200], ['model', 120], ['promo', 3000], ['link', 500], ['review', 500]].forEach(([k, n]) => { if (f[k] !== undefined) v[k] = str(f[k], n); });
    if (f.reviewed !== undefined) v.reviewed = !!f.reviewed;
    if (f.streamer !== undefined) { const id = str(f.streamer, 40); if (id && !x.team.some(m => m.id === id)) refuse('That streamer is no longer on your team.'); v.streamer = id; }
    const num = (k, max) => { if (f[k] === undefined) return; if (f[k] === '' || f[k] === null) { v[k] = ''; return; } const n = Math.round(Number(f[k]) * 100) / 100; if (!isFinite(n) || n < 0 || n > max) refuse('Check the ' + ({ rate: 'streamer rate', srate: 'streamer\'s hourly pay', spct: 'streamer\'s commission', lpct: 'lead\'s commission', hours: 'hours', sales: 'sales', pct: 'commission' })[k] + '.'); v[k] = n; };
    // the streamer's pay comes from their tier (Settings), and can be changed for one session; a buddy session pairs a lead (commission only) with a first-timer (hourly only)
    const tiers = await getKV(x.cl, 'tiers', DEFAULT_TIERS), tierOf = id => { const m = x.team.find(z => z.id === id) || {}, t = tiers.find(z => z.id === m.tier); return t ? { rate: t.rate, pct: t.pct } : { rate: m.rate || 0, pct: cfg.pct }; };
    if (f.buddy !== undefined) v.buddy = !!f.buddy;
    if (f.lead !== undefined) { const id = str(f.lead, 40); if (id && !x.team.some(m => m.id === id)) refuse('That lead streamer is no longer on your team.'); if (id && id === v.streamer) refuse('The lead and the new streamer must be different people.'); v.lead = id; }
    num('srate', 10000); num('spct', 100); num('lpct', 100);
    if (v.streamer && (v.srate === undefined || v.srate === '')) v.srate = tierOf(v.streamer).rate;
    if (v.streamer && (v.spct === undefined || v.spct === '')) v.spct = tierOf(v.streamer).pct;
    if (v.buddy && v.lead && (v.lpct === undefined || v.lpct === '')) v.lpct = tierOf(v.lead).pct;
    v.rate = v.srate;
    num('hours', 24); num('sales', 10000000); num('pct', 100);
    if (v.date) (t.stages || []).forEach(st => { if (st.owner === 'client' && /sales/i.test(st.title || '') && !st.done) st.due = addDays(v.date, 7); }); // the sales screenshot is due 7 days after the live stream
    if (f.due !== undefined) c.liveDue = ['', '7', '14', '30'].includes(String(f.due)) ? String(f.due) : '';
    if (f.sent) { v.sentAt = x.now; x.log('Sent the live stream brief for ' + t.title + ' to the streamer', { internal: true }); return; }
    const ready = v.date && v.streamer && v.hours > 0 && v.sales !== '' && v.sales !== undefined;
    if (ready) {
      const pct = v.pct !== undefined && v.pct !== '' ? v.pct : cfg.pct, r2 = n => Math.round(n * 100) / 100, base = r2(v.hours * cfg.rate), comm = r2(v.sales * pct / 100), bill = r2(base + comm), pay = v.buddy ? r2(v.hours * (v.srate || 0)) : r2(v.hours * (v.srate || 0) + v.sales * (v.spct || 0) / 100), lpay = v.buddy && v.lead ? r2(v.sales * (v.lpct || 0) / 100) : 0;
      const dd = (+v.date.slice(8, 10)) + ' ' + L.MONTHS[+v.date.slice(5, 7) - 1].slice(0, 3) + ' ' + v.date.slice(0, 4), invDate = addDays(v.date, 7), due = c.liveDue ? addDays(invDate, +c.liveDue) : '';
      const sm = x.team.find(z => z.id === v.streamer), info = { tid: t.id, date: v.date, from: v.from || '', to: v.to || '', streamer: sm ? sm.name + (v.buddy && v.lead && x.team.find(z => z.id === v.lead) ? ' with ' + x.team.find(z => z.id === v.lead).name : '') : '', model: v.model || '', hours: v.hours, rate: cfg.rate, pct, sales: v.sales, base, comm };
      let a = v.bill && L.adhocOf(c, v.bill);
      if (a && (a.status === 'paid' || (a.parts || []).length) && a.amount !== bill) refuse('The client has already paid this session\'s invoice, so its figures can\'t change.');
      if (!a) { const k = c.adhoc.filter(z => z.live).length + 1; a = { id: c.id + '-ls' + rid(''), no: (c.quote.no || 'LS') + '-LS' + k, status: 'pending', s: null }; c.adhoc.push(a); v.bill = a.id; x.log('Session invoice ' + a.no + ' for ' + t.title + ' (' + L.money(bill) + '), dated ' + invDate, { fin: true }); }
      Object.assign(a, { name: 'Live stream · ' + t.title + ' · ' + dd, amount: bill, date: a.status === 'pending' ? invDate : a.date, due: a.status === 'pending' ? due : a.due, svc: t.svc, live: info });
      let fee = v.fee && x.fees.find(z => z.id === v.fee);
      if (fee && (fee.paid || 0) > 0 && (fee.amount !== pay || fee.member !== v.streamer)) refuse('The streamer has already been paid for this session, so their pay can\'t change.');
      if (!fee) { fee = { id: rid('f'), kind: 'item', member: v.streamer, cid: c.id, svc: t.svc, m: 0, taskId: t.id, stage: null, rule: 'all', pct: 0, base: 0, note: '', paid: 0, notified: 0, created: x.now }; x.fees.push(fee); v.fee = fee.id; }
      Object.assign(fee, { member: v.streamer, item: 'Live stream · ' + t.title + ' · ' + dd, amount: pay, ldate: v.date, live: t.id }); x.save.fees = true;
      let lf = v.fee2 && x.fees.find(z => z.id === v.fee2);
      if (v.buddy && v.lead) {
        if (lf && (lf.paid || 0) > 0 && (lf.amount !== lpay || lf.member !== v.lead)) refuse('The lead has already been paid for this session, so their pay can\'t change.');
        if (!lf) { lf = { id: rid('f'), kind: 'item', cid: c.id, svc: t.svc, m: 0, taskId: t.id, stage: null, rule: 'all', pct: 0, base: 0, note: '', paid: 0, notified: 0, created: x.now }; x.fees.push(lf); v.fee2 = lf.id; }
        Object.assign(lf, { member: v.lead, item: 'Live stream (buddy lead) · ' + t.title + ' · ' + dd, amount: lpay, ldate: v.date, live: t.id });
      } else if (lf) { if ((lf.paid || 0) > 0) refuse('The lead has already been paid for this session, so it must stay a buddy session.'); x.fees = x.fees.filter(z => z !== lf); delete v.fee2; }
    }
    if (JSON.stringify(v) !== was) x.log('Updated the session details for ' + t.title, { internal: true });
  } },
  'note-add': { roles: STAFF, async fn(x, p) {
    const a = await getAccount(x.cl, str(p.aid, 60)) || refuse('That client no longer exists.'), text = str(p.text, 5000) || refuse('Write the note first.');
    (a.noteLog = a.noteLog || []).push({ id: rid('n'), text, by: x.me.id, byName: x.me.name, at: x.now }); await saveAccount(x.cl, a);
    // the bell: every admin (the writer excepted) sees the new note; team members only see their own entries, so it stays with admins
    const ps = (await allProjects(x.cl)).filter(c => c.aid === a.id), pick = ps.find(c => c.quote && c.quote.status === 'accepted') || ps[0];
    const flat = text.replace(/\s+/g, ' ').trim(), snip = flat.length > 120 ? flat.slice(0, 117).trim() + '…' : flat;
    if (pick) x.log('Added an internal note on ' + a.company + ': "' + snip + '"', { internal: true, cid: pick.id, note: 1 });
  } },
  'note-edit': { roles: STAFF, async fn(x, p) {
    const a = await getAccount(x.cl, str(p.aid, 60)) || refuse('That client no longer exists.'), n = (a.noteLog || []).find(z => z.id === p.id) || refuse('That note no longer exists.');
    if (x.me.role !== 'admin' && n.by !== x.me.id) refuse('Only ' + (n.byName || 'its writer') + ' can change this note.');
    if (p.remove) a.noteLog = a.noteLog.filter(z => z.id !== n.id); else { n.text = str(p.text, 5000) || refuse('The note can\'t be empty. Delete it instead.'); n.edited = x.now; }
    await saveAccount(x.cl, a);
  } },
  'tiers-save': { roles: ADMIN, async fn(x, p) {
    const list = (Array.isArray(p.tiers) ? p.tiers : []).slice(0, 12).map(t => ({ id: str(t && t.id, 20) || rid('t'), name: str(t && t.name, 60), rate: Math.max(0, Math.round((Number(t && t.rate) || 0) * 100) / 100), pct: Math.min(100, Math.max(0, Number(t && t.pct) || 0)) })).filter(t => t.name);
    if (!list.length) refuse('Keep at least one tier.'); await setKV(x.cl, 'tiers', list); x.log('Updated the live stream pay tiers', { internal: true, cid: '' });
  } },
  'svc-rename': { roles: ADMIN, client: true, fn(x, p) {
    const n = str(p.name, 160) || refuse('Enter the service name.'), l = [...x.c.quote.lines, ...(x.c.extra || [])].find(z => z.id === str(p.sid, 80)) || refuse('That service is no longer on this project.');
    if (n === l.name) return; x.log('Service renamed from "' + l.name + '" to "' + n + '"', { internal: true }); l.name = n;
  } },
  'p-rename': { roles: ADMIN, client: true, fn(x, p) { const n = str(p.name, 120) || refuse('Give the project a name.'); x.log('Project renamed from "' + x.c.name + '" to "' + n + '"', { internal: true }); x.c.name = n; } },
  'q-number': { roles: ADMIN, client: true, async fn(x, p) {
    const q = x.c.quote, no = cleanNo(p.no) || refuse('Enter the quotation number.'); if (no === q.no) return;
    if (q.status !== 'pending' && !p.override) refuse('Quotation ' + q.no + ' has already been ' + (q.status === 'sent' ? 'sent' : q.status) + '. Tick "Change it anyway" to override.');
    const hit = await numberTaken(x.cl, no, 'q:' + x.c.id); if (hit) refuse(no + ' is already used by ' + hit + '.');
    x.log('Quotation number changed from ' + q.no + ' to ' + no + (q.status !== 'pending' ? ' after it was ' + (q.status === 'sent' ? 'sent' : q.status) : ''), { fin: true }); q.no = no;
  } },
  'i-number': { roles: ADMIN, client: true, async fn(x, p) {
    const i = p.id ? L.adhocOf(x.c, p.id) : L.inv(x.c, int(p.m)); if (!i) refuse('Invoice not found.');
    const no = cleanNo(p.no) || refuse('Enter the invoice number.'); if (no === i.no) return;
    if (i.status !== 'pending' && !p.override) refuse('Invoice ' + i.no + ' has already been ' + (i.status === 'sent' ? 'sent' : 'marked as ' + i.status) + '. Tick "Change it anyway" to override.');
    const hit = await numberTaken(x.cl, no, p.id ? 'a:' + x.c.id + ':' + i.id : 'i:' + x.c.id + ':' + i.m); if (hit) refuse(no + ' is already used by ' + hit + '.');
    x.log('Invoice number changed from ' + i.no + ' to ' + no + (i.status !== 'pending' ? ' after it was ' + (i.status === 'sent' ? 'sent' : i.status) : ''), { fin: true }); i.no = no;
  } },
  'q-delete': { roles: ADMIN, client: true, async fn(x) {
    const q = x.c.quote; if (['accepted', 'cancelled'].includes(q.status) || x.c.invoices.length) refuse('Only a quotation that has not been accepted can be deleted. Cancel it instead.');
    const label = x.c.company + ', ' + x.c.name; await delProject(x.cl, x.c.id);
    x.fees = x.fees.filter(f => f.cid !== x.c.id); x.save.fees = true;
    x.log('Draft quotation ' + q.no + ' deleted (' + label + ')', { internal: true, cid: 'a:' + x.c.aid }); x.c = null;
  } },
  'q-cancel': { roles: ADMIN, client: true, fn(x, p) {
    const q = x.c.quote; if (q.status !== 'accepted') refuse('Only an accepted quotation can be cancelled. A draft can be deleted.');
    q.status = 'cancelled'; q.cancelled = x.now; q.cancelNote = str(p.note, 300); let n = 0;
    x.c.invoices.forEach(i => { if (i.status !== 'paid') { i.status = 'void'; n++; } }); x.c.adhoc.forEach(a => { if (a.status !== 'paid') { a.status = 'void'; n++; } });
    x.log('Quotation ' + q.no + ' cancelled. ' + n + ' unpaid invoice' + (n === 1 ? '' : 's') + ' voided; paid invoices and all records are kept', { fin: true });
  } },
  'acct-archive': { roles: ADMIN, async fn(x, p) { const a = await getAccount(x.cl, str(p.aid, 60)) || refuse('That client no longer exists.'); a.archived = !!p.archived; await saveAccount(x.cl, a); x.log((a.archived ? 'Archived ' : 'Restored ') + a.company, { internal: true, cid: 'a:' + a.id }); } },
  'acct-delete': { roles: ADMIN, async fn(x, p) {
    const a = await getAccount(x.cl, str(p.aid, 60)) || refuse('That client no longer exists.');
    if (str(p.confirm).toLowerCase() !== a.company.trim().toLowerCase()) refuse('Type the company name exactly to confirm.');
    const ps = await projectsOf(x.cl, a.id);
    if (ps.some(c => c.invoices.some(i => i.status === 'paid') || c.adhoc.some(i => i.status === 'paid'))) refuse(a.company + ' has paid invoices, so it can\'t be deleted. Archive it instead.');
    for (const c of ps) await delProject(x.cl, c.id);
    await x.cl.query('delete from accounts where id=$1', [a.id]);
    const ids = ps.map(c => c.id); x.fees = x.fees.filter(f => !ids.includes(f.cid)); x.save.fees = true;
    x.log('Deleted the client ' + a.company + ' and ' + ps.length + ' project' + (ps.length === 1 ? '' : 's'), { internal: true, cid: '' });
  } },
  'prep-start': { roles: ADMIN, client: true, fn(x) {
    if (x.c.prep === 'open') refuse('Preparation is already unlocked.');
    ensurePrep(x.c); x.c.prep = 'open'; let n = 0;
    if (!x.c.prepSeeded) {
      x.c.quote.lines.forEach(s => { const base = x.catalogue.find(z => z.id === s.id) || s; (base.prep || []).forEach(def => { x.c.tasks.push(L.newTask(x.c.id + '-p' + hex(4), 'prep', 0, def)); n++; }); });
      x.c.prepSeeded = true;
    }
    x.log('Preparation started' + (n ? ': ' + n + ' preparation task' + (n === 1 ? ' is' : 's are') + ' unlocked' : '') + '');
  } },
  'q-add': { roles: ADMIN, client: true, fn(x, p) { const q = draftQuote(x), s = x.catalogue.find(s => s.id === p.id) || refuse('That service is no longer in the catalogue.'); if (!L.ql(x.c, s.id)) q.lines.push(L.clone(s)); } },
  'q-remove': { roles: ADMIN, client: true, fn(x, p) { const q = draftQuote(x); q.lines = q.lines.filter(s => s.id !== p.id); } },
  'q-set': { roles: ADMIN, client: true, fn(x, p) {
    const q = draftQuote(x);
    if (p.k === 'start') { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(p.v)) q.start = p.v; }
    else if (p.k === 'months') q.months = Math.min(24, Math.max(1, int(p.v)));
    else if (p.k === 'committed') q.committed = Math.max(1, int(p.v));
    else if (p.k === 'discount') q.discount = Math.max(0, int(p.v));
    if (q.committed > q.months) q.committed = q.months;
  } },
  'q-sent': { roles: ADMIN, client: true, fn(x) { const q = draftQuote(x); if (!q.lines.length) refuse('Add at least one service first.'); if (['changes', 'declined'].includes(q.status)) q.version = (q.version || 1) + 1; q.status = 'sent'; x.log('Quotation ' + q.no + ' sent', { fin: true }); } },
  'q-accept': { roles: ADMIN, client: true, fn(x) { const q = draftQuote(x); if (!q.lines.length) refuse('Add at least one service first.'); L.acceptQuote(x.c, x.invFormat); q.acceptedAt = x.now; x.log('Quotation ' + q.no + ' accepted. ' + q.months + ' monthly invoices created', { fin: true }); } },
  'i-sent': { roles: ADMIN, client: true, fn(x, p) { const i = L.inv(x.c, int(p.m)) || refuse('Invoice not found.'); if (i.status === 'void') refuse('This invoice was voided when the quotation was cancelled.'); if (L.invLocked(x.c, i.m)) refuse('Confirm the renewal first.'); if (i.status === 'pending') i.status = 'sent'; x.log('Invoice ' + i.no + ' (' + L.money(L.invTotal(x.c, i.m)) + ') sent', { fin: true }); } },
  'i-paid': { roles: ADMIN, client: true, fn(x, p) { const i = L.inv(x.c, int(p.m)) || refuse('Invoice not found.'); if (i.status === 'void') refuse('This invoice was voided when the quotation was cancelled.'); if (L.invLocked(x.c, i.m)) refuse('Confirm the renewal first.'); if (i.status === 'paid') refuse('This invoice is already paid.'); const how = payWith(x, i, L.invTotal(x.c, i.m), p); x.log((i.status === 'paid' ? 'Invoice ' + i.no + ' paid' : 'Part payment on invoice ' + i.no) + how + (i.status === 'paid' ? '. ' + L.mName(x.c, i.m) + ' deliverables are active' : ''), { fin: true });
    // the first invoice also opens preparation, if it is not open yet
    if (i.m === 1 && x.c.prep !== 'open') A['prep-start'].fn(x);
  } },
  'renew': { roles: ADMIN, client: true, fn(x) { const q = x.c.quote; q.renewed = true; x.log('Renewal confirmed for Months ' + (q.committed + 1) + ' to ' + q.months, { fin: true }); } },
  'ah-create': { roles: ADMIN, client: true, fn(x, p) {
    if (x.c.quote.status !== 'accepted') refuse('Accept the quotation before adding ad hoc invoices.');
    const base = p.sid ? (x.catalogue.find(s => s.id === p.sid) || refuse('That service is no longer in the catalogue.')) : null;
    const name = base ? base.name : str(p.name) || refuse('Choose a service or describe the custom item.');
    const amount = int(p.amount) || (base ? base.price : 0);
    if (amount <= 0) refuse('Enter the amount for this invoice.');
    const n = x.c.adhoc.length + 1, a = { id: x.c.id + '-a' + n, no: x.c.quote.no + '-A' + n, name, amount, status: 'pending', date: today(), s: null }; if (/^\d{4}-\d{2}$/.test(str(p.acc, 7))) a.acc = str(p.acc, 7);
    if (base) {
      const s = L.clone(base); s.id = base.id + '-x' + n; s.price = amount; s.adhoc = a.id; a.s = s; x.c.extra.push(s);
      s.tasks.forEach((def, k) => x.c.tasks.push(L.newTask(a.id + '-t' + k, s.id, 0, def, a.id)));
    }
    x.c.adhoc.push(a);
    x.log('Ad hoc invoice ' + a.no + ' created for "' + name + '" (' + L.money(amount) + ')', { fin: true });
  } },
  /* ad spend, month by month:
     1. bill the ad budget whenever it suits (it need not wait for the spend);
     2. record what was actually spent as it comes in, then close the month;
     3. any unspent budget becomes a credit: deducted from next month's ad invoice, or added to next month's budget.
     Top-ups paid on a team member's own card become a claim in their Fees & payouts. */
  'ads-topup': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, ym = str(p.ym, 7); if (!/^\d{4}-\d{2}$/.test(ym)) refuse('Choose the month.');
    c.ads = c.ads || { months: {} }; const mo = c.ads.months[ym] = c.ads.months[ym] || { topups: [] }; mo.topups = mo.topups || [];
    if (p.del) { const t = mo.topups.find(z => z.id === str(p.del, 40)) || refuse('That top-up no longer exists.');
      const f = t.fee && x.fees.find(z => z.id === t.fee); if (f && f.paid) refuse('This top-up has already been paid back, so it cannot be removed.');
      if (f) { x.fees.splice(x.fees.indexOf(f), 1); x.save.fees = true; } mo.topups = mo.topups.filter(z => z !== t); x.log('Removed an ad spend top-up for ' + ym, { internal: true, fin: true }); return; }
    const amount = Math.round((Number(p.amount) || 0) * 100) / 100, date = str(p.date, 10);
    if (!(amount > 0)) refuse('Enter the amount.'); if (!isDate(date)) refuse('Choose the date.');
    const holder = str(p.holder, 40), m = holder ? x.team.find(z => z.id === holder) || refuse('That card holder is no longer on the team.') : null;
    const t = { id: rid('t'), date, amount, platform: str(p.platform, 40) || 'Meta', note: str(p.note, 200), holder, by: x.me.name, at: x.now };
    if (m) { const f = { id: rid('f'), kind: 'item', reimb: true, member: m.id, cid: c.id, svc: '', m: 0, taskId: '', stage: null, item: 'Ad spend paid on your card · ' + t.platform + ' · ' + (+date.slice(8, 10)) + ' ' + L.MONTHS[+date.slice(5, 7) - 1].slice(0, 3) + ' ' + date.slice(0, 4), amount, rule: 'all', pct: 0, base: 0, note: t.note, paid: 0, notified: 0, created: x.now }; x.fees.push(f); x.save.fees = true; t.fee = f.id; }
    mo.topups.push(t);
    x.log('Recorded ' + L.money(amount) + ' of ad spend paid on ' + (m ? m.name + '\'s card' : 'the company card') + ' for ' + ym, { internal: true, fin: true });
  } },
  'ads-bill': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, ym = str(p.ym, 7); if (!/^\d{4}-\d{2}$/.test(ym)) refuse('Choose the month.');
    if (c.quote.status !== 'accepted') refuse('Accept the quotation first.');
    c.ads = c.ads || { months: {} }; const mo = c.ads.months[ym] = c.ads.months[ym] || { topups: [] };
    if (mo.inv && L.adhocOf(c, mo.inv)) refuse('This month already has an ad spend invoice.');
    const lines = (Array.isArray(p.lines) ? p.lines : []).slice(0, 10).map(l => ({ name: str(l && l.name, 80), amount: Math.round((Number(l && l.amount) || 0) * 100) / 100 })).filter(l => l.name && l.amount > 0);
    if (!lines.length) refuse('Enter the ad budget for at least one platform.');
    const gst = p.gst === 'excl' ? 'excl' : 'incl', rate = Math.min(30, Math.max(0, Number(p.rate) || 9)), sub = Math.round(lines.reduce((a, l) => a + l.amount, 0) * 100) / 100;
    const gstAmt = gst === 'excl' ? Math.round(sub * rate) / 100 : Math.round(sub * rate / (100 + rate) * 100) / 100, gross = gst === 'excl' ? Math.round((sub + gstAmt) * 100) / 100 : sub;
    const date = isDate(str(p.date, 10)) ? str(p.date, 10) : today(), dueD = isDate(str(p.due, 10)) ? str(p.due, 10) : '';
    if (dueD && isDate(date) && dueD < date) refuse('The due date cannot be before the invoice date.');
    const [y, m] = ym.split('-').map(Number), k = c.adhoc.filter(a => a.ads).length + 1;
    const a = { id: c.id + '-ad' + rid(''), no: c.quote.no + '-AD' + k, name: 'Ad spend · ' + L.MONTHS[m - 1] + ' ' + y, amount: gross, status: 'pending', date, due: dueD, s: null, ads: { ym, lines, gst, rate, sub, gstAmt, gross } };
    c.adhoc.push(a); mo.inv = a.id;
    x.log('Ad spend invoice ' + a.no + ' for ' + L.MONTHS[m - 1] + ' ' + y + ' (' + L.money(gross) + ')', { fin: true });
    return { id: a.id };
  } },
  'ads-undo': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, ym = str(p.ym, 7), mo = c.ads && c.ads.months[ym], a = mo && mo.inv && L.adhocOf(c, mo.inv); if (!a) refuse('This month has no ad spend invoice.');
    if (a.status === 'paid' || (a.parts || []).length) refuse('This invoice already has a payment, so it cannot be undone.');
    c.adhoc = c.adhoc.filter(z => z !== a); delete mo.inv;
    x.log('Removed ad spend invoice ' + a.no, { fin: true });
  } },
  'ads-dates': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, mo = c.ads && c.ads.months[str(p.ym, 7)], a = mo && mo.inv && L.adhocOf(c, mo.inv); if (!a) refuse('This month has no ad spend invoice.');
    const date = str(p.date, 10), dueD = str(p.due, 10); if (!isDate(date)) refuse('Choose the invoice date.'); if (dueD && !isDate(dueD)) refuse('That due date is not valid.');
    if (dueD && dueD < date) refuse('The due date cannot be before the invoice date.');
    a.date = date; a.due = dueD; x.log('Changed the dates on ad spend invoice ' + a.no, { internal: true, fin: true });
  } },
  'ads-spent': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, ym = str(p.ym, 7), mo = c.ads && c.ads.months[ym], a = mo && mo.inv && L.adhocOf(c, mo.inv); if (!a) refuse('Bill the ad budget for this month first.');
    const raw = Math.round((Number(p.spent) || 0) * 100) / 100; if (raw < 0) refuse('Enter what was spent.');
    const r = a.ads.rate, sg = p.gst === 'incl' ? 'incl' : 'excl', pre = sg === 'incl' ? Math.round(raw / (1 + r / 100) * 100) / 100 : raw, gross = sg === 'incl' ? raw : Math.round(raw * (1 + r / 100) * 100) / 100;
    const holder = str(p.holder, 40), m = holder ? x.team.find(z => z.id === holder) || refuse('That card holder is no longer on the team.') : null;
    const old = mo.claim && x.fees.find(z => z.id === mo.claim);
    if (old && old.paid && (old.member !== holder || old.amount !== gross)) refuse('The card claim for this month has already been paid back, so it cannot change.');
    if (old && !old.paid && (!m || old.member !== m.id)) { x.fees.splice(x.fees.indexOf(old), 1); delete mo.claim; x.save.fees = true; }
    if (m && gross > 0) { const [y, mn] = ym.split('-').map(Number), item = 'Ad spend paid on your card · ' + L.MONTHS[mn - 1] + ' ' + y;
      let f = mo.claim && x.fees.find(z => z.id === mo.claim);
      if (!f) { f = { id: rid('f'), kind: 'item', reimb: true, member: m.id, cid: c.id, svc: '', m: 0, taskId: '', stage: null, item, amount: gross, rule: 'all', pct: 0, base: 0, note: '', paid: 0, notified: 0, created: x.now }; x.fees.push(f); mo.claim = f.id; }
      else if (!f.paid) { f.amount = gross; f.item = item; }
      x.save.fees = true; }
    else if (old && !old.paid) { x.fees.splice(x.fees.indexOf(old), 1); delete mo.claim; x.save.fees = true; }
    Object.assign(mo, { spent: pre, spentRaw: raw, spentGst: sg, spentGross: gross, holder, spentAt: x.now });
    x.log('Ad spend for ' + ym + ': ' + L.money(gross) + ' incl. GST, paid on ' + (m ? m.name + '\'s card (claim in Fees & payouts)' : 'the company card'), { internal: true, fin: true });
  } },
  // what the ads actually spent, as Ads Manager shows it (can be less than the budget billed or what went on the card); the Advertising report uses it when no figures are typed there
  'ads-actual': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, ym = str(p.ym, 7), mo = c.ads && c.ads.months[ym]; if (!mo) refuse('Bill the ad budget for this month first.');
    const blank = v => v === '' || v === null || v === undefined, amt = blank(p.amount) ? null : Math.round(Number(p.amount) * 100) / 100, res = blank(p.results) ? null : Math.round(Number(p.results));
    if (amt !== null && !(amt >= 0)) refuse('Enter the amount spent.'); if (res !== null && !(res >= 0)) refuse('Enter the number of results, or leave it empty.');
    if (amt === null) { delete mo.actual; delete mo.actualRes; delete mo.actualAt; x.log('Cleared the actual ad spend for ' + ym, { internal: true, fin: true }); return; }
    Object.assign(mo, { actual: amt, actualRes: res, actualAt: x.now });
    // one figure everywhere: the Advertising report for the month shows the same spend and results
    const rp = (c.adReports || {})[ym]; if (rp) { rp.ads = Object.assign({}, rp.ads, { spend: amt }, res !== null ? { results: res } : {}); rp.at = x.now; }
    x.log('Actual ad spend for ' + ym + ': ' + L.money(amt) + (res !== null ? ', ' + res + ' results' : '') + ' (from Ads Manager)', { internal: true, fin: true });
  } },
  // once, after the two were linked: where the Ad spend card was updated after the report, the report takes the card's figures
  'ads-sync': { roles: ADMIN, client: true, fn(x) { let n = 0;
    Object.entries((x.c.ads || {}).months || {}).forEach(([ym, mo]) => { const rp = (x.c.adReports || {})[ym]; if (!rp || mo.actual === undefined || mo.actual === null) return;
      if (String(mo.actualAt || '') > String(rp.at || '')) { rp.ads = Object.assign({}, rp.ads, { spend: mo.actual }, mo.actualRes !== null && mo.actualRes !== undefined ? { results: mo.actualRes } : {}); rp.at = mo.actualAt; n++; } });
    return { n }; } },
  // a short note printed on an invoice (monthly or ad hoc), which the client sees
  'inv-note': { roles: ADMIN, client: true, fn(x, p) {
    const src = p.id ? L.adhocOf(x.c, str(p.id, 60)) : L.inv(x.c, int(p.m)); if (!src) refuse('Invoice not found.');
    src.note = str(p.note, 600); x.log((src.note ? 'Added a note to' : 'Removed the note from') + ' invoice ' + src.no, { internal: true, fin: true });
  } },
  'ah-sent': { roles: ADMIN, client: true, async fn(x, p) { const a = L.adhocOf(x.c, p.id) || refuse('Invoice not found.'); const again = a.status !== 'pending'; if (a.status === 'pending') a.status = 'sent';
    const em = a.quick && String(a.quick.to.email || '').trim().toLowerCase();
    if (em) { x.extraMails = [await quickInvoiceMail(x.cl, a, em)]; const cc = a.quick.to.cc ? ' (cc ' + a.quick.to.cc + ')' : ''; x.log('Invoice ' + a.no + ' (' + L.money(a.amount) + ') ' + (again ? 'emailed again' : 'sent') + ' to ' + em + cc, { fin: true, internal: true }); return { to: em + cc }; }
    x.log('Invoice ' + a.no + ' (' + L.money(a.amount) + ') sent', { fin: true }); return { to: '', quick: !!a.quick }; } },
  'ah-paid': { roles: ADMIN, client: true, fn(x, p) {
    const a = L.adhocOf(x.c, p.id) || refuse('Invoice not found.'); if (a.status === 'paid') refuse('This invoice is already paid.'); if (a.deposit && p.mode === 'deposit') refuse('Choose how the deposit was paid.'); const how = payWith(x, a, a.amount, p); x.log((a.status === 'paid' ? 'Invoice ' + a.no + ' paid' : 'Part payment on invoice ' + a.no) + how + (a.s ? '. The "' + L.short(a.s) + '" deliverable is active' : ''), { fin: true });
    // a paid deposit opens preparation, so kick-off and set-up can start
    if (a.deposit && x.c.prep !== 'open') { A['prep-start'].fn(x); return { prepOpened: true }; }
  } },
  'dep-refund': { roles: ADMIN, client: true, fn(x, p) {
    const di = L.depositInv(x.c) || refuse('This project has no deposit.'); const bal = L.depBalance(x.c); if (bal <= 0) refuse('There is no deposit balance to refund.');
    const amount = int(p.amount); if (amount <= 0) refuse('Enter the amount refunded.'); if (amount > bal) refuse('The deposit balance is ' + L.money(bal) + '.');
    const date = isDate(str(p.date, 10)) ? str(p.date, 10) : isoToday(), mode = PAYMODE[p.mode] ? p.mode : 'bank';
    (di.uses = di.uses || []).push({ id: rid('u'), type: 'refund', amount, date, mode, ref: str(p.ref, 80), note: str(p.note, 200), by: x.me.name, at: x.now });
    x.log('Refunded ' + L.money(amount) + ' of deposit ' + di.no + ' by ' + PAYMODE[mode] + ' on ' + date + (amount === bal ? '. The deposit is fully refunded' : '. Balance ' + L.money(bal - amount)), { fin: true });
    return { amount, bal: bal - amount };
  } },
  /* a quotation confirmed outside the portal (e.g. a signed PDF): record who signed and when, for the client's Proposal page */
  'q-signed': { roles: ADMIN, client: true, fn(x, p) {
    const q = x.c.quote; if (q.status !== 'accepted') refuse('Only an accepted quotation can have a signed copy recorded.'); if (q.acceptedBy) refuse('This quotation was signed in the portal.');
    if (p.clear) { delete q.signed; x.log('Removed the signed-copy record for quotation ' + q.no, { internal: true }); return; }
    const name = str(p.name, 120); if (name.length < 2) refuse('Type the name of the person who signed.');
    const date = str(p.date, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) refuse('Choose the date it was signed.'); if (date > x.now.slice(0, 10)) refuse('The signing date cannot be in the future.');
    q.signed = { name, date, by: x.me.name, at: x.now }; x.log('Recorded quotation ' + q.no + ' as signed by ' + name + ' on ' + date, { internal: true });
  } },
  'dep-note': { roles: ADMIN, client: true, fn(x, p) { const di = L.depositInv(x.c) || refuse('This project has no deposit.'); di.notes = str(p.notes, 1000); x.log('Updated the notes on deposit ' + di.no, { internal: true, fin: true }); } },
  'pay-undo': { roles: ADMIN, client: true, fn(x, p) {
    const t = p.id ? L.adhocOf(x.c, str(p.id, 60)) : L.inv(x.c, int(p.m)); if (!t) refuse('Invoice not found.');
    const q = (t.parts || []).find(z => z.id === str(p.part, 40)) || refuse('That payment no longer exists.'), total = t.m ? L.invTotal(x.c, t.m) : t.amount;
    if (q.useId) { const di = L.depositInv(x.c); if (di) di.uses = (di.uses || []).filter(u => u.id !== q.useId); }
    t.parts = t.parts.filter(z => z !== q); repay(t, total);
    x.log('Took back the payment of ' + L.money(q.amount) + ' on invoice ' + t.no + ' (' + q.date + '). The invoice is ' + (t.status === 'partial' ? 'part paid' : 'unpaid') + ' again', { internal: true, fin: true });
  } },
  'dep-undo': { roles: ADMIN, client: true, fn(x, p) {
    const di = L.depositInv(x.c) || refuse('This project has no deposit.'), u = (di.uses || []).find(z => z.id === p.id) || refuse('That entry no longer exists.');
    if (u.type === 'utilise') { const t = x.c.invoices.find(i => i.no === u.inv) || x.c.adhoc.find(a => a.no === u.inv); if (t) { const total = t.m ? L.invTotal(x.c, t.m) : t.amount; if (t.parts && t.parts.length) { t.parts = t.parts.filter(q => q.useId !== u.id && !(q.fromDeposit && !q.useId && q.fromDeposit === u.amount)); repay(t, total); } else if (t.status === 'paid') { t.status = t.pay && t.pay.prev === 'sent' ? 'sent' : 'pending'; t.pay = null; t.paidAt = ''; } } }
    di.uses = di.uses.filter(z => z !== u); x.log('Undid ' + (u.type === 'refund' ? 'the refund of ' : 'using ') + L.money(u.amount) + ' of deposit ' + di.no + (u.type === 'utilise' ? ' for invoice ' + u.inv + ', which is unpaid again' : ''), { fin: true });
  } },
  't-approve-set': { roles: ADMIN, client: true, fn(x, p) {
    const t = openTask(x, p.id), on = !!p.on;
    if (L.staged(t)) refuse('This task has steps. Its steps say where the client approves.');
    if (t.owner !== 'gioia') refuse('This task is for the client to do.');
    if (t.status === 'done') refuse('This task is already completed.');
    if (!!t.approve === on) return;
    t.approve = on;
    // turning it off while it sits with the client brings it back to the team
    if (!on && ['awaiting', 'changes', 'approved'].includes(t.status)) t.status = 'progress';
    hist(x, t, on ? 'Client approval turned on' : 'Client approval turned off');
    x.log((on ? 'Turned on client approval for "' : 'Turned off client approval for "') + t.title + '"', { internal: true });
  } },
  't-submit': { roles: STAFF, client: true, fn(x, p) { const t = openTask(x, p.id); if (L.staged(t)) refuse('This task moves step by step. Complete the current step instead.'); if (t.owner !== 'gioia' || !t.approve) refuse('This task does not need approval.'); t.status = 'awaiting'; if (!t.assignee) t.assignee = x.me.id; hist(x, t, 'Submitted for client review'); x.log('Submitted "' + t.title + '" for client review'); } },
  't-done': { roles: STAFF, client: true, fn(x, p) { const t = openTask(x, p.id); if (L.staged(t) && L.stepGate(t) < t.stages.length) refuse('A client step is still open on this task. It can be completed once the client has done their part.'); if (L.needsApproval(t)) refuse('This task is waiting for the client\'s approval.'); if (L.staged(t)) { t.stages.forEach(s => { s.done = true; }); t.stage = t.stages.length; } t.status = 'done'; hist(x, t, t.owner === 'client' ? 'Marked as received' : 'Marked as completed'); x.log('Marked "' + t.title + '" as ' + (t.owner === 'client' ? 'received' : 'completed')); } },
  't-status': { roles: STAFF, client: true, fn(x, p) { const t = openTask(x, p.id); if (L.needsApproval(t) && ['approved', 'done'].includes(p.status)) refuse('Only the client can approve this. It can be completed once they have.'); if (!L.statusOptions(t).includes(p.status)) refuse(L.staged(t) ? 'This task follows its steps. Change the current step instead.' : 'That status does not apply to this task.'); if (t.status === p.status) return; t.status = p.status; if (L.staged(t)) { const cs = L.curStage(t); if (cs && cs.owner === 'client') cs.kind = { cdraft: 'draft', creview: 'review', awaiting: 'approve' }[p.status] || cs.kind; t.approve = t.stages.some(z => z.kind === 'approve'); } hist(x, t, 'Status changed to ' + L.STATUS[t.status]); x.log('Changed "' + t.title + '" to ' + L.STATUS[t.status]); } },
  /* admins can remind whoever has a task right now (the current step's person, the assignee, or the client) */
  't-nudge': { roles: ADMIN, client: true, fn(x, p) {
    const t = task(x, p.id); if (t.status === 'done') refuse('This task is already completed.');
    if (t.nudgedAt && Date.now() - Date.parse(t.nudgedAt) < 30 * 60 * 1000) refuse('A reminder for this task was sent less than 30 minutes ago.');
    const s = L.curStage(t), onClient = L.staged(t) ? !!s && s.owner === 'client' : t.owner === 'client' || ['cdraft', 'creview', 'awaiting'].includes(t.status);
    const mid = onClient ? '' : (L.staged(t) && s && s.assignee) || t.assignee, m = mid && x.team.find(z => z.id === mid);
    if (!onClient && !m) refuse('Nobody is assigned to this task yet. Assign someone first.');
    if (onClient && !x.c.email) refuse('This client has no email address yet.');
    const note = str(p.note, 400); t.nudgedAt = x.now; hist(x, t, 'Reminder sent to ' + (onClient ? (x.c.contact || 'the client') : m.name));
    const what = (L.staged(t) && s ? s.title + ' (' + t.title + ')' : t.title);
    if (onClient) x.log('Reminder: "' + what + '" is waiting for you' + (note ? ': ' + note : ''), { who: 'Gioia', rem: true, to: [] });
    else x.log('Reminder: "' + what + '" is waiting for you' + (note ? ': ' + note : ''), { who: 'Gioia', internal: true, priv: m.id, rem: true });
    return { to: onClient ? 'client' : m.id, name: onClient ? (x.c.contact || x.c.company) : m.name, note };
  } },
  /* postpone or bring forward work: move a task (or every unfinished task of a month) to another month of the same service.
     Due dates move by the same number of months, kept within the target month. */
  /* project expenses other than team fees (printing, a photoshoot, ad spend): admins only, counted in the project's profit */
  'exp-save': { roles: ADMIN, client: true, async fn(x, p) {
    const c = x.c; c.expenses = c.expenses || [];
    const name = str(p.name, 120) || refuse('Name the expense.'), amount = Math.round((Number(p.amount) || 0) * 100) / 100, date = str(p.date, 10);
    if (!(amount > 0)) refuse('Enter the amount.');
    if (!isDate(date)) refuse('Choose the date.');
    const e = p.id ? c.expenses.find(z => z.id === str(p.id, 40)) || refuse('That expense no longer exists.') : null;
    const rec = Object.assign({ name, amount, date, category: str(p.category, 60), note: str(p.note, 300) }, paidByOf(x, p, e));
    if (p.file) { rec.file = str(p.file, 200); rec.fileName = str(p.fileName, 200); }
    if (e) { if (!p.file && !p.dropFile) { rec.file = e.file; rec.fileName = e.fileName; } await syncClaim(x, Object.assign({}, e, rec), c.id, ''); Object.assign(e, rec, { claim: x.claimId || undefined }); if (!e.claim) delete e.claim; x.log('Updated the expense ' + name + ' (' + L.money(amount) + ')', { internal: true, fin: true }); }
    else { const n = Object.assign({ id: rid('x'), at: x.now, by: x.me.name }, rec); await syncClaim(x, n, c.id, ''); if (x.claimId) n.claim = x.claimId; c.expenses.push(n); x.log('Added the expense ' + name + ' (' + L.money(amount) + ')', { internal: true, fin: true }); }
  } },
  // general business expenses: not tied to any client or project
  'bexp-save': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'bizexp', []);
    const name = str(p.name, 120) || refuse('Name the expense.'), amount = Math.round((Number(p.amount) || 0) * 100) / 100, date = str(p.date, 10);
    if (!(amount > 0)) refuse('Enter the amount.');
    if (!isDate(date)) refuse('Choose the date.');
    const e = p.id ? list.find(z => z.id === str(p.id, 40)) || refuse('That expense no longer exists.') : null;
    const rec = Object.assign({ name, amount, date, category: str(p.category, 60), note: str(p.note, 300), fund: fundAcct(p.fund || 'gioia'), files: fundFiles(p.files) }, paidByOf(x, p, e));
    // who the money went to, e.g. Grab for transport; an older screen that does not send it keeps what was there
    rec.payee = p.payee !== undefined ? str(p.payee, 120) : e ? e.payee || '' : ''; if (!rec.payee) refuse('Say who it was paid to.');
    if (e) { await syncClaim(x, Object.assign({}, e, rec), '', rec.fund); Object.assign(e, rec); if (x.claimId) e.claim = x.claimId; else delete e.claim; }
    else { const n = Object.assign({ id: rid('bx'), at: x.now, by: x.me.name }, rec); await syncClaim(x, n, '', rec.fund); if (x.claimId) n.claim = x.claimId; list.push(n); }
    await setKV(x.cl, 'bizexp', list);
    x.log((e ? 'Updated' : 'Added') + ' the business expense ' + name + ' (' + L.money(amount) + ')', { internal: true, fin: true, cid: '', bx: e ? e.id : list[list.length - 1].id });
  } },
  /* Funds: the three bank accounts (GIOIA, The Ladies Cue, The Babies Cue). Expenses are the business expenses above (with an account);
     income and transfers live in kv funds.tx; each account has an opening balance from a date, and only records from that date count */
  'fund-open': { roles: ADMIN, async fn(x, p) {
    const f = await getKV(x.cl, 'funds', { open: {}, tx: [] }), k = fundAcct(p.acct), amount = Math.round((Number(p.amount) || 0) * 100) / 100, date = str(p.date, 10);
    if (!isFinite(amount)) refuse('Enter the opening balance.'); if (!isDate(date)) refuse('Choose the date the balance is from.');
    f.open = f.open || {}; f.open[k] = { amount, date }; await setKV(x.cl, 'funds', f);
    x.log('Set the opening balance of ' + FUND_NAME[k] + ' to ' + L.money(amount) + ' from ' + date, { internal: true, fin: true, cid: '' });
  } },
  'fund-save': { roles: ADMIN, async fn(x, p) {
    const f = await getKV(x.cl, 'funds', { open: {}, tx: [] }); f.tx = f.tx || [];
    const kind = p.kind === 'xfer' ? 'xfer' : 'in', amount = Math.round((Number(p.amount) || 0) * 100) / 100, date = str(p.date, 10), acct = fundAcct(p.acct);
    if (!(amount > 0)) refuse('Enter the amount.'); if (!isDate(date)) refuse('Choose the date.');
    const rec = { kind, acct, date, amount, desc: str(p.desc, 160), category: kind === 'in' ? str(p.category, 60) : '', note: str(p.note, 500), files: fundFiles(p.files) };
    // who the money came from (income only); an older screen that does not send it keeps what was there
    if (kind === 'in') { const old = p.id ? (f.tx.find(z => z.id === str(p.id, 40)) || {}).from || '' : ''; rec.from = p.from !== undefined ? str(p.from, 120) : old; if (!rec.from) refuse('Say who the money came from.'); }
    if (kind === 'xfer' && p.inv) rec.inv = str(p.inv, 80);
    if (kind === 'xfer') { rec.to = fundAcct(p.to); if (rec.to === acct) refuse('Choose two different accounts.'); if (!rec.desc) rec.desc = 'Transfer'; }
    else if (!rec.desc) refuse('Say what the income is.');
    const e = p.id ? f.tx.find(z => z.id === str(p.id, 40)) || refuse('That record no longer exists.') : null;
    if (e) Object.assign(e, rec, { edAt: x.now, edBy: x.me.name }); else f.tx.push(Object.assign({ id: rid('ft'), at: x.now, by: x.me.name }, rec));
    await setKV(x.cl, 'funds', f);
    x.log((e ? 'Updated' : 'Recorded') + (kind === 'xfer' ? ' a transfer of ' + L.money(amount) + ' from ' + FUND_NAME[acct] + ' to ' + FUND_NAME[rec.to] : ' income of ' + L.money(amount) + ' into ' + FUND_NAME[acct]), { internal: true, fin: true, cid: '', ft: e ? e.id : f.tx[f.tx.length - 1].id, fk: kind });
    return { id: e ? e.id : f.tx[f.tx.length - 1].id };
  } },
  'fund-del': { roles: ADMIN, async fn(x, p) {
    const f = await getKV(x.cl, 'funds', { open: {}, tx: [] }), e = (f.tx || []).find(z => z.id === str(p.id, 40)) || refuse('That record no longer exists.');
    f.tx = f.tx.filter(z => z !== e); await setKV(x.cl, 'funds', f);
    x.log('Removed ' + (e.kind === 'xfer' ? 'the transfer of ' + L.money(e.amount) + ' from ' + FUND_NAME[e.acct] + ' to ' + FUND_NAME[e.to] : 'the income ' + e.desc + ' (' + L.money(e.amount) + ')'), { internal: true, fin: true, cid: '' });
  } },
  'bexp-del': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'bizexp', []), e = list.find(z => z.id === str(p.id, 40)) || refuse('That expense no longer exists.');
    await dropClaim(x, e);
    await setKV(x.cl, 'bizexp', list.filter(z => z !== e)); x.log('Removed the business expense ' + e.name, { internal: true, fin: true, cid: '' });
  } },
  'exp-del': { roles: ADMIN, client: true, async fn(x, p) {
    const c = x.c, e = (c.expenses || []).find(z => z.id === str(p.id, 40)) || refuse('That expense no longer exists.');
    await dropClaim(x, e);
    c.expenses = c.expenses.filter(z => z !== e); x.log('Removed the expense ' + e.name, { internal: true, fin: true });
  } },
  't-month': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, to = int(p.to), ids = p.id ? [str(p.id, 40)] : c.tasks.filter(t => t.svc === str(p.svc, 60) && t.m === int(p.from) && t.status !== 'done').map(t => t.id);
    if (!(to >= 1 && to <= c.quote.months)) refuse('Choose a month within the contract.');
    if (!ids.length) refuse('There are no unfinished tasks to move.');
    let n = 0;
    for (const id of ids) {
      const t = task(x, id);
      if (['general', 'prep'].includes(t.svc) || t.adhoc || !(t.m >= 1)) refuse('"' + t.title + '" is not part of a monthly deliverable, so it has no month to move.');
      if (t.status === 'done') refuse('"' + t.title + '" is already completed.');
      if (t.m === to) continue;
      const from = t.m;
      if (t.due) { const a = L.ym(c, to), d = Math.min(+t.due.slice(8, 10), new Date(Date.UTC(a.y, a.mo + 1, 0)).getUTCDate()); t.due = a.y + '-' + String(a.mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
      t.carried = to > from ? { from: t.carried && t.carried.from < to ? t.carried.from : from, at: x.now } : (t.carried && t.carried.from < to ? t.carried : null); if (!t.carried) delete t.carried;
      t.m = to; n++;
      hist(x, t, 'Moved from ' + L.mName(c, from) + ' to ' + L.mName(c, to));
      if (p.id) x.log('Moved "' + t.title + '" from ' + L.mName(c, from) + ' to ' + L.mName(c, to), { internal: true });
    }
    if (!p.id && n) x.log('Moved ' + n + ' unfinished task' + (n === 1 ? '' : 's') + ' from ' + L.mName(c, int(p.from)) + ' to ' + L.mName(c, to), { internal: true });
    if (n && to > int(p.from || 0)) x.log('Carried forward to ' + L.mName(c, to) + ': ' + ids.map(id => '"' + task(x, id).title + '"').join(', '));
    return { n };
  } },
  // calendar: when a task's content goes live, and on which platform
  // when the client's work opens: month by month as each invoice is paid, or every committed month once the first payment is in
  'q-unlock': { roles: ADMIN, client: true, fn(x, p) {
    const q = x.c.quote; if (q.status !== 'accepted') refuse('Accept the quotation first.');
    q.unlockAll = !!p.all;
    x.log(q.unlockAll ? 'Set the work to open for all ' + q.committed + ' months once the first payment is in' : 'Set the work to open month by month, as each invoice is paid', { internal: true });
  } },
  't-post': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id), d = str(p.date, 10), pf = String(p.platform || '').split(',').map(z => z.trim().slice(0, 40)).filter(Boolean).slice(0, 10).join(', ');
    if (d && !isDate(d)) refuse('That is not a valid date.');
    t.post = d ? Object.assign({ date: d, platform: pf }, t.post && t.post.pub ? { pub: t.post.pub } : {}) : null;
    x.log(d ? 'Scheduled "' + t.title + '" to go live on ' + d + (pf ? ' (' + pf + ')' : '') : 'Cleared the go-live date for "' + t.title + '"');
  } },
  // calendar: confirm a post has actually gone live (or undo that)
  't-published': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id); if (!t.post || !t.post.date) refuse('Set the go-live date first.');
    if (p.undo) { delete t.post.pub; x.log('Marked "' + t.title + '" as not published yet', { internal: true }); return; }
    t.post.pub = { at: x.now, by: x.me.name }; x.log('Published "' + t.title + '"' + (t.post.platform ? ' on ' + t.post.platform : ''));
  } },
  // calendar: visits (KOM appointments), booked or proposed for the client to confirm
  'ev-save': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c; c.events = c.events || [];
    if (!p.id && !hasVisits(c, visitSvc(x.catalogue))) refuse('This project has no service with visits. Tick "Includes visits" on the service in the Service catalogue first.');
    const dir = p.kid ? await getKV(x.cl, 'koms', []) : [], kd = p.kid ? dir.find(z => z.id === str(p.kid, 40)) || refuse('That KOM is no longer in the directory.') : null;
    const kom = (kd && kd.name) || str(p.kom, 120) || refuse('Say who is visiting.'), outlet = str(p.outlet, 120), attendee = str(p.attendee, 40), manager = str(p.manager, 120), note = str(p.note, 500), status = p.status === 'proposed' ? 'proposed' : p.status === 'asking' ? 'asking' : p.status === 'done' && p.id ? 'done' : 'confirmed';
    const bs = komBrands(c, x.catalogue), svc = str(p.svc, 60);
    // "Either brand": times offered to every brand; the first brand to confirm takes the visit
    const either = svc === '*' && !!c.kom && bs.length > 1;
    if (either && status !== 'proposed' && status !== 'asking') refuse('Either brand works with Ask KOM\'s availability or Client to Confirm. To record an off-line booking, choose the brand.');
    if (c.kom && bs.length > 1 && !either && !bs.some(b => b.id === svc)) refuse('Choose the brand for this visit.');
    const extra = { month: /^\d{4}-\d{2}$/.test(str(p.month, 7)) ? str(p.month, 7) : '', kid: kd ? kd.id : '', svc: either ? '' : c.kom ? (bs.some(b => b.id === svc) ? svc : (bs[0] || {}).id || '') : '', either, film: p.film !== false, treatment: str(p.treatment, 200), end: /^\d{2}:\d{2}$/.test(str(p.end, 5)) ? str(p.end, 5) : '' };
    if (attendee && !x.team.some(m => m.id === attendee)) refuse('That team member is no longer on the team.');
    // the on-site manager's fee for this visit, and the KOM's fee for this brand (admins only); the last ones used become the defaults
    if (x.me.role === 'admin' && c.kom !== undefined && p.mgrFee !== undefined && p.mgrFee !== null) { extra.mgrFee = Math.max(0, Math.round((Number(p.mgrFee) || 0) * 100) / 100); const k0 = komOf(c); k0.mgrFee = extra.mgrFee; c.kom = k0; }
    if (c.kom && extra.film && manager && x.team.some(m => m.id === manager)) { const k0 = komOf(c); k0.manager = manager; c.kom = k0; }
    if (x.me.role === 'admin' && extra.kid && !either && p.komFee !== undefined && p.komFee !== null && p.komFee !== '') { const k0 = komOf(c), g = engOf(k0, extra.kid, extra.svc), amt = Math.max(0, Math.round((Number(p.komFee) || 0) * 100) / 100); g.amount = amt; g.pay = amt > 0 ? (g.pay === 'both' ? 'both' : 'paid') : (g.pay === 'paid' ? 'free' : g.pay); c.kom = k0; }
    const slots = (Array.isArray(p.slots) ? p.slots : []).slice(0, 12).map(z => ({ date: str(z && z.date, 10), time: str(z && z.time, 5), outlet: z && z.outlet !== undefined ? str(z.outlet, 120) : outlet })).filter(z => z.date);
    if (status === 'asking') { slots.length = 0; slots.push({ date: '', time: '', outlet }); }
    else if (!slots.length) refuse('Choose the date.');
    slots.forEach(z => { if (status !== 'asking' && !isDate(z.date)) refuse('That is not a valid date.'); if (z.time && !/^\d{2}:\d{2}$/.test(z.time)) refuse('That is not a valid time.'); });
    { const prev = p.id ? c.events.find(z => z.id === str(p.id, 40)) : null, was = prev && ['confirmed', 'done'].includes(prev.status) && prev.kid === extra.kid && prev.svc === extra.svc;
      if (['confirmed', 'done'].includes(status) && !either && !was && visitLimit(x, c, extra.kid, extra.svc, prev ? [prev.id].concat(prev.gid ? [prev.gid] : []) : [], p.over)) extra.overPkg = true; }
    const when = z => z.date + (z.time ? ' ' + z.time : ''), what = kom + (outlet ? ' at ' + outlet : '');
    if (p.id) {
      const e = c.events.find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.');
      if (e.gid || slots.length > 1 || e.status === 'counter' || (e.status === 'asking' && status !== 'asking')) {
        // the times offered together are edited together: replace the whole set
        c.events = c.events.filter(z => z !== e && !(e.gid && z.gid === e.gid));
        const gid = slots.length > 1 ? (e.gid || rid('g')) : '';
        const hist = (e.hist || []).concat(e.date && (e.date !== slots[0].date || (e.time || '') !== (slots[0].time || '') || (e.outlet || '') !== (slots[0].outlet || '')) ? [{ at: x.now, by: x.me.name, date: e.date, time: e.time || '', outlet: e.outlet || '', status: e.status }] : []);
        slots.forEach(z => c.events.push(Object.assign({ id: rid('e'), gid, kom, outlet: z.outlet, attendee, manager, note, status, date: z.date, time: z.time, by: x.me.name, at: x.now }, extra, { sent: e.sent || {} }, e.steps ? { steps: e.steps } : {}, e.ticks ? { ticks: e.ticks } : {}, hist.length ? { hist } : {})));
        x.log(status === 'asking' ? 'Asking ' + kom + ' for her available times' : status === 'proposed' ? 'Offered ' + (slots.length === 1 ? 'a new time' : slots.length + ' times') + ' for the visit by ' + what + '. Please confirm ' + (slots.length === 1 ? 'it' : 'one') + ' on your calendar' : 'Booked a visit: ' + what + ', ' + when(slots[0]), status === 'asking' ? { internal: true, cal: true } : { cal: true });
        return { id: c.events[c.events.length - slots.length].id, reoffer: status === 'proposed' };
      }
      if (e.date && (e.date !== slots[0].date || (e.time || '') !== (slots[0].time || '') || (e.outlet || '') !== (slots[0].outlet || ''))) e.hist = (e.hist || []).concat([{ at: x.now, by: x.me.name, date: e.date, time: e.time || '', outlet: e.outlet || '', status: e.status }]);
      const invWas = e.invite && !e.invite.cancelled ? [e.date, e.time, e.outlet, e.manager, e.treatment, e.film, e.end].join('|') : null;
      Object.assign(e, { kom, outlet: slots[0].outlet, attendee, manager, note, status: ['hold', 'cancelled'].includes(e.status) && status === 'confirmed' ? e.status : status, date: slots[0].date, time: slots[0].time }, extra); // editing a past visit keeps it done (or on hold, or cancelled)
      if (invWas !== null && e.status === 'confirmed' && e.date && e.time && invWas !== [e.date, e.time, e.outlet, e.manager, e.treatment, e.film, e.end].join('|')) { const r = await visitInvite(x, c, e, 'update'); if (r.sent) { if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); x.log('Calendar invite updated for ' + e.kom, { cal: true, internal: true }); } }
      if (e.status === 'done' && e.kid && e.film !== false) { // a done filming visit: its unpaid manager fee follows the manager and amount set here
        const pre = e.kid + ':' + e.date + ':', f1 = visitFee(x, c, e), f0 = f1 && !(f1.paid > 0) ? f1 : null;
        if (f0 && e.manager && x.team.some(m => m.id === e.manager)) { f0.member = e.manager; f0.visitKey = pre + e.manager; f0.ev = e.id; if (e.mgrFee != null && e.mgrFee > 0) f0.amount = e.mgrFee; x.save.fees = true; }
        else if (!f1) mgrFeeFor(x, c, e); }
      x.log('Updated the visit: ' + what + ', ' + when(slots[0]) + (status === 'proposed' ? ' (to confirm)' : ''), { cal: true });
      return { id: e.id };
    }
    const gid = slots.length > 1 ? rid('g') : '';
    slots.forEach(z => c.events.push(Object.assign({ id: rid('e'), gid, kom, outlet: z.outlet, attendee, manager, note, status, date: z.date, time: z.time, by: x.me.name, at: x.now }, extra)));
    if (status === 'asking') x.log('Started a visit with ' + kom + ': asking her for her available times', { internal: true, cal: true });
    else if (status === 'proposed') x.log('Proposed ' + (slots.length === 1 ? 'a time' : slots.length + ' times') + ' for a visit by ' + what + '. Please confirm ' + (slots.length === 1 ? 'it' : 'one') + ' on your calendar', { cal: true });
    else x.log('Booked a visit: ' + what + ', ' + when(slots[0]), { cal: true });
  } },
  'ev-confirm': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That time is no longer on the calendar.');
    if (e.status === 'counter' && !x.staff) refuse('Gioia will confirm the time you suggested.');
    if (!['proposed', 'counter'].includes(e.status)) refuse(e.svc && e.eitherWas ? 'This time has already been taken for ' + String((komBrands(c, x.catalogue).find(b => b.id === e.svc) || {}).name || 'the other brand').replace(/\s*KOMs?\s*Campaigns?.*$/i, '') + '.' : 'This visit is already confirmed.');
    // a time offered to either brand: whoever confirms chooses the brand, and it becomes that brand's visit
    if (e.either) { const bs = komBrands(c, x.catalogue), b = bs.find(z => z.id === str(p.svc, 60)) || refuse('Choose the brand this visit is for.'); e.svc = b.id; e.either = false; e.eitherWas = true;
      if (e.gid) c.events.filter(z => z !== e && z.gid === e.gid).forEach(z => { z.svc = b.id; z.either = false; }); }
    if (visitLimit(x, c, e.kid, e.svc, [e.id].concat(e.gid ? [e.gid] : []), p.over)) e.overPkg = true;
    // the client says which treatment the KOM is getting when they confirm (different KOMs can have different treatments)
    const tr = str(p.treatment, 200); if (tr) e.treatment = tr; else if (!x.staff && e.kid && !e.treatment) refuse('Say which treatment or service the KOM is getting.');
    if (e.gid && tr) c.events.filter(z => z.gid === e.gid).forEach(z => { z.treatment = tr; });
    e.status = 'confirmed'; e.confirmedBy = x.staff ? x.me.name : (x.me.name || c.contact || 'Client'); e.confirmedAt = x.now; if (x.staff) { e.confirmedBehalf = true; e.confirmedFor = c.contact || 'the client'; } else delete e.confirmedBehalf;
    if (e.gid) c.events = c.events.filter(z => z === e || z.gid !== e.gid);
    x.log('Confirmed the visit: ' + e.kom + (e.outlet ? ' at ' + e.outlet : '') + ', ' + e.date + (e.time ? ' ' + e.time : '') + (e.eitherWas ? ', for ' + String((komBrands(c, x.catalogue).find(b => b.id === e.svc) || {}).name || 'the brand').replace(/\s*KOMs?\s*Campaigns?.*$/i, '') : ''), { cal: true, kid: e.kid || '', svc: e.svc || '' });
    // filming visit: next, check which team member is free to be the on-site manager; the calendar invite goes out once that is confirmed.
    // treatment-only visit (no manager): the invite goes out now (a visit today or later, with a time)
    if (e.film !== false) { e.mgrAsk = true; delete e.mgrOk; if (e.ticks) delete e.ticks.mgr; }
    if (e.film === false && autoInvite(x, e)) { const r = await visitInvite(x, c, e, 'new'); if (r.sent) { if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); x.log('Calendar invite sent for ' + e.kom + '\'s visit, ' + e.date + ' (' + r.to.length + ' people)' + (r.missing.length ? '. Not sent to: ' + r.missing.join(', ') : ''), { cal: true, internal: true }); } }
    return { ev: e };
  } },
  // none of the offered times work: the client suggests their own, and Gioia confirms it (or offers others)
  'ev-counter': { roles: ALL, client: true, fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.');
    if (!['proposed', 'counter'].includes(e.status)) refuse('This visit is already confirmed.'); // counter: the client changes the times they suggested
    // up to 3 times the client could do; Gioia confirms the one the KOM can make
    const note = str(p.note, 500), outlet = p.outlet !== undefined ? str(p.outlet, 120) : e.outlet;
    const raw = Array.isArray(p.slots) && p.slots.length ? p.slots : [{ date: p.date, time: p.time }], seen = {};
    const slots = raw.slice(0, 9).map(z => ({ date: str(z && z.date, 10), time: str(z && z.time, 5) })).filter(z => z.date || z.time);
    if (!slots.length || !isDate(slots[0].date)) refuse('Choose the date that suits you.');
    slots.forEach(z => { if (!isDate(z.date)) refuse('Choose the date for each time you gave, or leave the extra ones empty.'); if (z.time && !/^\d{2}:\d{2}$/.test(z.time)) refuse('That is not a valid time.'); });
    const uniq = slots.filter(z => { const k = z.date + ' ' + z.time; if (seen[k]) return false; seen[k] = 1; return true; });
    c.events = c.events.filter(z => z !== e && !(e.gid && z.gid === e.gid));
    const gid = uniq.length > 1 ? rid('g') : '', by = x.staff ? x.me.name : (x.me.name || c.contact || 'Client');
    const made = uniq.map(z => ({ id: rid('e'), gid, kom: e.kom, kid: e.kid || '', svc: e.svc || '', film: e.film !== false, treatment: e.treatment || '', sent: e.sent || {}, outlet, attendee: e.attendee, manager: e.manager || '', note: e.note, cnote: note, status: 'counter', date: z.date, time: z.time, by, at: x.now }));
    c.events.push(...made);
    x.log('Asked for another time for the visit by ' + e.kom + ': ' + uniq.map(z => z.date + (z.time ? ' ' + z.time : '')).join(' or ') + (outlet ? ' at ' + outlet : '') + (note ? ' ("' + note + '")' : ''), { cal: true, kid: e.kid || '' });
    return { ev: made[0] };
  } },
  'ev-del': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.');
    c.events = c.events.filter(z => z !== e);
    x.log('Removed the visit: ' + e.kom + (e.outlet ? ' at ' + e.outlet : '') + ', ' + e.date + (e.time ? ' ' + e.time : ''), { cal: true });
    if (e.invite && !e.invite.cancelled && e.date && e.time) { const r = await visitInvite(x, c, e, 'cancel'); if (r.sent) { if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); x.log('Calendar invite cancelled for ' + e.kom, { cal: true, internal: true }); } }
  } },
  // confirm the on-site manager for a booked visit (after checking who is free); this sends the calendar invite
  'ev-mgr': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.');
    const m = x.team.find(z => z.id === str(p.manager, 40)) || refuse('Choose the team member.');
    const was = e.manager; e.manager = m.id; if (was && was !== m.id) { const f = visitFee(x, c, e); if (f && !(f.paid > 0)) { f.member = m.id; f.visitKey = e.kid + ':' + e.date + ':' + m.id; x.save.fees = true; } }
    const r = await mgrConfirmed(x, c, e); return { to: r && r.to || [], missing: r && r.missing || [], sent: !!(r && r.mail) };
  } },
  // send (or send again) the calendar invite for a booked visit
  'ev-invite': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.');
    if (e.status !== 'confirmed') refuse('Only a booked visit can have a calendar invite.');
    if (!e.date || !e.time) refuse('Add the date and time first.');
    if (e.mgrAsk) refuse('Confirm the on-site manager first. The invite goes out when you do.');
    const r = await visitInvite(x, c, e, e.invite && !e.invite.cancelled ? 'update' : 'new'); if (!r.sent) refuse('Nobody to invite: ' + (r.missing.join(', ') || 'no emails found') + '.');
    if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); x.log('Calendar invite sent for ' + e.kom + '\'s visit, ' + e.date + ' (' + r.to.length + ' people)', { cal: true, internal: true });
    return { to: r.to, missing: r.missing };
  } },
  /* ---------- KOMs: one directory (kv koms), a shortlist on each KOM project, and a reel per KOM per project ----------
     c.kom = { limit, share, reelDays, rounds, postDays, brief, tags, shoot, manager, outlets, list: [{ kid, state: offered|picked }], eng: { [kid]: { pay, amount, product, reel } } }
     A project can use another project's shortlist (share), so one pick covers both brands. */
  'kom-save': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'koms', []), d = p.kom || {}, admin = x.me.role === 'admin';
    const k = d.id ? list.find(z => z.id === str(d.id, 40)) || refuse('That KOM is no longer in the directory.') : { id: rid('k'), at: x.now, by: x.me.name };
    const name = str(d.name, 80) || refuse('Give the KOM a name.'), ig = komHandle(d.ig), tt = komHandle(d.tiktok);
    if (ig && list.some(z => z !== k && z.ig === ig)) refuse('@' + ig + ' is already in the directory (' + list.find(z => z.ig === ig).name + ').');
    Object.assign(k, { name, ig, tiktok: tt, followers: str(d.followers, 20), collab: str(d.collab, 200), phone: str(d.phone, 30), email: str(d.email, 120).toLowerCase(), release: str(d.release, 20) });
    if (admin) ['kids', 'address', 'notes', 'fits'].forEach(f => { if (d[f] !== undefined) k[f] = str(d[f], f === 'notes' ? 3000 : 400); });
    if (!d.id) list.push(k); list.sort((a, b) => a.name.localeCompare(b.name));
    await setKV(x.cl, 'koms', list); x.log((d.id ? 'Updated ' : 'Added ') + name + (d.id ? ' in' : ' to') + ' the KOM directory', { internal: true, cid: '' });
    return { id: k.id };
  } },
  // the blacklist: KOMs Gioia will not work with again (for example after a no-show). Admins only; nobody else sees it.
  'ksteps-save': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), steps = {}; KSTEPS.forEach(s => { const id = str((p.steps || {})[s], 40); if (id) { if (!x.team.some(m => m.id === id)) refuse('That team member is no longer on the team.'); steps[s] = id; } });
    k.steps = steps; c.kom = k; x.log('Updated who does each step of the KOM visits', { internal: true });
  } },
  'kom-black': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'koms', []), k = list.find(z => z.id === str(p.id, 40)) || refuse('That KOM is no longer in the directory.');
    if (p.on) { const reason = str(p.reason, 300) || refuse('Give a reason, for example "Booked 2 Dec and did not turn up".'); k.black = { reason, at: x.now, by: x.me.name }; } else delete k.black;
    await setKV(x.cl, 'koms', list); x.log((p.on ? 'Blacklisted ' : 'Took off the blacklist: ') + k.name + (p.on ? ' (' + k.black.reason + ')' : ''), { internal: true, cid: '' });
  } },
  'kom-del': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'koms', []), k = list.find(z => z.id === str(p.id, 40)) || refuse('That KOM is no longer in the directory.');
    const used = (await allProjects(x.cl)).filter(c => c.kom && (c.kom.list || []).some(z => z.kid === k.id)); if (used.length) refuse(k.name + ' is on the shortlist of ' + used.map(c => c.company + ' · ' + c.name).join(', ') + '. Take her off the shortlist first.');
    await setKV(x.cl, 'koms', list.filter(z => z !== k)); x.log('Removed ' + k.name + ' from the KOM directory', { internal: true, cid: '' });
  } },
  // bring in many at once (from a sheet): matched by Instagram handle, then by phone; nothing is overwritten with a blank
  'kom-import': { roles: ADMIN, async fn(x, p) {
    const list = await getKV(x.cl, 'koms', []), rows = Array.isArray(p.rows) ? p.rows.slice(0, 2000) : []; let added = 0, updated = 0;
    rows.forEach(d => { const name = str(d.name, 80); if (!name) return; const ig = komHandle(d.ig), ph = str(d.phone, 30).replace(/\D/g, '');
      let k = list.find(z => (ig && z.ig === ig) || (ph && String(z.phone || '').replace(/\D/g, '') === ph));
      const isNew = !k; if (!k) { k = { id: rid('k'), name, at: x.now, by: x.me.name }; list.push(k); added++; } else updated++;
      const v = { name, ig, tiktok: komHandle(d.tiktok), followers: str(d.followers, 20), collab: str(d.collab, 200), phone: str(d.phone, 30), email: str(d.email, 120).toLowerCase(), release: str(d.release, 20), kids: str(d.kids, 400), address: str(d.address, 400), notes: str(d.notes, 3000), fits: str(d.fits, 400), joined: str(d.joined, 10) };
      Object.keys(v).forEach(f => { if (v[f] && (f !== 'name' || isNew)) k[f] = v[f]; }); });
    list.sort((a, b) => a.name.localeCompare(b.name)); await setKV(x.cl, 'koms', list);
    x.log('Imported KOMs into the directory: ' + added + ' new, ' + updated + ' updated', { internal: true, cid: '' }); return { added, updated };
  } },
  'kmsg-save': { roles: ADMIN, async fn(x, p) {
    const key = str(p.key, 20), all = await getKV(x.cl, 'komMsgs', {}); if (!/^[a-z0-9]+$/.test(key)) refuse('Unknown message.');
    const text = String(p.text == null ? '' : p.text).replace(/\r/g, '').trim().slice(0, 4000);
    if (text) all[key] = text; else delete all[key]; await setKV(x.cl, 'komMsgs', all);
    x.log((text ? 'Edited' : 'Restored') + ' the KOM WhatsApp message "' + key + '"', { internal: true, cid: '' });
  } },
  'kcfg-save': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, d = p.cfg || {}, k = komOf(c), share = str(d.share, 60);
    if (share) { const o = await getClient(x.cl, share); if (!o || o.aid !== c.aid || o.id === c.id) refuse('Choose another project of ' + c.company + '.'); if (o.kom && o.kom.share) refuse(o.name + ' uses another project\'s shortlist itself.'); if ((k.list || []).length) refuse('This project has its own shortlist. Remove those KOMs first, or keep the shortlist here.'); }
    Object.assign(k, { share, limit: Math.max(0, int(d.limit)), reelDays: Math.max(0, int(d.reelDays)), rounds: Math.min(5, Math.max(0, int(d.rounds))), postDays: Math.max(0, int(d.postDays)), brief: str(d.brief, 500), tags: str(d.tags, 500), shoot: str(d.shoot, 1500), manager: str(d.manager, 40), outlets: (Array.isArray(d.outlets) ? d.outlets : String(d.outlets || '').split(/\n|,/)).map(z => str(z, 80)).filter(Boolean).slice(0, 20), pay: ['free', 'paid', 'both'].includes(d.pay) ? d.pay : 'free', fee: Math.max(0, Number(d.fee) || 0), mgrFee: d.mgrFee === undefined ? (k.mgrFee || 0) : Math.max(0, Number(d.mgrFee) || 0), onsite: Math.max(0, int(d.onsite)), intro: str(d.intro, 2000), insDays: d.insDays === undefined || d.insDays === '' ? 7 : Math.max(0, int(d.insDays)), visits: d.visits === undefined ? (k.visits || 0) : Math.max(0, int(d.visits)), mgrFirst: d.mgrFirst === undefined ? !!k.mgrFirst : !!d.mgrFirst });
    const bs = komBrands(c, x.catalogue);
    if (d.brands && typeof d.brands === 'object') bs.forEach(b => { const v = d.brands[b.id]; if (!v) return; k.brands[b.id] = { outlets: (Array.isArray(v.outlets) ? v.outlets : String(v.outlets || '').split(/\n|,/)).map(z => str(z, 80)).filter(Boolean).slice(0, 20), tags: str(v.tags, 500), brief: str(v.brief, 500), shoot: str(v.shoot, 1500), reels: Math.max(0, int(v.reels)), visits: Math.max(0, int(v.visits)), mgrFirst: !!v.mgrFirst, to: Array.isArray(v.to) ? [...new Set(v.to.map(z => str(z, 200).toLowerCase()).filter(z => z && (String(c.email || '').toLowerCase() === z || (c.contacts || []).some(y => String(y.email || '').toLowerCase() === z))))] : ((k.brands[b.id] || {}).to || []) }; });
    if (d.engage) { k.engage.min = Math.max(0, int(d.engage.min)); k.engage.goals = {}; bs.forEach(b => { const n = int((d.engage.goals || {})[b.id]); if (n > 0) k.engage.goals[b.id] = n; }); }
    c.kom = k; x.log('Updated the KOM campaign settings', { internal: true });
  } },
  'sl-add': { roles: ADMIN, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), dir = await getKV(x.cl, 'koms', []); if (k.share) refuse('This project uses the shortlist of another project. Add KOMs there.');
    const ids = (Array.isArray(p.ids) ? p.ids : []).map(z => str(z, 40)).filter(id => dir.some(z => z.id === id) && !k.list.some(z => z.kid === id));
    const bl = ids.map(id => dir.find(z => z.id === id)).filter(z => z.black); if (bl.length) refuse(bl.map(z => z.name).join(', ') + (bl.length === 1 ? ' is' : ' are') + ' on the blacklist.');
    if (!ids.length) refuse('Choose at least one KOM who is not on the shortlist yet.');
    ids.forEach(kid => k.list.push({ kid, state: 'offered', at: x.now, by: x.me.name })); c.kom = k;
    x.log('Added ' + ids.length + ' KOM' + (ids.length === 1 ? '' : 's') + ' to your shortlist: ' + ids.map(id => dir.find(z => z.id === id).name).join(', ') + '. Choose the ones you would like under KOMs', { kom: true });
    return { n: ids.length };
  } },
  'sl-del': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), e = k.list.find(z => z.kid === kid) || refuse('That KOM is not on the shortlist.');
    if ((c.events || []).some(z => z.kid === kid && z.status !== 'cancelled')) refuse('She already has visits on this project. Cancel them first.');
    k.list = k.list.filter(z => z !== e); c.kom = k; x.log('Took a KOM off the shortlist', { internal: true });
  } },
  // the client (or Gioia for them) chooses from the shortlist, up to the number in the package
  // the client's own reference for a KOM (for example her customer number with them): optional, kept on this project's shortlist
  'kref-save': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), e = k.list.find(z => z.kid === kid) || refuse('That KOM is not on this project.'), ref = str(p.ref, 40), dir = await getKV(x.cl, 'koms', []);
    if (k.share) refuse('Add the reference on the project that holds the shortlist.');
    if (ref) e.ref = ref; else delete e.ref; c.kom = k; x.log((ref ? 'Reference for ' : 'Removed the reference for ') + ((dir.find(z => z.id === kid) || {}).name || 'a KOM') + (ref ? ': ' + ref : ''), { kom: true, kid });
  } },
  'sl-pick': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), e = k.list.find(z => z.kid === kid) || refuse('That KOM is no longer on your shortlist.'), on = !!p.on, dir = await getKV(x.cl, 'koms', []), name = (dir.find(z => z.id === kid) || { name: 'the KOM' }).name;
    if (k.share) refuse('Choose your KOMs on the other project.');
    if (on && e.state === 'picked') return; if (!on && e.state !== 'picked') return;
    if (on && k.limit && k.list.filter(z => z.state === 'picked').length >= k.limit) refuse('Your package includes ' + k.limit + ' KOM' + (k.limit === 1 ? '' : 's') + ', and you have chosen ' + k.limit + '. Unselect one first, or ask Gioia about adding more.');
    if (!on && !x.staff) { const ps = (await projectsOf(x.cl, c.aid)).filter(z => z.id === c.id || (z.kom && z.kom.share === c.id)); if (ps.some(z => (z.events || []).some(v => v.kid === kid && v.status !== 'cancelled'))) refuse(name + ' already has visits booked. Ask Gioia if you would like to change her.'); }
    e.state = on ? 'picked' : 'offered'; e.pickedAt = on ? x.now : ''; e.pickedBy = on ? (x.staff ? x.me.name : x.me.name || c.contact || 'Client') : ''; c.kom = k;
    x.log((on ? 'Chose ' : 'Unselected ') + name + (x.staff ? ' for the client' : '') + ' (' + k.list.filter(z => z.state === 'picked').length + (k.limit ? ' of ' + k.limit : '') + ' chosen)', { kom: true, kid }); return { kid, on, name };
  } },
  // what the KOM gets for this brand: unpaid (treatments or products), paid after posting, or both
  'eng-save': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), g = engOf(k, kid, str(p.svc, 60)), d = p.f || {};
    g.pay = ['free', 'paid', 'both'].includes(d.pay) ? d.pay : 'free'; g.amount = g.pay === 'free' ? 0 : Math.max(0, Math.round((Number(d.amount) || 0) * 100) / 100); g.product = str(d.product, 300); g.note = str(d.note, 500); g.skip = !!d.skip;
    c.kom = k; x.log('Updated what a KOM receives', { internal: true });
  } },
  // a WhatsApp message to the KOM was sent from a visit: ask (for times), check (the client's time), conf (confirmation), d3, d1, day (reel deadline), d2 (reel status)
  'ev-sent': { roles: STAFF, client: true, fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.'), s = str(p.step, 10);
    if (!['ask', 'check', 'conf', 'd3', 'd1', 'day', 'd2'].includes(s)) refuse('Unknown step.');
    e.sent = Object.assign({}, e.sent, { [s]: x.now }); if (s === 'ask' && !e.date) e.status = 'asking';
    if (s === 'd2' && e.kid) { const g = engOf(komOf(c), e.kid, e.svc); if (isDate(str(p.expected, 10))) { g.reel.expected = str(p.expected, 10); } if (str(p.note, 300)) g.reel.statusNote = str(p.note, 300); c.kom = c.kom || komOf(c); }
    x.log({ ask: 'Asked ' + e.kom + ' for her available times', check: 'Asked ' + e.kom + ' about the time the client suggested', conf: 'Sent ' + e.kom + ' the visit confirmation', d3: 'Reminded ' + e.kom + ' of her visit in 3 days', d1: 'Reminded ' + e.kom + ' of her visit tomorrow', day: 'Reminded ' + e.kom + ' of her reel deadline', d2: 'Checked the reel status with ' + e.kom + (p.expected ? ': expected ' + p.expected : '') }[s], { internal: true, cal: true });
  } },
  // the onsite manager's report after the visit; the visit is then done
  'ev-report': { roles: STAFF, client: true, fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.'), d = p.r || {};
    if (e.status !== 'confirmed' && e.status !== 'done') refuse('Only a booked visit can have a session report.');
    e.report = { arrived: str(d.arrived, 10), shot: str(d.shot, 1500), notes: str(d.notes, 2000), link: str(d.link, 500), by: x.me.name, at: x.now }; e.status = 'done'; mgrFeeFor(x, c, e);
    if (e.kid) { const k = komOf(c), g = engOf(k, e.kid, e.svc); if (!g.reel.due && k.reelDays) g.reel.due = addDays(e.date, k.reelDays); c.kom = k; }
    x.log('Visit done: ' + e.kom + ', ' + e.date + '. The session report is in', { cal: true, kid: e.kid || '' });
  } },
  'ev-mark': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, e = (c.events || []).find(z => z.id === str(p.id, 40)) || refuse('That visit is no longer on the calendar.'), s = str(p.status, 12);
    if (!['done', 'cancelled', 'hold', 'confirmed', 'noshow'].includes(s)) refuse('Unknown status.');
    if (s === 'noshow') { e.status = 'cancelled'; e.noshow = true; e.cancelNote = str(p.note, 300) || 'She did not turn up'; x.log('No-show: ' + e.kom + (e.date ? ', ' + e.date : ''), { cal: true }); return; }
    e.status = s; delete e.noshow; if (s === 'cancelled') e.cancelNote = str(p.note, 300); if (s === 'done') mgrFeeFor(x, c, e);
    if (s === 'cancelled' && e.invite && !e.invite.cancelled && e.date && e.time) { const r = await visitInvite(x, c, e, 'cancel'); if (r.mail) x.extraMails = (x.extraMails || []).concat(r.mail); }
    x.log({ done: 'Visit done: ', cancelled: 'Visit cancelled: ', hold: 'Visit on hold: ', confirmed: 'Visit booked again: ' }[s] + e.kom + (e.date ? ', ' + e.date : ''), { cal: true });
  } },
  // the reel: the KOM's draft goes to the client to review (up to the rounds in the rules), then she posts it
  'reel-save': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), svc = str(p.svc, 60), g = engOf(k, kid, svc), r = g.reel, d = p.f || {}, dir = await getKV(x.cl, 'koms', []), name = (dir.find(z => z.id === kid) || { name: 'the KOM' }).name;
    if (d.expected !== undefined) r.expected = isDate(str(d.expected, 10)) ? str(d.expected, 10) : '';
    if (d.draft || (p.force && d.draftWa)) { const link = d.draft ? str(d.draft, 500) : ''; if (link && !/^https?:\/\//i.test(link)) refuse('Paste the link to the draft reel (Google Drive or similar).');
      if (r.status === 'approved' || r.status === 'posted') refuse('This reel is already approved.');
      r.drafts = (r.drafts || []).concat([{ link, note: str(d.note, 500), caption: str(d.caption, 2200), at: x.now, by: x.me.name }]); r.status = 'review';
      x.log('The reel by ' + name + ' is ready for you to review' + ((r.drafts.length > 1) ? ' (version ' + r.drafts.length + ')' : ''), { kom: true, kid, svc }); }
    // the team corrects the draft the client is looking at (link, caption and note); the reel stays where it is
    // an admin agrees to one more round of changes on this reel only
    if (d.extraRound) { if (x.me.role !== 'admin') refuse('Only an admin can allow another round.'); r.extra = (r.extra || 0) + 1; x.log('Allowed one more round of changes for the reel by ' + name + ' (' + ((k.rounds === undefined ? 2 : k.rounds) + r.extra) + ' in all)', { kom: true, kid, svc }); }
    if (d.editDraft) { if (!['review', 'changes'].includes(r.status)) refuse('This reel has no draft with the client to edit.');
      const link = str(d.link, 500); if (link && !/^https?:\/\//i.test(link)) refuse('Paste the link to the draft reel (Google Drive or similar).');
      r.drafts = r.drafts && r.drafts.length ? r.drafts : [{ link: '', note: '', at: x.now, by: x.me.name }]; const last = r.drafts[r.drafts.length - 1], cap = str(d.caption, 2200), what = [];
      if (link !== (last.link || '')) { last.link = link; what.push(link ? 'Draft link' : 'Draft link removed'); } if (cap !== (last.caption || '')) { last.caption = cap; what.push('Caption'); }
      if (d.note !== undefined) { const nt = str(d.note, 500); if (nt !== (last.note || '')) { last.note = nt; last.noteBy = x.me.name; last.noteAt = x.now; what.push(nt ? 'Note' : 'Note removed'); } }
      if (!what.length) refuse('Nothing has changed.'); last.editedAt = x.now; last.editedBy = x.me.name;
      x.log(what.map((w, i) => i ? w.toLowerCase() : w).join(' and ') + ' updated by ' + x.me.name + ' for the reel by ' + name, { kom: true, kid, svc }); }
    if (d.go) { if (r.status !== 'approved') refuse('The client has not approved this reel yet.'); r.goAt = x.now; if (isDate(str(d.postOn, 10))) r.postOn = str(d.postOn, 10); x.log('Told ' + name + ' to post her reel' + (r.postOn ? ' on ' + r.postOn : ''), { internal: true }); }
    if (d.askIns) { if (r.status !== 'posted') refuse('She has not posted yet.'); r.insAsk = x.now; x.log('Asked ' + name + ' for the insights of her post', { internal: true }); }
    if (d.insights) { const link = str(d.insights, 500); if (!/^https?:\/\//i.test(link)) refuse('Paste the link to the screenshot (Google Drive or similar).'); if (r.status !== 'posted') refuse('She has not posted yet.');
      const nums = {}; ['reach', 'views', 'likes', 'comments', 'saves', 'shares'].forEach(n => { const v = String((d.nums || {})[n] == null ? '' : d.nums[n]).replace(/[^\d.km]/gi, '').slice(0, 12); if (v) nums[n] = v; });
      r.insights = { link, note: str(d.insNote, 500), nums, at: x.now, by: x.me.name }; x.log('The insights for the reel by ' + name + ' are in', { kom: true, kid, svc }); }
    if (d.url !== undefined && d.url) { const url = str(d.url, 500); if (!/^https?:\/\//i.test(url)) refuse('Paste the link to the post.');
      if (r.status !== 'approved' && r.status !== 'posted' && !p.force) refuse('The client has not approved this reel yet. Post it anyway?');
      r.url = url; r.postedAt = isDate(str(d.date, 10)) ? str(d.date, 10) : isoToday(); r.status = 'posted'; r.stories = str(d.stories, 600);
      if (g.pay !== 'free' && g.amount > 0 && !r.feeId) {
        const kom = dir.find(z => z.id === kid) || { name }; let m = x.team.find(z => z.komId === kid); const nk = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
        if (!m) { m = x.team.find(z => !z.komId && nk(z.name) === nk(kom.name)); if (m) { m.komId = kid; x.save.team = true; } } // she is already on the team: her KOM fees go to that profile
        if (!m) { m = { id: rid('m'), name: kom.name, email: '', admin: false, kind: 'kom', what: 'KOM', phone: kom.phone || '', komId: kid, at: x.now }; x.team.push(m); x.save.team = true; }
        const f = { id: rid('f'), kind: 'item', member: m.id, cid: c.id, svc: '', m: 0, taskId: '', stage: null, item: 'KOM reel · ' + kom.name + ' · ' + ((komBrands(c, x.catalogue).find(b => b.id === svc) || { name: c.name }).name), note: 'Paid after posting', amount: g.amount, rule: 'all', pct: 0, base: 0, paid: 0, notified: 0, created: x.now, acc: r.postedAt.slice(0, 7) };
        x.fees.push(f); x.save.fees = true; r.feeId = f.id; x.log('Fee of ' + L.money(g.amount) + ' to pay ' + kom.name + ' for her reel (in Fees & payouts)', { internal: true, fin: true }); }
      x.log(name + ' posted her reel: ' + url, { kom: true, kid, svc }); }
    c.kom = k; return { kid, name, brand: (komBrands(c, x.catalogue).find(b => b.id === svc) || { name: c.name }).name };
  } },
  // social media engagement: the brand's own reels, each to reach a number of likes and comments from the KOM community
  'eng-goals': { roles: STAFF, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), d = p.f || {}, bs = engBrands(c, x.catalogue);
    k.engage.min = Math.max(0, int(d.min)); k.engage.goals = {}; bs.forEach(b => { const n = int((d.goals || {})[b.id]); if (n > 0) k.engage.goals[b.id] = n; });
    c.kom = k; x.log('Updated the engagement goals', { internal: true });
  } },
  'eng-post': { roles: STAFF, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), d = p.f || {}, bs = engBrands(c, x.catalogue), dir = await getKV(x.cl, 'koms', []);
    if (p.del) { k.engage.reels = k.engage.reels.filter(z => z.id !== str(p.id, 40)); c.kom = k; x.log('Removed a reel from the engagement list', { internal: true }); return; }
    const r = p.id ? k.engage.reels.find(z => z.id === str(p.id, 40)) || refuse('That reel is no longer on the list.') : { id: rid('r'), at: x.now };
    const url = str(d.url, 500); if (!/^https?:\/\//i.test(url)) refuse('Paste the link to the brand\'s reel.');
    const svc = str(d.svc, 60); if (!bs.some(b => b.id === svc)) refuse('Choose the brand.');
    const was = (r.count || 0) >= k.engage.min;
    Object.assign(r, { url, svc, date: isDate(str(d.date, 10)) ? str(d.date, 10) : '', count: Math.max(0, int(d.count)), kids: (Array.isArray(d.kids) ? d.kids : []).map(z => str(z, 40)).filter(z => dir.some(y => y.id === z)), checkedAt: x.now, by: x.me.name });
    if (!p.id) k.engage.reels.push(r); c.kom = k;
    const b = bs.find(z => z.id === svc).name, n = k.engage.reels.filter(z => z.svc === svc && z.count >= k.engage.min).length, goal = k.engage.goals[svc] || 0;
    x.log(p.id ? 'Engagement on a ' + b + ' reel: ' + r.count + ' likes and comments' + (!was && r.count >= k.engage.min ? ', target reached (' + n + (goal ? ' of ' + goal : '') + ' reels)' : '') : 'Added a ' + b + ' reel for KOM likes and comments', { kom: true });
  } },
  'reel-review': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), svc = str(p.svc, 60), g = engOf(k, kid, svc), r = g.reel, dir = await getKV(x.cl, 'koms', []), name = (dir.find(z => z.id === kid) || { name: 'the KOM' }).name, note = str(p.note, 1500);
    if (r.status !== 'review') refuse('There is no reel waiting for review.');
    const who = x.staff ? x.me.name + ' for the client' : x.me.name || c.contact || 'Client';
    if (p.ok) { r.status = 'approved'; r.approvedAt = x.now; r.approvedBy = who; if (note) r.approveNote = note; else delete r.approveNote; x.log('Approved the reel by ' + name + (note ? ': "' + note + '"' : ''), { kom: true, kid, svc }); }
    else { if (!note) refuse('Say what you would like changed.'); const used = (r.rounds || []).length, max = (k.rounds === undefined ? 2 : k.rounds) + (r.extra || 0);
      if (used >= max) refuse('This reel has had ' + max + ' round' + (max === 1 ? '' : 's') + ' of changes, which is what the campaign includes. Approve it, or talk to Gioia.');
      r.rounds = (r.rounds || []).concat([{ note, at: x.now, by: who }]); r.status = 'changes'; x.log('Asked for changes to the reel by ' + name + ' (round ' + (used + 1) + ' of ' + max + '): "' + note + '"', { kom: true, kid, svc }); }
    c.kom = k; return { kid, name, ok: !!p.ok, brand: (komBrands(c, x.catalogue).find(b => b.id === svc) || { name: c.name }).name };
  } },
  // the KOM journey: the campaign's step templates (default steps and people for each appointment and each content item)
  'ktpl-save': { roles: ADMIN, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), clean = (a, kind) => (Array.isArray(a) ? a : []).slice(0, 15).map((z, i) => ({ id: str(z && z.id, 20) || rid('s'), title: str(z && z.title, 120), who: z && z.who === 'client' ? 'client' : 'team', assignee: z && z.who !== 'client' && x.team.some(m => m.id === z.assignee) ? z.assignee : '' })).filter(z => z.title);
    const tpl = { visit: clean(p.visit), content: clean(p.content) }; if (!tpl.visit.length || !tpl.content.length) refuse('Keep at least one step for appointments and one for content.');
    k.tpl = tpl; const at = (kind, id) => ((tpl[kind].find(z => z.id === id) || {}).assignee) || '';
    k.steps = { arrange: at('visit', 'times'), remind: at('visit', 'inform'), visit: at('visit', 'visit'), reel: at('content', 'draft'), ins: at('content', 'saved') }; // reminders and My tasks follow the template
    c.kom = k; x.log('Updated the steps for KOM appointments and content', { internal: true });
  } },
  // tick (or untick) one step of an appointment or a content item; a client step ticked by the team is recorded as done for the client
  'kstep': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), sid = str(p.step, 20) || refuse('Choose the step.'); let o, lab;
    if (p.eid) { o = (c.events || []).find(z => z.id === str(p.eid, 40)) || refuse('That appointment no longer exists.'); lab = 'the visit by ' + o.kom + (o.date ? ' on ' + o.date : ''); }
    else { const g = engOf(k, str(p.kid, 40), str(p.svc, 60)); o = p.item && p.item !== 'reel' ? (g.extra || []).find(z => z.id === str(p.item, 40)) || refuse('That item no longer exists.') : g; lab = (p.item && p.item !== 'reel' ? '"' + o.name + '"' : 'the reel'); }
    const list = (o.steps && o.steps.length ? o.steps : ((k.tpl || {})[p.eid ? 'visit' : 'content']) || KTPL[p.eid ? 'visit' : 'content']), st = list.find(z => z.id === sid) || refuse('That step no longer exists.'), title = st.title, who = st.who;
    if (!x.staff && who !== 'client') refuse('Gioia looks after this step.');
    o.ticks = o.ticks || {};
    if (p.undo) { delete o.ticks[sid]; x.log('Reopened "' + title + '" for ' + lab, { internal: !!x.staff }); }
    else { o.ticks[sid] = Object.assign({ by: x.staff ? x.me.name : (x.me.name || c.contact || 'Client'), at: x.now }, x.staff && who === 'client' ? { behalf: true, for: c.contact || 'the client' } : {});
      x.log((x.staff && who === 'client' ? 'Recorded for ' + (c.contact || 'the client') + ': ' : 'Done: ') + title + ' (' + lab + ')', { internal: x.staff && who !== 'client' }); }
    // ticking the manager step by hand (arranged outside the portal) records it without sending the calendar invite
    if (p.eid && sid === 'mgr' && !p.undo && x.staff && o.mgrAsk) { o.mgrOk = { by: x.me.name, at: x.now }; delete o.mgrAsk; }
    if (p.eid && sid === 'mgr' && p.undo && o.mgrOk) { delete o.mgrOk; if (o.status === 'confirmed') o.mgrAsk = true; }
    c.kom = k;
  } },
  // change the steps of one appointment or one content item (or put it back to the campaign's template)
  'ksteps-edit': { roles: STAFF, client: true, fn(x, p) {
    const c = x.c, k = komOf(c); let o;
    if (p.eid) o = (c.events || []).find(z => z.id === str(p.eid, 40)) || refuse('That appointment no longer exists.');
    else { const g = engOf(k, str(p.kid, 40), str(p.svc, 60)); o = p.item && p.item !== 'reel' ? (g.extra || []).find(z => z.id === str(p.item, 40)) || refuse('That item no longer exists.') : g; }
    if (p.reset) delete o.steps;
    else { const st = (Array.isArray(p.steps) ? p.steps : []).slice(0, 15).map(z => ({ id: str(z && z.id, 20) || rid('s'), title: str(z && z.title, 120), who: z && z.who === 'client' ? 'client' : 'team', assignee: z && z.who !== 'client' && x.team.some(m => m.id === z.assignee) ? z.assignee : '' })).filter(z => z.title);
      if (!st.length) refuse('Keep at least one step.'); o.steps = st; }
    c.kom = k; x.log('Changed the steps of ' + (p.eid ? 'the visit by ' + o.kom : 'a content item'), { internal: true });
  } },
  // content besides the reel: any named deliverable with its own steps
  'kitem-save': { roles: STAFF, client: true, fn(x, p) {
    const c = x.c, k = komOf(c), g = engOf(k, str(p.kid, 40), str(p.svc, 60)); g.extra = g.extra || [];
    if (p.del) { g.extra = g.extra.filter(z => z.id !== str(p.id, 40)); c.kom = k; x.log('Removed a content item', { internal: true }); return; }
    const name = str(p.name, 100) || refuse('Name the content, for example "TikTok video" or "Google review".');
    const draft = str(p.draft, 500), url = str(p.url, 500); [draft, url].forEach(l => { if (l && !/^https?:\/\//i.test(l)) refuse('Links start with https://'); });
    let it = p.id ? g.extra.find(z => z.id === str(p.id, 40)) || refuse('That item no longer exists.') : null;
    if (!it) { it = { id: rid('i'), name, at: x.now, by: x.me.name }; g.extra.push(it); } it.name = name; it.draft = draft; it.url = url;
    c.kom = k; x.log((p.id ? 'Updated ' : 'Added ') + 'the content "' + name + '"', { kom: true, kid: str(p.kid, 40), svc: str(p.svc, 60) });
  } },
  // one conversation per reel: the client asks a question (no round used), the team replies or keeps an internal note
  'reel-msg': { roles: ALL, client: true, async fn(x, p) {
    const c = x.c, k = komOf(c), kid = str(p.kid, 40), svc = str(p.svc, 60), g = engOf(k, kid, svc), r = g.reel, dir = await getKV(x.cl, 'koms', []), name = (dir.find(z => z.id === kid) || { name: 'the KOM' }).name, text = str(p.text, 1500);
    const kind = x.staff ? (p.kind === 'internal' ? 'internal' : 'reply') : 'question';
    if (!text) refuse(kind === 'question' ? 'Write your question.' : 'Write your message.');
    if (!x.staff && !(r.drafts || []).length) refuse('There is no draft to ask about yet.');
    const who = x.staff ? x.me.name : x.me.name || c.contact || 'Client';
    r.thread = (r.thread || []).concat([{ id: rid('r'), kind, by: who, at: x.now, text, client: !x.staff }]);
    if (kind === 'question') x.log('Asked a question about the reel by ' + name + ': "' + text + '"', { kom: true, kid, svc });
    else if (kind === 'reply') x.log('Commented on the reel by ' + name + ': "' + text + '"', { kom: true, kid, svc });
    else x.log('Internal note on the reel by ' + name + ': "' + text + '"', { internal: true });
    c.kom = k; return { kid, name, kind, brand: (komBrands(c, x.catalogue).find(b => b.id === svc) || { name: c.name }).name };
  } },
  // a private, read-only link that feeds this person's calendar into Google Calendar
  'cal-link': { roles: ALL, async fn(x, p) {
    const toks = await getKV(x.cl, 'caltok', {}), mine = String(x.me.email || '').toLowerCase();
    let tok = Object.keys(toks).find(k => toks[k] === mine);
    if (tok && p.renew) { delete toks[tok]; tok = ''; }
    if (!tok) { tok = hex(16); toks[tok] = mine; await setKV(x.cl, 'caltok', toks); }
    return { tok };
  } },
  't-due': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id), d = str(p.due, 10); if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) refuse('That is not a valid date.'); t.due = d; x.log(d ? 'Set the due date for "' + t.title + '" to ' + d : 'Cleared the due date for "' + t.title + '"'); } },
  't-restore': { roles: ADMIN, client: true, fn(x, p) {
    const keep = Date.now() - 30 * 864e5, list = (x.c.trash || []).filter(z => Date.parse(z.at) > keep), z = list.find(z => z.task.id === str(p.id, 80));
    if (!z) refuse('That task is no longer in Recently deleted. Deleted tasks are kept for 30 days.');
    if (x.c.tasks.some(t => t.id === z.task.id)) refuse('That task is already back.');
    x.c.tasks.splice(Math.max(0, Math.min(x.c.tasks.length, z.idx || 0)), 0, z.task);
    if ((z.fees || []).length) { x.fees = x.fees.concat(z.fees.filter(f => !x.fees.some(g => g.id === f.id))); x.save.fees = true; }
    x.c.trash = list.filter(y => y !== z);
    hist(x, z.task, 'Recovered after being deleted');
    x.log('Recovered the task "' + z.task.title + '"' + ((z.fees || []).length ? ' and its unpaid fee' + (z.fees.length > 1 ? 's' : '') : ''), { internal: true, tid: z.task.id });
  } },
  't-delete': { roles: ADMIN, client: true, fn(x, p) {
    const t = task(x, p.id), fees = x.fees.filter(f => f.taskId === t.id);
    if (fees.some(f => f.paid)) refuse('A fee for this task has already been paid out, so it cannot be deleted. Mark it done or rename it instead.');
    // kept for 30 days in the project's Recently deleted, with its unpaid fees, so it can be recovered
    const keep = Date.now() - 30 * 864e5;
    x.c.trash = (x.c.trash || []).filter(z => Date.parse(z.at) > keep).concat({ task: t, fees, at: x.now, by: x.me.name, idx: x.c.tasks.indexOf(t) });
    x.c.tasks = x.c.tasks.filter(z => z !== t);
    if (fees.length) { x.fees = x.fees.filter(f => f.taskId !== t.id); x.save.fees = true; }
    x.log('Deleted the task "' + t.title + '"' + (fees.length ? ' and its unpaid fee' + (fees.length > 1 ? 's' : '') : '') + '. Its files stay in the project\'s Files', { internal: true });
  } },
  /* new order for a set of tasks (one deliverable and month): they swap places among themselves, everything else stays put */
  't-reorder': { roles: STAFF, client: true, fn(x, p) {
    const ids = (Array.isArray(p.ids) ? p.ids : []).map(String), set = new Set(ids);
    if (ids.length < 2 || set.size !== ids.length || !ids.every(id => x.c.tasks.some(t => t.id === id))) refuse('Those tasks have changed. Refresh and try again.');
    const slots = []; x.c.tasks.forEach((t, i) => { if (set.has(t.id)) slots.push(i); });
    const byId = Object.fromEntries(x.c.tasks.filter(t => set.has(t.id)).map(t => [t.id, t]));
    slots.forEach((slot, k) => { x.c.tasks[slot] = byId[ids[k]]; });
  } },
  't-rename': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id), title = str(p.title, 160); if (!title) refuse('Enter the task name.'); if (title === t.title) return; const old = t.title; t.title = title; x.log('Renamed "' + old + '" to "' + title + '"', { internal: true, tid: t.id }); } },
  't-desc': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id); t.desc = str(p.desc, 3000); } },
  'task-create': { roles: STAFF, client: true, fn(x, p) {
    if (p.svc === 'general') ensureGeneral(x.c);
    if (p.svc === 'prep' && x.c.prep !== 'open') refuse('Start preparation on this project first.');
    const s = L.ql(x.c, str(p.svc, 80)) || refuse('That deliverable no longer exists.'), title = str(p.title, 160) || refuse('Give the task a name.');
    const m = s.adhoc || L.freeWs(s) ? 0 : s.billing === 'monthly' ? Math.min(x.c.quote.months, Math.max(1, int(p.m))) : 1, owner = p.owner === 'client' ? 'client' : 'gioia';
    const assignee = p.assignee ? (x.team.find(mm => mm.id === p.assignee) || refuse('That team member no longer exists.')).id : '';
    const d = str(p.due, 10); if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) refuse('That is not a valid due date.');
    const steps = L.toStages(str(p.steps, 4000), x.team);
    const t = L.newTask(x.c.id + '-n' + hex(4), s.id, m, [title, steps.length ? 'gioia' : owner, owner === 'gioia' && !!p.approve, steps], s.adhoc || '');
    Object.assign(t, { desc: str(p.desc, 3000), assignee: t.owner === 'gioia' ? assignee : '', due: d }); hist(x, t, 'Task added'); x.c.tasks.push(t); x.log('Added task "' + title + '"');
    return { id: t.id, svc: s.id, m };
  } },
  /* switch a task between the team and the client: "client" makes it the client's to send or do; a member id gives it to the team */
  't-owner': { roles: STAFF, client: true, fn(x, p) {
    const t = task(x, p.id); if (L.staged(t)) refuse('This task follows its steps, so who does it is set step by step. Open the task to change the steps.');
    if (p.owner === 'client') { if (t.owner === 'client') return; const prev = t.assignee; t.owner = 'client'; t.assignee = ''; if (t.status !== 'done') t.status = 'cdraft'; t.approve = false; x.log('"' + t.title + '" is now for the client to do', { tid: t.id }); return reassigned(x, t, null, prev, '', p.fee, 'the client'); }
    const m = p.assignee ? (x.team.find(z => z.id === p.assignee) || refuse('That team member no longer exists.')) : null;
    if (t.owner === 'client') { t.owner = 'gioia'; if (['cdraft', 'creview'].includes(t.status)) t.status = 'todo'; }
    t.assignee = m ? m.id : ''; x.log('"' + t.title + '" is now with the team' + (m ? ', assigned to ' + m.name : ''), { tid: t.id, to: m ? m.id : '' });
  } },
  't-assign': { roles: STAFF, client: true, fn(x, p) { const t = task(x, p.id), m = p.assignee ? (x.team.find(m => m.id === p.assignee) || refuse('That team member no longer exists.')) : null, prev = t.assignee; t.assignee = m ? m.id : ''; x.log(m ? 'Assigned "' + t.title + '" to ' + m.name : 'Unassigned "' + t.title + '"', { internal: true }); return reassigned(x, t, null, prev, t.assignee, p.fee); } },
  't-step': { roles: ALL, client: true, fn(x, p) {
    // Complete the current step and pass the task to whoever owns the next one.
    const t = openTask(x, p.id), s = L.curStage(t) || refuse('This task has no step waiting.'), text = str(p.text, 3000);
    if (x.staff ? s.owner !== 'gioia' : s.owner !== 'client') refuse(x.staff ? 'This step is with the client.' : 'This step is with the team.');
    if (!x.staff && s.kind === 'approve') refuse('Approve or request changes on this step.');
    if (text) t.comments.push({ id: rid('m'), key: x.me.key, by: x.staff ? x.me.name : 'Client', client: !x.staff, text, at: x.now });
    advance(x, t);
  } },
  /* take back the last completed step, e.g. a step marked done by mistake. The client can undo their own step until the team starts on the next one;
     a team member can undo a step they completed; admins can undo any step */
  't-step-undo': { roles: ALL, client: true, fn(x, p) {
    const t = x.staff ? task(x, p.id) : openTask(x, p.id); if (!L.staged(t) || t.stage < 1) refuse('There is no completed step to undo.');
    const i = t.stage - 1, s = t.stages[i], next = t.stages[t.stage], why = str(p.reason, 500) || refuse('Give a reason for undoing this step.');
    if (!x.staff) { if (s.owner !== 'client') refuse('Only your own steps can be undone.'); if (next && next.owner === 'gioia' && t.status !== 'todo') refuse('The team has already started on the next step. Please message them instead.'); }
    else if (x.me.role !== 'admin' && s.by !== x.me.name) refuse('Only the person who completed this step, or an admin, can undo it.');
    if (x.fees.some(f => f.kind === 'task' && f.taskId === t.id && (f.stage === i || f.stage === undefined && t.stage >= t.stages.length) && (f.paid || 0) > 0)) refuse('The fee for this step has already been paid, so it cannot be undone. An admin can move the task back instead.');
    s.done = false; delete s.by; delete s.at; t.stage = i; t.status = 'todo'; L.syncStage(t);
    hist(x, t, 'Undid step ' + (i + 1) + ': ' + s.title + '. Reason: ' + why); x.log('Undid step ' + (i + 1) + ' of ' + t.stages.length + ' on "' + t.title + '" (' + why + '). It is back with ' + (s.owner === 'client' ? 'the client' : 'the team'));
  } },
  't-stage-set': { roles: STAFF, client: true, fn(x, p) {
    const t = task(x, p.id); if (!L.staged(t)) refuse('This task has no steps.');
    const n = Math.max(0, Math.min(t.stages.length, int(p.stage))), gate = L.stepGate(t), behalf = !!p.behalf && x.me.role === 'admin' && n === t.stage + 1 && (L.curStage(t) || {}).owner === 'client'; if (n > gate && !behalf) refuse('Step ' + (gate + 1) + ', "' + t.stages[gate].title + '", is the client\'s. It moves on when they complete it.'); t.stages.forEach((s, i) => { s.done = i < n; }); t.stage = n; t.status = 'todo'; L.syncStage(t);
    hist(x, t, n >= t.stages.length ? 'Moved to completed' : 'Moved to step ' + (n + 1) + ': ' + t.stages[n].title); x.log('Moved "' + t.title + '" to ' + (n >= t.stages.length ? 'Completed' : 'step ' + (n + 1) + ' of ' + t.stages.length));
  } },
  't-steps-set': { roles: STAFF, client: true, fn(x, p) {
    // Add, edit or remove the steps on any task. Steps already done stay done while their position still exists.
    const t = task(x, p.id), next = L.toStages(str(p.steps, 4000), x.team);
    if (!next.length) { if (!L.staged(t)) return; delete t.stages; delete t.stage; t.status = 'todo'; hist(x, t, 'Steps removed'); x.log('Removed the steps on "' + t.title + '"'); return; }
    if (t.owner === 'client') t.owner = 'gioia';
    const at = L.staged(t) ? Math.min(t.stage, next.length) : 0;
    next.forEach((s, i) => { s.done = i < at; const old = L.staged(t) && t.stages[i]; if (old && old.due) s.due = old.due; if (s.done && old && old.done) { s.by = old.by; s.at = old.at; } });
    t.stages = next; t.stage = at; t.approve = next.some(s => s.kind === 'approve'); if (!['progress', 'changes'].includes(t.status)) t.status = 'todo'; L.syncStage(t);
    hist(x, t, 'Steps updated (' + next.length + ')'); x.log('Updated the steps on "' + t.title + '" (' + next.length + ' steps)');
  } },
  't-stage-assign': { roles: STAFF, client: true, fn(x, p) {
    const t = task(x, p.id), s = stageAt(t, p.i); if (s.owner === 'client') refuse('That step is the client\'s.');
    const m = p.assignee ? member(x, p.assignee) : null, prev = s.assignee; s.assignee = m ? m.id : '';
    hist(x, t, 'Step ' + (int(p.i) + 1) + (m ? ' assigned to ' + m.name : ' unassigned'));
    x.reassign = reassigned(x, t, int(p.i), prev, s.assignee, p.fee); x.log(m ? 'Assigned step ' + (int(p.i) + 1) + ' of "' + t.title + '" to ' + m.name : 'Unassigned step ' + (int(p.i) + 1) + ' of "' + t.title + '"', { internal: true });
  } },
  't-stage-due': { roles: STAFF, client: true, fn(x, p) {
    const t = task(x, p.id), s = stageAt(t, p.i), d = str(p.due, 10); if (d && !isDate(d)) refuse('That is not a valid date.');
    s.due = d; x.log(d ? 'Step ' + (int(p.i) + 1) + ' of "' + t.title + '" is due ' + d : 'Cleared the due date on step ' + (int(p.i) + 1) + ' of "' + t.title + '"');
  } },
  't-value': { roles: ADMIN, client: true, fn(x, p) { const t = task(x, p.id); if (p.value === '' || p.value === null || p.value === undefined) delete t.value; else t.value = Math.max(0, int(p.value)); } },
  't-approve': { roles: ['client'], client: true, fn(x, p) {
    const t = openTask(x, p.id), text = str(p.text, 3000); if (t.status !== 'awaiting') refuse('This task is not waiting for approval.');
    if (text) t.comments.push({ id: rid('m'), key: x.me.key, by: 'Client', client: true, text, at: x.now });
    if (L.staged(t)) return advance(x, t, true);
    t.status = 'approved'; hist(x, t, 'Client approved'); x.log('Approved "' + t.title + '"');
  } },
  't-sent': { roles: ['client'], client: true, fn(x, p) { const t = openTask(x, p.id); if (L.staged(t)) refuse('Complete the current step instead.'); if (t.owner !== 'client' || !['cdraft', 'todo'].includes(t.status)) refuse('This item is not waiting on you.'); t.status = 'submitted'; hist(x, t, 'Client sent this'); x.log('Sent "' + t.title + '"'); } },
  't-changes': { roles: ['client'], client: true, fn(x, p) {
    const t = openTask(x, p.id), text = str(p.text, 3000) || refuse('Describe the change you need, then request it.');
    if (t.status !== 'awaiting') refuse('This task is not waiting for approval.');
    if (t.rounds >= 2) refuse('Additional changes are quoted separately. Contact the project manager for details.');
    t.rounds++; t.comments.push({ id: rid('m'), key: x.me.key, by: 'Client', client: true, text, at: x.now });
    if (L.staged(t)) { let i = t.stage - 1; while (i > 0 && t.stages[i].owner !== 'gioia') i--; t.stages.forEach((s, k) => { if (k >= i) s.done = false; }); t.stage = Math.max(0, i); }
    const fin = t.rounds >= 2 ? 'final ' : '';
    t.status = 'changes'; hist(x, t, 'Client requested ' + fin + 'changes (round ' + t.rounds + ' of 2)' + (L.staged(t) ? ', back to step ' + (t.stage + 1) : ''));
    x.log('Requested ' + fin + 'changes on "' + t.title + '" (round ' + t.rounds + ' of 2)');
  } },
  't-comment': { roles: ALL, client: true, fn(x, p) {
    const t = x.staff ? task(x, p.id) : openTask(x, p.id), text = str(p.text, 3000) || refuse('Write a comment first.'), internal = x.staff && !!p.internal;
    // @mentions: admins and team members on this project; the client only on comments the client can see
    const ment = [...new Set((Array.isArray(p.mentions) ? p.mentions : []).map(k => str(k, 60)))].filter(k => k === 'client' ? !internal && x.staff : (m => m && (m.admin || assignedTo(x.c, m.id, x.fees)))(x.team.find(z => 'm:' + z.id === k))).filter(k => k !== x.me.key);
    const mid = rid('m'); t.comments.push(Object.assign({ id: mid, key: x.me.key, by: x.staff ? x.me.name : 'Client', client: !x.staff, text, at: x.now }, internal ? { internal: true } : {}, ment.length ? { mentions: ment } : {}));
    const flat = text.replace(/\s+/g, ' ').trim(), snip = flat.length > 120 ? flat.slice(0, 117).trim() + '…' : flat;
    x.log((internal ? 'Left a team-only comment on "' : 'Commented on "') + t.title + '": "' + snip + '"', Object.assign(internal ? { internal: true } : {}, { tid: t.id, mid }));
    ment.filter(k => k !== 'client').forEach(k => x.log('Mentioned you in a comment on "' + t.title + '": "' + snip + '"', { internal: true, priv: k.slice(2), tid: t.id, mid }));
    return { mentions: ment, mid };
  } },
  't-comment-del': { roles: ALL, client: true, fn(x, p) {
    const t = x.staff ? task(x, p.id) : openTask(x, p.id), m = t.comments.find(z => z.id === p.cid) || refuse('That comment no longer exists.');
    const mine = m.key ? m.key === x.me.key : x.staff ? (!m.client && m.by === x.me.name) : m.client;
    if (!(x.me.role === 'admin' || mine)) refuse('You can only delete your own comments.');
    t.comments = t.comments.filter(z => z !== m); x.log('Deleted a comment on "' + t.title + '"', m.internal ? { internal: true } : {});
  } },
  'f-link': { roles: ALL, client: true, fn(x, p) {
    const url = str(p.url, 2000); if (!/^https?:\/\/\S+$/.test(url)) refuse('Paste the full link, starting with https://');
    const t = ['general', 'ws'].includes(p.key) ? null : (x.staff ? task(x, p.key) : openTask(x, p.key));
    const ws = p.key === 'ws' ? (L.ql(x.c, str(p.svc, 80)) || refuse('That deliverable no longer exists.')) : null;
    const name = str(p.name, 120) || url.replace(/^https?:\/\//, '').slice(0, 50);
    const f = { folder: t ? L.short(L.ql(x.c, t.svc)) : ws ? L.short(ws) : 'General', name, url, by: x.staff ? x.me.name : 'Client', at: x.now };
    x.c.files.push(f); if (t) t.files.push(f);
    x.log('Shared a link, "' + name + '"' + (t ? ', on "' + t.title + '"' : ''), t ? { tid: t.id } : {});
  } },
  'f-add': { roles: ALL, client: true, fn(x, p) {
    // recorded after the server has put the file in Google Drive
    const t = ['general', 'ws'].includes(p.key) ? null : (x.staff ? task(x, p.key) : openTask(x, p.key));
    const ws = p.key === 'ws' ? (L.ql(x.c, str(p.svc, 80)) || refuse('That deliverable no longer exists.')) : null;
    const id = str(p.fileId, 200) || refuse('The upload did not finish.'), name = str(p.name, 200) || 'File';
    const kb = Math.max(1, Math.round((+p.size || 0) / 1024)), size = kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB';
    const f = { folder: t ? L.short(L.ql(x.c, t.svc) || { name: 'General' }) : ws ? L.short(ws) : 'General', name, drive: id, mime: str(p.mime, 100), size, url: '/api/file/' + x.c.id + '/' + encodeURIComponent(id), by: x.staff ? x.me.name : 'Client', at: x.now }; if (/^Brief · /.test(name) && x.staff) f.share = hex(12);
    x.c.files.push(f); if (t) t.files.push(f);
    x.log('Uploaded "' + name + '"' + (t ? ' to "' + t.title + '"' : ''), t ? { tid: t.id } : {});
  } },
  'f-del': { roles: ALL, client: true, async fn(x, p) {
    // removes a file or link everywhere in the project; an uploaded file also goes to the shared drive's trash
    const k = str(p.key, 400), f = x.c.files.find(z => L.fkey(z) === k) || refuse('That file is no longer here.');
    const mine = x.staff ? f.by === x.me.name : f.by === 'Client';
    if (!(x.me.role === 'admin' || mine)) refuse('Only the person who added it can delete this file.');
    const ht = x.c.tasks.find(t => (t.files || []).some(z => L.fkey(z) === k));
    x.c.files = x.c.files.filter(z => L.fkey(z) !== k); x.c.tasks.forEach(t => { t.files = (t.files || []).filter(z => L.fkey(z) !== k); });
    if (f.drive && CFG.drive && CFG.drive.trash) { try { await CFG.drive.trash(f.drive); } catch (e) { /* already gone from Drive */ } }
    x.log('Deleted "' + f.name + '"' + (ht ? ' from "' + ht.title + '"' : ''), Object.assign({ internal: !x.staff ? false : true }, ht ? { tid: ht.id } : {}));
  } },
  'email-pref': { roles: ALL, async fn(x, p) { const off = await getKV(x.cl, 'emailOff', {}), k = x.me.role === 'client' ? (x.me.key || 'c:' + x.me.aid) : 'm:' + x.me.id; /* each client person has her own switch: the main contact c:<account>, others c:<account>:<email> */ if (p.on) delete off[k]; else off[k] = true; await setKV(x.cl, 'emailOff', off); } },
  'mail-test': { roles: ADMIN, fn(x) { x.testMail = true; } },
  'invite-send': { roles: ADMIN, client: true, fn(x) { if (!x.c.email) refuse('Add the client\'s Google email first.'); x.inviteMail = true; x.log('Sent the portal invite to ' + x.c.email, { internal: true }); } },
  'rn-save': { roles: ADMIN, client: true, async fn(x, p) {
    // Prepare a renewal: more months, with this project's services (prices can change), discounts and a note. Send it as a proposal, or extend straight away.
    const q = x.c.quote, d = p.r || {}, then = ['draft', 'sent', 'extend'].includes(p.then) ? p.then : 'draft';
    if (q.status !== 'accepted') refuse('Only an accepted project can be renewed.');
    q.renewals = q.renewals || [];
    let r = d.id ? q.renewals.find(z => z.id === d.id) || refuse('That renewal no longer exists.') : null;
    if (r && r.status === 'accepted') refuse('That renewal is already accepted.');
    if (!r && q.renewals.some(z => ['draft', 'sent', 'changes'].includes(z.status))) refuse('There is already a renewal in progress. Open it to edit.');
    const months = Math.min(24, Math.max(1, int(d.months) || 1));
    const lines = (Array.isArray(d.lines) ? d.lines : []).map(l => { const base = (r && r.lines.find(s => s.id === l.id)) || L.ql(x.c, String(l.id)) || x.catalogue.find(s => s.id === l.id); if (!base) return null; const s = L.clone(base); s.price = Math.max(0, int(l.price)); return s; }).filter(Boolean);
    if (!lines.length) refuse('Choose at least one service to continue with.');
    const no = cleanNo(d.no) || (q.no + '-R' + (q.renewals.length + (r ? 0 : 1)));
    const hit = await numberTaken(x.cl, no, r ? 'r:' + x.c.id + ':' + r.id : ''); if (hit) refuse(no + ' is already used by ' + hit + '.');
    const rec = { no, date: today(), months, lines, discounts: L.cleanDiscounts(d.discounts, months, lines.map(s => s.id)).map(z => Object.assign(z, { id: z.id || rid('d') })), welcome: str(d.welcome, 3000) };
    if (!r) { r = Object.assign({ id: rid('r'), status: 'draft', version: 1, responses: [] }, rec); q.renewals.push(r); } else Object.assign(r, rec);
    if (then === 'sent') { if (['changes', 'declined'].includes(r.status)) r.version = (r.version || 1) + 1; r.status = 'sent'; r.sentAt = x.now; x.log('Renewal proposal ' + r.no + ' sent: ' + months + ' more month' + (months === 1 ? '' : 's') + ' from ' + L.mName(x.c, q.months + 1), { fin: true }); }
    else if (then === 'extend') { applyRenewal(x, r, { name: x.me.name, how: 'Extended by ' + x.me.name + ' without a proposal' }); }
    return { id: r.id };
  } },
  'rn-delete': { roles: ADMIN, client: true, fn(x, p) { const q = x.c.quote, r = L.renewals(x.c).find(z => z.id === p.id) || refuse('That renewal no longer exists.'); if (r.status === 'accepted') refuse('An accepted renewal can\'t be deleted.'); q.renewals = q.renewals.filter(z => z !== r); x.log('Renewal ' + r.no + ' deleted', { fin: true }); } },
  'rn-respond': { roles: ['client'], client: true, async fn(x, p) {
    const r = L.renewals(x.c).find(z => z.id === p.id) || refuse('That renewal is no longer available.'), text = str(p.text, 2000), d = p.decision, by = x.me.name || x.c.contact || 'Client';
    if (r.status !== 'sent') refuse(r.status === 'accepted' ? 'This renewal is already accepted.' : 'This renewal is not open for a response. We will send you an updated one.');
    const hist = o => (r.responses = r.responses || []).push(Object.assign({ version: r.version || 1, by, at: x.now }, o));
    if (d === 'accept') { if (!p.agree) refuse('Tick the box to confirm you agree to the terms.'); const name = str(p.name, 120); if (name.length < 2) refuse('Type your full name to accept.'); hist({ type: 'accepted', text: 'Signed "' + name + '"' }); applyRenewal(x, r, { name, email: x.me.email, how: 'Accepted in the portal by ' + name, terms: str((await getKV(x.cl, 'brand', DEFAULT_BRAND)).terms, 30000) }); }
    else if (d === 'changes') { if (!text) refuse('Tell us what you would like changed.'); r.status = 'changes'; hist({ type: 'changes', text }); x.log('Asked for changes to renewal ' + r.no + ': "' + text + '"'); }
    else if (d === 'decline') { r.status = 'declined'; hist({ type: 'declined', text }); x.log('Declined renewal ' + r.no + (text ? ': "' + text + '"' : '')); }
    else refuse('Choose accept, request changes or decline.');
  } },
  'q-respond': { roles: ['client'], client: true, async fn(x, p) {
    // The client answers a proposal in the portal: accept (agreeing to the terms, with their typed name), ask for changes, or decline.
    const q = x.c.quote, text = str(p.text, 2000), d = p.decision, by = x.me.name || x.c.contact || 'Client';
    if (q.status !== 'sent') refuse(q.status === 'accepted' ? 'This proposal is already accepted.' : 'This proposal is not open for a response. We will send you an updated one.');
    const hist = o => (q.responses = q.responses || []).push(Object.assign({ version: q.version || 1, by, at: x.now }, o));
    if (d === 'accept') {
      if (!p.agree) refuse('Tick the box to confirm you agree to the terms.');
      const name = str(p.name, 120); if (name.length < 2) refuse('Type your full name to accept.');
      const terms = str((await getKV(x.cl, 'brand', DEFAULT_BRAND)).terms, 30000);
      L.acceptQuote(x.c, x.invFormat); q.acceptedAt = x.now; q.acceptedBy = { name, email: x.me.email, at: x.now, terms }; hist({ type: 'accepted', text: 'Signed "' + name + '"' + (terms ? ', agreeing to the Terms and Conditions' : '') });
      x.log('Accepted proposal ' + q.no + ' in the portal, signed "' + name + '". ' + q.months + ' invoices created');
    } else if (d === 'changes') {
      if (!text) refuse('Tell us what you would like changed.');
      q.status = 'changes'; hist({ type: 'changes', text }); x.log('Asked for changes to proposal ' + q.no + ': "' + text + '"');
    } else if (d === 'decline') { q.status = 'declined'; hist({ type: 'declined', text }); x.log('Declined proposal ' + q.no + (text ? ': "' + text + '"' : '')); }
    else refuse('Choose accept, request changes or decline.');
  } },
  'project-create': { roles: ADMIN, async fn(x, p) {
    // The New project form: client, quotation, tasks for every month, team fees and a welcome note, created in one go.
    const w = p.w || {}, k = w.client || {}, then = p.then === 'sent' ? 'sent' : 'draft';
    let a, next = await getKV(x.cl, 'nextQuote', 1001);
    if (w.aid && w.aid !== 'new') {
      a = await getAccount(x.cl, str(w.aid, 60)) || refuse('That client no longer exists.');
      if (k.email !== undefined && !a.email && str(k.email)) a.email = str(k.email).toLowerCase();
    } else {
      const company = str(k.company) || refuse('Enter the company name (screen 1).'), email = str(k.email).toLowerCase();
      if (email && (await allAccounts(x.cl)).some(o => o.email === email)) refuse('Another client already signs in with ' + email + '. Choose that client on screen 1 instead.');
      a = makeAccount({ company, contact: str(k.contact), email, phone: str(k.phone), website: str(k.website) });
    }
    const name = str(w.name, 120) || refuse('Name the project (screen 2).'), no = cleanNo(w.no) || String(next);
    const hit = await numberTaken(x.cl, no, ''); if (hit) refuse('Quotation number ' + no + ' is already used by ' + hit + ' (screen 2).');
    const ids = (Array.isArray(w.ids) ? w.ids : []).map(String);
    // services made just for this project: they live in this quotation only, not in the catalogue
    const own = (Array.isArray(w.custom) ? w.custom : []).filter(s => /^p-/.test(String(s.id))).map(s => ({ id: str(s.id, 40), name: str(s.name, 120) || refuse('A new service needs a name (screen 2).'), price: Math.max(0, int(s.price)), billing: s.billing === 'once' ? 'once' : 'monthly', note: '', bullets: (Array.isArray(s.bullets) ? s.bullets : []).map(b => str(b)).filter(Boolean).slice(0, 12), tasks: [], visits: !!s.visits, live: !!s.live, liveRate: s.live ? Math.max(0, Number(s.liveRate) || 30) : 0, livePct: s.live ? Math.min(100, Math.max(0, Number(s.livePct) || 0)) : 0 }));
    const cat = ids.map(id => x.catalogue.find(s => s.id === id) || own.find(s => s.id === id)).filter(Boolean);
    if (!cat.length) refuse('Choose at least one service (screen 2).');
    const c = syncAccount(makeClient({ name }, no), a), q = c.quote;
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(w.start)) q.start = w.start;
    q.months = Math.min(24, Math.max(1, int(w.months) || 1)); q.committed = q.months; q.renewed = true; q.discount = 0; q.welcome = str(w.welcome, 3000);
    q.discounts = L.cleanDiscounts(w.discounts, q.months, ids).map(d => Object.assign(d, { id: d.id || rid('d') })); q.deposit = L.cleanDeposit(w.deposit);
    const team = id => id ? (x.team.find(m => m.id === id) || refuse('A task is assigned to someone no longer on the team.')).id : '';
    const def = t => { const steps = L.parseSteps(str(t.steps, 4000), x.team), owner = steps.length ? 'gioia' : t.owner === 'client' ? 'client' : 'gioia', who = owner === 'gioia' ? team(t.assignee) : '', fee = Math.max(0, int(t.fee));
      if (fee && !who) refuse('"' + str(t.title, 160) + '" has a fee of ' + L.money(fee) + ' but no one assigned (screen 3).');
      return [str(t.title, 160), owner, owner === 'gioia' && (steps.length ? steps.some(z => z[2] === 'approve') : t.approve !== false), steps, { assignee: who, dueDay: Math.min(31, Math.max(0, int(t.dueDay))), fee: who ? fee : 0 }]; };
    const tasks = Array.isArray(w.tasks) ? w.tasks.filter(t => str(t.title)) : [];
    q.lines = cat.map(s => Object.assign(L.clone(s), { tasks: tasks.filter(t => t.svc === s.id).map(def) }));
    let general = 0;
    tasks.filter(t => t.svc === 'general').forEach(t => { ensureGeneral(c); const d = def(t), nt = L.newTask(c.id + '-n' + hex(4), 'general', 0, d); nt.assignee = d[4].assignee; if (d[4].fee) nt.feeDraft = { member: d[4].assignee, amount: d[4].fee }; c.tasks.push(nt); general++; });
    // team fees
    const fees = [];
    for (const f of Array.isArray(w.fees) ? w.fees : []) {
      if (!f.member) continue;
      const m = x.team.find(z => z.id === f.member) || refuse('A fee is for someone no longer on the team.');
      if (f.svc === '__item') { const amt = int(f.amount), item = str(f.item, 120) || refuse('Name the one-off item for ' + m.name + '\'s fee (screen 4).'); if (amt <= 0) refuse('Enter the amount for ' + m.name + '\'s fee (screen 4).'); fees.push({ kind: 'item', member: m.id, item, amount: amt, m: 0, svc: '' }); continue; }
      const s = q.lines.find(z => z.id === f.svc) || refuse('A fee is for a service that is not in this quotation (screen 4).');
      const pct = f.type === 'pct' ? Math.min(100, Math.max(0, Number(f.pct) || 0)) : 0, amt = pct ? Math.round(s.price * pct / 100) : int(f.amount);
      if (amt <= 0) refuse('Enter the amount for ' + m.name + '\'s fee on ' + L.short(s) + ' (screen 4).');
      (s.billing === 'monthly' ? Array.from({ length: q.months }, (_, i) => i + 1) : [0]).forEach(mm => fees.push({ kind: 'month', member: m.id, svc: s.id, m: mm, rule: f.rule === 'all' ? 'all' : 'prorata', amount: amt, pct, base: pct ? s.price : 0, item: '' }));
    }
    await saveAccount(x.cl, a);
    if (no === String(next) || (/^\d+$/.test(no) && +no >= next)) await setKV(x.cl, 'nextQuote', (/^\d+$/.test(no) ? Math.max(+no, next) : next) + 1);
    fees.forEach(f => { const rec = Object.assign({ id: rid('f'), cid: c.id, taskId: '', stage: null, note: '', paid: 0, notified: 0, created: x.now, rule: 'prorata', pct: 0, base: 0 }, f); x.fees.push(rec); });
    if (fees.length) { x.save.fees = true; [...new Set(fees.map(f => f.member))].forEach(id => x.log('Assigned you fees on the new project "' + name + '" for ' + a.company, { internal: true, priv: id, cid: c.id })); }
    if (then === 'sent') { q.status = 'sent'; q.version = 1; }
    x.c = c;
    x.log('New project "' + name + '" for ' + a.company + ': quotation ' + no + (then === 'sent' ? ' sent to the portal' : ' saved as a draft') + ', ' + tasks.length + ' tasks' + (fees.length ? ', team fees set' : ''), { internal: true });
    return { cid: c.id };
  } },
  'q-save': { roles: ADMIN, async fn(x, p) {
    // Saves a quotation: for a project being drafted, a new project on an existing client, or a brand new client.
    const q = p.q || {}, then = ['draft', 'sent', 'accept'].includes(p.then) ? p.then : 'draft';
    const ids = (Array.isArray(q.ids) ? q.ids : []).map(String), no = cleanNo(p.no);
    let next = await getKV(x.cl, 'nextQuote', 1001);
    if (p.cid && p.cid !== 'new') x.c = await getClient(x.cl, str(p.cid, 60)) || refuse('That project no longer exists.');
    else {
      let a;
      if (!p.aid || p.aid === 'new') {
        const k = p.client || {}, company = str(k.company) || refuse('Enter the company name.'), email = str(k.email).toLowerCase();
        if (email && (await allAccounts(x.cl)).some(o => o.email === email)) refuse('Another client already signs in with ' + email + '. Choose that client instead.');
        a = makeAccount({ company, contact: str(k.contact), email, website: str(k.website) }); await saveAccount(x.cl, a);
        x.log('Client account created for ' + company, { internal: true, cid: 'a:' + a.id });
      } else a = await getAccount(x.cl, str(p.aid, 60)) || refuse('That client no longer exists.');
      x.c = syncAccount(makeClient({ name: str(p.name, 120) || refuse('Name the project, for example "2027 Website Redesign".') }, no || next), a);
      if (!no || no === String(next)) await setKV(x.cl, 'nextQuote', next + 1);
      x.log('New project "' + x.c.name + '" for ' + a.company, { internal: true });
    }
    const cq = x.c.quote; if (['accepted', 'cancelled'].includes(cq.status)) refuse('This quotation is already ' + cq.status + '.');
    if (p.name !== undefined && str(p.name, 120)) x.c.name = str(p.name, 120);
    if (no && no !== cq.no) {
      if (cq.status !== 'pending' && !p.override) refuse('Quotation ' + cq.no + ' has already been sent. Tick "Change it anyway" to change its number.');
      const hit = await numberTaken(x.cl, no, 'q:' + x.c.id); if (hit) refuse(no + ' is already used by ' + hit + '.');
      if (cq.status !== 'pending') x.log('Quotation number changed from ' + cq.no + ' to ' + no + ' after it was sent', { fin: true });
      cq.no = no;
    } else if (no) { const hit = await numberTaken(x.cl, no, 'q:' + x.c.id); if (hit) refuse(no + ' is already used by ' + hit + '.'); }
    if (/^\d+$/.test(cq.no) && +cq.no >= next && cq.no !== String(next)) await setKV(x.cl, 'nextQuote', +cq.no + 1);
    // keep this project's own copy of each service (its tasks, assignees and fees); only newly added services come from the catalogue
    cq.lines = ids.map(id => cq.lines.find(s => s.id === id) || L.clone(x.catalogue.find(s => s.id === id) || {})).filter(s => s.id);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(q.start)) cq.start = q.start;
    cq.months = Math.min(24, Math.max(1, int(q.months) || 1)); cq.committed = cq.months; cq.renewed = true; cq.discount = 0;
    cq.discounts = L.cleanDiscounts(q.discounts, cq.months, ids).map(d => Object.assign(d, { id: d.id || rid('d') })); if (q.deposit !== undefined) cq.deposit = L.cleanDeposit(q.deposit);
    if (p.welcome !== undefined) cq.welcome = str(p.welcome, 3000);
    if (then !== 'draft' && !cq.lines.length) refuse('Add at least one service first.');
    if (then === 'sent') { const again = ['changes', 'declined'].includes(cq.status); if (again) cq.version = (cq.version || 1) + 1; else cq.version = cq.version || 1; cq.status = 'sent'; x.log(again ? 'Updated proposal ' + cq.no + ' (version ' + cq.version + ') sent' : 'Quotation ' + cq.no + ' sent', { fin: true }); }
    if (then === 'accept') { L.acceptQuote(x.c, x.invFormat); x.c.quote.acceptedAt = x.now; x.log('Quotation ' + cq.no + ' accepted. ' + cq.months + ' monthly invoices created', { fin: true }); }
    return { cid: x.c.id };
  } },
  'fee-save': { roles: ADMIN, async fn(x, p) {
    const d = p.fee || {};
    if (d.id && (x.fees.find(ff => ff.id === d.id) || {}).exp) refuse('This is an expense claim. Change it from the expense instead.');
    const m = x.team.find(mm => mm.id === d.member) || refuse('Choose the team member.');
    const kind = ['month', 'task', 'item'].includes(d.kind) ? d.kind : 'month';
    const c = await getClient(x.cl, str(d.cid, 60)) || refuse('Choose the project.');
    let s = null, t = null, stage = null, item = '', month = 0;
    const proj = kind === 'month' && !str(d.svc, 80);
    if (kind === 'month' && !proj) { s = L.ql(c, str(d.svc, 80)) || refuse('Choose the service.'); month = s.billing === 'monthly' && !s.adhoc ? Math.min(c.quote.months, Math.max(1, int(d.m) || 1)) : 0; }
    if (proj) { month = Math.min(c.quote.months, Math.max(1, int(d.m) || 1)); if (d.type === 'pct') refuse('Choose a service to use a percentage, or enter a fixed amount.'); }
    if (kind === 'task') { t = c.tasks.find(z => z.id === d.taskId) || refuse('Choose the task.'); if (d.stage !== '' && d.stage !== null && d.stage !== undefined) { stageAt(t, d.stage); stage = int(d.stage); } }
    if (kind === 'item') item = str(d.item, 120) || refuse('Name the item.');
    const pct = kind === 'month' && d.type === 'pct' ? Math.min(100, Math.max(0, Number(d.pct) || 0)) : 0, base = s ? L.feeBase(c, s) : 0;
    const amount = pct ? Math.round(base * pct / 100) : Math.floor(Number(d.amount) || 0); if (!(amount > 0)) refuse(pct ? 'Enter the percentage.' : 'Enter the fee amount.');
    const acc = kind === 'item' && /^\d{4}-\d{2}$/.test(str(d.acc, 7)) ? str(d.acc, 7) : '';
    const rec = { kind, proj, acc, member: m.id, cid: c.id, svc: s ? s.id : '', m: month, taskId: t ? t.id : '', stage, item, rule: ['all', 'inv'].includes(d.rule) ? d.rule : 'prorata', amount, pct, base: pct ? base : 0, note: str(d.note, 300) };
    if (d.id) {
      const f = x.fees.find(ff => ff.id === d.id) || refuse('That fee no longer exists.');
      if ((f.paid || 0) > amount) refuse(L.money(f.paid) + ' of this fee has been paid already, so it can\'t go below that.');
      if (f.member !== m.id && f.paid) refuse('Part of this fee has been paid to ' + (x.team.find(z => z.id === f.member) || {}).name + '. Undo that payout before changing who it is for.');
      Object.assign(f, rec); x.save.fees = true; return;
    }
    const months = kind === 'month' && month && d.repeat && (proj || (s.billing === 'monthly' && !s.adhoc)) ? Array.from({ length: c.quote.months - month + 1 }, (_, i) => month + i) : [month];
    months.forEach(mm => { const f = Object.assign({ id: rid('f'), paid: 0, notified: 0, created: x.now }, rec, { m: mm }); x.fees.push(f); x.log('Assigned you a fee of ' + L.money(amount) + ' for ' + feeLabel(c, f), { internal: true, priv: m.id, cid: c.id }); });
    x.save.fees = true; return { count: months.length, who: m.name, amount, label: feeLabel(c, Object.assign({}, rec, { m: months[0] })), project: c.company + ', ' + c.name };
  } },
  'fee-del': { roles: ADMIN, async fn(x, p) { const f = x.fees.find(ff => ff.id === p.id) || refuse('That fee no longer exists.'); if (f.exp) refuse('This is an expense claim. Change or remove the expense instead.'); if (f.paid) refuse('Part of this fee has been paid. Undo that payout first.'); if (billedOpen(await getKV(x.cl, 'bills', []), f.id)) refuse('This fee is on an invoice the team member sent. Query or pay that invoice first.'); x.fees = x.fees.filter(ff => ff.id !== p.id); x.save.fees = true; } },
  'payout-create': { roles: ADMIN, async fn(x, p) {
    // Pays everything a person has earned and not yet been paid, on the date the admin enters.
    const m = member(x, p.member), date = str(p.date, 10); if (!isDate(date)) refuse('Enter the payment date.');
    const only = Array.isArray(p.feeIds) ? p.feeIds.map(String) : null, cache = {}, lines = [], bills = await getKV(x.cl, 'bills', []);
    for (const f of x.fees.filter(z => z.member === m.id && (!only || only.includes(z.id)))) {
      const c = cache[f.cid] || (cache[f.cid] = await getClient(x.cl, f.cid)), owed = L.feeOwed(c, f) - billedOpen(bills, f.id);
      if (owed > 0) { lines.push({ feeId: f.id, amount: owed, label: (c ? c.company + ' · ' : '') + feeLabel(c, f) }); f.paid = (f.paid || 0) + owed; }
    }
    if (!lines.length) refuse(m.name + ' has nothing owing right now, apart from fees on invoices they sent. Pay those from the invoice.');
    const total = lines.reduce((a, l) => a + l.amount, 0), payouts = await getKV(x.cl, 'payouts', []);
    payouts.push(Object.assign({ id: rid('p'), member: m.id, date, lines, total, note: str(p.note, 300), by: x.me.name, at: x.now }, p.invoiceNo || p.fileId ? { invoiceNo: str(p.invoiceNo, 60), invoiceDate: isDate(str(p.invoiceDate, 10)) ? str(p.invoiceDate, 10) : '', file: str(p.fileId, 200), fileName: str(p.fileName, 200) } : {}));
    await setKV(x.cl, 'payouts', payouts); x.save.fees = true;
    x.log('Paid you ' + L.money(total) + ' on ' + date + ' for ' + lines.length + ' fee' + (lines.length === 1 ? '' : 's'), { internal: true, priv: m.id, cid: '' });
    return { total };
  } },
  /* ---------- invoices from team members and vendors to Gioia ---------- */
  /* profile photo: upload a small one (resized in the browser), go back to the Google photo, or show initials only */
  'me-pic': { roles: ALL, async fn(x, p) {
    const pics = await getKV(x.cl, 'pics', {}), k = String(x.me.email || '').toLowerCase(), cur = Object.assign({}, pics[k]);
    if (p.mode === 'custom') { const d = String(p.data || ''); if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 90000) refuse('That photo could not be used. Try a JPG or PNG.'); cur.custom = d; cur.off = false; }
    else if (p.mode === 'google') { delete cur.custom; cur.off = false; }
    else if (p.mode === 'off') cur.off = true;
    else refuse('Choose a photo option.');
    pics[k] = cur; await setKV(x.cl, 'pics', pics);
  } },
  'rem-cfg': { roles: ADMIN, async fn(x, p) {
    const c = p.cfg || {}, n = (v, lo, hi, d) => { const k = int(v); return k >= lo && k <= hi ? k : d; }, D = REMIND_DEFAULT;
    const cfg = { hour: n(c.hour, 6, 20, D.hour), team: !!c.team, teamBefore: n(c.teamBefore, 1, 7, D.teamBefore), overdueEvery: n(c.overdueEvery, 0, 14, D.overdueEvery), client: !!c.client, clientAfter: n(c.clientAfter, 1, 14, D.clientAfter), clientEvery: n(c.clientEvery, 0, 30, D.clientEvery), invBefore: n(c.invBefore, 0, 14, D.invBefore), invOnDue: !!c.invOnDue, admin: !!c.admin, weekday: n(c.weekday, 0, 6, D.weekday) };
    await setKV(x.cl, 'remindCfg', cfg); x.log('Updated the reminder settings', { internal: true, cid: '' });
  } },
  'rem-toggle': { roles: ADMIN, async fn(x, p) { await setKV(x.cl, 'remindersOff', !p.on); x.log(p.on ? 'Turned daily reminders on' : 'Turned daily reminders off', { internal: true, cid: '' }); } },
  /* admins can set the photo for a team member or a client contact */
  /* a client company's logo, shown on every project of that company */
  'logo-set': { roles: ADMIN, client: true, async fn(x, p) {
    const logos = await getKV(x.cl, 'logos', {}), d = String(p.data || '');
    if (p.remove) delete logos[x.c.aid];
    else { if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 160000) refuse('That logo could not be used. Try a PNG or JPG.'); logos[x.c.aid] = d; }
    await setKV(x.cl, 'logos', logos); x.log(p.remove ? 'Removed the logo for ' + x.c.company : 'Updated the logo for ' + x.c.company, { internal: true });
  } },
  'pic-set': { roles: ADMIN, async fn(x, p) {
    const mm = p.member ? x.team.find(m => m.id === p.member) : null;
    const k = mm ? (mm.email ? String(mm.email).toLowerCase() : 'm:' + mm.id) : String(p.email || '').toLowerCase().trim(); if (!k) refuse('That person has no email address yet.');
    const known = !!mm || x.team.some(m => String(m.email || '').toLowerCase() === k) || (await allProjects(x.cl)).some(c => String(c.email || '').toLowerCase() === k);
    if (!known) refuse('That email is not on the team or a client project.');
    const pics = await getKV(x.cl, 'pics', {}), cur = Object.assign({}, pics[k]);
    if (p.mode === 'custom') { const d = String(p.data || ''); if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 90000) refuse('That photo could not be used. Try a JPG or PNG.'); cur.custom = d; cur.off = false; }
    else if (p.mode === 'google') { delete cur.custom; cur.off = false; }
    else if (p.mode === 'off') cur.off = true;
    else refuse('Choose a photo option.');
    pics[k] = cur; await setKV(x.cl, 'pics', pics);
    x.log('Updated the profile photo for ' + str(p.name, 80), { internal: true, cid: '' });
  } },
  'me-bank': { roles: STAFF, fn(x, p) {
    const m = member(x, x.me.id), b = p.bank || {}, v = k => str(b[k], k === 'address' ? 300 : 120);
    m.bank = { name: v('name'), company: v('company'), address: v('address'), bankName: v('bankName'), accName: v('accName'), accNo: v('accNo'), paynowName: v('paynowName'), paynow: v('paynow') };
    if (!m.bank.name) m.bank.name = m.name;
    x.save.team = true; x.log('Payment details saved', { internal: true, priv: m.id, cid: '' });
  } },
  'bill-submit': { roles: STAFF, async fn(x, p) {
    // an admin can add an invoice on behalf of someone who sent it outside the portal (p.member); it must come with their file
    const behalf = x.me.role === 'admin' && p.member && p.member !== x.me.id, m = member(x, behalf ? p.member : x.me.id), bk = m.bank || {};
    const file = str(p.fileId, 200); if (behalf && !file) refuse('Upload the invoice they sent you.');
    if (!file && !((bk.bankName && bk.accNo && bk.accName) || bk.paynow)) refuse('Add your payment details first (a bank account, or a PayNow number or UEN), or upload your own invoice.');
    const bills = await getKV(x.cl, 'bills', []), no = str(p.no, 40) || refuse('Give your invoice a number.');
    if (bills.some(b => b.member === m.id && b.status !== 'withdrawn' && b.no.toLowerCase() === no.toLowerCase())) refuse((behalf ? m.name + ' already has an invoice numbered ' : 'You already sent an invoice numbered ') + no + '. Use a new number.');
    const date = str(p.date, 10); if (!isDate(date)) refuse('Choose the invoice date.');
    const ids = (Array.isArray(p.feeIds) ? p.feeIds : []).map(String); if (!ids.length) refuse('Tick at least one fee to bill.');
    const cache = {}, lines = [];
    for (const f of x.fees.filter(z => z.member === m.id && ids.includes(z.id))) {
      const c = cache[f.cid] || (cache[f.cid] = await getClient(x.cl, f.cid)), left = L.feeOwed(c, f) - billedOpen(bills, f.id);
      if (left > 0) lines.push({ feeId: f.id, mk: L.feeMonth(c, f), amount: left, label: (c ? c.company + ' · ' : '') + feeLabel(c, f), client: c ? c.company : f.exp ? 'Expense claims' : '', project: c ? c.name : '', item: feeLabel(c, f).replace(/^"(.*)"/, '$1'), note: str(f.note, 300) });
    }
    if (!lines.length) refuse('Those fees are already billed or paid.');
    const total = lines.reduce((a, l) => a + l.amount, 0);
    bills.push(Object.assign({ id: rid('b'), member: m.id, no, date, period: L.periodName(lines.map(l => l.mk)) || str(p.period, 60), note: str(p.note, 500), lines, total, from: { name: bk.name || m.name, company: bk.company || '', address: bk.address || '', email: m.email || '' }, bank: { bankName: bk.bankName || '', accName: bk.accName || '', accNo: bk.accNo || '', paynowName: bk.paynowName || '', paynow: bk.paynow || '' }, status: 'submitted', at: x.now, history: [{ text: 'Submitted', by: m.name, at: x.now }] }, file ? { file, fileName: str(p.fileName, 200) || 'Invoice' } : {}));
    await setKV(x.cl, 'bills', bills);
    x.log(behalf ? 'Added invoice ' + no + ' from ' + m.name + ' (' + L.money(total) + ')' : m.name + ' sent invoice ' + no + ' for ' + L.money(total), { internal: true, cid: '' });
    return { total, no, name: m.name };
  } },
  'bill-withdraw': { roles: STAFF, async fn(x, p) {
    const bills = await getKV(x.cl, 'bills', []), b = bills.find(z => z.id === p.id && z.member === x.me.id) || refuse('That invoice no longer exists.');
    if (!['submitted', 'approved', 'queried'].includes(b.status)) refuse(b.status === 'paid' ? 'This invoice has been paid.' : 'This invoice can no longer be withdrawn.');
    b.status = 'withdrawn'; b.history.push({ text: 'Withdrawn', by: x.me.name, at: x.now }); await setKV(x.cl, 'bills', bills);
    x.log('Withdrew invoice ' + b.no, { internal: true, priv: x.me.id, cid: '' });
  } },
  'bill-approve': { roles: ADMIN, async fn(x, p) {
    const bills = await getKV(x.cl, 'bills', []), b = bills.find(z => z.id === p.id) || refuse('That invoice no longer exists.');
    if (b.status !== 'submitted' && b.status !== 'queried') refuse('This invoice is ' + b.status + '.');
    b.status = 'approved'; b.history.push({ text: 'Approved', by: x.me.name, at: x.now }); await setKV(x.cl, 'bills', bills);
    x.log('Approved invoice ' + b.no + ' (' + L.money(b.total) + ')', { internal: true, priv: b.member, cid: '' }); return { member: b.member, no: b.no };
  } },
  'bill-query': { roles: ADMIN, async fn(x, p) {
    const bills = await getKV(x.cl, 'bills', []), b = bills.find(z => z.id === p.id) || refuse('That invoice no longer exists.');
    if (b.status === 'paid' || b.status === 'withdrawn') refuse('This invoice is ' + b.status + '.');
    const note = str(p.note, 500) || refuse('Say what needs checking.');
    b.status = 'queried'; b.query = note; b.history.push({ text: 'Question: ' + note, by: x.me.name, at: x.now }); await setKV(x.cl, 'bills', bills);
    x.log('Question on invoice ' + b.no + ': ' + note, { internal: true, priv: b.member, cid: '' }); return { member: b.member, no: b.no, note };
  } },
  'bill-pay': { roles: ADMIN, async fn(x, p) {
    const bills = await getKV(x.cl, 'bills', []), b = bills.find(z => z.id === p.id) || refuse('That invoice no longer exists.');
    if (!['submitted', 'approved', 'queried'].includes(b.status)) refuse('This invoice is ' + b.status + '.');
    const date = str(p.date, 10); if (!isDate(date)) refuse('Enter the payment date.');
    const lines = b.lines.map(l => { const f = x.fees.find(z => z.id === l.feeId); if (f) f.paid = Math.min(f.amount, (f.paid || 0) + l.amount); return Object.assign({}, l); });
    const payouts = await getKV(x.cl, 'payouts', []), po = { id: rid('p'), member: b.member, date, lines, total: b.total, note: str(p.note, 300), by: x.me.name, at: x.now, invoiceNo: b.no, invoiceDate: b.date, billId: b.id }; if (b.file) { po.file = b.file; po.fileName = b.fileName; }
    payouts.push(po); await setKV(x.cl, 'payouts', payouts); x.save.fees = true;
    b.status = 'paid'; b.paidOn = date; b.payoutId = po.id; b.history.push({ text: 'Paid on ' + date, by: x.me.name, at: x.now }); await setKV(x.cl, 'bills', bills);
    x.log('Invoice ' + b.no + ' paid: ' + L.money(b.total) + ' on ' + date, { internal: true, priv: b.member, cid: '' });
    return { total: b.total, member: b.member, no: b.no };
  } },
  'payout-del': { roles: ADMIN, async fn(x, p) {
    const payouts = await getKV(x.cl, 'payouts', []), po = payouts.find(z => z.id === p.id) || refuse('That payment no longer exists.');
    po.lines.forEach(l => { const f = x.fees.find(z => z.id === l.feeId); if (f) f.paid = Math.max(0, (f.paid || 0) - l.amount); });
    await setKV(x.cl, 'payouts', payouts.filter(z => z.id !== po.id)); x.save.fees = true;
    if (po.billId) { const bills = await getKV(x.cl, 'bills', []), b = bills.find(z => z.id === po.billId); if (b) { b.status = 'approved'; delete b.paidOn; delete b.payoutId; b.history.push({ text: 'Payment undone', by: x.me.name, at: x.now }); await setKV(x.cl, 'bills', bills); } }
    x.log('Removed the payment of ' + L.money(po.total) + ' dated ' + po.date + '. Those fees are owing again', { internal: true, priv: po.member, cid: '' });
  } },
  'svc-save': { roles: ADMIN, fn(x, p) {
    const d = p.svc || {}, name = str(d.name) || refuse('Give the service a name.');
    const s = { id: str(d.id, 40) || rid('s'), name, price: Math.max(0, int(d.price)), billing: d.billing === 'once' ? 'once' : 'monthly', note: str(d.note), visits: !!d.visits, engage: !!d.engage, live: !!d.live, liveRate: Math.max(0, Number(d.liveRate) || 0), livePct: Math.min(100, Math.max(0, Number(d.livePct) || 0)),
      bullets: (Array.isArray(d.bullets) ? d.bullets : []).map(b => str(b)).filter(Boolean).slice(0, 12),
      prep: (Array.isArray(d.prep) ? d.prep : []).map(t => [str(t[0], 160), t[1] === 'client' ? 'client' : 'gioia', false]).filter(t => t[0]).slice(0, 30),
      tasks: (Array.isArray(d.tasks) ? d.tasks : []).map(t => { const st = L.parseSteps(Array.isArray(t[3]) ? L.stepsText(t[3]) : str(t[3], 4000)); return st.length ? [str(t[0], 160), 'gioia', st.some(z => z[2] === 'approve'), st] : [str(t[0], 160), t[1] === 'client' ? 'client' : 'gioia', !!t[2] && t[1] !== 'client']; }).filter(t => t[0]).slice(0, 40) };
    const i = x.catalogue.findIndex(c => c.id === s.id);
    if (i >= 0) x.catalogue[i] = s; else x.catalogue.push(s);
    x.save.catalogue = true; return { id: s.id };
  } },
  'svc-delete': { roles: ADMIN, fn(x, p) { x.catalogue = x.catalogue.filter(s => s.id !== p.id); x.save.catalogue = true; } },
  'team-add': { roles: ADMIN, async fn(x, p) {
    const name = str(p.name, 80), email = str(p.email, 200).toLowerCase(), nk = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
    if (!name) refuse('Enter the name.');
    const same = x.team.find(m => nk(m.name) === nk(name)); if (same && !p.dupOk) refuse(same.name + ' is already on the team. To give her another role, open Details on her row and add it there.');
    if (email && !/^\S+@\S+\.\S+$/.test(email)) refuse('That does not look like an email address.');
    if (email && x.team.some(m => m.email === email)) refuse('That email is already on the team.');
    const role = ['admin', 'team', ...VKINDS].includes(p.role) ? p.role : p.admin ? 'admin' : 'team';
    const rec = { id: rid('m'), name, email, admin: role === 'admin' }; if (VKINDS.includes(role)) rec.kind = role;
    ['company', 'phone', 'what', 'pay'].forEach(k => { const v = str(p[k], k === 'pay' ? 500 : 160); if (v) rec[k] = v; });
    if (p.streams && role !== 'streamer') rec.streams = true;
    const kid = str(p.komId, 40); if (kid && role !== 'kom') { const k = (await getKV(x.cl, 'koms', [])).find(z => z.id === kid) || refuse('That KOM is no longer in the directory.'), other = x.team.find(z => z.komId === kid);
      if (other) refuse(k.name + ' already has a profile (' + other.name + '). Add the role there instead.'); rec.komId = kid; }
    x.team.push(rec); x.save.team = true;
    if (email && p.welcome !== false) x.teamMail = rec;
    return { id: rec.id, welcomed: !!x.teamMail };
  } },
  'team-welcome': { roles: ADMIN, fn(x, p) { const m = member(x, p.id); if (!m.email) refuse('Add their Google email first.'); x.teamMail = m; x.log('Sent the welcome email to ' + m.name, { internal: true, cid: '' }); } },
  'team-update': { roles: ADMIN, fn(x, p) {
    const m = x.team.find(m => m.id === p.id) || refuse('That team member no longer exists.');
    if (p.name !== undefined) m.name = str(p.name, 80) || m.name;
    if (p.role !== undefined || p.admin !== undefined) {
      const role = ['admin', 'team', ...VKINDS].includes(p.role) ? p.role : p.admin ? 'admin' : 'team', admin = role === 'admin', was = m.admin ? 'admin' : VKINDS.includes(m.kind) ? m.kind : 'team';
      if (m.id === x.me.id && role !== 'admin') refuse('You cannot remove your own admin access. Ask another admin to change it.');
      if (!admin && !x.team.some(o => o.id !== m.id && o.admin)) refuse('There must always be at least one admin.');
      if (role !== was) { m.admin = admin; if (VKINDS.includes(role)) m.kind = role; else delete m.kind; x.log(m.name + ' is now ' + ROLE_NAME[role], { internal: true, cid: '' }); }
    }
    ['company', 'phone', 'what', 'pay'].forEach(k => { if (p[k] !== undefined) m[k] = str(p[k], k === 'pay' ? 500 : 160); });
    if (p.rate !== undefined) m.rate = Math.max(0, Math.round((Number(p.rate) || 0) * 100) / 100);
    if (p.streams !== undefined) m.streams = !!p.streams;
    if (p.tier !== undefined) m.tier = str(p.tier, 20);
    if (p.email !== undefined) { const email = str(p.email, 200).toLowerCase(); if (email && x.team.some(o => o.id !== m.id && o.email === email)) refuse('That email is already on the team.'); if (m.id === x.me.id && email !== m.email) refuse('You cannot change your own sign-in email here.'); if (email && !/^\S+@\S+\.\S+$/.test(email)) refuse('That does not look like an email address.'); m.email = email; }
    x.save.team = true;
  } },
  'team-del': { roles: ADMIN, async fn(x, p) {
    if (p.id === x.me.id) refuse('You cannot remove yourself.');
    x.team = x.team.filter(m => m.id !== p.id); x.save.team = true;
    const rows = (await x.cl.query('select v from clients')).rows;
    for (const r of rows) { let hit = false; r.v.tasks.forEach(t => { if (t.assignee === p.id) { t.assignee = ''; hit = true; } (t.stages || []).forEach(st => { if (st.assignee === p.id) { st.assignee = ''; hit = true; } }); }); if (hit) await saveClient(x.cl, r.v); }
  } },
  /* one person, one profile: fold a duplicate record (e.g. her KOM or streamer record) into her main profile */
  'team-merge': { roles: ADMIN, async fn(x, p) {
    const from = x.team.find(m => m.id === str(p.from, 40)) || refuse('That profile no longer exists.'), into = x.team.find(m => m.id === str(p.into, 40)) || refuse('Choose the profile to keep.');
    if (from.id === into.id) refuse('Choose a different profile to keep.');
    if (from.id === x.me.id) refuse('Keep your own profile: merge the other record into yours instead.');
    if (from.email && into.email && from.email !== into.email) refuse('Both profiles sign in with their own email. Remove one email first, then merge.');
    if (from.komId && into.komId && from.komId !== into.komId) refuse(into.name + ' is already linked to another KOM in the directory.');
    if (from.admin && !into.admin) into.admin = true;
    if (from.kind === 'kom' || from.komId) { into.komId = into.komId || from.komId; }
    if (from.kind === 'streamer' || from.streams) { if (into.kind !== 'streamer') into.streams = true; }
    ['email', 'phone', 'company', 'what', 'pay', 'tier', 'rate', 'pic'].forEach(k => { if (!into[k] && from[k]) into[k] = from[k]; });
    if (into.kind === 'kom' && from.kind !== 'kom') { into.komId = into.komId || ''; delete into.kind; if (into.what === 'KOM') into.what = ''; }
    const a = from.id, b = into.id, swap = v => {
      if (typeof v === 'string') return v === a ? b : v.endsWith(':' + a) ? v.slice(0, -a.length) + b : v === 'm:' + a ? 'm:' + b : v;
      if (Array.isArray(v)) return v.map(swap);
      if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach(k => { o[k === a ? b : k] = swap(v[k]); }); return o; }
      return v; };
    x.fees = swap(x.fees); x.save.fees = true;
    const has = v => JSON.stringify(v).includes(a);
    for (const r of (await x.cl.query('select v from clients')).rows) if (has(r.v)) await saveClient(x.cl, swap(r.v));
    for (const r of (await x.cl.query('select v from accounts')).rows) if (has(r.v)) await x.cl.query('insert into accounts(id,v) values($1,$2) on conflict(id) do update set v=excluded.v', [r.v.id, JSON.stringify(swap(r.v))]);
    for (const r of (await x.cl.query('select id, v from feed')).rows) if (has(r.v)) await x.cl.query('update feed set v=$2 where id=$1', [r.id, JSON.stringify(swap(r.v))]);
    for (const r of (await x.cl.query('select k, v from kv')).rows) if (!['team', 'fees', 'catalogue'].includes(r.k) && has(r.v)) await setKV(x.cl, r.k, swap(r.v));
    x.team = x.team.filter(m => m.id !== a); x.save.team = true;
    x.log('Merged ' + from.name + ' (' + ROLE_NAME[from.admin ? 'admin' : VKINDS.includes(from.kind) ? from.kind : 'team'] + ') into ' + into.name + '\'s profile', { internal: true, cid: '' });
    return { id: b };
  } },
  'team-also': { roles: ADMIN, async fn(x, p) { // extra roles on one profile: also a KOM (linked to the directory), also does live streams
    const m = x.team.find(z => z.id === str(p.id, 40)) || refuse('That team member no longer exists.');
    if (p.komId !== undefined) { const kid = str(p.komId, 40);
      if (kid) { const dir = await getKV(x.cl, 'koms', []), k = dir.find(z => z.id === kid) || refuse('That KOM is no longer in the directory.'), other = x.team.find(z => z.id !== m.id && z.komId === kid);
        if (other) refuse(k.name + ' already has a profile (' + other.name + '). Use Merge to join the two.'); m.komId = kid; }
      else if (m.kind !== 'kom') delete m.komId; }
    if (p.streams !== undefined && m.kind !== 'streamer') m.streams = !!p.streams;
    x.save.team = true;
  } },
  'import-preview': { roles: ADMIN, fn(x, p) { return applyPlan(x, p.plan, true); } },
  'import-create': { roles: ADMIN, fn(x, p) { return applyPlan(x, p.plan, false); } },
  'brand-save': { roles: ADMIN, async fn(x, p) {
    const b = p.brand || {}, old = await getKV(x.cl, 'brand', DEFAULT_BRAND), pay = {};
    ['fast', 'meps', 'acct', 'bank', 'swift', 'baddr', 'uen', 'note'].forEach(k => { pay[k] = str((b.pay || {})[k] !== undefined ? b.pay[k] : (old.pay || {})[k], 300); });
    let qr = old.qr || '';
    if (b.qr !== undefined) { qr = str(b.qr, 200000); if (qr && !/^data:image\/(png|jpeg|webp);base64,/.test(qr)) refuse('The QR code must be a PNG or JPG image.'); }
    await setKV(x.cl, 'brand', { mark: str(b.mark, 40) || 'CLIENT DESK', tagline: str(b.tagline, 80), company: str(b.company, 120), address: str(b.address, 400), terms: str(b.terms, 30000), welcome: str(b.welcome, 3000), pay, qr });
  } },
  /* preparation templates: a named list of set-up tasks to drop into a project's Preparation deliverable */
  'ptpl-save': { roles: STAFF, async fn(x, p) {
    const list = await getKV(x.cl, 'prepTemplates', []), name = str(p.name, 80) || refuse('Give the template a name.');
    const tasks = (Array.isArray(p.tasks) ? p.tasks : []).map(t => ({ title: str(t.title, 160), owner: t.owner === 'client' ? 'client' : 'gioia', steps: L.stepsText(L.toStages(str(t.steps, 4000), x.team), x.team) })).filter(t => t.title).slice(0, 60);
    if (!tasks.length) refuse('Add at least one task.');
    if (list.some(t => t.id !== p.id && t.name.toLowerCase() === name.toLowerCase())) refuse('There is already a template called "' + name + '".');
    const rec = { name, tasks, at: x.now };
    if (p.id) { const t = list.find(z => z.id === p.id) || refuse('That template no longer exists.'); Object.assign(t, rec, { editedBy: x.me.name }); }
    else list.push(Object.assign({ id: rid('pt'), by: x.me.id, byName: x.me.name }, rec));
    await setKV(x.cl, 'prepTemplates', list);
  } },
  'ptpl-delete': { roles: STAFF, async fn(x, p) {
    const list = await getKV(x.cl, 'prepTemplates', []), t = list.find(z => z.id === p.id) || refuse('That template no longer exists.');
    if (x.me.role !== 'admin' && t.by !== x.me.id) refuse('Only ' + t.byName + ' can delete this template.');
    await setKV(x.cl, 'prepTemplates', list.filter(z => z !== t));
  } },
  'ptpl-apply': { roles: ADMIN, client: true, async fn(x, p) {
    const t = (await getKV(x.cl, 'prepTemplates', [])).find(z => z.id === p.id) || refuse('That template no longer exists.');
    ensurePrep(x.c); const have = new Set(x.c.tasks.filter(z => z.svc === 'prep').map(z => z.title.toLowerCase())); let n = 0;
    t.tasks.forEach(d => { if (have.has(d.title.toLowerCase())) return; const k = L.newTask(x.c.id + '-p' + hex(4), 'prep', 0, [d.title, d.owner, false]), st = L.toStages(d.steps || '', x.team);
      if (st.length) { k.stages = st; k.stage = 0; k.owner = 'gioia'; k.approve = st.some(s => s.kind === 'approve'); L.syncStage(k); }
      x.c.tasks.push(k); n++; });
    x.c.prepSeeded = true;
    if (p.start && x.c.prep !== 'open') { x.c.prep = 'open'; }
    x.log('Added ' + n + ' preparation task' + (n === 1 ? '' : 's') + ' from the "' + t.name + '" template' + (n < t.tasks.length ? ' (' + (t.tasks.length - n) + ' already there)' : '') + (p.start ? '. Preparation is unlocked' : ''));
    return { n, started: !!p.start };
  } },
  'ptpl-from-project': { roles: ADMIN, client: true, async fn(x, p) {
    const list = await getKV(x.cl, 'prepTemplates', []), name = str(p.name, 80) || refuse('Give the template a name.');
    if (list.some(t => t.name.toLowerCase() === name.toLowerCase())) refuse('There is already a template called "' + name + '".');
    const tasks = x.c.tasks.filter(t => t.svc === 'prep').map(t => ({ title: t.title, owner: L.staged(t) ? 'gioia' : t.owner, steps: L.staged(t) ? L.stepsText(t.stages, x.team) : '' }));
    if (!tasks.length) refuse('This project has no preparation tasks yet.');
    list.push({ id: rid('pt'), by: x.me.id, byName: x.me.name, name, tasks, at: x.now }); await setKV(x.cl, 'prepTemplates', list);
    x.log('Saved the preparation tasks as the template "' + name + '"', { internal: true });
  } },
  'tpl-save': { roles: STAFF, async fn(x, p) {
    // Named step flows that everyone on the team can reuse, add and edit. Deleting stays with whoever made one (and admins).
    const list = await getKV(x.cl, 'stepTemplates', []), name = str(p.name, 80) || refuse('Give the template a name.');
    const steps = L.toStages(str(p.steps, 4000), x.team); if (!steps.length) refuse('Add at least one step.');
    if (list.some(t => t.id !== p.id && t.name.toLowerCase() === name.toLowerCase())) refuse('There is already a template called "' + name + '".');
    const rec = { name, steps: L.stepsText(steps, x.team), count: steps.length, at: x.now };
    if (p.id) { const t = list.find(z => z.id === p.id) || refuse('That template no longer exists.'); Object.assign(t, rec, { editedBy: x.me.name }); }
    else list.push(Object.assign({ id: rid('t'), by: x.me.id, byName: x.me.name }, rec));
    await setKV(x.cl, 'stepTemplates', list); x.log((p.id ? 'Updated' : 'Saved') + ' the step template "' + name + '"', { internal: true, cid: '' });
  } },
  'tpl-delete': { roles: STAFF, async fn(x, p) {
    const list = await getKV(x.cl, 'stepTemplates', []), t = list.find(z => z.id === p.id) || refuse('That template no longer exists.');
    if (x.me.role !== 'admin' && t.by !== x.me.id) refuse('Only ' + t.byName + ' can delete this template.');
    await setKV(x.cl, 'stepTemplates', list.filter(z => z.id !== t.id)); x.log('Deleted the step template "' + t.name + '"', { internal: true, cid: '' });
  } },
  'numbers-save': { roles: ADMIN, async fn(x, p) {
    const next = int(p.nextQuote); if (next < 1) refuse('Enter the next quotation number.');
    const fmt = str(p.invFormat, 60) || '{quote}-{nn}'; if (!/\{(nn|n)\}/.test(fmt)) refuse('The invoice format needs {nn} or {n} for the month number, so each invoice is different.');
    const hit = await numberTaken(x.cl, String(next), ''); if (hit) refuse(next + ' is already used by ' + hit + '.');
    await setKV(x.cl, 'nextQuote', next); await setKV(x.cl, 'invFormat', fmt);
  } },
  'summary-test': { roles: ADMIN, async fn(x, p) { const kind = p.kind === 'monthly' ? 'monthly' : 'daily', all = await collectSummaries(x.cl, SGDAY(), kind), me = String(x.me.email || '').toLowerCase(), seen = {};
    // only our own overview goes to the inbox; each client's version is previewed in Settings
    const mine = []; all.forEach(m => { if (m.client || seen.a) return; seen.a = 1; mine.push(Object.assign({}, m, { to: me, key: 'test', force: true, name: x.me.name.split(' ')[0], subject: '[Test] ' + m.subject })); });
    x.extraMails = mine; return { n: mine.length }; } },
  // a one-off: send tonight's daily email to one client now (from the preview in Settings)
  'summary-send': { roles: ADMIN, async fn(x, p) { const all = await collectSummaries(x.cl, SGDAY(), 'daily', true), subj = str(p.subject, 300);
    const mine = all.filter(m => m.client && m.subject === subj).map(m => Object.assign({}, m, { force: true })); if (!mine.length) refuse('Nothing to send to this client right now.');
    x.extraMails = mine; return { n: mine.length, to: mine.map(m => m.to) }; } },
  'summary-preview': { roles: ADMIN, async fn(x, p) { const kind = p.kind === 'monthly' ? 'monthly' : 'daily', all = await collectSummaries(x.cl, SGDAY(), kind, true), brand = await getKV(x.cl, 'brand', DEFAULT_BRAND), seen = {};
    const list = []; all.forEach(m => { if (!m.client || seen[m.subject]) return; seen[m.subject] = 1; list.push({ subject: m.subject, to: all.filter(z => z.client && z.subject === m.subject).map(z => z.to), html: mailHtml(m, brand) }); });
    return { kind, list }; } },
  'tour-done': { roles: ALL, async fn(x, p) { const t = await getKV(x.cl, 'tours', {}), k = str(p.kind, 20) || 'portal'; t[x.me.key] = Object.assign({}, t[x.me.key], { [k]: x.now }); await setKV(x.cl, 'tours', t); } },
  'seen': { roles: ALL, async fn(x) { const seen = await getKV(x.cl, 'seen', {}); seen[x.me.key] = x.now; await setKV(x.cl, 'seen', seen); const rm = await getKV(x.cl, 'readMarks', {}); if (rm[x.me.key]) { delete rm[x.me.key]; await setKV(x.cl, 'readMarks', rm); } } },
  /* one notification opened: only that one is marked read */
  'seen-one': { roles: ALL, async fn(x, p) { const k = str(p.k, 120); if (!k) return; const rm = await getKV(x.cl, 'readMarks', {}), l = rm[x.me.key] || []; if (!l.includes(k)) { rm[x.me.key] = [k, ...l].slice(0, 300); await setKV(x.cl, 'readMarks', rm); } } }
};
/* ---------- email notifications ----------
   Worked out after each action from what changed, then sent once the change is saved.
   Everyone can turn their own emails off (kv emailOff: { 'm:<member id>' | 'c:<account id>': true }). */
const FUND_NAME = { gioia: 'GIOIA', tlc: 'The Ladies Cue', tbc: 'The Babies Cue' };
const fundAcct = k => FUND_NAME[k] ? k : refuse('Choose the account.');
const fundFiles = a => (Array.isArray(a) ? a : []).slice(0, 20).map(z => ({ id: str(z && z.id, 200), name: str(z && z.name, 200) || 'Attachment', type: str(z && z.type, 100) })).filter(z => z.id);
const escH = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
// a quick invoice emailed to someone outside the portal: the whole invoice in the email, with how to pay
const PAYF_S = [['fast', 'Beneficiary (for FAST)'], ['meps', 'Beneficiary (for MEPS / local TT)'], ['acct', 'Account number'], ['bank', 'Bank name'], ['swift', 'Bank SWIFT / BIC'], ['baddr', 'Beneficiary address']];
async function quickInvoiceMail(cl, a, em) {
  const brand = await getKV(cl, 'brand', DEFAULT_BRAND), q = a.quick, P = brand.pay || {}, SMs = n => 'S$' + Number(n || 0).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dF = d => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return dd + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + ' ' + y; };
  const td = 'padding:8px 0;border-bottom:1px solid #eee6d6', tr = (l, v, b) => '<tr><td style="' + td + '">' + escH(l) + '</td><td style="' + td + ';text-align:right;white-space:nowrap' + (b ? ';font-weight:bold' : '') + '">' + escH(v) + '</td></tr>';
  const rows = q.lines.map(l => [l.name, SMs(l.amount)]).concat(q.gst === 'excl' ? [['Subtotal', SMs(q.sub)], ['GST ' + q.rate + '%', SMs(q.gstAmt)]] : []);
  const table = '<table style="width:100%;border-collapse:collapse;margin:4px 0 16px;font-size:14px">' + rows.map(r => tr(r[0], r[1])).join('') + tr('Total' + (q.gst === 'incl' ? ' (includes GST ' + SMs(q.gstAmt) + ')' : ''), SMs(a.amount), true) + '</table>';
  const bank = PAYF_S.filter(([k]) => P[k]), qr = String(brand.qr || ''), qm = qr.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  const pay = bank.length || P.uen || qm ? '<div style="background:#f7f3ea;border-radius:12px;padding:14px 16px;margin:0 0 16px"><div style="font:700 15px Georgia,serif;margin:0 0 8px">How to pay</div>' +
    (bank.length ? '<table style="border-collapse:collapse;font-size:13.5px">' + bank.map(([k, l]) => '<tr><td style="padding:2px 12px 2px 0;color:#6b6558;vertical-align:top">' + escH(l) + '</td><td style="padding:2px 0">' + escH(P[k]) + '</td></tr>').join('') + '</table>' : '') +
    (qm ? '<div style="margin-top:12px"><img src="cid:payqr" alt="PayNow QR code" width="160" style="display:block;width:160px;height:auto;border-radius:8px"></div>' : '') +
    (P.uen ? '<div style="margin-top:8px;font-size:13.5px">PayNow UEN: <b>' + escH(P.uen) + '</b></div>' : '') + (P.note ? '<div style="margin-top:4px;font-size:12.5px;color:#6b6558">' + escH(P.note) + '</div>' : '') + '</div>' : '';
  const payText = bank.map(([k, l]) => l + ': ' + P[k]).concat(P.uen ? ['PayNow UEN: ' + P.uen] : []).join('\n');
  const head = 'Invoice ' + a.no + ' · ' + dF(a.date) + (a.due ? ' · due ' + dF(a.due) : ' · due on receipt');
  return { to: em, cc: q.to.cc || '', key: 'x:' + em, name: (q.to.contact || q.to.company || '').split(' ')[0], external: true, force: true, subject: 'Invoice ' + a.no + ' from ' + (brand.company || 'Gioia') + ': ' + SMs(a.amount),
    lines: ['Please find your invoice below.', { html: '<div style="font:700 17px Georgia,serif;margin:6px 0 2px">' + escH(head) + '</div><div style="font-size:13px;color:#6b6558;margin:0 0 8px">Billed to ' + escH(q.to.company + (q.to.contact && q.to.contact !== q.to.company ? ' · ' + q.to.contact : '')) + '</div>' + table, text: head + '\n' + rows.map(r => r[0] + ': ' + r[1]).join('\n') + '\nTotal: ' + SMs(a.amount) },
      ...(q.note ? [q.note] : []), ...(pay ? [{ html: pay, text: 'How to pay\n' + payText }] : []), 'Please use ' + a.no + ' as the payment reference. Thank you!'],
    inline: qm ? [{ cid: 'payqr', type: qm[1], data: qm[2] }] : [] };
}
function mailHtml(m, brand) {
  const url = (CFG.appUrl || '') + (m.go && CFG.appUrl ? '/?go=' + encodeURIComponent(m.go) : '');
  const body = m.lines.map(l => l && l.html ? l.html : l && l.quote ? '<div style="border-left:3px solid #1d3a2b;background:#f7f3ea;padding:10px 14px;margin:0 0 14px;white-space:pre-wrap">' + escH(l.quote) + '</div>' : '<p style="margin:0 0 14px;line-height:1.6">' + escH(l) + '</p>').join('');
  return '<div style="background:#f4efe5;padding:32px 12px;font-family:Arial,Helvetica,sans-serif;color:#1f2a22"><div style="max-width:560px;margin:0 auto;background:#fffdf7;border:1px solid #e7dfcf;border-radius:14px;overflow:hidden">' +
    '<div style="background:#1d3a2b;padding:20px 28px;color:#f4efe5;font:700 24px Georgia,serif;letter-spacing:.14em">GIOIA</div><div style="padding:28px">' +
    '<p style="margin:0 0 14px">Hi ' + escH(m.name || 'there') + ',</p>' + body +
    (url && !m.external ? '<p style="margin:22px 0"><a href="' + escH(url) + '" style="display:inline-block;background:#1d3a2b;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">' + escH(m.cta || 'Open') + '</a></p>' : '') +
    (m.after ? m.after.map(l => l && l.html ? l.html : '<p style="margin:0 0 14px;line-height:1.6">' + escH(l) + '</p>').join('') + (m.cta2 ? '<p style="margin:22px 0"><a href="' + escH((CFG.appUrl || '') + (m.go2 && CFG.appUrl ? '/?go=' + encodeURIComponent(m.go2) : '')) + '" style="display:inline-block;background:#1d3a2b;color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">' + escH(m.cta2) + '</a></p>' : '') : '') +
    (m.external ? '</div>' : '<p style="margin:0;color:#7a7a6e;font-size:13px">Sign in with your Google account, ' + escH(m.to) + '.</p></div>') +
    '<div style="padding:16px 28px;border-top:1px solid #e7dfcf;color:#8a8577;font-size:12px;line-height:1.5">' + escH((brand && brand.company) || 'Gioia') + (m.external ? (brand && brand.address ? '<br>' + escH(brand.address).replace(/\n/g, ', ') : '') : '. You can turn these emails off in the app, under ' + (m.client ? 'My details' : 'your name at the top right') + '.') + '</div></div></div>';
}
const mailText = m => m.external ? 'Hi ' + (m.name || 'there') + ',\n\n' + m.lines.map(l => l && l.html ? l.text : l).join('\n\n') : 'Hi ' + (m.name || 'there') + ',\n\n' + m.lines.map(l => l && l.html ? l.text : l && l.quote ? '"' + l.quote + '"' : l).join('\n\n') + '\n\n' + (m.cta || 'Open') + ': ' + (CFG.appUrl || '') + (m.go && CFG.appUrl ? '/?go=' + encodeURIComponent(m.go) : '') + (m.after ? '\n\n' + m.after.map(l => l && l.html ? l.text : l).join('\n\n') + (m.cta2 ? '\n\n' + m.cta2 + ': ' + (CFG.appUrl || '') + (m.go2 && CFG.appUrl ? '/?go=' + encodeURIComponent(m.go2) : '') : '') : '') + '\n\nSign in with your Google account, ' + m.to + '.';
function planMails(x, a, p, before, out) {
  const SM = n => L.money(n).replace('$', 'S$'), mails = [], c = x.c, me = x.me, actorEmail = String(me.email || '').toLowerCase(), team = x.team;
  const add = (who, subject, lines, cta) => who.forEach(w => { if (!w || !w.email || w.email.toLowerCase() === actorEmail) return; if (mails.some(m => m.to === w.email && m.subject === subject)) return; mails.push({ to: w.email, key: w.key, name: w.name, client: !!w.client, subject, lines, go: goNow || (c ? 'p:' + c.id : ''), cta: cta || (goNow.startsWith('task:') || goNow.startsWith('cm:') ? 'Open the task' : w.client ? 'Open your portal' : 'Open the Dashboard') }); });
  let goNow = '';
  const client = c && c.email ? [{ email: c.email, key: 'c:' + c.aid, name: c.contact || c.company, client: true }].concat((c.contacts || []).filter(z => z.email && z.mail !== false).map(z => ({ email: z.email, key: 'c:' + c.aid + ':' + z.email, name: z.name || c.company, client: true }))) : [];
  // a brand can send its client emails to chosen people only (Campaign rules → "Client emails for this brand go to")
  // a brand's emails go to the people who look after it (Details → Brands); proposals, invoices and payments to the people chosen for them; otherwise everyone
  const forBrand = b => { if (b === '*') { const own = [...new Set((c.brands || []).flatMap(z => L.brandOwners(c, z).filter(y => y.brandMail).map(y => y.email)))], f = client.filter(w => own.includes(String(w.email).toLowerCase())); return f.length ? f : client; } // a time offered to either brand: the people who look after any brand
    if (!c || !b) return client; const own = L.brandOwners(c, b).filter(z => z.brandMail).map(z => z.email), f = client.filter(w => own.includes(String(w.email).toLowerCase())); return f.length ? f : client; };
  const cfor = svc => forBrand(svc === '*' ? '*' : c ? L.svcBrand(c, svc) : '');
  const tfor = t => forBrand(c && t ? L.taskBrand(c, t) : '');
  const bill = c && (c.billTo || []).length ? (client.filter(w => c.billTo.includes(String(w.email).toLowerCase())).length ? client.filter(w => c.billTo.includes(String(w.email).toLowerCase())) : client) : client;
  const mem = id => { const m = team.find(z => z.id === id); return m ? [{ email: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0] }] : []; };
  const admins = team.filter(m => m.admin).map(m => ({ email: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0] }));
  const who = x.staff ? me.name : me.name || (c && (c.contact || c.company)) || 'The client', co = c ? c.company : '';
  const P = c ? c.quote : null;
  // KOMs: the shortlist and reels go to the client; the client's choices and reviews come back to the team
  if (c && ['sl-add', 'sl-pick', 'reel-save', 'reel-review', 'reel-msg'].includes(a) && out) {
    goNow = 'kom:' + c.id; const mgr = mem((c.kom || {}).manager || ''), reelMan = mem(((c.kom || {}).steps || {}).reel || '');
    if (a === 'sl-add' && x.staff) add(client, 'Your KOM shortlist: ' + out.n + ' new KOM' + (out.n === 1 ? '' : 's') + ' to choose from', [me.name + ' has added ' + out.n + ' KOM' + (out.n === 1 ? '' : 's') + ' to your shortlist for ' + c.name + '.', 'Open KOMs in your portal to see their profiles and choose the ones you would like' + ((c.kom || {}).limit ? ' (your package includes ' + c.kom.limit + ')' : '') + '.'], 'Choose your KOMs');
    if (a === 'sl-pick' && !x.staff) add(admins.concat(mgr), co + (out.on ? ' chose ' : ' unselected ') + out.name, [who + (out.on ? ' chose ' : ' unselected ') + out.name + ' for ' + c.name + '.', out.on ? 'Ask her for her available times to start the visits.' : ''].filter(Boolean), 'Open the project');
    if (a === 'reel-save' && x.staff && p.f && p.f.draft) add(cfor(p.svc), 'A reel to review: ' + out.name + ' · ' + out.brand, ['The ' + out.brand + ' reel by ' + out.name + ' is ready.', 'Open KOMs in your portal to watch it, then approve it or ask for changes.'], 'Review the reel');
    if (a === 'reel-save' && x.staff && p.f && p.f.url) add(cfor(p.svc), out.name + ' has posted her ' + out.brand + ' reel', [out.name + ' has posted her reel for ' + out.brand + ':', { quote: p.f.url }], 'Open your portal');
    if (a === 'reel-msg' && !x.staff) add(admins.concat(mgr, reelMan), co + ' asked about the ' + out.brand + ' reel by ' + out.name, [who + ' asked about the ' + out.brand + ' reel by ' + out.name + ':', { quote: p.text }, 'Reply on the reel in the project\'s KOMs tab.'], 'Open the project');
    if (a === 'reel-msg' && x.staff && out.kind === 'reply') add(cfor(p.svc), 'A comment from Gioia on the ' + out.brand + ' reel by ' + out.name, [me.name + ' commented on the ' + out.brand + ' reel by ' + out.name + ':', { quote: p.text }], 'Open your portal');
    if (a === 'reel-review' && !x.staff) add(admins.concat(mgr, reelMan), co + (out.ok ? ' approved the ' + out.brand + ' reel by ' : ' asked for changes to the ' + out.brand + ' reel by ') + out.name, [who + (out.ok ? ' approved the ' + out.brand + ' reel by ' + out.name + '. Tell her to post it.' : ' asked for changes to the ' + out.brand + ' reel by ' + out.name + ':'), ...(!out.ok && p.note ? [{ quote: p.note }] : [])], 'Open the project');
  }
  // calendar: proposed visit times go to the client to confirm; confirmations come back to the team
  if (c && ['ev-save', 'ev-confirm', 'ev-counter'].includes(a)) {
    const dl = (d, t) => { const z = new Date(d + 'T00:00:00Z'); return z.getUTCDate() + ' ' + L.MONTHS[z.getUTCMonth()] + (t ? ', ' + t : ''); };
    goNow = 'cal:' + c.id;
    if (a === 'ev-save' && !p.id && x.staff) {
      const evs = (c.events || []).filter(e => e.at === x.now), e0 = evs[0];
      if (e0 && e0.status === 'proposed') add(cfor(e0.either ? '*' : e0.svc), 'Please confirm a visit time: ' + e0.kom, [me.name + ' has proposed ' + (evs.length === 1 ? 'a time' : evs.length + ' times') + ' for a visit by ' + e0.kom + (e0.outlet ? ' at ' + e0.outlet : '') + ':', ...evs.map(e => '• ' + dl(e.date, e.time)), 'Open your calendar and tap Confirm on the one that suits you.'], 'Confirm a time');
      else if (e0) { add(cfor(e0.either ? '*' : e0.svc), 'Visit booked: ' + e0.kom + ', ' + dl(e0.date, e0.time), ['A visit by ' + e0.kom + (e0.outlet ? ' at ' + e0.outlet : '') + ' is booked for ' + dl(e0.date, e0.time) + '.', 'It is on your calendar in the portal.'], 'Open your calendar'); add(mem(e0.attendee), 'You are attending a visit: ' + e0.kom + ', ' + dl(e0.date, e0.time), [co + ': ' + e0.kom + (e0.outlet ? ' at ' + e0.outlet : '') + ', ' + dl(e0.date, e0.time) + '.'], 'Open the calendar'); }
    }
    if (a === 'ev-counter' && out && out.ev && !x.staff) { const e = out.ev; add(admins.concat(mem(e.attendee)), co + ' asked for another visit time: ' + e.kom, [who + ' could not make the times offered for the visit by ' + e.kom + ', and suggested ' + dl(e.date, e.time) + (e.outlet ? ' at ' + e.outlet : '') + '.', ...(e.cnote ? ['"' + e.cnote + '"'] : []), 'Confirm it on the calendar, or offer other times.'], 'Open the calendar'); }
    if (a === 'ev-save' && p.id && out && out.reoffer && x.staff) { const evs = (c.events || []).filter(e => e.at === x.now), e0 = evs[0]; if (e0) add(cfor(e0.either ? '*' : e0.svc), 'New times for a visit: ' + e0.kom, [me.name + ' has offered ' + (evs.length === 1 ? 'a new time' : evs.length + ' new times') + ' for the visit by ' + e0.kom + (e0.outlet ? ' at ' + e0.outlet : '') + ':', ...evs.map(e => '• ' + dl(e.date, e.time)), 'Open your calendar and tap Confirm on the one that suits you.'], 'Confirm a time'); }
    if (a === 'ev-confirm' && out && out.ev) { const e = out.ev, subj = co + ' confirmed a visit: ' + e.kom + ', ' + dl(e.date, e.time);
      add(x.staff ? cfor(e.svc) : admins.concat(mem(e.attendee)), x.staff ? 'Visit confirmed: ' + e.kom + ', ' + dl(e.date, e.time) : subj, [who + ' confirmed the visit by ' + e.kom + (e.outlet ? ' at ' + e.outlet : '') + ' on ' + dl(e.date, e.time) + '.'].concat(e.treatment ? ['Treatment: ' + e.treatment + '.'] : []), x.staff ? 'Open your calendar' : 'Open the calendar'); }
  }
  // monthly report shared: the client hears once, the first time each month's report is shared
  if (c && a === 'rep-pub' && out && out.first) { const ads = out.kind === 'ads', mon = L.MONTHS[Number(out.ym.slice(5)) - 1]; goNow = 'rep:' + c.id + ':' + out.ym + ':' + (ads ? 'ads' : 'social'); add(client, 'Your ' + mon + (ads ? ' ads' : ' social media') + ' report: ' + c.name, ['Your ' + (ads ? 'ads' : 'social media') + ' report for ' + mon + ' ' + out.ym.slice(0, 4) + ' is ready in your portal, under Reports: ' + (ads ? 'what was spent, the leads it brought in and how they are going.' : 'how each post did on Instagram and Facebook.'), 'You can open earlier months there any time to compare.'], 'Open your report'); goNow = ''; }
  // proposals, renewals, invoices
  if (c && x.staff && ((a === 'q-sent') || (a === 'q-save' && p.then === 'sent') || (a === 'project-create' && p.then === 'sent'))) add(bill, (P.version > 1 ? 'Your updated proposal from Gioia' : 'Your proposal from Gioia') + ': ' + c.name, ['Your ' + (P.version > 1 ? 'updated ' : '') + 'proposal for ' + c.name + ' is ready in your client portal.', 'You can read it, download it, and accept it, ask for changes or decline it there.'], 'View your proposal');
  if (c && a === 'rn-save' && p.then === 'sent') { const r = L.renewals(c).find(z => z.status === 'sent'); if (r) add(bill, 'Your renewal proposal from Gioia: ' + c.name, ['Thank you for the months together. Your renewal proposal for ' + r.months + ' more month' + (r.months === 1 ? '' : 's') + ' of ' + c.name + ' is ready in your client portal.'], 'View your renewal'); }
  if (c && a === 'rn-save' && p.then === 'extend') add(bill, 'Your contract with Gioia has been extended', [c.name + ' now runs to ' + L.mName(c, c.quote.months) + '. The new invoices are in your portal.']);
  if (c && ['i-sent', 'ah-sent'].includes(a)) { const i = a === 'i-sent' ? L.inv(c, int(p.m)) : L.adhocOf(c, p.id); if (i && !(i.quick && i.quick.to && i.quick.to.email)) add(bill, 'Invoice ' + i.no + ' from Gioia', ['Invoice ' + i.no + ' for ' + SM(a === 'i-sent' ? L.invTotal(c, i.m) : i.amount) + ' is in your client portal' + (a === 'i-sent' ? ', for ' + L.mName(c, i.m) : '') + '.']); }
  if (c && a === 'i-paid') { const i = L.inv(c, int(p.m)); if (i && i.status === 'partial') { const q = i.parts[i.parts.length - 1], left = L.invTotal(c, i.m) - i.parts.reduce((z, y) => z + y.amount, 0); add(bill, 'Part payment received, thank you', ['We have received ' + SM(q.amount) + ' towards invoice ' + i.no + '. ' + SM(left) + ' is still to pay.', L.mName(c, i.m) + ' unlocks in your deliverables once the invoice is paid in full.']); } else if (i) add(bill, i.pay && i.pay.mode === 'deposit' ? 'Invoice ' + i.no + ' paid from your deposit' : 'Payment received, thank you', [i.pay && i.pay.mode === 'deposit' ? SM(i.pay.fromDeposit) + ' of your security deposit has been used for invoice ' + i.no + '. Deposit balance: ' + SM(L.depBalance(c)) + '.' : 'We have received payment for invoice ' + i.no + '.', L.mName(c, i.m) + (L.monthOpen(c, i.m + 1) && c.invoices.some(z => z.m === i.m + 1) ? ' and ' + L.mName(c, i.m + 1) + ' (for planning ahead) are' : ' is') + ' now unlocked in your deliverables.']); }
  if (c && a === 'dep-refund' && out) add(bill, 'Deposit refund: ' + SM(out.amount), ['We have refunded ' + SM(out.amount) + ' of your security deposit for ' + c.name + '.' + (out.bal > 0 ? ' Remaining balance: ' + SM(out.bal) + '.' : ' Your deposit is now fully refunded.')]);
  if (c && (a === 'prep-start' || (a === 'ah-paid' && out && out.prepOpened) || (a === 'ptpl-apply' && out && out.started))) add(client, 'Your Gioia project has started', ['Work on ' + c.name + ' is unlocked on the client portal. We are starting with preparation, and there may be a few things we need from you.']);
  if (c && ['q-respond', 'rn-respond'].includes(a)) { const t = { accept: 'accepted', changes: 'asked for changes to', decline: 'declined' }[p.decision]; if (t) add(admins, co + ' ' + t + ' ' + (a === 'rn-respond' ? 'the renewal' : 'the proposal') + ' for ' + c.name, [who + ' ' + t + ' ' + (a === 'rn-respond' ? 'the renewal' : 'the proposal') + ' for ' + c.name + '.', ...(p.text ? [{ quote: str(p.text, 2000) }] : [])]); }
  if (a === 't-nudge' && out && c) { const t = c.tasks.find(z => z.id === p.id), st = t && L.staged(t) ? L.curStage(t) : null, what = (st ? 'the "' + st.title + '" step of ' : '') + '"' + (t ? t.title : 'a task') + '"', due = (st && st.due) || (t && t.due) || '';
    const lines = [(out.to === 'client' ? 'A gentle reminder: ' + what.charAt(0).toUpperCase() + what.slice(1) + ' for ' + c.company + ' is waiting for you.' : 'A reminder: ' + what.charAt(0).toUpperCase() + what.slice(1) + ' for ' + c.company + ' is waiting for you.')]; if (out.note) lines.push({ quote: out.note }); if (due) lines.push('Due ' + new Date(due + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + '.'); add(out.to === 'client' ? tfor(c.tasks.find(z => z.id === p.id)) : mem(out.to), (out.to === 'client' ? 'Reminder from Gioia: ' : 'Reminder: ') + (t ? t.title : 'a task'), lines, out.to === 'client' ? 'Open your portal' : 'Open the task'); }
  if (a === 'bill-submit' && out) add(admins, 'Invoice from ' + out.name + ': ' + SM(out.total), [out.name + ' sent invoice ' + out.no + ' for ' + SM(out.total) + '. Review it under Accounts, then approve it or mark it paid.'], 'Review the invoice');
  if (a === 'bill-query' && out) add(mem(out.member), 'A question about your invoice ' + out.no, ['Gioia has a question about invoice ' + out.no + ':', { quote: out.note }, 'You can reply to them, or withdraw the invoice and send a corrected one under Fees & payouts.']);
  if (a === 'bill-pay' && out) add(mem(out.member), 'Invoice ' + out.no + ' paid: ' + SM(out.total), ['Gioia has paid your invoice ' + out.no + ' (' + SM(out.total) + '), dated ' + p.date + '. The details are under Fees & payouts.']);
  if (a === 'payout-create') add(mem(p.member), 'Payment recorded: ' + SM(out && out.total || 0), ['A payment of ' + SM(out && out.total || 0) + ' dated ' + p.date + ' has been recorded. The details are under Fees & payouts.']);
  if (a === 'fee-save' && p.fee && !p.fee.id) add(mem(p.fee.member), 'New fee: ' + SM(out && out.amount || 0) + (out && out.project ? ' on ' + out.project : ''), ['A fee of ' + SM(out && out.amount || 0) + (out && out.label ? ' for ' + out.label : '') + (out && out.project ? ' (' + out.project + ')' : '') + ' has been assigned to you' + (out && out.count > 1 ? ', for each of ' + out.count + ' months' : '') + '. The details are under Fees & payouts.']);
  // tasks: what changed
  if (c && x.reassign && x.reassign.prev && x.reassign.open) { const r = x.reassign; goNow = r.tid ? 'task:' + c.id + ':' + r.tid : ''; add(mem(r.prev), 'Reassigned: ' + r.what.replace(/"/g, ''), [co + ', ' + c.name + ': ' + r.what + ' has been reassigned to ' + r.to + ', so it is no longer on your list. No action is needed from you.']); }
  const forTeam = {}, forClient = [], forDone = [];
  // a step taken back: tell whoever had the next step that it is not theirs yet, and say why; nothing has moved forward
  if (c && a === 't-step-undo') { goNow = 'task:' + c.id + ':' + str(p.id, 60); const t = c.tasks.find(z => z.id === str(p.id, 60)), b = t && before[t.id], s = t && L.curStage(t), why = str(p.reason, 500);
    if (t && s) { const link = '"' + t.title + '"', lines = [who + ' undid step ' + (t.stage + 1) + ' of ' + link + ': ' + s.title + '.', 'Reason: ' + why];
      if (!x.staff) add([...(b && b.stageAssignee ? mem(b.stageAssignee) : []), ...admins], co + ' undid a step on ' + link, lines.concat([(b && b.stageAssignee ? 'The next step is on hold until the client completes it again, so ' : 'So ') + 'there is nothing to start yet.']));
      else if (s.owner === 'client') add(tfor(t), 'A step is back with you: ' + t.title, ['We have put step ' + (t.stage + 1) + ' of ' + link + ' back with you: ' + s.title + '.', 'Reason: ' + why, 'It is in your portal under Tasks.'], 'Open the task');
      else if (s.assignee && s.assignee !== x.me.id) add(mem(s.assignee), 'A step is back with you: ' + t.title, lines.concat(['It is back on your list.'])); }
  }
  if (c && a !== 't-step-undo') c.tasks.forEach(t => { goNow = 'task:' + c.id + ':' + t.id;
    const b = before[t.id], cur = L.curStage(t), was = b && b.stage, link = '"' + t.title + '"';
    const clientTurn = ['cdraft', 'creview', 'awaiting'].includes(t.status) && L.taskOpen(c, t), wasClient = b && ['cdraft', 'creview', 'awaiting'].includes(b.status);
    if (x.staff && clientTurn && (!b || !wasClient || was !== t.stage || !b.open)) forClient.push([(t.status === 'awaiting' ? 'Ready for your approval: ' : t.status === 'creview' ? 'Ready for your review: ' : 'We need something from you: ') + t.title, [t.status === 'awaiting' ? link + ' is ready for you to approve, or to ask for changes.' : t.status === 'creview' ? link + ' is ready for your review.' : link + ' needs your input' + (cur ? ': ' + cur.title : '') + '.', 'It is in your portal under Tasks.'], 'Open the task', t.id]);
    // only tasks that can be worked on now; a locked month's tasks are announced when that month opens
    const openNow = L.taskOpen(c, t), justOpened = openNow && b && !b.open, me1 = t.assignee || (cur && cur.owner === 'gioia' ? cur.assignee : '');
    if (openNow && t.assignee && (!b || b.assignee !== t.assignee || justOpened)) (forTeam[t.assignee] = forTeam[t.assignee] || []).push(t);
    else if (justOpened && me1) (forTeam[me1] = forTeam[me1] || []).push(t);
    if (cur && cur.owner === 'gioia' && cur.assignee && b && (was !== t.stage || b.stageAssignee !== cur.assignee)) add(mem(cur.assignee), 'Your step is ready: ' + t.title, ['Step ' + (t.stage + 1) + ' of ' + link + ' (' + co + ') is ready for you: ' + cur.title + (cur.due ? '. Due ' + cur.due : '') + '.']);
    // someone else finished a team member's step or task: tell them, so they don't do it twice
    if (x.staff && b) {
      const doneSteps = L.staged(t) && t.stage > (was || 0) ? t.stages.slice(was || 0, t.stage).map((z, i) => [z, (was || 0) + i]).filter(([z]) => z.done && z.owner === 'gioia' && z.assignee && z.assignee !== x.me.id) : [];
      doneSteps.forEach(([z, i]) => add(mem(z.assignee), who + ' completed your step: ' + z.title, [who + ' completed your step "' + z.title + '" (step ' + (i + 1) + ' of ' + t.stages.length + ') on ' + link + ', ' + co + '.', 'It is off your list, so there is nothing more to do for it.']));
      if (!L.staged(t) && b.status !== 'done' && t.status === 'done' && t.assignee && t.assignee !== x.me.id) add(mem(t.assignee), who + ' completed your task: ' + t.title, [who + ' marked ' + link + ' (' + co + ') as completed.', 'It is off your list, so there is nothing more to do for it.']);
    }
    // the team completed a task: let the client know
    if (x.staff && b && b.status !== 'done' && t.status === 'done' && openNow) forDone.push(t);
    if (!x.staff && b && (b.status !== t.status || was !== t.stage)) {
      const done = L.staged(t) && t.stage > was ? t.stages[was] : null, nx = L.curStage(t), nm = nx && nx.owner === 'gioia' && nx.assignee ? (team.find(z => z.id === nx.assignee) || {}).name : '';
      const verb = done ? (done.kind === 'approve' ? 'approved' : done.kind === 'review' ? 'reviewed' : 'completed') : t.status === 'approved' ? 'approved' : t.status === 'changes' ? (t.rounds >= 2 ? 'asked for final changes (round 2 of 2) on' : 'asked for changes (round ' + (t.rounds || 1) + ' of 2) on') : t.status === 'submitted' ? 'sent' : t.status === 'done' ? 'completed' : 'updated';
      const subj = done ? co + ' ' + verb + ' "' + done.title + '" on ' + t.title : co + ' ' + verb + ' ' + t.title;
      const lines = done ? [who + ' ' + verb + ' step ' + (was + 1) + ' of ' + t.stages.length + ' on "' + t.title + '": ' + done.title + '.', nx ? 'Next: ' + nx.title + (nx.owner === 'client' ? ', with the client.' : nm ? ', with ' + nm + '.' : ', with the team.') : 'All steps are now completed.'] : [who + ' ' + verb + ' "' + t.title + '".'];
      add([...mem(t.assignee), ...(cur && cur.assignee ? mem(cur.assignee) : []), ...admins], subj, lines); }
  });
  // one email per person per action: a single task gets its own email, several become one list
  const listLine = ts => ts.slice(0, 12).map(t => '• ' + t.title + (t.due ? ' (due ' + t.due + ')' : '')).join('\n') + (ts.length > 12 ? '\n…and ' + (ts.length - 12) + ' more' : '');
  goNow = '';
  Object.keys(forTeam).forEach(id => { const ts = forTeam[id]; goNow = ts.length === 1 ? 'task:' + c.id + ':' + ts[0].id : 'mytasks';
    if (ts.length === 1) add(mem(id), 'New task for you: ' + ts[0].title, [co + ', ' + c.name + ': "' + ts[0].title + '" ' + (before[ts[0].id] && before[ts[0].id].open === false ? 'is now open and assigned to you' : 'has been assigned to you') + (ts[0].due ? ', due ' + ts[0].due : '') + '.']);
    else add(mem(id), ts.length + ' tasks for you on ' + c.name, [co + ', ' + c.name + ': these ' + ts.length + ' tasks are unlocked and assigned to you.', { quote: listLine(ts) }], 'Open My tasks'); });
  if (forDone.length) { const one = forDone[0], files = t => (t.files || []).length, where = t => { const q = L.ql(c, t.svc), bits = [q && q.name, t.m ? L.mName(c, t.m) : ''].filter(Boolean); return bits.length ? ' in ' + bits.join(', ') : ''; };
    goNow = forDone.length === 1 ? 'task:' + c.id + ':' + one.id : 'p:' + c.id;
    // each client person hears about her own brands' tasks (shared tasks go to everyone)
    const byP = {}; forDone.forEach(t => tfor(t).forEach(w => { (byP[w.email] = byP[w.email] || { w, ts: [] }).ts.push(t); }));
    Object.values(byP).forEach(({ w, ts }) => { goNow = ts.length === 1 ? 'task:' + c.id + ':' + ts[0].id : 'p:' + c.id;
      if (ts.length === 1) add([w], 'Completed: ' + ts[0].title, ['We have completed "' + ts[0].title + '"' + where(ts[0]) + '.' + (files(ts[0]) ? ' The final files are on the task.' : '')], 'Open the task');
      else add([w], ts.length + ' tasks completed', ['We have completed these tasks:', { quote: ts.slice(0, 12).map(t => '• "' + t.title + '"' + where(t)).join('\n') + (ts.length > 12 ? '\n…and ' + (ts.length - 12) + ' more' : '') }, 'Any final files are on each task.'], 'Open your portal'); });
  }
  { const byP = {}; forClient.forEach(f => tfor(c.tasks.find(t => t.id === f[3])).forEach(w => { (byP[w.email] = byP[w.email] || { w, fs: [] }).fs.push(f); }));
    Object.values(byP).forEach(({ w, fs }) => { goNow = fs.length === 1 ? 'task:' + c.id + ':' + fs[0][3] : 'p:' + c.id;
      if (fs.length === 1) add([w], fs[0][0], fs[0][1], fs[0][2]);
      else add([w], fs.length + ' things need you on ' + c.name, ['There are ' + fs.length + ' tasks waiting for you on the client portal for ' + c.name + ':', { quote: fs.slice(0, 12).map(f => '• ' + f[0]).join('\n') + (fs.length > 12 ? '\n…and ' + (fs.length - 12) + ' more' : '') }], 'Open the client portal'); }); }
  goNow = '';
  // comments: admins hear about every comment; anyone @mentioned is told; the client hears about comments meant for them
  if (c && a === 't-comment') { goNow = 'cm:' + c.id + ':' + str(p.id, 60) + ':' + ((out && out.mid) || ''); const t = c.tasks.find(z => z.id === p.id), ment = (out && out.mentions) || [], internal = x.staff && !!p.internal, q = { quote: str(p.text, 2000) }, cur = t && L.curStage(t), seen = new Set([me.key]);
    const once = list => list.filter(r => r && !seen.has(r.key) && seen.add(r.key));
    if (t) {
      const tagged = once(ment.filter(k => k !== 'client').flatMap(k => mem(k.slice(2))));
      if (tagged.length) add(tagged, who + ' mentioned you on ' + t.title, [who + ' mentioned you in a ' + (internal ? 'team-only ' : '') + 'comment on "' + t.title + '" (' + co + '):', q]);
      const people = once([...admins, ...(x.staff ? [] : [...mem(t.assignee), ...(cur && cur.owner === 'gioia' && cur.assignee ? mem(cur.assignee) : [])])]);
      if (people.length) add(people, (x.staff ? who : co) + ' commented on ' + t.title, [who + ' left a ' + (internal ? 'team-only ' : '') + 'comment on "' + t.title + '" (' + co + '):', q]);
      if (x.staff && !internal) add(tfor(t), (ment.includes('client') ? who + ' mentioned you on ' : 'New comment on ') + t.title, [who + ' commented on "' + t.title + '":', q], 'Open the task');
    } }
  if (c && !x.staff && ['f-link', 'f-add'].includes(a)) {
    // the button opens the task (or deliverable) the file was added to, at its files
    const k = str(p.key, 60), ft = !['general', 'ws'].includes(k) && c.tasks.find(z => z.id === k), fw = k === 'ws' && L.ql(c, str(p.svc, 80));
    goNow = ft ? 'att:' + c.id + ':' + ft.id : fw ? 'ws:' + c.id + ':' + fw.id : 'files:' + c.id;
    add(admins, co + ' shared a file' + (ft ? ' on ' + ft.title : ''), [who + ' shared "' + str(p.name || p.url, 160) + '"' + (ft ? ' on "' + ft.title + '"' : fw ? ' in ' + fw.name : '') + ', ' + c.name + '.'], ft ? 'Open the task' : fw ? 'Open the deliverable' : 'Open the files');
  }
  return mails;
}
async function deliver(mails) {
  // sends after the change is saved; every attempt is kept in a short log admins can see
  const off = await getKV(pool, 'emailOff', {}), brand = await getKV(pool, 'brand', DEFAULT_BRAND), log = [];
  for (const m of mails) {
    const rec = { id: hex(5), to: m.to, toName: m.name || '', subject: m.subject, at: new Date().toISOString(), sim: !!(CFG.mailer && CFG.mailer.sim) }; if (m.cc) rec.cc = m.cc;
    if (off[m.key] && !m.force) { rec.skipped = 'They turned emails off'; log.push(rec); continue; }
    const html = mailHtml(m, brand), text = mailText(m); rec.html = html;
    if (!CFG.mailer || !CFG.mailer.mailReady) { rec.skipped = 'Email is not connected yet'; log.push(rec); continue; }
    try { await CFG.mailer.sendMail({ to: m.to, cc: m.cc, subject: m.subject, html, text, inline: m.inline, ics: m.ics }); rec.ok = true; } catch (e) { rec.err = String(e.message || e).slice(0, 300); }
    log.push(rec);
  }
  if (!log.length) return;
  await tx(async cl => { const all = await getKV(cl, 'mailLog', []); await setKV(cl, 'mailLog', [...log.reverse(), ...all].slice(0, 120).map((r, i) => i < 30 ? r : Object.assign({}, r, { html: undefined }))); });
}

async function runAction(email, body, opts) {
  const res = await tx(async cl => {
    const me = await identify(cl, email);
    if (!me || !ALL.includes(me.role)) refuse('Please sign in again.');
    const def = A[body.a];
    if (!def || !def.roles.includes(me.role)) refuse('You do not have permission to do that.');
    const p = body.p || {}, staff = me.role !== 'client', logs = [];
    const x = { cl, me, staff, now: new Date().toISOString(), save: {}, c: null, team: await getKV(cl, 'team', []), catalogue: await getKV(cl, 'catalogue', []), fees: await getKV(cl, 'fees', []), invFormat: await getKV(cl, 'invFormat', '{quote}-{nn}'),
      log(text, o) { const e = Object.assign({ by: me.key, who: staff ? me.name : (me.name || 'Client'), client: !staff, text, at: x.now }, /^t-/.test(body.a) && body.p && typeof body.p.id === 'string' ? { tid: body.p.id } : {}, o || {});
        // a client person acting on another person's brand: say whose it was ("… for Jamie")
        if (!staff && x.c && (x.c.brands || []).length) { const t = e.tid && x.c.tasks.find(z => z.id === e.tid), b = t ? L.taskBrand(x.c, t) : e.svc ? L.svcBrand(x.c, e.svc) : '', em = String(me.key || '').split(':').slice(2).join(':') || String(x.c.email || '').toLowerCase();
          if (b && !L.isMine(x.c, em, b)) { const own = L.brandOwners(x.c, b).map(z => z.name.split(' ')[0]).join(' or '); if (own) e.text = e.text + ' (for ' + own + ')'; } }
        logs.push(e); } };
    if (def.client) {
      const cid = str(body.cid, 60) || me.cid;
      x.c = await getClient(cl, cid) || refuse('That project no longer exists.');
      if (!staff && !me.cids.includes(x.c.id)) refuse('You do not have permission to do that.'); // a client only ever touches their own projects
      if (me.role === 'team' && !assignedTo(x.c, me.id, x.fees)) refuse('You are not assigned to this project.');
      if (me.vendor) {
        if (!VENDOR_OK.includes(body.a)) refuse('Vendors can update their own tasks only.');
        const tid = p.id || (['general', 'ws'].includes(p.key) ? '' : p.key);
        if (body.a !== 'f-del' && !(tid && mineTask(x.c.tasks.find(t => t.id === tid), me.id))) refuse('This task is not assigned to you.');
      }
    }
    const before = {}; if (x.c) x.c.tasks.forEach(t => { const cs = L.curStage(t); before[t.id] = { status: t.status, stage: t.stage, assignee: t.assignee, stageAssignee: cs ? cs.assignee : '', open: L.taskOpen(x.c, t) }; });
    const out = await def.fn(x, p);
    if (x.c) { const made = {};
      x.c.tasks.forEach(t => { if (!t.feeDraft) return; const f = t.feeDraft; delete t.feeDraft; if (!x.team.some(m => m.id === f.member) || !(f.amount > 0)) return;
        x.fees.push({ id: rid('f'), kind: 'task', member: f.member, cid: x.c.id, svc: '', m: 0, taskId: t.id, stage: null, item: '', rule: 'prorata', amount: f.amount, pct: 0, base: 0, note: '', paid: 0, notified: 0, created: x.now }); made[f.member] = (made[f.member] || 0) + 1; x.save.fees = true; });
      Object.keys(made).forEach(id => x.log('Assigned you ' + made[id] + ' task fee' + (made[id] === 1 ? '' : 's') + ' on "' + x.c.name + '" for ' + x.c.company, { internal: true, priv: id }));
    }
    const tid = (out && out.id) || p.id, tk = x.c && tid && x.c.tasks.find(t => t.id === tid);
    if (tk) { const to = [tk.assignee, ...(tk.stages || []).map(s => s.assignee)].filter(Boolean); logs.forEach(e => { if (!e.to) { e.to = [...new Set(to)]; e.tid = tk.id; } }); }
    if (x.c) await saveClient(cl, x.c);
    if (x.save.team) await setKV(cl, 'team', x.team);
    if (x.save.catalogue) await setKV(cl, 'catalogue', x.catalogue);
    // Fees are earned as work is completed. Tell the person each time more of a fee is earned on this project.
    if (x.c) for (const f of x.fees.filter(z => z.cid === x.c.id && z.kind !== 'item')) {
      const e = L.feeEarned(x.c, f);
      if (e !== (f.notified || 0)) { if (e > (f.notified || 0)) logs.push({ by: 'system', who: 'Gioia', client: false, text: 'You have earned ' + L.money(e) + ' of your ' + L.money(f.amount) + ' fee for ' + feeLabel(x.c, f) + (e >= f.amount ? ': all of it' : ''), at: x.now, internal: true, priv: f.member, cid: f.cid }); f.notified = e; x.save.fees = true; }
    }
    if (x.save.fees) await setKV(cl, 'fees', x.fees);
    for (const e of logs) { const cid = e.cid || (x.c ? x.c.id : ''); delete e.cid; await cl.query('insert into feed(cid,v) values($1,$2)', [cid, JSON.stringify(e)]); }
    const fresh = await identify(cl, email);
    let mails = []; try { mails = planMails(x, body.a, p, before, out); if (x.teamMail) { const m = x.teamMail, first = m.name.split(' ')[0]; mails.push({ to: m.email, key: 'm:' + m.id, name: first, subject: 'You now have access to the Gioia Dashboard', lines: [x.me.name + ' has added you to the Gioia team dashboard. It is where you will find the projects and tasks assigned to you, the files for them, and your fees under Fees & payouts.', 'To sign in, open the link below, click "Sign in with Google" and choose ' + m.email + '. The first time you sign in, a short tour will show you around.'], cta: 'Open the dashboard' }); }
      if (x.inviteMail) mails.push({ to: x.c.email, key: 'invite', name: x.c.contact || x.c.company, client: true, subject: 'Your Gioia client portal', lines: ['Your ' + x.c.company + ' project with Gioia is ready on our client portal. It is where you can follow the work, send us your materials, review and approve each piece, and see your proposals and invoices.', 'To sign in, open the link below, click "Sign in with Google" and choose ' + x.c.email + '. If you would rather use a different Google account, just reply and we will update it.'], cta: 'Open your portal' });
      if (x.extraMails) mails.push(...x.extraMails);
      if (x.testMail) mails.push({ to: me.email, key: 'test', name: me.name.split(' ')[0], subject: 'Test email from your Client Desk', lines: ['This is a test. If you can read it, email from ' + (CFG.emailFrom || 'the app') + ' is working.'], cta: 'Open the Dashboard' }); } catch (e) { console.error('email plan', e); }
    return { ok: true, out: out || null, logged: logs.map(e => e.text), state: await buildState(cl, fresh), _mails: mails };
  });
  const mails = res._mails || []; delete res._mails;
  if (mails.length && !(opts && opts.noMail)) { const d = deliver(mails).catch(e => console.error('email', e)); if (CFG.awaitMail) await d; }
  return res;
}
/* ---------- daily reminders: one check a day, after 9am Singapore time ----------
   Team members and vendors: tasks due tomorrow, and overdue ones (the day after, then every 3 days).
   Clients: work waiting on them for 3 days (then weekly), and sent invoices 3 days before and on the due date.
   Admins, on Mondays: a short summary. Each reminder is an email (skipped for anyone who turned emails off)
   and a notification in the bell. */
const SGDAY = (d = new Date()) => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const waitsOnClient = t => L.staged(t) ? (L.curStage(t) || {}).owner === 'client' : ['cdraft', 'creview', 'awaiting'].includes(t.status) || (t.owner === 'client' && ['todo', 'progress'].includes(t.status));
const teamOwner = t => { if (L.staged(t)) { const s = L.curStage(t); return s && s.owner !== 'client' ? (s.assignee || t.assignee || '') : ''; } return waitsOnClient(t) ? '' : t.assignee || ''; };
const REMIND_DEFAULT = { hour: 9, team: true, teamBefore: 1, overdueEvery: 3, client: true, clientAfter: 3, clientEvery: 7, invBefore: 3, invOnDue: true, admin: true, weekday: 1 };
const remindCfg = async cl => Object.assign({}, REMIND_DEFAULT, await getKV(cl, 'remindCfg', {}));
async function collectReminders(cl, today) {
  if (await getKV(cl, 'remindersOff', false)) return { feed: [], mails: [] };
  const R = await remindCfg(cl), soonDay = addDays(today, R.teamBefore);
  const team = await getKV(cl, 'team', []), tomorrow = soonDay, feed = [], mails = [], per = {}, at = new Date().toISOString(), SM = n => L.money(n).replace('$', 'S$');
  let lateAll = 0, invLate = 0;
  for (const c of await allProjects(cl)) {
    if (c.quote.status !== 'accepted' || !L.hasAccess(c)) continue;
    const waiting = [], invs = [];
    for (const t of c.tasks) {
      if (t.status === 'done' || !L.taskOpen(c, t)) continue;
      const who = teamOwner(t);
      if (who && t.due) {
        const late = daysBetween(t.due, today); if (late > 0) lateAll++;
        if (!R.team) {} else if (t.due === tomorrow) (per[who] = per[who] || []).push({ c, t, kind: 'soon' });
        else if (late === 1 || (R.overdueEvery > 0 && late > 1 && (late - 1) % R.overdueEvery === 0)) (per[who] = per[who] || []).push({ c, t, kind: 'late' });
      }
      if (waitsOnClient(t)) {
        const h = (t.history || []).slice(-1)[0], since = h && h.at ? SGDAY(new Date(h.at)) : ''; if (!since) continue;
        const d = daysBetween(since, today); if (R.client && (d === R.clientAfter || (R.clientEvery > 0 && d > R.clientAfter && (d - R.clientAfter) % R.clientEvery === 0))) waiting.push({ t, d });
      }
    }
    for (let m = 1; m <= c.quote.months; m++) {
      const i = L.inv(c, m); if (!i || i.status !== 'sent') continue;
      const y = L.ym(c, m), dd = y.y + '-' + String(y.mo + 1).padStart(2, '0') + '-01', diff = daysBetween(today, dd);
      if (diff < 0) invLate++; if (R.client && ((R.invBefore > 0 && diff === R.invBefore) || (R.invOnDue && diff === 0))) invs.push({ i, m, diff });
    }
    // KOM visits: the onsite manager hears 3 days and 1 day before, on the day, and 2 days after (to check on the reel)
    for (const e of c.events || []) {
      if (!e.date || !['confirmed', 'done'].includes(e.status)) continue;
      const d = daysBetween(today, e.date), step = e.status === 'confirmed' && (d === 3 || d === 1) ? 'remind' : e.status === 'confirmed' && d === 0 ? 'visit' : d === -2 ? 'reel' : 'ins', mid = stepOwner(c, e, step), m = team.find(z => z.id === mid); if (!m || !m.email) continue;
      const g = e.kid && c.kom && c.kom.eng && (c.kom.eng[ekey(e.kid, e.svc)] || c.kom.eng[e.kid]), reel = (g && g.reel) || {}, where = e.kom + (e.outlet ? ' at ' + e.outlet : '') + ', ' + e.date + (e.time ? ' ' + e.time : '');
      let subject = '', lines = [];
      if (e.status === 'confirmed' && (d === 3 || d === 1)) { subject = 'KOM visit ' + (d === 1 ? 'tomorrow' : 'in 3 days') + ': ' + e.kom; lines = ['You are looking after the reminders for this visit:', { quote: c.company + ' · ' + c.name + '\n' + where + (e.treatment ? '\n' + e.treatment : '') }, 'Send ' + e.kom + ' her reminder on WhatsApp from the KOMs tab of the project.']; }
      else if (e.status === 'confirmed' && d === 0) { subject = 'KOM visit today: ' + e.kom; lines = ['Today\'s visit:', { quote: c.company + ' · ' + c.name + '\n' + where }, 'Remind ' + e.kom + ' of her reel deadline, and write the session report after the visit.']; }
      else if (d === -2 && !['review', 'approved', 'posted'].includes(reel.status || '')) { subject = 'Check the reel with ' + e.kom; lines = [e.kom + ' visited ' + c.company + ' 2 days ago.', 'Ask her how the reel is coming along and when she expects to send it. There is a WhatsApp button for it on the visit.']; }
      else if (e.status === 'done' && reel.status === 'posted' && reel.postedAt && !reel.insights && (c.kom.insDays === undefined ? 7 : c.kom.insDays) > 0 && daysBetween(reel.postedAt, today) === (c.kom.insDays === undefined ? 7 : c.kom.insDays) && !(c.events || []).some(z => z !== e && z.kid === e.kid && z.svc === e.svc && z.status === 'done' && z.date > e.date)) { subject = 'Ask ' + e.kom + ' for her insights'; lines = [e.kom + ' posted her reel ' + (c.kom.insDays === undefined ? 7 : c.kom.insDays) + ' days ago.', 'Ask her for a screenshot of the post\'s insights for the campaign report. There is a WhatsApp button for it on her reel.']; }
      if (!subject) continue;
      mails.push({ to: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0], subject, lines, cta: 'Open the project', go: 'kom:' + c.id });
      feed.push({ cid: c.id, v: { by: 'system', who: 'Gioia', client: false, internal: true, rem: true, priv: m.id, text: 'Reminder: ' + subject, at } });
    }
    // client reminders (tasks waiting, invoices due) and lead reminders now go out in the 9pm daily summary (collectSummaries)
  }
  for (const id of Object.keys(per)) {
    const m = team.find(z => z.id === id); if (!m || !m.email) continue;
    const list = per[id], soon = list.filter(z => z.kind === 'soon'), late = list.filter(z => z.kind === 'late'), lines = [];
    const soonWord = R.teamBefore === 1 ? 'tomorrow' : 'in ' + R.teamBefore + ' days';
    if (soon.length) lines.push('Due ' + soonWord + ':', { quote: soon.map(z => z.t.title + ' · ' + z.c.company).join('\n') });
    if (late.length) lines.push('Overdue:', { quote: late.map(z => z.t.title + ' · ' + z.c.company + ' · was due ' + new Date(z.t.due + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })).join('\n') });
    const sum = [soon.length ? soon.length + ' due ' + soonWord : '', late.length ? late.length + ' overdue' : ''].filter(Boolean).join(', ');
    mails.push({ to: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0], subject: 'Reminder: ' + sum, lines, cta: 'Open My tasks' });
    feed.push({ cid: list[0].c.id, v: { by: 'system', who: 'Gioia', client: false, internal: true, rem: true, priv: m.id, text: 'Reminder: ' + sum + ' (' + list.slice(0, 3).map(z => z.t.title).join(', ') + (list.length > 3 ? '…' : '') + ')', at } });
  }
  // last day of the month: each person with fees ready to invoice gets one summary
  if (R.team && addDays(today, 1).slice(8) === '01') {
    const fees = await getKV(cl, 'fees', []), bills = await getKV(cl, 'bills', []), byId = {}; (await allProjects(cl)).forEach(c => { byId[c.id] = c; });
    const month = L.MONTHS[+today.slice(5, 7) - 1];
    team.filter(m => m.email && !m.removed).forEach(m => {
      const ready = [], sent = bills.filter(b => b.member === m.id && ['submitted', 'approved', 'queried'].includes(b.status)).reduce((a, b) => a + (b.total || 0), 0);
      fees.filter(f => f.member === m.id).forEach(f => { const c = byId[f.cid], owed = L.feeOwed(c, f) - billedOpen(bills, f.id); if (owed > 0) ready.push({ c, f, owed }); });
      const total = ready.reduce((a, z) => a + z.owed, 0); if (!total) return;
      const lines = ['It is the end of ' + month + '. You have ' + SM(total) + ' in fees earned and ready to invoice:', { quote: ready.slice(0, 12).map(z => (z.c ? z.c.company + ' · ' : '') + feeLabel(z.c, z.f) + ' · ' + SM(z.owed)).join('\n') + (ready.length > 12 ? '\n…and ' + (ready.length - 12) + ' more' : '') }];
      if (sent) lines.push(SM(sent) + ' is on invoices you have already sent, waiting for payment.');
      lines.push('Create your invoice under Fees & payouts and send it to Gioia.');
      mails.push({ to: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0], subject: 'Your fees for ' + month + ': ' + SM(total) + ' ready to invoice', lines, cta: 'Open Fees & payouts', go: 'fees' });
      feed.push({ cid: '', v: { by: 'system', who: 'Gioia', client: false, internal: true, rem: true, priv: m.id, text: 'End of ' + month + ': ' + SM(total) + ' in fees is ready to invoice', at } });
    });
  }
  if (R.admin && new Date(today + 'T00:00:00Z').getUTCDay() === R.weekday) {
    const bills = (await getKV(cl, 'bills', [])).filter(b => ['submitted', 'approved'].includes(b.status)).length;
    const bits = [lateAll ? lateAll + ' overdue task' + (lateAll === 1 ? '' : 's') : '', invLate ? invLate + ' client invoice' + (invLate === 1 ? '' : 's') + ' past due' : '', bills ? bills + ' team invoice' + (bills === 1 ? '' : 's') + ' to pay' : ''].filter(Boolean);
    if (bits.length) team.filter(m => m.admin && m.email).forEach(m => {
      mails.push({ to: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0], subject: 'This week: ' + bits.join(', '), lines: ['Here is where things stand this Monday:', { quote: bits.join('\n') }], cta: 'Open the Dashboard' });
      feed.push({ cid: '', v: { by: 'system', who: 'Gioia', client: false, internal: true, rem: true, priv: m.id, text: 'This week: ' + bits.join(', '), at } });
    });
  }
  return { feed, mails };
}
// leads from ads: read each linked sheet into kv "leads:<project id>" (kept out of the project record and out of backups of it)
// the lead statuses in order (mia and kiv keep their keys from before; their names changed to No Response and Keep in View)
const LEAD_ST = ['new', 'contacted', 'replied1', 'followed', 'replied2', 'booked', 'met', 'closed', 'rejected', 'mia', 'kiv', 'na'], LEAD_ST_NAME = { new: 'New', contacted: 'Contacted', replied1: '1st Replied', followed: 'Followed up', replied2: '2nd Replied', booked: 'Booked appt', met: 'Met Client', closed: 'Closed deal', rejected: 'Rejected', mia: 'No Response', kiv: 'Keep in View', na: 'Not applicable' };
// a lead's key: the same row always gets the same key, so a status stays with its lead when the sheet changes
const leadKey = t => { let a = 2166136261, b = 5381; for (let i = 0; i < t.length; i++) { const k = t.charCodeAt(i); a = Math.imul(a ^ k, 16777619) >>> 0; b = (Math.imul(b, 33) + k) >>> 0; } return a.toString(36) + b.toString(36); };
const LEAD_COLS = { dob: /^dob$|birth/i, date: /^date|submitted|time/i, campaign: /campaign/i, name: /^name|full.?name/i, email: /e-?mail/i, phone: /phone|contact|mobile|whatsapp/i, source: /source|platform/i };
function parseLeads(rows) {
  const head = (rows[0] || []).map(h => String(h || '').replace(/^\uFEFF/, '').trim()), col = {};
  Object.keys(LEAD_COLS).forEach(k => { const i = head.findIndex(h => LEAD_COLS[k].test(h)); if (i >= 0) col[k] = i; });
  if (col.name === undefined && col.email === undefined) throw new Error('The sheet needs a Name or Email column in its first row.');
  const out = [];
  rows.slice(1).forEach(r => { const g = k => col[k] === undefined ? '' : String(r[col[k]] || '').trim(); const name = g('name'), email = g('email');
    if (!name && !email) return; if (/^x+$/i.test(name) || /^test$/i.test(name) || /^test@/i.test(email)) return; // the sample row and test entries
    const d = new Date(g('date')); out.push({ id: leadKey((isNaN(d) ? g('date') : d.toISOString()) + '|' + email.toLowerCase() + '|' + g('phone')), at: isNaN(d) ? '' : d.toISOString(), name: name.slice(0, 120), email: email.slice(0, 160), phone: g('phone').replace(/[^\d+]/g, '').slice(0, 20), campaign: g('campaign').slice(0, 80), source: g('source').slice(0, 20), dob: g('dob').slice(0, 20) }); });
  return out.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
}
async function syncLeads(only) {
  if (!CFG.drive || !CFG.drive.sheetRows) return 0; let n = 0;
  const cl = await pool.connect();
  try { const list = (await allProjects(cl)).filter(c => c.leadsSheet && c.leadsSheet.id && (!only || c.id === only)).map(c => ({ id: c.id, s: c.leadsSheet }));
    for (const r of list) { let v; try { v = { at: new Date().toISOString(), rows: parseLeads(await CFG.drive.sheetRows(r.s.id)), err: '' }; } catch (e) { const old = await getKV(cl, 'leads:' + r.id, { rows: [] }); v = Object.assign({}, old, { err: String(e.message || e).slice(0, 300), tried: new Date().toISOString() }); }
      await setKV(cl, 'leads:' + r.id, v); n++; } } finally { cl.release(); }
  return n;
}
/* ---------- evening summaries ----------
   Daily, 9pm: one email per client person, only when there is something: new leads today, leads not contacted after 48 hours,
   follow-ups falling due, appointments today or tomorrow, tasks waiting on them, invoices due. Admins get one combined email.
   Monthly, last day 9pm: every client with an active contract, all their projects; to everyone at the client, even with email off. */
const H = { // small pieces of email HTML (the text is escaped here)
  h: t => ({ html: '<p style="margin:20px 0 8px;font:700 16px Georgia,serif">' + escH(t) + '</p>', text: '\n' + t.toUpperCase() }),
  flag: (t, ok) => ({ html: '<div style="background:' + (ok ? '#e6f3ea;border:1px solid #a9d3b6' : '#fbf1dc;border:1px solid #ecd6a3') + ';border-radius:10px;padding:9px 12px;margin:0 0 8px;font-size:14px;line-height:1.55">' + t.replace(/\*\*(.+?)\*\*/g, (m, a) => '<b>' + a + '</b>') + '</div>', text: '• ' + t.replace(/\*\*/g, '') }),
  rows: rs => ({ html: '<table style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 8px">' + rs.map(([a, b]) => '<tr><td style="padding:6px 0;border-bottom:1px solid #eee6d6">' + escH(a) + '</td><td style="padding:6px 0;border-bottom:1px solid #eee6d6;text-align:right;font-weight:700;white-space:nowrap">' + escH(b) + '</td></tr>').join('') + '</table>', text: rs.map(([a, b]) => a + ': ' + b).join('\n') }),
  box: (title, tag, items) => ({ html: '<div style="border:1px solid #e7dfcf;border-radius:12px;padding:12px 14px;margin:0 0 10px;background:#fff"><div style="font:700 15px Georgia,serif;margin:0 0 6px">' + escH(title) + (tag ? ' <span style="font:400 11.5px Arial;padding:2px 8px;border-radius:999px;background:#e4eefa;color:#22487a">' + escH(tag) + '</span>' : '') + '</div><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.65">' + items.map(i => '<li>' + i.replace(/\*\*(.+?)\*\*/g, (m, a) => '<b>' + a + '</b>').replace(/!!(.+?)!!/g, (m, a) => '<b style="color:#9a5b00">' + a + '</b>') + '</li>').join('') + '</ul></div>', text: title + (tag ? ' (' + tag + ')' : '') + '\n' + items.map(i => '- ' + i.replace(/\*\*|!!/g, '')).join('\n') }),
  tiles: ts => ({ html: '<table style="width:100%;border-collapse:separate;border-spacing:6px 0;margin:4px -6px 12px"><tr>' + ts.map(([n, v, sub]) => '<td style="width:33%;background:#fff;border:1px solid #e7dfcf;border-radius:12px;padding:10px 12px;vertical-align:top"><div style="font-size:12px;color:#6b6558">' + escH(n) + '</div><div style="font:700 24px Georgia,serif;margin:2px 0">' + escH(v) + '</div><div style="font-size:11.5px;color:#6b6558">' + escH(sub) + '</div></td>').join('') + '</tr></table>', text: ts.map(([n, v, sub]) => n + ': ' + v + ' (' + sub + ')').join('\n') }),
  small: t => ({ html: '<p style="margin:0 0 10px;font-size:12.5px;color:#6b6558;line-height:1.55">' + escH(t) + '</p>', text: t })
};
const escB = s => escH(s);
const hm12 = t => { const [h, m] = String(t).split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm'); }; // for text that goes inside H.flag / H.box (they keep ** for bold)
async function collectSummaries(cl, today, kind, any) { // any: also clients with nothing new today (for preview / send now)
  const accts = await allAccounts(cl), projs = await allProjects(cl), brand = await getKV(cl, 'brand', DEFAULT_BRAND), team = await getKV(cl, 'team', []);
  const R = await remindCfg(cl), SM = n => L.money(n).replace('$', 'S$'), ym = today.slice(0, 7), mon = L.MONTHS[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4);
  const d8 = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), sgDay = iso => SGDAY(new Date(iso));
  const tomorrow = addDays(today, 1), mails = [], adminBlocks = [], notSent = [], noEmail = [];
  const active = c => c.quote && c.quote.status === 'accepted' && L.hasAccess(c);
  // the contact details live on the account: copy them onto each project, as the app does
  projs.forEach(c => { const a = accts.find(z => z.id === c.aid); if (a) syncAccount(c, a); });
  const byAcc = {}; projs.filter(active).forEach(c => (byAcc[c.aid] = byAcc[c.aid] || []).push(c));
  for (const aid of Object.keys(byAcc)) {
    const cs = byAcc[aid], acc = accts.find(a => a.id === aid) || {}, company = cs[0].company || acc.company || 'Client';
    // who gets it: every client person on these projects (daily: those with email on; monthly: everyone)
    const ppl = {}; cs.forEach(c => L.cPeople(c).forEach(z => { const em = String((z.main ? c.email : z.email) || z.email || '').toLowerCase(); if (!em || !(kind === 'monthly' || z.mail)) return; ppl[em] = ppl[em] || Object.assign({}, z, { email: em, key: z.main ? 'c:' + c.aid : 'c:' + c.aid + ':' + em }); }));
    const lines = [], admin = [], waitAll = []; let trigger = false;
    for (const c of cs) {
      const multi = cs.length > 1, pre = multi ? c.name + ': ' : '';
      const LD = c.leadsSheet ? ((await getKV(cl, 'leads:' + c.id, { rows: [] })).rows || []) : [], stOf = l => (c.leadStat || {})[l.id] || { st: 'new' }, nm = l => escB(l.name || l.email || l.phone);
      const src = l => /^(ig|insta)/i.test(l.source || '') ? 'IG' : /^(fb|face)/i.test(l.source || '') ? 'FB' : '';
      const curM = (() => { for (let m = 1; m <= c.quote.months; m++) { const y = L.ym(c, m); if (y.y === Number(ym.slice(0, 4)) && y.mo + 1 === Number(ym.slice(5))) return m; } return L.ym(c, 1).y * 12 + L.ym(c, 1).mo > Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 ? 0 : c.quote.months; })();
      const mStart = m => { const y = L.ym(c, m); return y.y + '-' + String(y.mo + 1).padStart(2, '0') + '-01'; };
      // only what is due now: this month's and earlier months' tasks (not the months still to come)
      const waiting = (c.tasks || []).filter(t => t.status !== 'done' && L.taskOpen(c, t) && waitsOnClient(t) && !(t.m && t.m > curM)).map(t => { const h = (t.history || []).slice(-1)[0]; let since = h && h.at ? sgDay(h.at) : t.m ? mStart(t.m) : c.quote.acceptedAt ? sgDay(c.quote.acceptedAt) : today; if (since > today) since = today; return { t, d: daysBetween(since, today) }; }).sort((a, b) => b.d - a.d);
      const invs = []; for (let m = 1; m <= c.quote.months; m++) { const i = L.inv(c, m); if (!i || i.status !== 'sent') continue; const y = L.ym(c, m), dd = y.y + '-' + String(y.mo + 1).padStart(2, '0') + '-01'; invs.push({ i, m, diff: daysBetween(today, dd) }); }
      if (kind === 'daily') {
        const fresh = LD.filter(l => l.at && sgDay(l.at) === today), cold = LD.filter(l => stOf(l).st === 'new' && l.at && Date.now() - Date.parse(l.at) >= 48 * 3600e3);
        const coldNew = cold.filter(l => Date.now() - Date.parse(l.at) < 72 * 3600e3), due = LD.filter(l => { const v = stOf(l); return v.remindOn && v.remindOn <= today && ['contacted', 'followed', 'mia', 'kiv'].includes(v.st); });
        const appts = LD.map(l => ({ l, v: stOf(l) })).filter(z => z.v.st === 'booked' && z.v.appt && (z.v.appt.date === today || z.v.appt.date === tomorrow));
        const moves = []; LD.forEach(l => ((c.leadLog || {})[l.id] || []).forEach(h => { if (h.at && sgDay(h.at) === today) moves.push(h.st); }));
        const taskDue = R.client && waiting.some(w => w.d === R.clientAfter || (R.clientEvery > 0 && w.d > R.clientAfter && (w.d - R.clientAfter) % R.clientEvery === 0));
        const invDue = R.client && invs.some(z => (R.invBefore > 0 && z.diff === R.invBefore) || (R.invOnDue && z.diff === 0));
        if (fresh.length || coldNew.length || due.some(l => stOf(l).remindOn === today) || appts.length || taskDue || invDue) trigger = true;
        const att = [];
        if (fresh.length) att.push(H.flag('**New today (' + fresh.length + '):** ' + fresh.slice(0, 8).map(l => nm(l) + [l.campaign ? escB(l.campaign.replace(/^Feng Shui /i, '')) : '', src(l)].filter(Boolean).map(x => ' (' + x + ')').join('').replace(') (', ', ')).join(', ') + (fresh.length > 8 ? ' and ' + (fresh.length - 8) + ' more' : '')));
        if (cold.length) att.push(H.flag('**Not contacted after 48 hours (' + cold.length + '):** ' + cold.slice(0, 8).map(nm).join(', ') + (cold.length > 8 ? ' and ' + (cold.length - 8) + ' more' : '')));
        if (due.length) att.push(H.flag('**Follow-ups due (' + due.length + '):** ' + due.slice(0, 8).map(l => { const v = stOf(l); return nm(l) + (v.date ? ' (' + (v.st === 'followed' ? 'followed up ' : 'contacted ') + d8(v.date) + ')' : ''); }).join(', ')));
        if (appts.length) att.push(H.flag('**Coming up:** ' + appts.map(z => nm(z.l) + ' · ' + (z.v.appt.date === today ? 'today' : 'tomorrow') + (z.v.appt.time ? ', ' + hm12(z.v.appt.time) : '') + (z.v.appt.loc ? ' at ' + escB(z.v.appt.loc) : '')).join('; '), true));
        if (R.client) waiting.forEach(w => waitAll.push({ pre, w: Object.assign({ c }, w) }));
        if (R.client) invs.filter(z => z.diff <= Math.max(R.invBefore, 0)).forEach(z => att.push(H.flag('**Invoice ' + escB(z.i.no) + '** (' + SM(L.invTotal(c, z.m)) + ') for ' + escB(L.mName(c, z.m)) + (z.diff < 0 ? ' is overdue.' : z.diff === 0 ? ' is due today.' : ' is due in ' + z.diff + ' day' + (z.diff === 1 ? '' : 's') + '.'))));
        const cnt = k => moves.filter(s => s === k).length, prog = [['1st Replied', cnt('replied1')], ['Followed up', cnt('followed')], ['2nd Replied', cnt('replied2')], ['Booked appt', cnt('booked')], ['Met Client', cnt('met')], ['Closed deal', cnt('closed')], ['No Response', cnt('mia')]].filter(z => z[1]);
        const monthL = LD.filter(l => l.at && sgDay(l.at).startsWith(ym)), mSt = monthL.map(stOf), booked = mSt.filter(v => ['booked', 'met'].includes(v.st)).length, closed = mSt.filter(v => v.st === 'closed'), amt = closed.reduce((t, v) => t + (v.amt || 0), 0);
        if (att.length || prog.length) {
          if (multi) lines.push(H.h(c.name));
          if (c.leadsSheet) { const ig = fresh.filter(l => src(l) === 'IG').length, fb = fresh.filter(l => src(l) === 'FB').length, closedToday = moves.filter(s => s === 'closed').length;
            lines.push(H.tiles([['New today', String(fresh.length), [ig ? 'IG ' + ig : '', fb ? 'FB ' + fb : ''].filter(Boolean).join(' · ') || 'none today'], ['Booked appts', String(moves.filter(s => s === 'booked').length), 'today'], ['Closed deals', String(closedToday), 'this month: ' + closed.length]])); }
          if (!multi && att.length) lines.push(H.h('Needs your attention'));
          lines.push(...att);
          if (prog.length) { lines.push(H.h((multi ? '' : '') + 'Today\'s progress')); lines.push(H.rows(prog.map(([a, b]) => [a, String(b)]))); }
          if (c.leadsSheet) lines.push(H.small(mon.split(' ')[0] + ' so far: ' + monthL.length + ' lead' + (monthL.length === 1 ? '' : 's') + ' · ' + booked + ' booked · ' + closed.length + ' closed' + (amt ? ' (' + SM(amt) + ')' : '') + '.'));
        }
        const ai = [];
        if (c.leadsSheet) ai.push(fresh.length + ' new' + (fresh.length ? ' (' + ['IG', 'FB'].map(k => [k, fresh.filter(l => src(l) === k).length]).filter(z => z[1]).map(z => z[0] + ' ' + z[1]).join(' · ') + ')' : '') + (appts.length ? ' · ' + appts.length + ' appt' + (appts.length === 1 ? '' : 's') + ' coming up' : '') + (due.length ? ' · ' + due.length + ' follow-up' + (due.length === 1 ? '' : 's') + ' due' : ''));
        if (cold.length) ai.push('!!' + cold.length + ' not contacted after 48 hours!!');
        if (waiting.length) ai.push('**Waiting on the client (' + waiting.length + '):** ' + waiting.slice(0, 4).map(w => '"' + escB(w.t.title) + '"' + (w.d > 0 ? ' ' + w.d + 'd' : '')).join(', ') + (waiting.length > 4 ? ' …' : ''));
        const late = invs.filter(z => z.diff < 0); if (late.length) ai.push('!!' + late.length + ' invoice' + (late.length === 1 ? '' : 's') + ' overdue!!');
        if (c.leadsSheet) ai.push(mon.split(' ')[0] + ': ' + monthL.length + ' leads · ' + booked + ' booked · ' + closed.length + ' closed' + (amt ? ' (' + SM(amt) + ')' : ''));
        if (ai.length) admin.push({ title: company + (multi ? ' · ' + c.name : ''), items: ai });
      } else {
        // monthly: what happened on this project this month
        const items = [], mi = (() => { for (let m = 1; m <= c.quote.months; m++) { const y = L.ym(c, m); if (y.y === Number(ym.slice(0, 4)) && y.mo + 1 === Number(ym.slice(5))) return m; } return 0; })();
        const posts = (c.tasks || []).filter(t => t.post && t.post.date && t.post.date.startsWith(ym)), pub = posts.filter(t => t.post.pub);
        const rep = (c.reports || {})[ym], views = rep ? (rep.posts || []).reduce((t, p) => t + (Number((p.ig || {}).views) || 0) + (Number((p.fb || {}).views) || 0), 0) : 0;
        if (posts.length) items.push('**Social media:** ' + pub.length + ' of ' + posts.length + ' post' + (posts.length === 1 ? '' : 's') + ' published' + (views ? ' · ' + views.toLocaleString('en-SG') + ' views' : ''));
        const ad = (c.adReports || {})[ym], ads = ad && ad.ads || {}, monthL = LD.filter(l => l.at && sgDay(l.at).startsWith(ym)), mSt = monthL.map(stOf), booked = mSt.filter(v => ['booked', 'met'].includes(v.st)).length, closed = mSt.filter(v => v.st === 'closed'), amt = closed.reduce((t, v) => t + (v.amt || 0), 0);
        const spend = ads.spend !== null && ads.spend !== undefined ? Number(ads.spend) : ((c.ads || {}).months || {})[ym] ? ((c.ads.months[ym] || {}).spentGross || null) : null;
        if (spend || ads.results) items.push('**Ads:** ' + [spend ? SM(spend) + ' spent' : '', ads.results ? ads.results + ' ' + (ad.adsLabel || 'results').toLowerCase() : '', spend && ads.results ? SM(Math.round(spend / ads.results * 100) / 100) + ' per ' + (ad.adsLabel || 'result').toLowerCase().replace(/s$/, '') : ''].filter(Boolean).join(' · '));
        if (c.leadsSheet) items.push('**Leads:** ' + monthL.length + ' · ' + booked + ' booked appt' + (booked === 1 ? '' : 's') + ' · ' + closed.length + ' closed deal' + (closed.length === 1 ? '' : 's') + (amt ? ' · ' + SM(amt) + ' closed' : ''));
        const done = (c.tasks || []).filter(t => t.status === 'done' && (t.history || []).some(h => h.at && sgDay(h.at).startsWith(ym)));
        if (done.length) items.push('**Done this month:** ' + done.length + ' task' + (done.length === 1 ? '' : 's'));
        waiting.forEach(w => waitAll.push({ pre, w: Object.assign({ c }, w) }));
        const nextYm = addDays(ym + '-28', 7).slice(0, 7), nextPosts = (c.tasks || []).filter(t => t.post && t.post.date && t.post.date.startsWith(nextYm)).length;
        if (nextPosts) items.push('**Coming next month:** ' + nextPosts + ' post' + (nextPosts === 1 ? '' : 's'));
        if (!items.length) items.push('A quiet month on this project.');
        const tag = mi ? 'Month ' + mi + ' of ' + c.quote.months : '';
        lines.push(H.box(c.name, tag, items)); admin.push({ title: company + ' · ' + c.name, items: waiting.length ? items.concat(['**Waiting on the client (' + waiting.length + '):** ' + waiting.slice(0, 4).map(w => '"' + escB(w.t.title) + '"').join(', ') + (waiting.length > 4 ? ' …' : '')]) : items });
        const iv = []; for (let m = 1; m <= c.quote.months; m++) { const i = L.inv(c, m); if (!i || !['sent', 'paid'].includes(i.status)) continue; const y = L.ym(c, m), key = y.y + '-' + String(y.mo + 1).padStart(2, '0'); if (key !== ym && key !== nextYm) continue; iv.push([i.no + ' · ' + L.mName(c, m), i.status === 'paid' ? 'Paid' : SM(L.invTotal(c, m)) + ' · due ' + d8(key + '-01')]); }
        if (iv.length) lines.push(H.rows(iv));
        trigger = true;
      }
    }
    // the client's proposals still waiting (monthly)
    if (kind === 'monthly') projs.filter(c => c.aid === aid && c.quote && c.quote.status === 'sent').forEach(c => lines.push(H.box(c.name, 'Proposal sent', ['Waiting for your approval' + (c.quote.sentAt ? ' since ' + d8(sgDay(c.quote.sentAt)) : '')])));
    if (!(trigger || any) || !(lines.length || waitAll.length)) { if (kind === 'daily') notSent.push(company); continue; }
    const people = Object.values(ppl);
    if (!people.length) { if (kind === 'daily') noEmail.push(company); continue; } // no email on file for this client
    const subject = kind === 'daily' ? 'Your day with Gioia (' + d8(today) + '): ' + company : 'Your ' + mon + ' summary: ' + company;
    const intro = kind === 'daily' ? 'Here is today\'s round-up: your ad leads and anything waiting for you.' : 'Here is a summary of everything we worked on together in ' + mon.split(' ')[0] + '.';
    const go = kind === 'daily' ? (cs.find(c => c.leadsSheet) ? 'rep:' + cs.find(c => c.leadsSheet).id + ':' + ym + ':ads' : '') : 'rep:' + cs[0].id + ':' + ym + ':social';
    // tasks waiting on them come after the main button, with their own button
    const after = waitAll.length ? [H.h('Waiting for you (' + waitAll.length + ')'), H.rows(waitAll.slice(0, 10).map(({ pre, w }) => [pre + w.t.title + (w.t.m && w.c ? ' (' + L.MONTHS[L.ym(w.c, w.t.m).mo].slice(0, 3) + ')' : ''), w.d > 0 ? w.d + ' day' + (w.d === 1 ? '' : 's') : 'today'])) ].concat(waitAll.length > 10 ? [H.small('and ' + (waitAll.length - 10) + ' more')] : []) : null;
    const leadsFirst = kind === 'monthly' || cs.some(c => c.leadsSheet) || lines.length;
    people.forEach(z => mails.push(Object.assign({ to: z.email, key: z.key, name: z.name, client: true, force: kind === 'monthly', subject },
      leadsFirst ? { lines: [intro, ...lines], cta: kind === 'daily' ? (cs.some(c => c.leadsSheet) ? 'Open your leads' : 'Open your portal') : 'View reports', go, after, cta2: after ? 'Open your tasks' : '', go2: 'mytasks' }
        : { lines: [intro, ...after], cta: 'Open your tasks', go: 'mytasks' })));
    adminBlocks.push(...admin.map((a, i) => Object.assign({ to: i === 0 ? people.length : 0 }, a)));
  }
  // one combined email for the admins: monthly only (the nightly team copy is turned off; client emails are unchanged)
  if (adminBlocks.length && kind !== 'daily') {
    const lines = [kind === 'daily' ? 'Here is what went to clients tonight.' : 'Here is the ' + mon + ' summary that went to each client.'];
    adminBlocks.forEach(b => lines.push(H.box(b.title, b.to ? 'sent to ' + b.to + (b.to === 1 ? ' person' : ' people') : '', b.items)));
    if (notSent.length) lines.push(H.small('Not sent today: ' + notSent.join(', ') + ' (nothing new and nothing due).'));
    if (noEmail.length) lines.push(H.small('Not sent, no email on file: ' + noEmail.join(', ') + '.'));
    const admins = team.filter(m => m.admin && m.email); if (!admins.length && CFG.adminEmail) admins.push({ id: 'owner', email: CFG.adminEmail, name: CFG.adminName || 'Admin' });
    admins.forEach(m => mails.push({ to: m.email, key: 'm:' + m.id, name: m.name.split(' ')[0], subject: kind === 'daily' ? 'Daily summary: ' + adminBlocks.length + ' client' + (adminBlocks.length === 1 ? '' : 's') + ' (' + d8(today) + ')' : mon + ' summaries sent to clients', lines, cta: 'Open the portal' }));
  }
  return mails;
}
async function runSummaries(force, kind) {
  const r = await tx(async cl => {
    const today = SGDAY(), hour = new Date(Date.now() + 8 * 3600e3).getUTCHours(), lastDay = addDays(today, 1).slice(0, 7) !== today.slice(0, 7);
    const k = kind || 'daily', key = k === 'daily' ? 'lastDaily' : 'lastMonthly', mark = k === 'daily' ? today : today.slice(0, 7);
    if (!force && (hour < 21 || (k === 'monthly' && !lastDay) || (await getKV(cl, key, '')) === mark)) return null;
    if (!force) await setKV(cl, key, mark);
    if (await getKV(cl, 'remindersOff', false) && k === 'daily') return { mails: [] };
    return { mails: await collectSummaries(cl, today, k) };
  });
  if (r && r.mails.length) await deliver(r.mails);
  return r ? { mails: r.mails.length } : null;
}
async function runReminders(force) {
  const r = await tx(async cl => {
    const today = SGDAY(), hour = new Date(Date.now() + 8 * 3600e3).getUTCHours();
    if (!force && (hour < (await remindCfg(cl)).hour || (await getKV(cl, 'lastRemind', '')) === today)) return null;
    await setKV(cl, 'lastRemind', today);
    const out = await collectReminders(cl, today);
    for (const f of out.feed) await cl.query('insert into feed(cid,v) values($1,$2)', [f.cid, JSON.stringify(f.v)]);
    await setKV(cl, 'lastRemindInfo', { day: today, at: new Date().toISOString(), mails: out.mails.length, notes: out.feed.length });
    return out;
  });
  if (r && r.mails.length) await deliver(r.mails);
  return r ? { mails: r.mails.length, notes: r.feed.length } : null;
}
/* ---------- files in Google Drive ---------- */
// where an upload goes, after checking the person may add files there
async function uploadTarget(email, cid, key, svc) {
  return tx(async cl => {
    const me = await identify(cl, email); if (!me || !ALL.includes(me.role)) refuse('Please sign in again.');
    const c = await getClient(cl, str(cid, 60)) || refuse('That project no longer exists.'), staff = me.role !== 'client', fees = await getKV(cl, 'fees', []);
    if (!staff && !me.cids.includes(c.id)) refuse('You do not have permission to do that.');
    if (me.role === 'team' && !assignedTo(c, me.id, fees)) refuse('You are not assigned to this project.');
    let place = 'General';
    if (me.vendor && ['ws', 'general'].includes(key)) refuse('Add files on your tasks.');
    if (key === 'ws') { const s = L.ql(c, str(svc, 80)) || refuse('That deliverable no longer exists.'); place = L.short(s); }
    else if (key !== 'general') { const t = c.tasks.find(z => z.id === key) || refuse('That task no longer exists.'); if (!staff && !L.taskOpen(c, t)) refuse('This task is still locked. It unlocks when its month\'s invoice is paid.'); if (me.vendor && !mineTask(t, me.id)) refuse('This task is not assigned to you.'); place = L.short(L.ql(c, t.svc) || { name: 'General' }); }
    return { parts: ['Clients', c.company, c.name || 'Project', place] };
  });
}
// a live stream brief can be opened by the streamer from the WhatsApp message without signing in: the link carries a secret key
async function sharedFile(cid, fileId, key) {
  return tx(async cl => { const c = await getClient(cl, str(cid, 60)) || refuse('This link no longer works.'); const f = c.files.find(z => z.drive === fileId && z.share && z.share === key) || refuse('This link no longer works.'); return f; });
}
async function fileFor(email, cid, fileId) {
  return tx(async cl => {
    const me = await identify(cl, email); if (!me || !ALL.includes(me.role)) refuse('Please sign in again.');
    const c = await getClient(cl, str(cid, 60)) || refuse('That project no longer exists.'), fees = await getKV(cl, 'fees', []);
    if (me.role === 'client' && !me.cids.includes(c.id)) refuse('You do not have permission to see that file.');
    if (me.role === 'team' && !assignedTo(c, me.id, fees)) refuse('You do not have permission to see that file.');
    const f = c.files.find(z => z.drive === fileId) || refuse('That file is no longer here.');
    if (me.vendor && !c.tasks.some(t => mineTask(t, me.id) && (t.files || []).some(z => z.drive === fileId))) refuse('You do not have permission to see that file.');
    return f;
  });
}
/* keep the Google profile photo from sign-in, so faces can show instead of initials */
async function saveGooglePic(email, url) {
  const ok = /^https:\/\/[a-z0-9.-]+\.(googleusercontent|ggpht)\.com\//i.test(String(url || '')) || (/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(url || '')) && String(url).length < 170000);
  if (!email || !ok) { if (url) console.log('photo skipped: unexpected format'); return; }
  return tx(async cl => { const pics = await getKV(cl, 'pics', {}), k = String(email).toLowerCase(); if ((pics[k] || {}).google === url) return; pics[k] = Object.assign({}, pics[k], { google: String(url) }); await setKV(cl, 'pics', pics); });
}
async function vendorFile(email, payoutId) {
  return tx(async cl => { const me = await identify(cl, email); const po = (await getKV(cl, 'payouts', [])).find(z => z.id === payoutId); if (!me || !(me.role === 'admin' || (po && me.id === po.member))) refuse('You can only open your own invoices.'); if (!po || !po.file) refuse('That invoice is no longer here.'); return po; });
}
async function vendorUploadTarget(email, memberId) {
  return tx(async cl => { const me = await identify(cl, email); if (!me || !(me.role === 'admin' || (me.role === 'team' && me.id === memberId))) refuse('You can only upload your own invoices.'); const m = (await getKV(cl, 'team', [])).find(z => z.id === memberId) || refuse('That person is no longer on the team.'); return { parts: ['Team invoices', m.company || m.name] }; });
}
/* a task's full activity record, for admins and the team members on that project; fee activity and private notes are left out */
const FEE_TEXT = /\bfees?\b|^Paid you |payment of /i;
async function taskLog(email, cid, tid) {
  return tx(async cl => {
    const me = await identify(cl, email); if (!me || !['admin', 'team'].includes(me.role)) refuse('Only the team can see this.');
    const c = await getClient(cl, str(cid, 60)) || refuse('That project no longer exists.'), t = c.tasks.find(z => z.id === str(tid, 80)) || refuse('That task no longer exists.');
    if (me.role === 'team' && !assignedTo(c, me.id, await getKV(cl, 'fees', []))) refuse('This project is not one of yours.');
    const title = '"' + t.title + '"', rows = (await cl.query('select v,cid from feed where cid=$1 order by id desc limit 5000', [c.id])).rows.map(r => Object.assign({ cid: r.cid }, r.v));
    return { tid: t.id, list: rows.filter(e => !e.priv && !e.rem && !FEE_TEXT.test(e.text || '') && (e.tid === t.id || (!e.tid && /^(uploaded|shared a link|deleted) /i.test(e.text || '') && String(e.text).includes(title)))) };
  });
}
/* an invoice file a team member attached to their invoice to Gioia: they and the admins can open it */
async function receiptTarget(email, cid) {
  return tx(async cl => { const me = await identify(cl, email); if (!me || me.role !== 'admin') refuse('Only admins can add receipts.'); const c = await getClient(cl, str(cid, 60)) || refuse('That project no longer exists.'); return { parts: ['Clients', c.company, c.name || 'Project', 'Receipts'] }; });
}
async function receiptFile(email, cid, id) {
  return tx(async cl => { const me = await identify(cl, email); if (!me || me.role !== 'admin') refuse('That receipt is not available.'); const c = await getClient(cl, str(cid, 60)), e = c && (c.expenses || []).find(z => z.id === str(id, 40)); if (!e || !e.file) refuse('That receipt is not available.'); return e; });
}
/* Funds attachments (receipts, transfer confirmations): admins only, kept in the shared drive under Funds / <account> / <year> */
async function fundTarget(email, acct) {
  return tx(async cl => { const me = await identify(cl, email); if (!me || me.role !== 'admin') refuse('Only admins can add attachments.'); const k = FUND_NAME[acct] ? acct : 'gioia'; return { parts: ['Funds', FUND_NAME[k], String(new Date(Date.now() + 8 * 3600e3).getUTCFullYear())] }; });
}
async function fundFile(email, id) {
  return tx(async cl => { const me = await identify(cl, email); if (!me || me.role !== 'admin') refuse('That file is not available.');
    const f = await getKV(cl, 'funds', { open: {}, tx: [] }), all = (f.tx || []).concat(await getKV(cl, 'bizexp', [])).flatMap(r => r.files || []), hit = all.find(z => z.id === str(id, 200));
    if (!hit) refuse('That file is not available.'); return { file: hit.id, fileName: hit.name }; });
}
async function billFile(email, billId) {
  return tx(async cl => { const me = await identify(cl, email); const b = (await getKV(cl, 'bills', [])).find(z => z.id === billId); if (!me || !b || !b.file || !(me.role === 'admin' || (me.role === 'team' && me.id === b.member))) refuse('That invoice is not available.'); return b; });
}
/* ---------- backups ---------- */
/* tasks deleted since a backup was taken go into their project's Recently deleted, so an admin can recover them */
async function trashFromBackup(email, backup) {
  return tx(async cl => {
    const me = await identify(cl, email); if (!me || me.role !== 'admin') refuse('Admins only.');
    const since = String(backup && backup.exported || ''), feeKV = ((backup && backup.settings) || []).find(r => r.k === 'fees'), oldFees = (feeKV && feeKV.v) || [];
    const curFees = await getKV(cl, 'fees', []), found = [];
    for (const old of (backup && backup.projects) || []) {
      const c = await getClient(cl, old.id); if (!c) continue;
      const deleted = (await cl.query('select v from feed where cid=$1 order by id desc limit 5000', [c.id])).rows.map(r => r.v).filter(e => /^Deleted the task "/.test(e.text || '') && String(e.at) > since);
      const now = new Set(c.tasks.map(t => t.id)), kept = new Set((c.trash || []).map(z => z.task.id)); let changed = false;
      (old.tasks || []).forEach((t, idx) => {
        if (now.has(t.id) || kept.has(t.id)) return;
        const e = deleted.find(e => e.text.startsWith('Deleted the task "' + t.title + '"')); if (!e) return;
        const fees = oldFees.filter(f => f.taskId === t.id && !curFees.some(g => g.id === f.id) && !f.paid);
        c.trash = (c.trash || []).concat({ task: t, fees, at: e.at, by: e.who || '', idx }); changed = true; found.push(t.title);
      });
      if (changed) await saveClient(cl, c);
    }
    return { found };
  });
}
async function exportAll() {
  return tx(async cl => ({
    exported: new Date().toISOString(), app: 'GIOIA Client Desk',
    accounts: await allAccounts(cl), projects: (await cl.query('select v from clients')).rows.map(r => r.v),
    settings: (await cl.query('select k, v from kv')).rows.filter(r => !/^backup|^mailLog$/.test(r.k)),
    activity: (await cl.query('select v,cid from feed order by id desc limit 5000')).rows
  }));
}


/* the calendar as an iCalendar feed, for Google Calendar's "From URL" */
async function calFeed(tok) {
  return tx(async cl => {
    const toks = await getKV(cl, 'caltok', {}), email = toks[str(tok, 64)]; if (!email) refuse('This calendar link is no longer valid.');
    const me = await identify(cl, email); if (!me || !ALL.includes(me.role)) refuse('This calendar link is no longer valid.');
    const st = await buildState(cl, me), team = st.team || [], esc = v => String(v || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', d8 = d => d.replace(/-/g, ''), next = d => { const z = new Date(d + 'T00:00:00Z'); z.setUTCDate(z.getUTCDate() + 1); return z.toISOString().slice(0, 10); };
    const utc = (d, t) => { const z = new Date(d + 'T' + t + ':00+08:00'); return z.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; };
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gioia//Client Desk//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc(me.role === 'client' ? 'Gioia · ' + ((st.clients[0] || {}).company || 'Calendar') : 'Gioia calendar'), 'X-WR-TIMEZONE:Asia/Singapore', 'X-PUBLISHED-TTL:PT1H'];
    const ev = (uid, d, t, title, desc) => { out.push('BEGIN:VEVENT', 'UID:' + uid + '@gioia', 'DTSTAMP:' + stamp); if (t) { const e = new Date(new Date(d + 'T' + t + ':00+08:00').getTime() + 3600e3).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; out.push('DTSTART:' + utc(d, t), 'DTEND:' + e); } else out.push('DTSTART;VALUE=DATE:' + d8(d), 'DTEND;VALUE=DATE:' + d8(next(d))); out.push('SUMMARY:' + esc(title)); if (desc) out.push('DESCRIPTION:' + esc(desc)); out.push('END:VEVENT'); };
    for (const c of st.clients || []) {
      const multi = me.role !== 'client' || (st.clients || []).length > 1, pre = me.role === 'client' ? '' : c.company + ' · ';
      (c.events || []).filter(e => e.status === 'confirmed').forEach(e => { const m = team.find(z => z.id === e.attendee); ev(e.id, e.date, e.time, pre + 'Visit: ' + e.kom + (e.outlet ? ' at ' + e.outlet : ''), [c.name, m ? 'From Gioia: ' + m.name : '', e.note].filter(Boolean).join('\n')); });
      if (c.leadStat && (me.role === 'admin' || me.role === 'client')) { const rows = (await getKV(cl, 'leads:' + c.id, { rows: [] })).rows || []; Object.keys(c.leadStat).forEach(id => { const v = c.leadStat[id], a = v.st === 'booked' && v.appt; if (!a || !a.date) return; const l = rows.find(z => z.id === id) || {}; ev('l' + id, a.date, a.time, pre + 'Lead appointment: ' + (l.name || 'lead') + (a.loc ? ' at ' + a.loc : ''), [l.phone ? 'Phone: ' + l.phone : '', l.campaign || ''].filter(Boolean).join('\n')); }); }
      (c.tasks || []).filter(t => t.post && t.post.date && (me.role !== 'client' || L.taskOpen(c, t))).forEach(t => ev('p' + t.id, t.post.date, '', pre + (t.post.pub ? 'Published: ' : 'Goes live: ') + t.title + (t.post.platform ? ' (' + t.post.platform + ')' : ''), multi ? c.name : ''));
    }
    out.push('END:VCALENDAR');
    return out.map(l => { const r = []; let s = l; while (s.length > 74) { r.push(s.slice(0, 74)); s = ' ' + s.slice(74); } r.push(s); return r.join('\r\n'); }).join('\r\n') + '\r\n';
  });
}

return { runSummaries, syncLeads, parseLeads, init, taskLog, calFeed, trashFromBackup, identify, buildState, runAction, getKV, setKV, tx, Refuse, DEFAULT_BRAND, uploadTarget, fileFor, sharedFile, exportAll, vendorFile, vendorUploadTarget, billFile, receiptTarget, receiptFile, fundTarget, fundFile, saveGooglePic, runReminders };
});
