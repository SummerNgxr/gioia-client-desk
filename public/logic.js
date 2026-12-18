/* Shared rules for quotations, invoices and tasks. Runs on the server and in the browser. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.L = factory();
})(this, function () {
  'use strict';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = n => String(n).padStart(2, '0');
  const clone = o => JSON.parse(JSON.stringify(o));
  const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-SG');
  const short = s => s && s.name ? s.name.split(' (')[0] : '';
  function ym(c, m) { const [y, mo] = c.quote.start.split('-').map(Number); const d = new Date(y, mo - 1 + (m - 1), 1); return { y: d.getFullYear(), mo: d.getMonth() }; }
  const mName = (c, m) => { const x = ym(c, m); return MONTHS[x.mo] + ' ' + x.y; };
  const due = (c, m) => { const x = ym(c, m); return '1 ' + MONTHS[x.mo].slice(0, 3) + ' ' + x.y; };
  const ql = (c, id) => c.quote.lines.find(s => s.id === id) || c.extra.find(s => s.id === id) || renewLines(c).find(s => s.id === id);
  /* renewals: each accepted renewal adds months to the project, with its own services, prices and discounts for those months */
  const renewals = c => (c.quote && c.quote.renewals) || [];
  const renewLines = c => renewals(c).filter(r => r.status === 'accepted').flatMap(r => r.lines).filter((s, i, a) => !c.quote.lines.some(b => b.id === s.id) && a.findIndex(z => z.id === s.id) === i);
  const monthKey = (c, m) => { const x = ym(c, m); return x.y + '-' + pad(x.mo + 1); };
  // the month a fee belongs to ('YYYY-MM'): its task's month, its own month, or (one-off items) the month it was added
  const feeMonth = (c, f) => { if (!f) return ''; if (/^\d{4}-\d{2}$/.test(f.acc || '')) return f.acc; if (f.ldate) return String(f.ldate).slice(0, 7); const m = !c || f.kind === 'item' ? 0 : f.kind === 'task' ? (c.tasks.find(t => t.id === f.taskId) || {}).m : f.m; return m ? monthKey(c, m) : String(f.created || '').slice(0, 7); };
  // 'November 2026', 'October – November 2026' or 'September 2026, November 2026' for a set of 'YYYY-MM' keys
  const periodName = keys => { const k = [...new Set((keys || []).filter(x => /^\d{4}-\d{2}$/.test(x || '')))].sort(); if (!k.length) return ''; const nm = x => MONTHS[+x.slice(5) - 1] + ' ' + x.slice(0, 4), n = x => +x.slice(0, 4) * 12 + +x.slice(5);
    if (k.length === 1) return nm(k[0]); if (k.every((x, i) => !i || n(x) === n(k[i - 1]) + 1)) { const a = k[0], z = k[k.length - 1]; return (a.slice(0, 4) === z.slice(0, 4) ? MONTHS[+a.slice(5) - 1] : nm(a)) + ' – ' + nm(z); } return k.map(nm).join(', '); };
  const rnFrom = (c, r) => r.from || c.quote.months + 1;
  function pseudo(c, r) { return Object.assign({}, c, { quote: { no: r.no, date: r.date, status: r.status, version: r.version || 1, welcome: r.welcome || '', responses: r.responses || [], acceptedBy: r.acceptedBy, lines: r.lines, discounts: r.discounts || [], discount: 0, months: r.months, committed: r.months, renewed: true, start: monthKey(c, rnFrom(c, r)), renewal: true } }); }
  const adhocOf = (c, id) => c.adhoc.find(a => a.id === id);
  /* discounts: a fixed amount or a percentage, on the whole invoice or one service, one-off / every month / a range of months */
  function discounts(c) { const q = c.quote; if (Array.isArray(q.discounts)) return q.discounts; return q.discount > 0 ? [{ id: 'd0', label: '', type: 'amount', value: q.discount, scope: 'all', when: 'range', from: 2, to: q.months }] : []; }
  const discIn = (d, m, months) => d.when === 'every' ? m <= months : d.when === 'once' ? m === (+d.from || 1) : m >= (+d.from || 1) && m <= (+d.to || months);
  function discWhen(d, c) { const n = c.quote.months; return d.when === 'every' ? 'every month' : d.when === 'once' ? 'Month ' + (+d.from || 1) + ' only' : (+d.from || 1) === (+d.to || n) ? 'Month ' + (+d.from || 1) : 'Months ' + (+d.from || 1) + ' to ' + (+d.to || n); }
  function discLabel(d, c) { const s = d.scope !== 'all' && ql(c, d.scope); return (d.label || 'Discount' + (d.type === 'pct' ? ' ' + d.value + '%' : '')) + (s ? ' on ' + short(s) : '') + ' (' + discWhen(d, c) + ')'; }
  function cleanDiscounts(arr, months, ids) {
    return (Array.isArray(arr) ? arr : []).map(d => { const from = Math.min(months, Math.max(1, Math.floor(+d.from || 1))); return { id: String(d.id || ''), label: String(d.label || '').trim().slice(0, 80), type: d.type === 'pct' ? 'pct' : 'amount', value: d.type === 'pct' ? Math.min(100, Math.max(0, Number(d.value) || 0)) : Math.max(0, Math.floor(Number(d.value) || 0)), scope: ids.includes(d.scope) ? d.scope : 'all', when: ['once', 'every', 'range'].includes(d.when) ? d.when : 'range', from, to: Math.min(months, Math.max(from, Math.floor(+d.to || months))) }; }).filter(d => d.value > 0).slice(0, 10);
  }
  /* deposit: a % of the contract or a fixed amount, invoiced when the proposal is accepted and deducted from the first invoice (any remainder from the next) */
  /* type: pct (of the contract) | amount (fixed) | months (that many months of fees, like a security deposit)
     use: first (deducted from the first invoice, then the next) | last (covers the final invoices) */
  function cleanDeposit(d) {
    d = d || {}; const type = ['pct', 'amount', 'months'].includes(d.type) ? d.type : '';
    const value = type === 'pct' ? Math.min(100, Math.max(0, Number(d.value) || 0)) : type === 'months' ? Math.min(12, Math.max(0, Math.floor(Number(d.value) || 0))) : Math.max(0, Math.floor(Number(d.value) || 0));
    return type && value > 0 ? { type, value, use: d.use === 'last' ? 'last' : 'first' } : null;
  }
  const rawTotal = (c, m) => Math.max(0, invLines(c, m, true).reduce((a, l) => a + l.amount, 0));
  const depOrder = (c, d) => { const ms = Array.from({ length: c.quote.months }, (_, i) => i + 1); return d.use === 'last' ? ms.reverse() : ms; };
  function depositAmt(c) {
    const d = cleanDeposit(c.quote.deposit); if (!d || c.quote.renewal) return 0;
    if (d.type === 'amount') return d.value;
    if (d.type === 'months') return depOrder(c, d).slice(0, Math.min(d.value, c.quote.months)).reduce((a, m) => a + Math.max(0, invLines(c, m, true).filter(l => !(l.s && l.s.billing === 'once')).reduce((x, l) => x + l.amount, 0)), 0);
    let base = 0; for (let m = 1; m <= c.quote.months; m++) base += rawTotal(c, m); return Math.round(base * d.value / 100);
  }
  const depositInv = c => (c.adhoc || []).find(a => a.deposit);
  /* the security deposit's balance: paid amount less what has been used for invoices or refunded */
  const depBalance = c => { const di = depositInv(c); return di && di.status === 'paid' ? di.amount - (di.uses || []).reduce((a, u) => a + u.amount, 0) : 0; };
  const depSecurity = c => { const d = cleanDeposit(c.quote.deposit); return !!d && d.use === 'last'; };
  function depositCut(c, m) { const dep = depositAmt(c); if (!dep || depSecurity(c)) return 0; let left = dep; for (const k of depOrder(c, cleanDeposit(c.quote.deposit))) { const cut = Math.min(left, rawTotal(c, k)); if (k === m) return cut; left -= cut; } return 0; }
  const depLabel = d => (d.type === 'pct' ? d.value + '% of the contract' : d.type === 'months' ? d.value + ' month' + (d.value === 1 ? '' : 's') + ' of fees' : 'fixed amount') + (d.use === 'last' ? ', held as a security deposit' : ', deducted from your first invoice');
  const depUse = (c) => { const d = cleanDeposit(c.quote.deposit); if (!d) return ''; if (d.use === 'last') return 'Held as a security deposit. It can be put towards an invoice, usually the final month, or refunded, as set out in the terms.'; const ms = depOrder(c, d).filter(m => depositCut(c, m) > 0).sort((a, b) => a - b); if (!ms.length) return ''; const cover = ms.filter(m => depositCut(c, m) >= rawTotal(c, m)); return (d.use === 'last' ? 'Held as a security deposit and used for ' : 'Deducted from ') + (ms.length === 1 ? (d.use === 'last' ? 'your last invoice, ' : 'your first invoice, ') + mName(c, ms[0]) : 'your invoices for ' + mName(c, ms[0]) + ' to ' + mName(c, ms[ms.length - 1])) + (d.use === 'last' && cover.length === ms.length ? ', so nothing more is due for ' + (ms.length === 1 ? 'that month' : 'those months') : '') + '.'; };
  const contractTotal = c => { let t = depSecurity(c) ? 0 : depositAmt(c); for (let m = 1; m <= c.quote.months; m++) t += invTotal(c, m); return t; };
  function invLines(c, m, raw) {
    const rr = renewals(c).find(r => r.status === 'accepted' && m >= r.from && m <= r.to);
    if (rr) return invLines(pseudo(c, rr), m - rr.from + 1);
    const out = [];
    c.quote.lines.forEach(s => { if (s.billing === 'monthly' || m === 1) out.push({ s, name: s.name, amount: s.price }); });
    discounts(c).forEach(d => {
      if (!discIn(d, m, c.quote.months)) return;
      const base = d.scope === 'all' ? out.filter(l => l.s).reduce((a, l) => a + l.amount, 0) : (out.find(l => l.s && l.s.id === d.scope) || {}).amount || 0;
      const amt = Math.min(base, d.type === 'pct' ? Math.round(base * d.value / 100) : +d.value || 0);
      if (amt > 0) out.push({ name: discLabel(d, c), amount: -amt, disc: d.id });
    });
    if (!raw) { const cut = depositCut(c, m), di = depositInv(c); if (cut > 0) out.push({ name: (cleanDeposit(c.quote.deposit).use === 'last' ? 'Covered by security deposit' : 'Less deposit') + (di ? ' (invoice ' + di.no + ')' : ''), amount: -cut, dep: true }); }
    return out;
  }
  /* months grouped by what is billed: "Month 1: $1,180", "Months 2 to 6: $680 a month" */
  function schedule(c) { const g = []; for (let m = 1; m <= c.quote.months; m++) { const t = invTotal(c, m), last = g[g.length - 1]; if (last && last.total === t && m > 1 && last.from > 1) last.to = m; else g.push({ from: m, to: m, total: t }); } return g; }
  const invTotal = (c, m) => invLines(c, m).reduce((a, l) => a + l.amount, 0);
  const inv = (c, m) => c.invoices.find(i => i.m === m);
  const invLocked = (c, m) => m > c.quote.committed && !c.quote.renewed;
  const freeWs = s => !!s && (s.billing === 'general' || s.billing === 'prep');
  /* contracts paid upfront in part (say 50% now, 50% at the end) can open every committed month once the first payment is in */
  const firstPaid = c => { const di = depositInv(c), i1 = c.invoices.find(i => i.m === 1); return !!((di && di.status === 'paid') || (i1 && i1.status === 'paid')); };
  /* paying one month also opens the month after it, for the pre-planning work */
  const paidOrCovered = (c, m) => { const i = c.invoices.find(z => z.m === m); return !!i && (i.status === 'paid' || covered(c, m)); };
  const aheadOpen = (c, m) => m > 1 && !invLocked(c, m) && c.invoices.some(z => z.m === m) && paidOrCovered(c, m - 1);
  /* No payment locks: once the proposal is accepted, every month of the contract and every added service is open, paid or not.
     Months after the committed term stay closed until both parties confirm them (a renewal). */
  const accepted = c => c.quote.status === 'accepted' || !!c.oneoff;
  const monthOpen = (c, m) => accepted(c) && m >= 1 && m <= c.quote.months && !invLocked(c, m);
  const allOpen = (c, t) => !!c.quote.unlockAll && !t.adhoc && t.m >= 1 && t.m <= c.quote.committed && firstPaid(c);
  const taskOpen = (c, t) => { if (t.svc === 'general') return true; if (accepted(c)) return t.svc === 'prep' || !!t.adhoc || !invLocked(c, t.m); return t.svc === 'prep' && c.prep === 'open'; };
  /* a month fully covered by a paid deposit counts as paid */
  const covered = (c, m) => { const di = depositInv(c); return !!di && di.status === 'paid' && depositCut(c, m) > 0 && invTotal(c, m) <= 0; };
  /* a quotation the client can see in the portal before any work opens */
  const shared = c => ['sent', 'accepted', 'declined', 'changes'].includes(c.quote.status);
  const hasAccess = c => c.quote.status === 'accepted' || c.prep === 'open' || c.invoices.some(i => i.status === 'paid') || c.adhoc.some(a => a.status === 'paid' && !a.ads);
  const newTask = (id, svc, m, def, adhoc) => { const t = { id, svc, m, adhoc: adhoc || '', title: def[0], owner: def[1], approve: !!def[2], status: def[1] === 'client' ? 'cdraft' : 'todo', rounds: 0, assignee: '', desc: '', due: '', comments: [], files: [], history: [] }; const st = toStages(def[3]); if (st.length) { t.stages = st; t.stage = 0; t.owner = 'gioia'; t.approve = st.some(x => x.kind === 'approve'); syncStage(t); } return t; };
  const staged = t => !!(t.stages && t.stages.length);
  /* step workflows: one task, several steps that pass between the team and the client */
  const STEP_STATUS = { draft: 'cdraft', review: 'creview', approve: 'awaiting' };
  const STEP_PREFIX = [[/^client\s+approves?\s*:/i, 'client', 'approve'], [/^client\s+reviews?\s*:/i, 'client', 'review'], [/^client\s*:/i, 'client', 'draft'], [/^team\s*:/i, 'gioia', 'work']];
  /* "Jo: Draft the article" assigns a team step to Jo, matching a team member's full or first name */
  const findMember = (team, name) => { const n = String(name || '').trim().toLowerCase(); if (!n) return null; return (team || []).find(m => m.name.toLowerCase() === n) || (team || []).find(m => m.name.toLowerCase().split(' ')[0] === n) || null; };
  function parseSteps(text, team) {
    return String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      for (const [re, owner, kind] of STEP_PREFIX) if (re.test(l)) return [l.replace(re, '').trim(), owner, kind];
      const mm = /^([^:]{1,40}):\s*(.+)$/.exec(l), who = mm && findMember(team, mm[1]);
      return who ? [mm[2].trim(), 'gioia', 'work', who.id] : [l, 'gioia', 'work'];
    }).filter(x => x[0]).slice(0, 20);
  }
  const stepsText = (steps, team) => (steps || []).map(x => Array.isArray(x) ? x : [x.title, x.owner, x.kind, x.assignee]).map(([t, o, k, a]) => { const who = a && (team || []).find(m => m.id === a); return (o === 'client' ? (k === 'approve' ? 'Client approves: ' : k === 'review' ? 'Client reviews: ' : 'Client: ') : who ? who.name + ': ' : 'Team: ') + t; }).join('\n');
  function toStages(raw, team) { const arr = typeof raw === 'string' ? parseSteps(raw, team) : Array.isArray(raw) ? raw : []; return arr.map(x => Array.isArray(x) ? { title: String(x[0] || '').slice(0, 160), owner: x[1] === 'client' ? 'client' : 'gioia', kind: x[1] === 'client' ? stepKind(['draft', 'review', 'approve'].includes(x[2]) ? x[2] : 'draft', x[0]) : 'work', assignee: x[1] === 'client' ? '' : (x[3] || ''), due: '', done: false } : x).filter(x => x && x.title).slice(0, 20); }
  const stageMine = (t, id) => staged(t) && t.stages.some(s => !s.done && s.assignee === id);
    const curStage = t => staged(t) && t.stage < t.stages.length ? t.stages[t.stage] : null;
  // "Client: review the draft" or "Client: approve the final version" written as a plain Client step is a review or approval step
  function stepKind(kind, title) { if (kind !== 'draft') return kind; const s = String(title || ''); return /approv/i.test(s) ? 'approve' : /\b(review|check)/i.test(s) ? 'review' : 'draft'; }
  function syncStage(t) { if (!staged(t)) return; if (t.stage >= t.stages.length) { t.stage = t.stages.length; t.status = 'done'; return; } const s = t.stages[t.stage]; if (s.owner === 'client') t.status = STEP_STATUS[s.kind] || 'cdraft'; else if (!['progress', 'changes'].includes(t.status)) t.status = 'todo'; }
  function normalizeClient(c) { if (c.quote && c.quote.discount > 0 && !Array.isArray(c.quote.discounts)) { c.quote.discounts = discounts(c); c.quote.discount = 0; } c.adhoc = c.adhoc || []; c.expenses = c.expenses || []; c.extra = c.extra || []; c.files = c.files || []; (c.tasks || []).forEach(t => { (t.comments || []).forEach((m, i) => { if (!m.id) m.id = t.id + '-m' + i; }); t.desc = t.desc || ''; t.due = t.due || ''; t.history = t.history || []; t.comments = t.comments || []; t.files = t.files || []; if (t.owner === 'client' && t.status === 'todo') t.status = 'cdraft'; }); return c; }
  function taskFromDef(c, id, s, m, def) {
    const t = newTask(id, s.id, m, def), o = def[4] || {};
    // set-up from the New project form: who does it, which day of the month it is due, and the fee for doing it
    if (o.assignee && t.owner === 'gioia') { t.assignee = o.assignee; if (o.fee > 0) t.feeDraft = { member: o.assignee, amount: o.fee }; }
    if (o.dueDay) { const x = ym(c, m), last = new Date(x.y, x.mo + 1, 0).getDate(); t.due = x.y + '-' + pad(x.mo + 1) + '-' + pad(Math.min(last, Math.max(1, +o.dueDay))); }
    return t;
  }
  function buildTasks(c) {
    let n = 0; const out = [];
    c.quote.lines.forEach(s => {
      const months = s.billing === 'once' ? [1] : Array.from({ length: c.quote.months }, (_, i) => i + 1);
      months.forEach(m => s.tasks.forEach(def => out.push(taskFromDef(c, c.id + '-t' + (++n), s, m, def))));
    });
    return out;
  }
  const invNo = (fmt, quoteNo, n) => String(fmt || '{quote}-{nn}').replace(/\{quote\}/g, quoteNo).replace(/\{nn\}/g, pad(n)).replace(/\{n\}/g, n);
  function acceptQuote(c, fmt) {
    c.quote.status = 'accepted';
    c.invoices = Array.from({ length: c.quote.months }, (_, i) => ({ m: i + 1, no: invNo(fmt, c.quote.no, i + 1), status: 'pending' }));
    c.tasks = buildTasks(c);
    const dep = depositAmt(c); c.adhoc = (c.adhoc || []).filter(a => !(a.deposit && a.status !== 'paid'));
    if (dep > 0 && !depositInv(c)) c.adhoc.unshift({ id: c.id + '-dep', no: c.quote.no + '-D', name: 'Deposit for ' + (c.name || 'proposal ' + c.quote.no) + ' (' + depLabel(cleanDeposit(c.quote.deposit)) + ')', amount: dep, status: 'pending', date: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), s: null, deposit: true });
  }
  /* the furthest step the team may move a task to: never past a client step the client has not done */
  const stepGate = t => { if (!staged(t)) return 0; const from = Math.min(t.stage || 0, t.stages.length); for (let i = from; i < t.stages.length; i++) if (t.stages[i].owner === 'client' && !t.stages[i].done) return i; return t.stages.length; };
  /* only the client approves: the team can't mark approval-needing work approved or completed before they do */
  const needsApproval = t => !staged(t) && t.owner !== 'client' && !!t.approve && t.status !== 'approved' && t.status !== 'done';
  const statusOptions = t => staged(t) ? (curStage(t) && curStage(t).owner === 'gioia' ? ['todo', 'progress'] : curStage(t) ? ['cdraft', 'creview', 'awaiting'] : [t.status]) : t.owner === 'client' ? ['cdraft', 'submitted', 'done'] : t.approve ? ['todo', 'progress', 'cdraft', 'creview', 'awaiting', 'changes', 'approved', 'done'] : ['todo', 'progress', 'cdraft', 'creview', 'done'];
  const STATUS = { pending: 'Pending', sent: 'Sent', paid: 'Paid', accepted: 'Accepted', cancelled: 'Cancelled', declined: 'Declined', void: 'Void', locked: 'Awaiting renewal', todo: 'Pending action', progress: 'In progress', cdraft: 'Pending client draft', creview: 'Pending client review', awaiting: 'Awaiting client approval', partial: 'Partially paid', changes: 'Changes requested', approved: 'Approved by client', submitted: 'Sent by client', done: 'Completed' };
  /* team fees, paid for work done whether or not the client has paid:
     month: a monthly sum for a service, "all" = earned when all their tasks that month are completed, "prorata" = earned per completed task
     task: one task, or one step of a task, earned when it is completed
     item: one-off work, earned straight away */
  const feeSvc = (c, f) => f.svc ? ql(c, f.svc) : null;
  function feeTasks(c, f) {
    if (!c) return [];
    if (f.kind === 'task') { const t = c.tasks.find(x => x.id === f.taskId); return t ? [t] : []; }
    if (f.kind === 'item') return [];
    // a monthly fee for the project as a whole: the person's tasks that month across every service
    if (f.proj) { const all = c.tasks.filter(t => t.m === f.m && t.m >= 1 && !['general', 'prep'].includes(t.svc)), mine = all.filter(t => t.assignee === f.member || (t.stages || []).some(x => x.assignee === f.member)); return mine.length ? mine : all; }
    const s = feeSvc(c, f); if (!s) return [];
    const m = s.adhoc || freeWs(s) ? 0 : s.billing === 'monthly' ? f.m : 1, all = c.tasks.filter(t => t.svc === s.id && t.m === m);
    const mine = all.filter(t => t.assignee === f.member || (t.stages || []).some(x => x.assignee === f.member));
    return mine.length ? mine : all;
  }
  // the client invoice a fee follows when it is paid "as invoiced": that month's invoice, or the ad hoc invoice of an added service
  function feeInv(c, f) { if (!c) return null; const s = feeSvc(c, f); if (s && s.adhoc) return adhocOf(c, s.adhoc); return inv(c, f.proj || (s && s.billing === 'monthly') ? f.m : 1); }
  function feeEarned(c, f) {
    if (f.kind === 'item') { if (f.qi && f.rule === 'inv') { const a = c && adhocOf(c, f.qi); return a && a.status === 'paid' ? f.amount : 0; } return f.amount; }
    if (f.kind === 'task') { const t = c && c.tasks.find(x => x.id === f.taskId); if (!t) return 0; if (f.stage !== null && f.stage !== undefined && f.stage !== '') { const st = (t.stages || [])[f.stage]; return st && st.done ? f.amount : 0; } return t.status === 'done' ? f.amount : 0; }
    if (f.rule === 'inv') { const i = feeInv(c, f); return i && (i.status === 'paid' || (i.m && covered(c, i.m))) ? f.amount : 0; }
    const ts = feeTasks(c, f); if (!ts.length) return 0; const d = ts.filter(t => t.status === 'done').length;
    return f.rule === 'all' ? (d === ts.length ? f.amount : 0) : Math.round(f.amount * d / ts.length);
  }
  const feeOwed = (c, f) => Math.max(0, feeEarned(c, f) - (f.paid || 0));
  const feeState = (c, f) => (f.paid || 0) >= f.amount ? 'paid' : feeOwed(c, f) > 0 ? 'owed' : 'upcoming';
  /* what a task is worth to the client: the service's price for that month, split evenly, unless an admin set the value */
  function taskValue(c, t) {
    if (t.value !== undefined && t.value !== null && t.value !== '') return Number(t.value) || 0;
    const s = ql(c, t.svc); if (!s || freeWs(s)) return 0;
    const sib = c.tasks.filter(x => x.svc === t.svc && x.m === t.m), set = sib.filter(x => x.value !== undefined && x.value !== null && x.value !== '');
    const rest = Math.max(0, feeBase(c, s) - set.reduce((a, x) => a + (Number(x.value) || 0), 0)), n = sib.length - set.length;
    return n ? Math.round(rest / n) : 0;
  }
  /* a service's value for one month and how much of it is already given to the team as fees; skip = a fee id to leave out (the one being edited) */
  function svcBudget(c, fees, svcId, m, skip) {
    const s = ql(c, svcId); if (!s || freeWs(s)) return null;
    const tids = c.tasks.filter(t => t.svc === svcId && t.m === m).map(t => t.id);
    const list = fees.filter(f => f.cid === c.id && f.id !== skip && (((f.kind === 'month' || !f.kind) && f.svc === svcId && (s.billing !== 'monthly' || s.adhoc || f.m === m)) || (f.kind === 'task' && tids.includes(f.taskId))));
    const value = feeBase(c, s), assigned = list.reduce((x, f) => x + (Number(f.amount) || 0), 0);
    return { s, m, value, list, assigned, balance: value - assigned, tasks: tids.length };
  }
  function taskCost(c, fees, t) {
    const out = { own: [], share: [] };
    fees.filter(f => f.cid === c.id).forEach(f => {
      if (f.kind === 'task' && f.taskId === t.id) out.own.push({ f, amount: f.amount });
      else if (f.kind === 'month' || !f.kind) { const ts = feeTasks(c, f); if (ts.some(x => x.id === t.id)) out.share.push({ f, amount: Math.round(f.amount / ts.length) }); }
    });
    out.total = [...out.own, ...out.share].reduce((a, x) => a + x.amount, 0); return out;
  }
  const feeBase = (c, s) => !s ? 0 : s.adhoc ? ((adhocOf(c, s.adhoc) || {}).amount || s.price) : s.price;
  /* brands: a client account can have brands (e.g. SkinLab, TrichoLab). Each deliverable, task and KOM item belongs to one brand or is shared;
     each client person looks after some brands. An item's brand: the task's own, then the deliverable's set brand, then a name match. */
  const bk = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function brandIn(c, text) { const t = bk(text); if (!t) return ''; for (const b of (c.brands || [])) { const k = bk(b); if (!k) continue; if (t.includes(k)) return b; if (k.length >= 6) for (let i = 1; i < k.length; i++) if (t.includes(k.slice(0, i) + k.slice(i + 1))) return b; } return ''; }
  const brandOk = (c, b) => (c.brands || []).includes(b);
  function svcBrand(c, id) { if (!(c.brands || []).length || !id) return ''; const set = (c.svcBrand || {})[id]; if (set === '-') return ''; if (set && brandOk(c, set)) return set; const s = ql(c, id) || (c.komBrands || []).find(z => z.id === id); return s ? brandIn(c, s.name) : ''; }
  function taskBrand(c, t) { if (!(c.brands || []).length || !t) return ''; if (t.brand === '-') return ''; if (t.brand && brandOk(c, t.brand)) return t.brand; const set = (c.svcBrand || {})[t.svc]; if (set === '-') return ''; if (set && brandOk(c, set)) return set; return brandIn(c, t.title) || svcBrand(c, t.svc); }
  // the client's people: the main contact and everyone else who signs in
  const cPeople = c => (c.email ? [{ email: String(c.email).toLowerCase(), name: c.contact || c.company, brands: (c.looks || []).filter(b => brandOk(c, b)), brandMail: c.brandMail !== false, mail: true, main: true }] : []).concat((c.contacts || []).filter(z => z.email).map(z => ({ email: String(z.email).toLowerCase(), name: z.name || z.email, brands: (z.brands || []).filter(b => brandOk(c, b)), brandMail: z.brandMail !== false, mail: z.mail !== false })));
  // the people who look after a brand and get its emails (falls back to everyone who looks after it)
  function brandOwners(c, b) { if (!b) return []; const all = cPeople(c).filter(z => z.brands.includes(b)), m = all.filter(z => z.brandMail); return m.length ? m : all; }
  // is this item one of this person's? Shared items and people with no brands set see everything as theirs
  function isMine(c, email, b) { if (!b) return true; const z = cPeople(c).find(y => y.email === String(email || '').toLowerCase()); return !z || !z.brands.length || z.brands.includes(b); }
  // KOM visit rules per brand (Campaign rules): how many visits each KOM gets, and whether only her first needs the on-site manager
  function kVisitRule(c, svc) { const k = (c && c.kom) || {}, b = (k.brands || {})[svc] || {}; const n = b.visits !== undefined && b.visits !== null && b.visits !== '' ? +b.visits : +(k.visits || 0); return { visits: n > 0 ? Math.floor(n) : 0, mgrFirst: b.mgrFirst !== undefined ? !!b.mgrFirst : !!k.mgrFirst }; }
  // the visits a KOM has used for a brand: booked or done (not cancelled, not a no-show); a set of times offered together counts once
  function kVisitsUsed(c, kid, svc, skip) { const sk = new Set(skip || []), seen = new Set(); return ((c && c.events) || []).filter(e => e.kid === kid && e.svc === svc && ['confirmed', 'done'].includes(e.status) && !e.noshow && !sk.has(e.id) && !(e.gid && (sk.has(e.gid) || seen.has(e.gid) || !seen.add(e.gid)))).length; }
  return { kVisitRule, kVisitsUsed, brandIn, svcBrand, taskBrand, cPeople, brandOwners, isMine, feeMonth, periodName, feeInv, monthOpen, depositCut, depBalance, depSecurity, covered, depUse, depLabel, cleanDeposit, depositAmt, depositInv, contractTotal, MONTHS, pad, clone, money, short, ym, mName, due, ql, adhocOf, invLines, invTotal, inv, invLocked, taskOpen, hasAccess, newTask, buildTasks, acceptQuote, statusOptions, stepGate, needsApproval, STATUS, fkey: f => f.drive || (f.url + '|' + f.at), freeWs, shared, invNo, renewals, renewLines, pseudo, monthKey, rnFrom, taskFromDef, discounts, discLabel, discWhen, cleanDiscounts, schedule, findMember, stageMine, feeSvc, feeTasks, feeEarned, feeOwed, feeState, feeBase, taskValue, svcBudget, taskCost, parseSteps, stepsText, toStages, staged, curStage, syncStage, stepKind, normalizeClient };
});
