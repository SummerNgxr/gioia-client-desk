'use strict';
/* Client Desk front end. The server enforces every rule and permission; this file draws what the server sends. */
const { MONTHS, money, short, ym, mName, due, ql, adhocOf, invLines, invTotal, inv, invLocked, taskOpen, hasAccess, statusOptions, STATUS, clone } = L;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
// dates are Singapore days (UTC+8), the same as the server, so the new day/month starts at midnight SG time, not 8am
const sgDay = (d = new Date()) => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
const TODAY = sgDay();
const dshort = iso => { if (!iso) return ''; const d = new Date(iso + 'T00:00'); return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); };
const dlong = iso => { if (!iso) return ''; const d = new Date(iso + 'T00:00'); return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
const stamp = () => new Date().toLocaleString('en-SG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const lastDay = (c, m) => { const x = ym(c, m); const d = new Date(x.y, x.mo + 1, 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* ---------- icons ---------- */
const P = {
  swap: '<path d="M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4"/>',
  clip: '<path d="M21 11.5 12.6 20a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15.6 7.4"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Z"/><path d="M16 14.5h.01"/>',
  leaf: '<path d="M20 4C10 4 4 9 4 16c0 1.5.3 2.8.8 4"/><path d="M20 4c0 9-5 15-12 15-1.2 0-2.3-.2-3.2-.5"/><path d="M4.8 20C8 15 12 11 17 8"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 13.6c2.7.2 5 2 5 5"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.8 3.1-6.3 7-6.3s7 2.5 7 6.3"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
  note: '<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/><path d="M8 8h8M8 11h5"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 6.1l1.7 1.7M18.1 16.2l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.2 17.9l1.7-1.7M18.1 7.8l1.7-1.7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m9 6 6 6-6 6"/>', chevd: '<path d="m6 9 6 6 6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  board: '<rect x="4" y="4" width="5" height="16" rx="1.5"/><rect x="11" y="4" width="5" height="11" rx="1.5"/><rect x="18" y="4" width="2.5" height="7" rx="1"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  chat: '<path d="M5 18 4 21l3.5-1.5A8 8 0 1 0 5 18z"/>',
  send: '<path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4z"/>',
  home: '<path d="m4 11 8-7 8 7"/><path d="M6 10v10h12V10"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  out: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>',
  chart: '<path d="M5 20v-7M10 20V8M15 20v-5M20 20V5"/>',
  circle: '<circle cx="12" cy="12" r="7.5"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><path d="M12 17h.01"/>',
  refresh: '<path d="M19.5 9A8 8 0 0 0 5 7.5"/><path d="M4.5 4v4h4"/><path d="M4.5 15A8 8 0 0 0 19 16.5"/><path d="M19.5 20v-4h-4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M4 20h16"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1v-7.5z"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="2.6"/><path d="M3 7v4c0 1.4 2.7 2.6 6 2.6s6-1.2 6-2.6V7"/><path d="M3 11v4c0 1.4 2.7 2.6 6 2.6 1 0 1.9-.1 2.7-.3"/><ellipse cx="16" cy="14" rx="5" ry="2.2"/><path d="M11 14v3.5c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2V14"/>',
  hourglass: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9"/><path d="M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',
  megaphone: '<path d="M4 10v4h3l8 5V5l-8 5z"/><path d="M18 9.5a3.5 3.5 0 0 1 0 5M7 14l1.5 5h2.5l-1-5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12l2 2 4-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="1.5"/><path d="M7 14h10v7H7z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  ul: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>'
};
const logoImg = (tone, h) => '<img class="brandlogo" src="' + LOGO[tone] + '" alt="' + esc(S.brand.mark) + '" style="height:' + h + 'px">';
const I = (k, cls) => '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + P[k] + '</svg>';

/* ---------- statuses ---------- */
STATUS.progress = 'In progress'; STATUS.todo = 'Pending action'; STATUS.done = 'Completed';
const statusOpts = t => L.statusOptions(t).filter(k => !(S.role !== 'client' && L.needsApproval(t) && ['approved', 'done'].includes(k)) || k === t.status);
const staged = t => L.staged(t), curStage = t => L.curStage(t);
const GROUPS = [['todo', 'Pending action', ['todo'], 'circle'], ['progress', 'In progress', ['progress', 'changes', 'submitted'], 'refresh'], ['client', 'Pending client', ['cdraft', 'creview'], 'user'], ['others', 'With someone else', [], 'users'], ['awaiting', 'Awaiting approval', ['awaiting'], 'clock'], ['approved', 'Approved', ['approved'], 'tick'], ['done', 'Completed', ['done'], 'tick']];
const groupOf = st => GROUPS.find(g => g[2].includes(st))[0];
/* the client's own wording: they are the client, so "pending client" reads as "your turn" */
// for a client person, a task of another person's brand is not her turn (it shows whose it is instead)
const notMine = t => S.role === 'client' && !!S.clients.length && (c => c && c.tasks.includes(t) && !ownT(c, t))(cAll().find(c => c.tasks.includes(t)));
const yourTurn = t => !notMine(t) && t.status !== 'done' && (staged(t) ? (curStage(t) || {}).owner === 'client' : ['cdraft', 'creview'].includes(t.status) || (t.owner === 'client' && ['todo', 'progress'].includes(t.status)));
const CSTATUS = { todo: 'Not started', progress: 'In progress', cdraft: 'My task', creview: 'My task: review', awaiting: 'Ready for approval', changes: 'Making your changes', approved: 'Approved', submitted: 'Received by Gioia', done: 'Completed' };
const cLabel = t => S.role !== 'client' ? '' : notMine(t) && t.status !== 'done' && (['cdraft', 'creview'].includes(t.status) || (staged(t) && (curStage(t) || {}).owner === 'client')) ? 'For ' + (c => cWho(c, tB(c, t)))(cAll().find(c => c.tasks.includes(t))) : t.status === 'awaiting' ? CSTATUS.awaiting : yourTurn(t) ? (CSTATUS[t.status] && t.status.startsWith('c') ? CSTATUS[t.status] : 'My task') : CSTATUS[t.status] || '';
const CORDER = ['client', 'awaiting', 'others', 'todo', 'progress', 'approved', 'done'], cRank = t => S.role === 'client' ? CORDER.indexOf(tGroup(t)) : 0;
const tGroup = t => S.role === 'client' && yourTurn(t) && t.status !== 'awaiting' ? 'client' : S.role === 'client' && notMine(t) && t.status !== 'done' && (groupOf(t.status) === 'client' || (staged(t) && (curStage(t) || {}).owner === 'client')) ? 'others' : groupOf(t.status);
const CGROUPS = { todo: 'Not started', progress: 'In progress', client: 'My tasks', others: 'For others', awaiting: 'Ready for approval', approved: 'Approved', done: 'Completed' };
const SICON = { cdraft: 'doc', creview: 'user', todo: 'circle', progress: 'refresh', changes: 'refresh', submitted: 'upload', awaiting: 'clock', approved: 'tick', done: 'tick' };
const SVCI = { web: 'monitor', articles: 'doc', social: 'image', ads: 'chart' };
const svcIcon = sid => SVCI[String(sid).split('-x')[0]] || 'check';
function nextStep(t) {
  if (t.status === 'done') return null;
  if (staged(t)) { const s = curStage(t); if (!s) return null; return [(s.owner === 'client' ? 'Client' : 'Team') + ': ' + s.title, 'Step ' + (t.stage + 1) + ' of ' + t.stages.length + (s.kind === 'approve' ? ', needs approval' : '')]; }
  if (t.owner === 'client') return t.status === 'submitted' ? ['Team to mark as received', 'Once the team has what they need'] : ['Client to send', 'Waiting on client'];
  if (t.status === 'awaiting') return ['Client to review', 'The client approves or requests changes'];
  if (t.status === 'approved') return ['Team to mark task completed', 'Once all updates are finalised'];
  if (t.status === 'cdraft' || t.status === 'creview') return ['Client to ' + (t.status === 'cdraft' ? 'send their draft' : 'review'), 'Waiting on client'];
  return t.approve ? ['Team to submit for client review', 'When the work is ready'] : ['Team to mark task completed', 'When the work is complete'];
}
/* ---------- data (filled from the server) ---------- */
const S = {
  role: 'admin', me: '', view: 'mytasks', cid: '', ctab: 'overview', ws: null, wm: 1, mode: 'list', ifilter: 'all', qtab: 'invoices', ptab: 'overview',
  drawer: null, modal: null, menu: null, q: '', toast: null, drag: null, nextQuote: 0, tid: null, back: null, confirm: null, mtg: '', mtq: '', mtClient: '', mtScope: 'me', mtMode: (() => { try { return localStorage.getItem('mtMode') || 'simple'; } catch (e) { return 'simple'; } })(), mtFilters: false, pws: '', ptg: '',
  wsOpen: [], billOpen: [], fOpen: [], fees: [], acq: '', acs: '', afq: '', afs: 'owed', init: false,
  brand: { mark: 'GIOIA' }, team: [], catalogue: [], clients: [], accounts: [], payouts: [], feed: [], showArchived: false, invFormat: '', templates: []
};
const acct = id => (S.allAccounts || S.accounts).find(a => a.id === id);
const cAll = () => S.allClients || S.clients; // includes the billing-only records behind quick invoices
const projectsOf = aid => S.clients.filter(c => c.aid === aid);
const pname = c => c ? (c.name || 'Project') : '';
const cname = c => c ? c.company + ' · ' + pname(c) : '';
const freeWs = s => L.freeWs(s);
const sm = n => money(n).replace('$', 'S$');
const svc = id => S.catalogue.find(s => s.id === id);
const client = () => cAll().find(c => c.id === S.cid) || S.clients[0];
const member = id => S.team.find(m => m.id === id);
const isVendor = m => false; // vendors are now ordinary team members
const vendorMe = () => S.role !== 'client' && !!(D && D.me && D.me.vendor);
const vlabel = m => esc(m.name) + (m.company && m.company !== m.name ? ' · ' + esc(m.company) : '');
/* one assignee list: the team first, then vendors */
function teamOpts(sel, adminTag, only) {
  const o = m => '<option value="' + m.id + '"' + (sel === m.id ? ' selected' : '') + '>' + vlabel(m) + (adminTag && m.admin ? ' (admin)' : '') + '</option>', t = S.team.filter(m => !isVendor(m)), v = S.team.filter(isVendor);
  if (only) return (only === 'vendor' ? v : t).map(o).join('') || '<option value="" disabled>' + (only === 'vendor' ? 'No vendors yet. Add them under Team.' : 'No team members') + '</option>';
  return v.length ? '<optgroup label="Team">' + t.map(o).join('') + '</optgroup><optgroup label="Vendors">' + v.map(o).join('') + '</optgroup>' : t.map(o).join('');
}
const viewer = () => S.role === 'client' ? 'client' : S.me;
const isAdmin = () => S.role === 'admin' && !!member(S.me) && !!member(S.me).admin;
const staff = () => S.role !== 'client';
const actor = () => S.role === 'client' ? 'Client' : (member(S.me) || {}).name || '';
const canRead = () => true;
// pictures sent inside an email (cid:…) are attachments the preview can't see: show the same picture from Settings
const mailPics = h => String(h || '').replace(/cid:payqr/g, (S.brand && S.brand.qr) || '');
const feedKey = e => (String(e.at || '') + '|' + String(e.text || '').slice(0, 60)).trim();
const unreadFor = e => !!D && e.by !== D.me.key && e.at > (D.seen || '') && !(D.read || []).includes(feedKey(e));
const fmtAt = v => { if (!v) return ''; if (/^\d{4}-\d{2}-\d{2}T/.test(v)) { const d = new Date(v); return d.toLocaleString('en-SG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return dshort(v); return esc(v); };

/* ---------- view helpers ---------- */
const TONE = { declined: 'crit', cancelled: 'lock', void: 'lock', owed: 'gold', upcoming: 'lock', cdraft: 'info', creview: 'info', pending: '', sent: 'info', paid: 'ok', partial: 'gold', accepted: 'ok', locked: 'lock', todo: '', progress: 'warn', awaiting: 'gold', changes: 'crit', approved: 'ok', submitted: 'info', done: 'ok' };
const pill = (k, label) => '<span class="pill ' + TONE[k] + '">' + (SICON[k] ? I(SICON[k], 'sm') : '') + (label || STATUS[k]) + '</span>';
const btn = (label, a, data, cls, dis) => '<button class="btn ' + (cls || '') + '" data-a="' + a + '" ' + Object.entries(data || {}).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + (dis ? ' disabled' : '') + '>' + label + '</button>';
const field = (id, label, v, type, req) => '<div class="field"><label for="' + id + '">' + label + (req ? ' <span class="req">*</span>' : '') + '</label>' + (type === 'area' ? '<textarea id="' + id + '">' + esc(v) + '</textarea>' : '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(v) + '">') + '</div>';
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
/* a company tile: its logo if one was uploaded, otherwise its initials */
const logoTile = (company, logo, style) => '<span class="tilelogo' + (logo ? ' haslogo' : '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + (logo ? '<img src="' + esc(logo) + '" alt="' + esc(company) + ' logo">' : esc(initials(company))) + '</span>';
const picImg = (src, name) => src ? '<img src="' + esc(src) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : esc(initials(name || '?'));
const avatar = (id, cls) => { const m = member(id); if (m && m.pic) return '<span class="av pic ' + (cls || '') + '" title="' + esc(m.name) + '">' + picImg(m.pic, m.name) + '</span>'; return '<span class="av ' + (cls || '') + '" title="' + esc(m ? m.name : 'Unassigned') + '">' + (m ? initials(m.name) : '–') + '</span>'; };
const dueHtml = t => t.due ? '<span class="due ' + (t.due < TODAY && t.status !== 'done' ? 'late' : '') + '">' + I('cal', 'sm') + 'Due ' + dshort(t.due) + '</span>' : '';
const fileKind = f => f.kind || (f.url ? 'lnk' : /\.pdf$/i.test(f.name) ? 'pdf' : /\.(png|jpe?g|gif|webp|fig|svg)$/i.test(f.name) ? 'img' : 'doc');
const canDelFile = f => isAdmin() || (S.role === 'client' ? f.by === 'Client' : f.by === (member(S.me) || {}).name);
const fileOwner = f => cAll().find(c => c.files.some(x => L.fkey(x) === L.fkey(f)));
const fileRow = f => { const k = fileKind(f); return '<div class="file"><span class="ft ' + k + '">' + (k === 'lnk' ? I('link', 'sm') : k.toUpperCase()) + '</span><div><b>' + (f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.name) + '</a>' : esc(f.name)) + '</b><span class="small muted">' + (f.size ? esc(f.size) + ' · ' : '') + esc(f.by) + ' · ' + fmtAt(f.at) + '</span></div>' + (f.drive ? '<a class="dl" href="' + esc(f.url) + '?dl=1" aria-label="Download">' + I('download', 'sm') + '</a>' : f.url ? '<a class="dl" href="' + esc(f.url) + '" target="_blank" rel="noopener" aria-label="Open link">' + I('ext', 'sm') + '</a>' : '<button class="dl" data-a="noop" aria-label="Download">' + I('download', 'sm') + '</button>') + (canDelFile(f) && fileOwner(f) ? '<button class="dl fdel" data-a="file-del-open" data-k="' + esc(L.fkey(f)) + '" data-cid="' + fileOwner(f).id + '" aria-label="Delete ' + esc(f.name) + '" title="Delete">' + I('x', 'sm') + '</button>' : '') + '</div>'; };
const amountsVisible = () => isAdmin() || S.role === 'client';
function wsList(c) { const all = [...c.extra.filter(s => s.billing === 'prep'), ...c.quote.lines, ...L.renewLines(c), ...c.extra.filter(s => s.billing !== 'prep')]; return vendorMe() ? all.filter(s => c.tasks.some(t => t.svc === s.id)) : all; }
function wsTasks(c, sid, m) { return c.tasks.filter(t => t.svc === sid && t.m === m); }
function wsMonth(c, s) { return s.adhoc || freeWs(s) ? 0 : s.billing === 'monthly' ? Math.min(S.wm, c.quote.months) : 1; }
function wsInvoice(c, s, m) { return freeWs(s) ? null : s.adhoc ? adhocOf(c, s.adhoc) : inv(c, m); }
const wsOpenFor = (c, s, m) => s.billing === 'general' || (s.billing === 'prep' ? c.prep === 'open' : s.adhoc ? (wsInvoice(c, s, m) || {}).status === 'paid' : L.monthOpen(c, m));
// the month of the project that today falls in (first month before it starts, last month after it ends)
function currentMonth(c) { const n = Math.max(1, (c.quote && c.quote.months) || 1); if (!c.quote || !c.quote.start) return 1; const [y, mo] = c.quote.start.split('-').map(Number), [ty, tm] = TODAY.split('-').map(Number), k = (ty - y) * 12 + (tm - mo) + 1; return Math.min(Math.max(1, k), n); }
const needsTeam = t => ['changes', 'approved', 'submitted'].includes(t.status);
const canSee = (c, t) => taskOpen(c, t);
const needsClient = t => ['cdraft', 'creview', 'awaiting'].includes(t.status);

/* ---------- task card and board ---------- */
const COLS = GROUPS;
function tags(t) {
  const out = [];
  if (staged(t) && t.stage < t.stages.length) { const st = curStage(t); out.push('<span class="chip' + (st.owner === 'client' ? ' client' : '') + '">Step ' + (t.stage + 1) + ' of ' + t.stages.length + ' · ' + (st.owner === 'client' ? 'Client' : 'Team') + '</span>'); }
  if (t.owner === 'client') out.push('<span class="chip client">Client to send</span>');
  if (t.status === 'changes') out.push(pill('changes'));
  if (t.status === 'submitted') out.push(pill('submitted', 'Received from client'));
  if (t.status === 'progress') out.push(pill('progress'));
  if (t.approve && t.rounds) out.push('<span class="chip">Revision ' + t.rounds + ' of 2</span>');
  if (t.files.length) out.push('<span class="chip">' + I('link', 'sm') + t.files.length + '</span>');
  return out.length ? '<div class="tags">' + out.join('') + '</div>' : '';
}
function card(t) {
  const m = member(t.assignee);
  return '<div class="tcard k-' + t.status + '" data-a="task" data-id="' + t.id + '"' + (staff() ? ' draggable="true" data-drag="' + t.id + '"' : '') + '><div class="ttl"><span class="box ' + (t.status === 'done' ? 'on' : '') + '">' + (t.status === 'done' ? I('tick', 'sm') : '') + '</span><span>' + esc(t.title) + '</span></div>' + tags(t) + (staged(t) ? '<div class="bar"><i style="width:' + Math.round(t.stage / t.stages.length * 100) + '%"></i></div>' : '') +
    '<div class="tfoot"><span class="who">' + (t.owner === 'client' ? '<span class="av' + (client().pic ? ' pic' : '') + '">' + (client().pic ? picImg(client().pic, client().contact) : initials(client().contact || 'C')) + '</span><span>' + esc(client().contact || 'Client') + '</span>' : avatar(t.assignee) + '<span>' + esc(m ? m.name : 'Unassigned') + '</span>') + '</span>' + dueHtml(t) + '</div></div>';
}
function boardHtml(list) {
  return '<div class="board">' + COLS.map(([k, label, sts]) => { const items = list.filter(t => sts.includes(t.status)); return '<div class="col c-' + k + '" data-col="' + k + '"><div class="colhead">' + label + ' <span class="count">' + items.length + '</span></div>' + (items.map(card).join('') || '<p class="small muted" style="padding:4px">Nothing here</p>') + '</div>'; }).join('') + '</div>';
}
function listHtml(list) {
  // the team can change assignee, due date and status straight from the list; clicking anywhere else opens the task
  const ed = staff() && !vendorMe();
  const svcs = new Set(list.map(t => t.svc)), go = list.length && (client().tasks || []).some(t => svcs.has(t.svc) && t.post && t.post.date), gc = go ? ' withgo' : '';
  const goCell = t => { const p = t.post || {}; if (ed) return '<span class="stack" style="gap:2px"><input class="inl' + (p.date ? '' : ' empty') + '" type="date" data-lgo="' + t.id + '" value="' + esc(p.date || '') + '" aria-label="Goes live"' + (p.pub ? ' style="color:var(--ok);font-weight:600"' : p.date && p.date < TODAY ? ' style="color:var(--warn);font-weight:600"' : '') + '>' + (p.date ? '<span class="muted" style="font-size:12px;padding-left:8px">' + (p.pub ? I('tick', 'sm') + ' Published' + (p.platform ? ' · ' : '') : '') + esc(p.platform || '') + '</span>' : '') + '</span>'; if (!p.date) return '<span class="muted">—</span>'; return '<span class="stack" style="gap:2px"><span' + (p.pub ? ' style="color:var(--ok);font-weight:600"' : !p.pub && p.date < TODAY ? ' style="color:var(--warn);font-weight:600"' : '') + '>' + (p.pub ? I('tick', 'sm') + ' ' : '') + dshort(p.date) + '</span>' + (p.platform ? '<span class="muted" style="font-size:12px">' + esc(p.platform) + '</span>' : '') + '</span>'; };
  return '<div class="lst-desk">' + '<div class="card" style="padding:0"><div class="listrow' + gc + ' small muted" style="cursor:default;font-weight:600"><span>Task</span><span>Assigned to</span><span>Due</span>' + (go ? '<span>Goes live</span>' : '') + '<span>Status</span></div>' + list.map(t => { const m = member(t.assignee), opts = statusOpts(t);
    const who = staged(t) ? (curStage(t) ? stepAv(client(), curStage(t)) : '<span class="small muted">' + I('tick', 'sm') + ' Done</span>') : ed ? '<span class="avpick" title="Change who it is assigned to">' + (t.owner === 'client' ? whoAv(client(), t) : avatar(t.assignee)) + I('chevd', 'sm') + '<select class="inl" data-lass="' + t.id + '" aria-label="Assigned to"><option value="@client"' + (t.owner === 'client' ? ' selected' : '') + '>Client</option><option value=""' + (t.owner !== 'client' && !t.assignee ? ' selected' : '') + '>Team · unassigned</option>' + teamOpts(t.owner === 'client' ? '' : t.assignee) + '</select></span>' : t.owner === 'client' ? '<span class="chip client">Client</span>' : ed ? '<span class="row" style="gap:6px;flex-wrap:nowrap">' + avatar(t.assignee) + '<select class="inl" data-lass="' + t.id + '" aria-label="Assigned to"><option value="">Unassigned</option>' + teamOpts(t.assignee) + '</select></span>' : avatar(t.assignee) + '<span>' + esc(m ? m.name : 'Unassigned') + '</span>';
    const due = ed ? '<input class="inl' + (t.due ? '' : ' empty') + '" type="date" data-ldue="' + t.id + '" value="' + esc(t.due || '') + '" aria-label="Due date">' : (dueHtml(t) || '<span class="muted">No date</span>');
    const st = !taskOpen(client(), t) ? pill('locked', 'Locked') : ed && !staged(t) && opts.length > 1 ? '<select class="inl pill ' + (TONE[t.status] || '') + '" data-lst="' + t.id + '" aria-label="Status">' + opts.map(k => '<option value="' + k + '"' + (k === t.status ? ' selected' : '') + '>' + esc(STATUS[k]) + '</option>').join('') + '</select>' : pill(t.status, cLabel(t)) + (staged(t) && curStage(t) ? '<div class="small muted" style="margin-top:3px">Step ' + (t.stage + 1) + ' of ' + t.stages.length + '</div>' : '');
    return '<div class="listrow' + gc + (ed ? ' canmove' : '') + '" data-a="task" data-id="' + t.id + '"' + (ed ? ' draggable="true" data-ldrag="' + t.id + '"' : '') + '><span class="ttl">' + (ed ? '<span class="grip" title="Drag to reorder" aria-hidden="true">' + I('grip', 'sm') + '</span>' : '') + '<span class="box ' + (t.status === 'done' ? 'on' : '') + '">' + (t.status === 'done' ? I('tick', 'sm') : '') + '</span><span>' + esc(t.title) + '</span></span><span class="who small">' + who + '</span><span class="small">' + due + '</span>' + (go ? '<span class="small">' + goCell(t) + '</span>' : '') + '<span>' + st + '</span></div>'; }).join('') + '</div>' + '</div><div class="tlist lst-mob">' + list.map(t => taskRow(client(), t, 'who')).join('') + '</div>';
}

/* terms: plain text, with headings ("1. FEES AND PAYMENT") and clause numbers ("1.1") in bold */
function termsHtml(t) {
  return esc(t || '').split('\n').map(l => /^\s*(\d+\.\s+)?[A-Z][A-Z0-9 &,'\-\/()]{2,}$/.test(l) ? '<b class="th">' + l + '</b>' : l.replace(/^(\s*\d+\.\d+[a-z]?)(\s)/, '<b>$1</b>$2')).join('\n');
}
/* ---------- deliverable page ---------- */
function workspacePage(c) {
  const s = ql(c, S.ws); if (!s) { S.view = 'client'; S.ctab = 'work'; return clientPage(c); }
  const monthly = s.billing === 'monthly' && !s.adhoc, m = wsMonth(c, s), i = wsInvoice(c, s, m), list = wsTasks(c, s.id, m);
  const open = wsOpenFor(c, s, m), done = list.filter(t => t.status === 'done').length;
  const invCard = i ? '<div class="mini">' + I('doc') + '<div><div class="eyebrow">Invoice</div><b class="num">' + esc(i.no) + '</b></div>' + pill(invLocked(c, m) && !s.adhoc ? 'locked' : i.status) + '</div>' : '';
  const dueCard = '<div class="mini">' + I('cal') + '<div><div class="eyebrow">' + (monthly ? 'Month ends' : freeWs(s) ? 'Deliverable' : 'Period') + '</div><b>' + (monthly ? dlong(lastDay(c, m)) : s.billing === 'prep' ? 'Before ' + mName(c, 1) : s.billing === 'general' ? 'Ad-hoc tasks' : s.adhoc ? 'Added service' : mName(c, 1)) + '</b></div></div>';
  let body;
  const addBtn = staff() ? btn(I('plus', 'sm') + (freeWs(s) ? 'Add task' : 'Add ad-hoc task'), 'task-new', { cid: c.id, svc: s.id, m: m }) : '';
  const lockedEdit = !open && isAdmin() && s.billing !== 'prep';
  if (isEngWs(c, s.id)) body = engageCard(c, engBrands(c)) + (list.length || staff() ? '<div class="row between"><div class="row"><h2>Tasks</h2><span class="muted small">' + done + ' of ' + list.length + ' completed</span></div><div class="row">' + addBtn + '</div></div>' + (list.length ? listHtml(list) : '') : '');
  else if (lockedEdit) body = '<div class="lockbox" style="padding:14px 18px;text-align:left"><b>' + I('lock', 'sm') + ' ' + (s.adhoc ? 'This added service' : mName(c, m)) + ' is still locked for the client and team.</b> ' + (invLocked(c, m) && !s.adhoc ? 'It starts once both parties confirm the renewal.' : (i ? 'It unlocks when invoice ' + esc(i.no) + ' is marked as paid' : 'It unlocks once its invoice is issued and paid') + (m > 1 && inv(c, m - 1) ? ', or when ' + esc(inv(c, m - 1).no) + ' for the month before is paid (for planning ahead)' : '') + '.') + ' You can plan it now: rename, reorder, add or delete tasks, and set assignees, steps and due dates. Work on it starts once it unlocks.</div>' +
    '<div class="row between"><div class="row"><h2>Tasks</h2><span class="muted small">' + list.length + ' planned</span></div><div class="row">' + addBtn + '</div></div>' + listHtml(list);
  else if (!open) body = (staff() && s.billing !== 'prep' ? '<div class="row between"><h2>Tasks</h2>' + addBtn + '</div>' : '') + (s.billing === 'prep' ? '<div class="lockbox"><h2>Preparation is not unlocked yet</h2><p>' + (isAdmin() ? '<span class="row" style="justify-content:center">' + btn('Start preparation', 'prep-start', { cid: c.id }) + btn(I('list', 'sm') + 'Use a template', 'ptapply-open', { cid: c.id }, 'ghost') + '</span>' : 'It opens when set-up work begins.') + '</p></div>' : '<div class="lockbox"><h2>' + (s.adhoc ? 'This added service' : mName(c, m)) + ' is locked</h2><p>' + (invLocked(c, m) && !s.adhoc ? 'Months ' + (c.quote.committed + 1) + ' to ' + c.quote.months + ' start once both parties confirm the renewal.' : 'It unlocks when invoice ' + esc(i.no) + (amountsVisible() ? ' (' + money(s.adhoc ? i.amount : invTotal(c, m)) + ')' : '') + ' is marked as paid.') + '</p><p class="small">' + list.length + ' tasks are queued.' + (staff() ? ' You can still add tasks to this month: they unlock with it.' : '') + '</p></div>');
  else body = '<div class="row between"><div class="row"><h2>Tasks</h2><span class="muted small">' + done + ' of ' + list.length + ' completed</span></div><div class="row"><div class="seg">' + '<button data-a="mode" data-m="board" aria-pressed="' + (S.mode === 'board') + '">' + I('board', 'sm') + 'Board</button><button data-a="mode" data-m="list" aria-pressed="' + (S.mode === 'list') + '">' + I('list', 'sm') + 'List</button></div>' + addBtn + '</div></div>' + (isAdmin() && s.billing === 'prep' ? '<div class="row" style="gap:8px">' + btn(I('list', 'sm') + 'Add from a template', 'ptapply-open', { cid: c.id }, 'ghost') + (list.length ? btn('Save as template', 'ptsave-open', { cid: c.id }, 'quiet') : '') + '</div>' : '') + (S.mode === 'board' ? boardHtml(list) : listHtml(list)) + (staff() && S.mode === 'board' ? '<p class="small muted">Drag a card to another column to change its status, or open it for details.</p>' : '');
  const files = c.files.filter(f => f.folder === short(s));
  const filesPanel = '<aside class="card stack"><div class="row between"><h2 class="row" style="gap:8px">' + I('folder') + 'Files</h2><span class="small muted">' + files.length + '</span></div>' + btn(I('upload', 'sm') + 'Upload file', 'pick-file', { key: 'ws' }, 'block') + '<input type="file" id="up-ws" data-up="ws" multiple hidden>' + btn(I('link', 'sm') + 'Add link', 'link-open', { key: 'ws' }, 'ghost block') + '<div class="files">' + (files.map(fileRow).join('') || '<p class="small muted">No files yet. Files added to tasks in this deliverable also appear here.</p>') + '</div><p class="small muted">Saved to Drive: Clients / ' + esc(c.company) + ' / ' + esc(pname(c)) + ' / ' + esc(short(s)) + '</p></aside>' + wsFeesPanel(c, s, m);
  return '<div class="crumbs"><button data-a="nav" data-v="clients">Clients</button>' + I('chev', 'sm') + '<button data-a="open-client-tab" data-id="' + c.id + '" data-t="work" class="crumbco" title="' + esc(cname(c)) + '">' + logoTile(c.company, c.logo, 'width:22px;height:22px;font-size:9px;border-radius:5px') + esc(pname(c)) + '</button>' + I('chev', 'sm') + '<b>' + esc(short(s)) + '</b></div>' +
    '<div class="head" style="border:0"><div class="stack" style="gap:6px;max-width:640px"><h1>' + esc(short(s)) + (isAdmin() ? ' <button class="iconbtn" data-a="svr-open" data-sid="' + s.id + '" aria-label="Rename this service" title="Rename">' + I('edit', 'sm') + '</button>' : '') + (s.adhoc ? ' <span class="chip">Added service</span>' : s.billing === 'prep' ? ' <span class="chip">Before the first month</span>' : '') + '</h1><p class="muted" style="margin:0">' + esc(s.bullets.join('. ')) + '</p></div><div class="row">' + dueCard + invCard + '</div></div>' +
    (monthly ? '<div class="tabs wmtabs" style="border-bottom:1px solid var(--line)">' + Array.from({ length: c.quote.months }, (_, k) => k + 1).map(x => { return '<button data-a="wm" data-m="' + x + '" aria-selected="' + (x === m) + '">' + MONTHS[ym(c, x).mo].slice(0, 3) + ' ' + String(ym(c, x).y).slice(2) + (wsOpenFor(c, s, x) ? '' : ' 🔒') + '</button>'; }).join('') + '</div>' : '') +
    '<div class="wsgrid"><section class="stack">' + body + '</section><div class="stack">' + filesPanel + '</div></div>';
}

/* ---------- client pages ---------- */
function projectSwitch(c) {
  const ps = projectsOf(c.aid);
  return '<label class="pswitch">' + I('layers', 'sm') + '<select data-pswitch="1" aria-label="Project">' + ps.map(x => { const n = S.role === 'client' ? cWaitN(x) : 0; return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(pname(x)) + (S.role === 'client' ? (n ? ' · ' + n + ' for you' : '') : ' · ' + esc(STATUS[x.quote.status])) + '</option>'; }).join('') + '</select></label>';
}
function clientHeader(c, tabs, cur, act) {
  const a = acct(c.aid) || {};
  return '<div class="head chead"><div class="row" style="gap:16px">' + (isAdmin() ? '<button class="logobtn" data-a="logo-open" data-cid="' + c.id + '" title="' + (c.logo ? 'Change' : 'Add') + ' the company logo">' + logoTile(c.company, c.logo) + '<span class="logoedit">' + I('upload', 'sm') + '</span></button>' : logoTile(c.company, c.logo)) + '<div class="stack" style="gap:6px"><h1>' + esc(c.company) + (a.archived ? ' <span class="chip">Archived</span>' : '') + '</h1><div class="row" style="gap:8px">' + projectSwitch(c) + (isAdmin() ? btn(I('plus', 'sm') + 'New project', 'wz-new', { aid: c.aid }, 'quiet') : '') + (isAdmin() && c.email ? '<button class="avbtn" data-a="pic-for" data-e="' + esc(c.email) + '" data-n="' + esc(c.contact || c.company) + '" data-p="' + esc(c.pic || '') + '" title="Change ' + esc(c.contact || 'the client') + '\'s photo"><span class="av' + (c.pic ? ' pic' : ' cl') + '">' + (c.pic ? picImg(c.pic, c.contact) : esc(initials(c.contact || c.company))) + '</span></button>' : '') + '<span class="small muted">' + esc(c.contact) + (c.website ? ' · ' + esc(c.website) : '') + '</span></div></div></div><nav class="tabs" role="tablist">' + tabs.map(([k, l]) => '<button role="tab" data-a="' + act + '" data-t="' + k + '" aria-selected="' + (cur === k) + '">' + l + '</button>').join('') + '</nav></div>';
}
/* every committed month at a glance: paid months are unlocked, the rest show a lock until their invoice is paid */
/* plain-words summary of the reminder settings, for Settings */
function remindSummary(r) {
  if (!r) return '';
  const hr = (r.hour % 12 || 12) + (r.hour < 12 ? 'am' : 'pm'), wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][r.weekday], bits = [];
  if (r.team) bits.push('team members get tasks due ' + (r.teamBefore === 1 ? 'tomorrow' : 'in ' + r.teamBefore + ' days') + ' and overdue ones' + (r.overdueEvery ? ' (repeated every ' + (r.overdueEvery === 1 ? 'day' : r.overdueEvery + ' days') + ')' : ''));
  if (r.client) bits.push('clients\' nudges for work waiting ' + r.clientAfter + ' day' + (r.clientAfter === 1 ? '' : 's') + (r.invBefore || r.invOnDue ? ', and invoice reminders ' + [r.invBefore ? r.invBefore + ' day' + (r.invBefore === 1 ? '' : 's') + ' before' : '', r.invOnDue ? 'on the due date' : ''].filter(Boolean).join(' and ') : ''));
  if (r.admin) bits.push('you get a ' + wd + ' summary');
  return 'Every day after ' + hr + ': ' + (bits.join('; ') || 'nothing is set to be sent').replace(/clients' nudges for work waiting ([^;]*)/, 'the client nudges ($1) now go in the 9pm daily summary') + '.';
}
/* client overview: one line on how the work is going and what unlocks next, instead of repeating the deliverable cards */
function glanceCard(c) {
  const cur = currentMonth(c), open = c.tasks.filter(t => canSee(c, t)), done = open.filter(t => t.status === 'done').length, pct = open.length ? Math.round(done / open.length * 100) : 0;
  const next = c.invoices.find(i => !L.monthOpen(c, i.m) && !invLocked(c, i.m)), months = c.quote.months, paidN = c.invoices.filter(i => L.monthOpen(c, i.m)).length;
  return '<div class="card stack" style="gap:10px"><div class="row between"><h2 style="margin:0">At a glance</h2>' + btn(I('layers', 'sm') + 'See deliverables', 'ptab', { t: 'workspaces' }, 'ghost') + '</div>' +
    '<div class="bar"><i style="width:' + pct + '%"></i></div><span class="small"><b>' + done + ' of ' + open.length + '</b> unlocked tasks completed · ' + paidN + ' of ' + months + ' month' + (months === 1 ? '' : 's') + ' unlocked</span>' +
    (next ? (pv => '<span class="small muted">' + I('lock', 'sm') + ' Next to unlock: <b>' + esc(mName(c, next.m)) + '</b>, once invoice ' + esc(pv(next).no) + ' (' + money(invTotal(c, pv(next).m)) + ', due ' + esc(due(c, pv(next).m)) + ') is paid. <button class="link" data-a="ptab" data-t="invoices">View invoices</button></span>')(n => (n.m > 1 && inv(c, n.m - 1) && inv(c, n.m - 1).status !== 'paid') ? inv(c, n.m - 1) : n) : '') + '</div>';
}
function monthStrip(c, cur) {
  return '<span class="mstrip" aria-label="Months of the contract">' + Array.from({ length: c.quote.months }, (_, k) => k + 1).map(x => { const paid = L.monthOpen(c, x); return '<span class="' + (paid ? 'ok' : 'lk') + (x === cur ? ' cur' : '') + '" title="' + MONTHS[ym(c, x).mo] + ' ' + ym(c, x).y + (paid ? ': unlocked' : ': unlocks when its invoice is paid') + '">' + MONTHS[ym(c, x).mo].slice(0, 3) + (paid ? '' : ' 🔒') + '</span>'; }).join('') + '</span>';
}
/* a deliverable's state, checked in this order: completed, overdue, action required, behind schedule, on track */
function wsStatus(c, s, m, list) {
  if (list.length && list.every(t => t.status === 'done')) return pill('done', 'Completed');
  const late = list.filter(t => t.status !== 'done' && t.due && t.due < TODAY).length;
  if (late) return '<span class="pill crit">' + I('clock', 'sm') + 'Overdue (' + late + ')</span>';
  // the same state for everyone; the person who needs to act reads "Action required"
  const onClient = list.filter(needsClient).length, onTeam = list.filter(needsTeam).length;
  if (staff() && onTeam) return '<span class="pill warn">' + I('bell', 'sm') + 'Action required (' + onTeam + ')</span>';
  if (onClient) return '<span class="pill warn">' + I(staff() ? 'user' : 'bell', 'sm') + (staff() ? 'Waiting on client (' : 'Action required (') + onClient + ')</span>';
  if (s.billing === 'monthly' && m && list.length) { const end = lastDay(c, m), left = Math.round((Date.parse(end) - Date.parse(TODAY)) / 864e5), done = list.filter(t => t.status === 'done').length;
    if (left >= 0 && left < 7 && done / list.length < 0.5) return '<span class="pill gold">' + I('hourglass', 'sm') + 'Behind schedule</span>'; }
  return pill('approved', 'On track');
}
/* KOM services are tracked in the KOMs tab: Deliverables shows their progress from there (reels per brand, engagement reels) */
function komRows(c) {
  const k = komCfg(c), out = {}, picked = (k.list || []).filter(z => z.state === 'picked'), E = k.engage;
  kBrands(c).forEach(b => { const rs = picked.filter(z => !komEng(c, z.kid, b.id).skip).map(z => komEng(c, z.kid, b.id).reel), posted = rs.filter(r => r.status === 'posted').length, rev = rs.filter(r => r.status === 'review').length;
    const tgt = (k.brands[b.id] || {}).reels || rs.length, started = posted || rev || rs.some(r => r.status !== 'waiting') || (c.events || []).some(e => e.svc === b.id && e.status !== 'cancelled');
    out[b.id] = { n: posted, of: tgt, pct: tgt ? Math.min(100, Math.round(posted / tgt * 100)) : 0, count: tgt ? posted + ' of ' + tgt + ' reels posted' : (staff() ? 'Set the reels in Campaign rules' : 'Starting soon'),
      pill: tgt && posted >= tgt ? pill('done', 'Completed') : rev ? '<span class="pill warn">' + I(staff() ? 'user' : 'bell', 'sm') + (staff() ? 'With the client (' : 'To review (') + rev + ')</span>' : started ? pill('approved', 'In progress') : pill('upcoming', 'Not started') }; });
  const goal = Object.values(E.goals || {}).reduce((a, n) => a + (+n || 0), 0), met = (E.reels || []).filter(r => r.count >= E.min).length;
  (c.engSvcs || []).forEach(id => { out[id] = { eng: true, pct: goal ? Math.min(100, Math.round(met / goal * 100)) : 0, count: goal ? met + ' of ' + goal + ' reels at ' + E.min + '+' : (staff() ? 'Set the goals' : 'Starting soon'), pill: goal && met >= goal ? pill('done', 'Completed') : (E.reels || []).length ? pill('approved', 'In progress') : pill('upcoming', 'Not started') }; });
  return out;
}
/* deliverables: one-off and preparation work first, then the monthly services for the month picked in the strip */
function wsCards(c) {
  const all = wsList(c), isMonthly = s => s.billing === 'monthly' && !s.adhoc && !freeWs(s);
  const one = all.filter(s => !isMonthly(s) && (s.billing !== 'prep' || c.prep === 'open')), rec = all.filter(isMonthly);
  const months = c.quote.months || 0, cur = Math.min(Math.max(1, S.dm && S.dmc === c.id ? S.dm : currentMonth(c)), Math.max(1, months));
  const kr = komOn(c) || (c.engSvcs || []).length ? komRows(c) : {};
  const row = (s, m, tag) => { const list = wsTasks(c, s.id, m).filter(t => staff() || canSee(c, t)), ok = wsOpenFor(c, s, m), d = list.filter(t => t.status === 'done').length, p = list.length ? Math.round(d / list.length * 100) : 0;
    const K = kr[s.id]; if (K) return '<button class="dvrow" data-a="' + (K.eng ? 'open-ws' : 'dv-kom') + '" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="1" data-svc="' + esc(s.id) + '"><span class="dvname"><b>' + esc(short(s)) + '</b><span class="chip dvtag dvkom">' + (K.eng ? I('chat', 'sm') + 'Engagement' : I('camera', 'sm') + 'KOMs tab') + '</span></span><span class="dvst">' + K.pill + '</span><span class="small dvcount">' + K.count + (list.length ? ' · ' + d + ' of ' + list.length + ' tasks' : '') + '</span><span class="obar sm"><i style="width:' + K.pct + '%"></i></span>' + I('chev') + '</button>';
    const st = !ok ? pill('locked', s.billing === 'prep' ? 'Not started' : 'Locked') : !list.length ? pill('upcoming', 'No tasks yet') : d === list.length ? pill('done', 'Completed') : wsStatus(c, s, m, list);
    return '<button class="dvrow" data-a="open-ws" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="' + (m || 1) + '"><span class="dvname"><b>' + esc(short(s)) + '</b>' + (tag ? '<span class="chip dvtag">' + tag + '</span>' : '') + '</span><span class="dvst">' + st + '</span><span class="small dvcount">' + (!ok && !staff() ? 'Unlocks when paid' : d + ' of ' + list.length + ' tasks complete') + '</span><span class="obar sm"><i style="width:' + p + '%"></i></span>' + I('chev') + '</button>'; };
  const tagOf = s => s.billing === 'prep' ? '' : s.billing === 'general' ? 'Ad-hoc' : s.adhoc ? 'Added service' : 'One-off';
  const prepNotStarted = isAdmin() && c.prep !== 'open' && c.quote.lines.length && c.quote.status !== 'cancelled' ? '<div class="dvrow" style="cursor:default"><span class="dvname"><b>Preparation</b><span class="chip dvtag">Before ' + mName(c, 1) + '</span></span><span class="dvst">' + pill('upcoming', 'Not started') + '</span><span class="row" style="gap:6px;grid-column:span 3;justify-content:flex-end">' + btn(I('plus', 'sm') + 'Start preparation', 'prep-start', { cid: c.id }, 'ghost') + btn(I('list', 'sm') + 'Use a template', 'ptapply-open', { cid: c.id }, 'quiet') + '</span></div>' : '';
  const sec1 = one.length || prepNotStarted ? '<section class="stack" style="gap:4px"><h2 class="dvh">Preparation &amp; One-off</h2><p class="muted small" style="margin:0 0 8px">Set-up and one-off deliverables, not tied to a month.</p><div class="dvlist">' + prepNotStarted + one.map(s => row(s, s.adhoc || freeWs(s) ? 0 : 1, tagOf(s))).join('') + '</div></section>' : '';
  const strip = months > 1 ? '<div class="dvstrip" role="tablist" aria-label="Month">' + Array.from({ length: months }, (_, k) => k + 1).map(x => { const iv = inv(c, x), lk = !L.monthOpen(c, x), mo = MONTHS[ym(c, x).mo]; return '<button role="tab" data-a="dv-month" data-cid="' + c.id + '" data-m="' + x + '" aria-selected="' + (x === cur) + '" title="' + mo + ' ' + ym(c, x).y + (lk ? ': unlocks when its invoice is paid' : '') + '">' + (x === cur ? mo : mo.slice(0, 3)) + (lk ? ' ' + I('lock', 'sm') : '') + '</button>'; }).join('') + '</div>' : '';
  const sec2 = rec.length ? '<section class="stack" style="gap:4px"><div class="row between dvhrow" style="align-items:flex-end;gap:16px"><div><h2 class="dvh">Recurring services</h2><p class="muted small" style="margin:0 0 8px">Monthly deliverables. Pick a month to see and manage its tasks.</p></div>' + strip + '</div><div class="dvlist">' + rec.map(s => row(s, cur, '')).join('') + '</div></section>' : '';
  return '<div class="stack" style="gap:30px">' + (sec1 + sec2 || '<div class="card"><p class="muted" style="margin:0">Deliverables appear once the quotation is accepted.</p></div>') + '</div>';
}
/* the project overview: progress at a glance and each deliverable on the left; what needs attention and the latest activity on the right */
const wsIcon = s => { const n = (s.name + ' ' + (s.billing || '')).toLowerCase(); return s.billing === 'prep' ? 'clipboard' : /article|blog|copywrit|editing/.test(n) ? 'doc' : /advert|\bads?\b|campaign|paid media/.test(n) ? 'chart' : /social|instagram|facebook|tiktok|posting/.test(n) ? 'megaphone' : /web|site|seo|optimi/.test(n) ? 'globe' : /photo|video|shoot/.test(n) ? 'camera' : 'layers'; };
function agoText(v) { if (!v) return ''; const d = new Date(v), mins = Math.round((Date.now() - d) / 60000); if (mins < 1) return 'Just now'; if (mins < 60) return mins + 'm ago'; const h = Math.round(mins / 60); if (h < 24 && new Date().toDateString() === d.toDateString()) return h + 'h ago'; const y = new Date(); y.setDate(y.getDate() - 1); if (y.toDateString() === d.toDateString()) return 'Yesterday'; return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3); }
const feedIcon = t => /payment|paid|invoice|deposit|fee/i.test(t) ? 'coins' : /upload|file|added .*link|google link/i.test(t) ? 'upload' : /complet|approv|received|done/i.test(t) ? 'tick' : /comment|replied|question/i.test(t) ? 'chat' : 'doc';
/* the client's overview: what needs them, how the project is going, and the latest updates */
/* the client's home when they have more than one project: everything waiting for them across all projects, so nothing is missed */
const cProjects = () => S.clients.filter(z => hasAccess(z));
// what is waiting for the signed-in client person: her own brands' items, or everyone's (all)
const ownT = (c, t) => mineB(c, tB(c, t));
function cWaiting(p, all) { const open = p.tasks.filter(t => canSee(p, t)), mine = open.filter(t => all === undefined ? ownT(p, t) : inSel(all, tB(p, t))); return { open, awaiting: mine.filter(t => t.status === 'awaiting'), tosend: mine.filter(t => ['cdraft', 'creview'].includes(t.status)), kt: komTodos(p, all) }; }
const cWaitN = p => { const w = cWaiting(p); return w.awaiting.length + w.tosend.length + w.kt.length; };
// the client's projects as a row of buttons at the top of every page, with what is waiting in each; Overview also offers All projects
function projBar(c) {
  const ps = S.clients; if (ps.length < 2) return '';
  const all = ['overview', 'tasks'].includes(S.ptab) && cProjects().length > 1 && S.pall !== false;
  const chip = (on, a, d, label, extra) => '<button class="pbchip' + (on ? ' on' : '') + '" data-a="' + a + '"' + Object.keys(d).map(k => ' data-' + k + '="' + esc(d[k]) + '"').join('') + ' aria-pressed="' + on + '">' + label + (extra || '') + '</button>';
  return '<nav class="projbar" aria-label="Your projects"><span class="pblab">' + I('layers', 'sm') + 'Projects</span><div class="pbrow">' +
    (['overview', 'tasks'].includes(S.ptab) && cProjects().length > 1 ? chip(all, 'pb-all', {}, 'All projects', (n => n ? '<span class="pbn">' + n + '</span>' : '')(cProjects().reduce((a, p) => a + cWaitN(p), 0))) : '') +
    ps.map(p => { const n = hasAccess(p) ? cWaitN(p) : 0, newp = !hasAccess(p) && ['sent', 'changes'].includes(p.quote.status); return chip(!all && p.id === c.id, 'pb-go', { cid: p.id }, esc(pname(p)), n ? '<span class="pbn">' + n + '</span>' : newp ? '<span class="pbnew">New proposal</span>' : ''); }).join('') + '</div></nav>';
}
function clientHome() {
  const ps = cProjects(), sec = t => '<div class="csec"><h2>' + t + '</h2><span></span></div>', tag = p => '<span class="ptag">' + esc(pname(p)) + '</span>';
  const svcOf = (p, id) => ql(p, id) || (id === 'prep' ? { name: 'Preparation', billing: 'prep' } : id === 'general' ? { name: 'Other tasks', billing: 'general' } : { name: 'Tasks' });
  const row = (ic, title, sub, p, b, gold) => '<div class="carow"><span class="oico' + (gold ? ' gold' : '') + '">' + I(ic) + '</span><span class="cat"><b>' + esc(title) + '</b><span>' + tag(p) + '</span><span class="small ' + (gold ? 'goldtxt' : 'muted') + '">' + esc(sub.replace(/^ · /, '')) + '</span></span>' + b + '</div>';
  const dueOf = t => { const cs = L.staged(t) && L.curStage(t); return (cs && cs.due) || t.due || ''; }, soon = isoPlus(TODAY, 3);
  const dueTxt = d => !d ? 'No due date yet' : d < TODAY ? 'Overdue · was due ' + dshort(d) : d === TODAY ? 'Due today' : 'Due ' + dlong(d).replace(/, \d{4}$/, '');
  let waiting = [], due = [], later = 0;
  ps.forEach(p => { const w = cWaiting(p, everyone(p));
    w.kt.forEach(x => waiting.push(row(x.ic, x.title, ' · ' + x.sub, p, btn(x.b, 'p-go', { cid: p.id, t: x.t }))));
    w.awaiting.forEach(t => waiting.push(row(wsIcon(svcOf(p, t.svc)), t.title, ' · ' + short(svcOf(p, t.svc)) + ' · ready for your approval', p, btn('Review', 'task', { id: t.id, cid: p.id }))));
    w.tosend.forEach(t => { const d = dueOf(t); if (d && d <= soon) due.push({ d, h: row(wsIcon(svcOf(p, t.svc)), t.title, ' · ' + short(svcOf(p, t.svc)) + ' · ' + dueTxt(d), p, btn('Open', 'task', { id: t.id, cid: p.id }, 'ghost'), d < TODAY) }); else later++; }); });
  due.sort((a, b) => a.d.localeCompare(b.d));
  const cards = ps.map(p => { const w = cWaiting(p, everyone(p)), done = w.open.filter(t => t.status === 'done').length, pct = w.open.length ? Math.round(done / w.open.length * 100) : 0, n = w.awaiting.length + w.tosend.length + w.kt.length;
    return '<button class="pcard" data-a="p-go" data-cid="' + p.id + '" data-t="' + (komOn(p) ? 'koms' : 'workspaces') + '"><span class="row between" style="width:100%"><b>' + esc(pname(p)) + '</b>' + (n ? '<span class="badge static">' + n + '</span>' : '<span class="small ok">' + I('tick', 'sm') + ' All clear</span>') + '</span><span class="obar"><i style="width:' + pct + '%"></i></span><span class="small muted">' + (w.open.length ? done + ' of ' + w.open.length + ' tasks completed' : komOn(p) ? 'KOM campaign' : 'Getting started') + (w.awaiting.length + w.kt.length ? ' · ' + (w.awaiting.length + w.kt.length) + ' to approve or confirm' : '') + (w.tosend.length ? ' · ' + w.tosend.length + ' task' + (w.tosend.length === 1 ? '' : 's') + ' for you' : '') + '</span></button>'; }).join('');
  const when = v => { const d = new Date(v), t = d.toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit' }), y = new Date(); y.setDate(y.getDate() - 1); return (d.toDateString() === new Date().toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3)) + ', ' + t; };
  const ids = ps.map(p => p.id), feed = S.feed.filter(e => ids.includes(e.cid) && !e.internal && !e.priv && !e.rem).slice(0, 8);
  return '<div><h1>Welcome, ' + esc((D.me && D.me.name) || ps[0].contact || ps[0].company) + '</h1><p class="muted" style="margin:6px 0 0">Everything across your ' + ps.length + ' projects with us.</p></div>' +
    '<div class="covgrid"><div class="stack" style="gap:18px">' + sec('Your projects') + '<div class="pcards">' + cards + '</div>' + sec('Waiting for you') + '<div class="card cabox">' + (waiting.join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing needs you right now. We will let you know when something is ready.</p>') + '</div>' +
    sec('Tasks due soon') + '<div class="card cabox">' + (due.map(z => z.h).join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing due in the next 3 days.</p>') + (later ? '<button class="cdrow" data-a="ptab" data-t="tasks" style="grid-template-columns:1fr 16px"><span class="small">' + later + ' more task' + (later === 1 ? '' : 's') + ' for you later on · see them under Tasks</span>' + I('chev', 'sm') + '</button>' : '') + '</div>' +
    '</div>' +
    '<div class="stack cside" style="gap:18px">' + sec('Recent updates') + '<div class="ctl">' + (feed.map(e => '<div class="ctli"><span class="dot"></span><span>' + esc(e.text) + '<span class="small muted" style="display:block">' + esc(pname(ps.find(p => p.id === e.cid))) + ' · ' + when(e.at) + '</span></span></div>').join('') || '<p class="muted" style="margin:0">Updates on your projects will show here.</p>') + '</div></div></div>';
}
function clientOverview(c, open, awaiting, tosend) {
  const svcOf = id => ql(c, id) || (id === 'prep' ? { name: 'Preparation', billing: 'prep' } : id === 'general' ? { name: 'Other tasks', billing: 'general' } : { name: 'Tasks' });
  const item = (ic, title, sub, b) => '<div class="carow"><span class="oico">' + I(ic) + '</span><span class="cat"><b>' + esc(title) + '</b><span class="small muted">' + esc(sub) + '</span></span>' + b + '</div>';
  const items = [komTodoRows(c, komTodos(c, everyone(c)))].filter(Boolean).concat(awaiting.map(t => item(wsIcon(svcOf(t.svc)), t.title, short(svcOf(t.svc)) + ' · ready for your approval', btn('Review', 'task', { id: t.id, cid: c.id }))));
  // tasks due soon: the client's own tasks (to send or check), overdue or due in the next two weeks
  const dueOf = t => { const cs = L.staged(t) && L.curStage(t); return (cs && cs.due) || t.due || ''; }, soon = new Date(Date.now() + 3 * 864e5 + 8 * 3600e3).toISOString().slice(0, 10);
  const dated = tosend.filter(t => dueOf(t) && dueOf(t) <= soon).sort((a, b) => dueOf(a).localeCompare(dueOf(b))), dueList = dated, rest = tosend.length - dueList.length;
  const dueTxt = d => !d ? 'No due date yet' : d < TODAY ? 'Overdue · was due ' + dshort(d) : d === TODAY ? 'Due today' : 'Due ' + dlong(d).replace(/, \d{4}$/, '');
  const dueItems = dueList.map(t => '<div class="carow"><span class="oico' + (dueOf(t) && dueOf(t) < TODAY ? ' gold' : '') + '">' + I(wsIcon(svcOf(t.svc))) + '</span><span class="cat"><b>' + esc(t.title) + '</b><span class="small ' + (dueOf(t) && dueOf(t) < TODAY ? 'goldtxt' : 'muted') + '">' + esc(short(svcOf(t.svc))) + ' · ' + dueTxt(dueOf(t)) + '</span></span>' + btn('Open', 'task', { id: t.id, cid: c.id }, 'ghost') + '</div>');
  const done = open.filter(t => t.status === 'done').length, pct = open.length ? Math.round(done / open.length * 100) : 0;
  const kr = komOn(c) || (c.engSvcs || []).length ? komRows(c) : {}, kb = Object.values(kr).filter(K => !K.eng), kn = kb.reduce((a, K) => a + (K.n || 0), 0), kof = kb.reduce((a, K) => a + (K.of || 0), 0);
  const ws = wsList(c).filter(s => s.billing !== 'prep' || c.prep === 'open').map(s => { const m = s.adhoc || freeWs(s) ? 0 : s.billing === 'monthly' ? currentMonth(c) : 1, list = wsTasks(c, s.id, m).filter(t => canSee(c, t)), ok = wsOpenFor(c, s, m), d = list.filter(t => t.status === 'done').length;
    const K = kr[s.id]; if (K && !list.length) return '<button class="cdrow" data-a="' + (K.eng ? 'open-ws' : 'dv-kom') + '" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="1" data-svc="' + esc(s.id) + '">' + I(K.eng ? 'chat' : 'camera') + '<span class="ell">' + esc(short(s)) + '</span><span class="num muted">' + esc(K.count) + '</span>' + I('chev', 'sm') + '</button>';
    return '<button class="cdrow" data-a="open-ws" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="' + (m || 0) + '">' + I(wsIcon(s)) + '<span class="ell">' + esc(short(s)) + (s.billing === 'monthly' && !s.adhoc && mOther(c, m) ? ' <span class="small muted">· ' + mOther(c, m) + '</span>' : '') + '</span><span class="num muted">' + (ok ? d + ' / ' + list.length : I('lock', 'sm') + ' Locked') + '</span>' + I('chev', 'sm') + '</button>'; }).join('');
  const when = v => { const d = new Date(v), t = d.toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit' }), y = new Date(); y.setDate(y.getDate() - 1); return (d.toDateString() === new Date().toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3)) + ', ' + t; };
  const feed = S.feed.filter(e => e.cid === c.id && !e.internal && !e.priv && !e.rem).slice(0, 5);
  const sec = t => '<div class="csec"><h2>' + t + '</h2><span></span></div>';
  return '<div><h1>Welcome, ' + esc((D.me && D.me.name) || c.contact || c.company) + '</h1><p class="muted" style="margin:6px 0 0">Here is your project at a glance.</p></div>' +
    '<div class="covgrid"><div class="stack" style="gap:18px">' + sec(komTodos(c, everyone(c)).length ? 'Waiting for you' : 'Ready for approval') + '<div class="card cabox">' + (items.join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing to approve right now. We will let you know when something is ready.</p>') + '</div>' +
    sec('Tasks due soon') + '<div class="card cabox">' + (dueItems.join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing due in the next 3 days.</p>') + (rest > 0 ? '<button class="cdrow" data-a="ptab" data-t="tasks" style="grid-template-columns:1fr 16px"><span class="small">' + rest + (dueList.length ? ' more ' : ' ') + (rest === 1 ? 'task' : 'tasks') + ' for you later on · see all</span>' + I('chev', 'sm') + '</button>' : '') + '</div>' +
    sec('Project progress') + '<div class="stack" style="gap:10px"><div class="row between"><span>' + (!open.length && kof ? '<b>' + kn + ' of ' + kof + '</b> KOM reels posted' : '<b>' + done + ' of ' + open.length + '</b> tasks completed') + '</span><span>' + (!open.length && kof ? Math.round(kn / kof * 100) : pct) + '%</span></div><div class="obar"><i style="width:' + (!open.length && kof ? Math.round(kn / kof * 100) : pct) + '%"></i></div></div><div class="card cabox" style="padding:4px 18px">' + (ws || '<p class="muted" style="margin:8px 0">Your deliverables will show here once work begins.</p>') + '</div></div>' +
    '<div class="stack cside" style="gap:18px">' + sec('Recent updates') + '<div class="ctl">' + (feed.map(e => '<div class="ctli"><span class="dot"></span><span>' + esc(e.text) + '<span class="small muted" style="display:block">' + when(e.at) + '</span></span></div>').join('') || '<p class="muted" style="margin:0">Updates on your project will show here.</p>') + '</div>' +
    '<div class="clinks">' + [['tasks', 'check', 'View tasks'], ['workspaces', 'layers', 'View deliverables'], ['files', 'folder', 'View files']].map(([t, ic, l]) => '<button class="cdrow" data-a="ptab" data-t="' + t + '">' + I(ic) + '<span>' + l + '</span><span></span>' + I('chev', 'sm') + '</button>').join('') + '</div></div></div>';
}
/* the team's project overview, laid out like the client's: what needs the team, what is due soon, progress, and the latest updates */
function overviewTab(c) {
  const open = c.tasks.filter(t => taskOpen(c, t)), svcOf = id => ql(c, id) || (id === 'prep' ? { name: 'Preparation', billing: 'prep' } : id === 'general' ? { name: 'Ad-hoc', billing: 'general' } : { name: 'Tasks' });
  const item = (ic, title, sub, b, tone) => '<div class="carow"><span class="oico' + (tone ? ' ' + tone : '') + '">' + I(ic) + '</span><span class="cat"><b>' + esc(title) + '</b><span class="small muted">' + esc(sub) + '</span></span>' + b + '</div>';
  const label = t => t.status === 'changes' ? 'changes requested by the client' : t.status === 'submitted' ? 'received from the client, to check' : 'approved by the client, ready to finish';
  const items = [], team = open.filter(needsTeam), by = {};
  team.forEach(t => { (by[t.svc] = by[t.svc] || []).push(t); });
  Object.entries(by).forEach(([sid, ts]) => { const sv = svcOf(sid); items.push(ts.length === 1 ? item(wsIcon(sv), ts[0].title, short(sv) + ' · ' + label(ts[0]), btn('Open', 'task', { id: ts[0].id, cid: c.id }), ts[0].status === 'changes' ? 'gold' : '') : item(wsIcon(sv), short(sv), ts.length + ' tasks need the team', btn('View tasks', 'open-ws', { cid: c.id, id: sid, m: ts[0].m || 1 }, 'ghost'))); });
  if (isAdmin()) {
    const nowK = TODAY.slice(0, 7);
    rowsFor(c, false).filter(r => r.owed > 0 && (r.data.m ? L.monthKey(c, r.data.m) : String(r.due).slice(0, 7)) <= nowK).slice(0, 2).forEach(r => items.push(item('coins', 'Invoice ' + r.no, sm(r.owed) + (r.state === 'partial' ? ' still owed' : ' unpaid') + ' · ' + r.label, btn('Record payment', 'pay-open', { cid: c.id, pa: r.paidA, m: r.data.m || '', id: r.data.id || '' }, 'ghost'), 'gold')));
    if (c.quote.status === 'accepted' && !openRenewal(c) && nowK >= L.monthKey(c, Math.max(1, c.quote.months - 1))) items.push(item('refresh', 'Renewal', 'The contract ' + (nowK > L.monthKey(c, c.quote.months) ? 'ended in ' : 'ends in ') + mName(c, c.quote.months), btn('Prepare renewal', 'rn-open', { cid: c.id }), 'gold'));
    if (c.prep !== 'open' && c.quote.status !== 'cancelled' && c.quote.lines.length && !c.invoices.some(i => i.status === 'paid')) items.push(item('clipboard', 'Preparation', 'Set-up work before ' + mName(c, 1) + ': kick-off, logins, brand assets', btn('Start preparation', 'prep-start', { cid: c.id }, 'ghost')));
  }
  // due soon: the team's own tasks (and team steps) that are overdue or due in the next 3 days
  const dueOf = t => { const cs = L.staged(t) && L.curStage(t); return (cs && cs.due) || t.due || ''; }, teamTurn = t => t.status !== 'done' && !needsClient(t) && (L.staged(t) ? (L.curStage(t) || {}).owner !== 'client' : t.owner !== 'client');
  const soon = new Date(Date.now() + 3 * 864e5 + 8 * 3600e3).toISOString().slice(0, 10), mineOnly = !isAdmin();
  const mine = t => !mineOnly || t.assignee === S.me || (t.stages || []).some(x => x.assignee === S.me);
  const dueList = open.filter(t => teamTurn(t) && mine(t) && dueOf(t) && dueOf(t) <= soon).sort((a, b) => dueOf(a).localeCompare(dueOf(b)));
  const dueTxt = d => d < TODAY ? 'Overdue · was due ' + dshort(d) : d === TODAY ? 'Due today' : 'Due ' + dlong(d).replace(/, \d{4}$/, '');
  const dueItems = dueList.map(t => '<div class="carow"><span class="oico' + (dueOf(t) < TODAY ? ' gold' : '') + '">' + I(wsIcon(svcOf(t.svc))) + '</span><span class="cat"><b>' + esc(t.title) + '</b><span class="small ' + (dueOf(t) < TODAY ? 'goldtxt' : 'muted') + '">' + esc(short(svcOf(t.svc))) + ' · ' + dueTxt(dueOf(t)) + '</span></span><span class="row" style="gap:10px;flex-wrap:nowrap">' + (staged(t) ? whoAv(c, t) : avatar(t.assignee)) + btn('Open', 'task', { id: t.id, cid: c.id }, 'ghost') + '</span></div>');
  const done = open.filter(t => t.status === 'done').length, pct = open.length ? Math.round(done / open.length * 100) : 0, wc = open.filter(needsClient).length;
  const kr = komOn(c) || (c.engSvcs || []).length ? komRows(c) : {}, kb = Object.values(kr).filter(K => !K.eng), kn = kb.reduce((a, K) => a + (K.n || 0), 0), kof = kb.reduce((a, K) => a + (K.of || 0), 0);
  const ws = wsList(c).filter(s => s.billing !== 'prep' || c.prep === 'open').map(s => { const m = s.adhoc || freeWs(s) ? 0 : s.billing === 'monthly' ? currentMonth(c) : 1, list = wsTasks(c, s.id, m), ok = wsOpenFor(c, s, m), d = list.filter(t => t.status === 'done').length;
    const K = kr[s.id]; if (K && !list.length) return '<button class="cdrow" data-a="' + (K.eng ? 'open-ws' : 'dv-kom') + '" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="1" data-svc="' + esc(s.id) + '">' + I(K.eng ? 'chat' : 'camera') + '<span class="ell">' + esc(short(s)) + '</span><span class="num muted">' + esc(K.count) + '</span>' + I('chev', 'sm') + '</button>';
    return '<button class="cdrow" data-a="open-ws" data-cid="' + c.id + '" data-id="' + esc(s.id) + '" data-m="' + (m || 1) + '">' + I(wsIcon(s)) + '<span class="ell">' + esc(short(s)) + (s.billing === 'monthly' && !s.adhoc && mOther(c, m) ? ' <span class="small muted">· ' + mOther(c, m) + '</span>' : '') + '</span><span class="num muted">' + (ok ? '' : I('lock', 'sm') + ' ') + d + ' / ' + list.length + '</span>' + I('chev', 'sm') + '</button>'; }).join('');
  const when = v => { const d = new Date(v), t = d.toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit' }), y = new Date(); y.setDate(y.getDate() - 1); return (d.toDateString() === new Date().toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3)) + ', ' + t; };
  const feed = S.feed.filter(e => e.cid === c.id && !e.priv && !e.rem && canRead(e, viewer())).slice(0, 5);
  const sec = t => '<div class="csec"><h2>' + t + '</h2><span></span></div>';
  const links = [['work', 'layers', 'View deliverables'], ['files', 'folder', 'View files'], ['activity', 'clock', 'View all activity']].concat(isAdmin() ? [['invoices', 'receipt', 'View invoices']] : []);
  return '<div class="covgrid"><div class="stack" style="gap:18px">' + sec('Needs the team') + '<div class="card cabox">' + (items.join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing needs the team right now.</p>') + '</div>' +
    sec(isAdmin() ? 'Tasks due soon' : 'Your tasks due soon') + '<div class="card cabox">' + (dueItems.join('') || '<p class="muted" style="margin:0;padding:8px 4px">Nothing due in the next 3 days.</p>') + '</div>' +
    sec('Project progress') + '<div class="stack" style="gap:10px"><div class="row between"><span>' + (!open.length && kof ? '<b>' + kn + ' of ' + kof + '</b> KOM reels posted' : '<b>' + done + ' of ' + open.length + '</b> tasks completed') + (wc ? ' <span class="small muted">· ' + wc + ' waiting on the client</span>' : '') + '</span><span>' + (!open.length && kof ? Math.round(kn / kof * 100) : pct) + '%</span></div><div class="obar"><i style="width:' + (!open.length && kof ? Math.round(kn / kof * 100) : pct) + '%"></i></div></div><div class="card cabox" style="padding:4px 18px">' + (ws || '<p class="muted" style="margin:8px 0">Deliverables appear once the quotation is accepted.</p>') + '</div></div>' +
    '<div class="stack cside" style="gap:18px">' + sec('Recent updates') + '<div class="ctl">' + (feed.map(e => '<div class="ctli"><span class="dot"></span><span>' + esc(e.text) + '<span class="small muted" style="display:block">' + esc(e.who ? e.who + ' · ' : '') + when(e.at) + '</span></span></div>').join('') || '<p class="muted" style="margin:0">Nothing yet.</p>') + '</div>' +
    '<div class="clinks">' + links.map(([t, ic, l]) => '<button class="cdrow" data-a="ctab" data-t="' + t + '">' + I(ic) + '<span>' + l + '</span><span></span>' + I('chev', 'sm') + '</button>').join('') + '</div></div></div>' +
    '<div class="grid g2"><div class="card stack"><h2>Client details</h2><p class="small muted" style="margin:0">Shared by all of ' + esc(c.company) + '\'s projects.</p>' + field('d-company', 'Company', c.company) + field('d-contact', 'Contact person', c.contact) + field('d-email', 'Google email (used to sign in)', c.email, 'email') + field('d-phone', 'Phone', c.phone) + field('d-website', 'Website', c.website) + '<div>' + btn('Save details', 'save-details') + '</div></div>' +
    (isAdmin() ? '<div class="card stack"><h2>More people who can sign in</h2><p class="small muted" style="margin:0">Everyone here gets their own Google login and sees all of ' + esc(c.company) + '\'s projects. Untick Emails for someone who only needs to look in now and then.</p>' +
      (c.contacts || []).map(z => '<div class="row between" style="gap:8px;flex-wrap:wrap"><span><b>' + esc(z.name || z.email) + '</b><br><span class="small muted">' + esc(z.email) + '</span></span><span class="row" style="gap:8px"><label class="opt" style="padding:4px 8px"><input type="checkbox" data-ctmail="' + esc(z.email) + '"' + (z.mail !== false ? ' checked' : '') + '><span class="small">Emails</span></label>' + btn('Invite', 'invite-open', { cid: c.id, email: z.email }, 'quiet') + btn('Remove', 'contact-del', { email: z.email }, 'quiet') + '</span></div>').join('') +
      '<div class="meta">' + field('ct-name', 'Name', '') + field('ct-email', 'Google email', '', 'email') + '</div><div>' + btn(I('plus', 'sm') + 'Add person', 'contact-add', {}, 'ghost') + '</div></div>' : '') +
    (isAdmin() ? brandsCard(c) : '') +
    '<div class="stack" style="gap:16px"><div class="card stack"><h2>This project</h2>' + (isAdmin() ? field('d-project', 'Project name', pname(c)) + '<div>' + btn('Save project name', 'save-details', {}, 'ghost') + '</div>' : '<b>' + esc(pname(c)) + '</b>') + '</div>' + inviteCard(c) + '</div></div>' + notesCard(c) + (isAdmin() ? dangerZone(c) : '');
}
/* brands: the account's brands, who looks after each, who gets the brand emails and the billing emails, and which brand each deliverable is */
const myEmail = c => { const k = String((D && D.me && D.me.key) || ''), p = k.split(':'); return (p.length > 2 ? p.slice(2).join(':') : c.email || '').toLowerCase(); };
const myBrands = c => S.role === 'client' ? ((L.cPeople(c).find(z => z.email === myEmail(c)) || {}).brands || []) : [];
// is this item the signed-in client person's? (staff: always)
const mineB = (c, b) => S.role !== 'client' || L.isMine(c, myEmail(c), b);
// split views only make sense when brands are set and this person looks after some but not all of them
const splitOn = c => S.role === 'client' && (c.brands || []).length > 1 && myBrands(c).length > 0 && myBrands(c).length < c.brands.length;
// the brand a client person is looking at: her own brand to start with (All for someone with both or none); true = all brands
const everyone = c => { if (S.role !== 'client' || (c.brands || []).length < 2) return true; const v = (S.cBrand || {})[c.aid]; if (v === 'all') return true; if (v && c.brands.includes(v)) return v; const mb = myBrands(c); return mb.length === 1 ? mb[0] : true; };
const inSel = (sel, b) => sel === true || sel === undefined || !b || b === sel;
const tB = (c, t) => L.taskBrand(c, t);
// who on the client side has an item: "You", or the person who looks after its brand
function cWho(c, b) { const own = b ? L.brandOwners(c, b) : []; if (S.role === 'client') return mineB(c, b) ? 'You' : (own.map(z => z.name.split(' ')[0]).join(' or ') || 'You'); return own.length ? own.map(z => z.name.split(' ')[0]).join(' or ') : (c.contact || 'Client'); }
function mineToggleBar(c) { const t = mineToggle(c); return t ? '<div class="row" style="justify-content:flex-end;margin-bottom:-6px">' + t + '</div>' : ''; }
function mineToggle(c) { if (S.role !== 'client' || (c.brands || []).length < 2) return ''; const sel = everyone(c), mb = myBrands(c), order = mb.concat(c.brands.filter(b => !mb.includes(b)));
  return '<div class="seg" role="group" aria-label="Brand">' + order.map(b => '<button data-a="c-brand" data-v="' + esc(b) + '" aria-pressed="' + (sel === b) + '">' + esc(b) + '</button>').join('') + '<button data-a="c-brand" data-v="all" aria-pressed="' + (sel === true) + '">All</button></div>'; }
function brandsCard(c) {
  const bs = c.brands || [], ppl = L.cPeople(c), lines = [...c.quote.lines, ...c.extra].filter((s, i, a) => a.findIndex(z => z.id === s.id) === i);
  const sel = (id, cur, auto) => '<select data-sbrand="' + esc(id) + '" aria-label="Brand"><option value=""' + (!cur ? ' selected' : '') + '>Auto' + (auto ? ': ' + esc(auto) : ': shared') + '</option>' + bs.map(b => '<option' + (cur === b ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '<option value="-"' + (cur === '-' ? ' selected' : '') + '>Shared (both brands)</option></select>';
  return '<div class="card stack bcard"><h2>Brands</h2><p class="small muted" style="margin:0">For a client with more than one brand. Each person opens on her own brand and gets its emails; anyone can switch to the other brand or All.</p>' +
    field('br-list', 'Brands (separate with commas)', bs.join(', ')) +
    (bs.length ? '<div class="stack" style="gap:8px"><span class="lab">Who looks after each brand</span>' + ppl.map(z => '<div class="row between brow" style="gap:8px;flex-wrap:wrap"><span><b>' + esc(z.name) + '</b>' + (z.main ? ' <span class="small muted">· main contact</span>' : '') + '<br><span class="small muted">' + esc(z.email) + (z.mail ? '' : ' · emails off') + '</span></span><span class="row" style="gap:6px;flex-wrap:wrap">' +
      bs.map(b => '<label class="opt" style="padding:4px 8px"><input type="checkbox" data-blook="' + esc(z.email) + '" value="' + esc(b) + '"' + (z.brands.includes(b) ? ' checked' : '') + '><span class="small">' + esc(b) + '</span></label>').join('') +
      '<label class="opt" style="padding:4px 8px"><input type="checkbox" data-bmail="' + esc(z.email) + '"' + (z.brandMail ? ' checked' : '') + '><span class="small">Brand emails</span></label></span></div>').join('') +
      '<p class="small muted" style="margin:0">Untick Brand emails for someone who looks after a brand but shouldn\'t get its emails. A brand nobody looks after emails everyone.</p></div>' +
      '<div class="stack" style="gap:6px"><span class="lab">Proposals, invoices and payments go to</span><div class="row" style="gap:6px 12px;flex-wrap:wrap">' + ppl.map(z => '<label class="opt" style="padding:4px 8px"><input type="checkbox" data-bill="' + esc(z.email) + '"' + ((c.billTo || []).includes(z.email) ? ' checked' : '') + '><span class="small">' + esc(z.name) + '</span></label>').join('') + '</div><p class="small muted" style="margin:0">Tick none to send them to everyone with Emails on.</p></div>' +
      (lines.length ? '<div class="stack" style="gap:6px"><span class="lab">Deliverables in ' + esc(pname(c)) + '</span>' + lines.map(s => '<div class="row between" style="gap:8px;flex-wrap:nowrap"><span>' + esc(short(s)) + '</span>' + sel(s.id, (c.svcBrand || {})[s.id] || '', L.brandIn(c, s.name)) + '</div>').join('') + '<p class="small muted" style="margin:0">Auto goes by the name. A task whose name says a brand follows its name.</p></div>' : '') : '') +
    '<div>' + btn('Save brands', 'brands-save') + '</div></div>';
}
/* ---------- Reports: by type (social media, ads; KOMs and live stream to come), one report per month for each ---------- */
const nf = v => v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-SG', { maximumFractionDigits: 2 });
const pf = v => v === null || v === undefined || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1) + '%';
const z0 = v => Number(v) || 0;
// engagement: Meta's own figure when entered, otherwise interactions ÷ reach (Instagram) or ÷ viewers (Facebook)
// engagement is Meta's own figure, as entered; nothing is worked out here
const igEng = g => g && g.eng !== null && g.eng !== undefined && g.eng !== '' ? +g.eng : null;
const fbEng = igEng;
const hasVals = g => !!g && Object.values(g).some(v => v !== null && v !== undefined);
function repTotals(r) { const t = { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 }; (r.posts || []).forEach(q => { ['views', 'likes', 'comments', 'shares'].forEach(k => { t[k] += z0((q.ig || {})[k]) + z0((q.fb || {})[k]); }); t.saves += z0((q.ig || {}).saves); }); return t; }
// a month's average engagement on each platform (the average of its posts)
const repEngAvg = (r, net) => { const v = (r.posts || []).map(q => net === 'ig' ? (hasVals(q.ig) ? igEng(q.ig) : null) : (hasVals(q.fb) ? fbEng(q.fb) : null)).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
// the reports a project has: ticked by an admin, or worked out from its services
const REP_TYPES = [['ads', 'Advertising'], ['social', 'Social Media'], ['live', 'Live Stream'], ['kom', 'KOMs']]; // this order is the order of the switch; the first one shown opens by default
function repTypesOf(c) {
  if (c.repTypes) return c.repTypes;
  const names = [...(c.quote || {}).lines || [], ...(c.extra || [])].map(l => (l.name || '') + ' ' + (l.id || '')).join(' | ');
  return { social: /social media post|content creation|social media (management|manage)/i.test(names) || !!Object.keys(c.reports || {}).length,
    ads: /\bads\b|advertis|paid media/i.test(names) || !!Object.keys(c.adReports || {}).length || !!c.leadsSheet,
    kom: komOn(c), live: (c.tasks || []).some(t => t.live) || /live ?stream/i.test(names) };
}
// a month of a report type: the social media report or the ads report
const repStore = (c, kind) => (kind === 'ads' ? c.adReports : c.reports) || {};
const repMonths = (c, kind) => Object.keys(repStore(c, kind)).filter(k => S.role !== 'client' || repStore(c, kind)[k].pub).sort();
// what the leads list shows for a month: how many, how many booked, closed and for how much
function leadStats(c, ym) { const rows = ((c.leads || {}).rows || []).filter(l => leadYm(l) === ym), st = rows.map(l => leadSt(c, l)); return { n: c.leadsSheet ? rows.length : null, booked: st.filter(v => v.st === 'booked' || v.st === 'met').length, closed: st.filter(v => v.st === 'closed').length, amt: st.filter(v => v.st === 'closed').reduce((t, v) => t + (v.amt || 0), 0) }; }
const cmpFold = (inner, note) => '<details class="card rfold" data-fold="cmp"' + (S.cmpOpen ? ' open' : '') + '><summary><h2 style="margin:0">Comparison Report</h2>' + I('chev') + '</summary><div class="stack" style="margin-top:12px">' + inner + (note ? '<p class="small muted" style="margin:0">' + note + '</p>' : '') + '</div></details>';
function repCompare(c, cur, kind) {
  const all = kind === 'ads' ? [...new Set(repMonths(c, 'ads').concat(leadMonths(c)))].sort() : repMonths(c, 'social'), i = all.indexOf(cur), end = Math.max(i + 1, all.length), ks = all.slice(Math.max(0, Math.min(i, end - 6)), Math.min(end, Math.max(i, 0) + 6)).slice(-6);
  if (ks.length < 2) return cmpFold('<p class="small muted" style="margin:0">' + (S.role === 'client' ? 'From next month, you will see each month side by side here, with charts.' : 'Once there are two months, they show side by side here, with charts.') + '</p>');
  const chg = (a, b) => a === null || b === null || a === undefined || b === undefined ? '' : a > b ? ' <span class="ok">▲</span>' : a < b ? ' <span class="goldtxt">▼</span>' : '';
  const chgLow = (a, b) => a === null || b === null ? '' : a < b ? ' <span class="ok">▼</span>' : a > b ? ' <span class="goldtxt">▲</span>' : '';
  const row = (l, vals, fmt, low) => vals.some(v => v !== null && v !== undefined) ? '<tr><td>' + l + '</td>' + vals.map((v, j) => '<td class="' + (ks[j] === cur ? 'cur' : '') + '">' + (v !== null && v !== undefined ? fmt(v) : '—') + (j && v !== null && v !== undefined ? (low ? chgLow : chg)(v, vals[j - 1]) : '') + '</td>').join('') + '</tr>' : '';
  const pct = v => (Math.round(v * 10) / 10) + '%', n0 = v => nf(Math.round(v)), mny = v => '$' + Math.round(v).toLocaleString('en-SG'), x1 = v => (Math.round(v * 10) / 10) + '×';
  const head = '<div class="rcmpwrap"><table class="rcmp"><thead><tr><th></th>' + ks.map(k => '<th class="' + (k === cur ? 'cur' : '') + '">' + MONTHS[Number(k.slice(5)) - 1].slice(0, 3) + ' ' + k.slice(2, 4) + '</th>').join('') + '</tr></thead><tbody>';
  if (kind === 'ads') {
    const R = ks.map(k => repStore(c, 'ads')[k] || {}), sp = ks.map(k => repAdSpend(c, k)), res = ks.map(k => repAdRes(c, k)), LS = ks.map(k => leadStats(c, k));
    const lbl = (R.find(r => r.adsLabel) || {}).adsLabel || 'Results', perL = lbl.toLowerCase().replace(/s$/, ''), cpl = sp.map((v, j) => v !== null && res[j] ? v / res[j] : null);
    const ln = LS.map(z => z.n), bk = LS.map(z => c.leadsSheet ? z.booked : null), cd = LS.map(z => c.leadsSheet ? z.closed : null), am = LS.map(z => c.leadsSheet ? z.amt : null);
    const conv = LS.map(z => z.n ? z.closed / z.n * 100 : null), roas = am.map((v, j) => v !== null && sp[j] ? v / sp[j] : null);
    const charts = '<div class="rcharts">' + repChart('Ads spent', ks, cur, sp, mny) + repChart(lbl + ' (from the ads)', ks, cur, res, n0) + repChart('Cost per ' + perL, ks, cur, cpl, v => '$' + v.toFixed(2)) + (c.leadsSheet ? repChart('Booked appts', ks, cur, bk, n0) + repChart('Closed deals', ks, cur, cd, n0) + repChart('Amount closed', ks, cur, am, mny) + repChart('Return on ad spend', ks, cur, roas, x1) : '') + '</div>';
    return cmpFold(charts + head + row('Ads spent', sp, m2) + row(esc(lbl) + ' (from the ads)', res, nf) + row('Cost per ' + esc(perL), cpl, m2, true) + row('Leads in the list', ln, nf) + row('Booked appts', bk, nf) + row('Closed deals', cd, nf) + row('Amount closed', am, m2) + row('Conversion (closed ÷ leads)', conv, pct) + row('Return on ad spend', roas, x1) + '</tbody></table></div>',
      'Up to the last 6 months.' + (c.leadsSheet ? ' Booked (Booked appt or Met Client), closed and the amount come from the lead statuses, counted in the month the lead came in. Return on ad spend is the amount closed divided by what was spent.' : ''));
  }
  const R = ks.map(k => c.reports[k]), T = R.map(repTotals);
  const charts = '<div class="rcharts">' + repChart('Views', ks, cur, T.map(t => t.views), n0) + repChart('Likes, comments, shares and saves', ks, cur, T.map(t => t.likes + t.comments + t.shares + t.saves), n0) + repChart('Instagram engagement (average)', ks, cur, R.map(r => repEngAvg(r, 'ig')), pct) + repChart('Facebook engagement (average)', ks, cur, R.map(r => repEngAvg(r, 'fb')), pct) + '</div>';
  return cmpFold(charts + head + row('Posts', R.map(r => (r.posts || []).length), nf) + ['views', 'likes', 'comments', 'shares', 'saves'].map(k => row(k[0].toUpperCase() + k.slice(1), T.map(t => t[k]), nf)).join('') + row('Instagram engagement (average)', R.map(r => repEngAvg(r, 'ig')), pf) + row('Facebook engagement (average)', R.map(r => repEngAvg(r, 'fb')), pf) + '</tbody></table></div>', 'Up to the last 6 months. Tap a month at the top to open its full report.');
}
// small bar charts for the month-by-month view: one bar per month, the open month highlighted
function repChart(title, ks, cur, vals, fmt) {
  if (!vals.some(v => v !== null && v !== undefined)) return '';
  const W = 260, H = 120, top = 18, bot = 20, n = ks.length, mx = Math.max(...vals.map(v => v || 0)) || 1, gap = 10, bw = Math.min(38, (W - gap * (n + 1)) / n), x0 = (W - (bw * n + gap * (n - 1))) / 2;
  const bars = vals.map((v, j) => { const h = v ? (H - top - bot) * v / mx : 0, x = x0 + j * (bw + gap), y = H - bot - h, on = ks[j] === cur;
    return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(h, v === 0 ? 1 : 0).toFixed(1) + '" rx="3" class="' + (on ? 'on' : '') + '"><title>' + esc(MONTHS[Number(ks[j].slice(5)) - 1] + ': ' + (v === null || v === undefined ? '—' : fmt(v))) + '</title></rect>' +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" class="rv">' + (v === null || v === undefined ? '—' : esc(fmt(v))) + '</text>' +
      '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 5) + '" class="rm">' + MONTHS[Number(ks[j].slice(5)) - 1].slice(0, 3) + '</text>'; }).join('');
  return '<div class="rchart"><span class="small muted">' + esc(title) + '</span><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + '">' + '<line x1="0" x2="' + W + '" y1="' + (H - bot) + '" y2="' + (H - bot) + '" class="rax"/>' + bars + '</svg></div>';
}
const repAdSpend = (c, ym) => { const r = (c.adReports || {})[ym] || {}; if (r.ads && r.ads.spend !== null && r.ads.spend !== undefined) return r.ads.spend; const mo = ((c.ads || {}).months || {})[ym]; return mo && mo.actual !== undefined && mo.actual !== null ? mo.actual : mo && mo.spentGross !== undefined ? mo.spentGross : null; };
const repAdRes = (c, ym) => { const r = (c.adReports || {})[ym] || {}; if (r.ads && r.ads.results !== null && r.ads.results !== undefined) return r.ads.results; const mo = ((c.ads || {}).months || {})[ym]; return mo && mo.actualRes !== undefined && mo.actualRes !== null ? mo.actualRes : null; };
function shrinkCover(file) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = () => rej(new Error('unreadable')); fr.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 480 / img.width, 600 / img.height), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); res(cv.toDataURL('image/jpeg', 0.8)); }; img.onerror = () => rej(new Error('not an image')); img.src = fr.result; }; fr.readAsDataURL(file); });
}
// leads from ads (read from the client's linked Google Sheet): the month a lead came in, in Singapore time
const leadYm = l => l.at ? new Date(Date.parse(l.at) + 8 * 3600e3).toISOString().slice(0, 7) : '';
const leadMonths = c => c.leads ? [...new Set((c.leads.rows || []).map(leadYm).filter(Boolean))] : [];
const waLink = ph => { let d = String(ph || '').replace(/\D/g, ''); if (d.length === 8) d = '65' + d; return d ? 'https://wa.me/' + d : ''; };
const phFmt = ph => { const d = String(ph || '').replace(/\D/g, ''); return d.length === 10 && d.startsWith('65') ? '+65 ' + d.slice(2, 6) + ' ' + d.slice(6) : d.length === 8 ? d.slice(0, 4) + ' ' + d.slice(4) : ph || ''; };
const srcLabel = v => /^(ig|insta)/i.test(v || '') ? 'IG' : /^(fb|face)/i.test(v || '') ? 'FB' : (v || '—');
const LEAD_ST = [['new', 'New'], ['contacted', 'Contacted'], ['replied1', '1st Replied'], ['followed', 'Followed up'], ['replied2', '2nd Replied'], ['booked', 'Booked appt'], ['met', 'Met Client'], ['closed', 'Closed deal'], ['rejected', 'Rejected'], ['mia', 'No Response'], ['kiv', 'Keep in View'], ['na', 'Not applicable']];
const leadSt = (c, l) => { const v = (c.leadStat || {})[l.id] || { st: 'new' }; return v.st === 'pending' ? Object.assign({}, v, { st: 'contacted' }) : v; };
const leadStName = st => (LEAD_ST.find(z => z[0] === st) || [])[1] || st;
// statuses that ask for more: a date and a reminder, the appointment, the meeting, the amount, notes
const LEAD_ASK = { na: 1, contacted: 1, replied1: 1, replied2: 1, followed: 1, booked: 1, met: 1, closed: 1, rejected: 1, mia: 1, kiv: 1 };
const d8s = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
// client Overview: a nudge when leads from ads have not been followed up yet (still New), with a button straight to them
function leadsNudge() {
  return cProjects().filter(c => c.leadsSheet && c.leads).map(c => { const fresh = (c.leads.rows || []).filter(l => leadSt(c, l).st === 'new'); if (!fresh.length) return '';
    return '<div class="card row between prepcard"><span class="row" style="gap:12px;flex-wrap:nowrap">' + I('users') + '<span><b>' + fresh.length + ' new lead' + (fresh.length === 1 ? '' : 's') + ' from your ads to follow up</b><br><span class="small muted">The newest came in ' + esc(agoText(fresh[0].at).replace(/^Just/, 'just')) + (cProjects().length > 1 ? ' · ' + esc(c.name) : '') + '. Tap a number to WhatsApp them, then set their status.</span></span></span>' + btn('Open leads', 'leads-go', { cid: c.id, m: leadYm(fresh[0]) }) + '</div>'; }).join('');
}
// the lead funnel for a month: how far each lead has got. A lead counts at every stage up to the furthest it reached,
// so a lead now Rejected after a meeting still counts as Replied and Met.
const FUNNEL = [['replied1', '1st Replied'], ['followed', 'Followed up'], ['replied2', '2nd Replied'], ['booked', 'Booked appt'], ['met', 'Met Client'], ['closed', 'Closed deal']];
function leadDob(v) {
  const t = String(v || '').trim(); if (!t) return null; let y, m, d;
  if (/^\d{5}$/.test(t)) { const z = new Date(Date.UTC(1899, 11, 30) + Number(t) * 864e5); y = z.getUTCFullYear(); m = z.getUTCMonth() + 1; d = z.getUTCDate(); } // a spreadsheet date number
  else { let k = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (k) { y = +k[1]; m = +k[2]; d = +k[3]; }
    else if ((k = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) { const a = +k[1], b = +k[2]; y = +k[3]; if (a > 12) { d = a; m = b; } else if (b > 12) { m = a; d = b; } } // day and month only when it cannot be read both ways
    else if ((k = t.match(/(19|20)\d{2}/))) y = +k[0]; }
  if (!y || y < Number(TODAY.slice(0, 4)) - 100 || y > Number(TODAY.slice(0, 4))) return null; // a made-up year (like 1905) shows no age
  const now = TODAY.split('-').map(Number); let age = now[0] - y; if (m && d && (now[1] < m || (now[1] === m && now[2] < d))) age--;
  return { y, m, d, age, exact: !!(m && d), label: m && d ? String(d).padStart(2, '0') + ' ' + MONTHS[m - 1].slice(0, 3) + ' ' + y : String(y) };
}
function leadFunnel(c, ym) {
  if (!c.leadsSheet) return '';
  const rows = ((c.leads || {}).rows || []).filter(l => leadYm(l) === ym); if (!rows.length) return '';
  const rank = st => FUNNEL.findIndex(z => z[0] === st);
  const far = rows.map(l => Math.max(rank(leadSt(c, l).st), ...((c.leadLog || {})[l.id] || []).map(z => rank(z.st))));
  const stages = [['Total leads', rows.length]].concat(FUNNEL.map(([, n], i) => [n, far.filter(f => f >= i).length])), top = rows.length;
  const lost = rows.map(l => leadSt(c, l).st), lostTxt = [['rejected', 'Rejected'], ['mia', 'No Response'], ['kiv', 'Keep in View'], ['na', 'Not applicable']].map(([k, n]) => [n, lost.filter(x => x === k).length]).filter(z => z[1]);
  return '<div class="card stack" id="funnelcard"><div class="row between" style="flex-wrap:wrap;gap:8px"><h2 style="margin:0">Lead funnel</h2><span class="small muted">' + esc(ymLabel(ym)) + '</span></div>' +
    '<div class="funnel">' + stages.map(([n, v], i) => '<div class="frow"><span class="fl">' + (i ? i + 1 + '. ' : '1. ') + esc(n) + '</span><span class="fbar"><span class="ff f' + i + '" style="width:' + (top ? Math.max(v ? 2 : 0, v / top * 100) : 0).toFixed(1) + '%"></span></span><b class="fv num">' + v + '</b><span class="fp small muted">' + (i ? (top ? Math.round(v / top * 100) : 0) + '%' : '') + '</span></div>').join('') + '</div>' +
    '<p class="small muted" style="margin:0">Each lead counts at every stage up to the furthest it has reached, from its status and its activity.' + (lostTxt.length ? ' Dropped out so far: ' + lostTxt.map(z => z[1] + ' ' + z[0]).join(', ') + '.' : '') + '</p></div>';
}
function leadsCard(c, ym) {
  if (!c.leadsSheet) return '';
  const L0 = c.leads || { rows: [] }, rows = (L0.rows || []).filter(l => leadYm(l) === ym), adm = isAdmin() && S.role !== 'client';
  const when = l => { if (!l.at) return '—'; const d = new Date(Date.parse(l.at) + 8 * 3600e3).toISOString(); return dFmt(d.slice(0, 10)) + ', ' + hm(d.slice(11, 16)); };
  const canSet = S.role === 'client' || isAdmin(), shown = rows;
  const stCell = l => { const v = leadSt(c, l), dd = ' data-id="' + esc(l.id) + '" data-cid="' + esc(c.id) + '" data-name="' + esc(l.name) + '"';
    if (!canSet) return '<span class="lst st-' + v.st + '">' + esc(leadStName(v.st)) + '</span>';
    return '<span class="lstwrap"><button class="lst st-' + v.st + '" data-a="lead-stmenu"' + dd + ' aria-haspopup="true" aria-label="Status of ' + esc(l.name) + ': ' + esc(leadStName(v.st)) + '">' + esc(leadStName(v.st)) + I('chev', 'sm') + '</button>' +
      (S.menu === 'lead:' + l.id ? '<div class="menu lstmenu" role="menu">' + LEAD_ST.map(z => '<button class="mi" role="menuitem" data-a="lead-pick" data-st="' + z[0] + '"' + dd + '><span class="lst st-' + z[0] + '">' + z[1] + '</span>' + (z[0] === v.st ? I('tick', 'sm') : '') + '</button>').join('') + '</div>' : '') + '</span>'; };
  const amtLine = l => { const v = leadSt(c, l), late = v.remindOn && v.remindOn <= TODAY;
    const amtBtn = lab => canSet ? '<button class="link small" data-a="lead-pick" data-st="closed" data-id="' + esc(l.id) + '" data-cid="' + esc(c.id) + '" data-name="' + esc(l.name) + '">' + lab + '</button>' : '';
    const t = v.st === 'closed' ? (v.amt ? '<b class="num">' + m2(v.amt) + '</b> closed ' + amtBtn('Change') : amtBtn('Add the amount') || 'Amount to come') : v.st === 'booked' && v.appt ? 'Appt ' + esc(d8s(v.appt.date)) + (v.appt.time ? ', ' + esc(hm(v.appt.time)) : '') + (v.appt.loc ? ' · ' + esc(v.appt.loc) : '') : v.st === 'met' && v.met ? 'Met ' + esc(d8s(v.met.date)) + (v.met.time ? ', ' + esc(hm(v.met.time)) : '') : v.remindOn ? (late ? 'Follow up now' : 'Follow up ' + esc(d8s(v.remindOn))) : v.date ? esc(d8s(v.date)) : '';
    return t ? '<div class="small lamt st-' + v.st + (late ? ' late' : '') + '">' + t + '</div>' : ''; };
  const noteBtn = l => { const n = ((c.leadNotes || {})[l.id] || []).length; return canSet || n ? '<button class="lnote' + (n ? ' has' : '') + '" data-a="lead-notes" data-cid="' + esc(c.id) + '" data-id="' + esc(l.id) + '" data-name="' + esc(l.name) + '" title="Notes on ' + esc(l.name) + '" aria-label="Notes on ' + esc(l.name) + (n ? ' (' + n + ')' : '') + '">' + I('note', 'sm') + (n ? '<span>' + n + '</span>' : '') + '</button>' : ''; };
  const body = rows.length ? '<div class="rcmpwrap"><table class="rcmp leads"><thead><tr><th class="lsn">S/N</th><th>Date submitted</th><th>Name</th><th>' + (canSet || Object.keys(c.leadNotes || {}).length ? '<span class="lsth">Status</span>' : 'Status') + '</th><th>Contact</th><th>Email</th><th>Campaign</th><th>Source</th></tr></thead><tbody>' + shown.map((l, i) => '<tr><td class="lsn">' + (rows.length - i) + '</td><td>' + esc(when(l)) + '</td><td>' + esc(l.name || '—') + '</td><td><span class="row" style="gap:6px;flex-wrap:nowrap">' + noteBtn(l) + stCell(l) + '</span>' + amtLine(l) + '</td><td>' + (l.phone ? '<a class="lbtn wa" href="' + esc(waLink(l.phone)) + '" target="_blank" rel="noopener" title="WhatsApp ' + esc(l.name) + '">' + I('chat', 'sm') + esc(phFmt(l.phone)) + '</a>' : '—') + '</td><td>' + (l.email ? '<a class="lbtn" href="mailto:' + esc(l.email) + '" title="Email ' + esc(l.name) + '">' + I('send', 'sm') + esc(l.email) + '</a>' : '—') + '</td><td>' + esc(l.campaign || '—') + '</td><td><span class="lsrc ' + srcLabel(l.source).toLowerCase() + '">' + esc(srcLabel(l.source)) + '</span></td></tr>').join('') + '</tbody></table></div>' : '<p class="muted" style="margin:0">No leads came in this month.</p>';
  const by = ['IG', 'FB'].map(k => [k, rows.filter(l => srcLabel(l.source) === k).length]).filter(z => z[1]);
  const cl = rows.map(l => leadSt(c, l)).filter(v => v.st === 'closed'), clAmt = cl.reduce((t, v) => t + (v.amt || 0), 0), fresh = rows.filter(l => leadSt(c, l).st === 'new').length;
  return '<div class="card stack" id="leadscard"><div class="row between" style="flex-wrap:wrap;gap:8px"><h2 style="margin:0">Leads from ads</h2><span class="small muted">' + rows.length + ' lead' + (rows.length === 1 ? '' : 's') + (by.length ? ' · ' + by.map(z => z[1] + ' ' + z[0]).join(' · ') : '') + (fresh ? ' · <b class="goldtxt">' + fresh + ' new</b>' : '') + (cl.length ? ' · <b class="ok">' + cl.length + ' closed, ' + m2(clAmt) + '</b>' : '') + '</span></div>' + body +
    '<p class="small muted" style="margin:0">' + (L0.at ? 'Updated ' + esc(agoText(L0.at).replace(/^Just/, 'just')) + ' from the leads sheet. ' : 'Reading the leads sheet… ') + 'Tap a number to open WhatsApp, or an email to write to them.' + (adm && L0.err ? ' <span class="warnline">' + esc(L0.err) + '</span> ' + btn('Check now', 'leads-check', { cid: c.id }, 'quiet') : '') + '</p></div>';
}
function reportsPage(c, staffSide) {
  const ed = staffSide && isAdmin(), T = repTypesOf(c);
  // the types this viewer sees: the client only those with something shared (or leads)
  const types = REP_TYPES.filter(([k]) => T[k] && (staffSide || (k === 'social' ? repMonths(c, 'social').length : k === 'ads' ? repMonths(c, 'ads').length || leadMonths(c).length : false)));
  const title = staffSide ? '<h2 style="margin:0">Reports</h2>' : '<h1 style="margin:0">Reports</h1>';
  if (!types.length) return '<div class="stack" style="gap:14px"><div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px">' + title + (ed ? btn(I('cog', 'sm') + 'Report types', 'rt-open', {}, 'ghost') : '') + '</div><div class="card"><p class="muted" style="margin:0">' + (staffSide ? 'No reports for this project\'s services. If it needs one, click Report types and tick it.' : 'Your first report will appear here.') + '</p></div></div>';
  if (!types.some(([k]) => k === S.repT)) S.repT = types[0][0];
  const kind = S.repT, label = (REP_TYPES.find(z => z[0] === kind) || [])[1];
  const seg = types.length > 1 ? '<div class="seg" style="align-self:flex-start" aria-label="Report type">' + types.map(([k, l]) => '<button data-a="rt-pick" data-k="' + k + '" aria-pressed="' + (k === kind) + '">' + l + '</button>').join('') + '</div>' : '';
  const intro = { social: staffSide ? 'One report per month: each post on Instagram and Facebook. The client sees a month once you share it.' : 'How your posts did, month by month.', ads: staffSide ? 'One report per month: what was spent and what it brought in, with the leads from the leads sheet. The client sees a month\'s figures once you share it; the leads show as they come in.' : 'What your ads spent and brought in, with the people who signed up.', kom: 'The KOM campaign report: coming soon.', live: 'The live stream report: coming soon.' }[kind];
  const tools = ed && (kind === 'social' || kind === 'ads') ? '<div class="row" style="gap:8px;flex-wrap:nowrap">' + (kind === 'ads' ? btn(I('link', 'sm') + (c.leadsSheet ? 'Leads sheet' : 'Link leads sheet'), 'leads-open', {}, 'ghost') : '') + btn(I('plus', 'sm') + 'New month', 'rp-newask', {}, 'ghost') + '</div>' : '';
  const head = '<div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px"><div>' + title + '</div>' + (ed ? btn(I('cog', 'sm') + 'Report types', 'rt-open', {}, 'quiet') : '') + '</div>' + seg +
    '<div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px"><div><h3 style="margin:0">' + esc(label) + '</h3><p class="muted" style="margin:4px 0 0">' + intro + '</p></div>' + tools + '</div>';
  if (kind === 'kom' || kind === 'live') return '<div class="stack" style="gap:14px">' + head + '<div class="card"><p class="muted" style="margin:0">' + (kind === 'kom' ? 'This report will show the campaign month by month: visits, reels posted and how they did, by brand and by KOM. It is being designed.' : 'This report will show each live session: when, who streamed, viewers and sales, with monthly totals. It is being designed.') + '</p></div></div>';
  const store = repStore(c, kind), own = repMonths(c, kind), all = [...new Set(own.concat(kind === 'ads' ? leadMonths(c) : []))].sort().reverse();
  const key = kind + ':' + c.id; S.repMs = S.repMs || {}; let ym = S.repMs[key] || '';
  if (ym && !all.includes(ym) && !(ed && S.repNew === ym)) ym = '';
  // Social media opens on its latest report; Ads opens on the newest month, so this month's leads are the first thing seen
  ym = ym || (kind === 'ads' ? all[0] : own.slice().reverse()[0] || all[0]) || ''; S.repM = ym;
  if (!ym && !(ed && S.repNew)) return '<div class="stack" style="gap:14px">' + head + '<div class="card"><p class="muted" style="margin:0">' + (staffSide ? 'No ' + label.toLowerCase() + ' reports yet. Click New month to start one.' : 'Your first report will appear here.') + '</p></div></div>';
  ym = ym || S.repNew;
  const months = all.concat(ed && S.repNew && !all.includes(S.repNew) ? [S.repNew] : []).sort().reverse();
  const chips = '<div class="chips">' + months.map(k => '<button class="fchip" data-a="rp-m" data-m="' + k + '" aria-pressed="' + (k === ym) + '">' + ymLabel(k) + (staffSide && store[k] && !store[k].pub ? ' <span class="small muted">· draft</span>' : staffSide && !store[k] ? ' <span class="small muted">· leads only</span>' : '') + '</button>').join('') + '</div>';
  if (!store[ym] && !(ed && S.repNew === ym)) return '<div class="stack" style="gap:14px">' + head + chips + (ed ? '<div class="card row between" style="gap:10px;flex-wrap:wrap"><span class="muted">No ads figures for ' + esc(ymLabel(ym)) + ' yet. Only the leads show so far.</span>' + btn(I('plus', 'sm') + 'Add ' + esc(ymLabel(ym)) + ' figures', 'rp-addm', { m: ym }, 'ghost') + '</div>' : '') + repCompare(c, ym, kind) + leadFunnel(c, ym) + leadsCard(c, ym) + '</div>';
  const r = store[ym] || { ym, posts: [], ads: {} };
  if (ed && S.repEdit === ym && S.repEditK === kind) return '<div class="stack" style="gap:14px">' + head + chips + (kind === 'ads' ? adsEditor(c, r) : repEditor(c, r)) + '</div>';
  return '<div class="stack" style="gap:14px">' + head + chips + (ed ? '<div class="card row between" style="gap:10px;flex-wrap:wrap"><span>' + (r.pub ? pill('approved', 'Shared with the client') + ' <span class="small muted">since ' + dFmt((r.pubAt || '').slice(0, 10)) + '</span>' : pill('todo', 'Draft · the client cannot see it yet')) + '</span><span class="row" style="gap:8px">' + btn(I('edit', 'sm') + 'Edit', 'rp-edit', { m: ym }, 'ghost') + (r.pub ? btn('Take back', 'rp-pub', { m: ym, on: '' }, 'quiet') : btn(I('send', 'sm') + 'Share with the client', 'rp-pub', { m: ym, on: '1' })) + '</span></div>' : '') + (kind === 'ads' ? adsView(c, r) : repView(c, r)) + '</div>';
}
// the ads report for a month: the figures, what the leads turned into, and the leads themselves
function adsView(c, r) {
  const A = r.ads || {}, spend = repAdSpend(c, r.ym), lab = r.adsLabel || 'Results', cpr = spend !== null && z0(A.results) ? spend / z0(A.results) : null, Ls = leadStats(c, r.ym);
  const tiles = [['Spent', spend !== null ? m2(spend) : '—'], ['Reach', nf(A.reach)], ['Impressions', nf(A.impressions)], ['Clicks', nf(A.clicks)], [lab, nf(A.results)], ['Cost per ' + lab.toLowerCase().replace(/s$/, ''), cpr !== null ? m2(cpr) : '—']].filter(([, v]) => v !== '—' && v !== '');
  const tl = ([l, v]) => '<div class="rtile"><span class="small muted">' + esc(l) + '</span><b class="num">' + v + '</b></div>';
  const out = c.leadsSheet ? [['Booked appts', nf(Ls.booked)], ['Closed deals', nf(Ls.closed)], ['Amount closed', m2(Ls.amt)], ['Return on ad spend', spend ? (Math.round(Ls.amt / spend * 10) / 10) + '×' : '—']] : [];
  return '<div class="stack" style="gap:16px">' + repCompare(c, r.ym, 'ads') + '<div class="card stack"><h2 style="margin:0">Ad results</h2>' + (r.summary ? '<p style="margin:0;white-space:pre-wrap">' + esc(r.summary) + '</p>' : '') + '<div class="rtiles">' + tiles.map(tl).join('') + '</div>' + (r.adsNote ? '<p style="margin:0;white-space:pre-wrap">' + esc(r.adsNote) + '</p>' : '') +
    (out.length ? '<span class="lab" style="margin-top:4px">What the leads turned into</span><div class="rtiles">' + out.map(tl).join('') + '</div>' : '') + '</div>' + leadFunnel(c, r.ym) + leadsCard(c, r.ym) + '</div>';
}
function adsEditor(c, r) {
  const f = (id, l, v, t) => '<div class="field"><label for="' + id + '">' + l + '</label><input id="' + id + '" ' + (t === 'n' ? 'type="text" inputmode="decimal" ' : 'type="text" ') + 'value="' + esc(v === null || v === undefined ? '' : v) + '"></div>';
  const A = r.ads || {}, sp = ((c.ads || {}).months || {})[r.ym], has = !!repStore(c, 'ads')[r.ym];
  return '<div class="card stack"><h2 style="margin:0">Ads · ' + ymLabel(r.ym) + '</h2><p class="small muted" style="margin:0">' + (sp && sp.actual !== undefined && sp.actual !== null ? 'Spent comes from the actual ad spend on the Ad spend card (' + m2(sp.actual) + (sp.actualRes !== undefined && sp.actualRes !== null ? ', ' + sp.actualRes + ' results' : '') + '). Fill it in only to show a different figure.' : sp && sp.spentGross !== undefined ? 'Spent comes from what went on the card (' + m2(sp.spentGross) + '). For what the ads really spent, record the actual ad spend on the Ad spend card, or fill it in here.' : 'Copy the figures from Meta Ads Manager. Leave a box empty if it does not apply.') + '</p><div class="rgrid">' + f('rp-ad-spend', 'Spent (S$)', A.spend, 'n') + f('rp-ad-reach', 'Reach', A.reach, 'n') + f('rp-ad-impressions', 'Impressions', A.impressions, 'n') + f('rp-ad-clicks', 'Clicks', A.clicks, 'n') + f('rp-ad-results', 'Results', A.results, 'n') + f('rp-ad-label', 'Results are (e.g. Leads)', r.adsLabel || 'Leads') + '</div>' +
    '<div class="field"><label for="rp-summary">A few words for the client (optional)</label><textarea id="rp-summary" rows="2">' + esc(r.summary || '') + '</textarea></div><div class="field"><label for="rp-ad-note">Note on the ads (optional)</label><textarea id="rp-ad-note" rows="2">' + esc(r.adsNote || '') + '</textarea></div>' +
    '<div class="row" style="gap:8px">' + btn('Save', 'rp-save') + btn('Cancel', 'rp-cancel', {}, 'quiet') + (has && !repStore(c, 'ads')[r.ym].pub ? btn('Delete this month', 'rp-del', { m: r.ym }, 'quiet') : '') + '</div></div>';
}
function repView(c, r) {
  const all = Object.keys(c.reports || {}).filter(k => S.role !== 'client' || c.reports[k].pub).sort(), i = all.indexOf(r.ym), prev = i > 0 ? c.reports[all[i - 1]] : null;
  const T = repTotals(r), P = prev ? repTotals(prev) : null, mon = ymLabel(r.ym);
  const tile = (k, l) => { const d = P ? T[k] - P[k] : null; return '<div class="rtile"><span class="small muted">' + l + '</span><b class="num">' + nf(T[k]) + '</b>' + (P ? '<span class="small ' + (d > 0 ? 'ok' : d < 0 ? 'goldtxt' : 'muted') + '">' + (d > 0 ? '▲ ' + nf(d) : d < 0 ? '▼ ' + nf(-d) : 'Same') + ' vs ' + MONTHS[Number(prev.ym.slice(5)) - 1].slice(0, 3) + '</span>' : '') + '</div>'; };
  const row = (l, v) => '<div class="rrow"><span class="muted">' + l + '</span><b class="num">' + v + '</b></div>';
  const opt = (g, k, l) => g[k] !== null && g[k] !== undefined ? row(l, nf(g[k])) : '';
  const igBox = g => '<div class="rbox"><div class="rbh"><span class="rdot ig"></span>Instagram</div>' + opt(g, 'reach', 'Reach') + opt(g, 'views', 'Views') + opt(g, 'likes', 'Likes') + opt(g, 'comments', 'Comments') + opt(g, 'shares', 'Shares') + opt(g, 'saves', 'Saves') + '<div class="rrow reng"><span>Engagement</span><b class="num">' + pf(igEng(g)) + '</b></div></div>';
  const fbBox = g => '<div class="rbox"><div class="rbh"><span class="rdot fb"></span>Facebook</div>' + opt(g, 'views', 'Views') + opt(g, 'viewers', 'Viewers') + opt(g, 'likes', 'Likes') + opt(g, 'comments', 'Comments') + opt(g, 'shares', 'Shares') + opt(g, 'clicks', 'Link clicks') + '<div class="rrow reng"><span>Engagement</span><b class="num">' + pf(fbEng(g)) + '</b></div></div>';
  const posts = (r.posts || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(q => '<div class="card rpost"><div class="rcover">' + (q.cover ? '<img src="' + esc(q.cover) + '" alt="Cover of ' + esc(q.title) + '">' : '<span class="muted small">No cover yet</span>') + '</div><div class="stack" style="gap:10px;min-width:0"><div><span class="small muted">' + (q.date ? dlong(q.date) : '') + '</span><h3 style="margin:2px 0 0">' + esc(q.title || 'Post') + '</h3>' + (q.link ? '<a class="small" href="' + esc(q.link) + '" target="_blank" rel="noopener">View the post</a>' : '') + '</div><div class="rboxes">' + (hasVals(q.ig) ? igBox(q.ig) : '') + (hasVals(q.fb) ? fbBox(q.fb) : '') + '</div></div></div>').join('');
  return '<div class="stack" style="gap:16px">' + repCompare(c, r.ym, 'social') + '<div class="card stack"><div class="row between"><h2 style="margin:0">Social Media Posts</h2><span class="small muted">' + (r.posts || []).length + ' post' + ((r.posts || []).length === 1 ? '' : 's') + '</span></div>' + (r.summary ? '<p style="margin:0;white-space:pre-wrap">' + esc(r.summary) + '</p>' : '') +
    '<div class="rtiles">' + tile('views', 'Views') + tile('likes', 'Likes') + tile('comments', 'Comments') + tile('shares', 'Shares') + tile('saves', 'Saves') + '</div></div>' +
    (posts ? '<h2 style="margin:4px 0 -4px">Posts</h2>' + posts : '') +
    '<p class="small muted" style="margin:0">' + (r.source ? esc(r.source) + '. ' : '') + 'Engagement percentages are Meta\'s own figures.</p></div>';
}
function repEditor(c, r) {
  const f = (id, l, v, t) => '<div class="field"><label for="' + id + '">' + l + '</label><input id="' + id + '" ' + (t === 'n' ? 'type="text" inputmode="decimal" ' : t === 'd' ? 'type="date" ' : 'type="text" ') + 'value="' + esc(v === null || v === undefined ? '' : v) + '"></div>';
  const IG = [['reach', 'Reach'], ['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['saves', 'Saves'], ['eng', 'Engagement % (Meta)']], FB = [['views', 'Views'], ['viewers', 'Viewers'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['clicks', 'Link clicks'], ['eng', 'Engagement % (Meta)']];
  const saved = id => !!id && (r.posts || []).some(z => z.id === id);
  const posts = (S.repDraft || r.posts || []).map((q, i) => '<div class="card stack rpedit" data-rp="' + i + '" data-id="' + esc(q.id || '') + '"><div class="row between"><b>Post ' + (i + 1) + '</b>' + btn('Remove', 'rp-rm', { i }, 'quiet') + '</div>' +
    '<div class="meta">' + f('rp' + i + '-date', 'Date posted', q.date, 'd') + f('rp' + i + '-title', 'Title', q.title) + '</div>' + f('rp' + i + '-link', 'Link to the post (optional)', q.link) +
    '<div class="row" style="gap:12px;flex-wrap:nowrap"><span class="rcover sm">' + (q.cover ? '<img src="' + esc(q.cover) + '" alt="">' : '<span class="small muted">No cover</span>') + '</span>' + (saved(q.id) ? '<label class="btn ghost" style="cursor:pointer">' + I('upload', 'sm') + (q.cover ? 'Change the cover' : 'Upload the cover') + '<input type="file" accept="image/*" hidden data-rpcover="' + esc(q.id) + '"></label>' : '<span class="small muted">Save first, then upload the cover.</span>') + '</div>' +
    '<span class="lab">Instagram</span><div class="rgrid">' + IG.map(([k, l]) => f('rp' + i + '-ig-' + k, l, (q.ig || {})[k], 'n')).join('') + '</div>' +
    '<span class="lab">Facebook</span><div class="rgrid">' + FB.map(([k, l]) => f('rp' + i + '-fb-' + k, l, (q.fb || {})[k], 'n')).join('') + '</div>' +
    '<p class="small muted" style="margin:0">Leave a box empty if Meta doesn\'t show it. Engagement is Meta\'s own percentage for each post: copy it from Meta Business Suite.</p></div>').join('');
  return '<div class="stack" style="gap:14px"><div class="card stack"><h2 style="margin:0">Social media · ' + ymLabel(r.ym) + '</h2><div class="field"><label for="rp-summary">A few words for the client (optional)</label><textarea id="rp-summary" rows="3">' + esc(r.summary || '') + '</textarea></div>' + f('rp-source', 'Where the figures come from', r.source || 'Figures from Meta Business Suite as of ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + '</div>' +
    posts + '<div>' + btn(I('plus', 'sm') + 'Add a post', 'rp-add', {}, 'ghost') + '</div>' +
    '<div class="row" style="gap:8px">' + btn('Save', 'rp-save') + btn('Cancel', 'rp-cancel', {}, 'quiet') + ((c.reports || {})[r.ym] && !c.reports[r.ym].pub ? btn('Delete this month', 'rp-del', { m: r.ym }, 'quiet') : '') + '</div></div>';
}
function repCollect() {
  const v = id => { const e = document.getElementById(id); return e ? e.value : ''; };
  const posts = [...document.querySelectorAll('.rpedit')].map(el => { const i = el.dataset.rp, o = { id: el.dataset.id, date: v('rp' + i + '-date'), title: v('rp' + i + '-title'), link: v('rp' + i + '-link'), ig: {}, fb: {} };
    ['reach', 'views', 'likes', 'comments', 'shares', 'saves', 'eng'].forEach(k => { o.ig[k] = v('rp' + i + '-ig-' + k); }); ['views', 'viewers', 'likes', 'comments', 'shares', 'clicks', 'eng'].forEach(k => { o.fb[k] = v('rp' + i + '-fb-' + k); }); return o; });
  return { summary: v('rp-summary'), source: v('rp-source'), posts, ads: { spend: v('rp-ad-spend'), reach: v('rp-ad-reach'), impressions: v('rp-ad-impressions'), clicks: v('rp-ad-clicks'), results: v('rp-ad-results'), label: v('rp-ad-label'), note: v('rp-ad-note') } };
}
function notesCard(c) {
  const a = acct(c.aid) || {}, list = (a.noteLog || []).slice().reverse();
  return '<div class="card stack"><div class="row between"><h2>Internal notes</h2><span class="small muted">Only the team sees these · shared by all of ' + esc(c.company) + '\'s projects</span></div>' +
    '<div class="field"><label for="nn-text" class="sr">New note</label><textarea id="nn-text" class="grow" rows="2" placeholder="Add a note: preferences, contacts, things to remember…"></textarea></div><div>' + btn(I('plus', 'sm') + 'Add note', 'note-add', { aid: a.id }) + '</div>' +
    (list.length ? '<div class="notes">' + list.map(n => { const mine = isAdmin() || n.by === S.me;
      return '<div class="note">' + (S.noteEdit === n.id ? '<textarea id="ne-text" class="grow" rows="3">' + esc(n.text) + '</textarea><div class="row">' + btn('Save', 'note-save', { aid: a.id, id: n.id }) + btn('Cancel', 'note-cancel', {}, 'quiet') + '</div>' : '<div class="notetext">' + esc(n.text) + '</div>') +
        '<div class="row between small muted"><span>' + esc(n.byName || '') + (n.at ? ' · ' + fmtAt(n.at) : '') + (n.edited ? ' · edited' : '') + '</span>' + (mine && S.noteEdit !== n.id ? '<span class="row" style="gap:12px"><button class="link" data-a="note-edit" data-id="' + n.id + '">Edit</button><button class="link" data-a="note-del" data-aid="' + a.id + '" data-id="' + n.id + '">Delete</button></span>' : '') + '</div></div>'; }).join('') + '</div>' : '<p class="small muted" style="margin:0">No notes yet.</p>') + '</div>';
}
function inviteCard(c) {
  const ps = projectsOf(c.aid), open = ps.some(hasAccess);
  return '<div class="card stack"><h2>Portal access</h2><p class="small muted" style="margin:0">' + (!c.email ? 'Add the client\'s Google email in Client details first. That is the account they sign in with.' : open ? esc(c.contact || c.company) + ' can sign in now with <b>' + esc(c.email) + '</b>.' : esc(c.contact || c.company) + ' can sign in with <b>' + esc(c.email) + '</b> once you start preparation or their first invoice is paid. Until then they see a "deliverables almost ready" page.') + '</p><p class="small muted" style="margin:0">' + (D.email ? 'Email them the invitation from ' + esc((D.google && D.google.from) || 'your project address') + ', or copy it to send by WhatsApp.' : 'The app doesn\'t email invitations yet. Copy a ready-made message and send it by email or WhatsApp.') + '</p><div>' + (D.email ? btn(I('send', 'sm') + 'Email portal invite', 'invite-send', { cid: c.id }, '', !c.email) + ' ' : '') + btn(I('doc', 'sm') + 'Copy portal invite', 'invite-open', { cid: c.id }, 'ghost', !c.email) + '</div></div>';
}
function inviteText(c, who) {
  if (who) { const z = (c.contacts || []).find(k => k.email === who); if (z) c = Object.assign({}, c, { contact: (z.name || '').split(' ')[0] || 'there', email: z.email }); }
  const url = (D.appUrl || location.origin), from = (S.brand.company || 'Gioia').replace(/ PRIVATE LIMITED| PTE\.? LTD\.?/i, '');
  return 'Hi ' + (c.contact || 'there') + ',\n\nYour ' + c.company + ' project with ' + from + ' is ready on our client portal. It is where you can follow the work, send us your materials, review and approve each piece, and see your invoices.\n\nTo sign in:\n1. Open ' + url + '\n2. Click "Sign in with Google"\n3. Choose this Google account: ' + c.email + '\n\nIf you would rather use a different Google account, just reply and we will update it.\n\nWarm regards,\n' + (member(S.me) || {}).name + '\n' + from;
}
function dangerZone(c) {
  const a = acct(c.aid) || {}, paid = projectsOf(c.aid).some(x => x.invoices.some(i => i.status === 'paid') || x.adhoc.some(i => i.status === 'paid'));
  return '<div class="card stack danger"><h2>Archive or delete</h2><div class="row between"><span><b>' + (a.archived ? 'Restore this client' : 'Archive this client') + '</b><br><span class="small muted">' + (a.archived ? 'Shows them in the Clients list again.' : 'Hides them from the Clients list. Everything is kept and can be restored.') + '</span></span>' + btn(a.archived ? 'Restore' : 'Archive', 'acct-archive', { aid: a.id, v: a.archived ? '0' : '1' }, 'ghost') + '</div>' +
    '<div class="row between"><span><b>Delete this client</b><br><span class="small muted">' + (paid ? 'Not available: this client has paid invoices. Archive them instead.' : 'Removes the client, all ' + projectsOf(c.aid).length + ' of their projects, tasks and team fees. This can\'t be undone.') + '</span></span>' + btn('Delete client', 'del-acct-open', { aid: a.id }, 'quiet', paid) + '</div></div>';
}
function quoteTab(c) {
  const q = c.quote, done = ['accepted', 'cancelled'].includes(q.status), acc = L.renewals(c).filter(r => r.status === 'accepted'), qEnd = acc.length ? acc[0].from - 1 : q.months;
  return (q.status === 'accepted' ? contractCard(c) : '') + '<div class="card stack"><div class="row between"><h2>Quotation ' + esc(q.no) + ' ' + pill(q.status) + ' <button class="link small" data-a="num-open" data-k="q" data-cid="' + c.id + '">Change number</button></h2><div class="row">' + btn('View document', 'doc', { type: 'quote' }, 'ghost') + (!done ? btn('Edit quotation', 'quote-open', { id: c.id }) + (isAdmin() ? btn(I('tick', 'sm') + 'Mark as accepted', 'q-mark-accept', { cid: c.id }, 'ghost') : '') + btn('Delete draft', 'q-del-open', { cid: c.id }, 'quiet') : q.status === 'accepted' ? btn('Cancel quotation', 'q-cancel-open', { cid: c.id }, 'quiet') : '') + '</div></div>' + (q.acceptedBy ? '<p class="small" style="margin:0">' + I('tick', 'sm') + ' Accepted in the portal by <b>' + esc(q.acceptedBy.name) + '</b> (' + esc(q.acceptedBy.email) + ') on ' + fmtAt(q.acceptedBy.at) + '.</p>' : q.status === 'accepted' ? signedAdmin(c) : '') + (['changes', 'declined'].includes(q.status) ? '<div class="card row between prepcard"><span><b>' + (q.status === 'changes' ? 'The client asked for changes' : 'The client declined') + '</b><br><span class="small muted">' + (lastResp(q, q.status) ? '"' + esc(lastResp(q, q.status)) + '"' : 'No reason given.') + ' Edit the quotation, then mark it as sent to repropose as version ' + ((q.version || 1) + 1) + '.</span></span>' + btn('Edit and repropose', 'quote-open', { id: c.id }) + '</div>' : '') + ((q.responses || []).length ? '<div class="stack" style="gap:6px"><span class="lab">Client responses</span>' + q.responses.map(r => '<div class="note"><div class="row between small"><b>' + ({ accepted: 'Accepted', changes: 'Asked for changes', declined: 'Declined' }[r.type]) + ' · version ' + r.version + '</b><span class="muted">' + esc(r.by) + ' · ' + fmtAt(r.at) + '</span></div>' + (r.text ? '<div class="notetext">' + esc(r.text) + '</div>' : '') + '</div>').join('') + '</div>' : '') + (q.status === 'sent' ? '<p class="small muted" style="margin:0">' + ((q.version || 1) > 1 ? 'Version ' + q.version + '. ' : '') + (c.email ? esc(c.contact || 'The client') + ' can view and accept this in the portal by signing in with ' + esc(c.email) + '.' : 'Add the client\'s Google email so they can view and accept this in the portal.') + '</p>' : '') + (q.status === 'cancelled' ? '<p class="small muted" style="margin:0">Cancelled ' + fmtAt(q.cancelled) + (q.cancelNote ? ': ' + esc(q.cancelNote) : '') + '. Unpaid invoices were voided; paid invoices and all work are kept.</p>' : '') + '<div class="scroll"><table class="tbl"><thead><tr><th>Service</th><th>Billing</th><th class="right">Price</th></tr></thead><tbody>' + (q.lines.map(s => '<tr><td>' + esc(s.name) + '</td><td>' + (s.billing === 'once' ? 'One-time, Month 1' : 'Monthly, Months 1 to ' + qEnd) + '</td><td class="right num">' + money(s.price) + '</td></tr>').join('') || '<tr><td colspan="3" class="muted">No services yet.</td></tr>') + L.discounts(c).map(d => '<tr><td>' + esc(d.label || 'Discount') + '</td><td>' + (d.scope !== 'all' && ql(c, d.scope) ? esc(short(ql(c, d.scope))) + ', ' : '') + esc(L.discWhen(d, c)) + '</td><td class="right num">' + (d.type === 'pct' ? '−' + d.value + '%' : money(-d.value)) + '</td></tr>').join('') + '</tbody></table></div><p class="muted small" style="margin:0">' + mName(c, 1) + ' to ' + mName(c, qEnd) + ', ' + qEnd + ' months.' + (acc.length ? ' Renewals are listed under Contract above.' : '') + '</p></div>';
}
const fdue = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? (x => x.getDate() + ' ' + MONTHS[x.getMonth()].slice(0, 3) + ' ' + x.getFullYear())(new Date(d + 'T00:00')) : d;
function invoiceRows(rows, readonly) {
  const key = r => 'inv:' + r.c.id + ':' + (r.data.id || r.data.m);
  const act = r => {
    if (readonly) return btn(I('doc', 'sm') + 'View invoice', 'doc', r.docData, 'ghost');
    const open = !['locked', 'paid', 'void'].includes(r.state), pay = { cid: r.c.id, pa: r.paidA, m: r.data.m || '', id: r.data.id || '' };
    const main = !open ? btn('View', 'doc', r.docData, 'quiet') : r.state === 'pending' ? btn(I('send', 'sm') + sendLbl(r), r.sentA, r.data, 'ghost') : btn('Record payment', 'pay-open', pay);
    const mi = (ic, label, a, d) => '<button class="mi" data-a="' + a + '" ' + Object.entries(d).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic, 'sm') + '<span>' + label + '</span></button>';
    const items = (open ? mi('doc', 'View invoice', 'doc', r.docData) : '') + (open && r.state === 'pending' ? mi('tick', 'Record payment', 'pay-open', pay) : '') + (r.parts.length ? mi('coins', 'Payments received', 'parts-open', { cid: r.c.id, m: r.data.m || '', id: r.data.id || '' }) : '') + (r.state === 'void' ? '' : mi('doc', r.src && r.src.note ? 'Edit invoice note' : 'Add a note', 'inote-open', Object.assign({ cid: r.c.id }, r.data.id ? { id: r.data.id } : { m: r.data.m }))) + (r.state === 'void' ? '' : mi('edit', 'Change invoice number', 'num-open', Object.assign({ k: 'i', cid: r.c.id }, r.data.id ? { id: r.data.id } : { m: r.data.m })));
    return '<div class="row" style="justify-content:flex-end;gap:6px;flex-wrap:nowrap">' + main + (items ? '<div style="position:relative"><button class="iconbtn" data-a="menu" data-m="' + key(r) + '" aria-label="More for invoice ' + esc(r.no) + '">⋯</button>' + (S.menu === key(r) ? '<div class="menu imenu">' + items + '</div>' : '') + '</div>' : '') + '</div>';
  };
  return '<div class="card" style="padding:4px 8px"><table class="tbl invtbl"><thead><tr><th>Invoice</th>' + (rows.some(r => r.showClient) ? '<th>Client</th>' : '') + '<th>For</th><th>Due</th><th class="right">Amount</th><th>Status</th><th></th></tr></thead><tbody>' + (rows.map(r => '<tr><td class="num ino"><b>' + esc(r.no) + '</b></td>' + (r.showClient ? '<td class="icl">' + esc(r.c.company) + '</td>' : '') + '<td class="ifor">' + esc(r.label) + (r.carry.length ? '<div class="small muted ican">' + I('send', 'sm') + r.carry.length + ' task' + (r.carry.length === 1 ? '' : 's') + ' carried from ' + esc(mName(r.c, r.carry[0].carried.from)) + '</div>' : '') + (r.src && r.src.note ? '<div class="small muted ican">' + I('doc', 'sm') + esc(r.src.note.length > 60 ? r.src.note.slice(0, 60) + '…' : r.src.note) + '</div>' : '') + '</td><td class="num idue"><span class="mlab">Due </span>' + esc(fdue(r.due)) + '</td><td class="right num iamt">' + (r.amount % 1 ? m2(r.amount) : money(r.amount)) + '</td><td class="ist"><span class="row" style="gap:8px;flex-wrap:nowrap">' + pill(r.state) + (r.state === 'paid' && r.pay ? '<span class="small muted" style="white-space:nowrap">' + esc(payText(r.pay)) + '</span>' : r.state === 'partial' ? '<span class="small muted" style="white-space:nowrap">' + sm(r.paid) + ' paid · ' + sm(r.owed) + ' to pay</span>' : '') + '</span></td><td class="right iact">' + act(r) + '</td></tr>').join('') || '<tr><td colspan="7" class="muted">No invoices match.</td></tr>') + '</tbody></table></div>';
}
// monthly invoices by the first day of their month, ad hoc and ad spend invoices by their date
// dates are stored either as 2026-11-30 or as 30-NOV-2026
const isoOf = d => { d = String(d || ''); if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10); const m = d.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/); if (!m) return d; const i = MONTHS.findIndex(x => x.slice(0, 3).toLowerCase() === m[2].toLowerCase()); return m[3] + '-' + String(i + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0'); };
function byDate(c, rows) { const key = r => r.data.m ? (x => x.y + '-' + String(x.mo + 1).padStart(2, '0') + '-01')(ym(c, r.data.m)) : r.src && r.src.ads ? r.src.ads.ym + '-28' : isoOf((r.src && r.src.date) || ''); return rows.slice().sort((a, b) => key(a).localeCompare(key(b))); }
function rowsFor(c, all) {
  const rows = c.invoices.map(i => ({ c, no: i.no, label: mName(c, i.m), due: due(c, i.m), amount: invTotal(c, i.m), pay: i.pay, state: invLocked(c, i.m) ? 'locked' : L.covered(c, i.m) && i.status !== 'void' ? 'paid' : i.status, docData: { type: 'inv', m: i.m, cid: c.id }, sentA: 'i-sent', paidA: 'i-paid', data: { m: i.m, cid: c.id }, showClient: all }));
  c.adhoc.forEach(a => rows.push({ c, no: a.no, label: a.name, due: dFmt(a.due || a.date), amount: a.amount, pay: a.pay, state: a.status, docData: { type: 'adhoc', id: a.id, cid: c.id }, sentA: 'ah-sent', paidA: 'ah-paid', data: { id: a.id, cid: c.id }, showClient: all }));
  rows.forEach(r => { const src = r.data.id ? c.adhoc.find(a => a.id === r.data.id) : c.invoices.find(i => i.m === r.data.m); r.src = src; r.carry = r.data.m ? carriedInto(c, r.data.m) : []; r.parts = (src && src.parts) || []; r.paid = r.state === 'paid' ? r.amount : r.parts.reduce((a, q) => a + q.amount, 0); r.owed = ['locked', 'void', 'paid'].includes(r.state) ? 0 : r.amount - r.paid; });
  return rows;
}
const PAYM = { paynow: 'PayNow', bank: 'Bank transfer', deposit: 'Security deposit', other: 'Other' };
const payText = p => { const dt = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? ' · ' + dshort(p.date) : ''; return (p.mode === 'deposit' ? sm(p.fromDeposit) + ' from deposit' + (p.mode2 ? ' + ' + PAYM[p.mode2] : '') : PAYM[p.mode] || 'Paid') + dt; };
function depositCard(c, readonly) {
  const di = L.depositInv(c); if (!di) return '';
  const sec = L.depSecurity(c), bal = L.depBalance(c), uses = di.uses || [], paid = di.status === 'paid';
  const st = !paid ? pill(di.status) : bal <= 0 ? '<span class="pill ok">' + (uses.some(u => u.type === 'refund') && !uses.some(u => u.type === 'utilise') ? 'Refunded' : 'Fully used') + '</span>' : '<span class="pill gold">Held · ' + sm(bal) + '</span>';
  return '<div class="card stack depcard"><div class="row between"><div><h2>' + (sec ? 'Security deposit' : 'Deposit') + ' ' + esc(di.no) + '</h2><span class="small muted">' + sm(di.amount) + (paid && di.pay ? ' · paid ' + esc(payText(di.pay)) : ' · not paid yet') + '</span></div>' + st + '</div>' +
    (sec ? '<p class="small muted" style="margin:0">' + (paid && bal <= 0 ? 'Nothing left to use or refund.' : paid ? 'Balance ' + sm(bal) + '. Use it to pay an invoice (choose "Security deposit" when marking it paid), or refund it.' : 'Once the deposit is paid, it can be used to pay an invoice or refunded.') + '</p>' : '<p class="small muted" style="margin:0">' + esc(L.depUse(c)) + '</p>') +
    (uses.length ? '<div class="stack" style="gap:4px">' + uses.map(u => '<div class="row between dline2"><span>' + (u.type === 'refund' ? I('coins', 'sm') + 'Refunded <b>' + sm(u.amount) + '</b> by ' + esc(PAYM[u.mode] || u.mode) + (u.note ? ' · ' + esc(u.note) : '') : I('tick', 'sm') + 'Used <b>' + sm(u.amount) + '</b> for invoice <b>' + esc(u.inv) + '</b>') + ' <span class="small muted">· ' + dlong(u.date) + '</span></span>' + (readonly ? '' : '<button class="link small" data-a="dep-undo" data-id="' + u.id + '" data-cid="' + c.id + '">Undo</button>') + '</div>').join('') + '</div>' : '') +
    (!readonly && sec && paid && bal > 0 ? '<div class="row">' + btn(I('tick', 'sm') + 'Use for an invoice', 'depuse-open', { cid: c.id }, 'ghost') + btn(I('coins', 'sm') + 'Refund', 'deprefund-open', { cid: c.id }, 'ghost') + '</div>' : '') + '</div>';
}
/* ---------- Ad spend: bill the ad budget, then record what went on the card (and whose card) ---------- */
const AD_PLATFORMS = ['Meta', 'Google', 'TikTok', 'Xiaohongshu', 'LinkedIn', 'Other'];
const ymLabel = k => { const [y, m] = k.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
const ymShift = (k, n) => { const [y, m] = k.split('-').map(Number), z = new Date(y, m - 1 + n, 1); return z.getFullYear() + '-' + String(z.getMonth() + 1).padStart(2, '0'); };
const isoAdd = (d, n) => { const z = new Date(d + 'T00:00:00Z'); z.setUTCDate(z.getUTCDate() + n); return z.toISOString().slice(0, 10); };
const dFmt = d => { const i = isoOf(d); return /^\d{4}-\d{2}-\d{2}$/.test(i) ? +i.slice(8, 10) + ' ' + MONTHS[+i.slice(5, 7) - 1].slice(0, 3) + ' ' + i.slice(0, 4) : d; };
const adSg = X => S.adSg || X.mo.spentGst || 'incl';
function adsMonth(c, k) { const mo = ((c.ads || {}).months || {})[k] || {}, a = mo.inv ? adhocOf(c, mo.inv) : null; return { k, mo, a }; }
function adsCard(c) {
  if (!S.adM) S.adM = TODAY.slice(0, 7);
  const k = S.adM, X = adsMonth(c, k), used = c.ads && Object.keys(c.ads.months || {}).length;
  if (!used && !S.adOpen) return '<div class="card row between" style="gap:14px"><span><b>Ad spend</b><br><span class="small muted">Bill the client\'s ad budget each month as its own invoice, and record what went on the card so the card holder can claim it back.</span></span>' + btn(I('plus', 'sm') + 'Track ad spend', 'ad-open', {}, 'ghost') + '</div>';
  const st = (l, v, sub) => '<div class="adst"><span class="small muted">' + l + '</span><b class="num">' + v + '</b>' + (sub ? '<span class="small muted">' + sub + '</span>' : '') + '</div>';
  const nav = '<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="iconbtn" data-a="ad-m" data-n="-1" aria-label="Previous month">' + I('back', 'sm') + '</button><b style="min-width:130px;text-align:center">' + ymLabel(k) + '</b><button class="iconbtn" data-a="ad-m" data-n="1" aria-label="Next month">' + I('chev', 'sm') + '</button></div>';
  const who = X.mo.holder ? member(X.mo.holder) : null, claim = X.mo.claim && S.fees.find(f => f.id === X.mo.claim);
  const act = X.mo.actual !== undefined && X.mo.actual !== null, net = X.a && X.a.ads ? (X.a.ads.gst === 'incl' ? (X.a.ads.gross || X.a.amount) - (X.a.ads.gstAmt || 0) : X.a.ads.sub || 0) : 0, left = act && X.a && X.a.ads ? Math.round((net - X.mo.actual) * 100) / 100 : null;
  const stats = '<div class="adstats three">' + st('Ad budget billed', X.a ? m2(X.a.amount) : '—', X.a ? 'incl. GST · invoice ' + esc(X.a.no) : 'not billed yet') + st('Spent on the card', X.mo.spentGross !== undefined ? m2(X.mo.spentGross) : '—', X.mo.spentGross !== undefined ? 'incl. GST · ' + (who ? esc(who.name) + '\'s card' + (claim ? ' · ' + (claim.paid ? 'paid back' : 'to claim') : '') : 'company card') : 'not recorded yet') + st('Actual ad spend', act ? m2(X.mo.actual) : '—', act ? 'from Ads Manager' + (left !== null ? ' · ' + (left >= 0 ? m2(left) + ' left of the ' + m2(net) + ' budget before GST' : m2(-left) + ' over the budget before GST') : '') : 'not recorded yet') + '</div>';
  let bill;
  if (X.a) {
    const ed = S.adDates === X.a.id;
    bill = '<div class="adstep done"><span class="adn">1</span><div class="stack" style="flex:1;gap:8px"><div class="row between" style="gap:10px;flex-wrap:wrap"><span><b>Ad budget billed</b> · invoice ' + esc(X.a.no) + ' · ' + m2(X.a.amount) + ' ' + pill(X.a.status) + '<br><span class="small muted">Dated ' + dFmt(X.a.date) + (X.a.due ? ' · due ' + dFmt(X.a.due) : '') + '</span></span><span class="row" style="gap:8px">' + btn(I('doc', 'sm') + 'View invoice', 'doc', { type: 'adhoc', id: X.a.id, cid: c.id }, 'ghost sm') + (ed ? '' : btn('Change dates', 'ad-dates-open', {}, 'quiet sm')) + (X.a.status !== 'paid' && !(X.a.parts || []).length ? btn('Undo', 'ad-undo', {}, 'quiet sm') : '') + '</span></div>' +
      (ed ? '<div class="adform"><label class="small muted">Invoice date <input type="date" id="add-date" value="' + esc(isoOf(X.a.date)) + '"></label><label class="small muted">Due date <input type="date" id="add-due" value="' + esc(X.a.due ? isoOf(X.a.due) : '') + '"></label>' + btn('Save', 'ad-dates-save', {}, 'ghost sm') + btn('Cancel', 'ad-dates-cancel', {}, 'quiet sm') + '</div>' : '') + '</div></div>';
  } else { const M = S.adF && S.adF.k === k ? S.adF : (S.adF = { k, lines: [{ name: 'Meta', amount: '' }], gst: 'excl', date: TODAY, due: isoAdd(TODAY, 7) });
    bill = '<div class="adstep"><span class="adn">1</span><div class="stack" style="gap:10px;flex:1"><b>Bill the ad budget for ' + ymLabel(k) + '</b><span class="small muted">Send it before anything is spent. It is its own invoice, ending -AD.</span>' +
      M.lines.map((l, i) => '<div class="adform"><select id="adf-n' + i + '" aria-label="Platform">' + AD_PLATFORMS.map(x => '<option' + (l.name === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select><input id="adf-a' + i + '" type="number" step="0.01" min="0" placeholder="Budget" value="' + esc(l.amount) + '" aria-label="Budget">' + (M.lines.length > 1 ? '<button class="iconbtn" data-a="adf-del" data-i="' + i + '" aria-label="Remove">' + I('x', 'sm') + '</button>' : '') + '</div>').join('') +
      '<button class="link small row" style="gap:6px;align-self:flex-start" data-a="adf-add">' + I('plus', 'sm') + 'Add another platform</button>' +
      '<div class="field"><span class="lab">GST</span><div class="seg"><button data-a="adf-gst" data-g="excl" aria-pressed="' + (M.gst === 'excl') + '">Before GST (add 9%)</button><button data-a="adf-gst" data-g="incl" aria-pressed="' + (M.gst === 'incl') + '">Includes GST</button></div><span class="small muted">' + (M.gst === 'incl' ? 'For example $600 including GST: the invoice shows the GST inside the total.' : 'For example $550: GST of $49.50 charged by the ad platform is added as its own line.') + '</span></div>' +
      '<div class="adform"><label class="small muted adlab">Invoice date <input type="date" id="adf-date" value="' + esc(M.date) + '"></label><label class="small muted adlab">Due date <input type="date" id="adf-due" value="' + esc(M.due) + '"></label></div>' +
      '<div class="row">' + btn('Create the ad spend invoice', 'ad-bill') + '</div></div></div>'; }
  let spend = '';
  if (X.a) { const holders = S.team.filter(m => !isVen(m)), cur = S.adWho !== undefined ? S.adWho : X.mo.holder || '';
    spend = '<div class="adstep' + (X.mo.spentGross !== undefined ? ' done' : '') + '"><span class="adn">2</span><div class="stack" style="gap:10px;flex:1"><b>What went on the card</b><span class="small muted">Enter what the ad platform charged, and whose card paid. A team member\'s card becomes a claim in their Fees &amp; payouts. Update it any time until the claim is paid back.</span>' +
      '<div class="adform"><input id="ads-spent" type="number" step="0.01" min="0" placeholder="Amount charged" value="' + (S.adSpentDraft ? esc(S.adSpentDraft) : X.mo.spentRaw !== undefined ? X.mo.spentRaw : '') + '" aria-label="Amount charged"><div class="seg" style="flex:none"><button data-a="ad-sg" data-g="incl" aria-pressed="' + (adSg(X) === 'incl') + '">Includes GST</button><button data-a="ad-sg" data-g="excl" aria-pressed="' + (adSg(X) === 'excl') + '">Before GST</button></div></div>' +
      '<div class="adform"><select id="ads-who" aria-label="Whose card"><option value="">Company card</option>' + holders.map(m => '<option value="' + m.id + '"' + (cur === m.id ? ' selected' : '') + '>' + esc(m.name) + '\'s card</option>').join('') + '</select>' + btn('Save', 'ad-spent', {}, 'ghost') + '</div></div></div>'; }
  let actual = '';
  if (X.a) actual = '<div class="adstep' + (act ? ' done' : '') + '"><span class="adn">3</span><div class="stack" style="gap:10px;flex:1"><b>Actual ad spend</b><span class="small muted">What the ads really spent this month, as Ads Manager shows it (Amount spent), even if less than the budget or the card charge. It is the same figure as the spend and results in this month\'s Advertising report: change either and the other follows.</span>' +
    '<div class="adform"><input id="ada-amt" type="number" step="0.01" min="0" placeholder="Amount spent" value="' + (act ? X.mo.actual : '') + '" aria-label="Amount spent in Ads Manager"><input id="ada-res" type="number" step="1" min="0" placeholder="Results (leads), optional" value="' + (X.mo.actualRes !== undefined && X.mo.actualRes !== null ? X.mo.actualRes : '') + '" aria-label="Results, such as leads">' + btn('Save', 'ad-actual', {}, 'ghost') + '</div></div></div>';
  return '<div class="card stack adcard"><div class="row between"><h2 style="margin:0">Ad spend</h2>' + nav + '</div>' + stats + bill + spend + actual + '</div>';
}
function adfSync() { const M = S.adF; if (!M) return M; M.lines.forEach((l, i) => { const n = document.getElementById('adf-n' + i), a = document.getElementById('adf-a' + i); if (n) l.name = n.value; if (a) l.amount = a.value; }); const d = document.getElementById('adf-date'), u = document.getElementById('adf-due'); if (d) M.date = d.value; if (u) M.due = u.value; return M; }
function invoicesTab(c, readonly) {
  if (!c.invoices.length) return '<div class="lockbox">Invoices are created when the quotation is marked as accepted.</div>';
  const q = c.quote;
  const unlock = readonly || q.status !== 'accepted' ? '' : '<div class="card row between" style="gap:14px"><span><b>When the client\'s work opens</b><br><span class="small muted">' + (q.unlockAll ? 'All ' + q.committed + ' months open as soon as the first payment is in. Use this for upfront payment plans, such as 50% now and 50% at the end.' : 'Each paid invoice opens its own month and the month after it, so the next month can be planned ahead.') + '</span></span><div class="seg" style="flex:none"><button data-a="q-unlock" data-v="0" aria-pressed="' + !q.unlockAll + '">Month by month</button><button data-a="q-unlock" data-v="1" aria-pressed="' + !!q.unlockAll + '">All months upfront</button></div></div>';
  return depositCard(c, readonly) + (q.months > q.committed && !q.renewed ? '<div class="card row between"><span>Months ' + (q.committed + 1) + ' to ' + q.months + ' go ahead only when both parties confirm the renewal.</span>' + (readonly ? '' : btn('Confirm renewal', 'renew', { cid: c.id }, 'ghost')) + '</div>' : '') + invoiceRows(byDate(c, rowsFor(c, false)), readonly) + (readonly || q.status !== 'accepted' ? '' : adsCard(c)) +
    (readonly ? '' : '<div class="card stack"><h2>Ad hoc invoice</h2><p class="small muted" style="margin:0">For a service added along the way.</p><div class="grid g5" style="align-items:end"><div class="field"><label for="ah-svc">Service</label><select id="ah-svc"><option value="">Custom item (no deliverable)</option>' + S.catalogue.map(s => '<option value="' + s.id + '">' + esc(s.name) + ' · ' + money(s.price) + '</option>').join('') + '</select></div>' + field('ah-name', 'Description (custom item)', '') + field('ah-amt', 'Amount ($)', '', 'number') + field('ah-acc', 'Accounting month', TODAY.slice(0, 7), 'month') + btn('Create invoice', 'ah-create', { cid: c.id }, 'ghost') + '</div></div>');
}
function folderBlock(c, f, list) {
  const key = c.id + '|' + f, open = S.fOpen.includes(key);
  return '<div class="fold' + (open ? ' open' : '') + '"><button class="foldhead" data-a="fold" data-k="' + esc(key) + '" aria-expanded="' + open + '">' + I('chev', 'sm chevi') + I('folder') + '<b>' + esc(f) + '</b><span class="small muted" style="margin-left:auto">' + (list.length ? list.length + (list.length === 1 ? ' file' : ' files') : 'Empty') + '</span></button>' + (open ? '<div class="foldbody files">' + (list.map(fileRow).join('') || '<p class="small muted" style="margin:6px 0">Nothing here yet.</p>') + '</div>' : '') + '</div>';
}
function folderNames(c) { return ['Quotations and invoices', ...new Set(wsList(c).map(short)), 'Reports', 'General']; }
function filesTab(c) {
  const fs = folderNames(c);
  return '<div class="grid g2" style="align-items:start"><div class="card stack"><div class="row between"><h2>Clients / ' + esc(c.company) + '</h2><span class="row"><button class="link" data-a="fold-all" data-cid="' + c.id + '" data-v="1">Show all</button><button class="link" data-a="fold-all" data-cid="' + c.id + '" data-v="0">Hide all</button></span></div><div class="stack" style="gap:8px">' + fs.map(f => folderBlock(c, f, c.files.filter(x => x.folder === f))).join('') + '</div></div>' +
    '<div class="card stack"><h2>Add to General</h2>' + btn(I('upload', 'sm') + 'Upload file', 'pick-file', { key: 'general' }, 'block') + '<input type="file" id="up-general" data-up="general" multiple hidden>' + btn(I('link', 'sm') + 'Add link', 'link-open', { key: 'general' }, 'ghost block') + '<p class="small muted" style="margin:0">In the live app these go straight into the client\'s Google Drive folder.</p></div></div>';
}
// the picture for whoever did something in the feed: a team member's photo, the client's photo or logo, or the Gioia mark for system notes
function feedAv(e, st) {
  st = st ? ' style="' + st + '"' : '';
  const c = cAll().find(x => x.id === e.cid);
  if (e.by === 'system' || e.who === 'Gioia') return '<span class="av gmark"' + st + ' title="Gioia">G</span>';
  if (e.client) { const nm = (c && c.contact) || 'Client'; return c && c.pic ? '<span class="av pic"' + st + ' title="' + esc(nm) + '">' + picImg(c.pic, nm) + '</span>' : c && c.logo ? '<span class="av pic"' + st + ' title="' + esc(nm) + '"><img src="' + esc(c.logo) + '" alt=""></span>' : '<span class="av cl"' + st + '>' + esc(initials(nm)) + '</span>'; }
  const m = (String(e.by || '').startsWith('m:') && member(e.by.slice(2))) || (S.team || []).find(z => z.name === e.who);
  return m && m.pic ? '<span class="av pic"' + st + ' title="' + esc(m.name) + '">' + picImg(m.pic, m.name) + '</span>' : '<span class="av"' + st + '>' + esc(initials(e.who)) + '</span>';
}
const feedWho = e => e.client ? (e.who && e.who !== 'Client' ? e.who : (cAll().find(x => x.id === e.cid) || {}).contact || 'Client') : e.who;
// admins: tasks deleted in the last 30 days, each with a Recover button
function trashHtml(c) {
  if (!isAdmin()) return '';
  const keep = Date.now() - 30 * 864e5, list = (c.trash || []).filter(z => Date.parse(z.at) > keep).slice().reverse();
  const want = S.trashFor; S.trashFor = '';
  // arrived from a "Deleted the task" notification: say plainly if that task can't be recovered
  const note = want && !list.some(z => z.task.title === want) ? '<p class="small" style="margin:0;padding:10px 12px;border-radius:10px;background:var(--warn-bg,#f8ecd6)">"' + esc(want) + '" can\'t be recovered here. Deleted tasks are kept for 30 days, but only those deleted from 25 Nov 2026, 11am, when recovery was added. If it was deleted since last night\'s backup, the backup still has it.</p>' + btn(I('download', 'sm') + 'Check last night\'s backup', 'trash-backup', {}, 'ghost') : '';
  if (!list.length) return note ? '<section class="stack" id="trash" style="gap:8px;margin-bottom:14px"><h2 style="margin:0">Recently deleted</h2>' + note + '</section>' : '';
  return '<section class="stack" id="trash" style="gap:8px;margin-bottom:14px"><h2 style="margin:0">Recently deleted</h2>' + note + '<p class="small muted" style="margin:0">Kept for 30 days, then removed for good. Recovering puts a task back as it was, with its steps, comments and unpaid fees.</p><div class="card" style="padding:4px 14px">' +
    list.map(z => { const left = Math.max(1, 30 - Math.floor((Date.now() - Date.parse(z.at)) / 864e5)), s = ql(c, z.task.svc); return '<div class="row between" style="padding:10px 0;gap:12px;border-bottom:1px solid var(--line)"><span style="min-width:0"><b>' + esc(z.task.title) + '</b><br><span class="small muted">' + esc([s ? short(s) : '', mOther(c, z.task.m), 'deleted by ' + z.by + ' ' + fmtAt(z.at), left + ' day' + (left === 1 ? '' : 's') + ' left'].filter(Boolean).join(' · ')) + '</span></span>' + btn(I('back', 'sm') + 'Recover', 't-restore', { id: z.task.id }, 'ghost') + '</div>'; }).join('') + '</div></section>';
}
function feedHtml(list) {
  if (!list.length) return '<p class="muted">Nothing yet.</p>';
  const v = viewer();
  return '<div class="stack" style="gap:0">' + list.map(e => '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line);align-items:flex-start;flex-wrap:nowrap">' + feedAv(e) + '<div style="flex:1"><div style="' + (unreadFor(e, v) ? 'font-weight:600' : '') + '"><b>' + esc(feedWho(e)) + '</b> ' + esc(personal(e).text) + '</div><span class="small muted">' + fmtAt(e.at) + (e.priv ? (isAdmin() ? ' · only ' + esc((member(e.priv) || {}).name || '') + ' and admins' : ' · only you') : e.internal ? ' · team only' : '') + '</span></div></div>').join('') + '</div>';
}
function clientPage(c) {
  let tabs = [['overview', 'Overview'], ['work', 'Deliverables'], ...(komOn(c) ? [['koms', 'KOMs']] : []), ['cal', 'Calendar'], ['files', 'Files'], ['reports', 'Reports'], ['activity', 'Activity'], ['quote', 'Quotation'], ['invoices', 'Invoices']];
  if (S.ctab === 'koms' && !komOn(c)) S.ctab = 'overview';
  if (!isAdmin()) { tabs = tabs.filter(t => !['quote', 'invoices'].includes(t[0])); if (['quote', 'invoices'].includes(S.ctab)) S.ctab = 'overview'; }
  const body = { overview: overviewTab, work: wsCards, koms: komTab, cal: c => calendarHtml('project', c), files: filesTab, reports: c => reportsPage(c, true), activity: c => trashHtml(c) + '<div class="card">' + feedHtml(S.feed.filter(e => e.cid === c.id && canRead(e, viewer()))) + '</div>', quote: quoteTab, invoices: c => invoicesTab(c, false) }[S.ctab](c);
  return '<div class="row between"><div class="crumbs"><button data-a="nav" data-v="clients">Clients</button>' + I('chev', 'sm') + '<b>' + esc(c.company) + '</b></div></div>' + clientHeader(c, tabs, S.ctab, 'ctab') + body;
}

/* ---------- other staff pages ---------- */
function clientsPage() {
  const list = S.accounts.filter(a => S.showArchived || !a.archived).sort((a, b) => a.company.localeCompare(b.company)), nArch = S.accounts.filter(a => a.archived).length;
  const prow = c => { const open = c.tasks.filter(t => taskOpen(c, t)), d = open.filter(t => t.status === 'done').length, pct = open.length ? Math.round(d / open.length * 100) : 0, nt = open.filter(needsTeam).length, nc = open.filter(needsClient).length;
    return '<tr class="click prow" data-a="open-client" data-id="' + c.id + '"><td><div class="row" style="flex-wrap:nowrap;gap:10px;padding-left:48px">' + I('layers', 'sm') + '<div><b>' + esc(pname(c)) + '</b>' + (c.prep === 'open' && !hasAccessPaid(c) ? ' <span class="chip">Preparing</span>' : '') + '</div></div></td><td class="num">' + esc(c.quote.no) + ' ' + pill(c.quote.status) + '</td><td style="min-width:160px">' + (open.length ? '<div class="bar"><i style="width:' + pct + '%"></i></div><span class="small muted">' + d + ' of ' + open.length + ' tasks</span>' : '<span class="small muted">No open work yet</span>') + '</td><td data-l="Needs the team">' + (nt ? '<span class="pill warn">' + nt + '</span>' : '<span class="muted">None</span>') + '</td><td data-l="Waiting on client">' + (nc ? '<span class="pill info">' + nc + '</span>' : '<span class="muted">None</span>') + '</td></tr>'; };
  const arow = a => { const ps = projectsOf(a.id);
    return '<tr class="arow"><td colspan="5"><div class="row between" style="flex-wrap:nowrap"><div class="row" style="flex-wrap:nowrap">' + logoTile(a.company, a.logo, 'width:38px;height:38px;font-size:14px;border-radius:9px') + '<div><b>' + esc(a.company) + '</b>' + (a.archived ? ' <span class="chip">Archived</span>' : '') + '<div class="small muted">' + esc(a.contact) + ' · ' + ps.length + (ps.length === 1 ? ' project' : ' projects') + '</div></div></div>' + (isAdmin() ? btn(I('plus', 'sm') + 'New project', 'wz-new', { aid: a.id }, 'quiet') : '') + '</div></td></tr>' + ps.map(prow).join(''); };
  return '<div class="row between"><div><h1>' + (vendorMe() ? 'Projects' : 'Clients') + '</h1><p class="muted" style="margin:4px 0 0">' + list.length + ' client' + (list.length === 1 ? '' : 's') + ', ' + S.clients.filter(c => list.some(a => a.id === c.aid)).length + ' projects' + (nArch ? ' · <button class="link" data-a="arch-toggle">' + (S.showArchived ? 'Hide' : 'Show') + ' ' + nArch + ' archived</button>' : '') + '</p></div>' + '<div class="row">' + (isAdmin() ? btn(I('plus', 'sm') + 'New project', 'wz-new', {}) : '') + '</div></div>' +
    '<div class="card scroll" style="padding:4px 8px"><table class="tbl ctable"><thead><tr><th>Client and project</th><th>Quotation</th><th>Progress</th><th>Needs the team</th><th>Waiting on client</th></tr></thead><tbody>' + (list.map(arow).join('') || '<tr><td colspan="5" class="muted">No clients yet.</td></tr>') + '</tbody></table></div>';
}
const hasAccessPaid = c => c.invoices.some(i => i.status === 'paid') || c.adhoc.some(a => a.status === 'paid');
function accHead(c, act, open, right) {
  return '<button class="acchead" data-a="' + act + '" data-id="' + c.id + '" aria-expanded="' + open + '">' + logoTile(c.company, c.logo, 'width:40px;height:40px;font-size:15px;border-radius:9px') + '<span style="flex:1;min-width:180px"><b style="font:600 17px var(--display)">' + esc(c.company) + '</b><br><span class="small muted">' + esc(pname(c)) + '</span></span>' + right + I('chev', 'chevi') + '</button>';
}
function workspacesPage() {
  const list = S.clients.filter(c => c.tasks.length);
  return '<div class="row between"><div><h1>Deliverables</h1><p class="muted" style="margin:4px 0 0">Click a client to show or hide their deliverables.</p></div><div class="row"><button class="link" data-a="ws-all" data-v="1">Expand all</button><button class="link" data-a="ws-all" data-v="0">Collapse all</button></div></div>' +
    (list.length ? list.map(c => { const open = S.wsOpen.includes(c.id), act = c.tasks.filter(t => canSee(c, t)), nt = act.filter(needsTeam).length, nc = act.filter(needsClient).length;
      return '<div class="acc' + (open ? ' open' : '') + '">' + accHead(c, 'ws-toggle', open, '<span class="row" style="gap:8px"><span class="chip">' + wsList(c).length + ' deliverables</span>' + (nt ? '<span class="pill warn">' + nt + ' need the team</span>' : '') + (nc ? '<span class="pill info">' + nc + ' with client</span>' : '') + '</span>') + (open ? '<div class="accbody">' + wsCards(c) + '</div>' : '') + '</div>'; }).join('') : '<div class="lockbox">No active deliverables yet. They appear when a quotation is accepted.</div>');
}
function chipsHtml(list, cur, act, labels) {
  const G = S.role === 'client' ? CORDER.map(k => GROUPS.find(g => g[0] === k)) : GROUPS;
  const allChip = S.role === 'client' ? '<button class="fchip" data-a="' + act + '" data-g="" aria-pressed="' + !cur + '">' + I('list', 'sm') + 'All (' + list.length + ')</button>' : '';
  return '<div class="chips">' + G.filter(([k]) => cur === k || list.some(t => tGroup(t) === k)).map(([k, l, sts, ic]) => '<button class="fchip" data-a="' + act + '" data-g="' + k + '" aria-pressed="' + (cur === k) + '">' + I(ic, 'sm') + ((labels || {})[k] || l) + ' (' + list.filter(t => tGroup(t) === k).length + ')</button>').join('') + allChip + '</div>';
}
/* the face of whoever has the task now: the client, the current step's person, or the assignee */
function whoAv(c, t, cls) {
  const cs = curStage(t), onClient = t.status !== 'done' && (staged(t) && cs ? cs.owner === 'client' : t.owner === 'client' || ['cdraft', 'creview', 'awaiting'].includes(t.status));
  if (onClient) { const own = L.brandOwners(c, tB(c, t)); if (own.length && !own.some(z => z.main)) return '<span class="av cl ' + (cls || '') + '" title="' + esc(own.map(z => z.name).join(' or ')) + '">' + esc(initials(own[0].name)) + '</span>';
    return '<span class="av ' + (c.pic ? 'pic ' : 'cl ') + (cls || '') + '" title="' + esc(c.contact || 'Client') + '">' + (c.pic ? picImg(c.pic, c.contact) : esc(initials(c.contact || 'C'))) + '</span>'; }
  const id = (staged(t) && cs && cs.assignee) || t.assignee;
  return id ? avatar(id, cls) : '<span class="av ' + (cls || '') + '" title="Unassigned">–</span>';
}
/* tasks with steps: who has the current step, who is next, and everyone involved */
const stepName = (c, x, t) => x.owner === 'client' ? cWho(c, t ? tB(c, t) : '') : ((member(x.assignee) || {}).name || 'Team · unassigned');
// a comment's writer: their profile picture when there is one, else initials
function cmtAv(c, x) {
  const st = 'width:36px;height:36px';
  if (x.client) return '<span class="av ' + (c.pic ? 'pic' : 'cl') + '" style="' + st + '" title="' + esc(c.contact || 'Client') + '">' + (c.pic ? picImg(c.pic, c.contact) : esc(initials(c.contact || 'Client'))) + '</span>';
  const id = String(x.key || '').startsWith('m:') ? x.key.slice(2) : '', m = member(id) || (S.team || []).find(z => z.name === x.by);
  if (m && m.pic) return '<span class="av pic" style="' + st + '" title="' + esc(m.name) + '">' + picImg(m.pic, m.name) + '</span>';
  return '<span class="av" style="' + st + '">' + esc(initials(x.by)) + '</span>';
}
const stepAv = (c, x, cls) => x.owner === 'client' ? '<span class="av ' + (c.pic ? 'pic ' : 'cl ') + (cls || '') + '" title="' + esc(c.contact || 'Client') + '">' + (c.pic ? picImg(c.pic, c.contact) : esc(initials(c.contact || 'C'))) + '</span>' : x.assignee ? avatar(x.assignee, cls) : '<span class="av ' + (cls || '') + '" title="Team · unassigned">–</span>';
function withNow(c, t) {
  const i = t.stage, cur = t.stages[i], nxt = t.stages[i + 1], seen = {}, people = t.stages.filter(x => { const k = x.owner === 'client' ? 'client' : x.assignee || ''; if (seen[k]) return false; seen[k] = 1; return true; });
  if (!cur) return '<span class="stack" style="gap:2px"><b>All steps done</b><span class="avstack">' + people.map(x => stepAv(c, x, 'sm')).join('') + '</span></span>';
  return '<span class="stack" style="gap:3px"><b>' + esc(stepName(c, cur, t)) + '</b><span class="small muted">Step ' + (i + 1) + ' of ' + t.stages.length + (nxt ? ' · next: ' + esc(stepName(c, nxt, t)) : ' · last step') + '</span><span class="avstack" title="Everyone on this task">' + people.map(x => stepAv(c, x, 'sm')).join('') + '</span></span>';
}
// status (or current step) changeable straight from a task list, for the team; clients and vendors see the pill
function stCtl(c, t) {
  const me = D.me && D.me.id, mine = t.assignee === me || (t.stages || []).some(z => z.assignee === me);
  if (!staff() || (vendorMe() && !mine) || !taskOpen(c, t)) return pill(t.status, cLabel(t));
  if (staged(t)) {
    const n = t.stages.length, cur = Math.min(t.stage || 0, n), gate = L.stepGate(t);
    return '<select class="inl pill stsel ' + (TONE[t.status] || '') + '" data-lstage="' + t.id + '" data-lcid="' + c.id + '" aria-label="Current step" title="Current step">' + t.stages.map((z, i) => '<option value="' + i + '"' + (i === cur ? ' selected' : '') + (i > gate ? ' disabled' : '') + '>Step ' + (i + 1) + ' of ' + n + ': ' + esc(z.title) + (z.owner === 'client' ? ' (client)' : '') + '</option>').join('') + '<option value="' + n + '"' + (cur >= n ? ' selected' : '') + (n > gate ? ' disabled' : '') + '>All steps completed</option></select>';
  }
  const opts = statusOpts(t);
  if (opts.length < 2) return pill(t.status, cLabel(t));
  return '<select class="inl pill stsel ' + (TONE[t.status] || '') + '" data-lst="' + t.id + '" data-lcid="' + c.id + '" aria-label="Status">' + opts.map(k => '<option value="' + k + '"' + (k === t.status ? ' selected' : '') + '>' + esc(STATUS[k]) + '</option>').join('') + '</select>';
}
function taskRow(c, t, mode) {
  const s = ql(c, t.svc), m = member(t.assignee), cs = curStage(t), ctl = stCtl(c, t), sub = taskInfo(c, t, ctl);
  const sm2 = staged(t) && cs ? (cs.owner === 'client' ? null : member(cs.assignee)) : null;
  const who = (staged(t) && cs ? cs.owner === 'client' : t.owner === 'client') ? esc(cWho(c, tB(c, t))) : esc(sm2 ? sm2.name : m ? m.name : staged(t) && cs ? 'Team' : 'Unassigned');
  const late = t.due && t.due < TODAY && t.status !== 'done';
  return '<div class="tli" data-a="task" data-id="' + t.id + '" data-cid="' + c.id + '"><span class="ticon">' + I(svcIcon(t.svc)) + '</span><div class="stack" style="gap:4px;min-width:0"><b>' + esc(t.title) + '</b>' + (mode === 'proj' ? '<span><span class="ptag">' + esc(pname(c)) + '</span></span>' : '') + '<span class="small muted clamp">' + esc(sub) + '</span>' + (t.post && t.post.date ? '<span class="small" style="color:' + (t.post.pub ? 'var(--ok)' : t.post.date < TODAY ? 'var(--warn)' : 'var(--muted)') + '">' + I(t.post.pub ? 'tick' : 'send', 'sm') + ' ' + (t.post.pub ? 'Published · ' : 'Goes live ') + dshort(t.post.date) + (t.post.platform ? ' · ' + esc(t.post.platform) : '') + '</span>' : '') + '<span>' + ctl + '</span></div>' +
    '<span class="row small c3" style="gap:8px;flex-wrap:nowrap">' + (mode === 'both' ? '<span class="tlic-logo" title="' + esc(c.company) + '">' + logoTile(c.company, c.logo, 'width:22px;height:22px;font-size:8px;border-radius:5px') + '</span>' + '<span class="muted clamp1">' + esc(pname(c)) + '</span><span class="tli-who" title="' + who + '">' + whoAv(c, t, 'sm') + '</span>' : mode === 'client' ? '<span class="tlic-logo" title="' + esc(c.company) + '">' + logoTile(c.company, c.logo, 'width:22px;height:22px;font-size:8px;border-radius:5px') + '</span>' + '<span class="muted">' + esc(pname(c)) + '</span>' : whoAv(c, t) + '<span class="tli-wname">' + who + '</span>') + '</span><span class="row small c4" style="gap:8px;flex-wrap:nowrap' + (late ? ';color:var(--crit);font-weight:600' : '') + '">' + (mode === 'both' ? '<span class="tli-who2" title="' + who + '">' + whoAv(c, t, 'sm') + '</span>' : '') + (t.due ? I('cal', 'sm') + '<span class="dlong">' + dlong(t.due) + '</span><span class="dshort">' + dshort(t.due) + '</span>' : '<span class="muted">No due date</span>') + '</span>' + I('chev', 'sm') + '</div>';
}
function taskTable(rows, mode) {
  return '<div class="tlist"><div class="tlh"><span></span><span>Task</span><span>' + (mode === 'both' ? 'Client · assignee' : mode === 'client' ? 'Client' : 'Assignee') + '</span><span>Due date</span><span></span></div>' + (rows.map(({ c, t }) => taskRow(c, t, mode)).join('') || '<p class="muted" style="padding:16px;margin:0">No tasks match.</p>') + '</div>';
}
/* ---------- My tasks, simple view: what needs doing now, by when; waiting-on-client and later folded away ---------- */
const plusDays = n => isoAdd(TODAY, n);
const waitsClient = t => ['cdraft', 'creview', 'awaiting'].includes(t.status) || (staged(t) ? (curStage(t) || {}).owner === 'client' : t.owner === 'client' && t.status !== 'done');
// one details line for a task in any list: the step (unless the step picker already shows it), the service, the month
function taskInfo(c, t, ctl) {
  const cs = curStage(t), stepInPill = String(ctl || '').includes('data-lstage');
  const step = staged(t) && !stepInPill ? (cs ? 'Step ' + (t.stage + 1) + ' of ' + t.stages.length + ': ' + cs.title + (cs.owner === 'client' ? ' (' + (S.role === 'client' ? cWho(c, tB(c, t)).replace(/^You$/, 'you') : 'client') + ')' : '') : 'All ' + t.stages.length + ' steps completed') : '';
  return [step, short(ql(c, t.svc)), mOther(c, t.m)].filter(Boolean).join(' · ');
}
function compactRow(c, t, showWho) {
  const cs = curStage(t), late = t.due && t.due < TODAY && t.status !== 'done';
  const sm2 = staged(t) && cs ? (cs.owner === 'client' ? null : member(cs.assignee)) : null, m = sm2 || member(t.assignee);
  const ctl = stCtl(c, t), bits = [pname(c), taskInfo(c, t, ctl)];
  if (showWho) bits.push(waitsClient(t) ? 'Client' : m ? m.name : 'Unassigned');
  return '<div class="tli tlic" data-a="task" data-id="' + t.id + '" data-cid="' + c.id + '"><span class="ticon sm">' + I(svcIcon(t.svc), 'sm') + '</span><span class="tlic-main"><b>' + esc(t.title) + '</b><span class="small muted tlic-sub"><span class="tlic-logo" title="' + esc(c.company) + '">' + logoTile(c.company, c.logo, 'width:20px;height:20px;font-size:8px;border-radius:5px') + '</span><span class="clamp1">' + esc(bits.join(' · ')) + '</span></span></span>' +
    '<span class="tlic-av">' + (showWho ? whoAv(c, t, 'sm') : '') + '</span><span class="tlic-st">' + ctl + '</span><span class="small tlic-due' + (late ? ' late' : '') + '">' + (t.due ? dshort(t.due) : '<span class="muted">No date</span>') + '</span>' + I('chev', 'sm') + '</div>';
}
function simpleTasks(rows, showWho) {
  const open = rows.filter(r => r.t.status !== 'done'), mine = open.filter(r => !waitsClient(r.t)), waiting = open.filter(r => waitsClient(r.t)), wk = plusDays(7);
  const buckets = [['overdue', 'Overdue', mine.filter(r => r.t.due && r.t.due < TODAY), true], ['today', 'Due today', mine.filter(r => r.t.due === TODAY), true], ['week', 'Next 7 days', mine.filter(r => r.t.due > TODAY && r.t.due <= wk), true], ['later', 'Later', mine.filter(r => !r.t.due || r.t.due > wk), !mine.some(r => r.t.due && r.t.due <= wk)], ['waiting', 'Waiting on client', waiting, false]];
  const sum = [[buckets[0][2].length, 'overdue'], [buckets[1][2].length, 'due today'], [buckets[2][2].length, 'due in the next 7 days'], [waiting.length, 'waiting on client']].filter(x => x[0]).map(x => '<b>' + x[0] + '</b> ' + x[1]).join(' · ');
  S.mtDef = Object.fromEntries(buckets.map(b => [b[0], b[3]]));
  const open1 = k => S.mtOpen && k in S.mtOpen ? S.mtOpen[k] : null;
  const body = buckets.filter(b => b[2].length).map(([k, l, list, dflt]) => { const isOpen = open1(k) === null ? dflt : open1(k), LIM = 8, more = S.mtMore && S.mtMore[k];
    return '<div class="card mtgroup' + (k === 'overdue' ? ' crit' : '') + '"><button class="mtgh" data-a="mt-fold" data-k="' + k + '" aria-expanded="' + isOpen + '"><span class="row" style="gap:10px">' + I(isOpen ? 'chevd' : 'chev', 'sm') + '<b>' + l + '</b><span class="count">' + list.length + '</span></span>' + (k === 'waiting' ? '<span class="small muted">Nothing to do until the client responds</span>' : k === 'later' ? '<span class="small muted">Due after ' + dshort(wk) + '</span>' : '') + '</button>' +
      (isOpen ? list.slice(0, more ? 999 : LIM).map(r => taskRow(r.c, r.t, showWho ? 'both' : 'client')).join('') + (list.length > LIM && !more ? '<button class="link mtmore" data-a="mt-more" data-k="' + k + '">Show all ' + list.length + '</button>' : '') : '') + '</div>'; }).join('');
  const urgent = buckets[0][2].length + buckets[1][2].length + buckets[2][2].length;
  return (sum ? '<p class="mtsum">' + (urgent ? '' : 'Nothing due in the next 7 days. ') + sum + (buckets[3][2].length ? ' · <b>' + buckets[3][2].length + '</b> later' : '') + '</p>' : '') + (body || '<div class="card" style="padding:28px;text-align:center"><b>All clear.</b><br><span class="muted small">Nothing is waiting on you right now.</span></div>');
}
// KOM visits that need this person (as onsite manager, or attending): the next step on each
// who does each step of a KOM visit (the admin assigns them; empty = the visit's on-site manager)
const KSTEPS = [['arrange', 'Arranging the visit', 'Checking her availability, her times, the confirmation'], ['remind', 'Reminders before the visit', 'The 3-day and 1-day reminders'], ['visit', 'On the day', 'Footage, the reel deadline reminder, the session report'], ['reel', 'Reel follow-up', 'Chasing the draft, the client\'s changes, telling her to post'], ['ins', 'Insights', 'Asking for her insights after she posts']];
const stepOwner = (c, e, step) => (komCfg(c).steps || {})[step] || e.manager || komCfg(c).manager || e.attendee || '';
// who: a team member's id, '*' for everyone (admins), or empty for me
function myVisits(who) {
  // every current step on the KOM journeys that is this person's, plus the reminders the day before a visit
  const out = [], p = who || S.me;
  S.clients.forEach(c => { if (!komOn(c)) return; const k = komCfg(c);
    (k.list || []).filter(z => z.state === 'picked').forEach(z => (kBrands(c).length ? kBrands(c) : [null]).forEach(b => { const svc = b ? b.id : '';
      jAttention(c, z.kid, svc).forEach(a => { if (a.who === 'client') return; if (p === '*' ? true : a.assignee === p) out.push({ c, e: a.e || jLastVisit(c, z.kid, svc), step: a.title + (a.ctx ? ' · ' + a.ctx : ''), urgent: !!a.urgent, d: a.e ? daysTo(a.e.date) : null, mgr: a.assignee }); });
      // a KOM with her own profile also sees what her reel needs from her
      const km = S.team.find(m => m.komId === z.kid || (!m.komId && nkey(m.name) === nkey((kdir(z.kid) || {}).name || ''))), r = komEng(c, z.kid, svc).reel;
      if (km && (p === km.id || p === '*') && ['changes', 'approved'].includes(r.status)) { const n = (r.rounds || []).length, last = (r.rounds || [])[n - 1] || {};
        out.push({ c, e: jLastVisit(c, z.kid, svc), step: r.status === 'changes' ? 'Make the changes to your reel (round ' + n + ')' + (last.note ? ': "' + last.note + '"' : '') : 'Reel approved · post it', urgent: true, d: null, mgr: km.id, own: true, sv: svc }); } }));
    (c.events || []).forEach(e => { if (!e.kid || e.status !== 'confirmed') return; const d = daysTo(e.date), s0 = e.sent || {}; if (d !== 1 || s0.d1) return; const owner = stepOwner(c, e, 'remind'); if (p === '*' ? owner : owner === p) out.push({ c, e, step: 'Send the reminder for tomorrow', urgent: true, d, mgr: owner }); }); });
  return out.sort((a, b) => (b.urgent - a.urgent) || ((a.e.date || '9') < (b.e.date || '9') ? -1 : 1));
}
function myVisitsCard(who) {
  const list = myVisits(who), name = id => (member(id) || {}).name || '', other = who && who !== S.me; if (!list.length) return '';
  return '<div class="card cabox stack" style="gap:0"><div class="row between"><h2 style="margin:0">' + (who === '*' ? 'KOM visits and reels (everyone)' : other ? esc(name(who).split(' ')[0]) + '\'s KOM visits and reels' : 'Your KOM visits and reels') + '</h2><span class="small muted">' + list.length + ' to do</span></div>' + list.map(({ c, e, step, urgent, mgr, own, sv }) => '<div class="carow"><span class="oico' + (urgent ? ' gold' : '') + '">' + I('camera') + '</span><span class="cat"><b>' + esc(e.kom) + '</b><span class="small muted">' + esc(c.company + (kBrands(c).length > 1 ? ' · ' + brandOf(c, evS(e)) : '') + (own || e.pseudo || !e.date ? ' · reel' : ' · ' + vwhen(e) + (e.outlet ? ' · ' + e.outlet : ''))) + '</span><span class="small ' + (urgent ? 'goldtxt' : '') + '">' + esc(step) + (who === '*' && name(mgr) ? ' · ' + esc(name(mgr)) : '') + '</span></span>' + btn('Open', 'kv-goto', { cid: c.id, kid: e.kid, svc: own ? sv : e.svc || '', reel: own ? 1 : '' }) + '</div>').join('') + '</div>';
}
function myTasksPage() {
  // admins and team members can widen this to everyone's tasks on their projects; vendors only ever see their own
  const scope = vendorMe() ? 'me' : S.mtWho ? 'all' : S.mtScope, q = S.mtq.toLowerCase(), who = vendorMe() ? '' : S.mtWho || '';
  const whoOk = t => !who || (who === '@client' ? t.owner === 'client' || (staged(t) && (curStage(t) || {}).owner === 'client') : who === '@none' ? t.owner !== 'client' && !t.assignee && !(t.stages || []).some(s => s.assignee) : t.assignee === who || L.stageMine(t, who));
  let rows = [];
  S.clients.forEach(c => c.tasks.forEach(t => { if (canSee(c, t) && whoOk(t) && (scope === 'all' || t.assignee === S.me || L.stageMine(t, S.me)) && (!S.mtClient || c.id === S.mtClient) && (!q || (t.title + ' ' + c.company + ' ' + short(ql(c, t.svc))).toLowerCase().includes(q))) rows.push({ c, t }); }));
  rows.sort((a, b) => (a.t.due || '9') < (b.t.due || '9') ? -1 : 1);
  const all = rows.map(r => r.t), shown = S.mtg ? rows.filter(r => tGroup(r.t) === S.mtg) : rows;
  return '<div class="row between"><div><h1>My tasks</h1><p class="muted" style="margin:4px 0 0">' + (scope === 'all' ? (isAdmin() ? 'Every task across clients.' : 'Every task on the projects you work on.') : 'Your assignments across clients. Track progress and deliver work.') + '</p></div>' + '<div class="row">' + '<div class="seg" title="How tasks are shown"><button data-a="mt-mode" data-m="simple" aria-pressed="' + ((S.mtMode || 'simple') === 'simple') + '">Simple</button><button data-a="mt-mode" data-m="full" aria-pressed="' + (S.mtMode === 'full') + '">Full list</button></div>' + (!vendorMe() ? '<div class="seg"><button data-a="mt-scope" data-s="me" aria-pressed="' + (scope === 'me') + '">Assigned to me</button><button data-a="mt-scope" data-s="all" aria-pressed="' + (scope === 'all') + '">Everyone</button></div>' : '') + (S.clients.length ? btn(I('plus', 'sm') + 'Add task', 'task-new') : '') + '</div></div>' +
    '<div class="row" style="flex-wrap:nowrap"><div class="search" style="max-width:none">' + I('search') + '<input id="mt-q" type="search" data-mtq="1" placeholder="Search tasks, clients or deliverables…" value="' + esc(S.mtq) + '" aria-label="Search tasks"></div><button class="btn quiet" data-a="mt-filters" aria-expanded="' + S.mtFilters + '">' + I('filter', 'sm') + 'Filters' + ((S.mtClient ? 1 : 0) + (who ? 1 : 0) ? ' (' + ((S.mtClient ? 1 : 0) + (who ? 1 : 0)) + ')' : '') + '</button></div>' +
    (S.mtFilters ? '<div class="card row"><div class="field" style="min-width:240px"><label for="mt-client">Client</label><select id="mt-client" data-mtclient="1"><option value="">All clients</option>' + S.clients.map(c => '<option value="' + c.id + '"' + (S.mtClient === c.id ? ' selected' : '') + '>' + esc(cname(c)) + '</option>').join('') + '</select></div>' + (!vendorMe() ? '<div class="field" style="min-width:220px"><label for="mt-who">Assignee</label><select id="mt-who" data-mtwho="1"><option value="">Anyone</option>' + S.team.filter(m => isAdmin() || m.id === S.me || who === m.id || S.clients.some(c => c.tasks.some(t => t.assignee === m.id || (t.stages || []).some(z => z.assignee === m.id)))).sort((x, y) => x.name.localeCompare(y.name)).map(m => '<option value="' + m.id + '"' + (who === m.id ? ' selected' : '') + '>' + esc(m.name) + (m.id === S.me ? ' (you)' : '') + '</option>').join('') + '<option value="@client"' + (who === '@client' ? ' selected' : '') + '>Client</option><option value="@none"' + (who === '@none' ? ' selected' : '') + '>Unassigned</option></select></div>' : '') + (S.mtClient || S.mtg || who ? '<button class="link" data-a="mt-clear" style="align-self:end;margin-bottom:10px">Clear filters</button>' : '') + '</div>' : '') +
    myVisitsCard(who && who[0] !== '@' ? who : scope === 'all' && isAdmin() ? '*' : '') + ((S.mtMode || 'simple') === 'simple' && !S.mtg ? simpleTasks(rows, scope === 'all') : chipsHtml(all, S.mtg, 'mt-group') + taskTable(shown, scope === 'all' ? 'both' : 'client'));
}
function filesPage() {
  return '<div class="row between"><div><h1>Files</h1><p class="muted" style="margin:4px 0 0">Each client\'s files, grouped by folder. Click a client or a folder to show or hide its files.</p></div></div>' + S.clients.map(c => { const open = S.wsOpen.includes('f:' + c.id);
    return '<div class="acc' + (open ? ' open' : '') + '">' + accHead(c, 'files-toggle', open, '<span class="chip">' + c.files.length + ' files</span>') + (open ? '<div class="accbody"><div class="stack" style="gap:8px">' + folderNames(c).map(f => folderBlock(c, f, c.files.filter(x => x.folder === f))).join('') + '</div><div><button class="link" data-a="open-client-tab" data-id="' + c.id + '" data-t="files">Open the client\'s files to add more</button></div></div>' : '') + '</div>'; }).join('');
}
function feeWhere(f) {
  const c = cAll().find(x => x.id === f.cid);
  if (f.exp) return { c, label: f.item, when: 'Expense you paid, to claim back' };
  if (!c) return { c, label: f.item || 'Removed project', when: '' };
  if (f.kind === 'item') return { c, label: f.item, when: f.reimb ? 'To claim back' : f.qi ? (c.oneoff ? c.company : pname(c)) + (f.rule === 'inv' ? ' · when the invoice is paid' : '') : 'One-off item' };
  if (f.kind === 'task') { const t = c.tasks.find(x => x.id === f.taskId), st = t && f.stage !== null && f.stage !== undefined && f.stage !== '' && t.stages ? t.stages[f.stage] : null, s = t ? ql(c, t.svc) : null;
    return { c, t, label: t ? t.title : 'Removed task', step: st ? 'Step ' + (+f.stage + 1) + ': ' + st.title : '', when: (s ? short(s) : '') + (t && mOther(c, t.m) ? ' · ' + mOther(c, t.m) : '') }; }
  if (f.proj) return { c, label: 'Whole project', when: mOther(c, f.m) || 'This month' };
  const s = f.svc ? ql(c, f.svc) : null;
  return { c, s, label: s ? short(s) : 'Removed deliverable', when: !s ? '' : s.adhoc ? 'Added service' : s.billing === 'once' ? 'One-off' : (mOther(c, f.m) || 'This month') };
}
function feeBase(c, s) { return !s ? 0 : s.adhoc ? (adhocOf(c, s.adhoc) || {}).amount || s.price : s.price; }
const fx = f => { const c = cAll().find(x => x.id === f.cid), earned = L.feeEarned(c, f), paid = f.paid || 0; return { c, earned, paid, owed: Math.max(0, earned - paid), state: L.feeState(c, f) }; };
const KIND = { month: 'Monthly sum', task: 'Per task', item: 'One-off item' };
function feeHow(f) {
  if (f.exp) return 'Add it to an invoice to be paid back';
  if (f.kind === 'item') return 'Payable straight away';
  if (f.kind === 'task') return f.stage !== null && f.stage !== undefined && f.stage !== '' ? 'Payable when this step is completed' : 'Payable when the task is completed';
  const ts = L.feeTasks(fx(f).c, f), d = ts.filter(t => t.status === 'done').length;
  if (f.rule === 'inv') { const i = L.feeInv(fx(f).c, f); return 'Payable when the client pays ' + (i ? 'invoice ' + i.no : 'the invoice') + (i ? ' · ' + (i.status === 'paid' ? 'paid' : 'not paid yet') : ''); }
  return (f.rule === 'all' ? 'All tasks done to be paid' : 'Paid per completed task') + ' · ' + d + ' of ' + ts.length + ' done';
}
const feePill = f => { const k = fx(f); return k.state === 'paid' ? '<span class="pill ok">' + I('tick', 'sm') + 'Paid</span>' : k.state === 'owed' ? '<span class="pill gold">' + I('hourglass', 'sm') + sm(k.owed) + ' owing</span>' : '<span class="pill lock" title="Not earned yet">' + I('cal', 'sm') + (k.paid ? 'Part paid' : 'Upcoming') + '</span>'; };
function feeRowHtml(f, mode) {
  const w = feeWhere(f), m = member(f.member), k = fx(f), part = f.kind !== 'item' && k.earned > 0 && k.earned < f.amount;
  const icon = mode === 'mine' ? (w.c ? '<span title="' + esc(w.c.company) + '">' + logoTile(w.c.company, w.c.logo, 'width:36px;height:36px;font-size:12px;border-radius:9px') + '</span>' : I('building')) : avatar(f.member);
  return '<div class="tli ft-row" data-a="' + (mode === 'mine' ? 'fee-view' : 'fee-edit') + '" data-id="' + f.id + '"><span class="ticon ftic">' + icon + '</span>' +
    '<span class="ftwho"><b>' + esc(mode === 'mine' ? (w.c ? w.c.company : f.exp ? fName(f.fund) : '') : (m ? m.name : 'Removed member')) + '</b><br><span class="small muted">' + esc(mode === 'mine' ? pname(w.c) : w.c ? cname(w.c) : f.exp ? fName(f.fund) : '') + '</span></span>' +
    '<span class="ftfor"><b class="ftlabel">' + esc(w.label) + '</b> <span class="chip ftkind">' + (f.reimb ? (f.exp ? 'Expense claim' : 'Card claim') : KIND[f.kind]) + '</span><br><span class="small muted">' + esc([mode === 'mine' ? '' : (m ? m.name : ''), w.step, w.when, f.note].filter(Boolean).join(' · ')) + '</span></span>' +
    '<span class="right num ftamt"><b>' + sm(f.amount) + '</b>' + (part || f.pct ? '<br><span class="small muted">' + (part ? sm(k.earned) + ' earned' : '') + (f.pct ? (part ? ' · ' : '') + f.pct + '%' : '') + '</span>' : '') + '</span>' +
    '<span class="ftst">' + feePill(f) + '<br><span class="small muted fthow">' + esc(feeHow(f)) + '</span></span>' + I('chev', 'sm') + '</div>';
}
function feeTable(list, mode) {
  return '<div class="tlist"><div class="tlh ft-row"><span></span><span>' + (mode === 'mine' ? 'Client' : 'Team member') + '</span><span>For</span><span class="right">Fee</span><span>Payment</span><span></span></div>' + (list.map(f => feeRowHtml(f, mode)).join('') || '<p class="muted" style="padding:16px;margin:0">No fees match.</p>') + '</div>';
}
function payoutTable(list, admin) {
  if (!list.length) return '<p class="muted small" style="margin:0">No payments recorded yet.</p>';
  return '<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Paid on</th>' + (admin ? '<th>Paid to</th>' : '') + '<th>For</th><th class="right">Amount</th>' + (admin ? '<th></th>' : '') + '</tr></thead><tbody>' + list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(p => '<tr><td class="num">' + (p.date ? dlong(p.date) : '<span class="muted">Earlier</span>') + '</td>' + (admin ? '<td>' + ((m => m ? vlabel(m) + (isVendor(m) ? ' <span class="chip">Vendor</span>' : '') : 'Removed')(member(p.member))) + '</td>' : '') + '<td class="small">' + (p.invoiceNo || p.file ? '<span class="vinv">' + I('doc', 'sm') + (admin ? 'Their invoice ' : 'Your invoice ') + esc(p.invoiceNo || '') + (p.invoiceDate ? ' · ' + dshort(p.invoiceDate) : '') + (p.file ? ' <a href="' + (p.billId ? '/api/bill-file/' + p.billId : '/api/vendor-file/' + p.id) + '" target="_blank" rel="noopener">View</a>' : p.billId && (S.bills || []).some(b => b.id === p.billId) ? ' <button class="link small" data-a="bill-view" data-id="' + p.billId + '">View</button>' : '') + '</span><br>' : '') + p.lines.map(l => esc(l.label || feeWhere(S.fees.find(f => f.id === l.feeId) || {}).label || 'Fee') + ' <span class="muted">' + sm(l.amount) + '</span>').join('<br>') + (p.note ? '<br><span class="muted">' + esc(p.note) + '</span>' : '') + '</td><td class="right num"><b>' + sm(p.total) + '</b></td>' + (admin ? '<td class="right">' + btn('Undo', 'payout-del', { id: p.id }, 'quiet') + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>';
}
function clientInvState(c) { const rows = rowsFor(c, false).filter(r => !['locked', 'void'].includes(r.state)); if (!rows.length) return 'none'; const un = rows.filter(r => r.state !== 'paid'); return !un.length ? 'paid' : un.some(r => r.state === 'sent' || r.state === 'partial') ? 'sent' : 'pending'; }
const feeWs = (c, f) => f.kind === 'item' ? '__item' : f.kind === 'task' ? ((c.tasks.find(t => t.id === f.taskId) || {}).svc || '') : f.svc;
function costing(c) {
  const q = c.quote, months = q.renewed ? q.months : q.committed, fees = S.fees.filter(f => f.cid === c.id && !f.reimb), sum = id => fees.filter(f => feeWs(c, f) === id).reduce((a, f) => a + f.amount, 0);
  const rows = q.lines.map(s => { const n = s.billing === 'once' ? 1 : months; return { name: short(s), detail: s.billing === 'once' ? 'One-off' : money(s.price) + ' × ' + n + ' months', value: s.price * n, fee: sum(s.id) }; });
  let disc = 0; for (let m = 1; m <= months; m++) invLines(c, m).forEach(l => { if (l.disc) disc += l.amount; });
  if (disc) rows.push({ name: 'Discounts', detail: L.discounts(c).map(d => L.discLabel(d, c)).join('; '), value: disc, fee: 0 });
  c.adhoc.forEach(a => rows.push({ name: a.name, detail: 'Ad hoc invoice ' + a.no, value: a.status === 'void' ? 0 : a.amount, fee: a.s ? sum(a.s.id) : 0 }));
  const extra = sum('prep') + sum('general'); if (extra) rows.push({ name: 'Preparation and ad-hoc tasks', detail: 'Not billed separately', value: 0, fee: extra });
  if (sum('__item')) rows.push({ name: 'One-off items', detail: fees.filter(f => f.kind === 'item').map(f => f.item).join(', '), value: 0, fee: sum('__item') });
  const value = rows.reduce((a, r) => a + r.value, 0), fee = rows.reduce((a, r) => a + r.fee, 0);
  return { rows, value, fee, margin: value - fee, months };
}
function costingHtml(c) {
  const k = costing(c), pct = k.value ? Math.round(k.margin / k.value * 100) : 0;
  return '<div class="card stack"><div class="row between"><h2>Project costing</h2><span class="small muted">Admins only</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Deliverable</th><th>Billed to client</th><th class="right">Value</th><th class="right">Team fees</th><th class="right">Margin</th></tr></thead><tbody>' +
    k.rows.map(r => '<tr><td><b>' + esc(r.name) + '</b></td><td class="small muted">' + esc(r.detail) + '</td><td class="right num">' + money(r.value) + '</td><td class="right num">' + (r.fee ? money(r.fee) : '<span class="muted">—</span>') + '</td><td class="right num">' + money(r.value - r.fee) + '</td></tr>').join('') +
    '<tr class="tot"><td colspan="2"><b>Total</b></td><td class="right num"><b>' + money(k.value) + '</b></td><td class="right num"><b>' + money(k.fee) + '</b></td><td class="right num"><b>' + money(k.margin) + '</b> <span class="pill ' + (pct >= 50 ? 'ok' : pct >= 25 ? 'warn' : 'crit') + '">' + pct + '%</span></td></tr></tbody></table></div><p class="small muted" style="margin:0">Value counts all ' + k.months + ' months of the contract' + (L.renewals(c).some(r => r.status === 'accepted') ? ', including renewals' : '') + '. Team fees are everything assigned on this project, earned or not. Open a task to see its own value and cost.</p></div>';
}
function ktile(ic, tone, label, v) { return '<div class="ktile ' + tone + '"><span class="kico">' + I(ic) + '</span><div><span class="klab">' + label + '</span><b class="num">' + sm(v) + '</b></div></div>'; }
const feeMatch = (f, st) => !st || fx(f).state === st;
/* ---------- profit and loss: what came in, what went out and what is left, by month and by project ----------
   work basis: client invoices by the month they are for, team fees by the month of the work (accrual)
   cash basis: client payments by the date received, team payments and deposit refunds by the date paid */
const pk = (y, mo) => y + '-' + String(mo + 1).padStart(2, '0');
const pkIso = iso => /^\d{4}-\d{2}/.test(iso || '') ? String(iso).slice(0, 7) : '';
const pkName = k => { const [y, m] = k.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
function pnlEntries(basis, cid) {
  const out = [];
  cAll().filter(c => !cid || c.id === cid).forEach(c => {
    if (basis === 'work') {
      c.invoices.forEach(i => { if (invLocked(c, i.m) || ['void', 'cancelled'].includes(i.status)) return; const x = ym(c, i.m); const adv = L.depositInv(c) && !L.depSecurity(c) ? L.depositCut(c, i.m) : 0; out.push({ k: pk(x.y, x.mo), cid: c.id, dir: 'in', amount: invTotal(c, i.m) + adv, done: i.status === 'paid' || L.covered(c, i.m) }); });
      c.adhoc.forEach(a => { if (a.deposit || a.ads || ['void', 'cancelled'].includes(a.status)) return; out.push({ k: a.acc || pkIso((a.live && a.live.date) || a.date), cid: c.id, dir: 'in', amount: a.amount, done: a.status === 'paid' }); });
    } else {
      rowsFor(c, false).forEach(r => { if (r.src && r.src.ads) return; if (r.parts.length) { r.parts.forEach(q => { if (q.amount - (q.fromDeposit || 0) > 0) out.push({ k: pkIso(q.date), cid: c.id, dir: 'in', amount: q.amount - (q.fromDeposit || 0), done: true }); }); return; } if (r.state !== 'paid') return; const src = r.data.id ? c.adhoc.find(a => a.id === r.data.id) : c.invoices.find(i => i.m === r.data.m), d = src && src.pay && src.pay.date ? src.pay.date : src && src.paidAt ? src.paidAt : '', dep = src && src.pay && src.pay.mode === 'deposit' ? src.pay.fromDeposit || 0 : 0; if (r.amount - dep > 0) out.push({ k: pkIso(d), cid: c.id, dir: 'in', amount: r.amount - dep, done: true }); });
      const di = L.depositInv(c); (di && di.uses || []).filter(u => u.type === 'refund').forEach(u => out.push({ k: pkIso(u.date), cid: c.id, dir: 'out', amount: u.amount, done: true, refund: true }));
    }
  });
  cAll().filter(c => !cid || c.id === cid).forEach(c => (c.expenses || []).forEach(x => out.push({ k: pkIso(x.date), cid: c.id, dir: 'out', amount: x.amount, done: true, paid: x.amount, exp: true })));
  if (basis === 'work') S.fees.filter(f => !f.exp && (!cid || f.cid === cid)).forEach(f => { const c = cAll().find(x => x.id === f.cid); let k = pkIso(f.created); if (c) { const t = f.kind === 'task' && c.tasks.find(z => z.id === f.taskId), m = f.kind === 'task' ? t && t.m : f.kind === 'item' ? 0 : f.m; if (m) { const x = ym(c, m); k = pk(x.y, x.mo); } } const st = fx(f); out.push({ k, cid: f.cid, dir: 'out', amount: f.amount, done: st.paid >= f.amount, paid: Math.min(st.paid, f.amount), earned: st.earned, fee: true }); });
  else S.payouts.forEach(p => p.lines.forEach(l => { const f = S.fees.find(z => z.id === l.feeId); if (f && f.exp) return; out.push({ k: pkIso(p.date), cid: f ? f.cid : '', dir: 'out', amount: l.amount, done: true }); }));
  return out.filter(e => e.amount && (!cid || e.cid === cid));
}
function pnlSection() {
  const st = (S.pl = S.pl || {}).all = S.pl.all || {}, cash = st.b === 'cash', basis = cash ? 'cash' : 'work', yr = String(new Date().getFullYear()), per = st.p || 'y:' + yr, all = pnlEntries(basis);
  const keys = [...new Set(all.map(e => e.k).filter(Boolean))].sort(), years = [...new Set(keys.map(k => k.slice(0, 4)))];
  if (!years.includes(yr)) years.push(yr); years.sort();
  const inPer = e => per === 'all' ? true : per.startsWith('y:') ? e.k.startsWith(per.slice(2)) : e.k === per.slice(2);
  const list = all.filter(inPer), tot = d => list.filter(e => e.dir === d).reduce((a, e) => a + e.amount, 0), tin = tot('in'), tout = tot('out'), left = tin - tout, pct = tin ? Math.round(left / tin * 100) : 0;
  const notIn = list.filter(e => e.dir === 'in' && !e.done).reduce((a, e) => a + e.amount, 0), notOut = list.filter(e => e.dir === 'out' && !e.done).reduce((a, e) => a + e.amount, 0);
  const opts = [['all', 'All time'], ...years.slice().reverse().map(y => ['y:' + y, 'Year ' + y]), ...keys.slice().reverse().map(k => ['m:' + k, pkName(k)])];
  const tiles = '<div class="grid g3">' + pltile(cash ? 'Received' : 'Billed to clients', tin, cash ? 'Payments from clients' : notIn ? sm(notIn) + ' not paid yet' : tin ? 'All paid' : '', 'in') + pltile(cash ? 'Paid out' : 'Team and vendor fees', tout, cash ? 'To the team, vendors and refunds' : notOut ? sm(notOut) + ' not paid yet' : tout ? 'All paid' : '', 'out') + pltile(cash ? (left >= 0 ? 'Left' : 'Short') : (left >= 0 ? 'Profit' : 'Loss'), left, tin ? pct + '% margin' : 'Nothing billed in this period', left >= 0 ? 'ok' : 'bad') + '</div>';
  const mk = per.startsWith('m:') ? [] : keys.filter(k => per === 'all' || k.startsWith(per.slice(2)));
  const byMonth = mk.length > 1 ? '<details class="faq"><summary>See each month</summary>' + monthTable(mk.map(k => { const es = all.filter(e => e.k === k); return { k, i: es.filter(e => e.dir === 'in').reduce((a, e) => a + e.amount, 0), o: es.filter(e => e.dir === 'out').reduce((a, e) => a + e.amount, 0) }; }), cash ? ['Received', 'Paid out', 'Left'] : ['Billed', 'Fees', 'Profit'], true) + '</details>' : '';
  const undated = cash ? all.filter(e => !e.k).length : 0;
  return '<div class="card stack plcard"><div class="row between" style="align-items:center"><div><h2>Profit and loss</h2><p class="muted small" style="margin:2px 0 0">' + (cash ? 'Money that actually moved, by the date it was paid.' : 'All projects: what was billed for the period, less the team fees for that work.') + '</p></div><div class="row"><label class="opt plsw' + (cash ? ' on' : '') + '"><input type="checkbox" data-a="pl-cash"' + (cash ? ' checked' : '') + '><span>Show cash only</span></label><select data-plp="all" aria-label="Period" style="width:auto">' + opts.map(([v, l]) => '<option value="' + v + '"' + (per === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div></div>' + tiles + byMonth + (undated ? '<p class="small muted" style="margin:0">' + undated + ' payment' + (undated === 1 ? ' has' : 's have') + ' no date recorded, so ' + (undated === 1 ? 'it shows' : 'they show') + ' only under All time.</p>' : '') + '</div>';
}
function pltile(lab, v, sub, tone) { return '<div class="pltile ' + tone + '"><span class="klab">' + lab + '</span><b class="num">' + (v < 0 ? '−' : '') + sm(Math.abs(v)) + '</b><span class="small muted">' + (sub || '&nbsp;') + '</span></div>'; }
function monthTable(rows, cols, click) {
  const mx = Math.max(1, ...rows.map(r => Math.max(r.i, r.o))), bar = (v, cls) => '<span class="plbar ' + cls + '" style="width:' + Math.round(v / mx * 100) + '%"></span>', neg = v => v < 0 ? '<span style="color:var(--crit)">−' + sm(-v) + '</span>' : sm(v);
  return '<div class="pltable"><div class="plh"><span>Month</span><span></span><span class="num">' + cols[0] + '</span><span class="num">' + cols[1] + '</span><span class="num">' + cols[2] + '</span></div>' + rows.map(r => (click ? '<button class="plr" data-a="pl-per" data-p="m:' + r.k + '">' : '<div class="plr">') + '<span>' + pkName(r.k) + '</span><span class="plbars">' + bar(r.i, 'in') + bar(r.o, 'out') + '</span><span class="num">' + sm(r.i) + '</span><span class="num">' + (r.o ? sm(r.o) : '<span class="muted">—</span>') + '</span><b class="num">' + neg(r.i - r.o) + '</b>' + (click ? '</button>' : '</div>')).join('') + '</div>';
}
/* one project's account: summary, then invoices, profit and payments */
function projMoney(c) {
  const w = pnlEntries('work', c.id), k = pnlEntries('cash', c.id), sum = (l, f) => l.filter(f).reduce((a, e) => a + e.amount, 0);
  const billed = sum(w, e => e.dir === 'in'), fees = sum(w, e => e.dir === 'out');
  return { billed, received: sum(k, e => e.dir === 'in'), collect: sum(w, e => e.dir === 'in' && !e.done), fees, paidOut: sum(k, e => e.dir === 'out' && !e.refund), profit: billed - fees, pct: billed ? Math.round((billed - fees) / billed * 100) : 0, w };
}
function acctPage(c) {
  const q = c.quote, sibs = S.clients.filter(x => x.aid === c.aid), w = pnlEntries('work', c.id), per = (S.apper && S.apper.cid === c.id) ? S.apper : { cid: c.id, mode: 'month', k: '' };
  const keys = [...new Set(w.map(e => e.k).filter(Boolean))].sort(), now = pk(new Date().getFullYear(), new Date().getMonth()), mk = per.k && keys.includes(per.k) ? per.k : keys.includes(now) ? now : keys[0] || '';
  const whole = per.mode === 'all' || !mk, list = whole ? w : w.filter(e => e.k === mk), sum = f => list.filter(f).reduce((a, e) => a + e.amount, 0);
  const income = sum(e => e.dir === 'in'), feesT = sum(e => e.fee), expT = sum(e => e.exp), costs = feesT + expT, result = income - costs, margin = income ? Math.round(result / income * 1000) / 10 : 0;
  const recv = list.filter(e => e.dir === 'in' && e.done).reduce((a, e) => a + e.amount, 0), tPaid = list.filter(e => e.fee).reduce((a, e) => a + (e.paid || 0), 0);
  const neg = v => (v < 0 ? '−' : '') + sm(Math.abs(v));
  const head = '<button class="link row" style="gap:6px" data-a="nav" data-v="billing">' + I('back', 'sm') + 'Accounts</button><div class="row between" style="align-items:center"><div class="row" style="gap:16px;flex-wrap:nowrap">' + logoTile(c.company, c.logo) + '<div class="stack" style="gap:6px"><h1>' + esc(c.company) + '</h1><label class="row small muted" style="gap:10px">Project <select data-acctproj="1" class="projsel">' + sibs.map(x => '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(pname(x)) + '</option>').join('') + '</select></label></div></div><div class="row">' + btn('View quotation', 'doc', { type: 'quote', cid: c.id }, 'quiet', !q.lines.length) + (!['accepted', 'cancelled'].includes(q.status) ? btn('Edit quotation', 'quote-open', { id: c.id }, 'ghost') : '') + btn('Open project', 'open-client-tab', { id: c.id, t: 'overview' }, 'ghost') + '</div></div>';
  // 1. P&L
  const pickers = '<div class="row" style="gap:10px"><label class="row small muted" style="gap:8px">Period <select data-apmode="1" style="width:auto"><option value="month"' + (!whole ? ' selected' : '') + (keys.length ? '' : ' disabled') + '>By month</option><option value="all"' + (whole ? ' selected' : '') + '>Whole project</option></select></label>' + (!whole ? '<label class="monthpick">' + I('cal', 'sm') + '<select data-apk="1" aria-label="Month">' + keys.map(k => '<option value="' + k + '"' + (k === mk ? ' selected' : '') + '>' + pkName(k) + '</option>').join('') + '</select></label>' : '') + '</div>';
  const line = (l, v, cls) => '<div class="row between ' + (cls || '') + '"><span>' + l + '</span><b class="num">' + neg(v) + '</b></div>';
  const plCard = '<div class="card stack plbox"><div class="plnote">' + I('info', 'sm') + 'Based on costs entered for ' + (whole ? 'the whole project' : 'this month') + '.</div>' + line('Project income', income, 'plbig') + '<div class="stack" style="gap:6px">' + line('Project costs', costs, 'plbig') + line('Recorded team fees', feesT, 'plsub') + line('Other expenses', expT, 'plsub') + '</div><div class="plresult ' + (result < 0 ? 'bad' : '') + '"><div><b>' + (result < 0 ? 'Estimated loss' : 'Estimated result') + '</b><span class="small muted">' + (income ? margin + '% margin' : 'Nothing billed yet') + '</span></div><b class="num">' + neg(result) + '</b></div></div>';
  const prow = (ic, l, v, tone) => '<div class="porow"><span class="poic ' + (tone || '') + '">' + I(ic, 'sm') + '</span><span>' + l + '</span><b class="num' + (tone === 'gold' && v ? ' goldtxt' : '') + '">' + sm(v) + '</b></div>';
  const payCard = '<div class="card stack"><h2>Payment overview</h2>' + prow('dl', 'Client received', recv) + prow('hourglass', 'Outstanding', income - recv, 'gold') + prow('ul', 'Team paid', tPaid) + prow('hourglass', 'Team unpaid', feesT - tPaid, 'gold') + '</div>';
  const sec1 = '<section class="stack" style="gap:14px"><div class="row between"><h1 class="sech">Project P&amp;L</h1>' + pickers + '</div><div class="grid plgrid">' + plCard + payCard + '</div>' + (!whole ? '<button class="link row" style="gap:6px;align-self:flex-start" data-a="ap-all">' + I('doc', 'sm') + 'View full project</button>' : '') + '</section>';
  // 2. invoices
  const rows = rowsFor(c, false), key = r => 'inv:' + r.c.id + ':' + (r.data.id || r.data.m);
  const mi = (ic, label, a, d) => '<button class="mi" data-a="' + a + '" ' + Object.entries(d).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic, 'sm') + '<span>' + label + '</span></button>';
  const irow = r => { const open = !['locked', 'paid', 'void'].includes(r.state), pay = { cid: r.c.id, pa: r.paidA, m: r.data.m || '', id: r.data.id || '' }, items = (open && r.state === 'pending' ? mi('send', sendLbl(r), r.sentA, r.data) : '') + (open && r.state !== 'pending' && r.src && r.src.quick && r.src.quick.to && r.src.quick.to.email ? mi('send', 'Email the invoice again', r.sentA, r.data) : '') + (r.src && r.src.quick ? mi('wallet', 'Funds account', 'qi-fund-open', { id: r.src.id, cid: r.c ? r.c.id : r.data.cid }) : '') + (open ? mi('tick', 'Mark as paid', 'pay-open', pay) : '') + (r.state === 'void' ? '' : mi('doc', r.src && r.src.note ? 'Edit invoice note' : 'Add a note', 'inote-open', Object.assign({ cid: r.c.id }, r.data.id ? { id: r.data.id } : { m: r.data.m }))) + (r.state === 'void' ? '' : mi('edit', 'Change invoice number', 'num-open', Object.assign({ k: 'i', cid: r.c.id }, r.data.id ? { id: r.data.id } : { m: r.data.m })));
    return '<div class="ivr"><span class="num">' + esc(r.no) + '<span class="small muted ivfor">' + esc(r.label) + '</span></span><span class="num">' + esc(String(r.due).replace(/ \d{4}$/, '')) + '</span><span class="num">' + sm(r.amount) + '</span><span>' + pill(r.state) + '</span><span class="row" style="gap:6px;justify-content:flex-end;flex-wrap:nowrap"><button class="link" data-a="doc" ' + Object.entries(r.docData).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>View</button>' + (items ? '<span style="position:relative"><button class="iconbtn" data-a="menu" data-m="' + key(r) + '" aria-label="More for invoice ' + esc(r.no) + '">⋯</button>' + (S.menu === key(r) ? '<div class="menu imenu">' + items + '</div>' : '') + '</span>' : '') + '</span></div>'; };
  const sec2 = '<section class="stack" style="gap:14px"><div class="row between"><h1 class="sech">Invoices</h1>' + btn(I('plus', 'sm') + 'New invoice', 'inv-new') + '</div>' + depositCard(c, false) + '<div class="card ftable"><div class="ivr ivh"><span>Invoice</span><span>Due</span><span>Amount</span><span>Status</span><span class="right">Action</span></div>' + (rows.map(irow).join('') || '<p class="muted" style="margin:0;padding:16px 22px">No invoices yet. They are created when the quotation is accepted.</p>') + '</div></section>';
  // 3. team fees
  const fees = S.fees.filter(f => f.cid === c.id), frow = f => { const m = member(f.member), wh = feeWhere(f); return '<button class="fvr" data-a="fee-edit" data-id="' + f.id + '"><span class="row" style="gap:12px;flex-wrap:nowrap">' + avatar(f.member) + esc(m ? m.name : 'Removed') + '</span><span>' + esc(f.kind === 'task' ? (wh.step ? wh.step : wh.label) : f.kind === 'item' ? f.item : wh.label || feeLabel(c, f)) + '<span class="small muted fvsub">' + esc(f.kind === 'month' ? 'Monthly sum' + (f.m ? ' · ' + mName(c, f.m) : '') : f.kind === 'item' ? 'One-off item' : 'Per task') + '</span></span><span class="num">' + sm(f.amount) + '</span><span>' + feePill(f) + '</span></button>'; };
  const sec3 = '<section class="stack" style="gap:14px"><div class="row between"><h1 class="sech">Team fees</h1>' + btn(I('plus', 'sm') + 'Add fee', 'fee-new', { cid: c.id }) + '</div><div class="card ftable"><div class="fvr fvh"><span>Team member</span><span>Work</span><span>Fee</span><span>Payment</span></div>' + (fees.map(frow).join('') || '<p class="muted" style="margin:0;padding:16px 22px">No team fees yet.</p>') + '</div></section>';
  // 4. expenses
  const ex = (c.expenses || []).slice().sort((a, b) => b.date.localeCompare(a.date)), sel = ex.find(x => x.id === S.expSel) || ex[0], eic = x => /photo|shoot|video|camera/i.test(x.name + ' ' + x.category) ? 'camera' : /print|brochure|flyer|banner/i.test(x.name + ' ' + x.category) ? 'printer' : 'coins';
  const exList = '<div class="card ftable"><div class="exr exh"><span>Expense</span><span class="right">Amount</span></div>' + ex.map(x => '<button class="exr' + (sel && sel.id === x.id ? ' on' : '') + '" data-a="exp-sel" data-id="' + x.id + '"><span class="row" style="gap:12px;flex-wrap:nowrap">' + I(eic(x)) + esc(x.name) + '</span><span class="num right">' + sm(x.amount) + '</span></button>').join('') + '<div class="extot"><b>Total</b><b class="num">' + sm(ex.reduce((a, x) => a + x.amount, 0)) + '</b></div></div>';
  const drow = (ic, l, v) => '<div class="exd"><span class="row" style="gap:10px">' + I(ic, 'sm') + l + '</span><span>' + v + '</span></div>';
  const exDet = sel ? '<div class="card stack"><div class="row between"><h2>Expense details</h2><div class="row" style="gap:6px">' + btn(I('edit', 'sm') + 'Edit', 'exp-edit', { id: sel.id }, 'quiet') + '</div></div>' + drow('tag', 'Category', esc(sel.category || '—')) + drow('cal', 'Date', dlong(sel.date)) + drow('doc', 'Receipt', sel.file ? '<a class="link" href="/api/receipt/' + c.id + '/' + sel.id + '" target="_blank" rel="noopener">' + I('doc', 'sm') + esc(sel.fileName || 'Receipt') + '</a>' : '<span class="muted">None attached</span>') + drow('user', 'Paid by', esc(sel.paidBy || 'Gioia') + (claimInfo(sel) ? ' ' + claimInfo(sel).pill : '')) + (claimInfo(sel) ? '<p class="small muted" style="margin:0">' + esc(claimInfo(sel).text) + '</p>' : '') + (sel.note ? '<p class="small muted" style="margin:0">' + esc(sel.note) + '</p>' : '') + '</div>' : '';
  const sec4 = '<section class="stack" style="gap:14px"><div class="row between"><h1 class="sech">Project expenses</h1>' + btn(I('plus', 'sm') + 'Add expense', 'exp-new') + '</div>' + (ex.length ? '<div class="grid exgrid">' + exList + exDet + '</div>' : '<div class="card"><p class="muted" style="margin:0">No expenses yet. Add costs other than team fees, such as printing or a photoshoot. They are counted in the project P&amp;L.</p></div>') + '</section>';
  return '<div class="stack acctpg" style="gap:34px"><div class="stack" style="gap:14px">' + head + '</div>' + sec1 + sec2 + sec3 + sec4 + '</div>';
}
/* "Paid by" on an expense: the business, or a team member who paid it themselves (then it is theirs to claim back in Fees & payouts).
   Values: b:<business>, m:<member id>, x:<older free text that matches nobody> */
const BIZ_PAYERS = ['Gioia', 'The Ladies Cue', 'The Babies Cue'];
function payerPick(e) {
  if (!e) return { v: 'b:Gioia' };
  if (e.payer) return { v: 'm:' + e.payer };
  const t = String(e.paidBy || '').trim(), lo = t.toLowerCase();
  if (!t) return { v: 'b:Gioia' };
  const b = BIZ_PAYERS.find(z => z.toLowerCase() === lo); if (b) return { v: 'b:' + b };
  const hit = S.team.filter(m => m.name.toLowerCase() === lo), first = S.team.filter(m => m.name.split(/\s+/)[0].toLowerCase() === lo), one = hit.length === 1 ? hit : first.length === 1 && !hit.length ? first : [];
  if (one.length) return { v: 'm:' + one[0].id, matched: t, m: one[0] };
  return { v: 'x:' + t };
}
// where an expense's claim stands: waiting to be claimed, on an invoice, or paid back
function claimInfo(e) {
  const f = e && e.claim && S.fees.find(z => z.id === e.claim); if (!f) return null;
  const m = member(f.member), first = m ? m.name.split(' ')[0] : 'They', b = (S.bills || []).find(z => ['submitted', 'approved', 'queried'].includes(z.status) && z.lines.some(l => l.feeId === f.id));
  const po = (S.payouts || []).filter(p => p.lines.some(l => l.feeId === f.id)).sort((a, z) => z.date.localeCompare(a.date))[0];
  if ((f.paid || 0) >= f.amount) return { locked: true, pill: '<span class="pill ok">' + I('tick', 'sm') + 'Paid back</span>', text: 'Paid back to ' + (m ? m.name : 'them') + (po ? ' on ' + dshort(po.date) + ' ' + po.date.slice(0, 4) + (po.invoiceNo ? ' (invoice ' + po.invoiceNo + ')' : '') : '') + '.' };
  if (b) return { locked: true, pill: '<span class="pill info">On invoice ' + esc(b.no) + '</span>', text: first + ' has claimed it on invoice ' + b.no + '. It is marked paid back when you pay that invoice.' };
  return { locked: (f.paid || 0) > 0, pill: '<span class="pill gold">' + I('hourglass', 'sm') + 'To claim</span>', text: 'Shows in ' + first + '\'s Fees & payouts, ready to add to an invoice.' };
}
function payerField(M, e) {
  const pk = payerPick(e), cur = fv(M, 'ex-by', pk.v), ci = claimInfo(e), opt = (v, l) => '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(l) + '</option>';
  const team = S.team.slice().sort((a, b) => a.name.localeCompare(b.name));
  const sel = '<div class="field"><label for="ex-by">Paid by</label><select id="ex-by"' + (ci && ci.locked ? ' disabled' : '') + '><optgroup label="The business">' + BIZ_PAYERS.map(b => opt('b:' + b, b)).join('') + '</optgroup><optgroup label="A team member (to claim back)">' + team.map(m => opt('m:' + m.id, m.name)).join('') + '</optgroup>' + (pk.v.startsWith('x:') ? '<optgroup label="As entered before">' + opt(pk.v, pk.v.slice(2)) + '</optgroup>' : '') + '</select></div>';
  const note = ci ? '<p class="small muted" style="margin:-6px 0 0">' + ci.pill + ' ' + esc(ci.text) + (ci.locked ? ' Paid by can no longer change.' : '') + '</p>'
    : pk.matched && cur === pk.v ? '<p class="small muted" style="margin:-6px 0 0">"' + esc(pk.matched) + '" is now linked to ' + esc(pk.m.name) + '. Save to put it in ' + esc(pk.m.name.split(' ')[0]) + '\'s Fees & payouts as a claim.</p>'
    : '<p class="small muted" style="margin:-6px 0 0">If a team member paid it themselves, choose them: it shows in their Fees & payouts to claim back on their invoice.</p>';
  return { sel, note };
}
const payerVal = () => { const el = document.getElementById('ex-by'), v = el ? el.value : 'b:Gioia'; return v.startsWith('m:') ? { payer: v.slice(2), paidBy: '' } : { payer: '', paidBy: v.replace(/^[bx]:/, '') }; };
function expModal(M) {
  if (M.biz) return fundExpModal(M);
  const c = cAll().find(x => x.id === M.cid), e = M.biz ? (S.bizexp || []).find(x => x.id === M.id) || null : M.id && c ? (c.expenses || []).find(x => x.id === M.id) : null, v = (k, d) => esc(e ? e[k] : d || '');
  const cats = ['Marketing & creative', 'Printing', 'Advertising spend', 'Software & tools', 'Transport', 'Other'];
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:520px"><div class="row between"><h2>' + (e ? 'Edit expense' : M.biz ? 'Add a business expense' : 'Add an expense') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    (M.pick ? '<div class="field"><label for="ex-cid">Project <span class="req">*</span></label><select id="ex-cid">' + S.clients.map(x => '<option value="' + x.id + '">' + esc(x.company + ' · ' + pname(x)) + '</option>').join('') + '<option value="_biz">General business expense (no client)</option></select></div>' : '') + field('ex-name', 'What it was for', e ? e.name : '', 'text', true) + '<div class="meta"><div class="field"><label for="ex-amt">Amount (S$) <span class="req">*</span></label><input id="ex-amt" type="number" min="0" step="0.01" value="' + v('amount') + '"></div><div class="field"><label for="ex-date">Date <span class="req">*</span></label><input id="ex-date" type="date" value="' + v('date', new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10)) + '"></div></div>' +
    '<div class="meta"><div class="field"><label for="ex-cat">Category</label><select id="ex-cat">' + cats.map(x => '<option' + ((e ? e.category : cats[0]) === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' + payerField(M, e).sel + '</div>' + payerField(M, e).note +
    (M.biz ? '' : '<div class="field"><span class="lab">Receipt</span>' + (e && e.file && !M.drop ? '<div class="row between"><span class="small">' + I('doc', 'sm') + esc(e.fileName || 'Receipt') + '</span><button class="link small" data-a="exp-dropfile">Remove</button></div>' : '<input type="file" id="ex-file" accept="image/*,application/pdf">') + '</div>') + field('ex-note', 'Note (optional)', e ? e.note : '') +
    '<div class="row">' + btn('Save expense', 'exp-save') + (e ? btn('Delete', M.biz ? 'bexp-del' : 'exp-del', { id: e.id }, 'quiet') : '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
/* ---------- Funds: the three bank accounts (GIOIA, The Ladies Cue, The Babies Cue)
   expenses are the general business expenses (S.bizexp, each with an account); income and transfers are S.funds.tx;
   each account can have an opening balance from a date: records before that date are already in it, so they are listed but not counted */
const FUNDS = [['gioia', 'GIOIA'], ['tlc', 'The Ladies Cue'], ['tbc', 'The Babies Cue']];
const fName = k => (FUNDS.find(z => z[0] === k) || [, 'GIOIA'])[1];
const FUND_IN_CATS = ['Membership fees', 'Event tickets', 'Sponsorship', 'Donation', 'Funding', 'Refund', 'Other'];
const fOpen = k => ((S.funds || {}).open || {})[k] || null;
const fCounts = (k, date) => { const o = fOpen(k); return !o || String(date) >= o.date; };
function fundRecs() {
  const out = [];
  (S.bizexp || []).forEach(e => out.push({ kind: 'exp', id: e.id, acct: e.fund || 'gioia', date: e.date, amount: e.amount, desc: e.name, party: e.payee || '', category: e.category || '', note: e.note || '', files: e.files || [], src: e }));
  qiFundInvs().forEach(({ c, a }) => (a.parts || []).forEach(pt => out.push({ kind: 'in', id: 'inv:' + a.id + ':' + pt.id, acct: 'gioia', date: pt.date, amount: pt.amount, desc: 'Invoice ' + a.no + ' · ' + (a.quick.to.company || c.company), party: a.quick.to.company || c.company, category: 'Invoice payment', note: a.quick.fund !== 'gioia' ? 'For ' + fName(a.quick.fund) + ': pass it on with a transfer' : '', files: [], src: { at: pt.at, by: pt.by }, inv: { cid: c.id, id: a.id, no: a.no, fund: a.quick.fund } })));
  ((S.funds || {}).tx || []).forEach(t => out.push({ kind: t.kind, id: t.id, acct: t.acct, to: t.to, date: t.date, amount: t.amount, desc: t.desc || '', party: t.kind === 'in' ? t.from || '' : '', category: t.category || '', note: t.note || '', files: t.files || [], src: t }));
  return out.sort((a, b) => b.date.localeCompare(a.date) || String(b.src.at || '').localeCompare(String(a.src.at || '')));
}
// what a record does to account k: + money in, - money out, 0 not this account
function qiFundInvs() { const out = []; cAll().forEach(c => (c.adhoc || []).forEach(a => { if (a.quick && a.quick.fund && a.status !== 'void') out.push({ c, a }); })); return out; }
// invoice money received for The Ladies Cue / The Babies Cue that has not been passed on yet
function fundOwed() { const tx = (S.funds || {}).tx || [];
  return qiFundInvs().filter(({ a }) => a.quick.fund !== 'gioia').map(({ c, a }) => { const got = (a.parts || []).reduce((t, p) => t + p.amount, 0), moved = tx.filter(t => t.kind === 'xfer' && t.inv === a.id).reduce((t, x) => t + x.amount, 0); return { c, a, owed: Math.round((got - moved) * 100) / 100 }; }).filter(z => z.owed > 0.004); }
const fEffect = (r, k) => r.kind === 'exp' ? (r.acct === k ? -r.amount : 0) : r.kind === 'in' ? (r.acct === k ? r.amount : 0) : r.acct === k ? -r.amount : r.to === k ? r.amount : 0;
const fCounted = (r, k) => fEffect(r, k) !== 0 && fCounts(k, r.date);
function fBal(k, upTo) { const o = fOpen(k); return Math.round(((o ? o.amount : 0) + fundRecs().reduce((s, r) => s + (fCounted(r, k) && (!upTo || r.date <= upTo) ? fEffect(r, k) : 0), 0)) * 100) / 100; }
const fToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const fileIco = f => /^image\//.test(f.type || '') || /\.(png|jpe?g|heic|webp|gif)$/i.test(f.name || '') ? 'image' : 'doc';
function fundFilter() {
  const k = S.fAcct || '', q = (S.fq || '').trim().toLowerCase(), from = S.fFrom || '', to = S.fTo || '';
  return fundRecs().filter(r => (!k || r.acct === k || r.to === k) && (!from || r.date >= from) && (!to || r.date <= to) &&
    (!q || [r.desc, r.party, r.note, r.category, fName(r.acct), r.to ? fName(r.to) : '', String(r.amount), r.kind === 'xfer' ? 'transfer' : r.kind === 'in' ? 'income' : 'expense', ...r.files.map(f => f.name)].join(' ').toLowerCase().includes(q)));
}
function fundsPage() {
  const k = S.fAcct || '', rows = fundFilter(), today = fToday();
  const card = ([id, name]) => { const o = fOpen(id), b = fBal(id);
    return '<div class="fcard' + (k === id ? ' on' : '') + '"><button class="fcard-main" data-a="f-acct" data-k="' + (k === id ? '' : id) + '" aria-pressed="' + (k === id) + '"><span class="fcard-name">' + esc(name) + '</span><span class="fcard-bal' + (b < 0 ? ' neg' : '') + '">' + sm(b) + '</span></button>' +
      '<div class="fcard-open small muted">' + (o ? 'Opening ' + sm(o.amount) + ' on ' + dshort(o.date) + ' ' + String(o.date).slice(0, 4) + ' · ' : 'No opening balance yet · ') + '<button class="link small" data-a="f-open" data-k="' + id + '">' + (o ? 'Edit' : 'Set it') + '</button></div>' + I('leaf', 'fleaf') + '</div>'; };
  const pills = '<div class="row wrap" style="gap:8px" role="group" aria-label="Account">' + [['', 'All accounts']].concat(FUNDS).map(([id, n]) => '<button class="fpill' + (k === id ? ' on' : '') + '" data-a="f-acct" data-k="' + id + '" aria-pressed="' + (k === id) + '">' + esc(n) + '</button>').join('') + '</div>';
  const filters = '<div class="row wrap ffilt" style="gap:10px"><label class="fsearch">' + I('search', 'sm') + '<input data-fq="1" type="search" placeholder="Search description, category, amount, file…" value="' + esc(S.fq || '') + '" aria-label="Search transactions"></label>' +
    '<label class="fdate"><span class="small muted">From</span><input type="date" data-fdate="from" value="' + esc(S.fFrom || '') + '"></label><label class="fdate"><span class="small muted">To</span><input type="date" data-fdate="to" value="' + esc(S.fTo || '') + '"></label>' +
    (S.fq || S.fFrom || S.fTo ? '<button class="link small" data-a="f-clear">Clear</button>' : '') + '</div>';
  const moneyIn = r => { if (r.kind === 'xfer') return k ? (r.to === k ? r.amount : 0) : 0; return r.kind === 'in' ? r.amount : 0; };
  const moneyOut = r => { if (r.kind === 'xfer') return k ? (r.acct === k ? r.amount : 0) : 0; return r.kind === 'exp' ? r.amount : 0; };
  const counted = r => k ? fCounted(r, k) : r.kind === 'xfer' ? fCounts(r.acct, r.date) : fCounts(r.acct, r.date);
  const row = r => {
    const inA = moneyIn(r), outA = moneyOut(r), not = !counted(r);
    const acc = r.kind === 'xfer' ? esc(fName(r.acct)) + ' <span class="muted">→</span> ' + esc(fName(r.to)) : esc(fName(r.acct));
    const what = r.kind === 'xfer' ? (k ? (r.acct === k ? 'Transfer to ' + fName(r.to) : 'Transfer from ' + fName(r.acct)) + (r.desc && r.desc !== 'Transfer' ? ' · ' + r.desc : '') : r.desc || 'Transfer') : r.desc;
    const tag = r.kind === 'xfer' ? '<span class="ftag xfer">' + I('swap', 'sm') + 'Transfer' + (k ? '' : ' ' + sm(r.amount)) + '</span>' : r.kind === 'in' ? '<span class="ftag in">Income</span>' : '<span class="ftag out">Expense</span>';
    return '<button class="ftr' + (not ? ' not' : '') + '" data-a="f-view" data-kind="' + r.kind + '" data-id="' + r.id + '"><span class="num">' + esc(dshort(r.date)) + '<span class="small muted fyr"> ' + String(r.date).slice(0, 4) + '</span></span><span class="facc">' + acc + '</span>' +
      '<span class="fdesc"><span>' + esc(what) + '</span><span class="row" style="gap:6px;flex-wrap:wrap">' + tag + (r.party ? '<span class="small">' + (r.kind === 'in' ? 'From ' : 'To ') + '<b>' + esc(r.party) + '</b></span>' : '') + (r.category ? '<span class="small muted">' + esc(r.category) + '</span>' : '') + (not ? '<span class="small muted">Before the opening balance, not counted</span>' : '') + '</span></span>' +
      '<span class="num right fin' + (inA ? '' : ' nil') + '">' + (inA ? sm(inA) : '<span class="muted">—</span>') + '</span><span class="num right fout' + (outA ? '' : ' nil') + '">' + (outA ? sm(outA) : '<span class="muted">—</span>') + '</span>' +
      '<span class="fatt' + (r.files.length ? '' : ' nil') + '">' + (r.files.length ? I('clip', 'sm') + (r.files.length === 1 ? '<span class="fatt-n">' + esc(r.files[0].name) + '</span>' : r.files.length + ' files') : '<span class="muted">—</span>') + '</span></button>';
  };
  const tIn = rows.filter(counted).reduce((s, r) => s + moneyIn(r), 0), tOut = rows.filter(counted).reduce((s, r) => s + moneyOut(r), 0), nX = rows.filter(r => r.kind === 'xfer').length;
  const table = '<div class="card ftable fundtbl"><div class="ftr fth"><span>Date</span><span>Account</span><span>Description</span><span class="right">In</span><span class="right">Out</span><span>Attachment</span></div>' +
    (rows.map(row).join('') || '<p class="muted" style="margin:0;padding:18px 22px">' + (fundRecs().length ? 'Nothing matches this search or these dates.' : 'No transactions yet. Add income, an expense or a transfer to start.') + '</p>') +
    (rows.length ? '<div class="ftr ftot"><span></span><span></span><span class="small muted">' + rows.length + ' transaction' + (rows.length === 1 ? '' : 's') + (!k && nX ? ' · transfers move money between the accounts, so they are not counted as money in or out' : '') + '</span><span class="num right">' + sm(tIn) + '</span><span class="num right">' + sm(tOut) + '</span><span></span></div>' : '') + '</div>';
  return '<div class="stack fundspg" style="gap:26px"><div class="row between" style="align-items:flex-end;gap:14px"><div><h1>Funds</h1><p class="muted" style="margin:4px 0 0">GIOIA · The Ladies Cue · The Babies Cue</p></div><div class="row" style="gap:10px;align-items:center"><span class="small muted">As at ' + esc(dshort(today) + ' ' + today.slice(0, 4)) + '</span>' + btn(I('download', 'sm') + 'Export', 'f-export', {}, 'ghost') + '</div></div>' +
    '<div class="grid g3 fcards">' + FUNDS.map(card).join('') + '</div>' +
    fundOwed().map(z => '<div class="card row between fowed" style="gap:12px"><span>' + I('swap', 'sm') + ' <b>' + sm(z.owed) + ' to pass on to ' + esc(fName(z.a.quick.fund)) + '</b><br><span class="small muted">Paid into GIOIA for invoice ' + esc(z.a.no) + ' · ' + esc(z.a.quick.to.company || '') + '</span></span>' + btn('Record the transfer', 'f-pass', { id: z.a.id }, 'ghost') + '</div>').join('') +
    '<div class="row wrap" style="gap:10px">' + btn(I('plus', 'sm') + 'Add income', 'f-new', { kind: 'in' }) + btn(I('plus', 'sm') + 'Add expense', 'f-new', { kind: 'exp' }, 'ghost') + btn(I('swap', 'sm') + 'Transfer funds', 'f-new', { kind: 'xfer' }, 'ghost') + '</div>' +
    '<div class="stack" style="gap:14px"><div class="row between wrap" style="gap:12px"><h2 style="margin:0">Transactions' + (k ? ' · ' + esc(fName(k)) : '') + '</h2>' + pills + '</div>' + filters + table + '</div></div>';
}
// form values survive a redraw (e.g. after adding an attachment)
function fSync() { const M = S.modal; if (!M) return; M.v = M.v || {}; document.querySelectorAll('.modal .sheet input[id], .modal .sheet select[id], .modal .sheet textarea[id]').forEach(el => { if (el.type !== 'file') M.v[el.id] = el.type === 'checkbox' ? el.checked : el.value; }); }
const fv = (M, id, d) => M.v && M.v[id] !== undefined ? M.v[id] : d == null ? '' : d;
const fSel = (id, label, opts, cur, req) => '<div class="field"><label for="' + id + '">' + label + (req ? ' <span class="req">*</span>' : '') + '</label><select id="' + id + '">' + opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></div>';
const fIn = (id, label, cur, type, req, extra) => '<div class="field"><label for="' + id + '">' + label + (req ? ' <span class="req">*</span>' : '') + '</label>' + (type === 'area' ? '<textarea id="' + id + '" rows="2">' + esc(cur) + '</textarea>' : '<input id="' + id + '" type="' + (type || 'text') + '"' + (extra || '') + ' value="' + esc(cur) + '">') + '</div>';
function attBox(M) {
  const fs = M.files || [];
  return '<div class="stack fatbox" style="gap:8px"><h3 class="fath">Receipts & attachments</h3>' + fs.map((f, i) => '<div class="fatrow">' + I(fileIco(f), 'sm') + '<span class="fatname">' + esc(f.name) + '</span>' +
    '<a class="link small" href="/api/fund-file/' + encodeURIComponent(f.id) + '" target="_blank" rel="noopener">View</a><a class="link small" href="/api/fund-file/' + encodeURIComponent(f.id) + '?dl=1">Download</a>' +
    '<button class="iconbtn" data-a="f-rmfile" data-i="' + i + '" aria-label="Remove ' + esc(f.name) + '">' + I('x', 'sm') + '</button></div>').join('') +
    '<label class="fatadd' + (M.up ? ' busy' : '') + '">' + I('plus', 'sm') + (M.up ? 'Uploading…' : 'Add attachment') + '<input type="file" data-fup="1" multiple accept="image/*,application/pdf,.heic" ' + (M.up ? 'disabled' : '') + '></label><span class="small muted">PDF, photo or screenshot, up to 25 MB each</span></div>';
}
function fundTxModal(M) {
  const t = M.id ? ((S.funds || {}).tx || []).find(z => z.id === M.id) : null, xf = M.fk === 'xfer', today = fToday();
  if (M.files === undefined) M.files = t ? (t.files || []).slice() : [];
  const accts = FUNDS.map(([v, l]) => [v, l]);
  const body = xf
    ? fIn('ft-date', 'Transfer date', fv(M, 'ft-date', t ? t.date : today), 'date', true) + '<div class="meta">' + fSel('ft-acct', 'From', accts, fv(M, 'ft-acct', t ? t.acct : 'gioia'), true) + fSel('ft-to', 'To', accts, fv(M, 'ft-to', t ? t.to : 'tbc'), true) + '</div>' +
      fIn('ft-amt', 'Amount (S$)', fv(M, 'ft-amt', t ? t.amount : ''), 'number', true, ' min="0" step="0.01"') + fIn('ft-desc', 'Description', fv(M, 'ft-desc', t ? t.desc : ''), 'text', false, ' placeholder="e.g. Funding for the year-end party"') + fIn('ft-note', 'Notes (optional)', fv(M, 'ft-note', t ? t.note : ''), 'area')
    : fSel('ft-acct', 'Account', accts, fv(M, 'ft-acct', t ? t.acct : S.fAcct || 'gioia'), true) + fIn('ft-desc', 'Description', fv(M, 'ft-desc', t ? t.desc : ''), 'text', true, ' placeholder="e.g. Members\' annual fees"') + partyField('ft-from', 'Received from', fv(M, 'ft-from', t ? t.from || '' : ''), 'in', 'e.g. Lyra Tan, or the sponsor\'s company') +
      '<div class="meta">' + fIn('ft-amt', 'Amount (S$)', fv(M, 'ft-amt', t ? t.amount : ''), 'number', true, ' min="0" step="0.01"') + fSel('ft-cat', 'Category', FUND_IN_CATS.map(x => [x, x]), fv(M, 'ft-cat', t ? t.category : FUND_IN_CATS[0])) + '</div>' +
      fIn('ft-date', 'Date', fv(M, 'ft-date', t ? t.date : today), 'date', true) + fIn('ft-note', 'Notes (optional)', fv(M, 'ft-note', t ? t.note : ''), 'area');
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet fsheet" style="max-width:520px"><div class="row between"><h2>' + (xf ? (t ? 'Edit transfer' : 'Transfer funds') : t ? 'Edit income' : 'Add income') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    (xf ? '<p class="small muted" style="margin:0">One linked record: it takes the amount out of the first account and adds it to the second.</p>' : '') + body + attBox(M) +
    '<div class="row">' + btn(t ? 'Save changes' : xf ? 'Record transfer' : 'Add income', 'f-save') + (t ? btn('Delete', 'f-del', { id: t.id }, 'quiet') : '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
function partyField(id, label, cur, kind, ph) {
  const seen = [...new Set(fundRecs().filter(r => r.kind === kind && r.party).map(r => r.party))].sort((a, b) => a.localeCompare(b)).slice(0, 200);
  return fIn(id, label, cur, 'text', true, ' list="' + id + '-l" autocomplete="off" placeholder="' + esc(ph) + '"') + '<datalist id="' + id + '-l">' + seen.map(v => '<option value="' + esc(v) + '">').join('') + '</datalist>';
}
function fundExpModal(M) {
  const e = M.id ? (S.bizexp || []).find(x => x.id === M.id) : null, today = fToday();
  if (M.files === undefined) M.files = e ? (e.files || []).slice() : [];
  const cats = ['Events', 'Food & drinks', 'Gifts', 'Venue', 'Marketing & creative', 'Printing', 'Advertising spend', 'Software & tools', 'Transport', 'Bank charges', 'Other'], cur = fv(M, 'ex-cat', e ? e.category : M.fromFunds ? 'Events' : 'Software & tools');
  const catOpts = (cats.includes(cur) || !cur ? cats : [cur].concat(cats)).map(x => [x, x]);
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet fsheet" style="max-width:520px"><div class="row between"><h2>' + (e ? 'Edit expense' : 'Add expense') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    fSel('ex-fund', 'Account', FUNDS, fv(M, 'ex-fund', e ? e.fund || 'gioia' : S.fAcct || 'gioia'), true) + fIn('ex-name', 'Description', fv(M, 'ex-name', e ? e.name : ''), 'text', true, ' placeholder="e.g. Year-end dinner"') + partyField('ex-payee', 'Paid to', fv(M, 'ex-payee', e ? e.payee || '' : ''), 'exp', 'e.g. Grab, GoDaddy, the restaurant') +
    '<div class="meta">' + fIn('ex-amt', 'Amount (S$)', fv(M, 'ex-amt', e ? e.amount : ''), 'number', true, ' min="0" step="0.01"') + fSel('ex-cat', 'Category', catOpts, cur) + '</div>' +
    '<div class="meta">' + fIn('ex-date', 'Date', fv(M, 'ex-date', e ? e.date : today), 'date', true) + payerField(M, e).sel + '</div>' + payerField(M, e).note + fIn('ex-note', 'Notes (optional)', fv(M, 'ex-note', e ? e.note : ''), 'area') + attBox(M) +
    '<div class="row">' + btn(e ? 'Save changes' : 'Add expense', 'exp-save') + (e ? btn('Delete', 'bexp-del', { id: e.id }, 'quiet') : '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
function fundViewModal(M) {
  const r = fundRecs().find(z => z.kind === M.k && z.id === M.id); if (!r) return '';
  const k = S.fAcct || '', d = (l, v) => '<div class="exd"><span>' + l + '</span><span>' + v + '</span></div>';
  const title = r.kind === 'xfer' ? 'Transfer' : r.kind === 'in' ? 'Income' : 'Expense';
  const effects = r.kind === 'xfer' ? d('From', esc(fName(r.acct)) + ' <span class="num fout">−' + sm(r.amount) + '</span>') + d('To', esc(fName(r.to)) + ' <span class="num fin">+' + sm(r.amount) + '</span>') : d('Account', esc(fName(r.acct)));
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet fsheet" style="max-width:520px"><div class="row between"><h2>' + title + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:12px">' +
    '<div><div class="fview-amt ' + (r.kind === 'in' ? 'fin' : r.kind === 'exp' ? 'fout' : '') + '">' + sm(r.amount) + '</div><div>' + esc(r.desc || title) + '</div></div>' +
    '<div class="card" style="padding:4px 16px">' + effects + d('Date', esc(dlong(r.date))) + (r.kind !== 'xfer' ? d(r.kind === 'in' ? 'Received from' : 'Paid to', r.party ? esc(r.party) : '<span class="muted">Not recorded</span>') : '') + (r.category ? d('Category', esc(r.category)) : '') + (r.kind === 'exp' && r.src.paidBy ? d('Paid by', esc(r.src.paidBy) + (claimInfo(r.src) ? '<br>' + claimInfo(r.src).pill + ' <span class="small muted">' + esc(claimInfo(r.src).text) + '</span>' : '')) : '') + (r.note ? d('Notes', esc(r.note)) : '') + d('Recorded', esc((r.src.by || '') + (r.src.at ? ', ' + dshort(String(r.src.at).slice(0, 10)) : '')) + (r.src.edBy ? '<br><span class="small muted">Edited by ' + esc(r.src.edBy) + '</span>' : '')) + '</div>' +
    (r.kind === 'xfer' ? '' : !fCounts(r.acct, r.date) ? '<p class="small muted" style="margin:0">Dated before ' + esc(fName(r.acct)) + '\'s opening balance, so it is already part of that balance and not counted again.</p>' : '') +
    '<div class="stack" style="gap:8px"><h3 class="fath">Attachments</h3>' + (r.files.length ? r.files.map(f => '<div class="fatrow">' + I(fileIco(f), 'sm') + '<span class="fatname">' + esc(f.name) + '</span><a class="link small" href="/api/fund-file/' + encodeURIComponent(f.id) + '" target="_blank" rel="noopener">View</a><a class="link small" href="/api/fund-file/' + encodeURIComponent(f.id) + '?dl=1">Download</a></div>').join('') : '<p class="small muted" style="margin:0">None yet. Edit to add a receipt or confirmation.</p>') + '</div>' +
    (r.inv ? '<p class="small muted" style="margin:0">Recorded from the payment on invoice ' + esc(r.inv.no) + '. To change it, change the payment in Accounts → Invoices.</p><div class="row">' + btn('Close', 'close-modal', {}, 'quiet') + '</div>' : '<div class="row">' + btn(I('edit', 'sm') + 'Edit', 'f-edit', { kind: r.kind, id: r.id }) + btn('Close', 'close-modal', {}, 'quiet') + '</div>') + '</div></div></div>';
}
// who gets a visit's calendar invite (the same people the server picks), for the check before sending
function invPeople(c, e) {
  const kd = kdir(e.kid) || {}, m = e.film !== false ? S.team.find(z => z.id === e.manager) : null, b = e.svc ? L.svcBrand(c, e.svc) : '';
  const all = (c.email ? [{ name: c.contact || c.company, em: c.email }] : []).concat((c.contacts || []).filter(z => z.email && z.mail !== false).map(z => ({ name: z.name || c.company, em: z.email })));
  const own = b ? L.brandOwners(c, b).filter(z => z.brandMail).map(z => String(z.email).toLowerCase()) : [], pick = all.filter(w => own.includes(String(w.em).toLowerCase()));
  return [{ role: 'KOM', icon: 'camera', name: kd.name || e.kom, em: kd.email || '', miss: 'No email yet. Add it in the KOM directory.' }]
    .concat(m ? [{ role: 'On-site manager', icon: 'user', name: m.name, em: m.email || '', miss: 'No email on the Team page.' }] : [])
    .concat((pick.length ? pick : all).map(w => ({ role: 'Client', icon: 'users', name: w.name, em: w.em })))
    .concat([{ role: 'Gioia', icon: 'folder', name: 'Projects inbox', em: 'projects@gioia.asia' }]);
}
function invConfModal(M) {
  const c = S.clients.find(z => z.id === M.cid) || {}, e = (c.events || []).find(z => z.id === M.id) || {}, again = e.invite && !e.invite.cancelled, ppl = invPeople(c, e), n = ppl.filter(z => z.em).length;
  const row = z => '<div class="row" style="gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)"><span class="iconbtn sm" style="pointer-events:none">' + I(z.icon, 'sm') + '</span><div style="flex:1;min-width:0"><div class="small muted">' + esc(z.role) + '</div><div><b>' + esc(z.name) + '</b>' + (z.em ? ' <span class="small muted">' + esc(z.em) + '</span>' : '') + '</div>' + (z.em ? '' : '<div class="small" style="color:var(--bad,#b3261e)">' + esc(z.miss) + '</div>') + '</div>' + (z.em ? '<span class="small ok">' + I('tick', 'sm') + '</span>' : '<span class="pill gold">Skipped</span>') + '</div>';
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:520px"><div class="row between"><h2>' + (again ? 'Send the invite again' : 'Send calendar invite') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    '<div style="background:var(--soft,#f7f3ea);border-radius:12px;padding:12px 14px"><b>' + esc(e.kom || '') + '</b><div class="small muted">' + vwhen(e) + (e.outlet ? ' · ' + esc(e.outlet) : '') + (e.treatment ? ' · ' + esc(e.treatment) : '') + '</div></div>' +
    '<div><div class="small muted" style="margin-bottom:2px">Goes to</div>' + ppl.map(row).join('') + '</div>' +
    '<p class="small muted" style="margin:0">' + I('cal', 'sm') + ' They tap Yes and it goes into their calendar. Change the visit later and they get the update; cancel it and it comes off their calendars.</p>' +
    '<div class="row" style="justify-content:flex-end;gap:8px">' + btn('Cancel', 'close-modal', {}, 'quiet') + btn(I('send', 'sm') + 'Send to ' + n + ' ' + (n === 1 ? 'person' : 'people'), 'inv-send', {}, '', !n) + '</div></div></div></div>';
}
function mgrPickModal(M) {
  const c = S.clients.find(z => z.id === M.cid) || {}, e = (c.events || []).find(z => z.id === M.id) || {};
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:460px"><div class="row between"><h2>On-site manager</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    '<p class="small muted" style="margin:0">' + esc(e.kom || '') + ' · ' + vwhen(e) + (e.outlet ? ' · ' + esc(e.outlet) : '') + '. Choose the team member who is free. Confirming sends the calendar invite to the KOM, this manager, the client and projects@gioia.asia.</p>' +
    '<label class="field"><span>Team member</span><select id="mp-who"><option value="">Choose…</option>' + teamOpts(e.manager || '', false, 'team') + '</select></label>' +
    '<div class="row" style="justify-content:flex-end;gap:8px">' + btn('Cancel', 'close-modal', {}, 'quiet') + btn(I('tick', 'sm') + 'Confirm and send invite', 'mgr-save', {}) + '</div></div></div></div>';
}
function fundOpenModal(M) {
  const o = fOpen(M.k) || {};
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:460px"><div class="row between"><h2>Opening balance · ' + esc(fName(M.k)) + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    '<p class="small muted" style="margin:0">The bank balance on the day you start tracking. Records dated before this day are already in it, so they are not counted again.</p>' +
    '<div class="meta">' + fIn('fo-amt', 'Balance (S$)', o.amount != null ? o.amount : '', 'number', true, ' step="0.01"') + fIn('fo-date', 'As at', o.date || fToday(), 'date', true) + '</div>' +
    '<div class="row">' + btn('Save', 'f-open-save', { k: M.k }) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
function fundExportModal(M) {
  const y = fToday().slice(0, 4);
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:460px"><div class="row between"><h2>Export for the accountant</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    fSel('fx-acct', 'Account', [['', 'All three accounts']].concat(FUNDS), S.fAcct || '') + '<div class="meta">' + fIn('fx-from', 'From', S.fFrom || y + '-01-01', 'date', true) + fIn('fx-to', 'To', S.fTo || y + '-12-31', 'date', true) + '</div>' +
    '<p class="small muted" style="margin:0">An Excel file with a summary for each account (opening, money in and out, transfers, closing) and every transaction with its attachments listed.</p>' +
    '<div class="row">' + btn(I('download', 'sm') + 'Download', 'f-export-go') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
function fundWorkbook(acct, from, to) {
  const ks = acct ? [acct] : FUNDS.map(z => z[0]), all = fundRecs().slice().reverse(), r2 = n => Math.round(n * 100) / 100;
  const before = k => { const o = fOpen(k); return r2((o && o.date <= from ? o.amount : 0) + all.reduce((s, r) => s + (fCounted(r, k) && r.date < from ? fEffect(r, k) : 0), 0)); };
  const summary = [['Account', 'Start balance (S$)', 'Income (S$)', 'Expenses (S$)', 'Transfers in (S$)', 'Transfers out (S$)', 'Balance at ' + to + ' (S$)']];
  ks.forEach(k => { const inR = all.filter(r => r.date >= from && r.date <= to && fCounted(r, k)); const o = fOpen(k), openIn = o && o.date > from && o.date <= to ? o.amount : 0;
    const inc = inR.filter(r => r.kind === 'in').reduce((s, r) => s + r.amount, 0), exp = inR.filter(r => r.kind === 'exp').reduce((s, r) => s + r.amount, 0), xin = inR.filter(r => r.kind === 'xfer' && r.to === k).reduce((s, r) => s + r.amount, 0), xout = inR.filter(r => r.kind === 'xfer' && r.acct === k).reduce((s, r) => s + r.amount, 0);
    summary.push([fName(k), before(k) + openIn, r2(inc), r2(exp), r2(xin), r2(xout), r2(before(k) + openIn + inc - exp + xin - xout)]); });
  summary.push([], ['Start balance: the balance on ' + from + ', or the opening balance when that is set later than ' + from + '.']);
  if (o0()) summary.push(['Opening balances: ' + FUNDS.filter(z => ks.includes(z[0]) && fOpen(z[0])).map(z => z[1] + ' ' + fOpen(z[0]).amount + ' on ' + fOpen(z[0]).date).join('; ')]);
  function o0() { return ks.some(k => fOpen(k)); }
  const head = ['Date', 'Account', 'Type', 'Description', 'Received from or paid to', 'Category', 'Money in (S$)', 'Money out (S$)'].concat(acct ? ['Balance (S$)'] : []).concat(['Notes', 'Attachments', 'Counted']);
  let run = acct ? before(acct) : 0; const tx = [head];
  all.filter(r => r.date >= from && r.date <= to && ks.some(k => fEffect(r, k) !== 0)).forEach(r => {
    const ok = acct ? fCounted(r, acct) : fCounts(r.acct, r.date), inA = r.kind === 'in' ? r.amount : r.kind === 'xfer' && acct && r.to === acct ? r.amount : 0, outA = r.kind === 'exp' ? r.amount : r.kind === 'xfer' && acct && r.acct === acct ? r.amount : 0;
    if (acct && ok) run = r2(run + inA - outA);
    tx.push([r.date, r.kind === 'xfer' ? fName(r.acct) + ' → ' + fName(r.to) : fName(r.acct), r.kind === 'xfer' ? 'Transfer' : r.kind === 'in' ? 'Income' : 'Expense', r.desc, r.party || '', r.category, inA ? r2(inA) : '', outA ? r2(outA) : ''].concat(acct ? [ok ? run : ''] : []).concat([r.note, r.files.map(f => f.name).join(', '), ok ? 'Yes' : 'No, before the opening balance']));
  });
  return xlsx([{ name: 'Summary', rows: summary }, { name: 'Transactions', rows: tx }]);
}
async function fUpload(files) {
  const M = S.modal; if (!M) return; fSync(); M.up = true; render();
  const acct = (M.v && (M.v['ft-acct'] || M.v['ex-fund'])) || 'gioia';
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { toast(f.name + ' is over 25 MB.'); continue; }
    try { const r = await fetch('/api/fund-upload?acct=' + encodeURIComponent(acct) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f }), j = await r.json();
      if (j.error) { toast(j.error); continue; } (M.files = M.files || []).push({ id: j.fileId, name: f.name, type: f.type || '' }); } catch (er) { toast(f.name + ' did not upload. Check your connection and try again.'); }
  }
  if (S.modal === M) { M.up = false; render(); }
}
/* ---------- Accounts: a short overview, with each detailed list on its own page ----------
   income is recognised in the month it is scheduled (each monthly invoice, one-off services in the month of their invoice);
   costs in the month of the work (team and vendor fees) or on their own date (expenses). Deposits are never income. */
const ROLES = [['team', 'Team member'], ['vendor', 'Vendor'], ['streamer', 'Live streamer'], ['kom', 'KOM'], ['admin', 'Admin']];
const isVen = m => !!m && !m.admin && (['vendor', 'streamer', 'kom'].includes(m.kind) || !!m.company || !!m.what);
const nowKey = () => pk(new Date().getFullYear(), new Date().getMonth());
// a task's month is only worth showing when it isn't this month
const mOther = (c, m) => m && L.monthKey(c, m) !== nowKey() ? mName(c, m) : '';
function aPer() { if (!S.ap) S.ap = { mode: 'm', m: nowKey(), y: nowKey().slice(0, 4) }; return S.ap; }
const inP = (k, p) => !!k && (p.mode === 'all' || (p.mode === 'y' ? k.startsWith(p.y) : k === p.m));
const perName = p => p.mode === 'all' ? 'the whole project' : p.mode === 'y' ? p.y : pkName(p.m);
function allKeys() { return [...new Set(pnlEntries('work').concat(pnlEntries('cash')).map(e => e.k).filter(Boolean).concat([nowKey()]))].sort(); }
function perPicker(full) {
  const p = aPer(), ks = allKeys(), ys = [...new Set(ks.map(k => k.slice(0, 4)))], mode = full && S.pfull ? 'all' : p.mode;
  const seg = '<div class="seg pseg">' + [['m', 'Monthly'], ['y', 'Yearly']].concat(full ? [['all', 'Full project']] : []).map(([v, l]) => '<button data-a="ap-mode" data-m="' + v + '" aria-pressed="' + (mode === v) + '">' + l + '</button>').join('') + '</div>';
  const sel = mode === 'all' ? '' : '<label class="monthpick">' + I('cal', 'sm') + '<select data-apsel="1" aria-label="Period">' + (mode === 'y' ? ys.slice().reverse().map(y => '<option value="' + y + '"' + (y === p.y ? ' selected' : '') + '>' + y + '</option>') : ks.slice().reverse().map(k => '<option value="' + k + '"' + (k === p.m ? ' selected' : '') + '>' + pkName(k) + '</option>')).join('') + '</select></label>';
  return '<div class="row" style="gap:10px">' + seg + sel + '</div>';
}
function feeKey(f) { if (/^\d{4}-\d{2}$/.test(f.acc || '')) return f.acc; const c = cAll().find(x => x.id === f.cid); let k = pkIso(f.ldate || f.created); if (f.ldate) return k; if (c) { const t = f.kind === 'task' && c.tasks.find(z => z.id === f.taskId), m = f.kind === 'task' ? t && t.m : f.kind === 'item' ? 0 : f.m; if (m) { const x = ym(c, m); k = pk(x.y, x.mo); } } return k; }
function incomeItems(p, cid) { return pnlEntries('work', cid).filter(e => e.dir === 'in' && inP(e.k, p)); }
function costItems(p, cid) {
  const out = [];
  S.fees.filter(f => !f.reimb && (!cid || f.cid === cid)).forEach(f => { const k = feeKey(f); if (!inP(k, p)) return; const m = member(f.member), c = cAll().find(x => x.id === f.cid), st = fx(f), w = feeWhere(f); out.push({ cat: isVen(m) ? 'vendor' : 'team', k, cid: f.cid, c, who: m ? m.name + (m.company && m.company !== m.name ? ' (' + m.company + ')' : '') : 'Removed', desc: f.kind === 'item' ? f.item : f.kind === 'task' ? (w.step || w.label) : (w.label || ''), amount: f.amount, earned: st.earned, paid: Math.min(st.paid, f.amount), status: st.state, fee: f }); });
  cAll().filter(c => !cid || c.id === cid).forEach(c => (c.expenses || []).forEach(x => { const k = pkIso(x.date); if (!inP(k, p)) return; out.push({ cat: 'exp', k, cid: c.id, c, who: x.paidBy || 'Gioia', desc: x.name + (x.category ? ' · ' + x.category : ''), amount: x.amount, earned: x.amount, paid: x.amount, status: 'paid', exp: x }); }));
  return out;
}
const CATS = { team: 'Team fees', vendor: 'Vendor fees', exp: 'Other expenses' };
const sumA = l => l.reduce((a, e) => a + e.amount, 0);
const sneg = v => (v < 0 ? '−' : '') + sm(Math.abs(v));
function aHead(title, sub, back, right) { return '<button class="link row" style="gap:6px" data-a="asub" data-s="' + (back || '') + '">' + I('back', 'sm') + (back ? 'Back' : 'Accounts') + '</button><div class="row between" style="align-items:flex-end"><div><h1>' + title + '</h1>' + (sub ? '<p class="muted" style="margin:4px 0 0">' + sub + '</p>' : '') + '</div>' + (right || '') + '</div>'; }
const sumRow = (l, v, a, d, cls) => '<' + (a ? 'button data-a="' + a + '" ' + Object.entries(d || {}).map(([k, x]) => 'data-' + k + '="' + esc(x) + '"').join(' ') : 'div') + ' class="srow' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b class="num">' + sneg(v) + (a ? ' ' + I('chev', 'sm') : '') + '</b></' + (a ? 'button' : 'div') + '>';
const totRow = (l, v) => '<div class="stot' + (v < 0 ? ' bad' : '') + '"><b>' + l + '</b><b class="num">' + sneg(v) + '</b></div>';
function deposHeld() { let sec = 0, adv = 0; S.clients.forEach(c => { const di = L.depositInv(c); if (!di || di.status !== 'paid') return; const b = L.depBalance(c); if (L.depSecurity(c)) sec += b; else adv += b; }); return { sec, adv }; }

const sideNav = items => '<div class="clinks pplinks">' + items.map(([l, a, d, ic]) => '<button class="cdrow" data-a="' + a + '" ' + Object.entries(d || {}).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic) + '<span>' + l + '</span><span></span>' + I('chev', 'sm') + '</button>').join('') + '</div>';
function billingPage() {
  const sub = S.asub || '';
  if (sub === 'income') return incomePage();
  if (sub === 'costs') return costsPage();
  if (sub === 'costcat') return costCatPage();
  if (sub === 'project') return projPLPage();
  if (sub === 'projects') return projListPage();
  if (sub === 'invoices') return invoicesPage();
  if (sub === 'fees') return feesPage();
  if (sub === 'teaminv') return teamInvPage();
  if (sub === 'history') return historyPage();
  if (sub === 'deposits') return depositsPage();
  if (sub === 'audit') return auditPage();
  const p = aPer(), all = cAll().flatMap(c => rowsFor(c, false)), dep = deposAt(p.mode === 'y' ? p.y + '-12' : p.m);
  const owing = S.fees.reduce((a, f) => a + fx(f).owed, 0), toReview = (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).length, unpaid = all.filter(r => r.owed > 0).length;
  const qt = (ic, l, sub2, s) => '<button class="qtile" data-a="asub" data-s="' + s + '">' + I(ic) + '<span><b>' + l + '</b><span class="small muted">' + sub2 + '</span></span>' + I('chev', 'sm') + '</button>';
  const quick = '<div class="grid g3">' + qt('building', 'Client projects', cAll().length + ' project' + (cAll().length === 1 ? '' : 's') + ', profit for each', 'projects') + qt('doc', 'Invoices & payments', unpaid + ' unpaid invoice' + (unpaid === 1 ? '' : 's'), 'invoices') + qt('coins', 'Team & vendor fees', sm(owing) + ' owing now', 'fees') + qt('send', 'Team invoices', toReview ? toReview + ' to pay' : 'Nothing to pay', 'teaminv') + qt('clock', 'Payment history', S.payouts.length + ' payment' + (S.payouts.length === 1 ? '' : 's') + ' to the team', 'history') + qt('receipt', 'Deposits', sm(dep.sec + dep.adv) + ' held at ' + endName(p), 'deposits') + qt('refresh', 'Change history', 'Who changed financial records, and when', 'audit') + qt('download', 'Export for finance', 'Excel workbook for ' + perName(p), 'export') + '</div>';
  return '<div class="row between" style="align-items:flex-end"><div><h1>Accounts</h1><p class="muted" style="margin:4px 0 0">Income and expenses by client.</p></div><div class="row">' + perPicker(false) + btn(I('download', 'sm') + 'Export for finance', 'acc-xlsx', {}, 'ghost') + btn(I('doc', 'sm') + 'New invoice', 'inv-new') + btn(I('plus', 'sm') + 'Quick invoice', 'qi-new', {}, 'ghost') + '</div></div>' + (billsWaiting() ? '<div class="card row between" style="background:var(--warn-bg,#fbeed8);border-color:#e8c48a"><span>' + I('send', 'sm') + ' <b>' + billsWaiting() + ' team invoice' + (billsWaiting() === 1 ? '' : 's') + ' to pay</b> <span class="small muted">· the number beside Accounts in the menu</span></span>' + btn('Open', 'asub', { s: 'teaminv' }, 'ghost') + '</div>' : '') + clientsCard(p) + catCard(p) + bizCard(p) + '<p class="small muted" style="margin:-6px 0 0">Client profit excludes unassigned business expenses.</p>' + quick;
}
/* ---------- Calendar: visits, publishing and deadlines on one surface, as layers ----------
   visits (KOM appointments) live on the project as c.events; publishing is a task's go-live date (t.post); deadlines are due dates */
const CAL_L = [['appt', 'Appointments'], ['lead', 'Ad lead\'s appts'], ['live', 'Live streams'], ['pub', 'Publishing'], ['due', 'Deadlines']];
const PLATFORMS = ['Instagram', 'Facebook', 'TikTok', 'Xiaohongshu', 'YouTube', 'LinkedIn', 'Website', 'Google', 'Other'];
const calNarrow = () => window.innerWidth < 820;
function calLayers() { if (!S.calL) S.calL = { appt: false, lead: true, pub: true, due: false }; return S.calL; }
function calMonth() { if (!S.calM) S.calM = TODAY.slice(0, 7); return S.calM; }
const calShift = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const hm = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm'); };
function calEvents(cs, every) {
  const cl = S.role === 'client', L0 = every ? { appt: true, lead: true, live: true, pub: true, due: true } : calLayers(), out = [];
  cs.forEach(c => {
    if (L0.appt) (c.events || []).filter(e => e.date && !['cancelled', 'asking'].includes(e.status)).forEach(e => out.push({ layer: 'appt', date: e.date, time: e.time || '', title: e.kom, label: komOn(c) && kBrands(c).length > 1 ? brandOf(c, evS(e)) + (e.outlet ? ' - ' + e.outlet : '') : e.outlet, c, ev: e, ghost: e.status === 'proposed' || e.status === 'counter' }));
    if (L0.lead && c.leadStat && (cl || isAdmin())) Object.keys(c.leadStat).forEach(id => { const v = c.leadStat[id]; if (v.st !== 'booked' || !v.appt || !v.appt.date) return; const l = ((c.leads || {}).rows || []).find(z => z.id === id) || { id, name: 'Lead' }; out.push({ layer: 'lead', date: v.appt.date, time: v.appt.time || '', title: l.name, label: v.appt.loc || '', c, lead: l }); });
    if (L0.live) c.tasks.forEach(t => { if (t.live && t.live.date) out.push({ layer: 'live', date: t.live.date, time: t.live.from || '', title: t.title, label: t.live.venue || '', c, t }); });
    c.tasks.forEach(t => { if (cl && !canSee(c, t)) return;
      if (L0.pub && t.post && t.post.date) out.push({ layer: 'pub', date: t.post.date, time: '', title: t.title, label: t.post.platform, c, t, pub: !!t.post.pub, owed: !t.post.pub && t.post.date <= TODAY });
      if (L0.due && t.due && t.status !== 'done' && !(cl && t.owner !== 'client' && !needsClient(t))) out.push({ layer: 'due', date: t.due, time: '', title: t.title, label: short(ql(c, t.svc)), c, t, late: t.due < TODAY }); });
  });
  // a client person sees her brand on the calendar (All shows every brand)
  const keep = cl ? out.filter(x => inSel(everyone(x.c), x.t ? tB(x.c, x.t) : x.ev ? L.svcBrand(x.c, x.ev.svc) : '')) : out;
  return keep.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || a.layer.localeCompare(b.layer));
}
function calChip(e, multi, big) {
  const d = e.lead ? { a: 'lead-cal', id: e.lead.id, cid: e.c.id } : e.ev ? { a: 'ev-open', id: e.ev.id, cid: e.c.id } : { a: 'task', id: e.t.id, cid: e.c.id }, cl = S.role === 'client';
  const who = multi === 'proj' ? '<span class="calco">' + esc(pname(e.c)) + '</span>' : multi ? '<span class="calco">' + esc(e.c.company) + '</span>' : '', logo = multi && multi !== 'proj' ? logoTile(e.c.company, e.c.logo, 'width:18px;height:18px;font-size:7.5px;border-radius:5px;flex:none;vertical-align:-4px;margin-right:5px') : '', lab = e.label || (e.ghost && !big) ? '<span class="callab">' + (e.ghost && !big ? '<i>' + (e.ev && e.ev.status === 'counter' ? 'Client suggested' : 'Proposed') + '</i>' + (e.label ? ' · ' : '') : '') + esc(e.label || '') + '</span>' : '';
  const confirm = e.ghost && cl ? '<span class="calcf" role="button" data-a="ev-confirm" data-id="' + e.ev.id + '" data-cid="' + e.c.id + '">Confirm</span>' : e.owed && !cl ? '<span class="calcf pubcf" role="button" data-a="t-pub" data-id="' + e.t.id + '" data-cid="' + e.c.id + '" title="Mark as published" aria-label="Mark as published">' + I('tick', 'sm') + (big ? 'Mark published' : '') + '</span>' : '';
  const bi = e.layer === 'appt' && e.ev ? brandIdx(e.c, e.ev) : -1, bst = bi >= 0 ? ' style="border-left:4px solid ' + BRAND_COL[bi % 4] + '"' : bi === -2 ? ' style="border-left:4px dashed var(--muted)"' : '';
  return '<button' + bst + ' class="calchip ly-' + e.layer + (e.ghost ? ' ghost' : '') + (e.pub ? ' pubd' : '') + (e.owed ? ' owed' : '') + (e.late ? ' overdue' : '') + (big ? ' big' : '') + '" data-a="' + d.a + '" data-id="' + esc(d.id) + '" data-cid="' + d.cid + '" title="' + esc((e.time ? hm(e.time) + ' ' : '') + e.title + (e.label ? ' · ' + e.label : '') + (e.ghost ? ' · proposed, to confirm' : '')) + '">' +
    '<span class="calt">' + logo + (e.pub ? I('tick', 'sm') + ' ' : '') + (e.time ? '<b>' + hm(e.time) + '</b> ' : '') + (e.ghost && big ? '<i>' + (e.ev && e.ev.status === 'counter' ? 'Client suggested' : 'Proposed') + '</i> ' : '') + esc(e.title) + '</span>' + (big ? '<span class="calmeta">' + who + lab + (e.layer === 'appt' && e.ev && e.ev.attendee && member(e.ev.attendee) ? '<span class="callab">' + I('user', 'sm') + esc(member(e.ev.attendee).name.split(' ')[0]) + '</span>' : '') + (e.layer === 'due' ? '<span class="callab">Due</span>' : e.layer === 'pub' ? '<span class="callab">' + (e.pub ? 'Published' : e.owed ? 'Not confirmed yet' : 'Goes live') + '</span>' : '') + '</span>' + confirm : (lab || confirm ? '<span class="calrow">' + (lab || '<span></span>') + confirm + '</span>' : '')) + '</button>';
}
/* scope: 'all' (sidebar, every client), 'project' (one project), 'client' (the client's own projects) */
function calendarHtml(scope, c0) {
  const cl = S.role === 'client', staffer = !cl, accts = [...new Map(S.clients.map(c => [c.aid, c.company])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  // what is shown: admin and team pick all projects, one client's projects, or one project; a client with several projects picks one or all
  if (S.calC && !/^[ap]:/.test(S.calC)) S.calC = 'a:' + S.calC;
  const fsel = scope === 'all' ? S.calC || '' : scope === 'client' ? S.calP || '' : '';
  let cs = scope === 'project' ? [c0] : fsel.startsWith('p:') ? S.clients.filter(c => c.id === fsel.slice(2)) : fsel.startsWith('a:') ? S.clients.filter(c => c.aid === fsel.slice(2)) : S.clients;
  if (!cs.length) { cs = S.clients; if (scope === 'all') S.calC = ''; else S.calP = ''; }
  const nAcc = new Set(cs.map(c => c.aid)).size, multi = scope === 'project' ? false : nAcc > 1 ? 'acct' : cs.length > 1 ? 'proj' : false;
  const ym = calMonth(), agenda = calNarrow() || S.calMode === 'agenda', vis = cs.some(c => c.hasVisits);
  // only the layers that mean something for these projects are offered
  const anyE = calEvents(cs, true), rel = { appt: vis, lead: anyE.some(e => e.layer === 'lead'), live: anyE.some(e => e.layer === 'live'), pub: anyE.some(e => e.layer === 'pub'), due: staffer || anyE.some(e => e.layer === 'due') };
  // default: Publishing and Lead appointments, plus Appointments wherever the projects in view have KOM visits; Deadlines only if nothing else applies
  if (!S.calSet) Object.assign(calLayers(), { pub: true, lead: !!rel.lead, appt: !!rel.appt, live: !!rel.live, due: !!rel.due && !rel.pub && !rel.appt && !rel.live && !rel.lead });
  const L0 = Object.assign({}, calLayers());
  Object.keys(rel).forEach(k => { if (!rel[k]) L0[k] = false; });
  const evs = calEvents(cs).filter(e => rel[e.layer]), inM = evs.filter(e => e.date.startsWith(ym));
  const [y, m] = ym.split('-').map(Number), first = new Date(y, m - 1, 1), title = MONTHS[m - 1] + ' ' + y;
  const brandKey = L0.appt ? [...new Map(cs.filter(c => komOn(c) && kBrands(c).length > 1).flatMap(c => kBrands(c).map((b, i) => [brandOf(c, b.id), i]))).entries()] : [];
  const brandLeg = brandKey.length ? '<div class="row wrap small" style="gap:12px;margin-top:6px">' + brandKey.map(([n, i]) => '<span class="row" style="gap:6px"><span style="width:12px;height:12px;border-radius:3px;background:' + BRAND_COL[i % 4] + '"></span>' + esc(n) + '</span>').join('') + '<span class="row muted" style="gap:6px"><span style="width:12px;height:12px;border-radius:3px;border:2px dashed var(--muted)"></span>Either brand</span></div>' : '';
  const layers = '<div class="callayers">' + CAL_L.filter(([k]) => rel[k]).map(([k, l]) => '<label class="cally ' + k + '"><input type="checkbox" data-callay="' + k + '"' + (L0[k] ? ' checked' : '') + '><span class="dot"></span>' + l + '</label>').join('') + '</div>';
  const nav = '<div class="row calnav" style="gap:6px;flex-wrap:nowrap"><button class="iconbtn" data-a="cal-m" data-n="-1" aria-label="Previous month">' + I('back', 'sm') + '</button><b class="calttl">' + title + '</b><button class="iconbtn" data-a="cal-m" data-n="1" aria-label="Next month">' + I('chev', 'sm') + '</button>' + (ym !== TODAY.slice(0, 7) ? '<button class="link small" data-a="cal-m" data-n="0">Today</button>' : '') + '</div>';
  const modes = calNarrow() ? '' : '<div class="seg pseg"><button data-a="cal-mode" data-m="month" aria-pressed="' + !agenda + '">Month</button><button data-a="cal-mode" data-m="agenda" aria-pressed="' + agenda + '">Agenda</button></div>';
  const byAcc = accts.map(([aid, n]) => [aid, n, S.clients.filter(c => c.aid === aid)]);
  // the project picker: a client's logo before each project name
  const tile = c => logoTile(c.company, c.logo, 'width:22px;height:22px;font-size:8.5px;border-radius:6px;flex:none');
  const optBtn = (v, inner, on, sub) => '<button class="mi cpk' + (sub ? ' sub' : '') + '" data-a="cal-pick" data-v="' + esc(v) + '" aria-pressed="' + on + '">' + inner + '</button>';
  const curLbl = !fsel ? '<span class="cpk-all">' + I('layers', 'sm') + '</span><span>' + (scope === 'client' ? 'All projects' : 'All clients and projects') + '</span>' : fsel.startsWith('a:') ? tile(cs[0]) + '<span>' + (cs.length > 1 ? 'All projects' : esc(pname(cs[0]))) + '</span>' : (scope === 'all' ? tile(cs[0]) : '') + '<span>' + esc(pname(cs[0])) + '</span>';
  const menu = S.menu === 'calpick' ? '<div class="menu cpkmenu">' + optBtn('', '<span class="cpk-all">' + I('layers', 'sm') + '</span><span>' + (scope === 'client' ? 'All projects' : 'All clients and projects') + '</span>', !fsel) +
    (scope === 'all' ? byAcc.map(([aid, n, ps]) => ps.length > 1 ? '<div class="cpkh">' + tile(ps[0]) + '<span>' + esc(n) + '</span></div>' + optBtn('a:' + aid, '<span>All projects</span>', fsel === 'a:' + aid, true) + ps.map(c => optBtn('p:' + c.id, '<span>' + esc(pname(c)) + '</span>', fsel === 'p:' + c.id, true)).join('') : optBtn('a:' + aid, tile(ps[0]) + '<span title="' + esc(n) + '">' + esc(pname(ps[0])) + '</span>', fsel === 'a:' + aid)).join('')
      : S.clients.map(c => optBtn('p:' + c.id, '<span>' + esc(pname(c)) + '</span>', fsel === 'p:' + c.id)).join('')) + '</div>' : '';
  const pick = scope === 'all' || (scope === 'client' && S.clients.length > 1) ? '<div style="position:relative"><button class="cpkbtn" data-a="menu" data-m="calpick" aria-haspopup="true" aria-expanded="' + (S.menu === 'calpick') + '">' + curLbl + I('down', 'sm') + '</button>' + menu + '</div>' : '';
  const add = staffer && vis ? btn(I('plus', 'sm') + 'Add visit', 'ev-new', scope === 'project' ? { cid: c0.id } : {}, 'ghost') : '';
  const sub = '<button class="link small row" style="gap:6px" data-a="cal-sub">' + I('cal', 'sm') + 'Add to Google Calendar</button>';
  // the confirmation queue: proposed times waiting for the client, from any month
  const bOk = (c, e) => S.role !== 'client' || inSel(everyone(c), L.svcBrand(c, e.svc)); // a client person sees her brand's visit times (All shows every brand)
  const waiting = !vis ? [] : cs.flatMap(c => (c.events || []).filter(e => e.status === 'proposed' && e.date >= TODAY && bOk(c, e)).map(e => ({ c, e }))), counters = !vis ? [] : cs.flatMap(c => (c.events || []).filter(e => e.status === 'counter' && bOk(c, e)).map(e => ({ c, e })));
  const groups = [...new Map(waiting.map(w => [w.e.gid || w.e.id, waiting.filter(z => (z.e.gid || z.e.id) === (w.e.gid || w.e.id))])).values()];
  const queue = groups.length ? '<div class="card stack calq"><div class="row between"><h3 style="margin:0">' + (cl ? 'Please confirm a time' : 'Waiting for the client to confirm') + '</h3><span class="small muted">' + groups.length + ' visit' + (groups.length === 1 ? '' : 's') + '</span></div>' + groups.map(g => { const e = g[0].e;
    const same = g.every(z => (z.e.outlet || '') === (e.outlet || ''));
    return '<div class="calqg"><div><b>' + esc(e.kom) + '</b>' + (e.outlet && same ? ' <span class="muted">· ' + esc(e.outlet) + '</span>' : '') + (komOn(g[0].c) && kBrands(g[0].c).length > 1 ? ' <span class="small muted">· ' + esc(brandOf(g[0].c, evS(e))) + '</span>' : multi ? ' <span class="small muted">· ' + esc(multi === 'proj' ? pname(g[0].c) : g[0].c.company) + '</span>' : '') + '</div><div class="row" style="gap:8px">' + g.map(({ c, e: z }) => cl ? '<button class="calslot" data-a="ev-confirm" data-id="' + z.id + '" data-cid="' + c.id + '">' + dshort(z.date) + (z.time ? ', ' + hm(z.time) : '') + (!same && z.outlet ? ' · ' + esc(z.outlet) : '') + '<span>Confirm</span></button>' : '<button class="calslot st" data-a="ev-open" data-id="' + z.id + '" data-cid="' + c.id + '">' + dshort(z.date) + (z.time ? ', ' + hm(z.time) : '') + (!same && z.outlet ? ' · ' + esc(z.outlet) : '') + '</button>').join('') + (cl ? '<button class="link small" data-a="ev-counter-open" data-id="' + g[0].e.id + '" data-cid="' + g[0].c.id + '">Suggest another time</button>' : '') + '</div></div>'; }).join('') + '</div>' : '';
  const queue2 = counters.length ? '<div class="card stack calq"><div class="row between"><h3 style="margin:0">' + (cl ? 'Waiting for Gioia to confirm your time' : 'The client suggested another time') + '</h3><span class="small muted">' + counters.length + ' visit' + (counters.length === 1 ? '' : 's') + '</span></div>' + counters.map(({ c, e }) => '<div class="calqg"><div><b>' + esc(e.kom) + '</b>' + (e.outlet ? ' <span class="muted">· ' + esc(e.outlet) + '</span>' : '') + (multi ? ' <span class="small muted">· ' + esc(multi === 'proj' ? pname(c) : c.company) + '</span>' : '') + (e.cnote ? '<br><span class="small muted">"' + esc(e.cnote) + '"</span>' : '') + '</div><div class="row" style="gap:8px"><span class="calslot st" style="cursor:default">' + dshort(e.date) + (e.time ? ', ' + hm(e.time) : '') + '</span>' + (cl ? '' : btn(I('tick', 'sm') + 'Confirm', 'ev-confirm', { id: e.id, cid: c.id }, 'sm') + btn('Offer other times', 'ev-open', { id: e.id, cid: c.id }, 'quiet sm')) + '</div></div>').join('') + '</div>' : '';
  let body;
  if (agenda) {
    const days = [...new Set(inM.map(e => e.date))];
    body = '<div class="calag">' + (days.map(d => { const dt = new Date(d + 'T00:00');
      return '<div class="calday' + (d === TODAY ? ' today' : d < TODAY ? ' past' : '') + '"><div class="caldh"><b>' + dt.getDate() + '</b><span>' + dt.toLocaleDateString('en-GB', { weekday: 'short' }) + (d === TODAY ? ' · Today' : '') + '</span></div><div class="stack" style="gap:6px;flex:1;min-width:0">' + inM.filter(e => e.date === d).map(e => calChip(e, multi, true)).join('') + '</div></div>'; }).join('') || '<p class="muted" style="margin:0;padding:18px">Nothing on the calendar in ' + title + '.' + (!L0.appt || !L0.pub || !L0.due ? ' Turn on more layers above to see more.' : '') + '</p>') + '</div>';
  } else {
    const lead = (first.getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), cells = [];
    for (let i = 0; i < lead; i++) cells.push('<div class="calc out"></div>');
    for (let d = 1; d <= n; d++) { const iso = ym + '-' + String(d).padStart(2, '0'), es = inM.filter(e => e.date === iso);
      cells.push('<div class="calc' + (iso === TODAY ? ' today' : iso < TODAY ? ' past' : '') + '"' + (staffer && vis ? ' data-a="ev-new" data-date="' + iso + '"' + (scope === 'project' ? ' data-cid="' + c0.id + '"' : '') : '') + '><span class="cald">' + d + '</span>' + es.map(e => calChip(e, multi)).join('') + '</div>'); }
    while (cells.length % 7) cells.push('<div class="calc out"></div>');
    body = '<div class="calgrid"><div class="calwk">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => '<span>' + w + '</span>').join('') + '</div><div class="calcells">' + cells.join('') + '</div></div>';
  }
  return '<div class="stack calwrap" style="gap:14px"><div class="row between caltop">' + nav + '<div class="row" style="gap:10px">' + pick + modes + add + '</div></div><div class="row between" style="gap:10px">' + (brandLeg ? '<div class="stack" style="gap:2px">' + layers + brandLeg + '</div>' : layers) + sub + '</div>' + queue + queue2 + body + '</div>';
}
function calendarPage() { return '<div class="row between"><div><h1>Calendar</h1><p class="muted" style="margin:4px 0 0">Visits, live streams, publishing dates and deadlines across ' + (isAdmin() ? 'all clients' : 'your projects') + '. Visits show only for projects with a service that includes them.</p></div></div>' + calendarHtml('all'); }
/* a visit: staff add or edit it; the client sees the details and confirms a proposed time */
function evModal(M) {
  const cl = S.role === 'client', c = cAll().find(x => x.id === M.cid), e = M.id && c ? (c.events || []).find(z => z.id === M.id) : null;
  const x = (ic, l, v) => v ? '<div class="exd"><span class="row" style="gap:10px">' + I(ic, 'sm') + l + '</span><span>' + v + '</span></div>' : '';
  if (cl || (e && M.view)) { if (!e) return '';
    const sibs = e.gid ? c.events.filter(z => z.gid === e.gid && z.id !== e.id) : [], m = member(e.attendee);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:480px"><div class="row between"><h2>' + esc(e.kom) + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:4px">' +
      (e.status === 'proposed' ? '<span class="pill gold" style="align-self:flex-start">Proposed · please confirm</span>' : e.status === 'counter' ? '<span class="pill gold" style="align-self:flex-start">' + (cl ? 'Your suggested time · Gioia will confirm' : 'Suggested by the client') + '</span>' : '<span class="pill ok" style="align-self:flex-start">' + I('tick', 'sm') + 'Confirmed</span>') + x('cal', 'When', dlong(e.date) + (e.time ? ', ' + hm(e.time) : '')) + x('building', 'Outlet', esc(e.outlet)) + x('user', 'From Gioia', m ? esc(m.name) : '') + x('camera', 'Onsite manager', esc(e.manager ? (member(e.manager) || { name: e.manager }).name : '')) + x('doc', 'Project', esc(c.company + ' · ' + pname(c))) + (e.note ? '<p style="margin:10px 0 0;white-space:pre-wrap">' + esc(e.note) + '</p>' : '') + '</div>' +
      (e.status === 'proposed' ? '<div class="row" style="gap:8px">' + btn(I('tick', 'sm') + 'Confirm this time', 'ev-confirm', { id: e.id, cid: c.id }) + (cl ? btn('Suggest another time', 'ev-counter-open', { id: e.id, cid: c.id }, 'ghost') : '') + btn('Close', 'close-modal', {}, 'quiet') + '</div>' + (sibs.length ? '<p class="small muted" style="margin:0">Other times offered: ' + sibs.map(z => dshort(z.date) + (z.time ? ' ' + hm(z.time) : '')).join(', ') + '. Confirming this one removes the others.</p>' : '') : e.status === 'counter' && cl ? '<div class="row" style="gap:8px">' + btn('Change my suggested times', 'ev-counter-open', { id: e.id, cid: c.id }, 'ghost') + btn('Close', 'close-modal', {}, 'quiet') + '</div>' : '') + '</div></div>';
  }
  const cs = S.clients.filter(z => z.hasVisits && (z.quote.status === 'accepted' || z.id === M.cid)), slots = M.slots || (M.slots = e ? (e.gid ? c.events.filter(z => z.gid === e.gid) : [e]).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(z => ({ date: z.date, time: z.time, outlet: z.outlet || '' })) : [{ date: M.date || '', time: '' }]), prop = M.status ? M.status === 'proposed' : e ? e.status === 'proposed' || e.status === 'counter' : false, isDone = M.status ? M.status === 'done' : !!(e && e.status === 'done'), ask = M.status ? M.status === 'asking' : e ? e.status === 'asking' : false;
  const koms = S.team.filter(z => z.kind === 'kom');
  const v = k => esc(e ? e[k] || '' : '');
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:560px"><div class="row between"><h2>' + (e ? 'Edit visit' : 'Add a visit') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:14px">' +
    (e || M.fixed ? '<p class="small muted" style="margin:0">' + esc(c.company + ' · ' + pname(c)) + '</p>' : '<div class="field"><label for="ev-cid">Client and project <span class="req">*</span></label><select id="ev-cid">' + cs.map(z => '<option value="' + z.id + '"' + (z.id === M.cid ? ' selected' : '') + '>' + esc(z.company + ' · ' + pname(z)) + '</option>').join('') + '</select></div>') +
    (e && e.status === 'counter' ? '<div class="banner" style="padding:10px 14px"><div><b>The client suggested ' + (e.gid ? c.events.filter(z => z.gid === e.gid && z.status === 'counter') : [e]).sort((a, z) => (a.date + a.time).localeCompare(z.date + z.time)).map(z => dlong(z.date) + (z.time ? ', ' + hm(z.time) : '')).join(' or ') + '</b>' + (e.cnote ? '<br><span class="small">"' + esc(e.cnote) + '"</span>' : '') + '<br><span class="small muted">Confirm it, or change the times below and send them to the client again.</span></div></div>' : '') +
    (komOn(c) && (komPicked(c).length || (e && e.kid)) ? (() => { const kid = M.kid !== undefined ? M.kid : e ? e.kid || '' : '', pk = komPicked(c), bs = kBrands(c), svc = M.svc !== undefined && M.svc ? M.svc : e ? (e.either ? '*' : e.svc || '') : bs.length > 1 ? '' : (bs[0] || {}).id || '', kc = kRules(c, svc === '*' || !svc ? (bs[0] || {}).id : svc), vi = kVisitInfo(c, kid, svc, e ? [e.id].concat(e.gid ? [e.gid] : []) : []), film = M.film !== undefined && M.filmFor === kid + '|' + svc ? M.film : e ? e.film !== false : !(vi && vi.mgrFirst && vi.used > 0); M.film = film; M.filmFor = kid + '|' + svc;
      const viLine = vi && (vi.visits || vi.mgrFirst) ? '<p class="small ' + (vi.over ? 'warnline' : 'muted') + '" style="margin:0">' + (vi.over ? I('alert', 'sm') + ' ' + esc((kdir(kid) || {}).name || 'She') + ' has already had her ' + vi.visits + ' ' + esc(brandOf(c, svc)) + ' visit' + (vi.visits === 1 ? '' : 's') + ' in the package. ' + (isAdmin() ? 'You can still book this as an extra visit.' : 'Only an admin can book an extra visit.') : 'Her ' + esc(brandOf(c, svc)) + ' visit ' + vi.n + (vi.visits ? ' of ' + vi.visits : '') + '.' + (vi.mgrFirst ? (vi.n === 1 ? ' Her first visit: the on-site manager attends.' : ' Not her first visit: no on-site manager needed (tick Filming visit if one is).') : '')) + '</p>' : ''; return '<div class="meta"><div class="field"><label for="ev-kid">KOM <span class="req">*</span></label><select id="ev-kid"><option value="">Choose</option>' + pk.map(z => '<option value="' + z.kid + '"' + (z.kid === kid ? ' selected' : '') + '>' + esc((kdir(z.kid) || {}).name || '?') + '</option>').join('') + (kid && !pk.some(z => z.kid === kid) ? '<option value="' + kid + '" selected>' + esc((kdir(kid) || { name: e ? e.kom : '?' }).name) + '</option>' : '') + '</select></div>' + (isAdmin() && svc && svc !== '*' ? field('ev-kfee', 'KOM fee' + (bs.length > 1 ? ' for ' + brandOf(c, svc) : '') + ' (S$, after she posts)', M.kfee !== undefined ? M.kfee : kid ? komEng(c, kid, svc).amount || '' : '', 'number') : '') + '</div><datalist id="ev-outs">' + kc.outlets.map(z => '<option value="' + esc(z) + '">').join('') + '</datalist>' + '<div class="meta">' + (bs.length > 1 ? '<div class="field"><label for="ev-svc">Brand <span class="req">*</span></label><select id="ev-svc" data-evsvc="1">' + (svc ? '' : '<option value="" selected>Choose</option>') + bs.map(b => '<option value="' + b.id + '"' + (b.id === svc ? ' selected' : '') + '>' + esc(brandOf(c, b.id)) + '</option>').join('') + '<option value="*"' + (svc === '*' ? ' selected' : '') + '>Either brand · the first to confirm takes it</option></select>' + (svc === '*' ? '<span class="small muted">Both brands see these times. The brand that confirms takes the visit, and its KOM fee applies.</span>' : '') + '</div>' : '') + (M.status && M.status !== 'confirmed' && M.status !== 'done' || (!M.status && e && ['proposed', 'counter', 'asking'].includes(e.status)) ? '<div class="field"><span class="lab">Treatment or service</span><span class="small muted">The client fills this in when they confirm a time.</span></div>' : field('ev-treat', 'Treatment or service', M.treatment !== undefined ? M.treatment : e ? e.treatment || '' : '')) + '</div>' + viLine + '<label class="opt"><input type="checkbox" id="ev-film"' + (film ? ' checked' : '') + '><span>Filming visit: the on-site manager attends <span class="small muted">(counts towards the onsite visits included)</span></span></label>'; })() :
    '<div class="meta">' + field('ev-kom', 'Who is visiting (KOM)', e ? e.kom : M.kom || '', 'text', true).replace('id="ev-kom"', 'id="ev-kom" list="ev-koms" autocomplete="off"') + field('ev-outlet', 'Outlet', e ? e.outlet : M.outlet || '') + '</div>' + (koms.length ? '<datalist id="ev-koms">' + koms.map(z => '<option value="' + esc(z.name) + '">').join('') + '</datalist>' : '')) +
    (komOn(c) ? (() => { const kid2 = M.kid !== undefined ? M.kid : e ? e.kid || '' : '', svc2 = M.svc !== undefined && M.svc ? M.svc : e ? e.svc || '' : (kBrands(c)[0] || {}).id || '', cur = M.manager !== undefined ? M.manager : e ? e.manager || '' : komCfg(c).manager || '', ppl = S.team.filter(z => z.admin || !isVen(z) || z.id === cur);
      const mfee = M.mfee !== undefined ? M.mfee : e && e.mgrFee != null ? e.mgrFee : komCfg(c).mgrFee || '', kfee = M.kfee !== undefined ? M.kfee : kid2 ? komEng(c, kid2, svc2).amount || '' : '';
      if (M.film === false) return '<p class="small muted" style="margin:0">No on-site manager for this visit, so no manager fee. Tick Filming visit above if one is needed.</p>';
      return '<div class="meta"><div class="field"><label for="ev-manager">On-site manager (takes the footage)</label><select id="ev-manager"><option value="">Nobody yet</option>' + ppl.map(z => '<option value="' + z.id + '"' + (z.id === cur ? ' selected' : '') + '>' + esc(z.name) + '</option>').join('') + (cur && !member(cur) ? '<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>' : '') + '</select></div>' + (isAdmin() ? field('ev-mfee', 'On-site manager fee (S$)', mfee, 'number') : '') + '</div>' +
        (isAdmin() ? '<p class="small muted" style="margin:0">The on-site manager\'s fee goes into Fees & payouts when the visit is marked done (one fee per visit, so two treatments on the same day pay two fees). The KOM\'s fee goes in when she posts. Leave a fee empty or 0 if there is none.</p>' : ''); })() :
    '<div class="meta"><div class="field"><label for="ev-att">From Gioia (attending)</label><select id="ev-att"><option value="">Nobody yet</option>' + teamOpts(e ? e.attendee : M.att || '') + '</select></div>' + (() => { const cur = M.manager !== undefined ? M.manager : e ? e.manager || '' : komOn(c) ? komCfg(c).manager || '' : '', ppl = S.team.filter(z => z.admin || !isVen(z) || z.id === cur); return '<div class="field"><label for="ev-manager">Onsite manager (takes the footage)</label><select id="ev-manager"><option value="">Nobody yet</option>' + ppl.map(z => '<option value="' + z.id + '"' + (z.id === cur ? ' selected' : '') + '>' + esc(z.name) + '</option>').join('') + (cur && !member(cur) ? '<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>' : '') + '</select></div>'; })() + '</div>') +
    '<div class="field"><span class="lab">Action</span><div class="seg stseg">' + (komOn(c) ? '<button data-a="ev-st" data-s="asking" aria-pressed="' + (ask) + '">Ask KOM\'s availability</button>' : '') + '<button data-a="ev-st" data-s="proposed" aria-pressed="' + (prop && !ask) + '">' + (komOn(c) ? 'Client to Confirm' : 'Proposed, client confirms') + '</button><button data-a="ev-st" data-s="confirmed" aria-pressed="' + (!prop && !ask && !isDone) + '">Record off-line booking</button>' + (e && e.date ? '<button data-a="ev-st" data-s="done" aria-pressed="' + isDone + '">Done</button>' : '') + '</div></div>' +
    (ask ? (komOn(c) ? '<div class="field" style="max-width:240px"><label for="ev-month">Visit in which month</label><input type="month" id="ev-month" value="' + esc(M.month !== undefined ? M.month : e && e.month ? e.month : TODAY.slice(0, 7)) + '"></div>' : '') + '<p class="small muted" style="margin:0">Saves the visit without a date, so you can check her availability on WhatsApp: 3 dates and times in that month. Enter them when she replies.</p>' : '<div class="stack" style="gap:8px"><span class="lab small">' + (prop ? 'Times offered (the client confirms one)' + (komOn(c) ? '. Each can be at a different outlet' : '') : komOn(c) ? 'Date, time and outlet' : 'Date and time') + '</span>' + slots.map((z, i) => '<div class="row" style="gap:8px;flex-wrap:' + (komOn(c) ? 'wrap' : 'nowrap') + '"><input type="date" id="ev-d' + i + '" value="' + esc(z.date) + '" aria-label="Date" style="width:auto"><input type="time" id="ev-t' + i + '" value="' + esc(z.time) + '" aria-label="Time" style="width:130px">' + (komOn(c) ? (() => { const ol = kRules(c, M.svc || (e && e.svc) || (kBrands(c)[0] || {}).id).outlets; return '<input id="ev-o' + i + '" list="ev-outs" autocomplete="off" placeholder="Outlet" aria-label="Outlet" value="' + esc(z.outlet !== undefined ? z.outlet : (e && e.outlet) || (ol.length === 1 ? ol[0] : '')) + '" style="flex:1;min-width:160px">'; })() : '') + (prop && z.date && slots.filter(y => y.date === z.date).length < 3 && slots.length < 12 ? '<button class="link small" style="white-space:nowrap" data-a="ev-slot-same" data-i="' + i + '" title="Another time on the same day">' + I('plus', 'sm') + ' Time</button>' : '') + (slots.length > 1 ? '<button class="iconbtn" data-a="ev-slot-del" data-i="' + i + '" aria-label="Remove this time">' + I('x', 'sm') + '</button>' : '') + '</div>').join('') + (prop && slots.length < 12 ? '<button class="link small row" style="gap:6px;align-self:flex-start" data-a="ev-slot-add">' + I('plus', 'sm') + 'Add another date</button>' : '') + (komOn(c) ? '<div class="row" style="gap:8px"><label class="small" for="ev-end">Ends at</label><input type="time" id="ev-end" value="' + esc(M.end !== undefined ? M.end : e ? e.end || '' : '') + '" style="width:130px"></div>' : '') + '</div>') +
    field('ev-note', 'Note (the client sees this)', e ? e.note : M.note || '', 'area') +
    '<div class="row">' + btn(ask ? 'Save' : e && !(e.status === 'counter' && prop) && e.status !== 'asking' ? 'Save' : prop ? 'Send to the client' : 'Add to calendar', 'ev-save') + (e && e.status === 'proposed' ? btn(e.gid ? 'Confirm ' + dshort(e.date) + (e.time ? ', ' + hm(e.time) : '') + ' for the client' : 'Confirm for the client', 'ev-confirm', { id: e.id, cid: c.id }, 'quiet') : e && e.status === 'counter' ? btn(I('tick', 'sm') + 'Confirm their time', 'ev-confirm', { id: e.id, cid: c.id }, 'quiet') : '') + (e ? btn('Delete', 'ev-del', { id: e.id, cid: c.id }, 'quiet') : '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div></div>';
}
function tierSync() { (S.tierDraft || []).forEach((z, i) => { const g = k => document.getElementById(k + i); if (g('ti-n')) { z.name = g('ti-n').value; z.rate = +g('ti-r').value || 0; z.pct = +g('ti-p').value || 0; } }); }
// where the money from a quick invoice ends up (Funds page): paid into GIOIA's bank; for the two communities it is then passed on with a transfer
const qiFundField = cur => '<div class="field"><label for="qi-fund">Funds account (where the money ends up)</label><select id="qi-fund"><option value=""' + (!cur ? ' selected' : '') + '>Not tracked in Funds</option>' + FUNDS.map(([k, n]) => '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select><span class="small muted">Payments come into GIOIA\'s bank and show as GIOIA income on Funds. For The Ladies Cue or The Babies Cue, Funds then reminds you to pass the money on with a transfer.</span></div>';
function qiSync() { const M = S.modal, v = id => { const el = document.getElementById(id); return el ? el.value : null; };
  if (v('qi-cid') !== null) M.cid = v('qi-cid'); ['company', 'contact', 'email', 'cc', 'address'].forEach(k => { if (v('qi-' + k) !== null) M.to[k] = v('qi-' + k); }); if (v('qi-fund') !== null) M.fund = v('qi-fund');
  M.lines.forEach((l, i) => { if (v('qi-ln' + i) !== null) { l.name = v('qi-ln' + i); l.amount = v('qi-la' + i); } }); (M.fees || []).forEach((f, i) => { if (v('qi-fm' + i) !== null) { f.member = v('qi-fm' + i); f.note = v('qi-fn' + i); f.amount = v('qi-fa' + i); } }); if (v('qi-frule') !== null) M.frule = v('qi-frule'); ['gst', 'date', 'due', 'note', 'acc'].forEach(k => { if (v('qi-' + k) !== null) M[k] = v('qi-' + k); }); return M; }
function evSync() { const M = S.modal, v = id => { const el = document.getElementById(id); return el ? el.value : null; };
  if (v('ev-cid') !== null) M.cid = v('ev-cid'); ['kom', 'outlet', 'note', 'manager', 'kid', 'end', 'svc', 'month'].forEach(k => { if (v('ev-' + k) !== null) M[k] = v('ev-' + k); }); if (v('ev-treat') !== null) M.treatment = v('ev-treat'); { const f = document.getElementById('ev-film'); if (f) M.film = f.checked; } if (v('ev-att') !== null) M.att = v('ev-att'); if (v('ev-mfee') !== null) M.mfee = v('ev-mfee'); if (v('ev-kfee') !== null) M.kfee = v('ev-kfee');
  (M.slots || []).forEach((z, i) => { if (v('ev-d' + i) !== null) z.date = v('ev-d' + i); if (v('ev-t' + i) !== null) z.time = v('ev-t' + i); if (v('ev-o' + i) !== null) z.outlet = v('ev-o' + i); }); return M; }
// the task's go-live date and platform: it puts the task on the Publishing layer of the calendar
function pubLine(t, E) {
  const p = t.post || {}; if (!p.date) return '';
  if (p.pub) return '<span class="row small" style="gap:8px;margin-top:6px"><span class="pill ok">' + I('tick', 'sm') + 'Published</span><span class="muted">' + esc(p.pub.by) + ', ' + fmtAt(p.pub.at) + '</span>' + (E && staff() ? '<button class="link small" data-a="t-pub" data-id="' + t.id + '" data-undo="1">Undo</button>' : '') + '</span>';
  return E && staff() ? '<span class="row" style="gap:10px;margin-top:6px">' + btn(I('tick', 'sm') + 'Mark as published', 't-pub', { id: t.id }, 'ghost sm') + (p.date < TODAY ? '<span class="small" style="color:var(--warn)">Go-live date has passed. Confirm once it is up.</span>' : '') + '</span>' : '';
}
function postCell(c, t, E) {
  const p = t.post || {}, pfs = String(p.platform || '').split(', ').filter(Boolean);
  if (!E && !p.date) return '';
  return '<div class="postcell">' + I('send') + '<div class="stack" style="gap:2px;flex:1"><span class="small muted">Goes live' + (E ? ' <span class="muted">· date and platforms, for the content calendar</span>' : '') + '</span>' + (E ? '<span class="row" style="gap:12px;align-items:center"><input id="tp-date" type="date" style="width:170px;flex:none" data-calpost="' + t.id + '" value="' + esc(p.date || '') + '" aria-label="Go-live date"><span class="pfchips" role="group" aria-label="Platforms">' + PLATFORMS.map(x => '<label class="pfc"><input type="checkbox" class="tp-pf" data-calpost="' + t.id + '" value="' + x + '"' + (pfs.includes(x) ? ' checked' : '') + '><span>' + x + '</span></label>').join('') + '</span></span>' + pubLine(t, true) : '<b>' + dlong(p.date) + (p.platform ? ' · ' + esc(p.platform) : '') + '</b>' + (p.pub ? '<span class="pill ok" style="align-self:flex-start;margin-top:4px">' + I('tick', 'sm') + 'Published</span>' : '')) + '</div></div>';
}
function calSubModal(M) {
  const url = M.tok ? location.origin + '/cal/' + M.tok + '.ics' : '', g = url ? 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(url.replace(/^https?:/, 'webcal:')) : '';
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet" style="max-width:540px"><div class="row between"><h2>Add to Google Calendar</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><div class="stack" style="gap:12px">' +
    '<p style="margin:0">See ' + (S.role === 'client' ? 'your visits and posting dates' : 'confirmed visits and posting dates') + ' next to your own meetings. It updates by itself, and is read-only.</p>' +
    (url ? '<a class="btn" href="' + esc(g) + '" target="_blank" rel="noopener" style="align-self:flex-start">' + I('cal', 'sm') + 'Open Google Calendar to add it</a>' + '<div class="field"><label for="cs-url">Or copy this private link into any calendar app (Google: Other calendars, +, From URL)</label><div class="row" style="gap:8px;flex-wrap:nowrap"><input id="cs-url" readonly value="' + esc(url) + '">' + btn('Copy', 'cal-copy', {}, 'quiet') + '</div></div><p class="small muted" style="margin:0">Keep the link to yourself: anyone with it can see this calendar. Google refreshes it every few hours. <button class="link small" data-a="cal-sub" data-renew="1">Make a new link</button> to stop the old one working.</p>' : '<p class="muted">Getting your link…</p>') + '</div></div></div>';
}
/* ---------- Accounts front page: clients → projects → services ---------- */
const bizList = p => (S.bizexp || []).filter(x => inP(pkIso(x.date), p));
// one project's income and costs for the period, split by service
function svcBreak(c, p) {
  const m = new Map(), add = (id, name, k, v) => { if (!v) return; const r = m.get(id) || { name, inc: 0, cost: 0 }; r[k] += v; m.set(id, r); };
  c.quote.lines.forEach(l => m.set(l.id, { name: l.name, inc: 0, cost: 0 }));
  let got = 0;
  c.invoices.forEach(i => { if (invLocked(c, i.m) || ['void', 'cancelled'].includes(i.status)) return; const x = ym(c, i.m); if (!inP(pk(x.y, x.mo), p)) return;
    L.invLines(c, i.m, true).forEach(l => { if (l.s) { add(l.s.id, l.name, 'inc', l.amount); got += l.amount; } }); });
  c.adhoc.forEach(a => { if (a.deposit || a.ads || ['void', 'cancelled'].includes(a.status) || !inP(a.acc || pkIso((a.live && a.live.date) || a.date), p)) return; add(a.s ? a.s.id : a.svc && ql(c, a.svc) ? a.svc : 'ah:' + a.id, a.svc && ql(c, a.svc) ? ql(c, a.svc).name : a.name, 'inc', a.amount); got += a.amount; });
  const rest = sumA(incomeItems(p, c.id)) - got; if (Math.abs(rest) >= 0.5) add('_adj', 'Discounts and adjustments', 'inc', rest);
  costItems(p, c.id).forEach(e => {
    if (e.exp) return add('_exp', 'Project expenses', 'cost', e.amount);
    const f = e.fee, t = f.kind === 'task' && c.tasks.find(z => z.id === f.taskId), sid = t ? t.svc : f.svc, sv = sid && sid !== '__item' ? ql(c, sid) : null;
    if (sv) add(sv.id, sv.name, 'cost', e.amount); else if (f.proj) add('_proj', 'Whole project (team fees)', 'cost', e.amount); else add('_item', 'One-off items', 'cost', e.amount);
  });
  return [...m.values()].filter(r => r.inc || r.cost);
}
const acNum = v => v ? '<span class="num">' + sneg(v) + '</span>' : '<span class="num muted">—</span>';
function clientsCard(p) {
  const inc = incomeItems(p), cost = costItems(p), byA = new Map();
  cAll().forEach(c => { const i = sumA(inc.filter(e => e.cid === c.id)), o = sumA(cost.filter(e => e.cid === c.id)); if (!i && !o) return;
    const k = c.oneoff ? '__oneoff' : c.aid, a = byA.get(k) || { aid: k, name: c.oneoff ? 'One-off invoices' : c.company, logo: c.oneoff ? '' : c.logo, inc: 0, cost: 0, ps: [] }; a.inc += i; a.cost += o; a.ps.push({ c, inc: i, cost: o }); byA.set(k, a); });
  const list = [...byA.values()].sort((a, b) => b.inc - a.inc || a.name.localeCompare(b.name)), shut = S.acShut || [], op = S.apOpen || [];
  const prof = (i, o) => '<b class="num' + (i - o < 0 ? ' neg' : '') + '">' + sneg(i - o) + '</b>';
  const rows = list.map(a => { const open = !shut.includes(a.aid);
    return '<button class="acr l0" data-a="ac-open" data-id="' + esc(a.aid) + '" aria-expanded="' + open + '"><span class="acn">' + I(open ? 'chevd' : 'chev', 'sm') + logoTile(a.name, a.logo, 'width:30px;height:30px;font-size:12px;border-radius:8px;flex:none') + '<span class="ell"><b>' + esc(a.name) + '</b> <span class="small muted">' + a.ps.length + ' project' + (a.ps.length === 1 ? '' : 's') + '</span></span></span>' + acNum(a.inc) + acNum(a.cost) + prof(a.inc, a.cost) + '</button>' +
      (open ? a.ps.map(x => { const po = op.includes(x.c.id), sv = po ? svcBreak(x.c, p) : [];
        return '<button class="acr l1" data-a="ap-open" data-id="' + x.c.id + '" aria-expanded="' + po + '"><span class="acn">' + I(po ? 'chevd' : 'chev', 'sm') + '<span class="ell">' + esc(x.c.oneoff ? x.c.company : pname(x.c)) + '</span></span>' + acNum(x.inc) + acNum(x.cost) + prof(x.inc, x.cost) + '</button>' +
          (po ? sv.map(r => '<div class="acr l2"><span class="acn"><span class="ell">' + esc(r.name) + '</span></span>' + acNum(r.inc) + acNum(r.cost) + prof(r.inc, r.cost) + '</div>').join('') + '<div class="acr l2 aclink"><span class="acn"><button class="link small" data-a="acct-open" data-id="' + x.c.id + '">Open project P&amp;L ' + I('chev', 'sm') + '</button></span><span></span><span></span><span></span></div>' : ''); }).join('') : ''); }).join('');
  const ti = sumA(inc), to = sumA(cost);
  return '<div class="card stack"><div class="row between" style="align-items:baseline"><h2 class="aph">All clients</h2><span class="small muted">Client-linked figures only · ' + perName(p) + '</span></div><div class="actbl"><div class="acr ach"><span>Client</span><span class="num">Total income</span><span class="num">Total expenses</span><span class="num">Estimated profit</span></div>' + (rows || '<p class="muted" style="margin:0;padding:16px 4px">Nothing billed or spent for ' + perName(p) + '.</p>') + '<div class="acr actot"><span><b>Total</b></span><b class="num">' + sneg(ti) + '</b><b class="num">' + sneg(to) + '</b><b class="num' + (ti - to < 0 ? ' neg' : '') + '">' + sneg(ti - to) + '</b></div></div><p class="small muted" style="margin:0">Click a project to see each service.</p></div>';
}
const expCat = e => e.cat === 'team' ? 'Team fees' : e.cat === 'vendor' ? 'Vendor fees' : (e.exp.category || 'Other');
const CAT_ORDER = ['Team fees', 'Vendor fees', 'Marketing & creative', 'Printing', 'Advertising spend', 'Software & tools', 'Transport', 'Other'];
function catCard(p) {
  const items = costItems(p), accts = [...new Map(S.clients.map(c => [c.aid, c.company])).entries()].filter(([aid]) => items.some(e => e.c && e.c.aid === aid)).sort((a, b) => a[1].localeCompare(b[1]));
  const f = accts.some(([aid]) => aid === S.acf) ? S.acf : '', cols = f ? accts.filter(([aid]) => aid === f) : accts, use = items.filter(e => e.c && (!f || e.c.aid === f));
  const cats = [...new Set(CAT_ORDER.concat(use.map(expCat)))].filter(k => use.some(e => expCat(e) === k)), cell = (k, aid) => sumA(use.filter(e => expCat(e) === k && (!aid || e.c.aid === aid)));
  const gc = 'grid-template-columns:minmax(150px,1.4fr) repeat(' + (cols.length + (cols.length > 1 ? 1 : 0)) + ',minmax(110px,1fr))', tot = cols.length > 1;
  const head = '<div class="mxr mxh" style="' + gc + '"><span>Category</span>' + cols.map(([, n]) => '<span class="num ell" title="' + esc(n) + '">' + esc(n) + '</span>').join('') + (tot ? '<span class="num">Total</span>' : '') + '</div>';
  const body = cats.map(k => '<div class="mxr" style="' + gc + '"><span>' + esc(k) + '</span>' + cols.map(([aid]) => acNum(cell(k, aid))).join('') + (tot ? '<b class="num">' + sneg(cell(k)) + '</b>' : '') + '</div>').join('');
  const foot = '<div class="mxr mxt" style="' + gc + '"><b>Total</b>' + cols.map(([aid]) => '<b class="num">' + sneg(sumA(use.filter(e => e.c.aid === aid))) + '</b>').join('') + (tot ? '<b class="num">' + sneg(sumA(use)) + '</b>' : '') + '</div>';
  const pick = '<label class="row small muted" style="gap:8px">Client <select data-acf="1" style="width:auto"><option value="">All clients</option>' + accts.map(([aid, n]) => '<option value="' + esc(aid) + '"' + (aid === f ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>';
  return '<div class="card stack"><div class="row between" style="align-items:center"><div><h2 class="aph">Expenses by category</h2><p class="muted small" style="margin:2px 0 0">Team and vendor fees, and project expenses, for ' + perName(p) + '.</p></div>' + pick + '</div>' + (cats.length ? '<div class="mxwrap"><div class="mx" style="min-width:' + (170 + 125 * (cols.length + (tot ? 1 : 0))) + 'px">' + head + body + foot + '</div></div>' : '<p class="muted" style="margin:0">No client expenses for ' + perName(p) + '.</p>') + '</div>';
}
function bizCard(p) {
  const l = bizList(p).sort((a, b) => b.date.localeCompare(a.date));
  const rows = l.map(x => '<button class="bxr" data-a="bexp-edit" data-id="' + x.id + '"><span><b>' + esc(x.name) + '</b><span class="small muted"> · ' + esc(x.category || 'Other') + ' · ' + esc(fName(x.fund || 'gioia')) + ((x.files || []).length ? ' · ' + x.files.length + ' attachment' + (x.files.length === 1 ? '' : 's') : '') + '</span></span><span class="small muted">' + dshort(x.date) + '</span><span class="num">' + sm(x.amount) + '</span></button>').join('');
  return '<div class="card stack"><div class="row between" style="align-items:center"><div><h2 class="aph">General business expenses</h2><p class="muted small" style="margin:2px 0 0">Not assigned to a client.</p></div>' + btn(I('plus', 'sm') + 'Add expense', 'bexp-new', {}, 'ghost') + '</div>' + (rows ? '<div class="bxlist">' + rows + '</div>' : '') + '<div class="acr actot bxtot"><span><b>Total</b></span><b class="num">' + sm(sumA(l)) + '</b></div></div>';
}
function incomePage() {
  const p = aPer(), items = incomeItems(p), tot = sumA(items), byA = {};
  items.forEach(e => { const c = cAll().find(x => x.id === e.cid); if (!c) return; const a = byA[c.aid] = byA[c.aid] || { name: c.company, aid: c.aid, total: 0, ps: {} }; a.total += e.amount; a.ps[c.id] = (a.ps[c.id] || 0) + e.amount; });
  const list = Object.values(byA).sort((a, b) => b.total - a.total), open = S.incOpen || [];
  const rows = list.map(a => { const isOpen = open.includes(a.aid), n = Object.keys(a.ps).length; return '<button class="srow" data-a="inc-toggle" data-id="' + a.aid + '" aria-expanded="' + isOpen + '"><span>' + esc(a.name) + ' <span class="small muted">' + n + ' project' + (n === 1 ? '' : 's') + '</span></span><b class="num">' + sm(a.total) + ' ' + I(isOpen ? 'chevd' : 'chev', 'sm') + '</b></button>' + (isOpen ? Object.entries(a.ps).map(([id, v]) => { const c = cAll().find(x => x.id === id); return '<button class="srow sub" data-a="acct-open" data-id="' + id + '"><span>' + esc(pname(c)) + ' <span class="small muted">' + (a.total ? Math.round(v / a.total * 100) : 0) + '% of the client</span></span><b class="num">' + sm(v) + ' ' + I('chev', 'sm') + '</b></button>'; }).join('') : ''); }).join('');
  return aHead('Income by client', 'Recognised income for ' + perName(p) + '.', '', perPicker(false)) + '<div class="ppgrid"><div class="card stack"><div class="sbox">' + (rows || '<p class="muted" style="margin:0;padding:12px 0">No income recognised for this period.</p>') + totRow('Total', tot) + '</div></div><div class="cside">' + sideNav([['View projects', 'asub', { s: 'projects' }, 'building'], ['Costs by category', 'asub', { s: 'costs' }, 'coins'], ['Invoices &amp; payments', 'asub', { s: 'invoices' }, 'receipt'], ['View deposits', 'asub', { s: 'deposits' }, 'lock']]) + '</div></div>';
}
function costsPage() {
  const p = aPer(), items = costItems(p), by = k => sumA(items.filter(e => e.cat === k));
  return aHead('Costs by category', 'Project costs for ' + perName(p) + '. Each cost is counted once, from the fee or expense itself.', '', perPicker(false)) + '<div class="ppgrid"><div class="card stack"><div class="sbox">' + Object.entries(CATS).map(([k, l]) => sumRow(l + ' <span class="small muted">' + items.filter(e => e.cat === k).length + '</span>', by(k), 'acat', { c: k })).join('') + totRow('Total', sumA(items)) + '</div></div><div class="cside">' + sideNav([['Income by client', 'asub', { s: 'income' }, 'users'], ['Team &amp; vendor fees', 'asub', { s: 'fees' }, 'coins'], ['Payment history', 'asub', { s: 'history' }, 'clock'], ['Project P&amp;L', 'asub', { s: 'projects' }, 'building']]) + '</div></div>';
}
function costCatPage() {
  const p = aPer(), cat = S.acat || 'team', items = costItems(p, S.afc || '').filter(e => e.cat === cat).sort((a, b) => a.k.localeCompare(b.k));
  const stp = e => e.exp ? '<span class="pill ok">' + I('tick', 'sm') + 'Paid</span>' : feePill(e.fee);
  const rows = items.map(e => '<button class="ccr" data-a="' + (e.exp ? 'exp-edit2' : 'fee-edit') + '" data-id="' + (e.exp ? e.exp.id : e.fee.id) + '" data-cid="' + e.cid + '"><span><b>' + esc(e.who) + '</b></span><span>' + (e.c ? '<span class="ell">' + esc(e.c.company) + '</span><span class="ell small muted">' + esc(pname(e.c)) + '</span>' : '') + '</span><span><span class="ell">' + esc(e.desc) + '</span><span class="small muted">' + pkName(e.k) + '</span></span><span class="num right">' + sm(e.amount) + '</span><span class="num right">' + sm(e.paid) + '</span><span>' + stp(e) + '</span></button>').join('');
  const fc = S.afc ? cAll().find(x => x.id === S.afc) : null;
  return aHead(CATS[cat], (fc ? esc(fc.company) + ' · ' + esc(pname(fc)) + ' · ' : '') + perName(p) + '.', 'costs', '<div class="row">' + perPicker(false) + (cat === 'exp' ? btn(I('plus', 'sm') + 'Add expense', 'exp-new2') : btn(I('plus', 'sm') + 'Add fee', 'fee-new', fc ? { cid: fc.id } : {})) + '</div>') +
    '<div class="card ftable"><div class="ccr cch"><span>' + (cat === 'exp' ? 'Paid by' : cat === 'vendor' ? 'Vendor' : 'Team member') + '</span><span>Client and project</span><span>Description</span><span class="right">Amount</span><span class="right">Paid</span><span>Status</span></div>' + (rows || '<p class="muted" style="margin:0;padding:16px 22px">Nothing in this category for the period.</p>') + '<div class="extot"><b>Total</b><b class="num">' + sm(sumA(items)) + '</b></div></div>';
}
function projListPage() {
  const rows = S.clients.slice().sort((a, b) => a.company.localeCompare(b.company) || pname(a).localeCompare(pname(b))).map(c => { const pm = projMoney(c); return '<button class="tli ca-row" data-a="acct-open" data-id="' + c.id + '"><span class="ticon">' + logoTile(c.company, c.logo, 'width:38px;height:38px;font-size:14px;border-radius:9px') + '</span><span><b>' + esc(c.company) + '</b><br><span class="small muted">' + esc(pname(c)) + ' · ' + esc(c.quote.no) + ' ' + STATUS[c.quote.status] + '</span></span><span class="num">' + sm(costing(c).value) + '</span><span class="num">' + sm(pm.billed) + '</span><span class="num">' + (pm.collect ? '<span class="pill gold" style="font-size:13px">' + sm(pm.collect) + '</span>' : '<span class="muted">S$0</span>') + '</span><span class="num">' + (pm.billed || pm.fees ? '<b' + (pm.profit < 0 ? ' style="color:var(--crit)"' : '') + '>' + sm(pm.profit) + '</b>' + (pm.billed ? '<br><span class="small muted">' + pm.pct + '%</span>' : '') : '<span class="muted">—</span>') + '</span><span class="right">' + I('chev', 'sm') + '</span></button>'; }).join('');
  return aHead('Client projects', 'Every project with its value and expected profit. Click one for its P&amp;L.', '', btn(I('plus', 'sm') + 'New project', 'wz-new', {}, 'ghost')) + '<div class="tlist"><div class="tlh ca-row"><span></span><span>Client and project</span><span class="num">Agreed value</span><span class="num">Billed</span><span class="num">To collect</span><span class="num">Profit</span><span></span></div>' + rows + '</div>';
}
function projPLPage() {
  const c = cAll().find(x => x.id === S.cid) || S.clients[0]; if (!c) return aHead('Project P&amp;L', 'No projects yet.');
  const accts = [...new Map(S.clients.map(x => [x.aid, x.company])).entries()].sort((a, b) => a[1].localeCompare(b[1])), sibs = S.clients.filter(x => x.aid === c.aid);
  const p = aPer(), full = !!S.pfull, now = nowKey();
  const fig = (pp, upto) => { const inc = incomeItems(pp, c.id).filter(e => !upto || e.k <= upto), cs = costItems(pp, c.id).filter(e => !upto || e.k <= upto), by = k => sumA(cs.filter(e => e.cat === k)); return { inc: sumA(inc), team: by('team'), vendor: by('vendor'), exp: by('exp'), cost: sumA(cs) }; };
  const pickers = '<div class="row" style="gap:10px"><select data-ppa="1" aria-label="Client" style="width:auto">' + accts.map(([id, n]) => '<option value="' + id + '"' + (id === c.aid ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' + (sibs.length > 1 ? '<select data-acctproj="1" aria-label="Project" style="width:auto">' + sibs.map(x => '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(pname(x)) + '</option>').join('') + '</select>' : '') + perPicker(true) + '</div>';
  const agreed = costing(c).value;
  let card;
  if (full) {
    const a = fig({ mode: 'all' }, now), e = fig({ mode: 'all' }), r = (l, x, y, cls) => '<div class="pprow ' + (cls || '') + '"><span>' + l + '</span><b class="num">' + sneg(x) + '</b><b class="num">' + sneg(y) + '</b></div>';
    card = '<div class="card stack ppcard"><div class="pprow pph"><span></span><span class="num">Actual so far</span><span class="num">Expected, full project</span></div>' + r('Service income', a.inc, e.inc, 'big') + r('Team fees', a.team, e.team, 'sub') + r('Vendor fees', a.vendor, e.vendor, 'sub') + r('Other expenses', a.exp, e.exp, 'sub') + r('Costs', a.cost, e.cost, 'big') + '<div class="pprow pptot"><b>Estimated profit</b><b class="num">' + sneg(a.inc - a.cost) + '</b><b class="num">' + sneg(e.inc - e.cost) + '</b></div><p class="small muted" style="margin:0">Actual counts months up to ' + pkName(now) + '. Expected adds the months still to come and every fee already planned.</p></div>';
  } else {
    const f = fig(p), fut = (p.mode === 'm' ? p.m : p.y + '-01') > now;
    card = '<div class="card stack ppcard">' + (fut ? '<div class="plnote">' + I('info', 'sm') + 'This period is still to come, so these figures are planned, not actual.</div>' : '') + '<div class="sbox">' + sumRow('Service income', f.inc) + sumRow('Team fees', f.team, '', null, 'sub') + sumRow('Vendor fees', f.vendor, '', null, 'sub') + sumRow('Other expenses', f.exp, '', null, 'sub') + sumRow('Costs', f.cost) + totRow(f.inc - f.cost < 0 ? 'Estimated loss' : 'Estimated profit', f.inc - f.cost) + '</div></div>';
  }
  const lk = (l, a, d, ic) => '<button class="cdrow" data-a="' + a + '" ' + Object.entries(d).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic) + '<span>' + l + '</span><span></span>' + I('chev', 'sm') + '</button>';
  const links = '<div class="clinks pplinks">' + lk('View quotation', 'doc', { type: 'quote', cid: c.id }, 'doc') + lk('View invoices', 'asub', { s: 'invoices', cid: c.id }, 'receipt') + lk('View payments', 'asub', { s: 'history', cid: c.id }, 'clock') + lk('View team fees', 'acat', { c: 'team', cid: c.id }, 'users') + lk('View expenses', 'acat', { c: 'exp', cid: c.id }, 'coins') + lk('View deposits', 'asub', { s: 'deposits', cid: c.id }, 'lock') + lk('View deliverables', 'open-client-tab', { id: c.id, t: 'work' }, 'layers') + '</div>';
  return aHead('Project P&amp;L', esc(c.company) + ' · ' + esc(pname(c)) + ' · Agreed value <b>' + sm(agreed) + '</b> · ' + (full ? 'whole project' : perName(p)), '') + pickers + '<div class="ppgrid"><div class="stack">' + card + '</div><div class="cside">' + links + '</div></div>';
}
function invoicesPage() {
  const now = nowKey(), q = (S.iq || '').toLowerCase(), st = S.ist || '', fc = S.afc || '';
  const keyOf = r => r.data.m ? (x => pk(x.y, x.mo))(ym(r.c, r.data.m)) : pkIso(r.due);
  const state = r => r.state === 'pending' && keyOf(r) > now ? 'scheduled' : r.state;
  const all = cAll().filter(c => !fc || c.id === fc).flatMap(c => rowsFor(c, true)).filter(r => r.state !== 'void').sort((a, b) => (keyOf(a) || '').localeCompare(keyOf(b) || ''));
  const list = all.filter(r => (!st || state(r) === st) && (!q || (r.no + ' ' + r.c.company + ' ' + pname(r.c)).toLowerCase().includes(q)));
  const lab = { scheduled: ['', 'cal', 'Scheduled'] }, pillOf = r => state(r) === 'scheduled' ? '<span class="pill sched">' + I('cal', 'sm') + 'Scheduled</span>' : r.state === 'pending' ? pill('pending', 'Draft') : pill(r.state);
  const key = r => 'inv:' + r.c.id + ':' + (r.data.id || r.data.m), mi = (ic, label, a, d) => '<button class="mi" data-a="' + a + '" ' + Object.entries(d).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic, 'sm') + '<span>' + label + '</span></button>';
  const row = r => { const open = !['locked', 'paid'].includes(r.state), pay = { cid: r.c.id, pa: r.paidA, m: r.data.m || '', id: r.data.id || '' }, items = (open && r.state === 'pending' ? mi('send', sendLbl(r), r.sentA, r.data) : '') + (open && r.state !== 'pending' && r.src && r.src.quick && r.src.quick.to && r.src.quick.to.email ? mi('send', 'Email the invoice again', r.sentA, r.data) : '') + (r.src && r.src.quick ? mi('wallet', 'Funds account', 'qi-fund-open', { id: r.src.id, cid: r.c ? r.c.id : r.data.cid }) : '') + (open ? mi('tick', 'Record payment', 'pay-open', pay) : '') + (r.parts.length ? mi('coins', 'Payments received', 'parts-open', { cid: r.c.id, m: r.data.m || '', id: r.data.id || '' }) : '') + mi('edit', 'Change invoice number', 'num-open', Object.assign({ k: 'i', cid: r.c.id }, r.data.id ? { id: r.data.id } : { m: r.data.m })) + (r.src && r.src.quick && r.state !== 'paid' && !r.parts.length ? mi('edit', 'Edit quick invoice', 'qi-edit', { id: r.data.id, cid: r.c.id }) + mi('trash', 'Delete', 'qi-del', { id: r.data.id, cid: r.c.id }) : ''), paid = r.paid;
    return '<div class="ivr2"><span><b class="ell" title="' + esc(r.c.company) + '">' + esc(r.c.company) + '</b><span class="ell small muted">' + esc(pname(r.c)) + '</span></span><span class="num">' + esc(r.no) + '<br><span class="small muted">' + esc(r.label) + '</span></span><span class="num">' + esc(fdue(r.due)) + '</span><span class="num right">' + sm(r.amount) + '</span><span class="num right">' + (paid ? sm(paid) : '<span class="muted">—</span>') + '</span><span class="num right">' + (r.owed ? sm(r.owed) : '<span class="muted">—</span>') + '</span><span title="' + (r.state === 'paid' && r.pay ? esc(payText(r.pay)) : '') + '">' + pillOf(r) + '</span><span class="row" style="gap:6px;justify-content:flex-end;flex-wrap:nowrap"><button class="link" data-a="doc" ' + Object.entries(r.docData).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>View</button><span style="position:relative"><button class="iconbtn" data-a="menu" data-m="' + key(r) + '" aria-label="More for invoice ' + esc(r.no) + '">⋯</button>' + (S.menu === key(r) ? '<div class="menu imenu">' + items + '</div>' : '') + '</span></span></div>'; };
  const fcName = fc && cAll().find(x => x.id === fc);
  const out = list.filter(r => state(r) !== 'scheduled').reduce((a, r) => a + r.owed, 0);
  return aHead('Invoices &amp; payments', (fcName ? esc(fcName.company) + ' · ' + esc(pname(fcName)) + ' · ' : '') + list.length + ' invoice' + (list.length === 1 ? '' : 's') + ' · ' + sm(out) + ' due and unpaid. Scheduled invoices are for months still to come.', '', '<div class="row">' + btn(I('plus', 'sm') + 'New invoice', 'inv-new') + btn(I('plus', 'sm') + 'Quick invoice', 'qi-new', {}, 'ghost') + '</div>') +
    '<div class="row"><div class="search" style="width:300px">' + I('search') + '<input type="search" data-iq="1" placeholder="Search number, client or project…" value="' + esc(S.iq || '') + '" aria-label="Search invoices"></div><select data-ist="1" aria-label="Status" style="width:auto"><option value="">All statuses</option>' + [['scheduled', 'Scheduled'], ['pending', 'Draft'], ['sent', 'Sent'], ['partial', 'Partially paid'], ['paid', 'Paid'], ['locked', 'Awaiting renewal']].map(([k, l]) => '<option value="' + k + '"' + (st === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select><select data-afc="1" aria-label="Project" style="width:auto"><option value="">All projects</option>' + cAll().map(c => '<option value="' + c.id + '"' + (fc === c.id ? ' selected' : '') + '>' + esc(c.company + ' · ' + pname(c)) + '</option>').join('') + '</select></div>' +
    '<div class="card ftable"><div class="ivr2 ivh"><span>Client and project</span><span>Invoice</span><span>Due</span><span class="right">Amount</span><span class="right">Paid</span><span class="right">Outstanding</span><span>Status</span><span></span></div>' + (list.map(row).join('') || '<p class="muted" style="margin:0;padding:16px 22px">No invoices match.</p>') + '</div>';
}
function feesPage() {
  const fq = (S.afq || '').toLowerCase(), fc = S.afc || '', afs = S.afs || '';
  const fees = S.fees.filter(f => (!fc || f.cid === fc) && (!fq || ((member(f.member) || {}).name + ' ' + feeWhere(f).label + ' ' + cname(feeWhere(f).c)).toLowerCase().includes(fq)) && feeMatch(f, afs));
  const card = p => '<div class="card stack paycard"><div class="row" style="flex-wrap:nowrap">' + avatar(p.m.id, 'lg') + '<span><b style="font:600 18px var(--display)">' + esc(p.m.name) + '</b>' + (isVen(p.m) ? '<br><span class="small muted">Vendor' + (p.m.company ? ' · ' + esc(p.m.company) : '') + '</span>' : '') + '</span></div><div class="row between"><span class="muted small">Owing now</span><b class="num" style="font:600 22px var(--display)">' + sm(p.owed) + '</b></div><div class="row between small muted"><span>Not earned yet</span><span class="num">' + sm(p.up) + '</span></div>' + (p.bills.length ? '<span class="small muted" style="margin-bottom:-4px">' + p.bills.map(b => 'Invoice ' + esc(b.no) + ' · ' + sm(b.total)).join('<br>') + '</span>' : '')  + '<div class="pcbtns">' + (p.bills.length === 1 ? btn(I('doc', 'sm') + 'View invoice', 'bill-view', { id: p.bills[0].id }, 'ghost') : p.bills.length > 1 ? btn(I('doc', 'sm') + p.bills.length + ' invoices', 'payout-open', { member: p.m.id }, 'ghost') : '') + btn(I('coins', 'sm') + 'Record payment', p.bills.length === 1 && !p.rest ? 'bill-pay-open' : 'payout-open', p.bills.length === 1 && !p.rest ? { id: p.bills[0].id } : { member: p.m.id }, p.owed ? '' : 'ghost', !p.owed) + '</div>' + '</div>';
  const people = S.team.map(m => { const mine = S.fees.filter(f => f.member === m.id), owed = mine.reduce((a, f) => a + fx(f).owed, 0), up = mine.reduce((a, f) => a + Math.max(0, f.amount - fx(f).earned), 0); return { m, owed, up, n: mine.length, bills: (S.bills || []).filter(b => b.member === m.id && ['submitted', 'approved', 'queried'].includes(b.status)), rest: mine.reduce((a, f) => a + Math.max(0, fx(f).owed - billedFor(f)), 0) }; }).filter(x => x.n && x.owed);
  const openBills = (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).sort((a, b) => b.at.localeCompare(a.at)), paidBills = (S.bills || []).filter(b => b.status === 'paid').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const invSec = openBills.length || paidBills.length ? '<div class="row between"><div class="eyebrow" style="margin:0">Invoices from the team</div><button class="link small" data-a="asub" data-s="teaminv">See all</button></div>' + billTable(openBills.concat(paidBills), true) : '';
  // payments go against the invoices people send; fees still owing can be seen with the Owing filter below
  return aHead('Team &amp; vendor fees', 'Pay team members and vendors against the invoices they send. Fees are earned as the work is completed; click a fee for its details.', '', '<div class="row">' + btn(I('plus', 'sm') + 'Add fee', 'fee-new') + btn(I('upload', 'sm') + 'Add an invoice you received', 'bill-add', {}, 'ghost') + '</div>') + (invSec || '<div class="eyebrow">Invoices from the team</div><p class="muted small" style="margin:0">No invoices from the team yet. When someone sends one, it appears here to view and pay.</p>') + '<div class="eyebrow" style="margin-top:6px">All fees</div>' +
    '<div class="row afbar"><div class="search">' + I('search') + '<input id="af-q" type="search" data-afq="1" placeholder="Search people or projects…" value="' + esc(S.afq || '') + '" aria-label="Search team fees"></div><select data-afs="1" aria-label="Payment status" style="width:auto"><option value="">All statuses</option><option value="owed"' + (afs === 'owed' ? ' selected' : '') + '>Owing</option><option value="upcoming"' + (afs === 'upcoming' ? ' selected' : '') + '>Upcoming</option><option value="paid"' + (afs === 'paid' ? ' selected' : '') + '>Paid</option></select><select data-afc="1" aria-label="Project" style="width:auto"><option value="">All projects</option>' + S.clients.map(c => '<option value="' + c.id + '"' + (fc === c.id ? ' selected' : '') + '>' + esc(c.company + ' · ' + pname(c)) + '</option>').join('') + '</select></div>' + feeTable(fees, 'admin');
}
function teamInvPage() {
  const f = S.billF || 'open', list = (S.bills || []).filter(b => b.status !== 'withdrawn' && (f === 'all' || (f === 'paid' ? b.status === 'paid' : b.status !== 'paid'))).sort((a, b) => (a.status === 'submitted' ? 0 : 1) - (b.status === 'submitted' ? 0 : 1) || b.at.localeCompare(a.at)), n = (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).length;
  return aHead('Team invoices', 'Invoices team members and vendors send Gioia for their earned fees. View them, and record payment once paid.', '', '<div class="seg">' + [['open', 'To pay' + (n ? ' (' + n + ')' : '')], ['paid', 'Paid'], ['all', 'All']].map(([v, l]) => '<button data-a="bill-filter" data-f="' + v + '" aria-pressed="' + (f === v) + '">' + l + '</button>').join('') + '</div>') + billTable(list, true);
}
function historyPage() {
  const fc = S.afc || '', tab = S.htab || 'out', ids = fc ? S.fees.filter(f => f.cid === fc).map(f => f.id) : null;
  const outs = S.payouts.filter(p => !ids || p.lines.some(l => ids.includes(l.feeId)));
  const ins = S.clients.filter(c => !fc || c.id === fc).flatMap(c => rowsFor(c, false).filter(r => r.state === 'paid').map(r => { const src = r.data.id ? c.adhoc.find(a => a.id === r.data.id) : c.invoices.find(i => i.m === r.data.m), d = src && src.pay && src.pay.date ? src.pay.date : src && src.paidAt ? src.paidAt.slice(0, 10) : ''; return { c, r, d }; })).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  const inTable = ins.length ? '<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Received on</th><th>Client and project</th><th>Invoice</th><th>Method</th><th class="right">Amount</th></tr></thead><tbody>' + ins.map(x => '<tr><td class="num">' + (x.d ? dlong(x.d) : '<span class="muted">Not recorded</span>') + '</td><td>' + esc(x.c.company) + '<br><span class="small muted">' + esc(pname(x.c)) + '</span></td><td class="num">' + esc(x.r.no) + '</td><td class="small">' + (x.r.pay ? esc(payText(x.r.pay)) : '') + '</td><td class="right num">' + sm(x.r.amount) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted small" style="margin:0">No client payments recorded yet.</p>';
  const fcName = fc && cAll().find(x => x.id === fc);
  return aHead('Payment history', (fcName ? esc(fcName.company) + ' · ' + esc(pname(fcName)) + '. ' : '') + 'Every payment recorded, with date, who, project and amount.', '', btn(I('download', 'sm') + 'Export for finance', 'acc-xlsx', {}, 'ghost')) + '<div class="seg" style="align-self:flex-start">' + [['out', 'Paid to the team'], ['in', 'Received from clients']].map(([v, l]) => '<button data-a="htab" data-t="' + v + '" aria-pressed="' + (tab === v) + '">' + l + '</button>').join('') + '</div>' + (tab === 'out' ? payoutTable(outs, true) : inTable);
}
/* ---------- deposits: security deposits are held and applied or refunded; advance payments are used up as the work they cover is delivered ---------- */
const endName = p => p.mode === 'y' ? '31 Dec ' + p.y : (([y, m]) => new Date(y, m, 0).getDate() + ' ' + MONTHS[m - 1].slice(0, 3) + ' ' + y)(p.m.split('-').map(Number));
function depAt(c, endK) {
  const di = L.depositInv(c); if (!di) return null;
  const sec = L.depSecurity(c), paidD = di.pay && di.pay.date || (di.paidAt || '').slice(0, 10), got = di.status === 'paid' && (!paidD || pkIso(paidD) <= endK);
  const uses = (di.uses || []).filter(u => !u.date || pkIso(u.date) <= endK), refunded = sumA(uses.filter(u => u.type === 'refund')), usedInv = sumA(uses.filter(u => u.type === 'utilise'));
  const cuts = sec ? [] : c.invoices.map(i => ({ i, cut: L.depositCut(c, i.m), k: (x => pk(x.y, x.mo))(ym(c, i.m)) })).filter(z => z.cut > 0);
  const delivered = sumA(cuts.filter(z => z.k <= endK).map(z => ({ amount: z.cut })));
  const applied = sec ? usedInv : delivered;
  return { di, sec, paidD, got, applied, refunded, cuts, bal: got ? Math.max(0, di.amount - applied - refunded) : 0 };
}
function deposAt(endK) { let sec = 0, adv = 0; S.clients.forEach(c => { const d = depAt(c, endK); if (!d) return; if (d.sec) sec += d.bal; else adv += d.bal; }); return { sec, adv }; }
function depositsPage() {
  const p = aPer(), endK = p.mode === 'y' ? p.y + '-12' : p.m, fc = S.afc || '', tot = deposAt(endK);
  const cards = S.clients.filter(c => (!fc || c.id === fc) && L.depositInv(c)).map(c => {
    const d = depAt(c, endK), di = d.di, ev = [];
    if (di.status === 'paid') ev.push([d.paidD, I('dl', 'sm') + 'Received <b>' + sm(di.amount) + '</b>' + (di.pay ? ' by ' + esc(PAYM[di.pay.mode] || '') + (di.pay.ref ? ' · ref ' + esc(di.pay.ref) : '') : ''), '']);
    (di.uses || []).forEach(u => ev.push([u.date, u.type === 'refund' ? I('ul', 'sm') + 'Refunded <b>' + sm(u.amount) + '</b> by ' + esc(PAYM[u.mode] || u.mode) + (u.ref ? ' · ref ' + esc(u.ref) : '') + (u.note ? ' · ' + esc(u.note) : '') : I('tick', 'sm') + 'Applied <b>' + sm(u.amount) + '</b> to invoice <b>' + esc(u.inv) + '</b>', '<button class="link small" data-a="dep-undo" data-id="' + u.id + '" data-cid="' + c.id + '">Undo</button>']));
    d.cuts.forEach(z => ev.push([z.k + '-01', I('tick', 'sm') + (z.k <= nowKey() ? 'Used ' : 'Will be used ') + '<b>' + sm(z.cut) + '</b> for ' + mName(c, z.i.m) + ' (invoice ' + esc(z.i.no) + ')', z.k <= nowKey() ? '' : '<span class="small muted">Work still to deliver</span>']));
    ev.sort((a, b) => (a[0] || '').localeCompare(b[0] || ''));
    const stat = (l, v, cls) => '<div class="dstat' + (cls ? ' ' + cls : '') + '"><span class="small muted">' + l + '</span><b class="num">' + v + '</b></div>';
    return '<div class="card stack depbox"><div class="row between"><div><h2 style="margin:0">' + esc(c.company) + '</h2><span class="small muted">' + esc(pname(c)) + ' · ' + esc(di.no) + '</span></div><span class="pill ' + (d.sec ? 'info' : 'gold') + '">' + (d.sec ? 'Security deposit' : 'Advance payment') + '</span></div>' +
      (di.status !== 'paid' ? '<div class="row between"><span class="muted">' + sm(di.amount) + ' not received yet.</span>' + btn('Record payment', 'pay-open', { cid: c.id, pa: 'ah-paid', m: '', id: di.id }) + '</div>' :
      '<div class="dgrid">' + stat('Original amount', sm(di.amount)) + stat('Received on', d.paidD ? dlong(d.paidD) : '—') + stat(d.sec ? 'Applied to invoices' : 'Used for work delivered', sm(d.applied)) + stat('Refunded', sm(d.refunded)) + stat('Balance at ' + endName(p), sm(d.bal), 'hl') + '</div>' +
      '<div class="stack" style="gap:2px"><span class="lab">History</span>' + ev.map(e => '<div class="row between dline2"><span>' + e[1] + ' <span class="small muted">· ' + (e[0] ? dlong(e[0].length === 10 ? e[0] : e[0] + '-01') : '') + '</span></span>' + e[2] + '</div>').join('') + '</div>' +
      '<div class="field"><label for="dn-' + c.id + '">Notes</label><textarea id="dn-' + c.id + '" rows="2" data-depnote="' + c.id + '" placeholder="For example: to be applied to the final invoice, or refunded at the end of the agreement">' + esc(di.notes || '') + '</textarea></div>' +
      '<div class="row">' + (d.sec ? btn(I('tick', 'sm') + 'Apply to invoice', 'depuse-open', { cid: c.id }, '', L.depBalance(c) <= 0) : '') + btn(I('ul', 'sm') + 'Record refund', 'deprefund-open', { cid: c.id }, 'ghost', L.depBalance(c) <= 0) + '</div>') + '</div>';
  }).join('');
  return aHead('Deposits', 'Deposit balances at ' + endName(p) + '. Deposits are held for the client, so they are never counted as income.', '', perPicker(false)) +
    '<div class="card stack" style="max-width:760px"><div class="sbox">' + sumRow('Security deposits', tot.sec) + sumRow('Advance for future work', tot.adv) + totRow('Balance at ' + endName(p), tot.sec + tot.adv) + '</div></div>' +
    (cards ? '<div class="grid g2" style="align-items:start">' + cards + '</div>' : '<div class="card"><p class="muted" style="margin:0">No deposits yet. A deposit is added to a quotation, in its Deposit section.</p></div>');
}
/* ---------- change history of financial records ---------- */
function auditPage() {
  const fin = e => e.fin || /invoice|payment|paid|deposit|refund|fee|expense|payout|quotation/i.test(e.text || '');
  const fc = S.afc || '', list = S.feed.filter(e => fin(e) && (!fc || e.cid === fc)).slice(0, 300);
  return aHead('Change history', 'Changes to invoices, payments, deposits, fees and expenses: who made each one, and when. The most recent ' + list.length + ' are shown.', '', '<select data-afc="1" aria-label="Project" style="width:auto"><option value="">All projects</option>' + S.clients.map(c => '<option value="' + c.id + '"' + (fc === c.id ? ' selected' : '') + '>' + esc(c.company + ' · ' + pname(c)) + '</option>').join('') + '</select>') +
    '<div class="card ftable">' + (list.map(e => { const c = cAll().find(x => x.id === e.cid); return '<div class="aur"><span class="small muted num">' + esc(new Date(e.at).toLocaleString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })) + '</span><span><b>' + esc(e.who || '') + '</b></span><span>' + esc(e.text) + (c ? '<span class="small muted" style="display:block">' + esc(c.company + ' · ' + pname(c)) + '</span>' : '') + '</span></div>'; }).join('') || '<p class="muted" style="margin:0;padding:16px 22px">No changes recorded yet.</p>') + '</div>';
}
/* ---------- Excel export for the accountant: a small .xlsx writer (stored zip, no compression) ---------- */
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  files.forEach(([name, text]) => { const nb = enc.encode(name), db = enc.encode(text), crc = crc32(db), h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, db.length, 4], [22, db.length, 4], [26, nb.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    parts.push(new Uint8Array(h.buffer), nb, db);
    const cd = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, db.length, 4], [24, db.length, 4], [28, nb.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? cd.setUint32(o, v, true) : cd.setUint16(o, v, true));
    cen.push(new Uint8Array(cd.buffer), nb); off += 30 + nb.length + db.length; });
  const csize = cen.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, csize, 4], [16, off, 4]].forEach(([o, v, s]) => s === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true));
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xlsx(sheets) {
  const x = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const sheetXml = rows => { const w = []; rows.forEach(r => r.forEach((v, i) => { w[i] = Math.min(60, Math.max(w[i] || 8, String(v == null ? '' : v).length + 2)); }));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + w.map((v, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + v + '" customWidth="1"/>').join('') + '</cols><sheetData>' + rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => { const ref = col(ci) + (ri + 1); if (v == null || v === '') return ''; if (typeof v === 'number') return '<c r="' + ref + '" s="' + (ri === 0 ? 1 : 2) + '"><v>' + v + '</v></c>'; return '<c r="' + ref + '" t="inlineStr"' + (ri === 0 || (r.length === 2 && ci === 0 && String(v).startsWith('Total')) ? ' s="1"' : '') + '><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData></worksheet>'; };
  const files = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + x(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']
  ].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s.rows)]));
  return zipStore(files);
}
function financeWorkbook() {
  const p = aPer(), name = perName(p), inc = incomeItems(p), cost = costItems(p), depE = deposAt(p.mode === 'y' ? p.y + '-12' : p.m), r2 = v => Math.round(v * 100) / 100;
  const cOf = id => cAll().find(x => x.id === id), proj = c => c ? pname(c) : '';
  const inR = k => inP(k, p), payD = (c, r) => { const src = r.data.id ? c.adhoc.find(a => a.id === r.data.id) : c.invoices.find(i => i.m === r.data.m); return src && src.pay && src.pay.date ? src.pay.date : src && src.paidAt ? src.paidAt.slice(0, 10) : ''; };
  const rowsAll = cAll().flatMap(c => rowsFor(c, false).map(r => ({ c, r, k: r.data.m ? (x => pk(x.y, x.mo))(ym(c, r.data.m)) : pkIso(r.due), d: payD(c, r) })));
  const summary = [['Gioia accounts', 'Period: ' + name], ['Prepared', sgDay()], [], ['Profit and loss', 'S$'], ['Recognised service income', r2(sumA(inc))], ['Team fees', r2(sumA(cost.filter(e => e.cat === 'team')))], ['Vendor fees', r2(sumA(cost.filter(e => e.cat === 'vendor')))], ['Other expenses', r2(sumA(cost.filter(e => e.cat === 'exp')))], ['Total costs', r2(sumA(cost))], ['Total estimated profit', r2(sumA(inc) - sumA(cost))], [], ['Cash and balances', 'S$'], ['Received from clients in the period', r2(sumA(pnlEntries('cash').filter(e => e.dir === 'in' && inR(e.k))))], ['Paid to the team and vendors in the period', r2(S.payouts.filter(x => inR(pkIso(x.date))).reduce((a, x) => a + x.total, 0))], ['Security deposits held at ' + endName(p), r2(depE.sec)], ['Advance payments held at ' + endName(p), r2(depE.adv)], [], ['Income is recognised in the month it is scheduled. Costs in the month of the work, expenses on their date. Deposits are not income.']];
  const incomeS = [['Client', 'Project', 'Month', 'Invoice', 'Amount (S$)', 'Paid']].concat(rowsAll.filter(x => inR(x.k) && x.r.state !== 'void' && x.r.state !== 'locked' && !(x.r.data.id && (x.c.adhoc.find(a => a.id === x.r.data.id) || {}).deposit)).map(x => [x.c.company, proj(x.c), pkName(x.k), x.r.no, r2(x.r.amount), x.r.state === 'paid' ? 'Yes' : 'No']));
  const costS = [['Category', 'Team member, vendor or paid by', 'Client', 'Project', 'Description', 'Month', 'Amount (S$)', 'Paid (S$)', 'Balance (S$)', 'Status']].concat(cost.map(e => [CATS[e.cat], e.who, e.c ? e.c.company : '', proj(e.c), e.desc, pkName(e.k), r2(e.amount), r2(e.paid), r2(e.amount - e.paid), e.status === 'owed' ? 'Owing' : e.status === 'paid' ? 'Paid' : 'Upcoming']));
  const invS = [['Invoice', 'Client', 'Project', 'For', 'Due', 'Amount (S$)', 'Paid (S$)', 'Outstanding (S$)', 'Status', 'Paid on', 'Method', 'Reference']].concat(rowsAll.filter(x => inR(x.k)).map(x => [x.r.no, x.c.company, proj(x.c), x.r.label, x.r.due, r2(x.r.amount), r2(x.r.paid), r2(x.r.owed), x.r.state === 'pending' ? 'Draft' : STATUS[x.r.state] || x.r.state, x.d, x.r.pay ? (PAYM[x.r.pay.mode2 || x.r.pay.mode] || '') : '', x.r.parts.map(q => q.ref).filter(Boolean).join(', ')]));
  const inS = [['Date', 'Client', 'Project', 'Invoice', 'Method', 'Reference', 'Amount (S$)']].concat(rowsAll.flatMap(x => x.r.parts.length ? x.r.parts.filter(q => inR(pkIso(q.date)) && q.amount - (q.fromDeposit || 0) > 0).map(q => [q.date, x.c.company, proj(x.c), x.r.no, PAYM[q.fromDeposit ? q.mode2 : q.mode] || '', q.ref || '', r2(q.amount - (q.fromDeposit || 0))]) : x.r.state === 'paid' && inR(pkIso(x.d)) ? [(dp => [x.d, x.c.company, proj(x.c), x.r.no, x.r.pay ? payText(x.r.pay) : '', (x.r.pay && x.r.pay.ref) || '', r2(x.r.amount - dp)])(x.r.pay && x.r.pay.mode === 'deposit' ? x.r.pay.fromDeposit || 0 : 0)] : []).filter(r => r[6] > 0));
  const outS = [['Date', 'Paid to', 'Project', 'For', 'Their invoice', 'Amount (S$)']].concat(S.payouts.filter(x => inR(pkIso(x.date))).flatMap(x => { const m = member(x.member); return x.lines.map(l => { const f = S.fees.find(z => z.id === l.feeId), c = f && cOf(f.cid); return [x.date, m ? m.name : 'Removed', c ? c.company + ' · ' + proj(c) : '', l.label || (f ? feeWhere(f).label : 'Fee'), x.invoiceNo || '', r2(l.amount)]; }); })).concat(S.clients.flatMap(c => { const di = L.depositInv(c); return (di && di.uses || []).filter(u => u.type === 'refund' && inR(pkIso(u.date))).map(u => [u.date, c.company + ' (deposit refund)', proj(c), 'Deposit ' + di.no + ' refund', '', r2(u.amount)]); }));
  const endK = p.mode === 'y' ? p.y + '-12' : p.m, depS = [['Client', 'Project', 'Deposit', 'Type', 'Amount (S$)', 'Received on', 'Applied or used (S$)', 'Refunded (S$)', 'Balance at ' + endName(p) + ' (S$)', 'Notes']].concat(S.clients.map(c => depAt(c, endK)).map((d, i) => [S.clients[i], d]).filter(([, d]) => d).map(([c, d]) => [c.company, proj(c), d.di.no, d.sec ? 'Security deposit' : 'Advance payment', r2(d.di.amount), d.di.status === 'paid' ? d.paidD : 'Not received', r2(d.applied), r2(d.refunded), r2(d.bal), d.di.notes || '']));
  const expS = [['Date', 'Client', 'Project', 'Expense', 'Category', 'Paid by', 'Amount (S$)', 'Receipt']].concat(S.clients.flatMap(c => (c.expenses || []).filter(e => inR(pkIso(e.date))).map(e => [e.date, c.company, proj(c), e.name, e.category || '', e.paidBy || '', r2(e.amount), e.fileName || ''])));
  return { name, blob: xlsx([{ name: 'Summary', rows: summary }, { name: 'Income', rows: incomeS }, { name: 'Costs', rows: costS }, { name: 'Invoices', rows: invS }, { name: 'Money in', rows: inS }, { name: 'Money out', rows: outS }, { name: 'Expenses', rows: expS }, { name: 'Deposits', rows: depS }]) };
}
/* ---------- add the portal to a home screen or desktop ---------- */
const A2HS = {
  iphone: ['iPhone & iPad', [['Open the portal in Safari', 'Other browsers on iPhone can do this too, but Safari is the simplest.'], ['Tap Share', 'The square with an arrow pointing up, at the bottom or top of the screen.'], ['Choose Add to Home Screen', 'Scroll down the list if you don\'t see it, then tap Add.']]],
  android: ['Android', [['Open the portal in Chrome', 'Make sure you are signed in.'], ['Tap the menu', 'The three dots at the top right.'], ['Choose Add to Home screen', 'It may say Install app instead. Tap Install or Add.']]],
  windows: ['Windows', [['Open the portal in Chrome or Edge', 'Make sure you are signed in.'], ['Open the browser menu', 'The three dots at the top right.'], ['Install it', 'Chrome: Cast, save and share, then Install page as app. Edge: Apps, then Install this site as an app.']]],
  mac: ['Mac', [['Open the portal in Safari', 'Or in Chrome, see the last step.'], ['Open the File menu', 'In the menu bar at the top of the screen.'], ['Choose Add to Dock', 'Then click Add. In Chrome: the three dots menu, Cast, save and share, then Install page as app.']]]
};
const myDevice = () => { const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(u) ? 'android' : /Windows/.test(u) ? 'windows' : /Macintosh/.test(u) ? 'mac' : 'iphone'; };
function a2hsHtml() {
  const k = S.a2hs || myDevice(), [, steps] = A2HS[k];
  return '<section class="a2hs" id="a2hs"><h2>Keep the portal close at hand</h2><p>Add a shortcut to your home screen or desktop. It opens straight into the portal, like an app.</p>' +
    '<div class="a2tabs" role="tablist">' + Object.keys(A2HS).map(d => '<button role="tab" aria-selected="' + (d === k) + '" data-a="a2hs-dev" data-id="' + d + '">' + A2HS[d][0] + '</button>').join('') + '</div>' +
    '<ol class="a2steps">' + steps.map(([h, t], i) => '<li><span class="a2n">' + (i + 1) + '</span><b>' + esc(h) + '</b><span>' + esc(t) + '</span></li>').join('') + '</ol>' +
    '<p class="a2foot">You stay signed in for 30 days, so it opens straight to your page. Only add it on your own device.</p></section>';
}
/* ---------- Manual: how the Client Desk works and the rules it follows; admins and the team each get their own version ---------- */
const MANUAL = {
  admin: [
    ['Key rules to remember', `| Area | Rule |
| Revisions | Each piece of work includes **2 rounds of changes**. The client's second request is labelled "Request final changes". After that the button is greyed out and further changes are quoted separately. |
| Requesting changes | The client must write a comment saying what to change. Approving needs no comment. |
| Undoing a step | Anyone can undo a step they marked done by mistake, but **must give a reason**. It is recorded and sent to the others involved. |
| Client approval | The team can't skip it: a task can't be moved past a client step, or marked approved or completed, until the client acts. Admins can still use Done for client when the client approved outside the portal. |
| Months | Nothing is locked by payment. Once the client accepts the proposal, every month of the contract and every added service is open to the client and the team, paid or not. Months after the committed term open when both sides confirm them. |
| Visits | Only projects with a service ticked **Includes visits** (Service catalogue) get Appointments on their calendar and a KOMs tab. |
| KOMs | The client chooses up to the number of KOMs in the package. Each reel gets the rounds of changes set in Campaign rules (2 by default); the client's last one is labelled "Ask for final changes". When they are used up, an admin can use **Allow one more round** on that reel only. Children, addresses and notes in the KOM directory are admin-only. |
| Calendar for clients | Clients see posting dates and tasks for every month of the contract. |
| Starting work | After the first invoice or deposit is paid, click Start preparation. |
| Team-only comments | Tick Team only and the client never sees the comment, in the app or by email. |
| Comments | Admins are told about every comment. Anyone else must be @mentioned. |
| Postponing | Only admins can postpone, and only a monthly task with a later month to move into. |
| Client reminders | Waiting on the client for 3 days, or an invoice due in 3 days or today: one email and a bell note. |
| Team reminders | Each morning after 9am: tasks due tomorrow or overdue, one email. |
| Fee summary | On the last day of each month, anyone with fees ready to invoice gets one email with the total and a list. |
| Due soon | Tasks due within the next 3 days. |
| Deleting files | Only the person who added it, or an admin. Uploads go to the shared drive's trash. |
| Deleting tasks | A deleted task is kept for 30 days in the project's Activity tab, under Recently deleted. Recover puts it back with its steps, comments and unpaid fees. The Deleted notification opens that list. |
| Fees | Earned when the task or step is marked done. Fee activity never shows in task timelines. |
| Activity timeline | Admins: every task. Team: tasks on their projects. Clients: never. |`],
    ['Roles and access', `| | Admin | Team member | Client |
| Projects | All | Only where they have a task, step or fee | Their company's |
| Quotations and invoices | Create, send, mark paid | No | View, accept, pay |
| Tasks | Everything, incl. postpone and reminders | Their tasks and steps | Approve, request changes, send what's asked |
| Team-only comments | Yes | Yes | Never |
| Activity timeline | Every task | Their projects | No |
| Calendar | All clients | Their projects | Their own; confirms proposed visit times |
| Accounts, P&L, others' fees, expenses | Yes | No | No |
Add team members on the Team page with their Google email; they get a welcome email. Clients get access through the portal invite on their project.

**One person, one profile.** Each person has one main role (the Role column) and can hold extra ones. Add them under **Also does** when you add the person, or later in **Details**: tick **Also does live streams**, or choose her under **Also a KOM** to link her to the KOM directory (her KOM fees are then paid to this profile). If someone is on the list twice, for example as Admin and again as KOM, a yellow box on the Team page says so: click **Merge into one profile**. Her fees, payouts, visits, tasks, steps and history move to the profile you keep and the extra record goes. You can also merge from **Details → Merge this record into another profile**. A merge can't be undone.`],
    ['New client: proposal to live project', `1. New project: add the company and the client's Google email.
2. Build the quotation from the Service catalogue: services, months, discounts and any deposit.
3. Send the proposal. The client agrees to the Terms and accepts in the portal. Signed on paper? Mark it accepted and use Record the signed copy.
4. Email the portal invite.
5. When the first invoice or deposit is paid: Mark as paid, then Start preparation and apply a preparation template.
- The client can accept, request changes or decline. Each resent version gets a new version number.
- The Terms are set in Settings. Each client keeps the version they accepted.
- Deposits: a percentage, fixed amount or months of fees. Taken off the first invoice, or held as a security deposit to use or refund.
- Renewals: Save draft keeps it private. Send to client adds a Renewal proposal tab. Extend directly adds the months without asking.`],
    ['Tasks and steps', `- **Statuses:** Not started, In progress, My task (the client sends something), Ready for approval, Completed.
- Approval doesn't complete a task. The team marks it completed, and the client is notified.
- **Needs client approval** is off by default for new tasks without steps. Switch it on or off at the top of the task (admins). When it's off, the main button is Mark as completed.
- **Steps:** the current step shows who it is with. Finishing a step passes it on. Admins can mark the client's step done on their behalf.
- Step lists are saved and reused from Templates.
- If the client requests changes, the task goes back to the last team step before their review.
- **Revisions:** the client sees "You have 2 revision rounds", then "Request final changes" with "You have 1 revision round left", then "Additional changes are quoted separately. Contact project manager for details."
- **Undo:** beside the last completed step, reason required. Others are told; the person who undid it is not.
- **Postpone task** (left) moves a monthly task to a later month. **Send reminder** (right) nudges whoever it is waiting on.
- **Reassigning:** the old and new person are both emailed. You choose whether the fee moves.`],
    ['Setting up a KOM campaign (one or two brands)', `There is no setting to switch between one and two brands. The number of brands is the number of services on the project's quotation that are ticked **Includes visits**.
[[kom-flow]]
1. **Service catalogue:** make one service per brand, for example "Brand X KOMs Campaign", and tick **Includes visits**. The brand's name is the service name without "KOMs Campaign".
2. **Quotation:** add the brand services to one project (each is priced and invoiced on its own), then accept it.
3. **KOMs tab:** it appears by itself. Each KOM's card has a column per brand, and the brand chips filter the tab. The client chooses each KOM once, for all the brands.
4. **Campaign rules:** each brand has its own box: reels in the package, visits per KOM, whether the on-site manager comes to her first visit only, outlets, media brief, what to shoot, posting rules. The on-site manager, their fee and the KOM's fee are set on each visit.
5. **Deliverables:** each brand service shows its progress from the KOMs tab (for example "4 of 13 reels posted") and opens that brand when clicked.
- **One brand:** put one ticked service on the quotation. The KOMs tab shows a single column and no brand chips.
- **Add a brand later:** add another ticked service to the project; a new column appears.
- **A KOM doing one brand only:** on her card, open the other brand's KOM fee button and tick "She is not doing a reel for …".
- **Engagement** (likes and comments on the brand's own posts) is a separate deliverable: tick **KOM engagement** on its service. It has its own page under Deliverables, with its own goals.`],
    ['KOM campaigns', `A KOM campaign runs in the project's **KOMs** tab. It appears by itself on any project with a service ticked **Includes visits** in the Service catalogue (one brand per service; one service means one brand), for any client: set Campaign rules, then add KOMs to the shortlist. Clicking a KOM notification opens that KOM.
- **KOM directory:** KOMs in the menu lists every KOM, with Instagram, TikTok, followers and how they like to collaborate. Filter by what they are open to (sponsorships, giveaways, affiliate, content creation), follower size, TikTok or phone, and which campaign they are on. Admins also see children, gift address and notes. Team members don't. Clients see only the public profile of KOMs on their shortlist.
- **Campaign rules** (KOMs tab): how many KOMs the package includes (leave empty for no limit), how many reels each brand's package includes (the Reels posted tile counts against it), outlets, the media brief link, what to shoot, posting rules (tags, collaborators, hashtags), days until the draft reel is due, rounds of changes (2), days to post after approval.
- **Visits and reels:** each KOM is one line showing where each brand stands (brands in their own colour, in the order of the services on the quotation). Click a line to open her visits and reels; Open all and Close all are at the top.
- **Client emails per brand:** set on the client's Details page under Brands: who looks after SkinLab and who looks after TrichoLab. Each person gets her own brand's emails and opens KOMs on her brand; All brands is one tap away.
- **Two brands, one shortlist:** in Campaign rules, choose "Use the shortlist of …". The client chooses once, and each brand project keeps its own visits and reels.
- **Shortlist:** Add from the directory. The client is emailed and chooses up to the number in the package. The portal stops them choosing more. Once a KOM has visits booked, the client can't unselect her.
- **Visit steps,** each with a WhatsApp button that opens the message ready to send:
  1. **+ Visit** (choose the month), then **Check availability**.
  2. **Enter her times.** Each time can be at a different outlet. The client sees the outlet beside each time, and confirms one or suggests another date, time and outlet.
  3. If the client suggests a time: **Ask her about this time**, then **She can make it**.
  4. **Send confirmation**: date, time, venue, treatment, onsite manager, what to shoot, media brief, posting rules and the reel deadline.
  5. **3-day reminder** and **Reminder for tomorrow** appear on those days.
  6. On the day: **Reel deadline reminder** and **Session report**. Saving the report marks the visit done.
  7. Two days later: **Check reel status**, where you note when she expects to send the draft.
- **Calendar invite:** after the client confirms a time, the visit moves to **Confirm which team member is the on-site manager** (status "Outlet confirmed · on-site manager to confirm"). Check who is free, tap **Confirm on-site manager**, pick them, and the portal emails a calendar invite to the KOM (her email in the KOM directory), the on-site manager (filming visits), the client (the people who look after that brand) and projects@gioia.asia. They tap Yes and it sits in their calendar. **Send calendar invite** on the visit sends it again if someone missed it (for example a KOM whose email was added later). Change the date, time, outlet, treatment or manager and everyone gets the updated invite; cancel or remove the visit and it comes off their calendars. If a step was handled outside the portal, **Mark done** just ticks it: no invite is sent.
- **Onsite manager reminders:** the onsite manager gets an email and a notification 3 days before, 1 day before, on the day, and 2 days after the visit.
- **Welcome message:** the first Check availability to a KOM tells her she has been selected, with About the campaign (Campaign rules) and the media brief, and asks for her times. Later visits get the short version.
- **The KOM journey:** open a KOM to see one card per brand (SkinLab, TrichoLab) with where it stands and what needs attention; click a card to show that brand's journey below. Each journey starts with **Needs attention** (who · what), then **Appointments** and **Content**, each in its own panel: click the panel's title to fold or unfold it (the title shows a short summary and how many things need attention). Both start folded. Every appointment and every content item has its own steps, with the person for each, ticked off as the work happens: entering her times, the client confirming, Send confirmation and the session report tick the appointment steps; the draft, the client's review and the post link tick the reel's. Done appointments stay folded; the ones where you have the current step open by themselves. **Change date, outlet or status** keeps the old date and outlet under History. **Edit steps** changes the steps of one appointment or item; **Steps and people** (KOMs tab) sets the starting steps and people for the whole campaign. **+ Content** adds any other deliverable (a TikTok video, a review). When the team does a client's step for them, it shows "Recorded by … for …".
- **The reel's conversation:** every reel keeps one conversation, oldest first: each draft and its note, the client's questions and change requests, your replies, and the approval. Each message shows who wrote it and when; the latest 3 show, with **Show all** for the rest. Use **Comment** to write to the client (they get an email), for example to answer their question, or to keep an **Internal note** only your team sees. The client can **Ask a question** without using a round of changes, and can add a comment when they approve. An unanswered question shows on My tasks for whoever does Reel follow-up.
- **Reel:** Add the draft link. The client approves it or asks for changes, up to the rounds in the rules. Use **Send her the changes**, then **Tell her to post** (choose the date she posts), then **Add the post link**.
- **Message templates:** KOMs → Message templates (admins). Edit the wording of every message, with a live preview. Placeholders such as {name}, {brand} and {date} are filled in for you; a line whose placeholder has nothing to fill is left out. Go back to the original any time.
- **What the client sees:** visit times to confirm, reels to review and KOMs still to choose appear on their Overview and Tasks tab, with a count on KOMs. Everyone who signs in for the client sees the same, and each action is recorded under the name of the person who took it.
- **Insights:** after she posts, **Ask for her insights** sends a WhatsApp asking for a screenshot of the post's insights. The onsite manager is reminded on the day set in Campaign rules (7 days after posting). Add the screenshot link and the client sees it on the reel.
- **Paid KOMs:** set her fee on the visit (**KOM fee**, admins only), or with the KOM fee button on her card. When she posts, her fee goes into Fees & payouts under her name, ready to pay.
- **Steps and people:** on the KOMs tab, **Steps and people** (admins) sets the starting steps for every appointment and every content item, and who does each one. "Complete the visit" left on "On-site manager" goes to each visit's manager. **Preview what would change** lists every unfinished step whose person would change before you save; steps already done keep who did them, and appointments or reels with their own steps (Edit steps) keep them. Each person's current steps show on their My tasks, and the reminder emails go to them.
- **Statuses of a booked visit:** "Outlet confirmed · KOM not told yet" means the client picked the slot but the KOM (and on-site manager) still need the confirmation; "Booked · KOM and manager informed" means Send confirmation (WhatsApp) or the calendar invite has gone out. A visit whose date has passed counts as informed, so it no longer shows Send calendar invite. Visits confirmed before the journey started show "Arranged before the new journey".
- **When a step is skipped:** if a later step is done first (for example a draft arrives before "Share the brief" was ticked), the earlier one shows as done "when the draft arrived", or as Skipped for a step you added, with Mark done if you still want to tick it.
- **The team's KOM visits:** on-site managers see their visit to-dos (confirmations, reminders, reel checks) at the top of My tasks. On your My tasks, choose **Everyone** to see all of them with each manager's name, or filter the Assignee to one person (for example Aziel) to see exactly what she sees.
- **A KOM with her own profile** (Team → Details → Also a KOM) also sees her own reel on My tasks: "Make the changes to your reel (round N)" with the client's note, as soon as the client asks for changes, and "Reel approved · post it" once approved. Receiving the revised draft stays with the person on that step.
- **Editing a draft:** while a reel is with the client (or the KOM is making changes), **Edit draft** adds or replaces the draft link, the caption and the note for the client (the note then shows your name). The reel stays where it is; the client sees the new link (Watch the draft) and the caption next to Approve, and the change is logged in Activity.
- **Editing a visit:** tap its date on the KOM's card to open it. A visit that is done stays done when you edit it; if you change its on-site manager or fee, the unpaid fee in Fees & payouts follows.
- **Leads from ads:** on a client's **Reports → Ads**, admins click **Link leads sheet**, share the leads Google Sheet (Viewer) with the portal's Google account shown there, and paste its link. The portal reads the sheet's first tab every 5 minutes; **Check now** reads it straight away. If it cannot, the Leads card says why (not shared, or an Excel file that needs File > Save as Google Sheets). Ads opens on the newest month, so this month's leads come first; a month marked **leads only** has leads but no ad figures yet, with an **Add [month] figures** button to fill them in. Each lead's notes show their date of birth and age beside the name (for example 01 Nov 1968, age: 58), worked out from the DOB column in the sheet; when the day and month could be read either way, only the year shows (age: about 43), and made-up years show no age. Each month shows all its leads, newest first and numbered (S/N), so the top number is the month's count: date submitted (Singapore time), name, a WhatsApp button for the number, an email button, the campaign and the source (IG or FB). The client sees the list on their Reports page as soon as leads come in, even before that month's report is shared; the team does not see it. Each lead has a Status the client (or an admin) sets from its coloured menu: New, Contacted, 1st Replied, Followed up, 2nd Replied, Booked appt, Met Client, Closed deal, Rejected, No Response, Keep in View or Not applicable (for leads that are not a fit). Some ask for more: **Contacted** and **Followed up** take the date and when to remind them to follow up if there is no reply; **Booked appt** takes the date, time and place (it goes onto the Calendar under **Ad lead's appts**, and into the Google Calendar feed); **Met Client** takes when they met (or the same as the appointment) and meeting notes; **Closed deal** takes the amount (optional: add or change it later from the link under the status); **1st Replied**, **2nd Replied**, **Rejected** and **Not applicable** take notes; **No Response** and **Keep in View** take notes and an optional reminder. Under the status, the table shows the appointment, the follow-up date (Follow up now when it is due) or the amount closed. **Reminders** go to the client's people by email and in the bell, each once: a New lead nobody has contacted after 48 hours (checked each morning), and each follow-up when it falls due. Status changes and notes stay with the lead (they do not go to the project's Activity or the bell). The note button in front of the status opens the lead's **activity and notes**: when it came in, every status change with its date and time and who made it, and the notes (who called, what they want); the number on it shows how many notes there are. While any lead is still New, the client's Overview shows how many, with Open leads to go straight to them.
- **Lead funnel:** on Reports → Ads, each month shows how far its leads have got: total leads, then 1st Replied, Followed up, 2nd Replied, Booked appt, Met Client and Closed deal, as bars with the count and the share of all leads. A lead counts at every stage up to the furthest it reached (from its status and its activity), so one now marked Rejected after a meeting still counts as met. Below, how many dropped out as Rejected, No Response, Keep in View or Not applicable.
- **Visits per KOM:** in Campaign rules, each brand sets how many visits each KOM gets (for example SkinLab 3, TrichoLab 6). Her card shows "1 of 3 visits done · 1 booked", and the visit form says which visit it is. Booked and done visits count; times only offered, cancelled visits and no-shows do not. Past the package, the team cannot book another; an admin sees a warning and can book it as an extra visit. A brand that is full cannot take an "Either brand" offer, so the other brand confirms it.
- **On-site manager, first visit only:** tick this in a brand's Campaign rules and only her first visit to that brand needs the manager. From her second visit, a new visit starts with Filming visit unticked: no manager step, no manager fee, no manager reminders. Tick Filming visit if a later visit does need someone.
- **On-site manager fee:** on each KOM visit, choose the **On-site manager** and enter the **On-site manager fee** (admins only; the last amount used is filled in for the next visit). When the visit is marked done, the fee goes into Fees & payouts under that person. Each visit pays its own fee: two treatments for the same KOM on the same day pay two fees.
- **Insights:** Add the screenshot link opens a form for the link and the figures (reach, views, likes, comments, saves, shares). The client sees them on the reel. Edit the insights changes them later.
- **Blacklist:** open a KOM in the directory and use **Blacklist her** with a reason (admins only; the team and clients never see it). She can no longer be added to a shortlist, and the directory tags her in red. The **Blacklisted** filter lists them all; **Take her off the blacklist** undoes it.
- **No-shows:** on a visit that has passed, the ⋮ menu has **She didn't turn up**. The visit shows "Didn't turn up" and the directory counts her no-shows.
- **Visits and reels list:** the chosen KOMs are listed A to Z. Search by name or Instagram handle, and filter by where they stand: with the client, visit booked, arranging a visit, waiting for the draft, posted or no visit yet. The brand chips at the top narrow the filter to one brand.
- **The client's reference:** on a KOM's card, **Add the client's reference** keeps the client's own number for her (for example a customer number). It belongs to that project, not the KOM directory. The client can add or change it in their portal; it is optional.
- **Deliverables:** services ticked **Includes visits** are tracked in the KOMs tab; on Deliverables they show reels posted of the package and open the KOMs tab. A service ticked **KOM engagement** is its own deliverable: open it from Deliverables to add the brand's reels, update their likes and comments, choose which KOMs engaged, and set the goals (likes and comments per reel, reels per brand).
- **A KOM doing one brand only:** open the KOM fee button for the other brand and tick "She is not doing a reel for …". That brand then shows "Not in this brand" on her card and her reel is not counted.
- **Drafts sent on WhatsApp:** a reel can wait for the client's approval without a link, marked "Draft sent on WhatsApp". Add the link with Add the draft link when you have it.`],
    ['Calendar', `One calendar with four layers you switch on and off: **Appointments** (KOM visits), **Live streams** (live stream sessions), **Publishing** (when content goes live) and **Deadlines** (due dates). It opens on Publishing, plus Appointments and Live streams for projects that have them. Tick Deadlines to add due dates. Your choice stays while you move around the app.
- **Where:** Calendar in the menu, the Calendar tab on each project, and the client's own Calendar tab. In the menu's calendar, choose all clients and projects, all of one client's projects, or a single project. Each entry shows the client's logo.
- **Which layers show:** only the ones that apply. Appointments appear only where a project has visits, and a client sees only the layers that have something for them.
- **Clients with several projects** can view one project or all of them.
- **Posting dates:** on a task, set Goes live and tick every platform it posts on. That puts it on the Publishing layer. In a service's List view, a Goes live column shows each date and platform (green once published, amber if the date has passed). You can change the date right there; open the task to change platforms.
- **Published:** once a post is up, click Mark published on it in the calendar, or Mark as published on the task. It turns solid green with a tick. Past posts not yet confirmed show in amber. A completed task is not the same as published.
- **Visits:** tick **Includes visits** on the service in the Service catalogue first. Then Add visit: who is visiting (KOM), outlet, who from Gioia is attending. Choose the onsite manager who takes the footage (anyone on the team who is a team member or admin). KOMs on the Team page (role **KOM**) are suggested as you type. To offer the client several times, choose **Proposed** and add each time; opening the visit later shows all of them together. If none suit, the client can **Suggest another time**: it appears under "The client suggested another time", where you confirm it or offer other times.
- **Booked or proposed:** Booked goes straight on the calendar. Proposed lets you enter every time the KOM offered; the client is emailed and taps Confirm on one, and the others are removed. You and the attendee are emailed when they confirm. Confirm for the client if they reply outside the portal.
- **Phones** show an agenda list by day. On a computer, switch between Month and Agenda.
- **Add to Google Calendar** gives a private read-only link with confirmed visits and posting dates. Make a new link to stop an old one working.`],
    ['Files and comments', `- Attach files on the task they belong to. They're saved in the project's Google Drive folder, and the client sees them there.
- Files can also go on a deliverable, or on the project in general (Files tab). Links work too: Google Drive, Canva or any web link.
- Type @ to tag someone. Tick Team only for notes the client must not see.
- Admins are told about every comment; the assignee about client comments.`],
    ['Notifications and emails', `Every email's button opens the exact place it's about, even after signing in.
| Event | Who is told | Button opens |
| Client approves, reviews or completes a step | Admins, the assignee, the next person | The task |
| Client requests changes | Admins and the assignee | The task |
| Client shares a file | Admins | The task's attachments, the deliverable, or Files |
| Comment | Admins and anyone @mentioned | The comment |
| Step undone | Everyone involved except who undid it | The task |
| Task or step assigned | That person, and the previous one | The task |
| Someone completes another person's step or task | The person it was assigned to | The task |
| The team completes a task | The client (several at once: one email) | The task |
The bell shows the latest 40 plus every unread. Tap one to open it and mark it read. Emails can be turned off under your name at the top right.`],
    ['Money', `- All amounts are in S$. Income counts in the month it's scheduled for, not when it's paid.
- One invoice per project month, plus ad-hoc invoices. Mark as paid records date, method and reference. Part payments show as Partly paid.
- A deposit used to pay an invoice isn't new income; the invoice it pays is.
- **Team fees:** Accounts, Team & vendor fees, then Add fee. A monthly sum can be for one service, or for the whole project (leave Service on "Whole project"): then it is earned across that person's tasks in the month, in every service. When it is paid: Pro-rata (per completed task), All tasks done, or As invoiced (in full once the client pays that month's invoice, for scope with no tasks to tick off).
- **Quick invoice:** Accounts → Invoices → **Quick invoice** bills anyone without setting up a client: who it is to, one or more lines, GST if needed, dates and a note. Add **CC** emails (separated by commas) to copy more people. **Email invoice** emails the whole invoice (lines, total, due date, bank details and the PayNow QR) to the email on the invoice; with no email there, the button says **Mark as sent** and it is only marked as sent. **Email the invoice again** (in the ⋯ menu) resends it. Numbers run QI-001, QI-002. **Accounting month** sets which month's P&L it counts in (it starts at the invoice date's month); one-off fees and ad hoc invoices have the same box. If it belongs to one of your projects, choose it and it counts towards that client in the P&L; otherwise it is filed under **One-off invoices**. You can add team and vendor fees for the job in the same form (owed when the invoice is paid, or straight away); they appear in Team & vendor fees like any other. Mark as sent and Record payment work as for any invoice; while unpaid you can edit or delete it from the row's menu.
- **Renaming a service on a project:** open the service and click the pencil next to its name. It changes for that project only (quotation, invoices, portal); the Service catalogue and task names stay as they are.
- **Wrong first month or length on an accepted project:** Quotation tab → Contract → **Change start month or length**. Month 1 stays month 1 and moves to the new calendar month; unsent invoices and untouched work after the new end are removed.
- **Recording a past project, or one agreed outside the portal:** create it as usual, then on its Quotation tab click **Mark as accepted** (or Mark as accepted while building the quotation). No proposal is sent; its invoices and work are created at once. Record past payments on the Invoices tab.
- **Live stream sessions:** tick **Live stream sessions** on a service in the Service catalogue and set what the client pays per hour and the commission on sales. Each task under it is one session. On the task, fill in the date, times, venue, streamer (people whose role is **Live streamer**, or team members with **Also does live streams** ticked in their Details), and their pay: it fills in from their **pay tier** (Settings → Live stream pay tiers, set per person in their Details) and can be changed for that session. Tick **Buddy session** for someone's first live stream and choose the lead: the lead is paid commission only and the first-timer hourly pay only; each gets their own WhatsApp message and fee. The client is still billed from the service (for example S$30/hr + 25%), model, promotion, and a Google Drive link or uploaded files for the brief (the WhatsApp message gives the Drive link in full, and for uploaded files says to see the attachment, so attach them in WhatsApp before sending). **Message streamer** opens WhatsApp with all of it written for you (or copies it if they have no phone number). After the live stream, the client uploads a screenshot of the sales on the session (a step of its own, due within 7 days); then enter the hours and sales: the client's session invoice (hourly rate + commission, no GST) is made and dated 7 days after the session (on that day it shows Ready to send: click Email client on the session or the Invoices tab to email it to the client), and the streamer's fee (their rate + the same commission) becomes owing. Until its date the invoice stays hidden from the client. Choose when session invoices are due on the session card.
- **More than one person at a client:** on the client's Overview, under **More people who can sign in**, add each person's Google email. They get their own login, and you can turn emails off for anyone who only needs to look.
- **Client summaries (Settings → Client summaries):** every day at 9pm, each client with an active contract gets one email with their new ad leads and anything waiting for them: leads not contacted after 48 hours, follow-ups due, appointments today or tomorrow, tasks waiting on them and invoices due, plus the month's leads so far. Tasks waiting on them come last, under the Open your leads button, with their own Open your tasks button. It is skipped on days with nothing new and nothing due, and goes to everyone at the client with email on. These replace the morning client reminders (tasks waiting, invoices, leads); the morning run is for the team only. On the last day of each month at 9pm, a monthly summary goes to everyone at the client, even those who turned email off: per project, posts published, ad spend and results, leads booked and closed, tasks done and waiting, and invoices, with a View reports button; tasks still waiting on them follow, with an Open your tasks button. Admins get one combined email each time, a block per client. **Preview daily** and **Preview monthly** show, right there in Settings, the email each client would get now. From the daily preview, **Send this now** sends that client's email straight away, as a one-off. **Test daily** and **Test monthly** email you only our own overview of all clients, marked [Test]; nothing goes to clients.
- **Reports:** a project's **Reports** tab shows only the reports its services call for: **Social media**, **Ads**, and later **KOMs** and **Live stream**. They are worked out from the services; click **Report types** to tick or untick them yourself. Each type has its own months, its own **New month** and its own **Comparison Report**.
  - **Social media:** click **New month** and choose the month. Add each post (date, title, link, and the Instagram and Facebook figures from Meta Business Suite), save, then upload each post's cover. Engagement is Meta's own percentage: copy it from Meta Business Suite for each post.
  - **Ads:** click **New month** and choose the month to add what was spent (it comes from Ad spend if recorded there), reach, impressions, clicks and results (for example Leads). **Link leads sheet** is here too. The report adds what the leads turned into (booked appts, closed deals, the amount closed and the return on ad spend), from the lead statuses the client keeps.
  - Click **Share with the client** on a month when it is ready: the client gets one email and sees it under Reports. **Take back** hides it again. Leads show to the client as they come in.
- **Brands (one client, several brands):** on the client's Overview, under **Brands**, list the brands (for example SkinLab, TrichoLab) and tick who looks after each. Each person opens Tasks, Overview and KOMs on her own brand, her badges count only her brand, and she gets only her brand's emails (task emails, comments, draft reels, visit times, reminders). Untick **Brand emails** for someone who looks after a brand but shouldn't get its emails. **Proposals, invoices and payments go to** chooses who gets the money emails (none ticked = everyone). Each deliverable's brand comes from its name; change it under **Deliverables** in the same card. If someone acts on another person's brand, the activity says "(for Jamie)".
- **A KOM's times for either brand:** when you offer times for a KOM who works on both brands, choose **Either brand** under Brand. Everyone who looks after a brand sees the times and gets the email; whoever confirms chooses the brand, and the visit becomes that brand's, with its steps, people and KOM fee. The other brand no longer sees the offer. Either brand works with Ask KOM's availability and Client to Confirm, not with Record off-line booking.
- **Treatment:** for Ask KOM's availability and Client to Confirm, the client fills in the treatment or service when they confirm a time, since different KOMs can get different treatments. It shows on the visit and in the confirmation email to you. For Record off-line booking (the time was agreed outside the portal), you fill it in yourself.
- **Paying the team:** payments go against the invoices people send. If someone sends theirs by email or WhatsApp instead (a vendor without a login, say), click **Add an invoice you received**, choose them, tick the fees and upload their file; it then sits with the rest. An invoice's period always follows the months of the fees on it, so November work billed in December still says November. On Accounts, Team & vendor fees, Invoices from the team lists each invoice (made in the portal or their own upload) with View and Record payment; Record payment records its number, date and file for you. No invoice, no payment. All fees opens on Owing (earned, not paid yet); choose All statuses to see everything. Every payment has View for its invoice.
- **Changing or deleting a team fee:** Accounts, Team & vendor fees, search for the person or project, tap the fee, then Save fee or Delete. You can also open a fee from a task's Value and cost box, or from the project's page in Accounts (Team fees). Delete is greyed out once part of the fee has been paid; undo that payout first.
- Team members bill Gioia from Fees & payouts; their invoices arrive in Accounts, Team & vendor fees. Pay outside the app, then Record payment.
- Record a payment pays what's owing without an invoice; fees already invoiced are left out.
- Project expenses (with receipts) count as costs in the project's P&L.
- **Accounts** shows every client with income, expenses and estimated profit. Each client lists its projects; click a project for its services. Below: expenses by category per client, and general business expenses.
- **Unfinished work moving to next month:** use Postpone task on the task. It is labelled "Carried from (month)" and listed automatically on the new month's invoice as "Carried forward from (month), already paid, no extra charge". The client sees it in the portal and on the invoice.
- **Invoice notes:** on any invoice's ⋯ menu, choose Add a note. It prints on the invoice and the client sees it.
- **Ad spend:** on the project's Invoices tab, Track ad spend, one month at a time. (1) Bill the ad budget, per platform, before GST (9% added as its own line) or including GST, with its own invoice date and due date. It is its own invoice ending -AD, listed with the other invoices in date order. Change dates and Undo stay available until it is paid. (2) Record what went on the card (including or before GST) and whose card: a team member's card becomes a card claim in their Fees & payouts, updated each time you save until it is paid back. (3) Record the actual ad spend, the Amount spent in Ads Manager (and the results, if you like), which can be less than the budget or the card charge; the top of the card shows how much of the budget before GST is left, and it is the same figure as the spend and results in that month's Advertising report: change either one and the other follows. Each month stands on its own; nothing carries over. Ad spend is not counted as income or profit, and card claims are not counted as project costs.
- **General business expenses** (not for any client, such as software or rent): Add expense on that card. They are not counted in client profit. Each one belongs to one of the three bank accounts (GIOIA, The Ladies Cue, The Babies Cue) and can carry receipts; they are the same records as the expenses on the Funds page.
- **Funds** (admins only): the three bank accounts. Each card shows the balance worked out from the opening balance and the records since. **Set it / Edit** under a card sets the opening balance and the date it is from; records dated before that are already in it and are listed but not counted. **Add income**, **Add expense** and **Transfer funds** record money in, out and between the accounts; a transfer is one linked record that takes the amount from one account and adds it to the other, and in All accounts it is not counted as money in or out. Click a transaction to see its details and attachments, then Edit to change it (balances update, including when an expense moves to another account) or add receipts, screenshots and PDFs. Search, pick an account or set From and To dates to filter. **Export** gives an Excel file for a chosen account and date range for the accountant. A quick invoice can name a **Funds account**: its payments come into GIOIA and show as GIOIA income; for The Ladies Cue or The Babies Cue, Funds shows the amount to pass on with **Record the transfer**. Change it from the invoice's ⋯ menu, even after it is paid.
- Pick a month or year at the top. Export for finance gives one workbook with every sheet.`],
    ['Records and housekeeping', `- **Task timeline:** steps, files (incl. deleted), comments, assignment and due dates. Latest 5, Show all.
- **Project Activity tab:** everything on the project. **Accounts, Audit and History:** money changes.
- **Team, Templates, Service catalogue, Settings:** people, step lists, prices, Terms, reminder time, email and backups.
- Browser Back and Forward move between pages. "A new version of the app is ready": tap Reload.`]
  ],
  team: [
    ['Key rules to remember', `| Area | Rule |
| Revisions | Each piece of work includes **2 rounds of changes** for the client. The second is labelled "Request final changes", so get it right that round. |
| Undoing a step | You can undo a step you marked done by mistake, but **must give a reason**. Others on the task are told. |
| Client approval | A task can't be moved past a client step, or completed before the client approves. |
| Quick changes | Change a task's status, or its current step, straight from the task list. |
| Posting dates | Set Goes live on a task (date and every platform) so it shows on the content calendar. |
| Team-only comments | Tick Team only and the client never sees the comment, in the app or by email. |
| Tagging | Type @ to notify someone. Admins are told about every comment. |
| Reminders | Each morning after 9am, if you have tasks due tomorrow or overdue, you get one email. |
| Fee summary | On the last day of each month you get one email with the fees ready to invoice. |
| Due soon | Tasks due within the next 3 days. |
| Deleting files | Only files you added. |
| Fees | Earned when your task or step is marked done. |`],
    ['Your day', `- **My tasks** shows everything assigned to you, with due dates. Switch to Everyone to see all tasks on your projects; Filters narrow by client, assignee or status.
- You see only the projects where you have a task, a step or a fee.
- Turn emails on or off under your name at the top right.`],
    ['Tasks and steps', `- **Statuses:** Not started, In progress, Ready for approval (with the client), Completed.
- Change the status with the pill at the top of the task. For client-approved work: Submit for client review, the client approves or requests changes, then Mark as completed.
- **Steps:** the current step shows who it's with. When you finish yours, it passes to the next person or the client.
- If the client requests changes, the task comes back to the last team step before their review.
- Step lists can be reused from Templates.
- **Undo** sits beside the last completed step; a reason is required.
- **Activity timeline** at the bottom of each task shows steps, files, comments and changes.`],
    ['KOM campaigns with two brands', `A project has one brand for each of its services ticked **Includes visits** (an admin sets this up in the Service catalogue and the quotation).
[[kom-flow]]
- Each KOM's card has a column per brand, with that brand's visits and reel. The brand chips at the top filter the tab.
- Each brand has its own outlets, brief, what to shoot and posting rules (Campaign rules), and its own row on Deliverables.
- A brand marked "Not in this brand" on a KOM's card means she is not doing a reel for it.`],
    ['KOM campaigns', `- The project's **KOMs** tab lists each chosen KOM with her visits and her reel. KOMs in the menu is the directory: profiles and phone numbers.
- **Visits:** + Visit, then Check availability (WhatsApp). Enter her times for the client to confirm. Then use Send confirmation.
- **My tasks** lists your KOM visits with the next step on each (check availability, send the confirmation, reminders, the session report, the reel check). Open takes you to the visit. If you are also a KOM on the campaign, your own reel shows there too when the client asks for changes or approves it.
- **If you are the onsite manager,** you get reminders 3 days before, 1 day before, on the day and 2 days after. Send the KOM her reminder from the visit. On the day, remind her of the reel deadline and write the Session report.
- **Reels:** add the draft link when she sends it. The client approves or asks for changes (2 rounds). Once it's approved, tell her to post, then add the post link.`],
    ['Calendar', `- **Calendar** in the menu shows your projects; choose all of them, one client's, or a single project. Each entry shows the client's logo. It opens on Publishing (posting dates), plus Appointments if a project you're on has KOM visits, and Live streams if it has live stream sessions. Tick Deadlines to add due dates.
- **Posting dates:** on a task, set Goes live and tick every platform it posts on. The service's List view then shows it in a Goes live column.
- **Published:** once it's up, click Mark published on the calendar entry (or Mark as published on the task). Amber entries are past their date and not confirmed yet.
- **Visits** appear only on projects with a visit service. Add visit, then choose Booked, or Proposed to send the KOM's offered times for the client to confirm. Faded entries are still waiting for the client. If none of the times suit, the client can suggest another; it shows as "Client suggested" until an admin confirms it or offers other times.
- **Live stream sessions** are tasks with a session card: date, times, venue, streamer, model, promotion and brief link. The client uploads a screenshot of the sales within 7 days; then the hours and sales are recorded on the card. **Message streamer** opens WhatsApp with the details written out.
- On a phone it shows a list by day. **Add to Google Calendar** puts it next to your own meetings (read-only).`],
    ['Files and comments', `- Attach files on the task they belong to. They're saved in the project's Google Drive and the client sees them on that task.
- Comment on the task the question is about, so the right person sees it with the work.
- Tick Team only for anything the client must not see.`],
    ['Notifications', `- You're emailed when a task or step is assigned to you, when it's moved away from you, when someone else completes your step or task, and when you're @mentioned.
- When a task is completed, the client is emailed that it's done.
- Every email's button opens the exact task or comment.
- The bell lists your latest notifications; tap one to open it.`],
    ['Fees and getting paid', `1. On Fees & payouts, add your payment details (bank account and PayNow).
2. When fees are ready, click Create invoice and tick the fees to include.
3. Preview and Send to Gioia, or upload your own invoice with the same number and total.
- You're emailed when your invoice is marked paid; it's listed under Payments to you.`]
  ]
};
/* the set-up flow for a KOM campaign with two brands, drawn in the manual */
function komFlowSvg() {
  const box = (x, y, w, t, sub, k) => { const col = { r: ['#fbeef1', '#d9a3b0', '#8a3b52'], t: ['#e6f3f0', '#9cc9bd', '#1f5f52'], g: ['#f6f3ec', '#d6cfc0', '#3d3a33'] }[k];
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="56" rx="8" fill="' + col[0] + '" stroke="' + col[1] + '"/><text x="' + (x + w / 2) + '" y="' + (y + 23) + '" text-anchor="middle" font-size="14" font-weight="600" fill="' + col[2] + '">' + t + '</text><text x="' + (x + w / 2) + '" y="' + (y + 42) + '" text-anchor="middle" font-size="12" fill="' + col[2] + '" opacity=".8">' + sub + '</text>'; };
  const ar = (x1, y1, x2, y2) => '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#8a8578" stroke-width="1.2" marker-end="url(#kfa)"/>';
  const step = (y, t) => '<text x="0" y="' + (y + 33) + '" font-size="12" fill="#8a8578">' + t + '</text>';
  return '<div class="mflow"><svg viewBox="0 0 680 560" role="img" aria-label="Two-brand KOM set-up: two services ticked Includes visits go on one quotation; the KOMs tab shows one column per brand; each brand gets its own Deliverables row."><defs><marker id="kfa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M2 1L8 5L2 9" fill="none" stroke="#8a8578" stroke-width="1.5"/></marker></defs>' +
    step(20, '1 · Service catalogue') + box(130, 20, 230, 'SkinLab KOMs Campaign', 'Includes visits ticked', 'r') + box(420, 20, 230, 'TrichoLab KOMs Campaign', 'Includes visits ticked', 't') +
    ar(245, 76, 360, 124) + ar(535, 76, 430, 124) +
    step(128, '2 · Quotation') + box(230, 128, 320, 'One project quotation', 'Both services added, accepted', 'g') +
    ar(390, 184, 390, 232) +
    step(236, '3 · KOMs tab') + box(130, 236, 520, 'KOMs tab appears by itself', 'One brand per ticked service · shared shortlist', 'g') +
    ar(245, 292, 245, 340) + ar(535, 292, 535, 340) +
    step(344, '4 · Campaign rules') + box(130, 344, 230, 'SkinLab column', 'Own visits, reels, rules', 'r') + box(420, 344, 230, 'TrichoLab column', 'Own visits, reels, rules', 't') +
    ar(245, 400, 245, 448) + ar(535, 400, 535, 448) +
    step(452, '5 · Deliverables') + box(130, 452, 230, 'Deliverables row', 'X of 13 reels posted', 'r') + box(420, 452, 230, 'Deliverables row', 'X of 13 reels posted', 't') +
    '</svg></div>';
}
function manualHtml(md) {
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let out = '', list = '', rows = [];
  const flush = () => { if (list) { out += '</' + list + '>'; list = ''; } if (rows.length) { out += '<div class="mtable"><table><thead><tr>' + rows[0].map(c => '<th>' + inl(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.slice(1).map(r => '<tr>' + r.map(c => '<td>' + inl(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'; rows = []; } };
  md.split('\n').forEach(l => {
    if (l.trim() === '[[kom-flow]]') { flush(); out += komFlowSvg(); return; }
    if (/^\|/.test(l)) { if (list) flush(); rows.push(l.replace(/^\||\|$/g, '').split('|').map(s => s.trim())); return; }
    const b = l.match(/^- (.*)/), n = l.match(/^\d+\. (.*)/), k = b ? 'ul' : n ? 'ol' : '';
    if (rows.length || (list && list !== k)) flush();
    if (k) { if (!list) { out += '<' + k + '>'; list = k; } out += '<li>' + inl((b || n)[1]) + '</li>'; } else if (l.trim()) out += '<p>' + inl(l) + '</p>';
  });
  flush(); return out;
}
/* ---------- Help: short how-to answers, written for each role ---------- */
const HELP = {
  client: [
    ['Live streams and visits', [
      ['What do I do for each live stream?', 'Open the session and type the promotion for it. After the live stream, upload a screenshot of the sales within 7 days, so we can work out the commission. Your session invoice follows 7 days after the live stream.'],
      ['None of the visit times work for us. What do I do?', 'Under KOMs or on your calendar, tap Suggest another time and choose a date, a time and the outlet. We will check it with the KOM, or offer other times.'],
      ['How do I choose our KOMs?', 'Open KOMs. Your shortlist shows each KOM with her Instagram and TikTok. Tap Choose on the ones you would like, up to the number in your package. To swap one, unselect her first. Once her visits are booked, ask us instead.'],
      ['Can I add our own number for a KOM?', 'Yes, if it helps your team. Open KOMs, open the KOM and tap Add your reference, for example her customer number with you. It is optional, and only your company and Gioia see it.'],
      ['How do I review a reel?', 'When a KOM sends her draft, it shows at the top of KOMs, and we email you. Open the KOM and choose the brand: the reel is under Content. Watch it, then Approve (you can add a comment), or Ask for changes and say what to change. Each reel includes 2 rounds of changes; the last one is labelled Ask for final changes. After that, Ask a question still works, or talk to Gioia.'],
      ['Can I ask about a draft without using a round of changes?', 'Yes. Tap Ask a question on the reel. It does not use a round, the reel stays with you, and Gioia answers on the reel and by email.'],
      ['What does "Needs your attention" mean?', 'When you open a KOM and choose a brand, the top of the page lists anything waiting for you, such as a visit time to confirm or a draft to review. Each appointment and reel also shows its steps, so you can see who is doing what next.'],
      ['Can a colleague sign in too?', 'Yes. Tell us their Google email and we will add them. They get their own login and see the same projects.']
    ]],
    ['Getting started', [
      ['What do I see before my first payment?', 'Your proposal, with the services, the month-by-month investment and the Terms and Conditions. Accept it, ask for changes, or decline. Once you accept, your full portal opens, with your deliverables, tasks, files and invoices.'],
      ['Where is the proposal I accepted?', 'Open the Proposal tab. It shows what you accepted, when it was signed, and the Terms and Conditions you agreed to. Click View quotation to see the document, then Print or save as PDF.'],
      ['How do I replay the tour?', 'Click your initials at the top right, then Show me around.']
    ]],
    ['Deliverables and tasks', [
      ['A visit says SkinLab or TrichoLab. What does that mean?', 'The KOM is free at those times for either brand. Tap Confirm, fill in the treatment and choose your brand. The visit becomes your brand\'s, and the other brand no longer sees it.'],
      ['What do I fill in when I confirm a KOM visit?', 'The treatment or service the KOM will receive at that visit, for example a Hydrafacial or a scalp treatment. Different KOMs can have different treatments, so we ask each time.'],
      ['Why do I only see one brand?', 'If your team splits the brands (for example SkinLab and TrichoLab), you start on the brand you look after, and you get its emails. Use the brand buttons at the top of Tasks or Overview to see the other brand, or All to see everything. Another person\'s task shows For (her name); you can still act on it if she is away, and it is recorded as done for her.'],
      ['Where do I see the people who signed up from our ads?', 'On your Reports page, under Leads from ads, month by month. Tap a phone number to open WhatsApp with them, or an email address to write to them. Use Status to keep track: Contacted and Followed up ask when, and remind you to follow up if there is no reply; Booked appt puts the appointment on your Calendar; Met Client keeps the meeting notes; Closed deal asks how much was closed. The note button shows each lead\'s activity and notes. We also remind you by email about any new lead not contacted within 48 hours. While any lead is still New, your Overview shows how many, with Open leads to go straight to them.'],
      ['Where is my monthly report?', 'Under Reports. If you have more than one, switch between them at the top: Advertising opens first, then Social Media (and Live Stream or KOMs when you have them). Social Media shows your views, likes, comments, shares and saves, and how each post did on Instagram and Facebook (with its cover). Advertising shows what was spent, the leads it brought in, and what they turned into: booked appointments, closed deals and the return on ad spend. The Comparison Report (tap it to open) puts the last 6 months side by side, with bar charts, with arrows for what went up or down, and each total shows the change from the month before. Tap a month at the top to open its full report. We email you when a new month is ready.'],
      ['What are deliverables?', 'Your work, grouped by service, with one set for every month. Choose a service to see its months and the tasks in each.'],
      ['How do I approve work?', 'Anything waiting for you shows on your Overview, with a count beside it. Open the task, look through the attached files, then click Approve, or Request changes with a comment saying what to change.'],
      ['What do the task statuses mean?', 'My task: we need something from you, such as a draft, login details or a review. Ready for approval: the work is done and waiting for you to approve it or ask for changes. Not started and In progress: Gioia is on it, nothing needed from you. Completed: all done.'],
      ['How many rounds of changes do I get?', 'Each piece of work includes 2 rounds of minor revisions, as set out in the Terms. The task shows which round it is on. New concepts or changes to scope are quoted separately.'],
      ['Some tasks are for me to do. What do I do?', 'Tasks such as sending logins, photos or product details are yours. Upload the files or add a comment on the task, then click Mark as sent to the team.'],
      ['How do I ask the team a question?', 'Comment on the task it is about, so the right person sees it with the work. You can also reply to any email we send you.']
    ]],
    ['Invoices and payments', [
      ['How do I pay an invoice?', 'Open Invoices and click View invoice. It shows our bank details and a PayNow QR code. Once we receive your payment, we mark the invoice as paid.'],
      ['How does the deposit work?', 'If your proposal includes a deposit, it shows on the Invoices tab. Depending on your proposal, it is either taken off your first invoice, or held as a security deposit and used or refunded as set out in your agreement.'],
      ['What happens when my contract ends?', 'We may send you a renewal proposal. A Renewal proposal tab appears, where you can accept it, ask for changes or decline. When you accept, the new months are added to the same deliverables.']
    ]],
    ['Your account', [
      ['Where are my files?', 'The Files tab has everything shared between you and Gioia, sorted into folders.'],
      ['Will you remind me about things?', 'Yes, gently. If something has waited for you for 3 days, or an invoice is due in 3 days or today, we send one email and a note in the bell.'],
      ['How do I change my details or emails?', 'Open My details to update your company, contact and phone number, and to choose which emails you get.']
    ]]
  ],
  team: [
    ['Your day', [
      ['Where do I start each day?', 'My tasks shows everything assigned to you, with due dates. Switch to Everyone to see all the tasks on your projects, and use Filters to narrow by client, assignee or status.'],
      ['How do I replay the tours?', 'Click your initials at the top right, then Show me around. Fees & payouts has its own How billing works button.'],
      ['How do I control my emails?', 'Click your initials at the top right and tick or untick Email me about my work.'],
      ['Will I get reminders?', 'Yes. Each morning after 9am, if you have tasks due tomorrow or overdue, you get one email and a note in the bell listing them.']
    ]],
    ['Tasks', [
      ['How does a task move along?', 'Change the status with the pill at the top of the task. For work the client approves: click Submit for client review, the client approves or asks for changes, then click Mark as completed.'],
      ['What are steps?', 'Some work passes back and forth, such as draft, client review, edit and post. Those tasks have steps, and the current step shows who it is with. When you finish your step, it moves on to the next person, or to the client.'],
      ['Can I reuse a list of steps?', 'Yes. The Templates page has saved step lists and preparation task lists. Open a task, click Add steps and pick a template, or save your own.'],
      ['How do I leave a note only the team sees?', 'When you comment, tick Team only. The client won\'t see it.'],
      ['Where do files go?', 'Attach them on the task. They are saved in the project\'s Google Drive folder, and the client sees them on that task.'],
      ['What happens if a task is reassigned?', 'You get an email when a task is given to you or moved to someone else. The fee moves with the task if Gioia chooses.']
    ]],
    ['Fees and getting paid', [
      ['When is a fee earned?', 'A per-task fee is earned when that task or step is marked done. A monthly sum is earned per completed task, when all your tasks that month are done, or when the client pays that month\'s invoice, as noted on each fee.'],
      ['How do I bill Gioia?', '1. On Fees & payouts, add your payment details (bank account and PayNow). 2. When fees are ready to bill, click Create invoice and tick the fees to include. 3. Preview the invoice and Send to Gioia, or upload your own invoice instead. You can bill at the end of each month or any time.'],
      ['How do I claim back an expense I paid?', 'Send Gioia the receipt. Once an admin records the expense with you as Paid by, it shows under Your fees in Fees & payouts as an Expense claim. Tick it in Create invoice, on its own or with your fees, and it is marked paid back when Gioia pays that invoice.'],
      ['Can I use my own invoice?', 'Yes. When you create the invoice, choose Upload my own invoice and attach a PDF or photo. Use the same invoice number and total as in the form.'],
      ['How do I know I have been paid?', 'You get an email when your invoice is marked paid, and the payment is listed under Payments to you.']
    ]]
  ],
  vendor: [
    ['Your work', [
      ['Where do I start?', 'My tasks shows the tasks Gioia has assigned to you, with due dates. Open a task to update its status, upload files or comment.'],
      ['How do I hand in work?', 'Attach the files on the task and add a comment if needed. Then use the main button at the bottom of the task to move it on, for example Mark as completed or finish your step.'],
      ['How do I control my emails?', 'Click your initials at the top right and tick or untick Email me about my work.']
    ]],
    ['Fees and getting paid', [
      ['When can I bill a fee?', 'A fee can be billed once its task or step is marked done. Fees & payouts shows what is ready to bill.'],
      ['How do I bill Gioia?', '1. On Fees & payouts, add your payment details (bank account and PayNow), or skip this if you upload your own invoice. 2. Click Create invoice and tick the fees to include. 3. Preview the portal\'s invoice and Send to Gioia, or choose Upload my own invoice and attach your PDF.'],
      ['How do I know I have been paid?', 'You get an email when your invoice is marked paid, and the payment is listed under Payments to you.']
    ]]
  ],
  admin: [
    ['Setting up a new client', [
      ['What are the steps for a new client?', '1. New project: add the company and the client\'s Google email. 2. Build the quotation from the Service catalogue, with the months, discounts and any deposit. 3. Send the proposal: the client reads it, agrees to the Terms and accepts in the portal. If they signed on paper, mark it accepted and use Record the signed copy. 4. Email the portal invite. 5. When the first invoice or deposit is paid, use Mark as paid, then Start preparation and apply a preparation template.'],
      ['Where do I set the Terms and Conditions?', 'In Settings. Every proposal shows them, and each client keeps a copy of the version they accepted.'],
      ['How do deposits work?', 'Set the deposit on the quotation: a percentage, a fixed amount, or a number of months of fees. It is either taken off the first invoice, or held as a security deposit that you use against an invoice or refund from the deposit card.']
    ]],
    ['Funds', [
      ['How do I start tracking a bank account?', 'On Funds, click Set it under the account and enter the bank balance and the date it is from. Records dated before that day are already in the balance, so they are listed but not counted.'],
      ['How do I record GIOIA giving money to The Babies Cue?', 'Click Transfer funds, choose GIOIA as From and The Babies Cue as To, enter the amount and date, and attach the transfer confirmation if you have one. It takes the amount from GIOIA and adds it to The Babies Cue, and shows in both accounts.'],
      ['How do I attach a receipt to an expense?', 'In Add expense (or Edit on an existing one), click Add attachment and choose one or more PDFs, photos or screenshots. Each can be viewed, downloaded or removed later.'],
      ['Are the Funds expenses the same as the business expenses in Accounts?', 'Yes, one list. An expense added on Funds also shows under General business expenses in Accounts, and the other way round.'],
      ['How do I send the year-end records to the accountant?', 'On Funds, click Export, pick the account (or all three) and the dates. The Excel file has a summary per account and every transaction with its attachments listed.']
    ]],
    ['Paying the team', [
      ['How do team invoices reach me?', 'Team members and vendors bill Gioia from Fees & payouts. Their invoices arrive under Accounts, in Invoices from the team, and you get an email. The number beside Accounts in the menu shows how many are waiting.'],
      ['How do I pay a team invoice?', 'Open it with View. After paying them outside the app, click Record payment and enter the payment date. Its invoice number, date and file are recorded for you.'], ['A vendor sent me their invoice by email. How do I record it?', 'Under Accounts → Team & vendor fees, click Add an invoice you received. Choose the person, tick the fees it covers, enter their invoice number and date, and upload the PDF or photo they sent. It then sits under Invoices from the team; pay them outside the app and click Record payment. Their fee must be earned (its work done) before it can go on an invoice.'],
      ['Can I still pay someone without an invoice?', 'Yes. Under Team payments, Record a payment pays what is owing. Fees already on an invoice they sent are left out, so nothing is paid twice.']
    ]],
    ['Live streams and KOM visits', [
      ['How do I set up live stream sessions for a client?', 'In the Service catalogue, use the Live stream sessions template (one service per brand works well): tick Live stream sessions, check the hourly rate and commission, and list one task per session. Add it to the quotation with the Media brief service. When the quotation is accepted, each session task opens with its session card.'],
      ['How is a session billed?', 'After the live stream, the client uploads a screenshot of the sales. Enter the hours and sales on the session: the client invoice (hourly rate + commission, no GST) is made and dated 7 days after the session, and the streamer fee (their own rate + the same commission) becomes owing. Choose when session invoices are due on the session card.'],
      ['How do I send the streamer the details?', 'Click Message streamer on the session. It opens WhatsApp with the date, times, venue, promotion, brief link and pay written out. Save their phone number under Details on the Team page, with their role set to Live streamer.'],
      ['How do I invoice someone who is not a client?', 'Accounts → Invoices → Quick invoice. Fill in who it is to and what it is for; choose a project if it belongs to one. It is numbered QI-001 onwards and appears with your other invoices; one-offs show under One-off invoices in the P&L.'],
      ['Can two people at a client sign in?', 'Yes. On the client\'s Overview, under More people who can sign in, add each person\'s Google email, then send them the invite.'],
      ['Can each person at a client see only her own brand?', 'Yes. On the client\'s Overview, under Brands, list the brands and tick who looks after each. Each person starts on her brand and gets its emails; she can switch to the other brand or All. Choose who gets proposals, invoices and payments in the same card.'],
      ['What if the client cannot make any of the visit times?', 'They tap Suggest another time. It shows on the visit in the KOMs tab and at the top of your calendar. Ask the KOM with the WhatsApp button, then confirm it or offer other times.'],
      ['How do I set up a KOM campaign for two brands?', 'Make one project per brand, each with a service ticked Includes visits. On the first, open KOMs → Campaign rules and set the number of KOMs. On the second, choose Use the shortlist of the first. Add KOMs from the directory to the first one\'s shortlist.'],
      ['Where do the KOM WhatsApp messages come from?', 'Each visit step has its own message, built from the visit and the Campaign rules: date, time, outlet, treatment, onsite manager, what to shoot, the media brief and the posting rules. Save the KOM\'s phone number in the KOM directory and WhatsApp opens with it ready to send. With no number, the message is copied for you to paste.'],
      ['How do the leads from a client\'s ads get into the portal?', 'On their Reports page, an admin clicks Link leads sheet, shares the leads Google Sheet (Viewer) with the account shown there and pastes the link. The portal reads it every 5 minutes; the client and admins see the list, the team does not.'],
      ['How many visits does each KOM get?', 'Each brand sets it in Campaign rules (Visits per KOM), with a tick for "On-site manager on her first visit only". Her card shows how many she has used. Past the package, only an admin can book an extra visit, after a warning.'],
      ['Some KOMs only do one brand. How do I show that?', 'On her card, open the KOM fee button for the brand she is not doing and tick "She is not doing a reel for …". Set how many reels each brand includes in Campaign rules, so Reels posted shows, for example, 6 of 26.'],
      ['Can the KOM get a calendar invite?', 'Yes. After the client confirms a time, confirm which team member is the on-site manager; the invite then goes to the KOM, the on-site manager, the client and projects@gioia.asia, and updates itself if the visit changes or is cancelled. The KOM needs an email in the KOM directory; Send calendar invite on the visit sends it again.'],
      ['How are on-site managers paid for KOM visits?', 'On each visit, choose the on-site manager and enter the on-site manager fee. When the visit is marked done, the fee goes into Fees & payouts under that person. Each visit pays its own fee, so two treatments on the same day pay two fees.'],
      ['How do I stop working with a KOM?', 'In KOMs, open her and use Blacklist her, with the reason. She stays in the directory with a red Blacklisted tag but can no longer be added to a shortlist. Only admins see the blacklist.'],
      ['Who does each step of a KOM visit or reel?', 'KOMs tab → Steps and people sets the starting steps and the person for each. To change one appointment or reel only, open it and use Edit steps. Each person sees their current steps on My tasks and in Needs attention.'],
      ['How do I track content other than the reel?', 'Open the KOM, choose the brand, and use + Content under Content, for example "TikTok video". It gets the campaign\'s content steps, its own draft and published links, and you can change its steps.'],
      ['How do I record something the client told us on WhatsApp?', 'Use the button on the step, such as Confirm for the client or Approve for the client, or Record for (name) on steps you added. It shows "Recorded by (you) for (client)", so it is clear the client did not click it themselves.'],
      ['How are paid KOMs paid?', 'Enter the KOM fee on her visit (or use the KOM fee button on her card). When you add her post link, the fee goes into Fees & payouts under her name, dated the month she posted. Pay it as you would any fee.']
    ]],
    ['Renewals', [
      ['What does the client see when I prepare a renewal?', 'Nothing until you send it. Save draft keeps it private. Send to client emails them and adds a Renewal proposal tab, where they can accept, ask for changes or decline. Extend directly adds the months without asking.']
    ]]
  ]
};
function helpSections() {
  if (S.role === 'client') return HELP.client.filter(([h]) => h !== 'Live streams and visits' || S.clients.some(c => c.hasVisits || komOn(c) || c.tasks.some(t => t.live)));
  if (vendorMe()) return HELP.vendor;
  return isAdmin() ? HELP.admin.concat(HELP.team.map(([h, qs]) => ['For your team: ' + h.toLowerCase(), qs])) : HELP.team;
}
function helpPage() {
  const tours = S.role === 'client' ? [['tour-start', 'Replay the portal tour']] : isAdmin() ? [] : [['tour-start', 'Replay the tour'], ['tour-pay-go', 'How billing works']];
  return '<div><h1>Help</h1><p class="muted" style="margin:4px 0 0">Short answers to common questions. Type a word to find one.</p></div>' +
    '<div class="row" style="gap:10px"><div class="search" style="flex:1;max-width:520px">' + I('search', 'sm') + '<input id="help-q" placeholder="Search help, e.g. invoice, approve, locked" autocomplete="off"></div>' + tours.map(([a, l]) => btn(I('help', 'sm') + l, a, {}, 'quiet')).join('') + '</div>' +
    a2hsHtml() +
    (S.role === 'client' ? '' : '<section class="stack helpsec" style="gap:8px"><h3 style="margin:0">Manual: how things work</h3>' + (isAdmin() ? MANUAL.admin : MANUAL.team).map(([h, md], i) => '<details class="card faq manual"' + (i === 0 ? ' open' : '') + '><summary>' + esc(h) + '</summary><div class="mbody">' + manualHtml(md) + '</div></details>').join('') + '</section><h3 style="margin:8px 0 0">Questions</h3>') +
    helpSections().map(([h, qs]) => '<section class="stack helpsec" style="gap:8px"><h3 style="margin:0">' + esc(h) + '</h3>' + qs.map(([q, a]) => '<details class="card faq"><summary>' + esc(q) + '</summary><p>' + esc(a).replace(/(^|\s)(\d)\. /g, '$1<br><b>$2.</b> ').replace(/^<br>/, '') + '</p></details>').join('') + '</section>').join('') +
    '<p class="muted small" id="help-none" hidden>Nothing matches that. Try another word, or ' + (S.role === 'client' ? 'comment on a task or reply to any email from us.' : 'ask in the comments on the task.') + '</p>' +
    '<div class="card row" style="gap:12px;flex-wrap:nowrap">' + I('chat') + '<span class="small">' + (S.role === 'client' ? 'Still stuck? Comment on the task it is about, or reply to any email from Gioia, and we will help.' : 'Still stuck? Ask in the comments on the task, or message Gioia.') + '</span></div>';
}
/* ---------- invoices team members and vendors send to Gioia ---------- */
const BILLST = { submitted: ['info', 'Sent to Gioia'], approved: ['info', 'Sent to Gioia'], queried: ['info', 'Sent to Gioia'], paid: ['ok', 'Paid'], withdrawn: ['lock', 'Withdrawn'] };
const billOpenAmt = id => (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).reduce((a, b) => a + b.lines.filter(l => l.feeId === id).reduce((x, l) => x + l.amount, 0), 0);
// the months an invoice's fees belong to, so a November invoice sent in December still says November
const billPeriod = b => L.periodName((b.lines || []).map(l => { if (l.mk) return l.mk; const f = S.fees.find(z => z.id === l.feeId); return f ? L.feeMonth(cAll().find(c => c.id === f.cid), f) : ''; })) || b.period || '';
const feesPeriod = ids => L.periodName(ids.map(id => { const f = S.fees.find(z => z.id === id); return f ? L.feeMonth(cAll().find(c => c.id === f.cid), f) : ''; }));
const billLeft = f => Math.max(0, fx(f).owed - billOpenAmt(f.id));
const billsWaiting = () => (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).length;
const hasBank = b => !!(b && ((b.bankName && b.accNo && b.accName) || b.paynow));
const billPill = b => '<span class="pill ' + BILLST[b.status][0] + '">' + BILLST[b.status][1] + (b.status === 'paid' && b.paidOn ? ' · ' + dshort(b.paidOn) : '') + '</span>';
/* square-crop and shrink a photo in the browser so only a small image is stored */
function shrinkPhoto(file) {
  // read the file as a data: address (blob: addresses are blocked by the site's security rules)
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = () => rej(new Error('unreadable')); fr.onload = () => { const img = new Image(); img.onload = () => { const n = Math.min(img.width, img.height), cv = document.createElement('canvas'); cv.width = cv.height = 192; const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 192, 192); g.drawImage(img, (img.width - n) / 2, (img.height - n) / 2, n, n, 0, 0, 192, 192); res(cv.toDataURL('image/jpeg', 0.85)); }; img.onerror = () => rej(new Error('bad image')); img.src = fr.result; }; fr.readAsDataURL(file); });
}
/* fit a logo inside 240px, keeping its shape and any transparent background */
function shrinkLogo(file) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = () => rej(new Error('unreadable')); fr.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 240 / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h); let d = cv.toDataURL('image/png'); if (d.length > 150000) { const g = cv.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); d = cv.toDataURL('image/jpeg', 0.88); } res(d); }; img.onerror = () => rej(new Error('bad image')); img.src = fr.result; }; fr.readAsDataURL(file); });
}
let BILLFILE = null; // the member's own invoice file, kept while the invoice form is open
function billDraft() {
  const M = S.modal || {}, g = id => document.getElementById(id);
  const who = M.for || S.me, ids = document.querySelector('[data-billfee]') ? [...document.querySelectorAll('[data-billfee]')].filter(e => e.checked).map(e => e.dataset.billfee) : (M.ids || S.fees.filter(f => f.member === who && billLeft(f) > 0).map(f => f.id));
  return { kind: 'billnew', pick: !!M.pick, for: M.for || '', own: !!M.own || !!M.for, ids, no: g('bn-no') ? g('bn-no').value.trim() : M.no, date: g('bn-date') ? g('bn-date').value : M.date, period: g('bn-period') ? g('bn-period').value.trim() : M.period, note: g('bn-note') ? g('bn-note').value.trim() : M.note };
}
function nextBillNo() {
  const me = member(S.me) || { name: 'ME' }, ini = me.name.split(/\s+/).map(w => w[0] || '').join('').toUpperCase().slice(0, 3) || 'INV', d = new Date(), ym = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
  const used = (S.bills || []).filter(b => b.member === S.me).map(b => b.no.toLowerCase()); let n = 1; while (used.includes((ini + '-' + ym + '-' + n).toLowerCase())) n++;
  return ini + '-' + ym + '-' + n;
}
function billTable(list, admin) {
  if (!list.length) return '<p class="muted small" style="margin:0">' + (admin ? 'No invoices from the team yet.' : 'You have not sent Gioia an invoice yet.') + '</p>';
  const st = b => admin && b.status !== 'paid' ? '' : billPill(b);
  const act = b => btn('View', 'bill-view', { id: b.id }, 'quiet') + (admin ? (['submitted', 'approved', 'queried'].includes(b.status) ? btn('Record payment', 'bill-pay-open', { id: b.id }) : '') : (['submitted', 'approved', 'queried'].includes(b.status) ? btn('Withdraw', 'bill-withdraw', { id: b.id }, 'quiet') : ''));
  return '<div class="card scroll" style="padding:4px 8px"><table class="tbl billtbl"><thead><tr>' + (admin ? '<th>From</th>' : '') + '<th>Invoice</th><th>Period</th><th class="right">Amount</th><th>Status</th><th></th></tr></thead><tbody>' + list.map(b => { const m = member(b.member);
    return '<tr>' + (admin ? '<td><span class="row" style="gap:8px;flex-wrap:nowrap">' + avatar(b.member) + '<span>' + esc(m ? m.name : b.from.name) + (m && isVendor(m) ? ' <span class="chip">Vendor</span>' : '') + '</span></span></td>' : '') + '<td><b>' + esc(b.no) + '</b><br><span class="small muted">' + dshort(b.date) + (b.file ? ' · ' + I('doc', 'sm') + 'own file' : '') + '</span></td><td class="small">' + esc(billPeriod(b) || '—') + '<br><span class="muted">' + b.lines.length + ' fee' + (b.lines.length === 1 ? '' : 's') + '</span></td><td class="right num bamt"><b>' + sm(b.total) + '</b></td><td class="bst">' + (st(b) || '<span class="small muted">To pay</span>') + '</td><td class="right bact"><div class="row" style="gap:6px;justify-content:flex-end;flex-wrap:nowrap"><b class="num mamt">' + sm(b.total) + '</b>' + (st(b) ? '<span class="mst">' + st(b) + '</span>' : '') + act(b) + '</div></td></tr>'; }).join('') + '</tbody></table></div>';
}
function bankSummary(b) {
  if (!hasBank(b)) return '<p class="small muted" style="margin:0">Not added yet. Gioia needs these on your invoice to pay you.</p>';
  const rows = [['Name on invoice', b.name], ['Company', b.company], ['Bank', b.bankName], ['Account name', b.accName], ['Account number', b.accNo], ['PayNow name', b.paynowName], ['PayNow number or UEN', b.paynow]].filter(r => r[1]);
  return '<table class="paytbl">' + rows.map(([l, v]) => '<tr><td class="muted">' + l + '</td><td><b>' + esc(v) + '</b></td></tr>').join('') + '</table>';
}
function billDoc(b) {
  const B = S.brand, bk = b.bank || {}, fr = b.from || {};
  const pay = [['Bank', bk.bankName], ['Account name', bk.accName], ['Account number', bk.accNo], ['PayNow name', bk.paynowName], ['PayNow number / UEN', bk.paynow]].filter(r => r[1]);
  return '<div class="scroll"><div class="doc billdoc"><div class="row between" style="align-items:flex-start"><div><div class="co" style="text-align:left;margin:0">' + esc(fr.company || fr.name) + '</div>' + (fr.company ? '<div>' + esc(fr.name) + '</div>' : '') + (fr.address ? '<div class="small">' + esc(fr.address).replace(/\n/g, '<br>') + '</div>' : '') + (fr.email ? '<div class="small">' + esc(fr.email) + '</div>' : '') + '</div><div class="right"><div class="lab2" style="font-size:20px;letter-spacing:.2em">INVOICE</div><span class="lab2">Invoice no:</span> <b>' + esc(b.no) + '</b><br><span class="lab2">Date:</span> ' + esc(dFmt(b.date)) + (billPeriod(b) ? '<br><span class="lab2">Period:</span> ' + esc(billPeriod(b)) : '') + '</div></div>' +
    '<div style="margin:18px 0 6px"><div class="lab2">Bill to:</div>' + esc(B.company || 'GIOIA PRIVATE LIMITED') + '<br>' + esc(B.address || '').replace(/\n/g, '<br>') + '</div>' +
    // lines grouped by client and project; each shows what the fee is for, and the fee's note when there is one
    (() => { const fee = l => S.fees.find(f => f.id === l.feeId), grp = {}; b.lines.forEach(l => { const f = fee(l), w = f ? feeWhere(f) : null, k = l.client !== undefined ? [l.client, l.project].filter(Boolean).join(' · ') : w && w.c ? w.c.company + ' · ' + pname(w.c) : ''; (grp[k] = grp[k] || []).push(Object.assign({ itemT: l.item || (w ? w.label + (f.kind === 'month' && f.m && w.c ? ' · ' + mName(w.c, f.m) : f.kind === 'task' && w.t && w.t.m && w.c ? ' · ' + mName(w.c, w.t.m) : '') : l.label), noteT: l.note !== undefined ? l.note : f ? f.note || '' : '' }, l)); });
      return '<table class="bltbl"><thead><tr><th>Description</th><th class="right">Amount</th></tr></thead><tbody>' + Object.keys(grp).map(k => (k ? '<tr class="blgrp"><td colspan="2">' + esc(k) + '</td></tr>' : '') + grp[k].map(l => '<tr><td><b>' + esc(l.itemT || 'Fee') + '</b>' + (l.noteT ? '<div class="blnote">' + esc(l.noteT) + '</div>' : '') + '</td><td class="right num">' + money(l.amount) + '</td></tr>').join('')).join('') + '</tbody></table>'; })() +
    '<div class="dbar"><span>Total due</span><span>' + money(b.total) + '</span></div>' + (b.status === 'paid' && b.paidOn ? paidStamp(b.paidOn, ((S.payouts || []).find(z => z.id === b.payoutId) || {}).note) : '') + (b.note ? '<div class="dnote2"><b>Note</b><br>' + esc(b.note).replace(/\n/g, '<br>') + '</div>' : '') +
    (pay.length ? '<div class="paybox"><div><div class="lab2" style="text-decoration:underline;margin-bottom:6px">Payment details</div><table class="paytbl">' + pay.map(([l, v]) => '<tr><td>' + l + ':</td><td><b>' + esc(v) + '</b></td></tr>').join('') + '</table></div></div>' : '') + '</div></div>';
}
function earningsPage() {
  const mine = S.fees.filter(f => f.member === S.me), owed = mine.reduce((a, f) => a + fx(f).owed, 0), up = mine.reduce((a, f) => a + Math.max(0, f.amount - fx(f).earned), 0), paid = S.payouts.filter(p => p.member === S.me).reduce((a, p) => a + p.total, 0);
  const ready = mine.reduce((a, f) => a + billLeft(f), 0), bills = (S.bills || []).filter(b => b.member === S.me && b.status !== 'withdrawn').sort((a, b) => b.at.localeCompare(a.at)), bk = S.myBank, d = new Date().getDate(), monthEnd = d >= 25 || d <= 5;
  const intro = vendorMe() ? 'What Gioia has agreed to pay you for each task, what you can bill now, and payments made. A fee can be billed once that task or step is marked done.' : 'You earn each fee as the work is completed. Per-task fees are earned when that task or step is done; a monthly sum is earned per completed task, once all your tasks that month are done, or when the client pays that month\'s invoice, as noted on each fee.';
  const billCard = ready > 0 ? '<div class="card row between prepcard" id="fp-bill"><span class="row" style="gap:12px;flex-wrap:nowrap">' + I('doc') + '<span><b>' + sm(ready) + ' is ready to bill</b><br><span class="small muted">' + (monthEnd ? 'It\'s the end of the month: a good time to send Gioia your invoice. ' : 'Send your invoice whenever suits you, for example at the end of each month. ') + (hasBank(bk) ? 'The portal can make the invoice for you with your payment details on it, or you can upload your own.' : D.uploads ? 'Upload your own invoice, or add your payment details below and the portal makes one for you.' : 'Add your payment details first, so they appear on the invoice.') + '</span></span></span>' + (hasBank(bk) || D.uploads ? btn(I('doc', 'sm') + 'Create invoice', 'bill-new') : btn('Add payment details', 'bank-open')) + '</div>' : '';
  return '<div class="row between" style="align-items:flex-start"><div><h1>Fees &amp; payouts</h1><p class="muted" style="margin:4px 0 0">' + intro + '</p></div>' + btn(I('help', 'sm') + 'How billing works', 'tour-pay', {}, 'quiet') + '</div><div class="grid g3" id="fp-tiles">' + ktile('hourglass', 'g', 'Owing to you', owed) + ktile('cal', 'g', 'Not earned yet', up) + ktile('coins', 'o', 'Paid to you', paid) + '</div>' + billCard +
    '<div class="row between"><h3 style="margin:0">Your invoices to Gioia</h3>' + (ready > 0 && hasBank(bk) ? '' : '<span class="small muted"' + (ready > 0 ? '>' : ' id="fp-howto">Nothing to bill right now.') + '</span>') + '</div><div id="fp-invoices">' + billTable(bills, false) + '</div>' +
    '<div class="card stack" style="max-width:560px" id="fp-bank"><div class="row between"><h3 style="margin:0">Your payment details</h3>' + btn(hasBank(bk) ? 'Edit' : 'Add', 'bank-open', {}, 'ghost') + '</div>' + bankSummary(bk) + '<p class="small muted" style="margin:0">These stay private between you and Gioia.</p></div>' +
    '<h3 style="margin:0" id="fp-fees">Your fees</h3>' + feeTable(mine, 'mine') + '<h3 style="margin:0">Payments to you</h3>' + payoutTable(S.payouts.filter(p => p.member === S.me), false);
}
function wsFeesPanel(c, s, m) {
  if (S.role === 'client') return '';
  const tids = wsTasks(c, s.id, m).map(t => t.id), mine = f => isAdmin() || f.member === S.me;
  const list = S.fees.filter(f => f.cid === c.id && mine(f) && ((f.kind === 'month' && f.svc === s.id && (s.billing !== 'monthly' || s.adhoc || f.m === m)) || (f.kind === 'task' && tids.includes(f.taskId))));
  const row = f => { const mm = member(f.member), w = feeWhere(f); return '<button class="feerow" data-a="' + (isAdmin() ? 'fee-edit' : 'fee-view') + '" data-id="' + f.id + '">' + avatar(f.member) + '<span style="flex:1;text-align:left">' + esc(mm ? mm.name : 'Removed') + '<br><span class="small muted">' + esc(f.kind === 'task' ? w.label + (w.step ? ' · ' + w.step : '') : (f.reimb ? (f.exp ? 'Expense claim' : 'Card claim') : KIND[f.kind]) + (f.rule === 'all' ? ', all tasks' : ', per task')) + '</span></span><b class="num">' + sm(f.amount) + '</b>' + feePill(f) + '</button>'; };
  if (!isAdmin()) return list.length ? '<aside class="card stack"><h2 class="row" style="gap:8px">' + I('coins') + 'Your fees here</h2>' + list.map(row).join('') + '</aside>' : '';
  return '<aside class="card stack"><div class="row between"><h2 class="row" style="gap:8px">' + I('coins') + 'Team fees</h2><span class="small muted">Admins only</span></div>' + (list.map(row).join('') || '<p class="small muted" style="margin:0">No fees assigned' + (s.billing === 'monthly' && !s.adhoc ? ' for ' + mName(c, m) : '') + '.</p>') + btn(I('plus', 'sm') + 'Assign a fee', 'fee-new', { cid: c.id, svc: freeWs(s) ? '' : s.id, m: m || 1, kind: freeWs(s) ? 'task' : 'month' }, 'ghost block') + '</aside>';
}
function feeDrawer() {
  const d = S.drawer.draft, c = cAll().find(x => x.id === d.cid), kind = d.kind || 'month';
  const svcs = c ? wsList(c).filter(x => !freeWs(x)) : [], s = c && kind === 'month' && svcs.find(x => x.id === d.svc), monthly = kind === 'month' && (!s || (s.billing === 'monthly' && !s.adhoc));
  const t = c && kind === 'task' && c.tasks.find(x => x.id === d.taskId), base = s ? feeBase(c, s) : 0, amt = kind === 'month' && d.type === 'pct' && s ? Math.round(base * (+d.pct || 0) / 100) : +d.amount || 0;
  const k = !d.isNew ? fx(d) : null;
  const fb = c && (kind === 'task' && t ? L.svcBudget(c, S.fees, t.svc, t.m, d.id) : kind === 'month' && s ? L.svcBudget(c, S.fees, s.id, monthly ? +d.m : (s.adhoc || freeWs(s) ? 0 : 1), d.id) : null);
  const taskOpts = c ? wsList(c).map(w => { const ts = c.tasks.filter(x => x.svc === w.id); if (!ts.length) return ''; return '<optgroup label="' + esc(short(w)) + '">' + ts.map(x => '<option value="' + x.id + '"' + (d.taskId === x.id ? ' selected' : '') + '>' + esc(x.title) + (x.m ? ' · ' + MONTHS[ym(c, x.m).mo].slice(0, 3) : '') + (x.status === 'done' ? ' (completed)' : '') + '</option>').join('') + '</optgroup>'; }).join('') : '';
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="Team fee"><div class="dhead">' + I('coins') + '<h2>' + (d.isNew ? 'Assign a team fee' : 'Team fee') + '</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' +
    '<div class="stack" style="gap:8px"><span class="lab">What the fee is for</span><div class="seg" style="align-self:flex-start">' + [['month', 'Monthly sum'], ['task', 'One task or step'], ['item', 'One-off item']].map(([v, l]) => '<button data-a="fee-kind" data-k="' + v + '" aria-pressed="' + (kind === v) + '"' + (!d.isNew && (d.paid || 0) > 0 && kind !== v ? ' disabled' : '') + '>' + l + '</button>').join('') + '</div></div>' +
    '<div class="meta"><div class="field"><label for="fe-member">Team member <span class="req">*</span></label><select id="fe-member" data-fe="member"><option value="">Choose…</option>' + teamOpts(d.member, true) + '</select></div><div class="field"><label for="fe-cid">Project <span class="req">*</span></label><select id="fe-cid" data-fe="cid">' + S.clients.map(x => '<option value="' + x.id + '"' + (d.cid === x.id ? ' selected' : '') + '>' + esc(cname(x)) + '</option>').join('') + '</select></div></div>' +
    (kind === 'month' ? '<div class="meta"><div class="field"><label for="fe-svc">Service <span class="muted small">(optional)</span></label><select id="fe-svc" data-fe="svc"><option value="">Whole project, no particular service</option>' + svcs.map(x => '<option value="' + esc(x.id) + '"' + (d.svc === x.id ? ' selected' : '') + '>' + esc(short(x)) + (x.adhoc ? ' (added)' : '') + '</option>').join('') + '</select></div>' +
      (monthly ? '<div class="field"><label for="fe-m">Month</label><select id="fe-m" data-fe="m">' + Array.from({ length: c.quote.months }, (_, i) => i + 1).map(x => '<option value="' + x + '"' + (+d.m === x ? ' selected' : '') + '>' + mName(c, x) + '</option>').join('') + '</select></div>' : '') + '</div>' +
      '<div class="stack" style="gap:8px"><span class="lab">When it is paid</span><label class="opt ' + (!['all', 'inv'].includes(d.rule) ? 'on' : '') + '"><input type="radio" name="fe-rule" data-a="fee-rule" data-r="prorata"' + (!['all', 'inv'].includes(d.rule) ? ' checked' : '') + '><span><b>Pro-rata</b><br><span class="small muted">Earned per completed task. 3 of 4 tasks done earns three quarters of the fee.</span></span></label><label class="opt ' + (d.rule === 'all' ? 'on' : '') + '"><input type="radio" name="fe-rule" data-a="fee-rule" data-r="all"' + (d.rule === 'all' ? ' checked' : '') + '><span><b>All tasks done</b><br><span class="small muted">Earned in full once all of this person\'s tasks for the month are completed.</span></span></label><label class="opt ' + (d.rule === 'inv' ? 'on' : '') + '"><input type="radio" name="fe-rule" data-a="fee-rule" data-r="inv"' + (d.rule === 'inv' ? ' checked' : '') + '><span><b>As invoiced</b><br><span class="small muted">Earned in full once the client pays the invoice for this month' + (s && s.adhoc ? ' (the added service\'s invoice)' : s && s.billing === 'once' ? ' (the first invoice)' : '') + '. For work with no tasks to tick off.</span></span></label></div>' : '') +
    (kind === 'task' ? '<div class="field"><label for="fe-task">Task <span class="req">*</span></label><select id="fe-task" data-fe="taskId"><option value="">Choose…</option>' + taskOpts + '</select></div>' + (t && staged(t) ? '<div class="field"><label for="fe-stage">Paid when</label><select id="fe-stage" data-fe="stage"><option value=""' + (d.stage === '' || d.stage === null || d.stage === undefined ? ' selected' : '') + '>The whole task is completed</option>' + t.stages.map((x, i) => '<option value="' + i + '"' + (String(d.stage) === String(i) ? ' selected' : '') + '>Step ' + (i + 1) + ' is completed: ' + esc(x.title) + '</option>').join('') + '</select></div>' : '') : '') +
    (kind === 'item' ? field('fe-item', 'Item name', d.item || '', 'text', true) + '<p class="small muted" style="margin:-8px 0 0">For work outside the tasks, such as a photoshoot or a rush job. It is payable straight away.</p>' + field('fe-acc', 'Accounting month (which month\'s P&L it counts in)', d.acc || (d.created ? String(d.created).slice(0, 7) : TODAY.slice(0, 7)), 'month') : '') +
    (fb ? '<div class="card" style="background:var(--card-2)">' + budgetBox(fb, short(fb.s) + (fb.m && fb.s.billing === 'monthly' && !fb.s.adhoc ? ', ' + mName(c, fb.m) : '') + (d.isNew ? '' : ', not counting this fee')) + '</div>' : '') +
    (kind === 'month' ? '<div class="stack" style="gap:8px"><span class="lab">Amount</span><div class="seg" style="align-self:flex-start"><button data-a="fee-type" data-t="fixed" aria-pressed="' + (d.type !== 'pct') + '">Fixed amount</button><button data-a="fee-type" data-t="pct" aria-pressed="' + (d.type === 'pct') + '"' + (s ? '' : ' disabled title="Choose a service first"') + '>Percentage of client price</button></div></div>' : '') +
    (kind === 'month' && d.type === 'pct' && s ? '<div class="meta"><div class="field"><label for="fe-pct">Percentage</label><input id="fe-pct" type="number" min="0" max="100" data-fe="pct" value="' + esc(d.pct) + '"></div><div class="field"><span class="lab">Fee</span><b class="num" style="font:600 22px var(--display)">' + sm(amt) + '</b><span class="small muted">' + (+d.pct || 0) + '% of ' + sm(base) + (monthly ? ' per month' : '') + '</span></div></div>' : '<div class="field"><label for="fe-amt">Fee (S$) <span class="req">*</span></label><input id="fe-amt" type="number" min="0" data-fe="amount" value="' + esc(d.amount) + '"></div>') +
    (kind === 'month' && monthly && d.isNew ? '<label class="opt ' + (d.repeat ? 'on' : '') + '"><input type="checkbox" data-fe="repeat"' + (d.repeat ? ' checked' : '') + '><span>Repeat this fee for every month from ' + mName(c, +d.m) + '</span></label>' : '') +
    field('fe-note', 'Note (the team member sees this)', d.note) +
    (k ? '<div class="card" style="background:var(--card-2)"><div class="row between"><span>Earned so far</span><b class="num">' + sm(k.earned) + ' of ' + sm(d.amount) + '</b></div><div class="row between"><span>Paid</span><b class="num">' + sm(k.paid) + '</b></div><div class="row between"><span>Owing now</span><span>' + feePill(d) + '</span></div><p class="small muted" style="margin:6px 0 0">' + esc(feeHow(d)) + '. Record payments from Accounts, Team payments.</p></div>' : '') +
    '<p class="small muted" style="margin:0">They are notified when the fee is assigned and as it is earned. They see only their own fees, never the client\'s price.</p>' +
    '<div class="row">' + btn('Save fee', 'fee-save') + (!d.isNew ? btn('Delete', 'fee-del', { id: d.id }, 'quiet', (d.paid || 0) > 0) : '') + '</div></div></div></div>';
}
const billedFor = f => (S.bills || []).filter(b => ['submitted', 'approved', 'queried'].includes(b.status)).reduce((a, b) => a + b.lines.filter(l => l.feeId === f.id).reduce((x, l) => x + l.amount, 0), 0);
function payoutModal(M) {
  const m = member(M.member), left = f => Math.max(0, fx(f).owed - billedFor(f)), lines = S.fees.filter(f => f.member === M.member && left(f) > 0), total = lines.reduce((a, f) => a + left(f), 0);
  const ob = (S.bills || []).filter(b => b.member === M.member && ['submitted', 'approved', 'queried'].includes(b.status));
  const billBox = ob.length ? '<div class="card stack" style="padding:12px 14px;background:var(--card-2)"><b>Invoices ' + esc(m.name.split(' ')[0]) + ' sent</b><span class="small muted">Pay each invoice on its own: its number, date and file are recorded for you.</span>' + ob.map(b => '<div class="row between" style="gap:8px;flex-wrap:wrap"><span><b>' + esc(b.no) + '</b> · ' + dshort(b.date) + ' · ' + sm(b.total) + (b.file ? ' · ' + I('doc', 'sm') + 'their own file' : '') + '</span><span class="row" style="gap:6px">' + btn('View', 'bill-view', { id: b.id }, 'quiet sm') + btn('Pay this invoice', 'bill-pay-open', { id: b.id }, 'sm') + '</span></div>').join('') + '</div>' : '';
  if (!lines.length) return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:560px"><h2>Record a payment to ' + esc(m.name) + '</h2>' + billBox + '<p class="small muted" style="margin:0">Everything else ' + esc(m.name.split(' ')[0]) + ' has earned is already paid.</p><div class="row">' + btn('Close', 'close-modal', {}, 'quiet') + '</div></div></div>';
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:560px"><h2>Record a payment to ' + esc(m.name) + '</h2>' + billBox + '<p class="small muted" style="margin:0">' + (ob.length ? 'Earned and not on any invoice they sent:' : 'Everything ' + esc(m.name.split(' ')[0]) + ' has earned and not yet been paid. Pay it outside the app, then record it here.') + '</p><div class="card" style="padding:4px 14px">' + lines.map(f => { const w = feeWhere(f); return '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap"><span>' + esc(w.label) + '<br><span class="small muted">' + esc(cname(w.c)) + (w.step ? ' · ' + esc(w.step) : '') + '</span></span><b class="num">' + sm(left(f)) + '</b></div>'; }).join('') + '<div class="row between" style="padding:10px 0"><b>Total</b><b class="num" style="font:600 22px var(--display)">' + sm(total) + '</b></div></div><div class="meta">' + field('po-date', 'Payment date', TODAY, 'date', true) + field('po-note', 'Note (optional)', '') + '</div>' + (true ? '<div class="card stack" style="padding:12px 14px"><b>Their invoice (optional)</b><div class="meta">' + field('po-inv', 'Invoice number', '') + field('po-invdate', 'Invoice date', '', 'date') + '</div><div class="field"><label for="po-file">Invoice file (optional)</label><input type="file" id="po-file" accept=".pdf,image/*"></div>' + (m.pay ? '<p class="small muted" style="margin:0">Pay to: ' + esc(m.pay) + '</p>' : '') + '</div>' : '') + '<div class="row">' + btn(I('tick', 'sm') + 'Record payment', 'payout-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
}
function invDrawer() {
  const d = S.drawer.draft, ok = S.clients.filter(x => x.quote.status === 'accepted');
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="New invoice"><div class="dhead">' + I('doc') + '<h2>New invoice</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' +
    '<p class="small muted" style="margin:0">Monthly invoices are created automatically when a quotation is accepted. Use this for anything extra along the way.</p>' +
    '<div class="field"><label for="ni-cid">Client <span class="req">*</span></label><select id="ni-cid">' + ok.map(x => '<option value="' + x.id + '"' + (d.cid === x.id ? ' selected' : '') + '>' + esc(x.company) + '</option>').join('') + '</select></div>' +
    '<div class="field"><label for="ni-svc">Service</label><select id="ni-svc"><option value="">Custom item (no deliverable)</option>' + S.catalogue.map(s => '<option value="' + s.id + '">' + esc(s.name) + ' · ' + money(s.price) + '</option>').join('') + '</select></div>' + field('ni-name', 'Description (custom item)', '') + field('ni-amt', 'Amount (S$), blank uses the catalogue price', '', 'number') + field('ni-acc', 'Accounting month (which month\'s P&L it counts in)', TODAY.slice(0, 7), 'month') +
    '<div class="row">' + btn('Create invoice', 'inv-create') + btn('Cancel', 'close', {}, 'quiet') + '</div></div></div></div>';
}
function cataloguePage() {
  const head = '<div class="row between"><div><h1>Service catalogue</h1><p class="muted" style="margin:4px 0 0">Price, quotation wording and the task list each service opens.</p></div><div class="row"><div class="seg"><button data-a="cat-mode" data-m="board" aria-pressed="' + (S.catMode !== 'list') + '">' + I('board', 'sm') + 'Cards</button><button data-a="cat-mode" data-m="list" aria-pressed="' + (S.catMode === 'list') + '">' + I('list', 'sm') + 'List</button></div>' + btn(I('plus', 'sm') + 'Add service', 'svc-new') + '</div></div>';
  if (S.catMode === 'list') return head + '<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Service</th><th>Billing</th><th class="right">Price</th><th>Deliverable tasks</th><th>Preparation</th><th></th></tr></thead><tbody>' + S.catalogue.map(s => '<tr class="click" data-a="svc-edit" data-id="' + s.id + '"><td><b>' + esc(s.name) + '</b><div class="small muted clamp">' + esc(s.bullets.join(' · ')) + '</div></td><td>' + pill(s.billing === 'once' ? 'sent' : 'approved', s.billing === 'once' ? 'One-time' : 'Monthly') + '</td><td class="right num"><b>' + money(s.price) + '</b>' + (s.billing === 'monthly' ? '<br><span class="small muted">per month</span>' : '') + '</td><td>' + s.tasks.length + (s.billing === 'monthly' ? ' each month' : '') + (s.tasks.some(t => t[3] && t[3].length) ? ' <span class="chip">with steps</span>' : '') + '</td><td>' + ((s.prep || []).length || '<span class="muted">None</span>') + '</td><td class="right">' + btn('Edit', 'svc-edit', { id: s.id }, 'quiet') + '</td></tr>').join('') + '</tbody></table></div>';
  return head + '<div class="grid g2">' + S.catalogue.map(s => '<div class="card stack"><div class="row between"><span class="pill ' + (s.billing === 'once' ? 'info' : 'ok') + '">' + (s.billing === 'once' ? 'One-time' : 'Monthly') + '</span>' + btn('Edit', 'svc-edit', { id: s.id }, 'quiet') + '</div><h2>' + esc(s.name) + '</h2><div><b class="num" style="font:600 22px var(--display)">' + money(s.price) + '</b>' + (s.billing === 'monthly' ? ' <span class="muted">per month</span>' : '') + '</div><ul style="margin:0;padding-left:18px">' + s.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' + (s.note ? '<i class="small muted">' + esc(s.note) + '</i>' : '') + '<div class="eyebrow">Deliverable tasks' + (s.billing === 'monthly' ? ' each month' : '') + ' · ' + s.tasks.length + '</div><div class="ctasks">' + s.tasks.map(t => '<div class="ctask"><span>' + esc(t[0]) + '</span><span class="ctags">' + (t[3] && t[3].length ? '<span class="chip">' + t[3].length + ' steps</span>' : '') + (t[1] === 'client' ? '<span class="chip client">Client sends</span>' : '') + (t[2] && !(t[3] && t[3].length) ? '<span class="chip">Needs approval</span>' : '') + '</span></div>').join('') + '</div>' + (s.prep && s.prep.length ? '<div class="eyebrow">Preparation tasks · ' + s.prep.length + '</div><div class="ctasks">' + s.prep.map(p => '<div class="ctask"><span>' + esc(p[0]) + '</span><span class="ctags">' + (p[1] === 'client' ? '<span class="chip client">Client sends</span>' : '') + '</span></div>').join('') + '</div>' : '') + '</div>').join('') + '</div>';
}
const roleOf = m => m.admin ? 'admin' : ['vendor', 'streamer', 'kom'].includes(m.kind) ? m.kind : 'team', roleLab = m => (ROLES.find(r => r[0] === roleOf(m)) || [, 'Team member'])[1];
const hats = m => { const h = [...(m.komId && m.kind !== 'kom' ? ['Also a KOM'] : []), ...(m.streams && m.kind !== 'streamer' ? ['Also live streams'] : [])]; return h.length ? '<div class="hats">' + h.map(x => '<span class="chip">' + x + '</span>').join('') + '</div>' : ''; };
const nkey = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
function dupGroups() { const g = {}; S.team.forEach(m => { const k = nkey(m.name); if (k) (g[k] = g[k] || []).push(m); }); return Object.values(g).filter(a => a.length > 1); }
const mergePair = a => { const rank = m => (m.id === S.me ? 0 : m.admin ? 1 : m.email ? 2 : !['vendor', 'streamer', 'kom'].includes(m.kind) ? 3 : 4), s = a.slice().sort((x, y) => rank(x) - rank(y)); return { into: s[0], from: s[s.length - 1] }; };
function dupBanner() { const gs = dupGroups(); if (!gs.length) return ''; return '<div class="card stack dupb"><b>' + I('users', 'sm') + ' The same person appears more than once</b>' + gs.map(a => { const p = mergePair(a); return '<div class="row between" style="gap:8px"><span>' + esc(p.into.name) + ': ' + a.map(m => esc(m.name === p.into.name ? roleLab(m) : m.name + ' · ' + roleLab(m))).join(' and ') + '</span>' + btn('Merge into one profile', 'tm-merge', { from: p.from.id, into: p.into.id }, 'sm') + '</div>'; }).join('') + '</div>'; }
function teamPage() {
  const team = S.team, TD = S.tmDraft || {};
  return '<h1>Team</h1><p class="muted" style="margin:-8px 0 0">People sign in with the Google email saved here. Admins see everything. Team members see the projects they are assigned to, without prices, quotations, invoices or the catalogue, and only their own fees under Fees &amp; payouts. Vendors, live streamers and KOMs see only the tasks assigned to them, with no client contact details or templates. Only admins see roles: everyone else just sees names. Change anyone\'s role in the Role column. One person can hold more than one role: add "Also a KOM" or "Also does live streams" when you add them, or later under <b>Details</b>. Never add the same person twice.</p>' + dupBanner() + '<div class="card scroll" style="padding:4px 8px"><table class="tbl"><thead><tr><th>Name</th><th>Google email</th><th>Role</th><th>Open tasks</th><th class="right">Fees owing</th><th></th></tr></thead><tbody>' +
    team.map(m => '<tr><td><div class="row" style="flex-wrap:nowrap">' + (m.id === S.me ? '<button class="avbtn" data-a="photo-open" title="Change your photo">' + avatar(m.id) + '</button>' : '<button class="avbtn" data-a="pic-for" data-mid="' + m.id + '" data-e="' + esc(m.email || '') + '" data-n="' + esc(m.name) + '" data-p="' + esc(m.pic || '') + '" title="Change ' + esc(m.name) + '\'s photo">' + avatar(m.id) + '</button>') + '<input type="text" data-tn="' + m.id + '" value="' + esc(m.name) + '" aria-label="Name"></div></td><td>' + (m.id === S.me ? esc(m.email) : '<input type="email" data-te="' + m.id + '" value="' + esc(m.email || '') + '" placeholder="Add Google email" aria-label="Google email for ' + esc(m.name) + '">') + '</td><td>' + (m.id === S.me ? pill('approved', 'Admin') : '<select data-trole="' + m.id + '" aria-label="Role for ' + esc(m.name) + '" style="width:auto">' + ROLES.map(([v, l]) => '<option value="' + v + '"' + ((m.admin ? 'admin' : ['vendor', 'streamer', 'kom'].includes(m.kind) ? m.kind : 'team') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>') + hats(m) + '</td><td class="num">' + S.clients.reduce((a, c) => a + c.tasks.filter(t => t.assignee === m.id && t.status !== 'done' && taskOpen(c, t)).length, 0) + '</td><td class="right num">' + money(S.fees.filter(f => f.member === m.id).reduce((a, f) => a + fx(f).owed, 0)) + '</td><td class="right">' + (m.id === S.me ? '<span class="small muted">You</span>' : '<span class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap">' + btn('Details', 'tm-details', { id: m.id }, 'quiet') + (m.email ? btn('Resend welcome', 'team-welcome', { id: m.id }, 'quiet') : '') + btn('Remove', 'team-del', { id: m.id }, 'quiet') + '</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
    '<div class="card stack" style="max-width:620px"><h2>Add a team member</h2><div class="meta">' + field('tm-name', 'Name', TD.name || '', 'text', true) + field('tm-email', 'Google email', TD.email || '', 'email') + '<div class="field"><label for="tm-role">Role</label><select id="tm-role">' + ROLES.map(([v, l]) => '<option value="' + v + '"' + (TD.role === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>' + field('tm-company', 'Company (optional)', TD.company || '') + '</div><div class="stack" style="gap:8px"><b class="small">Also does (optional)</b><label class="opt"><input type="checkbox" id="tm-streams"' + (TD.streams ? ' checked' : '') + '><span>Also does live streams</span></label><div class="field" style="max-width:360px"><label for="tm-kom">Also a KOM</label><select id="tm-kom"><option value="">No</option>' + (S.koms || []).filter(k => !S.team.some(m => m.komId === k.id)).sort((a, b) => a.name.localeCompare(b.name)).map(k => '<option value="' + k.id + '"' + (TD.kom === k.id ? ' selected' : '') + '>' + esc(k.name) + (k.ig ? ' · @' + esc(k.ig) : '') + '</option>').join('') + '</select></div></div><span class="small muted" style="margin-top:-6px">With a Google email, they get a welcome email with the link to sign in. Leave it blank for someone who doesn\'t need to sign in, or for a cost such as software.</span><div>' + btn('Add team member', 'team-add') + '</div></div>';
}
function googleCard() {
  const g = D.google || {}, b = g.backup, st = (ok, l) => '<span class="pill ' + (ok ? 'ok' : 'lock') + '">' + I(ok ? 'tick' : 'clock', 'sm') + l + '</span>';
  const row = m => '<button class="mrow" data-a="mail-view" data-id="' + m.id + '"><span class="pill ' + (m.ok ? (m.sim ? 'info' : 'ok') : m.skipped ? 'lock' : 'crit') + '">' + (m.ok ? (m.sim ? 'Preview' : 'Sent') : m.skipped ? 'Not sent' : 'Failed') + '</span><span style="flex:1;min-width:0;text-align:left"><b class="clamp">' + esc(logSubject(m)) + '</b><span class="small muted">To ' + esc(m.to) + ' · ' + fmtAt(m.at) + (m.skipped ? ' · ' + esc(m.skipped) : m.err ? ' · ' + esc(m.err) : '') + '</span></span>' + I('chev', 'sm') + '</button>';
  return '<div class="card stack" style="max-width:680px"><h2>Google Workspace</h2>' + (g.sim ? '<p class="small" style="margin:0;background:#eef3ff;border-radius:8px;padding:8px 10px">Prototype: emails are not really sent. Each one appears below as a preview, so you can check the wording.</p>' : '') +
    '<div class="row between"><span><b>Email</b><br><span class="small muted">' + (g.mail ? 'Sent from ' + esc(g.from) : 'Not connected. Add GOOGLE_SERVICE_ACCOUNT and EMAIL_FROM in Railway.') + '</span></span><span class="row" style="gap:8px">' + st(g.mail, g.mail ? 'Connected' : 'Not connected') + (g.mail ? btn('Send me a test', 'mail-test', {}, 'quiet') : '') + '</span></div>' +
    '<div class="row between"><span><b>Daily reminders</b><br><span class="small muted">' + (g.remindOn ? remindSummary(g.remindCfg) + ' Sent by email and to the bell. ' + (g.remindLast ? 'Last run ' + fmtAt(g.remindLast.at) + ': ' + g.remindLast.mails + ' email' + (g.remindLast.mails === 1 ? '' : 's') + '.' : 'Not run yet.') : 'Off. No reminder emails or notifications are sent.') + '</span></span><span class="row" style="gap:8px;flex:none">' + (g.remindOn ? btn('Change', 'remcfg-open', {}, 'quiet') : '') + '<label class="row" style="gap:8px;cursor:pointer;flex:none"><input type="checkbox" data-remtoggle="1"' + (g.remindOn ? ' checked' : '') + ' style="width:auto"><span>' + (g.remindOn ? 'On' : 'Off') + '</span></label></span></div>' +
    '<div class="row between"><span><b>Client summaries</b><br><span class="small muted">Daily at 9pm: each client gets their new ad leads and anything waiting for them (leads not contacted after 48 hours, follow-ups due, appointments, tasks waiting, invoices due). Skipped on days with nothing. Monthly on the last day at 9pm: a summary of all their projects, sent to everyone at the client. Admins get one combined overview each time. Preview shows what each client would get right now; Test emails you the overview.</span></span><span class="row" style="gap:8px;flex:none">' + btn('Preview daily', 'sum-prev', { k: 'daily' }, 'quiet') + btn('Preview monthly', 'sum-prev', { k: 'monthly' }, 'quiet') + btn('Test daily', 'sum-test', { k: 'daily' }, 'quiet') + btn('Test monthly', 'sum-test', { k: 'monthly' }, 'quiet') + '</span></div>' +
    '<div class="row between"><span><b>Google Drive</b><br><span class="small muted">' + (g.drive ? 'Uploads go to the shared drive, in Clients / company / project / deliverable.' : 'Not connected. Add GOOGLE_SERVICE_ACCOUNT and DRIVE_ID in Railway.') + '</span></span>' + st(g.drive, g.drive ? 'Connected' : 'Not connected') + '</div>' +
    '<div class="row between"><span><b>Nightly backup</b><br><span class="small muted">' + (b ? (b.ok ? 'Last backup ' + fmtAt(b.at) + ', saved to Backups in the shared drive. The last 30 are kept.' : 'The last backup failed: ' + esc(b.err || '')) : g.drive ? 'Runs every night after 2am. None yet.' : 'Runs every night once Google Drive is connected.') + '</span></span><span class="row" style="gap:8px">' + (g.drive ? btn('Back up now', 'backup-now', {}, 'quiet') : '') + '<a class="btn ghost" href="/api/backup" data-dl="backup">' + I('download', 'sm') + 'Download a backup</a></span></div>' +
    mailLogHtml(g.log || [], row) + '</div>';
}
/* the email log: newest first, 8 at a time, with a status filter and a search */
/* the email log is read by admins: a subject written to the recipient ("mentioned you") reads with their name */
function logSubject(m) {
  const tm = S.team.find(x => (x.email || '').toLowerCase() === String(m.to || '').toLowerCase()), cc = cAll().find(x => (x.email || '').toLowerCase() === String(m.to || '').toLowerCase());
  const n = (tm && tm.name) || (cc && (cc.contact || cc.company)) || m.toName || m.to; let s = String(m.subject || '');
  return s.replace(/ mentioned you on /, ' mentioned ' + n + ' on ').replace(/ is back with you/, ' is back with ' + n).replace(/^Your step is ready/, n + "'s step is ready").replace(/^A step is back with you/, 'A step is back with ' + n).replace(/^Paid you/, 'Paid ' + n);
}
function mailLogHtml(log, row) {
  if (!log.length) return '<h3 style="margin:6px 0 0">Emails sent</h3><p class="small muted" style="margin:0">None yet.</p>';
  const st = S.mlSt || '', q = (S.mlQ || '').toLowerCase(), n = S.mlN || 8, kind = m => !m.ok ? (m.skipped ? 'skipped' : 'failed') : 'sent';
  const list = log.filter(m => (!st || kind(m) === st) && (!q || (m.to + ' ' + m.subject).toLowerCase().includes(q))), cnt = k => log.filter(m => kind(m) === k).length;
  return '<div class="row between" style="margin-top:6px"><h3 style="margin:0">Emails sent</h3><div class="row" style="gap:8px"><div class="search" style="width:220px">' + I('search') + '<input id="ml-q" type="search" data-mlq="1" placeholder="Search recipient or subject…" value="' + esc(S.mlQ || '') + '" aria-label="Search emails"></div><select data-mlst="1" aria-label="Email status" style="width:auto"><option value="">All (' + log.length + ')</option><option value="sent"' + (st === 'sent' ? ' selected' : '') + '>Sent (' + cnt('sent') + ')</option><option value="skipped"' + (st === 'skipped' ? ' selected' : '') + '>Not sent (' + cnt('skipped') + ')</option><option value="failed"' + (st === 'failed' ? ' selected' : '') + '>Failed (' + cnt('failed') + ')</option></select></div></div>' +
    (list.length ? '<div class="stack" style="gap:6px">' + list.slice(0, n).map(row).join('') + '</div><div class="row between small muted"><span>Showing ' + Math.min(n, list.length) + ' of ' + list.length + '. The app keeps the latest 120.</span>' + (list.length > n ? '<button class="link" data-a="ml-more">Show more</button>' : '') + '</div>' : '<p class="small muted" style="margin:0">No emails match.</p>');
}
const PAYF = [['fast', 'Beneficiary (for FAST)'], ['meps', 'Beneficiary (for MEPS / local TT)'], ['acct', 'Account number'], ['bank', 'Bank name'], ['swift', 'Bank SWIFT / BIC'], ['baddr', 'Beneficiary address'], ['uen', 'PayNow UEN'], ['note', 'Note under the QR code']];
function payCard() {
  const P = S.brand.pay || {}, qr = S.payQr !== undefined ? S.payQr : (S.brand.qr || '');
  return '<div class="card stack" style="max-width:680px"><h2>Payment details on invoices</h2><p class="small muted" style="margin:0">Printed at the bottom of every invoice, so clients know how to pay. Leave a line blank to leave it out.</p><div class="meta">' + PAYF.map(([k, l]) => field('pay-' + k, l, P[k] || '', k === 'baddr' || k === 'note' ? 'area' : 'text')).join('') + '</div>' +
    '<div class="field"><label>PayNow QR code</label><div class="row" style="gap:14px;align-items:center">' + (qr ? '<img src="' + qr + '" alt="PayNow QR code" style="width:120px;border:1px solid var(--line);border-radius:8px;background:#fff">' : '<span class="small muted">No QR code yet.</span>') + '<span class="stack" style="gap:6px"><label class="btn ghost" style="cursor:pointer">' + I('upload', 'sm') + (qr ? 'Replace image' : 'Upload image') + '<input type="file" accept="image/png,image/jpeg" data-payqr="1" hidden></label>' + (qr ? '<button class="link" data-a="payqr-del">Remove</button>' : '') + '</span></div><span class="small muted">Use the original QR image from your bank app if you can, so it prints sharply.</span></div>' +
    '<div>' + btn('Save payment details', 'brand-save') + '</div></div>';
}
function payBlock() {
  const P = S.brand.pay || {}, qr = S.brand.qr || '', rows = PAYF.filter(([k]) => !['uen', 'note'].includes(k) && P[k]);
  if (!rows.length && !qr) return '';
  return '<div class="paybox"><div><div class="lab2" style="text-decoration:underline;margin-bottom:6px">Bank details</div><table class="paytbl">' + rows.map(([k, l]) => '<tr><td>' + esc(l.replace(' (for FAST)', ' (For FAST)').replace(' (for MEPS / local TT)', ' (For MEPS/Local TT)')) + ':</td><td>' + (['fast', 'acct', 'bank'].includes(k) ? '<b>' + esc(P[k]) + '</b>' : esc(P[k])) + '</td></tr>').join('') + '</table></div>' +
    (qr ? '<div class="payqr"><img src="' + qr + '" alt="PayNow QR code">' + (P.note ? '<div class="paynote">' + esc(P.note) + '</div>' : P.uen ? '<div class="small">UEN: ' + esc(P.uen) + '</div>' : '') + '</div>' : P.uen ? '<div class="payqr"><b>PayNow UEN</b><br>' + esc(P.uen) + (P.note ? '<div class="paynote">' + esc(P.note) + '</div>' : '') + '</div>' : '') + '</div>';
}
function settingsPage() {
  const B = S.brand;
  const TD = S.tierDraft || (S.tierDraft = (S.tiers || []).map(z => Object.assign({}, z)));
  const tiersCard = '<div class="card stack" style="max-width:680px"><h2>Live stream pay tiers</h2><p class="small muted" style="margin:0">What each streamer earns per session. Set someone\'s tier in their Details on the Team page; any session can still be changed on its own card. Clients are billed from their service (for example S$30/hr + 25%), whatever the tier.</p>' +
    TD.map((z, i) => '<div class="row" style="gap:8px;flex-wrap:nowrap"><input type="text" id="ti-n' + i + '" value="' + esc(z.name) + '" placeholder="Tier name" aria-label="Tier name" style="flex:1"><input type="number" step="0.01" id="ti-r' + i + '" value="' + esc(String(z.rate)) + '" aria-label="Hourly pay (S$)" style="width:110px"><span class="small muted">/hr</span><input type="number" step="0.1" id="ti-p' + i + '" value="' + esc(String(z.pct)) + '" aria-label="Commission (%)" style="width:90px"><span class="small muted">%</span>' + (TD.length > 1 ? '<button class="iconbtn" data-a="tier-del" data-i="' + i + '" aria-label="Remove this tier">' + I('x', 'sm') + '</button>' : '') + '</div>').join('') +
    '<button class="link small row" style="gap:6px;align-self:flex-start" data-a="tier-add">' + I('plus', 'sm') + 'Add a tier</button><div>' + btn('Save tiers', 'tiers-save') + '</div></div>';
  return '<h1>Settings</h1>' + googleCard() + tiersCard + '<div class="card stack" style="max-width:680px"><h2>Quotation and invoice details</h2>' + field('b-mark', 'Logo wordmark', B.mark) + field('b-tagline', 'Tagline', B.tagline) + field('b-company', 'Company name', B.company) + field('b-address', 'Address', B.address, 'area') + field('b-terms', 'Terms & Conditions (printed as page 2 of every quotation)', B.terms || '', 'area') + '<div class="field"><label for="b-welcome">Standard welcome note on proposal pages</label><textarea id="b-welcome" class="grow" placeholder="Dear {name}, thank you for the time you spent with us…">' + esc(B.welcome || '') + '</textarea><span class="small muted">Shown when a prospect opens their proposal in the portal. {name} becomes the contact\'s name and {company} the company. Any quotation can have its own note instead.</span></div>' + '<div>' + btn('Save settings', 'brand-save') + '</div></div>' +
    payCard() +
    '<div class="card stack" style="max-width:680px"><h2>Numbering</h2><div class="meta">' + field('n-next', 'Next quotation number', S.nextQuote, 'number') + field('n-fmt', 'Invoice number format', S.invFormat || '{quote}-{nn}') + '</div><p class="small muted" style="margin:0">In the format, <b>{quote}</b> is the quotation number and <b>{nn}</b> the month (01, 02…), or <b>{n}</b> without the zero. Example: ' + esc(L.invNo(S.invFormat || '{quote}-{nn}', String(S.nextQuote || 260070), 2)) + '. Ad hoc invoices use {quote}-A1, -A2. Any single number can also be changed on the quotation or invoice itself.</p><div>' + btn('Save numbering', 'numbers-save') + '</div></div>';
}

/* ---------- shell ---------- */
// the badge counts only tasks waiting on you right now: your current step, or your task when it isn't with the client
function myOpenCount() { let n = S.role === 'client' ? 0 : myVisits().filter(v => !/^(Visit coming up|Waiting for her times)/.test(v.step)).length; S.clients.forEach(c => c.tasks.forEach(t => { if (!taskOpen(c, t) || t.status === 'done') return; const cs = curStage(t); if (staged(t) ? (cs && cs.owner === 'gioia' && cs.assignee === S.me) : (t.assignee === S.me && !waitsClient(t))) n++; })); return n; }
function sidebar() {
  const nav = vendorMe() ? [['mytasks', 'My tasks', 'check'], ['clients', 'Projects', 'building'], ['earnings', 'Fees & payouts', 'coins'], ['files', 'Files', 'folder'], ['help', 'Help', 'help']] : [['mytasks', 'My tasks', 'check'], ['clients', 'Clients', 'building'], ['calendar', 'Calendar', 'cal'], ['koms', 'KOMs', 'camera', 'admin'], ['billing', 'Accounts', 'chart', 'admin'], ['funds', 'Funds', 'wallet', 'admin'], ['earnings', 'Fees & payouts', 'coins'], ['files', 'Files', 'folder'], ['team', 'Team', 'users', 'admin'], ['templates', 'Templates', 'list'], ['catalogue', 'Service catalogue', 'layers', 'admin'], ['help', 'Help', 'help']];
  const bv = ['import', 'newproj'].includes(S.view) ? 'clients' : S.view === 'task' ? (S.back || {}).view : S.view, cur = bv === 'acct' ? 'billing' : bv === 'client' ? 'clients' : bv === 'ws' || bv === 'workspaces' ? 'clients' : bv, n = myOpenCount();
  return '<aside class="side"><div class="logo">' + logoImg('white', 46) + '<span class="desk">Dashboard</span></div><div class="sidelab">' + (isAdmin() ? 'Admin' : 'Team') + '</div>' + nav.filter(x => !x[3] || (x[3] === 'admin' ? isAdmin() : !isAdmin())).map(([k, l, ic]) => '<button class="nav" data-a="nav" data-v="' + k + '" aria-current="' + (cur === k) + '">' + I(ic) + '<span class="lbl">' + l + '</span>' + (k === 'mytasks' && n ? '<span class="badge">' + n + '</span>' : '') + (k === 'billing' && billsWaiting() ? '<span class="badge">' + billsWaiting() + '</span>' : '') + '</button>').join('') +
    (isAdmin() ? '<div class="foot"><button class="nav" data-a="nav" data-v="settings" aria-current="' + (cur === 'settings') + '">' + I('cog') + '<span class="lbl">Settings</span></button></div>' : '') + '</aside>';
}
// the client portal's own tabs on phones: the first four, then More
let PTABS = [];
function portalTabbar() {
  const short = { overview: 'Overview', koms: 'KOMs', calendar: 'Calendar', workspaces: 'Deliverables', tasks: 'Tasks', files: 'Files', invoices: 'Invoices', proposal: 'Proposal', details: 'My details', help: 'Help', renewal: 'Renewal' };
  const pref = ['overview', 'koms', 'calendar', 'tasks'], main = PTABS.length <= 5 ? PTABS : pref.map(k => PTABS.find(x => x[0] === k)).filter(Boolean), more = PTABS.filter(x => !main.includes(x));
  const inMore = more.some(x => x[0] === S.ptab);
  return (S.moreOpen && more.length ? '<div class="tbsheet-bg" data-a="tb-more"></div><div class="tbsheet" role="menu">' + more.map(([k, l, ic]) => '<button class="tbrow" role="menuitem" data-a="ptab" data-t="' + k + '" aria-current="' + (S.ptab === k) + '">' + I(ic) + '<span>' + esc(l) + '</span>' + I('chev', 'sm') + '</button>').join('') + '<button class="tbrow" data-a="a2hs-open">' + I('download') + '<span>Add to home screen</span>' + I('chev', 'sm') + '</button></div>' : '') +
    '<nav class="tabbar" aria-label="Main" style="grid-template-columns:repeat(' + (main.length + (more.length ? 1 : 0)) + ',1fr)">' + main.map(([k, l, ic]) => '<button data-a="ptab" data-t="' + k + '" aria-current="' + (S.ptab === k) + '">' + I(ic) + '<span>' + esc(short[k] || l) + '</span></button>').join('') +
    (more.length ? '<button data-a="tb-more" aria-current="' + (inMore || !!S.moreOpen) + '" aria-expanded="' + !!S.moreOpen + '">' + I('grip') + '<span>More</span></button>' : '') + '</nav>';
}
// phones: a bottom tab bar with names; "More" opens the rest
function tabbar() {
  const bv = ['import', 'newproj'].includes(S.view) ? 'clients' : S.view === 'task' ? (S.back || {}).view : S.view, cur = bv === 'acct' ? 'billing' : ['client', 'ws', 'workspaces'].includes(bv) ? 'clients' : bv, n = myOpenCount();
  const main = vendorMe() ? [['mytasks', 'My tasks', 'check'], ['clients', 'Projects', 'building'], ['earnings', 'Fees', 'coins'], ['files', 'Files', 'folder']]
    : isAdmin() ? [['mytasks', 'My tasks', 'check'], ['calendar', 'Calendar', 'cal'], ['clients', 'Clients', 'building'], ['billing', 'Accounts', 'chart']]
    : [['mytasks', 'My tasks', 'check'], ['clients', 'Clients', 'building'], ['calendar', 'Calendar', 'cal'], ['earnings', 'Fees', 'coins']];
  const more = (vendorMe() ? [['help', 'Help', 'help']] : [['calendar', 'Calendar', 'cal'], ['koms', 'KOMs', 'camera', 'admin'], ['funds', 'Funds', 'wallet', 'admin'], ['earnings', 'Fees & payouts', 'coins'], ['files', 'Files', 'folder'], ['team', 'Team', 'users', 'admin'], ['templates', 'Templates', 'list'], ['catalogue', 'Service catalogue', 'layers', 'admin'], ['help', 'Help', 'help'], ['settings', 'Settings', 'cog', 'admin']])
    .filter(x => !main.some(m => m[0] === x[0]) && (!x[3] || isAdmin()));
  const inMore = more.some(x => x[0] === cur);
  return (S.moreOpen ? '<div class="tbsheet-bg" data-a="tb-more"></div><div class="tbsheet" role="menu">' + more.map(([k, l, ic]) => '<button class="tbrow" role="menuitem" data-a="nav" data-v="' + k + '" aria-current="' + (cur === k) + '">' + I(ic) + '<span>' + l + '</span>' + I('chev', 'sm') + '</button>').join('') + '<button class="tbrow" data-a="a2hs-open">' + I('download') + '<span>Add to home screen</span>' + I('chev', 'sm') + '</button></div>' : '') +
    '<nav class="tabbar" aria-label="Main">' + main.map(([k, l, ic]) => '<button data-a="nav" data-v="' + k + '" aria-current="' + (cur === k) + '">' + I(ic) + (k === 'mytasks' && n ? '<span class="tbbadge">' + n + '</span>' : '') + '<span>' + l + '</span></button>').join('') +
    '<button data-a="tb-more" aria-current="' + (inMore || !!S.moreOpen) + '" aria-expanded="' + !!S.moreOpen + '">' + I('grip') + '<span>More</span></button></nav>';
}
function bellMenu() {
  const v = viewer(), all = S.feed.filter(e => canRead(e, v) && !othersMention(e) && !dupMention(e) && !otherBrand(e)), un = all.filter(e => unreadFor(e, v)).length, only = S.bellUnread && un;
  // every unread one is listed, however old, plus the latest read ones
  const list = S.bellList = only ? all.filter(e => unreadFor(e, v)) : all.filter((e, i) => i < 40 || unreadFor(e, v));
  return '<div class="menu bellmenu"><div class="row between" style="padding:4px 8px 8px"><h3>Notifications' + (un ? ' <span class="small muted" style="font-weight:400">· ' + un + ' unread</span>' : '') + '</h3>' + (un ? '<span class="row" style="gap:12px"><button class="link small" data-a="bell-only">' + (only ? 'Show all' : 'Unread only') + '</button><button class="link small" data-a="seen-all">Mark all as read</button></span>' : '') + '</div>' + (!list.length ? '<p class="muted small" style="padding:8px">You are all caught up.</p>' : '') + list.map((e, i) => '<button class="mi nitem' + (unreadFor(e, v) ? ' unread' : '') + '" data-a="note-open" data-i="' + i + '" data-cid="' + e.cid + '">' + feedAv(e) + '<span><span>' + esc(feedWho(e)) + ' · ' + esc(personal(e).text) + '</span><br><span class="small muted">' + esc((cAll().find(c => c.id === e.cid) || {}).company || '') + ' · ' + fmtAt(e.at) + '</span></span></button>').join('') + '<p class="small muted" style="padding:6px 8px 0;margin:0">Each of these is also emailed.</p></div>';
}
function topRight() {
  const n = S.feed.filter(e => unreadFor(e, viewer()) && !othersMention(e) && !dupMention(e) && !otherBrand(e)).length, who = S.role === 'client' ? (D.me && D.me.name) || client().contact : member(S.me).name;
  return '<div class="row" style="gap:6px;margin-left:auto;position:relative"><div style="position:relative"><button class="iconbtn" data-a="menu" data-m="bell" aria-label="Notifications">' + I('bell') + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>' + (S.menu === 'bell' ? bellMenu() : '') + '</div><div style="position:relative"><button class="me" data-a="menu" data-m="me" aria-label="Account and view switcher"><span class="av lg' + (D.me.pic ? ' pic' : '') + '">' + (D.me.pic ? picImg(D.me.pic, who) : initials(who)) + '</span>' + I('down', 'sm') + '</button>' + (S.menu === 'me' ? meMenu() : '') + '</div></div>';
}
function staffShell() {
  const c = client(), page = { help: helpPage, task: () => taskPage(c, c.tasks.find(x => x.id === S.tid)), clients: clientsPage, client: () => c ? clientPage(c) : clientsPage(), ws: () => c ? workspacePage(c) : clientsPage(), workspaces: workspacesPage, mytasks: myTasksPage, files: filesPage, calendar: calendarPage, billing: billingPage, funds: () => isAdmin() ? fundsPage() : myTasksPage(), acct: () => c ? acctPage(c) : billingPage(), import: importPage, earnings: earningsPage, templates: templatesPage, koms: () => isAdmin() ? komsPage() : myTasksPage(), newproj: wizardPage, catalogue: cataloguePage, team: teamPage, settings: settingsPage }[S.view]();
  return '<div class="app">' + sidebar() + '<div class="main"><header class="topbar"><div class="search">' + I('search') + '<input id="gsearch" type="search" placeholder="Search clients, deliverables, tasks, files…" value="' + esc(S.q) + '" autocomplete="off" aria-label="Search"><div id="sres"></div></div>' + topRight() + '</header><main class="page">' + page + '</main></div></div>';
}

/* ---------- client portal ---------- */
function reviewCard(c, t) {
  // a short summary that leads to the full task page, where the client reads everything and then approves or asks for changes
  const s = ql(c, t.svc), cs = staged(t) ? curStage(t) : null, files = t.files.length;
  const by = staged(t) ? (t.stages.slice(0, t.stage).reverse().find(x => x.owner !== 'client' && x.assignee) || {}).assignee || t.assignee : t.assignee, who = member(by);
  const due = (cs && cs.due) || t.due;
  return '<div class="review"><div class="row between"><span class="pill warn">' + I('clock', 'sm') + 'Ready for approval</span><span class="small muted">' + esc(short(s)) + '</span></div>' +
    '<h2>' + esc(t.title) + '</h2>' + (cs ? '<p class="small muted" style="margin:0">Step ' + (t.stage + 1) + ' of ' + t.stages.length + ': ' + esc(cs.title) + '</p>' : '') +
    (t.desc ? '<p class="clamp2" style="margin:0;white-space:pre-line">' + esc(t.desc) + '</p>' : '') +
    '<div class="row small muted" style="gap:18px">' + (who ? '<span class="row" style="gap:6px">' + avatar(who.id, 'sm') + 'Prepared by ' + esc(who.name) + '</span>' : '') + '<span class="row" style="gap:6px">' + I('folder', 'sm') + (files ? files + ' file' + (files === 1 ? '' : 's') + ' to look at' : 'No files attached') + '</span>' + (due ? '<span class="row" style="gap:6px">' + I('cal', 'sm') + 'Please respond by ' + dlong(due) + '</span>' : '') + (t.approve ? '<span>Revision ' + t.rounds + ' of 2 used</span>' : '') + '</div>' +
    '<div class="row">' + btn(I('doc', 'sm') + 'Review and approve', 'task', { id: t.id }) + '</div></div>';
}

const lastResp = (q, type) => { const r = (q.responses || []).filter(x => x.type === type).pop(); return r ? r.text : ''; };
function progressCard(c) {
  const paid = c.invoices.filter(i => i.status === 'paid').length, done = c.tasks.filter(t => t.status === 'done').length, open = c.tasks.filter(t => taskOpen(c, t)).length;
  return '<div class="card stack"><h2>Your progress so far</h2><div class="grid g3"><div class="field"><span class="lab">Months together</span><b class="num" style="font:600 26px var(--display)">' + paid + ' of ' + c.quote.months + '</b><span class="small muted">' + mName(c, 1) + ' to ' + mName(c, c.quote.months) + '</span></div><div class="field"><span class="lab">Tasks completed</span><b class="num" style="font:600 26px var(--display)">' + done + '</b><span class="small muted">of ' + open + ' opened so far</span></div><div class="field"><span class="lab">Services</span><b style="font:600 18px var(--display)">' + esc(c.quote.lines.map(short).join(', ')) + '</b></div></div></div>';
}
/* the month-by-month breakdown on the proposal page */
function investTable(c, dep, rn, total) {
  const n = c.quote.months, sec = L.depSecurity(c), rows = [];
  for (let m = 1; m <= n; m++) {
    const ls = invLines(c, m), svc = ls.filter(l => l.s), adj = ls.filter(l => !l.s);
    rows.push('<tr><td><b>' + MONTHS[ym(c, m).mo].slice(0, 3) + ' ' + ym(c, m).y + '</b><br><span class="small muted">Month ' + m + '</span></td><td class="small">' + svc.map(l => esc(short(l.s)) + (l.s.billing === 'once' ? ' <span class="chip">One-time</span>' : '') + ' <span class="muted num">' + sm(l.amount) + '</span>').join('<br>') + (adj.length ? '<br>' + adj.map(l => '<span class="' + (l.dep ? 'depline' : 'muted') + '">' + esc(l.name) + ' <span class="num">−' + sm(-l.amount) + '</span></span>').join('<br>') : '') + '</td><td class="right num"><b>' + (dep && invTotal(c, m) <= 0 ? 'Covered by deposit' : sm(invTotal(c, m))) + '</b></td></tr>');
  }
  return '<div class="scroll"><table class="tbl invest"><thead><tr><th>Month</th><th>What is billed</th><th class="right">Invoice</th></tr></thead><tbody>' +
    (dep ? '<tr class="deprow"><td><b>On acceptance</b><br><span class="small muted">' + (sec ? 'Security deposit' : 'Deposit') + '</span></td><td class="small">' + (c.quote.deposit && L.cleanDeposit(c.quote.deposit).type === 'months' ? L.cleanDeposit(c.quote.deposit).value + ' month' + (L.cleanDeposit(c.quote.deposit).value === 1 ? '' : 's') + ' of fees. ' : c.quote.deposit && L.cleanDeposit(c.quote.deposit).type === 'pct' ? L.cleanDeposit(c.quote.deposit).value + '% of the contract. ' : '') + esc(L.depUse(c)) + '</td><td class="right num"><b>' + sm(dep) + '</b></td></tr>' : '') + rows.join('') +
    '</tbody><tfoot>' + (() => { let disc = 0; const names = new Set(); for (let m = 1; m <= n; m++) invLines(c, m).forEach(l => { if (l.disc) { disc -= l.amount; names.add(l.name.replace(/ \(.*\)$/, '')); } }); return disc > 0 ? '<tr class="sumrow"><td colspan="2">Before discounts</td><td class="right num">' + sm(total + disc) + '</td></tr><tr class="sumrow save"><td colspan="2">Total discounts over the term <span class="small muted">' + esc([...names].join(', ')) + '</span></td><td class="right num"><b>−' + sm(disc) + '</b></td></tr>' : ''; })() + '<tr><td colspan="2"><b>' + (rn ? 'Renewal total' : 'Full term') + '</b> <span class="small muted">' + n + ' months, ' + mName(c, 1) + ' to ' + mName(c, n) + (dep && sec ? ', plus the ' + sm(dep) + ' security deposit' : '') + '</span></td><td class="right num"><b style="font:600 22px var(--display)">' + sm(total) + '</b></td></tr></tfoot></table></div>';
}
/* admin: record the signed copy of a quotation accepted outside the portal */
function signedAdmin(c) {
  const sg = c.quote.signed;
  if (sg && !S.editSigned) return '<p class="small row" style="margin:0;gap:8px">' + I('tick', 'sm') + '<span>Signed copy: <b>' + esc(sg.name) + '</b> on ' + longDate(sg.date) + '. The client sees this as the signature on their Proposal page.</span><button class="link" data-a="q-signed-edit">Edit</button></p>';
  return '<div class="card stack prepcard"><div><b>Record the signed copy</b><br><span class="small muted">This quotation was accepted outside the portal. Add who signed it and when, so the client\'s Proposal page shows the signature.</span></div><div class="row" style="align-items:flex-end">' + field('qs-name', 'Signed by', sg ? sg.name : c.contact || '') + field('qs-date', 'Date signed', sg ? sg.date : '', 'date') + btn('Save', 'q-signed', { cid: c.id }) + (sg ? btn('Remove', 'q-signed-clear', { cid: c.id }, 'quiet') + btn('Cancel', 'q-signed-edit', {}, 'quiet') : '') + '</div></div>';
}
const longDate = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fullAt = v => v ? new Date(v).toLocaleString('en-SG', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (Singapore time)' : '';
/* the acceptance record at the end of an accepted proposal: the typed signature, or a note when it was confirmed outside the portal */
function signBlock(c) {
  const q = c.quote, a = q.acceptedBy, terms = (a && a.terms) || q.terms;
  if (a && a.name) return '<div class="card stack signblock"><span class="eyebrow">Signature</span><div class="sig">' + esc(a.name) + '</div><div class="sigline"></div><p class="small" style="margin:0"><b>' + esc(a.name) + '</b>' + (a.email ? ' (' + esc(a.email) + ')' : '') + ', for ' + esc(c.company) + '</p><p class="small muted" style="margin:0">Signed in the client portal on ' + fullAt(a.at) + (terms ? ', agreeing to this proposal and the Terms and Conditions above.' : ', agreeing to this proposal.') + '</p></div>';
  if (q.signed) return '<div class="card stack signblock"><span class="eyebrow">Signature</span><div class="sig">' + esc(q.signed.name) + '</div><div class="sigline"></div><p class="small" style="margin:0"><b>' + esc(q.signed.name) + '</b>, for ' + esc(c.company) + '</p><p class="small muted" style="margin:0">Signed on ' + longDate(q.signed.date) + (terms ? ', agreeing to this proposal and the Terms and Conditions above.' : ', agreeing to this proposal.') + ' Gioia keeps the signed copy.</p></div>';
  return '<div class="card stack signblock"><span class="eyebrow">Acceptance</span><p class="small" style="margin:0"><b>Accepted' + (q.acceptedAt ? ' on ' + fullAt(q.acceptedAt) : '') + '</b> for ' + esc(c.company) + '.</p><p class="small muted" style="margin:0">This proposal was confirmed with Gioia outside the portal, so there is no online signature here.' + (terms ? ' The Terms and Conditions above apply.' : '') + '</p></div>';
}
function proposalPage(c0, rn, record) {
  const c = rn ? L.pseudo(c0, rn) : c0, rd = { rid: rn ? rn.id : '' }, from0 = rn ? L.rnFrom(c0, rn) : 1;
  const q = c.quote, B = S.brand, sched = L.schedule(c), m1 = invTotal(c, 1), dep = L.depositAmt(c), depI = L.depositInv(c0), total = L.contractTotal(c);
  const welcome = q.welcome || (rn ? '' : B.welcome) || '', from = (B.company || 'GIOIA').replace(/ PRIVATE LIMITED| PTE\.? LTD\.?/i, '');
  const status = record ? '<div class="banner"><span class="big">' + I('tick') + '</span><div><h2 style="font-size:24px">The proposal you accepted</h2><p style="margin:4px 0 0">' + (q.acceptedBy && q.acceptedBy.name ? 'Signed by ' + esc(q.acceptedBy.name) + ' on ' + fullAt(q.acceptedBy.at) + '.' : q.signed ? 'Signed by ' + esc(q.signed.name) + ' on ' + longDate(q.signed.date) + '.' : q.acceptedAt ? 'Accepted on ' + fullAt(q.acceptedAt) + '.' : 'Accepted.') + '</p></div></div>' : q.status === 'accepted' ? '<div class="banner">' + '<span class="big">' + I('tick') + '</span><div><h2 style="font-size:24px">' + (rn ? 'Renewal accepted, thank you' : 'Accepted, thank you') + '</h2><p style="margin:4px 0 0">' + (q.acceptedBy && q.acceptedBy.name ? 'Signed by ' + esc(q.acceptedBy.name) + ' on ' + fmtAt(q.acceptedBy.at) + (q.acceptedBy.terms ? ', agreeing to the Terms and Conditions' : '') + '. ' : '') + (rn ? 'The new months are now in your deliverables, and their invoices are below.' : 'Your first invoice is below. Your deliverables are open now.') + '</p></div></div>' : q.status === 'declined' ? '<div class="card stack"><h2>You declined this proposal</h2><p class="muted" style="margin:0">Thank you for letting us know. If you change your mind, just tell us and we will send an updated proposal here.</p></div>' : q.status === 'changes' ? '<div class="card stack"><h2>Changes requested</h2><p style="margin:0">' + esc(lastResp(q, 'changes')) + '</p><p class="muted small" style="margin:0">We are working on an updated proposal and will let you know when it is here.</p></div>' : (q.version || 1) > 1 ? '<div class="card stack"><h2>Updated proposal, version ' + q.version + '</h2>' + (lastResp(q, 'changes') ? '<p class="muted" style="margin:0">You asked: "' + esc(lastResp(q, 'changes')) + '"</p>' : '') + '</div>' : '';
  const svcCard = s => '<div class="pcard"><div class="row between" style="align-items:flex-start;flex-wrap:nowrap"><div><span class="eyebrow">' + (s.billing === 'once' ? 'One-time' : 'Monthly') + '</span><h3>' + esc(short(s)) + '</h3></div><div class="right"><b class="num" style="font:600 22px var(--display)">' + sm(s.price) + '</b><br><span class="small muted">' + (s.billing === 'once' ? 'in ' + mName(c, 1) : 'per month') + '</span>' + (rn && L.ql(c0, s.id) && curPrice(c0, L.ql(c0, s.id)) !== s.price ? '<br><span class="small muted">was ' + sm(curPrice(c0, L.ql(c0, s.id))) + '</span>' : rn && !L.ql(c0, s.id) ? '<br><span class="chip">New</span>' : '') + '</div></div><ul>' + s.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' + (s.note ? '<p class="small muted" style="margin:0">' + esc(s.note) + '</p>' : '') + '</div>';
  const steps = rn ? [['Accept the renewal', 'Tick the terms and type your name below.'], ['First renewal invoice', 'Invoice ' + L.invNo(S.invFormat, c0.quote.no, from0) + ' for ' + sm(m1) + ', due ' + due(c, 1) + '.'], ['Work continues', mName(c, 1) + ', in the same deliverables.']] : [['Accept the proposal', 'Tick the terms and type your name below.'], ...(dep ? [['Deposit', 'Invoice ' + q.no + '-D for ' + sm(dep) + ', ready in your portal as soon as you accept. Preparation starts once it is paid. ' + L.depUse(c)]] : []), ['First invoice', 'Invoice ' + (L.invNo(S.invFormat, q.no, 1)) + ' for ' + sm(m1) + ', due ' + due(c, 1) + '.'], ['Preparation and kick-off', 'We set up together: logins, brand assets and goals.'], ['Work begins', mName(c, 1) + '.']];
  const act = q.status === 'sent' ? '<div class="card stack accept" id="accept"><h2>' + (rn ? 'Accept this renewal' : 'Accept this proposal') + '</h2><label class="opt"><input type="checkbox" id="qx-agree"><span>' + (B.terms ? 'I have read this proposal and the <a href="#terms" data-a="noop-terms">Terms and Conditions</a> above, and I agree to them on behalf of ' + esc(c.company) + '.' : 'I have read this proposal and agree to it on behalf of ' + esc(c.company) + '.') + '</span></label>' + field('qx-name', 'Your full name, as your signature', '') + '<div class="row">' + btn(I('tick', 'sm') + (rn ? 'Accept renewal' : 'Accept proposal'), 'q-accept-go', rd, 'bigbtn') + btn(I('chat', 'sm') + 'Request changes', 'q-changes-open', rd, 'ghost') + btn('Decline', 'q-decline-open', rd, 'quiet') + '</div><p class="small muted" style="margin:0">Signed as ' + esc(D.me.email) + '. We record your name and the time you accept.</p></div>' : '';
  return '<div class="proposal stack"><div class="phero"><span class="eyebrow">' + (rn ? 'Renewal proposal ' : 'Proposal ') + esc(q.no) + ((q.version || 1) > 1 ? ' · version ' + q.version : '') + ' · ' + esc(q.date) + '</span><h1>' + esc(pname(c)) + '</h1><p class="muted" style="margin:0">' + (rn ? 'To continue from ' + mName(c, 1) + ' to ' + mName(c, q.months) + ', for ' : 'Prepared for ') + esc(c.company) + ' by ' + esc(from) + '</p><div class="row">' + pill(q.status === 'sent' ? 'awaiting' : q.status, q.status === 'sent' ? 'Awaiting your decision' : q.status === 'changes' ? 'Changes requested' : '') + (rn ? btn(I('doc', 'sm') + 'View renewal', 'rn-doc', { cid: c0.id, rid: rn.id }, 'quiet') : btn(I('doc', 'sm') + 'View quotation', 'doc', { type: 'quote', cid: c.id }, 'quiet')) + '</div></div>' + status +
    (welcome && !record ? '<div class="card welcome"><p style="margin:0;white-space:pre-wrap">' + esc(welcome.replace(/\{name\}/g, c.contact || '').replace(/\{company\}/g, c.company)) + '</p></div>' : '') +
    (rn ? progressCard(c0) : '') + '<h2>' + (rn ? 'What we will continue with' : 'What we will do') + '</h2><div class="grid g2">' + q.lines.map(svcCard).join('') + '</div>' +
    '<div class="card stack"><h2>Investment</h2>' + investTable(c, dep, rn, total) + '</div>' +
    (q.status !== 'accepted' ? '<div class="card stack"><h2>What happens next</h2><ol class="nextsteps">' + steps.map(([h, p]) => '<li><b>' + esc(h) + '</b><span class="small muted">' + esc(p) + '</span></li>').join('') + '</ol></div>' : '') +
    (record ? '' : q.status === 'accepted' ? '<h2>Your invoices</h2>' + invoicesTab(c0, true) : rn ? '' : '<div class="stack"><h2>Your client portal</h2><p class="muted" style="margin:0">Once you accept, this is where we work together: you review and approve each piece, send us materials, and see your invoices.</p><div class="grid g3">' + q.lines.map(s => '<div class="wscard" style="cursor:default"><div class="row between"><span class="eyebrow">' + (s.billing === 'once' ? 'One-off' : 'Monthly') + '</span>' + pill('locked', 'Opens after payment') + '</div><h2>' + esc(short(s)) + '</h2><span class="small muted">' + (s.tasks || []).length + ' tasks' + (s.billing === 'monthly' ? ' each month' : '') + '</span></div>').join('') + '</div></div>') +
    (B.terms || q.terms || (q.acceptedBy && q.acceptedBy.terms) ? (q.status === 'sent' ? '<div class="card stack" id="terms"><div class="row between"><h2>Terms and Conditions</h2><span class="small muted">Please read before accepting</span></div><div class="terms tbox">' + termsHtml(B.terms) + '</div></div>' : '<details class="card" id="terms"' + (S.openTerms || record ? ' open' : '') + '><summary class="lab" style="cursor:pointer">' + (q.acceptedBy && q.acceptedBy.terms ? 'Terms and Conditions you agreed to' : 'Terms and Conditions') + '</summary><div class="terms" style="margin-top:10px">' + termsHtml(q.acceptedBy && q.acceptedBy.terms || q.terms || B.terms) + '</div></details>') : '') + (record ? signBlock(c) : '') + act + '</div>';
}
/* a monthly service shows every month of the contract; months not yet paid are locked, with the invoice that opens them */
function portalMonths(c, s) {
  const n = c.quote.months, m = Math.min(Math.max(1, S.pwm || currentMonth(c)), n);
  const tabs = '<div class="tabs" style="border-bottom:1px solid var(--line);overflow-x:auto">' + Array.from({ length: n }, (_, k) => k + 1).map(x => { const i = inv(c, x), paid = i && i.status === 'paid'; return '<button data-a="pwm" data-m="' + x + '" aria-selected="' + (x === m) + '">' + MONTHS[ym(c, x).mo].slice(0, 3) + ' ' + String(ym(c, x).y).slice(2) + (paid ? '' : ' 🔒') + '</button>'; }).join('') + '</div>';
  const i = inv(c, m), planned = c.tasks.filter(t => t.svc === s.id && t.m === m);
  if (i && i.status === 'paid') return { m, tabs, locked: '' };
  return { m, tabs, locked: '<div class="lockbox">' + I('clock') + '<h2>' + esc(mName(c, m)) + ' is locked</h2><p>This month unlocks as soon as invoice <b>' + esc(m > 1 && inv(c, m - 1) ? inv(c, m - 1).no : i ? i.no : '') + '</b>' + (m > 1 && inv(c, m - 1) ? ' for ' + esc(mName(c, m - 1)) + ' (' + sm(invTotal(c, m - 1)) + ')' : i ? ' (' + sm(invTotal(c, m)) + ')' : '') + ' is paid.' + (planned.length ? ' Here is what is planned:' : '') + '</p>' + (planned.length ? '<ul class="planned">' + planned.map(t => '<li>' + esc(t.title) + '</li>').join('') + '</ul>' : '') + (i && i.status !== 'void' ? '<div>' + btn(I('doc', 'sm') + 'View invoice', 'doc', { type: 'inv', m, cid: c.id }, 'ghost') + '</div>' : '') + '</div>' };
}
// Tasks across all of the client's projects (the default when there is more than one); a project at the top shows just that one
function portalTasksAll(c) {
  const ps = cProjects().filter(p => hasAccess(p)), multi = ps.length > 1;
  const rows = ps.flatMap(p => p.tasks.filter(t => canSee(p, t) && inSel(everyone(p), tB(p, t))).map(t => ({ c: p, t }))).sort((a, b) => cRank(a.t) - cRank(b.t) || ((a.t.due || '9') < (b.t.due || '9') ? -1 : 1));
  const shown = S.ptg ? rows.filter(r => tGroup(r.t) === S.ptg) : rows;
  const kts = ps.map(p => { const kt = komTodos(p, everyone(p)); return kt.length ? komTodoRows(p, kt.map(x => Object.assign({}, x, { sub: (multi ? pname(p) + ' · ' : '') + x.sub }))) : ''; }).join('');
  return '<div class="row between" style="align-items:flex-end"><div><h1>Tasks</h1><p class="muted" style="margin:4px 0 0">Everything across your ' + ps.length + ' projects. Choose a project at the top to see just that one, with its deliverables.</p></div>' + mineToggle(c) + '</div>' +
    (kts ? '<div class="card cabox"><h3 style="margin:0 0 6px">For your KOM campaign</h3>' + kts + '</div>' : '') +
    chipsHtml(rows.map(r => r.t), S.ptg, 'p-group', CGROUPS) + taskTable(shown, 'proj');
}
function portalTasks(c) {
  const ids = wsList(c).map(s => s.id); if (S.pws && !ids.includes(S.pws)) S.pws = '';
  const ps = S.pws ? ql(c, S.pws) : null, pm = ps && ps.billing === 'monthly' && !ps.adhoc ? portalMonths(c, ps) : null;
  const all = c.tasks.filter(t => canSee(c, t) && (!S.pws || t.svc === S.pws) && (!pm || t.m === pm.m) && inSel(everyone(c), tB(c, t))).sort((a, b) => cRank(a) - cRank(b) || ((a.due || '9') < (b.due || '9') ? -1 : 1));
  const shown = S.ptg ? all.filter(t => tGroup(t) === S.ptg) : all;
  const kt = komTodos(c, everyone(c));
  return '<div class="row between" style="align-items:flex-end"><div><h1>Tasks</h1><p class="muted" style="margin:4px 0 0">Review work, send what\'s needed and give your approvals.</p></div>' + mineToggle(c) + '</div>' + (kt.length ? '<div class="card cabox"><h3 style="margin:0 0 6px">For your KOM campaign</h3>' + komTodoRows(c, kt) + '</div>' : '') +
    '<label class="wsselect" for="p-ws">' + I('layers') + '<span style="flex:1;display:flex;flex-direction:column"><span class="small muted">Deliverable</span><select id="p-ws" data-pws="1"><option value="">All deliverables</option>' + wsList(c).map(s => '<option value="' + esc(s.id) + '"' + (S.pws === s.id ? ' selected' : '') + '>' + esc(short(s)) + '</option>').join('') + '</select></span></label>' +
    (S.pws && isEngWs(c, S.pws) ? engageCard(c, engBrands(c)) : '') + (S.pws && isEngWs(c, S.pws) && !all.length ? '' : (pm ? pm.tabs : '') + (pm && pm.locked ? pm.locked : chipsHtml(all, S.ptg, 'p-group', S.role === 'client' ? CGROUPS : null) + taskTable(shown.map(t => ({ c, t })), 'assignee')) + '<p class="small muted" style="margin:0">' + (pm ? 'Each month unlocks once its invoice is paid.' : 'Choose a deliverable to see it month by month.') + '</p>');
}
function portalShell() {
  const c = client(), open = c.tasks.filter(t => canSee(c, t));
  if (!hasAccess(c)) {
    if (!['proposal', 'details', 'help'].includes(S.ptab)) S.ptab = 'proposal';
    const ptabs = [['proposal', c.quote.status === 'accepted' ? 'Proposal and invoices' : 'Your proposal', 'doc'], ['details', 'My details', 'user'], ['help', 'Help', 'help']];
    PTABS = ptabs.map(x => x.slice(0, 3));
    const pbody = S.ptab === 'help' ? helpPage() : S.ptab === 'details' ? '<h1>My details</h1><div class="card stack" style="max-width:560px">' + field('d-company', 'Company', c.company) + field('d-contact', 'Contact person', c.contact) + field('d-phone', 'Phone', c.phone) + field('d-website', 'Website', c.website) + '<p class="small muted" style="margin:0">Signed in with Google.</p><div>' + btn('Save details', 'save-details') + '</div></div>' + emailPrefCard() : proposalPage(c);
    return '<div class="app"><aside class="side"><div class="logo">' + logoImg('white', 46) + '<span class="desk">Client portal</span></div><div class="sidelab">' + esc(c.company) + '</div>' + ptabs.map(([k, l, ic]) => '<button class="nav" data-a="ptab" data-t="' + k + '" aria-current="' + (S.ptab === k) + '">' + I(ic) + '<span class="lbl">' + l + '</span></button>').join('') + '</aside><div class="main"><header class="topbar"><div class="row" style="gap:10px">' + logoTile(c.company, c.logo, 'width:36px;height:36px;font-size:13px;border-radius:8px') + '<b>' + esc(c.company) + '</b>' + '</div>' + topRight() + '</header>' + projBar(c) + '<main class="page">' + pbody + '</main></div></div>';
  }
  const ev = everyone(c), awaiting = open.filter(t => t.status === 'awaiting' && inSel(ev, tB(c, t))), tosend = open.filter(t => ['cdraft', 'creview'].includes(t.status) && inSel(ev, tB(c, t))), kt = komTodos(c, ev);
  // the badges always count the person's own items
  const mA = open.filter(t => t.status === 'awaiting' && ownT(c, t)).length, mT = open.filter(t => ['cdraft', 'creview'].includes(t.status) && ownT(c, t)).length, mK = komTodos(c).length, tN = cProjects().length > 1 && S.pall !== false ? cProjects().reduce((z, p) => { const w = cWaiting(p); return z + w.awaiting.length + w.kt.length; }, 0) : mA + mK, n = cProjects().length > 1 ? cProjects().reduce((a, p) => a + cWaitN(p), 0) : mA + mT + mK;
  const rp = L.renewals(c).find(r => ['sent', 'changes', 'declined'].includes(r.status)) || (S.ptab === 'renewal' && L.renewals(c).filter(r => r.status === 'accepted').pop());
  if (S.ptab === 'renewal' && !rp) S.ptab = 'overview';
  const tabs = [['overview', 'Overview', 'home'], ...(rp ? [['renewal', 'Renewal proposal', 'refresh']] : []), ...(komOn(c) ? [['koms', 'KOMs', 'camera']] : []), ['calendar', 'Calendar', 'cal'], ['workspaces', 'Deliverables', 'layers'], ['tasks', 'Tasks', 'check'], ...(Object.keys(c.reports || {}).length || Object.keys(c.adReports || {}).length || leadMonths(c).length ? [['reports', 'Reports', 'chart']] : []), ['files', 'Files', 'folder'], ['invoices', 'Invoices', 'receipt'], ...(c.quote.status === 'accepted' ? [['proposal', 'Proposal', 'doc']] : []), ['details', 'My details', 'user'], ['help', 'Help', 'help']];
  PTABS = tabs.map(x => x.slice(0, 3));
  const curTab = S.ptab === 'task' ? 'tasks' : S.ptab;
  let body;
  if (S.ptab === 'task') body = taskPage(c, c.tasks.find(x => x.id === S.tid));
  else if (S.ptab === 'overview' && cProjects().length > 1 && S.pall !== false) body = leadsNudge() + (rp && rp.status === 'sent' ? '<div class="card row between prepcard"><span class="row" style="gap:12px;flex-wrap:nowrap">' + I('refresh') + '<span><b>Your renewal proposal is ready</b></span></span>' + btn('View renewal', 'ptab', { t: 'renewal' }) + '</div>' : '') + mineToggleBar(c) + clientHome();
  else if (S.ptab === 'overview') body = leadsNudge() + (rp && rp.status === 'sent' ? '<div class="card row between prepcard"><span class="row" style="gap:12px;flex-wrap:nowrap">' + I('refresh') + '<span><b>Your renewal proposal is ready</b><br><span class="small muted">' + rp.months + ' more months, ' + mName(c, c.quote.months + 1) + ' to ' + mName(c, c.quote.months + rp.months) + '. Have a look and let us know.</span></span></span>' + btn('View renewal', 'ptab', { t: 'renewal' }) + '</div>' : '') + mineToggleBar(c) + clientOverview(c, open, awaiting, tosend);
  else if (S.ptab === 'renewal') body = proposalPage(c, rp);
  else if (S.ptab === 'proposal') body = proposalPage(c, null, true);
  else if (S.ptab === 'workspaces') body = '<h1>Deliverables</h1>' + wsCards(c);
  else if (S.ptab === 'tasks') body = cProjects().length > 1 && S.pall !== false ? portalTasksAll(c) : portalTasks(c);
  else if (S.ptab === 'koms') body = '<h1>KOMs</h1>' + (komOn(c) ? komTab(c) : '<p class="muted">This project has no KOMs.</p>');
  else if (S.ptab === 'calendar') body = '<div class="row between" style="align-items:flex-end"><h1>Calendar</h1>' + mineToggle(c) + '</div>' + calendarHtml('client');
  else if (S.ptab === 'reports') body = reportsPage(c, false);
  else if (S.ptab === 'files') body = '<h1>Files</h1>' + filesTab(c);
  else if (S.ptab === 'invoices') body = '<h1>Invoices</h1>' + invoicesTab(c, true);
  else if (S.ptab === 'help') body = helpPage();
  else body = '<h1>My details</h1><div class="card stack" style="max-width:560px">' + field('d-company', 'Company', c.company) + field('d-contact', 'Contact person', c.contact) + field('d-phone', 'Phone', c.phone) + field('d-website', 'Website', c.website) + '<p class="small muted" style="margin:0">Signed in with Google.</p><div>' + btn('Save details', 'save-details') + '</div></div>' + emailPrefCard();
  const side = '<aside class="side"><div class="logo">' + logoImg('white', 46) + '<span class="desk">Client portal</span></div><div class="sidelab">' + esc(c.company) + '</div>' + tabs.map(([k, l, ic]) => '<button class="nav" data-a="ptab" data-t="' + k + '" aria-current="' + (curTab === k) + '">' + I(ic) + '<span class="lbl">' + l + '</span>' + (k === 'renewal' && rp.status === 'sent' ? '<span class="badge">1</span>' : k === 'overview' && n ? '<span class="badge">' + n + '</span>' : k === 'tasks' && tN ? '<span class="badge">' + tN + '</span>' : k === 'koms' && mK ? '<span class="badge">' + mK + '</span>' : '') + '</button>').join('') + '</aside>';
  return '<div class="app">' + side + '<div class="main"><header class="topbar"><div class="row" style="gap:10px">' + logoTile(c.company, c.logo, 'width:36px;height:36px;font-size:13px;border-radius:8px') + '<b>' + esc(c.company) + '</b>' + (S.clients.length > 1 ? '' : '<span class="small muted">' + esc(pname(c)) + '</span>') + '</div>' + topRight() + '</header>' + projBar(c) + '<main class="page">' + body + '</main></div></div>';
}
/* ---------- drawers ---------- */
// the client's Approve / Request changes buttons, with how many revision rounds are left
function decideBtns(t) {
  const r = t.rounds || 0, used = r >= 2;
  return '<div class="grid g2">' + btn(I('tick') + 'Approve', 't-approve', { id: t.id }, 'block bigbtn') + btn(I('chat') + (r === 1 ? 'Request final changes' : 'Request changes'), 't-changes', { id: t.id }, 'ghost block bigbtn', used) + '</div>' +
    '<p class="small muted" style="margin:0;text-align:center">' + (used ? 'Additional changes are quoted separately. Contact project manager for details.' : r === 1 ? 'You have 1 revision round left' : 'You have 2 revision rounds') + '</p>';
}
// fetch the task's own full record (newest activity first decides when to refresh it)
function loadTaskLog(c, t) {
  if (!c || !staff()) return;
  const mark = t.id + '|' + (S.feed[0] ? S.feed[0].at + S.feed.length : '') + '|' + (t.history || []).length;
  if (S.tlogMark === mark) return; S.tlogMark = mark;
  fetch('/api/task-log?cid=' + encodeURIComponent(c.id) + '&tid=' + encodeURIComponent(t.id)).then(r => r.json()).then(d => {
    if (!d || !d.list || S.tlogMark !== mark) return; const was = JSON.stringify(S.tlog && S.tlog.tid === d.tid ? S.tlog.list : null); S.tlog = d; if (JSON.stringify(d.list) !== was && S.tid === t.id) render();
  }).catch(() => {});
}
function timelineHtml(t, c) {
  // the task's full record: steps, files, comments, assignment and dates, oldest first
  const v = viewer(), title = '"' + t.title + '"';
  const own = S.tlog && S.tlog.tid === t.id ? S.tlog.list : null;
  const fd = (own || (c ? S.feed.filter(e => e.cid === c.id && (e.tid === t.id || (!e.tid && /^(uploaded|shared a link|deleted) /i.test(e.text || '') && String(e.text).includes(title)))) : [])).filter(e => !e.priv && !e.rem && canRead(e, v) && !/\bfees?\b|^Paid you |payment of /i.test(e.text || ''));
  loadTaskLog(c, t);
  const ats = new Set(fd.map(e => e.at));
  const qt = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tidy = x => String(x || '').replace(new RegExp(',? (on|to|from|in) ' + qt + '(?=$|[:,.]| \\()', 'g'), '').replace(new RegExp(qt, 'g'), 'this task').replace(/\s+$/, '');
  const rows = [...(t.history || []).filter(h => !ats.has(h.at)).map(h => ({ at: h.at, title: h.text, who: h.by })),
    ...fd.map(e => ({ at: e.at, title: tidy(personal(e).text), who: e.client && c.contact ? c.contact : e.who, internal: e.internal }))]
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  // newest first; what comes next sits at the very top
  const all = (S.tlAll || {})[t.id], shown = all ? rows : rows.slice(0, 5), nx = nextStep(t);
  const steps = shown.map(r => ['on', r.title, r.who + (r.internal ? ' · team only' : ''), fmtAt(r.at)]);
  if (nx) steps.unshift(['', 'Next: ' + nx[0], nx[1], '']);
  if (!steps.length) return '<p class="small muted" style="margin:0">No activity yet.</p>';
  return (rows.length > 5 ? '<div class="row between" style="margin-bottom:8px"><span class="small muted">' + (all ? 'All ' + rows.length + ' entries' : 'Latest 5 of ' + rows.length) + '</span><button class="link" data-a="tl-all" data-id="' + t.id + '">' + (all ? 'Show latest only' : 'Show all') + '</button></div>' : '') +
    '<div class="tl">' + steps.map(([on, title, sub, at]) => '<div class="tls"><span class="dot ' + on + '">' + (on ? I('tick', 'sm') : '') + '</span><div><b>' + esc(title) + '</b><div class="small muted">' + esc(sub) + '</div></div><span class="small muted">' + at + '</span></div>').join('') + '</div>';
}
const tpw = (id, h) => h ? '<div id="' + id + '" class="stack" style="gap:inherit">' + h + '</div>' : '';

/* ---------- live stream sessions: one task per session; schedule, streamer, promotion and results on the task ---------- */
const liveCfg = (c, svc) => { const s = ql(c, svc), k = (S.catalogue || []).find(z => z.id === svc); if (!((s && s.live) || (k && k.live))) return null; return { rate: (s && s.liveRate) || (k && k.liveRate) || 30, pct: (s && s.livePct) || (k && k.livePct) || 25 }; };
const isLive = (c, t) => !!(t && (t.live || liveCfg(c, t.svc)));
const t12 = h => { if (!/^\d{2}:\d{2}$/.test(h || '')) return ''; let [a, b] = h.split(':').map(Number); const pm = a >= 12; a = a % 12 || 12; return a + ':' + String(b).padStart(2, '0') + (pm ? 'pm' : 'am'); };
const wkDate = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\w+) /, '$1, ') : '';
const hrsBetween = (a, b) => { if (!/^\d{2}:\d{2}$/.test(a || '') || !/^\d{2}:\d{2}$/.test(b || '')) return ''; let d = (+b.slice(0, 2) * 60 + +b.slice(3)) - (+a.slice(0, 2) * 60 + +a.slice(3)); if (d <= 0) d += 1440; return Math.round(d / 60 * 100) / 100; };
const isStreamer = z => !!z && (z.kind === 'streamer' || !!z.streams);
const livePct = (c, t) => { const v = (t && t.live) || {}; return v.pct !== undefined && v.pct !== '' ? v.pct : (liveCfg(c, t.svc) || { pct: 25 }).pct; };
const briefFiles = t => (t.files || []).filter(f => /^Brief · /.test(f.name || ''));
// a streamer's pay: their tier in Settings (or the rate in their Details), changeable for one session
const tierOf = id => { const m = member(id) || {}, t = (S.tiers || []).find(z => z.id === m.tier); return t ? { rate: t.rate, pct: t.pct, name: t.name } : { rate: m.rate || 0, pct: 25, name: '' }; };
const lvNum = (v, k, d) => v[k] !== undefined && v[k] !== '' ? +v[k] : d;
function livePay(c, t) { const v = t.live || {}, cfg = Object.assign({}, liveCfg(c, t.svc) || { rate: 30, pct: 25 }, { pct: livePct(c, t) }), r2 = n => Math.round(n * 100) / 100; if (!(v.hours > 0) || v.sales === '' || v.sales === undefined) return null;
  const ti = tierOf(v.streamer), srate = lvNum(v, 'srate', lvNum(v, 'rate', ti.rate)), spct = v.buddy ? 0 : lvNum(v, 'spct', ti.pct), lpct = v.buddy && v.lead ? lvNum(v, 'lpct', tierOf(v.lead).pct) : 0;
  const comm = r2(v.sales * cfg.pct / 100), base = r2(v.hours * cfg.rate), pay = r2(v.hours * srate + v.sales * spct / 100), lpay = r2(v.sales * lpct / 100), bill = r2(base + comm);
  return { cfg, comm, base, bill, srate, spct, lpct, pay, lpay, keep: r2(bill - pay - lpay) }; }
/* ---------- KOMs: the directory, a project's shortlist, visits step by step and reels ---------- */
const ntile = (ic, tone, label, v) => '<div class="ktile ' + tone + '"><span class="kico">' + I(ic) + '</span><div><span class="klab">' + label + '</span><b class="num">' + esc(String(v)) + '</b></div></div>';
/* ---------- KOMs: the directory, a project's shortlist, visits step by step and reels, for each brand on the project ---------- */
const kdir = id => (S.koms || []).find(k => k.id === id);
// a project runs KOMs as soon as one of its services is ticked Includes visits (or it already has a KOM campaign)
const komOn = c => !!(c && (c.hasVisits || (c.kom && kBrands(c).length)));
const komCfg = c => { const k = Object.assign({ intro: '', insDays: 7, limit: 0, reelDays: 7, rounds: 2, postDays: 3, brief: '', tags: '', shoot: '', manager: '', outlets: [], pay: 'free', fee: 0, onsite: 0, list: [], eng: {}, brands: {} }, (c && c.kom) || {}); k.engage = Object.assign({ min: 30, goals: {}, reels: [] }, k.engage || {}); return k; };
// a brand is a service on the project ticked Includes visits
const kBrands = c => (c && c.komBrands) || [];
// a visit offered to either brand has svc '' and either: true; evS(e) gives '*' for it
// each brand of a KOM campaign gets its own colour on the calendar
const BRAND_COL = ['#c25a78', '#2f8a7b', '#b07a1a', '#2f5f9e']; // same colours as the brand cards on the KOM pages (bc0 pink, bc1 blue-green, bc2 amber)
const brandIdx = (c, e) => !e || !komOn(c) || kBrands(c).length < 2 ? -1 : e.either ? -2 : Math.max(0, kBrands(c).findIndex(b => b.id === e.svc));
const evS = e => e && e.either ? '*' : (e && e.svc) || '';
const brandOf = (c, svc) => { if (svc === '*') return kBrands(c).map(b => brandOf(c, b.id)).join(' or '); const b = kBrands(c).find(z => z.id === svc) || kBrands(c)[0]; return b ? b.name.replace(/\s*KOMs?\s*Campaigns?.*$/i, '').trim() || b.name : c.company; };
// the rules for one brand: its own outlets, tags, brief and what to shoot, else the campaign's
const kRules = (c, svc) => { const k = komCfg(c), b = k.brands[svc] || {}; return Object.assign({}, k, { outlets: (b.outlets && b.outlets.length) ? b.outlets : k.outlets, tags: b.tags || k.tags, brief: b.brief || k.brief, shoot: b.shoot || k.shoot }); };
// visits per KOM for a brand (Campaign rules): which visit this one is, and whether it goes past the package
const kVisitInfo = (c, kid, svc, skip) => { if (!kid || !svc || svc === '*') return null; const r = L.kVisitRule(c, svc), used = L.kVisitsUsed(c, kid, svc, skip); return { visits: r.visits, mgrFirst: r.mgrFirst, used, n: used + 1, over: !!r.visits && used >= r.visits }; };
// admins see a warning before booking past the package; returns true to go ahead (with over), false to stop
const overOk = (c, kid, svc, skip) => { const v = kVisitInfo(c, kid, svc, skip); if (!v || !v.over) return true; const name = (kdir(kid) || {}).name || 'She'; if (!isAdmin()) { toast(name + ' has already had her ' + v.visits + ' ' + brandOf(c, svc) + ' visits in the package. Only an admin can book an extra visit.'); return false; } return confirm(name + ' has already had her ' + v.visits + ' ' + brandOf(c, svc) + ' visit' + (v.visits === 1 ? '' : 's') + ' in the package.\n\nBook this as an extra visit anyway?'); };
const komPicked = c => komCfg(c).list.filter(z => z.state === 'picked');
const engBrands = c => kBrands(c).length ? kBrands(c) : (c.engSvcs || []).map(id => ({ id, name: c.company }));
const isEngWs = (c, id) => (c.engSvcs || []).includes(id);
const ekey = (kid, svc) => svc ? svc + ':' + kid : kid;
const komEng = (c, kid, svc) => { const k = komCfg(c), g = Object.assign({ pay: k.pay || 'free', amount: k.fee || 0, product: '', note: '' }, k.eng[ekey(kid, svc)] || {}); g.reel = Object.assign({ status: 'waiting', drafts: [], rounds: [] }, g.reel || {}); return g; };
const igUrl = h => h ? 'https://www.instagram.com/' + h : '', ttUrl = h => h ? 'https://www.tiktok.com/@' + h : '';
const komLinks = k => [k.ig ? '<a href="' + esc(igUrl(k.ig)) + '" target="_blank" rel="noopener">@' + esc(k.ig) + '</a>' : '', k.tiktok ? '<a href="' + esc(ttUrl(k.tiktok)) + '" target="_blank" rel="noopener">TikTok</a>' : ''].filter(Boolean).join(' · ');
const VST = { asking: ['Asking the KOM for times', 'gold'], proposed: ['Times offered · client to confirm', 'gold'], counter: ['Client suggested a time', 'gold'], confirmed: ['Booked', 'info'], done: ['Done', 'ok'], cancelled: ['Cancelled', 'lock'], hold: ['On hold', 'lock'] };
const vpill = e => { const v = e.noshow ? ['Didn\'t turn up', 'crit'] : VST[e.status] || VST.confirmed; return '<span class="pill ' + v[1] + '">' + esc(v[0]) + '</span>'; };
const vwhen = e => e.date ? dshort(e.date) + (e.time ? ', ' + hm(e.time) + (e.end ? '–' + hm(e.end) : '') : '') : e.month ? 'In ' + MONTHS[+e.month.slice(5, 7) - 1] + ' ' + e.month.slice(0, 4) : 'No date yet';
const daysTo = d => d ? Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(TODAY + 'T00:00:00Z')) / 864e5) : null;
const isoPlus = (d, n) => { const z = new Date(d + 'T00:00:00Z'); z.setUTCDate(z.getUTCDate() + n); return z.toISOString().slice(0, 10); };
const kd5 = (c, kid) => (c.events || []).filter(e => e.kid === kid);
/* The WhatsApp messages to KOMs. Admins can edit each one under KOMs → Message templates.
   {placeholders} are filled in from the visit and the campaign rules. A line whose placeholder has nothing to fill is left out,
   and so is a *Heading* line when the line under it is left out. */
const KMSG = [
  ['welcome', 'Welcome and check availability', 'The first time you check a KOM\'s availability on a project', `Hi {name}, this is {me} from Gioia.

Congratulations! You have been selected for the {campaign} with {brands}. We are so happy to have you on board.

*About the campaign*
{about}
Media brief: {brief}

To start, we would love to book your first visit to {brand}{for_treatment}. Could you send us 3 dates and times in {month} that work for you?
{outlet_line}

Thank you, and welcome!`],
  ['ask', 'Check availability', 'Later visits', `Hi {name}, this is {me} from Gioia.
We would love to book your visit to {brand}{for_treatment}.
Could you send us 3 dates and times in {month} that work for you?
{outlet_line}
Thank you!`],
  ['check', 'The client suggested another time', 'When the client suggests their own time', `Hi {name}, {brand} could not make the times you offered.
Would {date} at {venue} work for you instead?
Their note: "{client_note}"
If not, please send us 2 or 3 other times. Thank you!`],
  ['conf', 'Visit confirmation', 'Send confirmation', `Hi {name}, your visit is confirmed! Here are the details:

*{brand}*
Date: {date}
Venue: {venue}
Treatment: {treatment}
Onsite: {onsite}

*What to shoot*
{shoot}
Media brief: {brief}
*When you post IG stories or highlights*
{tags}

See you there! Reply here if anything changes.`],
  ['d3', '3 days before', '3-day reminder', `Hi {name}, a reminder that your visit to {brand} is in 3 days: {date} at {venue}.
Media brief: {brief}
Let us know if anything changes. See you soon!`],
  ['d1', 'The day before', 'Reminder for tomorrow', `Hi {name}, see you tomorrow at {brand}! {date} at {venue}.
{onsite} will meet you there.
Please arrive 10 minutes early. Reply here if anything changes.`],
  ['day', 'On the day: reel deadline', 'Reel deadline reminder (filming visits)', `Thank you for coming today, {name}!
A reminder that your draft reel is due by {due}. {brand} will review it before you post.`],
  ['d2', '2 days after: reel check', 'Check reel status', `Hi {name}, hope you enjoyed your visit to {brand}!
A gentle reminder that your draft reel {due_when}. Can we check if the draft will be ready soon?`],
  ['changes', 'Changes from the client', 'Send her the changes', `Hi {name}, {brand} has reviewed your reel. They would like these changes:

{changes}

Please send us the new version tomorrow. Thank you!`],
  ['go', 'Approved: schedule the post', 'Tell her to post', `Hi {name}, great news: {brand} has approved your reel!

Please schedule to post it on {post_date}.
{tags}

Send us the link once it is up. Thank you!`],
  ['insights', 'Insights screenshot', 'Ask for her insights', `Hi {name}, thank you for posting your {brand} reel!

Could you send us a screenshot of the post's insights (views, reach, likes, comments, shares and saves)? It goes into {brand}'s campaign report.

Thank you!`]
];
const KVARS = [['name', 'KOM\'s first name'], ['me', 'Your first name'], ['campaign', 'Project name'], ['brands', 'All brands on the project'], ['brand', 'This brand'], ['about', 'About the campaign (Campaign rules)'], ['brief', 'Media brief link'], ['month', 'Month of the visit'], ['outlet_line', 'The venue, or the outlets to choose from'], ['treatment', 'Treatment on the visit'], ['for_treatment', '" for the …" treatment, or nothing'], ['date', 'Date and time'], ['venue', 'Outlet'], ['onsite', 'Onsite manager (filming visits)'], ['shoot', 'What to shoot (filming visits)'], ['tags', 'Posting rules'], ['due', 'Draft reel due date'], ['due_when', 'When the draft is due, in words'], ['client_note', 'The client\'s note'], ['changes', 'The client\'s changes'], ['post_date', 'Date to post']];
const KINLINE = ['for_treatment'];
const kmTpl = k => ((S.komMsgs || {})[k]) || (KMSG.find(z => z[0] === k) || [])[3] || '';
function kmFill(tpl, v) {
  const out = [], lines = String(tpl).split('\n');
  lines.forEach(l => { const keys = (l.match(/\{(\w+)\}/g) || []).map(z => z.slice(1, -1));
    if (keys.some(k => k in v && !v[k] && !KINLINE.includes(k))) { if (out.length && /^\*[^*]+\*$/.test(out[out.length - 1].trim())) out.pop(); return; }
    out.push(l.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m)); });
  // a heading with nothing under it goes too, and blank lines never double up
  return out.filter((l, i, a) => !(/^\*[^*]+\*$/.test(l.trim()) && (i === a.length - 1 || !a[i + 1].trim()))).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const monthName = ym => { if (!/^\d{4}-\d{2}/.test(ym || '')) return ''; return MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); };
function komVars(c, e) {
  const k = kRules(c, e.svc), kd = kdir(e.kid) || { name: e.kom || '' }, pk = komCfg(c), film = e.film !== false, mgr = film ? member(e.manager || k.manager) : null;
  const due = e.date && k.reelDays ? isoPlus(e.date, k.reelDays) : '', left = due ? daysTo(due) : null;
  const sibs = e.status === 'counter' && e.gid ? (c.events || []).filter(z => z.gid === e.gid && z.status === 'counter').sort((a, z) => (a.date + a.time).localeCompare(z.date + z.time)) : null;
  return { name: (kd.name || '').split(' ')[0], me: (member(S.me) || { name: 'Gioia' }).name.split(' ')[0], campaign: pname(c), brands: kBrands(c).map(b => brandOf(c, b.id)).join(' and ') || brandOf(c, evS(e)), brand: brandOf(c, evS(e)),
    about: pk.intro || '', brief: k.brief || '', month: monthName(e.month || e.date) || 'the coming weeks',
    outlet_line: k.outlets.length > 1 ? 'Please include the outlet for each. You are welcome to choose different outlets: ' + k.outlets.join(', ') + '.' : k.outlets.length ? 'The venue is our ' + k.outlets[0] + ' outlet.' : '',
    treatment: e.treatment || '', for_treatment: e.treatment ? ' for the ' + e.treatment : '', date: sibs && sibs.length > 1 ? sibs.map(z => dlong(z.date) + (z.time ? ', ' + hm(z.time) : '')).join(' or ') : e.date ? dlong(e.date) + (e.time ? ', ' + hm(e.time) + (e.end ? ' to ' + hm(e.end) : '') : '') : '', venue: e.outlet || '', onsite: mgr ? mgr.name + (mgr.phone ? ' (' + mgr.phone + ')' : '') : '',
    shoot: film ? k.shoot || '' : '', tags: k.tags || '', due: due ? dlong(due) : '', due_when: !due ? 'will be due soon' : left > 0 ? 'is due in ' + left + (left === 1 ? ' day\'s' : ' days\'') + ' time, as the due date is ' + dlong(due) : left === 0 ? 'is due today, ' + dlong(due) : 'was due on ' + dlong(due),
    client_note: e.cnote || '', changes: '', post_date: '' };
}
// the WhatsApp messages to the KOM, one for each step of a visit
function komMsg(c, e, step) {
  const first0 = step === 'ask' && !kd5(c, e.kid).some(z => z !== e && ((z.sent && z.sent.ask) || z.status !== 'asking')) && !(e.sent && e.sent.ask);
  return kmFill(kmTpl(first0 ? 'welcome' : step), komVars(c, e));
}
function reelMsg(c, kid, step, svc, postOn) {
  const r = komEng(c, kid, svc).reel, last = (r.rounds || []).slice(-1)[0], ev = kd5(c, kid).filter(z => z.svc === svc && z.status === 'done').sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || { kid, svc };
  const v = Object.assign(komVars(c, Object.assign({}, ev, { kid, svc })), { changes: last ? last.note : '', post_date: (postOn || r.postOn) ? dlong(postOn || r.postOn) : '' });
  return kmFill(kmTpl(step === 'changes' ? 'changes' : step === 'insights' ? 'insights' : 'go'), v);
}
// admins edit the message templates; a preview fills them in with a real visit
function kmPreview(text) {
  const c = cAll().find(z => z.kom && (z.events || []).some(e => e.kid)), e = c && ((c.events || []).find(z => z.kid && z.status === 'confirmed') || (c.events || []).find(z => z.kid));
  if (!c || !e) return null;
  return { who: e.kom, text: kmFill(text, Object.assign(komVars(c, Object.assign({}, e, { film: true })), { changes: 'Please mention the skin analysis in the first 5 seconds.', post_date: dlong(isoPlus(TODAY, 3)), client_note: 'Afternoon works better' })) };
}
function kmEditor(M) {
  const key = M.key || 'welcome', def = KMSG.find(z => z[0] === key), cur = M.text !== undefined ? M.text : kmTpl(key), changed = !!(S.komMsgs || {})[key];
  const pv = kmPreview(cur);
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:980px"><div class="row between"><h2>WhatsApp message templates</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div>' +
    '<div class="kmgrid"><div class="stack" style="gap:4px">' + KMSG.map(([k, l, w]) => '<button class="kmitem' + (k === key ? ' on' : '') + '" data-a="km-pick" data-k="' + k + '"><b>' + esc(l) + '</b>' + ((S.komMsgs || {})[k] ? ' <span class="pill gold">Edited</span>' : '') + '<br><span class="small muted">' + esc(w) + '</span></button>').join('') + '</div>' +
    '<div class="stack" style="gap:10px;min-width:0"><div class="field"><label for="km-text">' + esc(def[1]) + '</label><textarea id="km-text" rows="14" style="font-family:inherit">' + esc(cur) + '</textarea></div>' +
    '<p class="small muted" style="margin:0">Click a placeholder to add it where your cursor is. A line whose placeholder has nothing to fill in is left out of the message. *Words between stars* show in bold on WhatsApp.</p>' +
    '<div class="row" style="gap:6px;flex-wrap:wrap">' + KVARS.map(([k, l]) => '<button class="fchip" style="padding:4px 9px;font-size:12px" data-a="km-ins" data-k="' + k + '" title="' + esc(l) + '">{' + k + '}</button>').join('') + '</div>' +
    (pv ? '<div class="field"><span class="lab">Preview, with ' + esc(pv.who) + '\'s visit</span><div class="kmprev" id="km-prev">' + esc(pv.text) + '</div></div>' : '') +
    '<div class="row">' + btn('Save', 'km-save') + (changed ? btn('Go back to the original', 'km-reset', {}, 'quiet') : '') + btn('Close', 'close-modal', {}, 'quiet') + '</div></div></div></div></div>';
}
function komSlSync() { const M = S.modal; if (!M) return; document.querySelectorAll('[data-slk]').forEach(el => { const id = el.dataset.slk; M.sel = (M.sel || []).filter(z => z !== id); if (el.checked) M.sel.push(id); }); }
const waTo = async (phone, txt, who) => { let ph = String(phone || '').replace(/\D/g, ''); if (ph.length === 8) ph = '65' + ph;
  if (ph) window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(txt), '_blank');
  else { try { await navigator.clipboard.writeText(txt); toast('No phone number saved for ' + (who || 'her') + ', so the message is copied. Paste it into WhatsApp.'); } catch (er) { S.modal = { kind: 'invite', text: txt }; render(); } } };
const waBtn = (label, a, d) => btn(I('send', 'sm') + label, a, d, 'ghost sm');
// what happens next on a visit: one or two buttons, with WhatsApp where the KOM needs a message
function visitSteps(c, e) {
  const s = Object.assign({}, e.sent, (e.ticks || {}).inform ? { conf: true } : {}), // an "Inform" ticked by hand or at the switch counts as the confirmation sent
    d = daysTo(e.date), cl = S.role === 'client', id = { id: e.id, cid: c.id };
  if (cl) { if (e.status === 'proposed') { const sib = e.gid ? (c.events || []).filter(z => z.gid === e.gid).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) : [e]; return '<div class="row" style="gap:6px;flex-wrap:wrap">' + sib.map(z => '<button class="calslot" data-a="ev-confirm" data-id="' + z.id + '" data-cid="' + c.id + '">' + vwhen(z) + (z.outlet ? ' · ' + esc(z.outlet) : '') + '<span>Confirm</span></button>').join('') + '<button class="link small" data-a="ev-counter-open" data-id="' + e.id + '" data-cid="' + c.id + '">Suggest another time</button></div>'; }
    return e.status === 'counter' ? '<span class="small muted">Gioia is checking your time with her</span>' : e.status === 'asking' ? '<span class="small muted">Gioia is asking her for her times</span>' : ''; }
  const done = k => s[k] ? '<span class="small ok">' + I('tick', 'sm') + '</span>' : '', b = [];
  if (e.status === 'asking') b.push(waBtn(s.ask ? 'Check availability again' : 'Check availability', 'kv-wa', Object.assign({ step: 'ask' }, id)), btn('Enter her times', 'ev-open', id, 'sm'));
  else if (e.status === 'proposed') b.push('<span class="small muted">Waiting for the client to pick one</span>', btn('Confirm for the client', 'ev-confirm', id, 'quiet sm'));
  else if (e.status === 'counter') { const sib = e.gid ? (c.events || []).filter(z => z.gid === e.gid && z.status === 'counter').sort((a, z) => (a.date + a.time).localeCompare(z.date + z.time)) : [e];
    b.push(waBtn(sib.length > 1 ? 'Ask her about these times' : 'Ask her about this time', 'kv-wa', Object.assign({ step: 'check' }, id)) + done('check'), ...sib.map(z => btn(I('tick', 'sm') + (sib.length > 1 ? 'She can make ' + dshort(z.date) + (z.time ? ', ' + hm(z.time) : '') : 'She can make it'), 'ev-confirm', { id: z.id, cid: c.id }, 'sm')), btn('Offer other times', 'ev-open', id, 'quiet sm')); }
  else if (e.status === 'confirmed' && e.mgrAsk && e.film !== false) b.push(btn(I('user', 'sm') + 'Confirm on-site manager', 'kv-mgr', id, 'sm'), '<span class="small muted">The calendar invite goes out once you confirm who is free</span>');
  else if (e.status === 'confirmed') {
    b.push(waBtn(s.conf ? 'Confirmation sent' : 'Send confirmation', 'kv-wa', Object.assign({ step: 'conf' }, id)) + done('conf'));
    if (e.date && e.time && (d === null || d >= 0)) { const iv = e.invite && !e.invite.cancelled; b.push(btn(I('cal', 'sm') + (iv ? 'Invite sent' : 'Send calendar invite'), 'kv-invite', id, iv ? 'quiet sm' : 'ghost sm') + (iv ? '<span class="small ok">' + I('tick', 'sm') + '</span>' : '')); }
    if (d !== null && d <= 3 && d >= 2) b.push(waBtn('3-day reminder', 'kv-wa', Object.assign({ step: 'd3' }, id)) + done('d3'));
    if (d === 1) b.push(waBtn('Reminder for tomorrow', 'kv-wa', Object.assign({ step: 'd1' }, id)) + done('d1'));
    if (d !== null && d <= 0) b.push(...(e.film !== false ? [waBtn('Reel deadline reminder', 'kv-wa', Object.assign({ step: 'day' }, id)) + done('day')] : []), btn(I('clipboard', 'sm') + 'Session report', 'kv-report', id, 'sm'));
  } else if (e.status === 'done') {
    const r = e.kid ? komEng(c, e.kid, e.svc).reel : {}, last = kd5(c, e.kid).filter(z => z.svc === e.svc && z.status === 'done' && z.date).sort((x, y) => y.date.localeCompare(x.date))[0];
    if (e.kid && d !== null && d <= -2 && last === e && !['review', 'approved', 'posted'].includes(r.status)) b.push(waBtn('Check reel status', 'kv-d2', id) + done('d2'));
    b.push(btn(e.report ? 'Session report' : 'Add session report', 'kv-report', id, 'quiet sm'));
  }
  return '<div class="row" style="gap:6px;flex-wrap:wrap">' + b.join('') + (['asking', 'proposed', 'counter', 'confirmed', 'hold'].includes(e.status) ? '<button class="iconbtn sm" data-a="kv-more" data-id="' + e.id + '" data-cid="' + c.id + '" aria-label="More">' + I('grip', 'sm') + '</button>' : '') + '</div>';
}
function visitRow(c, e) {
  const m = e.film !== false ? member(e.manager || komCfg(c).manager) : null, sib = e.gid ? (c.events || []).filter(z => z.gid === e.gid).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) : [e];
  const many = sib.length > 1 && sib.some(z => (z.outlet || '') !== (e.outlet || ''));
  const ed = S.role !== 'client';
  return '<div class="kvrow">' + (ed ? '<button class="kvwhen kvedit" data-a="ev-open" data-id="' + e.id + '" data-cid="' + c.id + '" title="Edit this visit">' : '<div class="kvwhen">') + '<b>' + (many ? sib.map(z => vwhen(z) + (z.outlet ? ' <span class="muted" style="font-weight:400">' + esc(z.outlet) + '</span>' : '')).join('<br>') : sib.map(vwhen).join(' or ')) + '</b><span class="small muted">' + esc([many ? '' : e.outlet, e.treatment].filter(Boolean).join(' · ')) + '</span>' + (S.role !== 'client' ? '<span class="small muted">' + (m ? I('camera', 'sm') + ' ' + esc(m.name.split(' ')[0]) : e.film === false ? 'Treatment only' : '') + '</span>' : '') + (ed ? '</button>' : '</div>') + '<div class="kvst">' + vpill(e) + (e.report && e.report.shot ? '<span class="small muted" title="' + esc(e.report.shot) + '">Report in</span>' : '') + '</div>' + visitSteps(c, e) + '</div>';
}
const RSTS = { waiting: ['Waiting for the draft', ''], review: ['With the client', 'gold'], changes: ['KOM making changes', 'crit'], approved: ['Approved · to post', 'ok'], posted: ['Posted', 'ok'] };
// clients see the reel from their side: a draft is ready for their review, not "with the client"
const rst = () => S.role === 'client' ? Object.assign({}, RSTS, { review: ['Ready for your review', 'gold'], changes: ['Changes being made', 'crit'], approved: ['Approved · to be posted', 'ok'] }) : RSTS;
const INSF = [['reach', 'Reach'], ['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['saves', 'Saves'], ['shares', 'Shares']];
// the reel's conversation, oldest first: drafts and their notes, questions, replies, change requests, approval
function reelThread(c, kid, svc, r, cl) {
  const it = [];
  (r.drafts || []).forEach((d, i) => it.push(d.imported ? { at: d.at, lab: (r.drafts.length > 1 ? 'Draft version ' + (i + 1) + ' · ' : '') + 'Imported from your tracker', z: { at: d.imported }, text: d.note || '', cls: 'dr' } : { at: d.at, lab: (r.drafts.length > 1 ? 'Draft version ' + (i + 1) : 'Draft') + ' sent', z: { by: d.noteBy || d.by, at: d.noteAt || d.at }, text: d.note || '', cls: 'dr' }));
  (r.rounds || []).forEach((z, i) => it.push({ at: z.at, lab: 'Changes, round ' + (i + 1), z, text: '"' + z.note + '"', cls: 'chg' }));
  (r.thread || []).forEach(m => { if (cl && m.kind === 'internal') return; it.push({ at: m.at, lab: { question: 'Question', reply: 'Comment', internal: 'Internal note · only your team sees this' }[m.kind], z: m, text: m.text, cls: m.kind === 'question' ? 'q' : m.kind === 'internal' ? 'int' : 'rep' }); });
  if (r.approvedAt) it.push({ at: r.approvedAt, lab: 'Approved', z: { by: r.approvedBy, at: r.approvedAt }, text: r.approveNote || '', cls: 'ok' });
  if (!it.length) return '';
  it.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  const key = c.id + ':' + svc + ':' + kid, open = (S.rthOpen || {})[key], shown = open ? it : it.slice(-3);
  return '<div class="rthread">' + (it.length > 3 ? '<button class="link small" style="align-self:flex-start" data-a="rth-all" data-k="' + esc(key) + '">' + (open ? 'Show only the latest' : 'Show all ' + it.length + ' messages') + '</button>' : '') + shown.map(m => rnote(m.lab, m.z, m.text, m.cls)).join('') + '</div>';
}
// who wrote a note on a reel, and when
const rnote = (lab, z, text, cls) => '<div class="rnote' + (cls ? ' ' + cls : '') + '"><span class="small muted">' + esc(lab) + (z.by ? ' · from <b>' + esc(z.by) + '</b>' : '') + (z.at ? ' · ' + dshort(String(z.at).slice(0, 10)) : '') + '</span>' + (text ? '<div class="small">' + esc(text) + '</div>' : '') + '</div>';
function reelBlock(c, kid, svc, opts) {
  let a = '';
  const k = komCfg(c), g = komEng(c, kid, svc), r = g.reel, cl = S.role === 'client', st = rst()[r.status] || rst().waiting, last = (r.drafts || []).slice(-1)[0], used = (r.rounds || []).length, max = k.rounds + (r.extra || 0), D = { kid, svc: svc || '', cid: c.id };
  let h = '<div class="reel"><div class="row between"><span class="row" style="gap:8px"><b>Reel</b><span class="pill ' + st[1] + '">' + st[0] + '</span>' + (r.expected && !['approved', 'posted'].includes(r.status) ? '<span class="small muted">Expected ' + dshort(r.expected) + '</span>' : '') + (r.due && r.status === 'waiting' ? '<span class="small ' + (r.due < TODAY ? 'bad' : 'muted') + '">Due ' + dshort(r.due) + '</span>' : '') + '</span>' + (!cl && g.pay !== 'free' && isAdmin() ? '<span class="small muted">' + (g.amount ? sm(g.amount) + ' after posting' : 'Paid') + '</span>' : '') + '</div>';
  const clWatch = cl && r.status === 'review' && last && last.link;
  if (last && r.status !== 'posted' && !clWatch) h += '<div class="small">' + (last.link ? '<a class="rlink" href="' + esc(last.link) + '" target="_blank" rel="noopener">' + I('link', 'sm') + 'Watch the draft' + (r.drafts.length > 1 ? ' (version ' + r.drafts.length + ')' : '') + '</a>' : I('link', 'sm') + (cl ? ' The draft' + (r.drafts.length > 1 ? ' (version ' + r.drafts.length + ')' : '') + ' was sent to you on WhatsApp' : ' Draft' + (r.drafts.length > 1 ? ' version ' + r.drafts.length : '') + ' sent on WhatsApp')) + '</div>';
  if (last && last.caption && r.status !== 'posted') h += '<div class="rcap"><span class="small muted">Caption</span><div>' + esc(last.caption) + '</div></div>';
  h += reelThread(c, kid, svc, r, cl);
  if (r.status === 'posted') { const nu = (r.insights || {}).nums || {}, hasN = INSF.some(([n]) => nu[n]), stats = hasN ? [] : r.insights && r.insights.note ? r.insights.note.split(/\s*·\s*/).filter(Boolean) : [];
    h += '<div class="small muted">Posted ' + dshort(r.postedAt) + (r.stories ? ' · Bonus: ' + esc(r.stories) : '') + '</div>' +
      '<div class="rlinks">' + (r.url ? '<a class="rlink" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + I('link', 'sm') + 'View the post</a>' : '') + (r.insights && r.insights.link ? '<a class="rlink" href="' + esc(r.insights.link) + '" target="_blank" rel="noopener">' + I('chart', 'sm') + 'Insights screenshots</a>' : '') + (r.insights ? '' : '<span class="small muted">' + (cl ? 'Insights to follow' : 'Insights: ' + (r.insAsk ? 'asked ' + dshort(r.insAsk.slice(0, 10)) : k.insDays ? 'ask her on ' + dshort(isoPlus(r.postedAt, k.insDays)) : 'not asked yet')) + '</span>') + '</div>' +
      (hasN ? '<div class="rstats">' + INSF.filter(([n]) => nu[n]).map(([n, l]) => '<span><b>' + esc(nu[n]) + '</b>' + esc(nu[n] === '1' ? l.toLowerCase().replace(/s$/, '') : l.toLowerCase()) + '</span>').join('') + '</div>' + (r.insights.note ? '<div class="small muted">' + esc(r.insights.note) + '</div>' : '') : '') + (!cl && r.insights ? '<button class="link small" style="align-self:flex-start" data-a="kr-ins" data-kid="' + kid + '" data-svc="' + (svc || '') + '" data-cid="' + c.id + '">Edit the insights</button>' : '') +
      (stats.length ? '<div class="rstats">' + stats.map(z => { const m = z.match(/^(\D*?)\s*([\d,.]+)$/); return m ? '<span><b>' + esc(m[2]) + '</b>' + esc(m[1].toLowerCase()) + '</span>' : '<span>' + esc(z) + '</span>'; }).join('') + '</div>' : ''); }
  if (!cl && r.status === 'posted' && !r.insights) a += '<div class="row" style="gap:6px;flex-wrap:wrap">' + waBtn(r.insAsk ? 'Ask again for insights' : 'Ask for her insights', 'kr-wa', Object.assign({ step: 'insights' }, D)) + btn('Add the screenshot link', 'kr-ins', D, 'sm') + '</div>';
  if (cl && ['changes', 'approved'].includes(r.status) && (r.drafts || []).length) a += '<div class="row" style="gap:8px">' + btn('Ask a question', 'kr-msg', D, 'ghost sm') + '</div>';
  if (cl && r.status === 'review') a += '<div class="row" style="gap:8px;flex-wrap:wrap">' + (clWatch ? '<a class="rlink" href="' + esc(last.link) + '" target="_blank" rel="noopener">' + I('link', 'sm') + 'Watch the draft' + (r.drafts.length > 1 ? ' (version ' + r.drafts.length + ')' : '') + '</a>' : '') + btn(I('tick', 'sm') + 'Approve', 'kr-ok', D, 'sm') + btn('Ask a question', 'kr-msg', D, 'ghost sm') + (used < max ? btn(used === max - 1 ? 'Ask for final changes' : 'Ask for changes', 'kr-chg', D, 'ghost sm') + '<span class="small muted">' + (max - used) + ' of ' + max + ' round' + (max === 1 ? '' : 's') + ' of changes left' + (r.extra ? ' (including ' + r.extra + ' extra)' : '') + '</span>' : '<span class="small muted">The ' + max + ' rounds of changes are used</span>') + '</div>';
  if (!cl) {
    const b = [];
    if (['waiting', 'changes'].includes(r.status)) b.push(btn(I('upload', 'sm') + 'Add the draft link', 'kr-draft', D, 'sm'));
    if (r.status === 'changes') b.push(waBtn('Send her the changes', 'kr-wa', Object.assign({ step: 'changes' }, D)));
    if (['review', 'changes'].includes(r.status)) b.push(btn(I('edit', 'sm') + 'Edit draft', 'kr-edit', D, 'quiet sm'));
    if (r.status === 'review') b.push(btn('Approve for the client', 'kr-ok', D, 'quiet sm'));
    if (isAdmin() && ['review', 'changes'].includes(r.status) && used >= max) b.push(btn(I('plus', 'sm') + 'Allow one more round', 'kr-extra', D, 'quiet sm'));
    if ((r.drafts || []).length) b.push(btn(I('chat', 'sm') + 'Comment', 'kr-msg', D, 'quiet sm'));
    if (r.status === 'approved') b.push(waBtn(r.goAt ? 'Told her to post' + (r.postOn ? ' on ' + dshort(r.postOn) : '') : 'Tell her to post', 'kr-go', D) + (r.goAt ? '<span class="small ok">' + I('tick', 'sm') + '</span>' : ''), btn('Add the post link', 'kr-post', D, 'sm'));
    if (r.status !== 'posted' && r.status !== 'approved') b.push(btn('Expected date', 'kr-exp', D, 'quiet sm'));
    if (b.length) a += '<div class="row" style="gap:6px;flex-wrap:wrap">' + b.join('') + '</div>';
  }
  if (opts === 'acts') return a;
  return h + (opts === 'noacts' ? '' : a) + '</div>';
}
// ===== The KOM journey: per brand, a "needs attention" list, then each appointment and each content item with its own steps =====
const KTPLD = { visit: [['times', 'Collect available dates and times from the KOM'], ['outlet', 'Confirm the appointment with the outlet', 'client'], ['mgr', 'Confirm which team member is the on-site manager'], ['inform', 'Inform the KOM and on-site manager'], ['visit', 'Complete the visit']], content: [['brief', 'Share the brief with the KOM'], ['draft', 'Receive the draft from the KOM'], ['review', 'Review the draft: approve or ask for changes', 'client'], ['post', 'KOM posts the reel'], ['saved', 'Save the published link and insights']] };
const KROLE = { times: 'arrange', mgr: 'arrange', inform: 'remind', visit: 'visit', brief: 'reel', draft: 'reel', post: 'reel', saved: 'ins' };
function ktpl(c, kind) { const k = komCfg(c), t = (k.tpl || {})[kind]; if (t && t.length) return t; return KTPLD[kind].map(([id, title, who]) => ({ id, title, who: who || 'team', assignee: who ? '' : ((k.steps || {})[KROLE[id]] || '') })); }
const jTick = (s, tk) => tk ? Object.assign(s, { done: true, ticked: !tk.pre, by: tk.by, at: tk.at, behalf: !!tk.behalf, fr: tk.for || '', pre: !!tk.pre, via: '' }) : s;
// a later step done while an earlier one is still open (a draft arrives before "Share the brief" was ticked): the earlier one is skipped, not current
const jMark = steps => { let last = -1; steps.forEach((z, i) => { if (z.done) last = i; }); steps.forEach((z, i) => { if (!z.done && i < last) z.skipped = true; }); return steps; };
const jCur = steps => steps.find(z => !z.done && !z.skipped);
function evSteps(c, e) {
  const st = e.status, past = ['proposed', 'counter', 'confirmed', 'done'].includes(st), t = e.ticks || {};
  const tr = e.film === false, base = e.steps && e.steps.length ? e.steps : ktpl(c, 'visit'), arr = (base.find(z => z.id === 'times') || {}).assignee || '';
  const bo = base.slice(), im = bo.findIndex(z => z.id === 'mgr'), io = bo.findIndex(z => z.id === 'outlet'); if (im > -1 && io > im) { const [mg] = bo.splice(im, 1); bo.splice(bo.findIndex(z => z.id === 'outlet') + 1, 0, mg); } // the manager is confirmed after the client confirms
  return jMark(bo.filter(z => !(tr && z.id === 'mgr')).map(z => { const s = Object.assign({}, z, { done: false, by: '', at: '', behalf: false, fr: '', auto: true }); // a treatment-only visit has no on-site manager: that step drops out
    if (tr && z.id === 'inform' && z.title === 'Inform the KOM and on-site manager') s.title = 'Inform the KOM';
    if (z.id === 'times') s.done = past;
    else if (z.id === 'mgr') { s.done = e.film === false || !!e.mgrOk || (!e.mgrAsk && !!e.manager && ['confirmed', 'done'].includes(st)); if (e.mgrOk) Object.assign(s, { by: e.mgrOk.by, at: e.mgrOk.at }); if (s.done && e.manager) s.title = s.title.replace(/^Confirm which team member is the on-site manager$/, 'On-site manager: ' + ((S.team.find(m => m.id === e.manager) || {}).name || 'confirmed')); }
    else if (z.id === 'outlet') { s.done = ['confirmed', 'done'].includes(st); if (s.done) Object.assign(s, { by: e.confirmedBy || '', at: e.confirmedAt || '', behalf: !!e.confirmedBehalf, fr: e.confirmedFor || '' }); }
    else if (z.id === 'inform') s.done = !!(e.sent || {}).conf || !!(e.invite && !e.invite.cancelled) || st === 'done' || (st === 'confirmed' && !!e.date && e.date < TODAY); // once the day has passed, there is no one left to inform
    else if (z.id === 'visit') { s.done = st === 'done'; s.assignee = tr ? (z.assignee || arr) : e.manager || z.assignee; if (tr && z.title === 'Complete the visit') s.title = 'Complete the visit (treatment only)'; if (!tr && !e.manager && !s.done) s.noMgr = true; }
    else s.auto = false;
    return jTick(s, t[z.id]); }));
}
function contentSteps(c, kid, svc, it) {
  const g = komEng(c, kid, svc), r = it ? null : g.reel, o = it || g, t = o.ticks || {};
  return jMark((o.steps && o.steps.length ? o.steps : ktpl(c, 'content')).map(z => { const s = Object.assign({}, z, { done: false, by: '', at: '', behalf: false, fr: '', auto: true });
    if (r) { const nd = (r.drafts || []).length, last = (r.drafts || [])[nd - 1] || {};
      if (z.id === 'brief') { s.done = nd > 0 || ['approved', 'posted'].includes(r.status) || jEvs(c, kid, svc).some(e => e.status === 'done'); if (s.done) s.via = nd > 0 ? 'Done when the draft arrived' : 'Done by her first visit'; } // the brief goes to her by her first visit at the latest
      else if (z.id === 'draft') { s.done = (nd > 0 && r.status !== 'changes') || ['approved', 'posted'].includes(r.status); if (r.status === 'changes') s.title = 'Receive the revised draft (changes, round ' + (r.rounds || []).length + ')'; if (s.done && nd) Object.assign(s, last.imported ? { by: '', at: '', imp: last.imported } : { by: last.by || '', at: last.at || '' }); }
      else if (z.id === 'review') { s.done = ['approved', 'posted'].includes(r.status); if (s.done) { const by = r.approvedBy || '', bh = / for the client$/.test(by); Object.assign(s, { by: by.replace(/ for the client$/, ''), at: r.approvedAt || '', behalf: bh, fr: bh ? c.contact || 'the client' : '' }); } }
      else if (z.id === 'post') { s.done = r.status === 'posted'; if (s.done) s.at = r.postedAt || ''; }
      else if (z.id === 'saved') s.done = !!(r.url && r.insights);
      else s.auto = false; }
    else { if (z.id === 'post') s.title = 'KOM posts it'; if (z.id === 'draft') s.done = !!it.draft; else if (z.id === 'post' || z.id === 'saved') s.done = !!it.url; else s.auto = false; if (z.id === 'brief' && it.draft) s.done = true; }
    return jTick(s, t[z.id]); }));
}
const jWho = (c, s, svc) => s.who === 'client' ? cWho(c, svc ? L.svcBrand(c, svc) : '').split(' ')[0] : s.assignee ? ((member(s.assignee) || {}).name || 'Team').split(' ')[0] : S.role === 'client' ? 'Gioia' : s.noMgr ? 'On-site manager: choose one' : 'Unassigned';
const jMine = s => s.who === 'client' ? S.role === 'client' : S.role !== 'client' && s.assignee === S.me;
const jLastVisit = (c, kid, svc) => kd5(c, kid).filter(v => v.svc === svc && v.status === 'done').sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || { kid, svc, kom: (kdir(kid) || {}).name || '', pseudo: true };
const jEvs = (c, kid, svc) => { const seen = new Set(); return kd5(c, kid).filter(e => e.either || (e.svc || '') === (svc || '') || (!e.svc && kBrands(c)[0] && kBrands(c)[0].id === svc)).filter(e => !(e.gid && (seen.has(e.gid) || !seen.add(e.gid)))); };
const jItems = (c, kid, svc) => { const g = komEng(c, kid, svc), r = g.reel, reelOn = !(g.skip && r.status === 'waiting' && !(r.drafts || []).length); return [...(reelOn ? [{ kind: 'reel', id: 'reel', name: 'Reel' }] : []), ...(g.extra || []).map(z => ({ kind: 'extra', id: z.id, name: z.name, it: z }))]; };
function jAttention(c, kid, svc) {
  const out = [];
  jEvs(c, kid, svc).filter(e => !['cancelled', 'hold'].includes(e.status)).forEach(e => { const st = evSteps(c, e), cur = jCur(st); if (!cur) return;
    if (cur.id === 'visit' && e.date && e.date > TODAY) return; // a booked visit in the future is the next update, not an action
    out.push({ who: cur.who, assignee: cur.assignee, title: cur.title, text: jWho(c, cur, svc) + ' · ' + cur.title, ctx: e.date && ['confirmed', 'done'].includes(e.status) ? 'Visit ' + dshort(e.date) : 'Appointment being arranged', e, mine: jMine(cur), urgent: cur.who === 'client' || (cur.id === 'visit' && e.date <= TODAY) }); });
  jItems(c, kid, svc).forEach(x => { const st = x.kind === 'reel' ? contentSteps(c, kid, svc) : contentSteps(c, kid, svc, x.it), cur = jCur(st); if (!cur) return;
    const r = komEng(c, kid, svc).reel; if (x.kind === 'reel' && ['brief', 'draft'].includes(cur.id) && !jEvs(c, kid, svc).some(e => e.status === 'done') && r.status === 'waiting') return; // nothing to do on the reel before her first visit
    const lq = x.kind === 'reel' ? (r.thread || []).filter(m => m.kind !== 'internal').slice(-1)[0] : null, q = lq && lq.kind === 'question' && !(r.drafts || []).some(d => (d.at || '') > lq.at);
    const fu = q ? Object.assign({}, st.find(z => z.id === 'draft') || ktpl(c, 'content').find(z => z.id === 'draft') || { who: 'team', assignee: '' }, { who: 'team' }) : cur;
    out.push({ who: fu.who, assignee: fu.assignee, title: q ? 'Reply to ' + lq.by.split(' ')[0] + '\'s question' : cur.title, text: jWho(c, fu, svc) + ' · ' + (q ? 'Reply to ' + lq.by.split(' ')[0] + '\'s question' : cur.title), ctx: x.name, mine: jMine(fu), urgent: q || cur.who === 'client' || (x.kind === 'reel' && ['changes', 'approved'].includes(r.status)) }); });
  return out;
}
function jNext(c, kid, svc) {
  const up = jEvs(c, kid, svc).filter(e => e.status === 'confirmed' && e.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (up) return 'Visit ' + vwhen(up) + (up.outlet ? ' at ' + up.outlet : '');
  const r = komEng(c, kid, svc).reel; if (r.status === 'posted') return 'Reel posted ' + dshort(r.postedAt) + (r.insights ? ' · insights saved' : '');
  if (r.status === 'waiting' && jEvs(c, kid, svc).some(e => e.status === 'done')) return 'Waiting for her draft' + (r.expected ? ', expected ' + dshort(r.expected) : '');
  return jEvs(c, kid, svc).length ? 'Nothing needs doing right now' : 'No appointment yet';
}
function jStepList(c, steps, tg) {
  const cl = S.role === 'client', cur = steps.findIndex(z => !z.done && !z.skipped), key = tg.key, showAll = (S.jsAll || {})[key], nDone = steps.filter((z, i) => z.done && i < (cur < 0 ? steps.length : cur)).length;
  const hide = i => !showAll && nDone > 1 && steps[i].done && i < (cur < 0 ? steps.length : cur) && i < nDone - 1;
  const D = Object.assign({}, tg.d);
  return '<div class="jsteps">' + (nDone > 1 ? '<button class="link small jsall" data-a="js-all" data-k="' + esc(key) + '">' + (showAll ? 'Hide earlier steps' : 'Show all ' + steps.length + ' steps (' + nDone + ' done)') + '</button>' : '') + steps.map((z, i) => { if (hide(i)) return '';
    const now = i === cur, who = jWho(c, z, tg.svc), canTick = !z.done && (z.who === 'client' ? !z.auto : !cl), lab = cl ? 'Done' : z.who === 'client' ? 'Record for ' + (c.contact || 'client').split(' ')[0] : 'Mark done';
    const meta = z.skipped ? 'Skipped: a later step is already done' : z.imp ? 'Imported from your tracker · ' + dshort(z.imp) : z.pre ? 'Arranged before the new journey' : z.done && z.via ? z.via : z.done ? (z.behalf ? 'Recorded by ' + esc(z.by) + ' for ' + esc(z.fr) : z.by ? 'Done by ' + esc(z.by) : 'Done') + (z.at ? ' · ' + dshort(String(z.at).slice(0, 10)) : '') : esc(who) + (now ? ' · now' : '');
    return '<div class="stp' + (now ? ' now' : '') + (z.done ? ' done' : '') + (z.skipped ? ' skip' : '') + '"><span class="dot' + (z.done ? ' on' : '') + '">' + (z.done ? I('tick', 'sm') : i + 1) + '</span><div style="min-width:0"><b>' + esc(z.title) + '</b><div class="small muted">' + (z.done ? '' : '') + meta + '</div>' + (now && tg.acts ? '<div class="stpacts">' + tg.acts + '</div>' : '') + '</div><span class="row" style="gap:6px">' +
      (now && canTick && !(z.auto && cl) && (!z.auto || ['brief', 'mgr'].includes(z.id) || !tg.acts) ? btn(z.who === 'client' && !cl ? lab : I('tick', 'sm') + lab, 'js-tick', Object.assign({ step: z.id }, D), z.who === 'client' && !cl ? 'quiet sm' : 'sm') : now && !tg.acts ? '<span class="pill gold">' + (jMine(z) ? 'Your step' : 'Now') + '</span>' : '') +
      (z.skipped && !cl && !z.auto ? '<button class="link small" data-a="js-tick" data-step="' + z.id + '"' + Object.keys(D).map(k => ' data-' + k + '="' + esc(D[k]) + '"').join('') + '>Mark done</button>' : '') + (z.ticked && !cl ? '<button class="link small" data-a="js-tick" data-undo="1" data-step="' + z.id + '"' + Object.keys(D).map(k => ' data-' + k + '="' + esc(D[k]) + '"').join('') + '>Undo</button>' : '') + '</span></div>'; }).join('') + '</div>';
}
function jStatus(e, steps) {
  if (e.status !== 'confirmed') return VST[e.status] || ['', ''];
  const inf = steps.find(z => z.id === 'inform'), mg = steps.find(z => z.id === 'mgr');
  if (mg && !mg.done && e.mgrAsk) return ['Outlet confirmed · on-site manager to confirm', 'gold'];
  return inf && !inf.done ? ['Outlet confirmed · KOM not told yet', 'gold'] : ['Booked · ' + (e.film === false ? 'KOM informed' : 'KOM and manager informed'), 'info'];
}
function apptCard(c, e) {
  const cl = S.role === 'client', steps = evSteps(c, e), cur = jCur(steps), key = 'e:' + e.id, sib = e.gid ? (c.events || []).filter(z => z.gid === e.gid).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) : [e];
  const open = (S.apOpen || {})[key] !== undefined ? S.apOpen[key] : e.status !== 'cancelled' && !!cur && jMine(cur);
  const when = e.status === 'asking' ? 'Being arranged' : ['proposed', 'counter'].includes(e.status) ? (e.status === 'counter' ? 'Suggested: ' : 'Proposed: ') + sib.map(vwhen).join(' or ') : vwhen(e);
  const where = e.status === 'asking' ? (e.outlet ? 'Intended outlet: ' + e.outlet : 'Outlet to be decided') : sib.map(z => z.outlet).filter((v, i, a) => v && a.indexOf(v) === i).join(' or ');
  const m = e.film !== false ? member(e.manager || komCfg(c).manager) : null, next = e.status === 'cancelled' ? 'Cancelled' + (e.noshow ? ' · no-show' : '') + (e.cancelNote ? ': ' + e.cancelNote : '') : cur ? (cur.id === 'visit' && e.date > TODAY ? 'Booked' + (m && !cl ? ' · on-site: ' + m.name.split(' ')[0] : '') : 'Next: ' + cur.title + ' · ' + jWho(c, cur, e.svc)) : e.status === 'done' ? 'Visit done' + (e.report ? ' · report in' : '') : '';
  const hist = (e.hist || []).map(h => '<li>Was ' + esc([h.date ? vwhen({ date: h.date, time: h.time }) : '', h.outlet].filter(Boolean).join(', ')) + ' · changed by ' + esc(h.by) + ' on ' + dshort(String(h.at).slice(0, 10)) + '</li>').join('');
  return '<div class="jcard' + (open ? ' open' : '') + (cur && jMine(cur) ? ' mine' : '') + (e.status === 'cancelled' ? ' cancelled' : '') + '"><button class="jhead" data-a="ap-tog" data-k="' + key + '" data-open="' + open + '" aria-expanded="' + open + '">' + I(open ? 'chevd' : 'chev', 'sm') + '<span class="jwhen"><b>' + esc(when) + '</b><span class="small muted">' + esc([where, e.treatment].filter(Boolean).join(' · ')) + '</span>' + (next ? '<span class="small jnext' + (cur && jMine(cur) ? ' me' : '') + '">' + esc(next) + '</span>' : '') + '</span><span class="pill ' + jStatus(e, steps)[1] + '">' + esc(jStatus(e, steps)[0]) + '</span></button>' +
    (open ? '<div class="jbody">' + (e.status === 'cancelled' ? '<p class="small muted" style="margin:0">Cancelled' + (e.cancelNote ? ': ' + esc(e.cancelNote) : '') + (e.noshow ? ' · no-show' : '') + '</p>' : jStepList(c, steps, { svc: e.svc, key, d: { eid: e.id, cid: c.id }, acts: cur ? visitSteps(c, e) : '' })) + '<div class="jact">' + (e.status === 'cancelled' || cur ? '' : visitSteps(c, e)) + '</div>' +
      (!cl ? '<div class="row" style="gap:12px;flex-wrap:wrap">' + (e.status !== 'cancelled' ? '<button class="link small" data-a="ev-open" data-id="' + e.id + '" data-cid="' + c.id + '">Change date, outlet or status</button><button class="link small" data-a="jse-open" data-eid="' + e.id + '" data-cid="' + c.id + '">Edit steps</button>' : '') + '</div>' : '') +
      (hist ? '<details class="jhist"><summary class="small">History (' + (e.hist || []).length + ')</summary><ul class="small muted">' + hist + '</ul></details>' : '') + '</div>' : '') + '</div>';
}
function contentCard(c, kid, svc, x) {
  const cl = S.role === 'client', g = komEng(c, kid, svc), r = g.reel, steps = x.kind === 'reel' ? contentSteps(c, kid, svc) : contentSteps(c, kid, svc, x.it), cur = jCur(steps), key = 'c:' + c.id + ':' + svc + ':' + kid + ':' + x.id;
  const open = (S.apOpen || {})[key] !== undefined ? S.apOpen[key] : !!cur && (jMine(cur) || x.kind === 'reel');
  const pill = x.kind === 'reel' ? (rst()[r.status] || rst().waiting) : cur ? ['In progress', 'gold'] : ['Done', 'ok'];
  const D = { kid, svc: svc || '', cid: c.id, item: x.id };
  const acts = x.kind === 'reel' ? reelBlock(c, kid, svc, 'acts') : '', body = x.kind === 'reel' ? reelBlock(c, kid, svc, cur ? 'noacts' : '') : '<div class="row" style="gap:8px;flex-wrap:wrap">' + (x.it.draft ? '<a class="rlink" href="' + esc(x.it.draft) + '" target="_blank" rel="noopener">' + I('link', 'sm') + 'Draft</a>' : '') + (x.it.url ? '<a class="rlink" href="' + esc(x.it.url) + '" target="_blank" rel="noopener">' + I('link', 'sm') + 'Published</a>' : '') + (!cl ? btn(I('edit', 'sm') + 'Links and name', 'ki-open', D, 'quiet sm') : '') + '</div>';
  return '<div class="jcard' + (open ? ' open' : '') + (cur && jMine(cur) ? ' mine' : '') + '" data-jk="' + esc(key) + '"><button class="jhead" data-a="ap-tog" data-k="' + esc(key) + '" data-open="' + open + '" aria-expanded="' + open + '">' + I(open ? 'chevd' : 'chev', 'sm') + '<span class="jwhen"><b>' + esc(x.name) + '</b>' + (cur ? '<span class="small jnext' + (jMine(cur) ? ' me' : '') + '">Next: ' + esc(cur.title) + ' · ' + esc(jWho(c, cur, svc)) + '</span>' : '<span class="small muted">All steps done</span>') + '</span><span class="pill ' + pill[1] + '">' + esc(pill[0]) + '</span></button>' +
    (open ? '<div class="jbody">' + jStepList(c, steps, { svc, key, d: D, acts: cur ? acts : '' }) + '<div class="jcontent">' + body + '</div>' + (!cl ? '<div class="row" style="gap:12px"><button class="link small" data-a="jse-open"' + Object.keys(D).map(k => ' data-' + k + '="' + esc(D[k]) + '"').join('') + '>Edit steps</button></div>' : '') + '</div>' : '') + '</div>';
}
function brandCards(c, kid, brands, sel) {
  if (brands.length < 2) return '';
  return '<div class="jbcs">' + brands.map((b, bi) => { const svc = b.id, att = jAttention(c, kid, svc).filter(a => S.role !== 'client' || a.who === 'client'), mine = att.filter(a => a.mine), evs = jEvs(c, kid, svc), done = evs.filter(e => e.status === 'done').length, r = komEng(c, kid, svc).reel, st = rst()[r.status] || rst().waiting;
    return '<button class="jbc bc' + bi + (svc === sel ? ' on' : '') + '" data-a="jb-sel" data-cid="' + c.id + '" data-kid="' + kid + '" data-svc="' + svc + '" aria-pressed="' + (svc === sel) + '"><span class="row between"><b class="jbn">' + esc(b.name) + '</b>' + (att.length ? '<span class="jcount' + (mine.length ? ' me' : '') + '">' + att.length + '</span>' : '') + '</span><span class="small muted">' + (L.kVisitRule(c, svc).visits ? (n => done + ' of ' + n + ' visit' + (n === 1 ? '' : 's') + ' done' + (L.kVisitsUsed(c, kid, svc) > done ? ' · ' + (L.kVisitsUsed(c, kid, svc) - done) + ' booked' : ''))(L.kVisitRule(c, svc).visits) : (evs.length ? done + ' of ' + evs.filter(e => e.status !== 'cancelled').length + ' visit' + (evs.length === 1 ? '' : 's') + ' done' : 'No appointment yet')) + ' · Reel: ' + esc(st[0]) + '</span>' +
      (att.length ? '<span class="small jbatt">' + esc((mine[0] || att[0]).text) + (att.length > 1 ? ' <span class="muted">+' + (att.length - 1) + ' more</span>' : '') + '</span>' : '<span class="small muted">' + esc(jNext(c, kid, svc)) + '</span>') + '</button>'; }).join('') + '</div>';
}
function journey(c, kid, svc) {
  const cl = S.role === 'client', g = komEng(c, kid, svc), att = jAttention(c, kid, svc).filter(a => !cl || a.who === 'client'), evs = jEvs(c, kid, svc), active = evs.filter(e => e.status !== 'cancelled' && e.status !== 'done').sort((a, b) => (a.date || '0').localeCompare(b.date || '0')), done = evs.filter(e => e.status === 'done').sort((a, b) => (b.date || '').localeCompare(a.date || '')), canc = evs.filter(e => e.status === 'cancelled'), hk = kid + ':' + svc;
  const multi = kBrands(c).length > 1;
  return '<div class="journey bc' + Math.max(0, kBrands(c).findIndex(b => b.id === svc)) + '"><div class="row between" style="flex-wrap:wrap;gap:8px"><h3 style="margin:0">' + (multi ? esc(brandOf(c, svc)) + ' journey' : 'Journey') + '</h3>' + (cl ? '' : '<span class="row" style="gap:6px">' + (isAdmin() ? btn(feeLab(g), 'ke-open', { kid, svc, cid: c.id }, 'quiet sm') : '') + '</span>') + '</div>' +
    '<div class="jatt' + (att.length ? '' : ' calm') + '"><span class="jlab">' + (att.length ? (cl ? 'Needs your attention' : 'Needs attention') : 'Next') + '</span>' + (att.length ? att.sort((a, b) => b.mine - a.mine).map(a => '<div class="jai' + (a.mine ? ' me' : '') + '"><span class="jdot"></span><span><b>' + esc(a.text.split(' · ')[0]) + '</b> · ' + esc(a.text.split(' · ').slice(1).join(' · ')) + (a.ctx ? ' <span class="muted">· ' + esc(a.ctx) + '</span>' : '') + '</span></div>').join('') : '<div class="small">' + esc(jNext(c, kid, svc)) + '</div>') + '</div>' +
    jSecHead('ap', hk, 'Appointments', [active.length ? active.length + ' open' : '', done.length ? done.length + ' done' : '', canc.length ? canc.length + ' cancelled' : ''].filter(Boolean).join(' · ') || 'None yet', att.filter(a => a.e).length, cl ? '' : btn(I('plus', 'sm') + 'Appointment', 'kv-new', { kid, svc, cid: c.id }, 'quiet sm')) + (!jSecOpen('ap', hk) ? '</div>' : '') + (!jSecOpen('ap', hk) ? '' : (active.length + done.length ? active.concat(done).map(e => apptCard(c, e)).join('') : '<p class="small muted" style="margin:0">' + (cl ? 'Gioia will arrange her visit with you.' : 'No appointment yet.') + '</p>') +
      (canc.length ? '<button class="link small" style="align-self:flex-start" data-a="jh-tog" data-k="' + hk + '">' + ((S.jHist || {})[hk] ? 'Hide' : 'Show') + ' cancelled (' + canc.length + ')</button>' + ((S.jHist || {})[hk] ? canc.map(e => apptCard(c, e)).join('') : '') : '') + '</div>') +
    jSecHead('ct', hk, 'Content', jItems(c, kid, svc).map(x => x.name + ': ' + (x.kind === 'reel' ? (rst()[g.reel.status] || rst().waiting)[0] : (jCur(contentSteps(c, kid, svc, x.it)) ? 'in progress' : 'done'))).join(' · ') || 'Nothing yet', att.filter(a => !a.e).length, cl ? '' : btn(I('plus', 'sm') + 'Content', 'ki-open', { kid, svc: svc || '', cid: c.id }, 'quiet sm')) + (!jSecOpen('ct', hk) ? '</div>' : '') + (!jSecOpen('ct', hk) ? '' : (jItems(c, kid, svc).length ? jItems(c, kid, svc).map(x => contentCard(c, kid, svc, x)).join('') : '<p class="small muted" style="margin:0">Not doing a reel for ' + esc(brandOf(c, svc)) + '.</p>') + '</div>') + '</div>';
}
// Appointments and Content: each its own panel, folded or unfolded by its header (open unless someone folded it)
const jSecOpen = (k, hk) => { const v = (S.jSec || {})[k + ':' + hk]; return v === true; }; // both panels start folded
const jSecHead = (k, hk, title, sum, n, add) => '<div class="jsec jsec-' + k + (jSecOpen(k, hk) ? ' open' : '') + '"><div class="jsech"><button class="jsect" data-a="jsec-tog" data-k="' + esc(k + ':' + hk) + '" aria-expanded="' + jSecOpen(k, hk) + '">' + I(jSecOpen(k, hk) ? 'chevd' : 'chev', 'sm') + '<span class="jsecn"><b>' + title + '</b><span class="small muted">' + esc(sum) + '</span></span>' + (n ? '<span class="jcount">' + n + '</span>' : '') + '</button>' + add + '</div>';
// the brand whose client emails go to the signed-in client person (Campaign rules), if exactly one
function myBrand(c) { const mb = myBrands(c); if (mb.length !== 1) return ''; const hit = kBrands(c).filter(b => L.svcBrand(c, b.id) === mb[0]); return hit.length === 1 ? hit[0].id : ''; }
function jSel(c, kid, brands) {
  // no brand is open until someone picks one (one-brand campaigns show their journey straight away)
  const ch = (S.kBrand || {})[c.id + ':' + kid]; if (ch && brands.some(b => b.id === ch)) return ch;
  return brands.length === 1 ? brands[0].id : null;
}
// what saving new default people would change: every unfinished step whose person would change, and the items that keep their own steps
function jTplDiff(c, rows) {
  const c2 = Object.assign({}, c, { kom: Object.assign({}, c.kom, { tpl: { visit: rows.visit, content: rows.content } }) }), out = [], kept = [], nm = id => id ? ((member(id) || {}).name || '?').split(' ')[0] : 'nobody', who = s => s.who === 'client' ? 'the client' : nm(s.assignee);
  const cmp = (a, b, where) => { a.forEach(x => { if (x.done || x.skipped) return; const y = b.find(z => z.id === x.id); if (!y) out.push({ where, step: x.title, from: who(x), to: 'step removed' }); else if (who(x) !== who(y)) out.push({ where, step: y.title, from: who(x), to: who(y), now: x === jCur(a) }); }); b.forEach(y => { if (!y.done && !a.find(z => z.id === y.id)) out.push({ where, step: y.title, from: 'new step', to: who(y) }); }); };
  (komCfg(c).list || []).filter(z => z.state === 'picked').forEach(z => (kBrands(c).length ? kBrands(c) : [{ id: '', name: '' }]).forEach(b => { const k = (kdir(z.kid) || {}).name || 'KOM', bn = kBrands(c).length > 1 ? ' · ' + b.name.replace(/ KOMs? Campaign$/i, '') : '';
    jEvs(c, z.kid, b.id).filter(e => !['cancelled', 'done'].includes(e.status)).forEach(e => { const where = k + bn + ' · ' + (e.date ? 'visit ' + dshort(e.date) : 'appointment being arranged'); if (e.steps && e.steps.length) kept.push(where); else cmp(evSteps(c, e), evSteps(c2, e), where); });
    jItems(c, z.kid, b.id).forEach(x => { const o = x.kind === 'reel' ? komEng(c, z.kid, b.id) : x.it, where = k + bn + ' · ' + x.name; if (o.steps && o.steps.length) kept.push(where); else cmp(x.kind === 'reel' ? contentSteps(c, z.kid, b.id) : contentSteps(c, z.kid, b.id, x.it), x.kind === 'reel' ? contentSteps(c2, z.kid, b.id) : contentSteps(c2, z.kid, b.id, x.it), where); }); }));
  return { out, kept };
}
function jRawSteps(c, M) { if (M.eid) { const e = (c.events || []).find(z => z.id === M.eid) || {}; return e.steps && e.steps.length ? e.steps : ktpl(c, 'visit'); } const g = komEng(c, M.kid, M.svc), o = M.item && M.item !== 'reel' ? (g.extra || []).find(z => z.id === M.item) || {} : g; return o.steps && o.steps.length ? o.steps : ktpl(c, 'content'); }
function jRowsEdit(c, rows, kd, ro) {
  const ppl = S.team.filter(z => !isVen(z) || rows.some(r => r.assignee === z.id));
  return '<div class="jrows" data-kd="' + kd + '">' + rows.map((r, i) => '<div class="jrow" data-i="' + i + '"><span class="dot">' + (i + 1) + '</span><input data-jr="title" value="' + esc(r.title) + '" aria-label="Step ' + (i + 1) + '"' + (ro ? ' disabled' : '') + '><select data-jr="who" aria-label="Who does step ' + (i + 1) + '"' + (ro ? ' disabled' : '') + '><option value="client"' + (r.who === 'client' ? ' selected' : '') + '>The client</option><option value=""' + (r.who !== 'client' && !r.assignee ? ' selected' : '') + '>' + (r.id === 'visit' ? 'On-site manager' : 'Team (unassigned)') + '</option>' + ppl.map(z => '<option value="' + z.id + '"' + (r.who !== 'client' && r.assignee === z.id ? ' selected' : '') + '>' + esc(z.name) + '</option>').join('') + '</select>' + (ro ? '' : '<span class="row" style="gap:2px"><button class="iconbtn sm" data-a="jr-move" data-kd="' + kd + '" data-i="' + i + '" data-d="-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="iconbtn sm" data-a="jr-del" data-kd="' + kd + '" data-i="' + i + '" aria-label="Remove step">' + I('x', 'sm') + '</button></span>') + '</div>').join('') + (ro ? '' : '<button class="link small" style="align-self:flex-start" data-a="jr-add" data-kd="' + kd + '">' + I('plus', 'sm') + ' Add a step</button>') + '</div>';
}
// read the step rows back from the form, before any re-render
function jRowsRead() { const M = S.modal; if (!M || !M.rows) return; document.querySelectorAll('.jrows').forEach(box => { const kd = box.dataset.kd, rows = M.rows[kd]; box.querySelectorAll('.jrow').forEach(el => { const r = rows[+el.dataset.i]; if (!r) return; r.title = el.querySelector('[data-jr=title]').value.trim(); const w = el.querySelector('[data-jr=who]').value; r.who = w === 'client' ? 'client' : 'team'; r.assignee = w === 'client' ? '' : w; }); }); }
// one card per chosen KOM: for each brand, her visits, then her reel
const kref = (c, kid) => ((komCfg(c).list || []).find(z => z.kid === kid) || {}).ref || '';
const feeLab = g => g.pay === 'free' || !(g.amount > 0) ? (g.pay === 'both' || g.pay === 'paid' ? 'KOM fee not set' : 'No KOM fee') : 'KOM fee S' + money(g.amount) + (g.pay === 'both' ? ' + product' : '');
function komCard(c, kid, brands) {
  const k = kdir(kid) || { name: 'Unknown KOM' }, cl = S.role === 'client', multi = kBrands(c).length > 1;
  const sec = b => { const svc = b ? b.id : '', evs = kd5(c, kid).filter(e => !b || e.svc === svc || (!e.svc && b === kBrands(c)[0])).sort((x, y) => (x.date || '9').localeCompare(y.date || '9')), g = komEng(c, kid, svc), seenG = new Set();
    const shown = evs.filter(e => (e.status !== 'cancelled' || S.showCancelled) && !(e.gid && (seenG.has(e.gid) || !seenG.add(e.gid)))), nC = evs.filter(e => e.status === 'cancelled').length;
    return '<div class="kbrand bc' + Math.max(0, kBrands(c).indexOf(b)) + '">' + (multi ? '<div class="row between"><h3 style="margin:0">' + esc(brandOf(c, svc)) + '</h3>' + (cl ? '' : '<span class="row" style="gap:6px">' + btn(I('plus', 'sm') + 'Visit', 'kv-new', { kid, svc, cid: c.id }, 'quiet sm') + (isAdmin() ? btn(feeLab(g), 'ke-open', { kid, svc, cid: c.id }, 'quiet sm') : '') + '</span>') + '</div>' : '') +
      (g.skip && !shown.length ? '<p class="small muted" style="margin:0">Not doing a reel for ' + esc(brandOf(c, svc)) + '.</p>' : (shown.length ? '<div class="kvlist">' + shown.map(e => visitRow(c, e)).join('') + '</div>' : '<p class="small muted" style="margin:0">' + (cl ? 'Gioia will arrange her visit with you.' : 'No visit yet.') + '</p>') + (nC ? '<button class="link small" style="align-self:flex-start" data-a="kv-showc">' + (S.showCancelled ? 'Hide' : 'Show') + ' ' + nC + ' cancelled</button>' : '') +
      (g.reel.status !== 'waiting' || g.reel.expected || evs.some(e => e.status === 'done') ? reelBlock(c, kid, svc) : '')) + '</div>'; };
  const one = kBrands(c)[0], open = !!(S.kOpen || {})[kid], all = kBrands(c);
  // closed: one line saying where each brand stands
  const where = b => { const svc = b ? b.id : '', evs = kd5(c, kid).filter(e => !b || e.svc === svc), r = komEng(c, kid, svc).reel, nx = evs.filter(e => ['asking', 'proposed', 'counter'].includes(e.status))[0] || evs.filter(e => e.status === 'confirmed' && e.date >= TODAY).sort((x, y) => x.date.localeCompare(y.date))[0];
    const st = komEng(c, kid, svc).skip && r.status === 'waiting' && !evs.length ? ['Not in this brand', 'lock'] : r.status !== 'waiting' ? (rst()[r.status] || rst().waiting) : nx ? [nx.status === 'confirmed' ? 'Visit ' + dshort(nx.date) : (VST[nx.status] || [''])[0], nx.status === 'confirmed' ? 'info' : 'gold'] : evs.some(e => e.status === 'done') ? rst().waiting : ['No visit yet', 'lock'];
    return '<span class="ksum bc' + Math.max(0, all.indexOf(b)) + '">' + (b && all.length > 1 ? '<b>' + esc(brandOf(c, svc)) + '</b>' : '') + '<span class="pill ' + st[1] + '">' + esc(st[0]) + '</span></span>'; };
  const head = '<button class="khead" data-a="kc-tog" data-kid="' + kid + '" aria-expanded="' + open + '">' + I(open ? 'chevd' : 'chev', 'sm') + '<span class="av">' + esc(initials(k.name)) + '</span><span class="kname"><b>' + esc(k.name) + '</b>' + (kref(c, kid) && !open ? ' <span class="small muted">· ' + esc(kref(c, kid)) + '</span>' : '') + '</span>' + (open ? '' : '<span class="ksums">' + (brands.length ? brands : [null]).map(where).join('') + '</span>') + '</button>';
  if (!open) return '<div class="card komcard closed">' + head + '</div>';
  return '<div class="card stack komcard"><div class="row between">' + head + (cl || multi ? '' : '<span class="row" style="gap:6px">' + btn(I('plus', 'sm') + 'Visit', 'kv-new', { kid, svc: one ? one.id : '', cid: c.id }, 'quiet sm') + (isAdmin() ? btn(feeLab(komEng(c, kid, one && one.id)), 'ke-open', { kid, svc: one ? one.id : '', cid: c.id }, 'quiet sm') : '') + '</span>') + '</div><div class="kmeta">' + (k.ig ? '<a class="kchip" href="' + esc(igUrl(k.ig)) + '" target="_blank" rel="noopener">' + I('ext', 'sm') + '@' + esc(k.ig) + '</a>' : '') + (k.tiktok ? '<a class="kchip" href="' + esc(ttUrl(k.tiktok)) + '" target="_blank" rel="noopener">' + I('ext', 'sm') + 'TikTok</a>' : '') + (k.followers ? '<span class="kchip plain">' + esc(k.followers) + ' followers</span>' : '') +
      '<button class="kchip ' + (kref(c, kid) ? 'ref' : 'add') + '" data-a="kref-open" data-kid="' + kid + '" data-cid="' + c.id + '" title="' + (cl ? 'Your own reference for her (optional)' : 'The client\'s own reference for her (optional)') + '">' + (kref(c, kid) ? '<span class="muted">' + (cl ? 'Your ref' : 'Client ref') + '</span> ' + esc(kref(c, kid)) + I('edit', 'sm') : I('plus', 'sm') + (cl ? 'Your reference' : 'Client reference')) + '</button></div>' +
    (() => { const bs = brands.length ? brands : kBrands(c), sel = bs.length ? jSel(c, kid, bs) : ''; return brandCards(c, kid, bs, sel) + (sel === null ? '<p class="small muted jpick">Choose ' + bs.map(b => esc(b.name.replace(/ KOMs? Campaign$/i, ''))).join(' or ') + ' to see its appointments, content and steps.</p>' : journey(c, kid, sel)); })() + '</div>';
}
// social media engagement: the brand's own reels, each to reach a number of likes and comments from the KOMs
function engageCard(c, brands) {
  const k = komCfg(c), E = k.engage, cl = S.role === 'client', goals = brands.filter(b => E.goals[b.id]);
  const met = r => r.count >= E.min;
  return '<div class="card stack" id="kengage"><div class="row between" style="flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Brand reels</h2><p class="small muted" style="margin:2px 0 0">Each reel on the brand\'s own Instagram reaches at least ' + E.min + ' likes and comments from our KOM community.</p></div>' + (cl ? '' : '<span class="row" style="gap:6px">' + btn(I('cog', 'sm') + 'Goals', 'kgoal-open', { cid: c.id }, 'quiet sm') + btn(I('plus', 'sm') + 'Add a brand reel', 'kg-open', { cid: c.id }, 'sm') + '</span>') + '</div>' + (!goals.length ? '<p class="small muted" style="margin:0">' + (cl ? 'The goals for this deliverable will show here.' : 'Set how many reels each brand needs under Goals.') + '</p>' : '') +
    '<div class="ktiles">' + goals.map(b => { const n = E.reels.filter(r => r.svc === b.id && met(r)).length; return ntile('chat', n >= E.goals[b.id] ? 'ok' : '', esc(brandOf(c, b.id)) + ' reels', n + ' of ' + E.goals[b.id]); }).join('') + '</div>' +
    (E.reels.length ? '<div class="tscroll"><table class="tbl"><thead><tr><th>Reel</th><th>Brand</th><th>Posted</th><th class="right">Likes + comments</th><th>KOMs engaged</th>' + (cl ? '' : '<th></th>') + '</tr></thead><tbody>' + E.reels.filter(r => brands.some(b => b.id === r.svc)).sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(r => '<tr><td><a href="' + esc(r.url) + '" target="_blank" rel="noopener">Open</a></td><td>' + esc(brands.length > 1 ? brandOf(c, r.svc) : brands[0] && kBrands(c).length ? brandOf(c, r.svc) : c.company) + '</td><td>' + (r.date ? dshort(r.date) : '') + '</td><td class="right num">' + (met(r) ? '<span class="ok">' + I('tick', 'sm') + ' ' : '<span>') + r.count + ' / ' + E.min + '</span></td><td class="small">' + (r.kids || []).length + '</td>' + (cl ? '' : '<td class="right">' + btn('Update', 'kg-open', { cid: c.id, id: r.id }, 'quiet sm') + '</td>') + '</tr>').join('') + '</tbody></table></div>' : '<p class="small muted" style="margin:0">' + (cl ? 'Your reels and their engagement will show here.' : 'Add each reel the brand posts, then update its likes and comments.') + '</p>') + '</div>';
}
function komTodos(c, all) {
  if (!komOn(c)) return [];
  const k = komCfg(c), out = [], picked = k.list.filter(z => z.state === 'picked').length, multi = kBrands(c).length > 1, nm = kid => (kdir(kid) || {}).name || 'KOM';
  if (k.limit && picked < k.limit && k.list.length > picked) out.push({ ic: 'users', title: 'Choose your KOMs', sub: picked + ' of ' + k.limit + ' chosen', b: 'Choose', t: 'koms' });
  const seen = new Set();
  (c.events || []).filter(e => e.status === 'proposed' && e.date >= TODAY).forEach(e => { const g = e.gid || e.id; if (seen.has(g)) return; seen.add(g); const n = e.gid ? c.events.filter(z => z.gid === e.gid && z.date >= TODAY).length : 1;
    out.push({ ic: 'cal', title: 'Confirm a visit time: ' + e.kom, sub: (multi ? brandOf(c, evS(e)) + ' · ' : '') + n + ' time' + (n === 1 ? '' : 's') + ' to choose from', b: 'Choose a time', t: 'koms', svc: e.svc }); });
  k.list.filter(z => z.state === 'picked').forEach(z => (kBrands(c).length ? kBrands(c).map(b => b.id) : ['']).forEach(svc => { const r = komEng(c, z.kid, svc).reel;
    if (r.status === 'review') out.push({ ic: 'camera', title: 'Review the reel: ' + nm(z.kid), sub: (multi ? brandOf(c, svc) + ' · ' : '') + 'ready for your approval', b: 'Review', t: 'koms', svc }); }));
  // the signed-in client person's own brands first (Everyone shows all); someone else's shows whose it is
  out.forEach(x => { const b = x.svc ? L.svcBrand(c, x.svc) : ''; x.b2 = b; if (b && !mineB(c, b)) x.sub += ' · for ' + cWho(c, b); });
  return S.role !== 'client' ? out : all === undefined ? out.filter(x => mineB(c, x.b2)) : out.filter(x => inSel(all, x.b2));
}
const komTodoRows = (c, list) => list.map(x => '<div class="carow"><span class="oico gold">' + I(x.ic) + '</span><span class="cat"><b>' + esc(x.title) + '</b><span class="small muted">' + esc(x.sub) + '</span></span>' + btn(x.b, 'kv-open', { t: x.t, svc: x.svc || '', cid: c.id }) + '</div>').join('');
function komTab(c) {
  const cl = S.role === 'client', k = komCfg(c), list = k.list, picked = list.filter(z => z.state === 'picked'), lim = k.limit, all = kBrands(c);
  // a client person whose brand's emails come to her opens on that brand; All brands is one tap away
  if (cl && all.length > 1 && !(S.kbInit || {})[c.id]) { S.kbInit = Object.assign({}, S.kbInit, { [c.id]: 1 }); const sel = everyone(c), hit = sel === true ? null : all.find(b => L.svcBrand(c, b.id) === sel); S.kb = hit ? hit.id : ''; }
  if (S.kb && !all.some(b => b.id === S.kb)) S.kb = '';
  const brands = S.kb ? all.filter(b => b.id === S.kb) : all, keys = all.length ? all.map(b => b.id) : [''];
  const tk = S.kb ? [S.kb] : keys, reels = picked.flatMap(z => tk.filter(svc => !komEng(c, z.kid, svc).skip).map(svc => komEng(c, z.kid, svc).reel)), posted = reels.filter(r => r.status === 'posted').length, toRev = reels.filter(r => r.status === 'review').length, rTarget = tk.reduce((a, svc) => a + ((k.brands[svc] || {}).reels || 0), 0);
  const film = (c.events || []).filter(e => e.film !== false && e.status === 'done').length;
  let h = (S.role !== 'client' && isAdmin() && !(komCfg(c).tpl) ? '<div class="card jsetup"><div><b>Check the steps and people for this campaign</b><span class="small muted">Each appointment and content item now has steps, each with a person. Until you save them, the people chosen before are used.</span></div>' + btn(I('users', 'sm') + 'Review steps and people', 'ks-open', { cid: c.id }, 'sm') + '</div>' : '') + '<div class="row between" style="margin-bottom:4px;align-items:flex-start"><div class="ktiles">' + ntile('users', '', 'KOMs chosen', picked.length + (lim ? ' of ' + lim : '')) + ntile('cal', '', k.onsite ? 'Onsite visits' : 'Visits done', film + (k.onsite ? ' of ' + k.onsite : '')) + ntile('tick', 'ok', 'Reels posted', posted + ' of ' + (rTarget || reels.length)) + (toRev ? ntile('clock', 'gold', cl ? 'Reels to review' : 'With the client', toRev) : '') + '</div>' + (cl ? '' : '<span class="row" style="gap:6px">' + btn(I('users', 'sm') + 'Steps and people', 'ks-open', { cid: c.id }, 'quiet') + btn(I('cog', 'sm') + 'Campaign rules', 'kc-open', { cid: c.id }, 'quiet') + '</span>') + '</div>';
  { const briefs = (all.length ? all : [{ id: '' }]).map(b => [brandOf(c, b.id), kRules(c, b.id).brief]).filter(z => z[1]);
    if (k.intro || briefs.length) h += '<details class="card kabout"' + (S.kAbout ? ' open' : '') + '><summary data-a="kabout-tog"><b>About the campaign</b>' + (cl ? '' : ' <span class="small muted">· edit in Campaign rules</span>') + '</summary><div class="stack" style="gap:8px;margin-top:10px">' + (k.intro ? '<p style="margin:0;white-space:pre-wrap">' + esc(k.intro) + '</p>' : '') + (briefs.length ? '<div class="row" style="gap:14px;flex-wrap:wrap">' + briefs.map(([n2, u]) => '<a href="' + esc(u) + '" target="_blank" rel="noopener" class="row" style="gap:6px">' + I('doc', 'sm') + esc(n2) + ' project summary and media brief</a>').join('') + '</div>' : '') + '</div></details>'; }
  if (all.length > 1) h += '<div class="chips" style="margin:6px 0 12px">' + [['', 'All brands']].concat(all.map(b => [b.id, brandOf(c, b.id)])).map(([v, l]) => '<button class="fchip" data-a="kb-set" data-v="' + v + '" aria-pressed="' + ((S.kb || '') === v) + '">' + esc(l) + '</button>').join('') + '</div>';
  const revList = cl ? picked.flatMap(z => tk.filter(svc => komEng(c, z.kid, svc).reel.status === 'review').map(svc => ({ kid: z.kid, svc }))) : [];
  if (revList.length) h += '<div class="card stack revcard" style="border-color:#efdcbc"><h2 style="margin:0">Reels waiting for your review</h2>' + revList.map(z => '<div><b>' + esc((kdir(z.kid) || {}).name || '') + '</b>' + (all.length > 1 ? ' <span class="small muted">· ' + esc(brandOf(c, z.svc)) + '</span>' : '') + reelBlock(c, z.kid, z.svc) + '</div>').join('') + '</div>';
  // choosing from the shortlist: one compact card at the bottom, folded away once the KOMs are chosen
  let slH = '';
  { const open = cl && (!lim || picked.length < lim), rest = list.filter(z => z.state !== 'picked');
    const needs = cl ? open && rest.length > 0 : !picked.length, shown = S.slOpen === undefined ? needs : S.slOpen;
    const sum = picked.length + (lim ? ' of ' + lim : '') + ' chosen' + (rest.length ? ' · ' + rest.length + ' more to choose from' : '');
    const row = z => { const kd = kdir(z.kid) || { name: '?' }, on = z.state === 'picked', busy = on && kd5(c, z.kid).some(v => v.status !== 'cancelled');
      return '<div class="slrow' + (on ? ' on' : '') + '"><span class="slname">' + (on ? I('tick', 'sm') : '<span class="sldot"></span>') + '<b>' + esc(kd.name) + '</b> <span class="small muted">' + (kd.ig ? '<a href="https://www.instagram.com/' + esc(kd.ig) + '" target="_blank" rel="noopener">@' + esc(kd.ig) + '</a>' : '') + (kd.followers ? ' · ' + esc(kd.followers) : '') + '</span></span><span class="slact">' +
        (busy && cl ? '<span class="small muted">Visits booked</span>' : on ? '<button class="link small" data-a="sl-pick" data-kid="' + z.kid + '" data-cid="' + c.id + '" data-on="">Unselect</button>' : '<button class="btn ' + (cl ? '' : 'quiet ') + 'sm" data-a="sl-pick" data-kid="' + z.kid + '" data-cid="' + c.id + '" data-on="1"' + (cl && !open ? ' disabled' : '') + (cl ? '' : ' title="Choose her for the client"') + '>Choose</button>') +
        (cl || !isAdmin() ? '' : '<button class="iconbtn sm" data-a="sl-del" data-kid="' + z.kid + '" data-cid="' + c.id + '" aria-label="Take ' + esc(kd.name) + ' off the shortlist">' + I('x', 'sm') + '</button>') + '</span></div>'; };
    slH = '<div class="card stack slcard" style="margin-top:18px"><div class="row between" style="flex-wrap:wrap;gap:8px"><button class="slhead" data-a="sl-toggle" data-v="' + (shown ? '' : '1') + '" aria-expanded="' + shown + '">' + I(shown ? 'chevd' : 'chev', 'sm') + '<b>' + (cl ? (open && rest.length ? 'Choose your KOMs' : 'Your KOMs') : 'Shortlist') + '</b><span class="small muted">' + sum + '</span></button>' + (cl || !isAdmin() ? '' : btn(I('plus', 'sm') + 'Add from the directory', 'sl-open', { cid: c.id }, 'quiet sm')) + '</div>' +
      (shown ? (all.length > 1 ? '<p class="small muted" style="margin:0">Each KOM visits ' + all.map(b => esc(brandOf(c, b.id))).join(' and ') + (keys.some(svc => picked.some(z => komEng(c, z.kid, svc).skip)) ? ' unless marked otherwise on her card' : ', with a reel for each') + '.</p>' : '') +
        (cl && lim ? '<p class="small muted" style="margin:0">Your package includes ' + lim + ' KOM' + (lim === 1 ? '' : 's') + '. ' + (picked.length >= lim ? 'You have chosen them all. To change one, unselect her first.' : 'Choose ' + (lim - picked.length) + ' more.') + '</p>' : '') +
        (list.length ? (rest.length ? '<div class="small muted sllab">To choose</div><div class="slrows">' + rest.map(row).join('') + '</div>' : '') + (picked.length ? '<div class="small muted sllab">Chosen</div><div class="slrows">' + picked.slice().sort((a, b) => ((kdir(a.kid) || {}).name || '').localeCompare((kdir(b.kid) || {}).name || '')).map(row).join('') + '</div>' : '')
          : '<p class="small muted" style="margin:0">' + (cl ? 'Gioia is preparing your shortlist.' : 'Add KOMs from the directory. The client then chooses up to ' + (lim || 'the number in the package') + '.') + '</p>') : '') + '</div>'; }
  // the chosen KOMs, with their visits and reels
  // the chosen KOMs A to Z, with a search and a filter by where they stand (in the brand picked above, or any brand)
  const fk = brands.length ? brands.map(b => b.id) : keys, kvq = (S.kvq || '').toLowerCase(), kvf = S.kvf || '';
  const tagsOf = z => { const t = new Set(), ev = kd5(c, z.kid).filter(e => !brands.length || fk.includes(e.svc) || !e.svc), live = ev.filter(e => e.status !== 'cancelled'), rs = fk.filter(svc => !komEng(c, z.kid, svc).skip).map(svc => komEng(c, z.kid, svc).reel);
    if (rs.some(r => r.status === 'review')) t.add('review'); if (live.some(e => e.status === 'confirmed' && e.date >= TODAY)) t.add('booked'); if (live.some(e => ['asking', 'proposed', 'counter'].includes(e.status))) t.add('arr');
    if (rs.some(r => ['waiting', 'changes'].includes(r.status)) && live.some(e => e.status === 'done')) t.add('draft'); if (rs.some(r => r.status === 'posted')) t.add('posted'); if (!live.length) t.add('none'); return t; };
  const KVF = [['', 'All'], ['review', cl ? 'To review' : 'With the client'], ['booked', 'Visit booked'], ['arr', 'Arranging a visit'], ['draft', 'Waiting for the draft'], ['posted', 'Posted'], ['none', 'No visit yet']];
  const nameOf = z => (kdir(z.kid) || {}).name || '', tagged = picked.map(z => ({ z, t: tagsOf(z) }));
  const order = tagged.filter(o => (!kvf || o.t.has(kvf)) && (!kvq || [nameOf(o.z), (kdir(o.z.kid) || {}).ig || ''].join(' ').toLowerCase().includes(kvq))).sort((a, b) => nameOf(a.z).localeCompare(nameOf(b.z))).map(o => o.z);
  h += '<div class="row between" style="margin:18px 0 8px;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Visits and reels</h2><span class="row" style="gap:12px"><button class="link small" data-a="kc-all" data-open="1">Open all</button><button class="link small" data-a="kc-all">Close all</button></span></div>' +
    (picked.length ? '<div class="kvbar"><div class="search">' + I('search') + '<input id="kvq" type="search" placeholder="Search KOM name or handle" value="' + esc(S.kvq || '') + '" aria-label="Search the KOMs"></div><div class="chips">' + KVF.map(([v, l]) => { const n = v ? tagged.filter(o => o.t.has(v)).length : tagged.length; return v && !n ? '' : '<button class="fchip" data-a="kvf-set" data-v="' + v + '" aria-pressed="' + (kvf === v) + '">' + esc(l) + ' <span class="muted">' + n + '</span></button>'; }).join('') + '</div></div>' : '');
  h += order.length ? '<div class="klist">' + order.map(z => komCard(c, z.kid, brands)).join('') + '</div>' : '<p class="muted">' + (picked.length ? 'No KOMs match.' + (kvq || kvf ? ' <button class="link" data-a="kvf-clear">Clear the search and filter</button>' : '') : cl ? 'Once you choose your KOMs, their visits and reels show here.' : 'No KOMs chosen yet.') + '</p>';
  const loose = (c.events || []).filter(e => !e.kid);
  if (loose.length && !cl) h += '<div class="card stack"><h3 style="margin:0">Other visits</h3>' + loose.map(e => '<div class="row between"><span>' + esc(e.kom) + ' · ' + vwhen(e) + '</span>' + vpill(e) + '</div>').join('') + '</div>';
  return h + slH;
}
// the directory: every KOM Gioia works with, with filters
const KCOLLAB = [['Sponsorship', 'Sponsorships'], ['Giveaway', 'Product giveaway'], ['Affiliate', 'Affiliate'], ['Content', 'Content creation']];
const kFollow = v => { const m = String(v || '').replace(/,/g, '').match(/([\d.]+)\s*(k)?/i); return m ? Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1)) : 0; };
const collabShort = v => [['Sponsor', 'Sponsorship'], ['Giveaway', 'Giveaway'], ['Affiliate', 'Affiliate'], ['Content', 'Content']].filter(([w]) => new RegExp(w, 'i').test(v || '')).map(z => z[1]).join(' · ') || (v || '');
function komsPage() {
  const F = S.kf || (S.kf = { col: [], camp: '', tt: false, ph: false, bl: false, size: '', sort: 'name' }), q = (S.kq || '').toLowerCase(), all = S.koms || [];
  const noShows = {}, nsSeen = new Set(); cAll().forEach(c => (c.events || []).forEach(e => { const key = e.kid + ':' + (e.date || e.id); if (e.noshow && e.kid && !nsSeen.has(key)) { nsSeen.add(key); noShows[e.kid] = (noShows[e.kid] || 0) + 1; } }));
  const camps = cAll().filter(c => c.kom), onIn = (id, c) => (c.kom.list || []).some(z => z.kid === id), picked = (id, c) => (c.kom.list || []).some(z => z.kid === id && z.state === 'picked');
  const SIZES = [['', 'Any size'], ['nano', 'Under 1k'], ['micro', '1k to 10k'], ['mid', '10k to 50k'], ['big', '50k and more'], ['none', 'Not known']];
  const inSize = k => { const n = kFollow(k.followers); return !F.size || (F.size === 'none' ? !n : F.size === 'nano' ? n > 0 && n < 1000 : F.size === 'micro' ? n >= 1000 && n < 10000 : F.size === 'mid' ? n >= 10000 && n < 50000 : n >= 50000); };
  const inCamp = k => { if (!F.camp) return true; if (F.camp === 'free') return !camps.some(c => onIn(k.id, c)); const c = camps.find(z => z.id === F.camp.slice(2)); return !!c && (F.camp[0] === 'p' ? picked(k.id, c) : onIn(k.id, c)); };
  let list = all.filter(k => (!q || [k.name, k.ig, k.tiktok, k.collab, k.phone].join(' ').toLowerCase().includes(q)) && F.col.every(w => new RegExp(w, 'i').test(k.collab || '')) && (!F.tt || k.tiktok) && (!F.ph || k.phone) && (!F.bl || k.black) && inSize(k) && inCamp(k));
  if (F.sort === 'followers') list = list.slice().sort((a, b) => kFollow(b.followers) - kFollow(a.followers));
  const on = id => camps.filter(c => picked(id, c)).map(c => c.company + ' · ' + pname(c)), onCo = id => camps.filter(c => picked(id, c)).map(c => c.company), n = F.col.length + (F.camp ? 1 : 0) + (F.tt ? 1 : 0) + (F.ph ? 1 : 0) + (F.bl ? 1 : 0) + (F.size ? 1 : 0);
  const chip = (lab, a, d, on2) => '<button class="fchip" data-a="' + a + '"' + Object.keys(d).map(k => ' data-' + k + '="' + esc(d[k]) + '"').join('') + ' aria-pressed="' + !!on2 + '">' + esc(lab) + '</button>';
  return '<div class="row between"><div><h1>KOMs</h1><p class="muted" style="margin:4px 0 0">' + all.length + ' KOMs in the directory. Add them to a project\'s shortlist from the project\'s KOMs tab.</p></div><span class="row" style="gap:8px">' + (isAdmin() ? btn(I('send', 'sm') + 'Message templates', 'km-open', {}, 'ghost') : '') + btn(I('plus', 'sm') + 'Add a KOM', 'kom-edit', {}) + '</span></div>' +
    '<div class="card stack"><div class="row" style="gap:10px;flex-wrap:wrap"><div class="search" style="flex:1;min-width:220px;max-width:360px">' + I('search') + '<input id="kq" type="search" placeholder="Search name, handle, phone…" value="' + esc(S.kq || '') + '" aria-label="Search KOMs"></div>' + '<button class="btn quiet sm kfbtn" data-a="kf-open">' + I('filter', 'sm') + 'Filters' + (n ? ' (' + n + ')' : '') + '</button><span class="kdfil' + (S.kfOpen ? ' on' : '') + '">' +
    '<select data-kfsel="camp" aria-label="Campaign" style="width:auto"><option value="">Any campaign</option><option value="free"' + (F.camp === 'free' ? ' selected' : '') + '>Not on any shortlist</option>' + camps.map(c => '<option value="p:' + c.id + '"' + (F.camp === 'p:' + c.id ? ' selected' : '') + '>Chosen for ' + esc(c.company + ' · ' + pname(c)) + '</option><option value="s:' + c.id + '"' + (F.camp === 's:' + c.id ? ' selected' : '') + '>On the shortlist of ' + esc(c.company + ' · ' + pname(c)) + '</option>').join('') + '</select>' +
    '<select data-kfsel="size" aria-label="Followers" style="width:auto">' + SIZES.map(([v, l]) => '<option value="' + v + '"' + (F.size === v ? ' selected' : '') + '>' + (v ? 'Followers: ' : '') + l + '</option>').join('') + '</select>' +
    '<select data-kfsel="sort" aria-label="Sort" style="width:auto"><option value="name">Sort by name</option><option value="followers"' + (F.sort === 'followers' ? ' selected' : '') + '>Most followers first</option></select></span></div>' +
    '<div class="kdfil kfgroups' + (S.kfOpen ? ' on' : '') + '"><div class="kfg"><span class="kfl">Open to</span>' + KCOLLAB.map(([w, l]) => chip(l, 'kf-col', { w }, F.col.includes(w))).join('') + '</div><div class="kfg"><span class="kfl">Show only</span>' + chip('Has TikTok', 'kf-tog', { k: 'tt' }, F.tt) + chip('Has phone', 'kf-tog', { k: 'ph' }, F.ph) + (isAdmin() ? chip('Blacklisted', 'kf-tog', { k: 'bl' }, F.bl) : '') + (n ? '<button class="link small" data-a="kf-clear">Clear filters</button>' : '') + '</div></div>' +
    '<p class="small muted" style="margin:0">' + (list.length === all.length ? 'Showing all ' + all.length : 'Showing ' + list.length + ' of ' + all.length) + '</p>' +
    '<div class="kdlist">' + list.map(k => '<button class="kdrow" data-a="kom-edit" data-id="' + k.id + '"><span class="kdr1"><b>' + esc(k.name) + '</b>' + (k.black ? '<span class="pill crit">Blacklisted</span>' : '') + (noShows[k.id] ? '<span class="small bad">' + noShows[k.id] + ' no-show' + (noShows[k.id] > 1 ? 's' : '') + '</span>' : '') + '</span><span class="kdr2">' + [k.ig ? '@' + esc(k.ig) : '', k.tiktok ? 'TikTok' : '', esc(k.phone || ''), k.followers ? esc(k.followers) + ' followers' : ''].filter(Boolean).join(' · ') + '</span>' + (k.collab || onCo(k.id).length ? '<span class="kdr3">' + [esc(collabShort(k.collab)), esc([...new Set(onCo(k.id))].join(', '))].filter(Boolean).join(' · ') + '</span>' : '') + '</button>').join('') + '</div>' +
    '<div class="tscroll kdtable"><table class="tbl"><thead><tr><th>Name</th><th>Instagram · TikTok</th><th>Followers</th><th>Collaboration</th><th>Phone</th><th>Chosen for</th></tr></thead><tbody>' +
    list.map(k => '<tr class="clickrow" data-a="kom-edit" data-id="' + k.id + '"><td class="nowrap"><b>' + esc(k.name) + '</b>' + (k.black ? ' <span class="pill crit" title="' + esc(k.black.reason) + '">Blacklisted</span>' : '') + (noShows[k.id] ? ' <span class="small bad">' + noShows[k.id] + ' no-show' + (noShows[k.id] > 1 ? 's' : '') + '</span>' : '') + (k.black ? '<br><span class="small muted">' + esc(k.black.reason) + '</span>' : '') + '</td><td class="small">' + komLinks(k) + '</td><td class="num">' + esc(k.followers || '') + '</td><td class="small" title="' + esc(k.collab || '') + '">' + esc(collabShort(k.collab)) + '</td><td class="small nowrap">' + esc(k.phone || '') + '</td><td class="small nowrap" title="' + esc(on(k.id).join(', ')) + '">' + esc([...new Set(onCo(k.id))].join(', ')) + '</td></tr>').join('') + '</tbody></table></div>' + (list.length ? '' : '<p class="muted">No KOMs match.</p>') + '</div>';
}
const PAYOPT = [['free', 'Treatments or products (unpaid)'], ['paid', 'A fee, paid after posting'], ['both', 'A fee and treatments or products']];
function komModals(M) {
  const wrap = (t, body, a, lab, w) => '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:' + (w || 520) + 'px"><div class="row between"><h2>' + t + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div>' + body + (a ? '<div class="row">' + btn(lab, a) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div>' : '') + '</div></div>';
  const c = M.cid && cAll().find(z => z.id === M.cid), bl = M.svc && c && kBrands(c).length > 1 ? ' · ' + esc(brandOf(c, M.svc)) : '';
  if (M.kind === 'kref') { const kd = kdir(M.kid) || {}, cl = S.role === 'client';
    return wrap((cl ? 'Your reference for ' : 'Client\'s reference for ') + esc(kd.name || 'this KOM'), field('kref-v', 'Reference (optional)', kref(c, M.kid), 'text') + '<p class="small muted" style="margin:0">' + (cl ? 'For example her customer number with you, so your team can find her quickly. Only your company and Gioia see it.' : 'The client\'s own number for her, for example a customer number. The client can add or change it in their portal.') + '</p>', 'kref-save', 'Save'); }
  if (M.kind === 'kom') { const k = (M.id && kdir(M.id)) || {}, adm = isAdmin(), on = cAll().filter(z => z.kom && (z.kom.list || []).some(y => y.kid === k.id));
    return wrap(k.id ? esc(k.name) : 'Add a KOM', '<div class="meta">' + field('ko-name', 'Name', k.name || '', 'text', true) + '</div><div class="meta">' + field('ko-ig', 'Instagram handle', k.ig ? '@' + k.ig : '') + field('ko-tiktok', 'TikTok handle', k.tiktok ? '@' + k.tiktok : '') + '</div><div class="meta">' + field('ko-followers', 'Followers', k.followers || '') + field('ko-collab', 'Collaboration (e.g. Sponsorships, Product giveaway)', k.collab || '') + '</div><div class="meta">' + field('ko-phone', 'Phone (for WhatsApp)', k.phone || '') + field('ko-email', 'Email', k.email || '') + '</div>' +
      (adm ? '<p class="small muted" style="margin:0">' + I('lock', 'sm') + ' Only admins see the fields below.</p><div class="meta">' + field('ko-kids', 'Children', k.kids || '') + field('ko-fits', 'Suits campaigns', k.fits || '') + '</div>' + field('ko-address', 'Gift address', k.address || '') + field('ko-release', 'Photo release signed', k.release || '') + field('ko-notes', 'Notes', k.notes || '', 'area') : '') +
      (k.id && adm ? (k.black ? '<div class="kblack"><b>' + I('lock', 'sm') + ' Blacklisted</b> <span class="small">' + esc(k.black.reason) + ' · ' + esc(k.black.by || '') + ', ' + dshort(String(k.black.at || '').slice(0, 10)) + '</span><div>' + btn('Take her off the blacklist', 'kom-unblack', { id: k.id }, 'quiet sm') + '</div></div>' : '<details class="faq"><summary class="small">Blacklist her</summary><div class="stack" style="gap:8px;margin-top:8px">' + field('ko-black', 'Reason (only admins see it)', '', 'text') + '<div>' + btn('Blacklist her', 'kom-blackit', { id: k.id }, 'ghost sm') + '</div><p class="small muted" style="margin:0">She can no longer be added to a shortlist. She stays in the directory, tagged.</p></div></details>') : '') +
      (on.length ? '<p class="small muted" style="margin:0">On the shortlist of ' + esc(on.map(z => z.company + ' · ' + pname(z)).join(', ')) + '.</p>' : '') + '<div class="row">' + btn('Save', 'kom-save', { id: k.id || '' }) + btn('Cancel', 'close-modal', {}, 'quiet') + (k.id && adm && !on.length ? btn('Remove from the directory', 'kom-del', { id: k.id }, 'quiet') : '') + '</div>', '', '', 600); }
  if (M.kind === 'slpick') { const have = new Set(komCfg(c).list.map(z => z.kid)), q = (M.q || '').toLowerCase(), list = (S.koms || []).filter(k => !have.has(k.id) && !k.black && (!q || [k.name, k.ig, k.collab].join(' ').toLowerCase().includes(q)));
    return wrap('Add KOMs to the shortlist', '<div class="search">' + I('search') + '<input id="slq" type="search" placeholder="Search" value="' + esc(M.q || '') + '" aria-label="Search"></div><div class="stack" style="gap:4px;max-height:50vh;overflow:auto">' + list.map(k => '<label class="opt"><input type="checkbox" data-slk="' + k.id + '"' + ((M.sel || []).includes(k.id) ? ' checked' : '') + '><span><b>' + esc(k.name) + '</b> <span class="small muted">' + (k.ig ? '@' + esc(k.ig) : '') + (k.followers ? ' · ' + esc(k.followers) : '') + '</span></span></label>').join('') + (list.length ? '' : '<p class="muted small">Everyone in the directory is on this shortlist.</p>') + '</div><p class="small muted" style="margin:0">The client gets an email to choose from the shortlist.</p>', 'sl-add', 'Add to the shortlist'); }
  if (M.kind === 'kcfg') { const k = komCfg(c), ppl = S.team.filter(z => z.admin || !isVen(z)), bs = kBrands(c), multi = bs.length > 1;
    const brandBox = b => { const r = k.brands[b.id] || {}, p = 'kc-' + b.id + '-'; return '<div class="kcbrand stack">' + '<h3 class="kch">' + (multi ? esc(brandOf(c, b.id)) : 'Brand') + '</h3>' + '<div class="kcg kcg-b">' + field(p + 'reels', 'Reels in the package', r.reels || '', 'number') + field(p + 'brief', 'Media brief link', r.brief || (multi ? '' : k.brief)) + '</div><div class="kcg kcg-2">' + field(p + 'visits', 'Visits per KOM (empty = no limit)', (multi ? r.visits : r.visits || k.visits) || '', 'number') + '<label class="opt" style="align-self:end"><input type="checkbox" id="' + p + 'mgrfirst"' + ((multi ? r.mgrFirst : r.mgrFirst || k.mgrFirst) ? ' checked' : '') + '><span>On-site manager on her first visit only</span></label></div><div class="kcg kcg-2">' + field(p + 'outlets', 'Outlets (one per line)', ((r.outlets && r.outlets.length ? r.outlets : multi ? [] : k.outlets) || []).join('\n'), 'area') + field(p + 'tags', 'Posting rules: tags, collaborators, hashtags', r.tags || (multi ? '' : k.tags), 'area') + '</div>' + field(p + 'shoot', 'What to shoot (goes in the confirmation)', r.shoot || (multi ? '' : k.shoot), 'area') + '</div>'; };
    return wrap('Campaign rules · ' + esc(pname(c)), '<div class="kcbrand stack"><h3 class="kch">Package</h3><div class="kcg kcg-2">' + field('kc-limit', 'KOMs the client can choose (empty = no limit)', k.limit || '', 'number') + field('kc-onsite', 'On-site visits included', k.onsite || '', 'number') + '</div></div>' +
      '<div class="kcbrand stack"><h3 class="kch">Reels</h3><div class="kcg kcg-4">' + field('kc-reel', 'Draft due (days after the visit)', k.reelDays, 'number') + field('kc-rounds', 'Rounds of changes', k.rounds, 'number') + field('kc-post', 'Post within (days after approval)', k.postDays, 'number') + field('kc-ins', 'Ask for insights (days after posting)', k.insDays, 'number') + '</div></div>' +
      '<div class="kcbrand stack"><h3 class="kch">About the campaign</h3>' + field('kc-intro', 'Goes in her welcome message: what she gets and what we ask of her', k.intro, 'area') + '</div>' +
      (bs.length ? bs.map(brandBox).join('') : brandBox({ id: '' })) +
      '<p class="small muted" style="margin:0">The on-site manager, their fee and the KOM\'s fee are set on each visit.</p>', 'kc-save', 'Save rules', 640); }
  if (M.kind === 'keng') { const g = komEng(c, M.kid, M.svc), kd = kdir(M.kid) || {};
    return wrap(esc(kd.name) + bl + ' · what she receives', '<div class="field"><label for="ke-pay">For ' + esc(brandOf(c, M.svc)) + '</label><select id="ke-pay">' + PAYOPT.map(([v, l]) => '<option value="' + v + '"' + (g.pay === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>' + field('ke-amount', 'Fee (S$), paid after she posts', g.amount || '', 'number') + field('ke-product', 'Treatments or products', g.product || '') + field('ke-note', 'Note', g.note || '', 'area') + '<label class="opt"><input type="checkbox" id="ke-skip"' + (g.skip ? ' checked' : '') + '><span>She is not doing a reel for ' + esc(brandOf(c, M.svc)) + '</span></label><p class="small muted" style="margin:0">When she posts, the fee goes into Fees & payouts under her name, for you to pay.</p>', 'ke-save', 'Save'); }
  if (M.kind === 'krep') { const e = (c.events || []).find(z => z.id === M.id) || {}, r = e.report || {};
    return wrap('Session report · ' + esc(e.kom), '<p class="small muted" style="margin:0">' + esc(brandOf(c, evS(e))) + ' · ' + vwhen(e) + (e.outlet ? ' · ' + esc(e.outlet) : '') + '</p>' + field('kr-arrived', 'She arrived at', r.arrived || '', 'time') + field('kr-shot', 'What was shot', r.shot || '', 'area') + field('kr-notes', 'How it went (for the team)', r.notes || '', 'area') + field('kr-link', 'Link to photos or footage (optional)', r.link || '') + '<p class="small muted" style="margin:0">Saving marks the visit as done' + (komCfg(c).reelDays && e.film !== false ? ', and her reel is due ' + komCfg(c).reelDays + ' days after the visit' : '') + '.</p>', 'kr-save', 'Save report'); }
  if (M.kind === 'kd2') { const e = (c.events || []).find(z => z.id === M.id) || {};
    return wrap('Check the reel with ' + esc(e.kom), '<p class="small muted" style="margin:0">Opens WhatsApp with the message. Then note what she said.</p>' + field('kd-exp', 'She expects to send the draft on', komEng(c, e.kid, e.svc).reel.expected || '', 'date') + field('kd-note', 'What she said (optional)', '', 'text'), 'kd2-send', 'Open WhatsApp and save'); }
  if (M.kind === 'ksteps') { const ro = !isAdmin(); M.rows = M.rows || { visit: ktpl(c, 'visit').map(z => Object.assign({}, z)), content: ktpl(c, 'content').map(z => Object.assign({}, z)) };
    return wrap('Steps and people · KOM campaign', '<p class="small muted" style="margin:0">The starting steps for every appointment and every content item in this campaign, and who does each one. Their current steps show on their My tasks. You can still change the steps of any one appointment or reel.' + (ro ? ' An admin changes these.' : '') + '</p>' + ['visit', 'content'].map(kd => '<h4 style="margin:6px 0 0">' + (kd === 'visit' ? 'Each appointment' : 'Each content item (reel or other)') + '</h4>' + jRowsEdit(c, M.rows[kd], kd, ro)).join('') + '<p class="small muted" style="margin:0">"Complete the visit" left on <b>On-site manager</b> goes to each visit\'s manager. Saving changes the person on every unfinished step that still follows these defaults, existing ones included. Steps already done keep who did them, and appointments or reels with their own steps (Edit steps) keep them.</p>' + (ro ? '' : '<div class="jprev">' + btn('Preview what would change', 'ks-prev', {}, 'quiet sm') + (M.prev ? (() => { const d = M.prev, by = {}; d.out.forEach(x => { (by[x.where] = by[x.where] || []).push(x); });
      return '<div class="stack" style="gap:6px"><b class="small">' + (d.out.length ? d.out.length + ' unfinished step' + (d.out.length === 1 ? '' : 's') + ' would change' : 'No unfinished step would change person') + '</b>' + Object.keys(by).map(w => '<div class="jpv"><span class="small"><b>' + esc(w) + '</b></span>' + by[w].map(x => '<span class="small">' + esc(x.step) + ': ' + esc(x.from) + ' → <b>' + esc(x.to) + '</b>' + (x.now ? ' <span class="pill gold">current step</span>' : '') + '</span>').join('') + '</div>').join('') + (d.kept.length ? '<span class="small muted">Keep their own steps (not changed): ' + esc(d.kept.join('; ')) + '</span>' : '') + '</div>'; })() : '') + '</div>'), ro ? null : 'ks-save', 'Save', 640); }
  if (M.kind === 'jsedit') { M.rows = M.rows || { one: jRawSteps(c, M).map(z => Object.assign({}, z)) };
    return wrap('Edit steps · ' + esc(M.label || ''), '<p class="small muted" style="margin:0">Only this ' + (M.eid ? 'appointment' : 'item') + ' changes. Steps already done stay done.</p>' + jRowsEdit(c, M.rows.one, 'one', false) + '<button class="link small" style="align-self:flex-start" data-a="jse-reset">Use the campaign\'s steps again</button>', 'jse-save', 'Save', 600); }
  if (M.kind === 'kitem') { const it = M.id ? (komEng(c, M.kid, M.svc).extra || []).find(z => z.id === M.id) || {} : {};
    return wrap((M.id ? 'Edit content' : 'Add content') + ' · ' + esc((kdir(M.kid) || {}).name || ''), field('ki-n', 'What is it?', it.name || '', 'text', true) + '<p class="small muted" style="margin:-6px 0 0">For example "TikTok video", "Google review" or "Blog post". It gets the campaign\'s content steps, which you can change.</p>' + field('ki-d', 'Draft link (optional)', it.draft || '', 'url') + field('ki-u', 'Published link (optional)', it.url || '', 'url') + (M.id ? '<button class="link small bad" style="align-self:flex-start" data-a="ki-del">Remove this content</button>' : ''), 'ki-save', M.id ? 'Save' : 'Add'); }
  if (M.kind === 'kredit') { const g = komEng(c, M.kid, M.svc), last = (g.reel.drafts || []).slice(-1)[0] || {};
    return wrap('Edit the draft · ' + esc((kdir(M.kid) || {}).name || '') + (kBrands(c).length > 1 ? ' · ' + esc(brandOf(c, M.svc)) : ''), '<div class="field"><label for="kre-l">Draft reel link (Google Drive)</label><input id="kre-l" type="url" placeholder="https://drive.google.com/…" value="' + esc(last.link || '') + '"></div>' + field('kre-c', 'Caption', last.caption || '', 'area') + field('kre-n', 'Note for the client (optional)', last.note || '', 'area') + '<p class="small muted" style="margin:0">The reel stays ' + (g.reel.status === 'changes' ? 'with the KOM for changes' : 'with the client to review') + '. The client sees the new link, caption and note, with your name on the note, and the change shows in Activity.</p>', 'kre-save', 'Save'); }
  if (M.kind === 'krtext') { const g = komEng(c, M.kid, M.svc), lab = { draft: ['Draft reel link', 'https://drive.google.com/…'], post: ['Link to her reel', 'https://www.instagram.com/reel/…'] }[M.what] || [];
    if (M.what === 'ok') return wrap('Approve the reel · ' + esc((kdir(M.kid) || {}).name || '') + bl, field('krt-v', 'Comment (optional)', '', 'area') + '<p class="small muted" style="margin:0">Gioia will tell her to post it.</p>', 'krt-save', 'Approve');
    if (M.what === 'msg') { const cl = S.role === 'client';
      return wrap((cl ? 'Ask a question' : 'Comment') + ' · ' + esc((kdir(M.kid) || {}).name || '') + bl, (cl ? '' : '<div class="stseg" aria-label="Who sees it">' + [['reply', 'To the client'], ['internal', 'Internal note']].map(([v, l]) => '<button type="button" data-a="krm-to" data-v="' + v + '" aria-pressed="' + ((M.to || 'reply') === v) + '">' + l + '</button>').join('') + '</div>') + field('krt-v', cl ? 'Your question' : (M.to === 'internal' ? 'Note for the team' : 'Comment for the client'), M.draft || '', 'area') + '<p class="small muted" style="margin:0">' + (cl ? 'This doesn\'t use a round of changes. The reel stays with you, and Gioia will reply here.' : M.to === 'internal' ? 'Only your team sees this.' : 'The client sees this on the reel and gets an email.') + '</p>', 'krt-save', cl ? 'Send question' : M.to === 'internal' ? 'Save note' : 'Send comment'); }
    return wrap({ draft: 'Add the draft reel', post: 'She has posted', exp: 'When is the draft expected?', chg: (komEng(c, M.kid, M.svc).reel.rounds || []).length + 1 >= komCfg(c).rounds + (komEng(c, M.kid, M.svc).reel.extra || 0) ? 'Ask for final changes' : 'Ask for changes' }[M.what] + ' · ' + esc((kdir(M.kid) || {}).name || '') + bl, (M.what === 'exp' ? field('krt-v', 'Expected date of the draft', g.reel.expected || '', 'date') : M.what === 'chg' ? field('krt-v', 'What would you like changed?', '', 'area') + (() => { const n = (g.reel.rounds || []).length + 1, mx = komCfg(c).rounds + (g.reel.extra || 0); return '<p class="small ' + (n >= mx ? 'bad' : 'muted') + '" style="margin:0">Round ' + n + ' of ' + mx + '.' + (n >= mx ? ' This is your last round of changes for this reel.' : '') + '</p>'; })() : '<div class="field"><label for="krt-v">' + lab[0] + '</label><input id="krt-v" type="url" placeholder="' + lab[1] + '"></div>') + (M.what === 'draft' ? field('krt-c', 'Caption (optional)', '', 'area') + field('krt-n', 'Note for the client (optional)', '', 'text') : M.what === 'post' ? '<div class="meta">' + field('krt-d', 'Posted on', TODAY, 'date') + field('krt-n', 'Bonus content (stories, highlights, TikTok…)', '', 'text') + '</div>' : ''), 'krt-save', M.what === 'chg' ? 'Send to Gioia' : 'Save'); }
  if (M.kind === 'krgo') { const k = komCfg(c), g = komEng(c, M.kid, M.svc);
    return wrap('Tell her to post · ' + esc((kdir(M.kid) || {}).name || '') + bl, field('kgo-d', 'Post on', g.reel.postOn || isoPlus(TODAY, Math.max(1, k.postDays || 1)), 'date') + '<p class="small muted" style="margin:0">Opens WhatsApp with the date and the posting rules.</p>', 'kgo-send', 'Open WhatsApp'); }
  if (M.kind === 'krins') { const ins = komEng(c, M.kid, M.svc).reel.insights || {}, nu = ins.nums || {};
    return wrap('Insights · ' + esc((kdir(M.kid) || {}).name || '') + bl, '<div class="field"><label for="kin-v">Link to the screenshots (Google Drive or similar)</label><input id="kin-v" type="url" placeholder="https://drive.google.com/…" value="' + esc(ins.link || '') + '"></div><p class="small muted" style="margin:0">Copy the figures from her insights screenshots (optional).</p><div class="insgrid">' + INSF.map(([n, l]) => field('kin-' + n, l, nu[n] || '', 'text')).join('') + '</div>' + field('kin-n', 'Note (optional)', ins.nums ? ins.note || '' : '', 'text') + '<p class="small muted" style="margin:0">The client sees the link and the figures on the reel.</p>', 'kin-save', 'Save'); }
  if (M.kind === 'kvmore') { const e = (c.events || []).find(z => z.id === M.id) || {};
    return wrap(esc(e.kom) + ' · ' + vwhen(e), '<div class="stack" style="gap:8px">' + btn('Edit the visit', 'ev-open', { id: e.id, cid: c.id }, 'ghost') + (e.status === 'confirmed' ? btn('Mark as done (no report)', 'kv-mark', { id: e.id, cid: c.id, s: 'done' }, 'ghost') : '') + (e.status !== 'hold' ? btn('Put on hold', 'kv-mark', { id: e.id, cid: c.id, s: 'hold' }, 'ghost') : btn('Book it again', 'kv-mark', { id: e.id, cid: c.id, s: 'confirmed' }, 'ghost')) + (e.date && e.date <= TODAY && !e.noshow ? btn('She didn\'t turn up', 'kv-mark', { id: e.id, cid: c.id, s: 'noshow' }, 'ghost') : '') + btn('Cancel the visit', 'kv-mark', { id: e.id, cid: c.id, s: 'cancelled' }, 'ghost') + '</div>', '', ''); }
  if (M.kind === 'kgoal') { const k = komCfg(c), bs = engBrands(c);
    return wrap('Engagement goals', field('kq-min', 'Likes and comments each reel needs', k.engage.min, 'number') + '<div class="meta">' + bs.map(b => field('kq-g-' + b.id, (bs.length > 1 ? brandOf(c, b.id) + ' reels' : 'Reels') + ' to reach it', k.engage.goals[b.id] || '', 'number')).join('') + '</div>', 'kgoal-save', 'Save goals'); }
  if (M.kind === 'kengage') { const k = komCfg(c), r = (M.id && k.engage.reels.find(z => z.id === M.id)) || {}, bs = engBrands(c), pk = komPicked(c).length ? komPicked(c) : (S.koms || []).filter(z => !z.black || (r.kids || []).includes(z.id)).map(z => ({ kid: z.id }));
    return wrap(M.id ? 'Update the engagement' : 'Add a brand reel', '<div class="meta">' + (bs.length > 1 ? '<div class="field"><label for="kg-svc">Brand</label><select id="kg-svc">' + bs.map(b => '<option value="' + b.id + '"' + (b.id === (r.svc || S.kb) ? ' selected' : '') + '>' + esc(brandOf(c, b.id)) + '</option>').join('') + '</select></div>' : '<input type="hidden" id="kg-svc" value="' + esc((bs[0] || {}).id || '') + '">') + field('kg-date', 'Posted on', r.date || TODAY, 'date') + '</div><div class="field"><label for="kg-url">Link to the reel on the brand\'s Instagram</label><input id="kg-url" type="url" value="' + esc(r.url || '') + '" placeholder="https://www.instagram.com/reel/…"></div>' + field('kg-count', 'Likes and comments so far (target ' + k.engage.min + ')', r.count || '', 'number') +
      '<div class="field"><span class="lab">KOMs who liked and commented</span><div class="kgrid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:4px">' + pk.map(z => '<label class="opt" style="padding:6px 10px"><input type="checkbox" data-kgk="' + z.kid + '"' + ((r.kids || []).includes(z.kid) ? ' checked' : '') + '><span class="small">' + esc((kdir(z.kid) || {}).name || '') + '</span></label>').join('') + '</div></div>' +
      '<div class="row">' + btn('Save', 'kg-save') + btn('Cancel', 'close-modal', {}, 'quiet') + (M.id ? btn('Remove', 'kg-del', { id: M.id }, 'quiet') : '') + '</div>', '', '', 600); }
  return '';
}
function liveMsg(c, t, who) {
  const v = t.live || {}, lead = who === 'lead', m = member(lead ? v.lead : v.streamer), cfg = liveCfg(c, t.svc) || { rate: 30, pct: 25 }, L1 = [], ti = tierOf(v.streamer);
  L1.push('Hi' + (m ? ' ' + m.name.split(' ')[0] : '') + '! Here are the details for the ' + t.title + ' live stream 🎥', '');
  L1.push('📅 ' + (wkDate(v.date) || 'Date to be confirmed'));
  if (v.report || v.from) L1.push('⏰ ' + [v.report ? 'Report ' + t12(v.report) : '', v.from ? 'Live ' + t12(v.from) + (v.to ? '–' + t12(v.to) : '') : ''].filter(Boolean).join(' · '));
  if (v.venue) L1.push('📍 ' + v.venue);
  if (v.promo) L1.push('', '🎯 Promotion: ' + v.promo);
  const bf = briefFiles(t).map(f => f.name.replace(/^Brief · [^·]*· /, ''));
  if (v.link || bf.length) L1.push('', '📎 Brief and documents:', ...(v.link ? [v.link] : []), ...(bf.length ? ['See the attached ' + (bf.length === 1 ? 'file' : 'files') + ': ' + bf.join(', ')] : []));
  L1.push('', 'Please bring your model' + (v.model ? ' (' + v.model + ')' : '') + '. After the session, your model needs to leave a Google review for ' + c.company + '.');
  const sr = lvNum(v, 'srate', lvNum(v, 'rate', ti.rate)), spc = lvNum(v, 'spct', ti.pct), lpc = lvNum(v, 'lpct', tierOf(v.lead).pct), mate = member(lead ? v.streamer : v.lead);
  if (v.buddy && v.lead) L1.push('', '🤝 Buddy session: ' + (lead ? 'you are leading ' + (mate ? mate.name : 'a new streamer') + ' on their first live stream.' : 'you will be streaming with ' + (mate ? mate.name : 'an experienced streamer') + ', who will guide you.'));
  L1.push('', '💰 Pay: ' + (v.buddy && v.lead ? (lead ? lpc + '% commission on sales (no hourly pay for buddy sessions).' : sm(sr) + '/hr (no commission for your first session).') : sm(sr) + '/hr + ' + spc + '% commission on sales.'), '', 'Thank you! – ' + (((S.brand && S.brand.company) || 'Gioia').split(' ')[0].toLowerCase().replace(/^./, x => x.toUpperCase())));
  return L1.join('\n');
}
const isProof = f => /^Sales screenshot/i.test(f.name || '');
function proofBox(c, t) {
  const v = t.live || {}, ps = (t.files || []).filter(isProof), due = v.date ? isoAdd(v.date, 7) : '', cl = S.role === 'client';
  return '<div class="stack" style="gap:6px"><span class="lab">Sales screenshot</span>' + (ps.length ? '<div class="card files" style="padding:0 12px">' + ps.map(fileRow).join('') + '</div>' : '<p class="small muted" style="margin:0">' + (cl ? 'Please upload a screenshot of the total sales from the live stream' + (due ? ' by ' + esc(dFmt(due)) : '') + ', so we can work out the 25% commission.' : 'Waiting for the client to upload it' + (due ? ' (by ' + esc(dFmt(due)) + ')' : '') + '.') + '</p>') +
    '<div><label class="btn' + (ps.length ? ' ghost' : '') + '" style="cursor:pointer">' + I('upload', 'sm') + (ps.length ? 'Upload another' : 'Upload sales screenshot') + '<input type="file" data-salesup="' + t.id + '" accept="image/*,application/pdf" multiple hidden></label></div></div>';
}
function liveCard(c, t) {
  if (!isLive(c, t) || vendorMe()) return '';
  const v = t.live || {}, cl = S.role === 'client', A = isAdmin(), m = member(v.streamer), pay = livePay(c, t), a = v.bill ? adhocOf(c, v.bill) : null;
  const ro = (lab, x) => '<div><span class="lab">' + lab + '</span><div>' + (x || '<span class="muted">—</span>') + '</div></div>';
  if (cl) return '<div class="card stack livecard"><h2>Live stream session</h2><div class="meta">' + ro('Date', esc(wkDate(v.date))) + ro('Time', esc([v.report ? 'Report ' + t12(v.report) : '', v.from ? 'Live ' + t12(v.from) + (v.to ? '–' + t12(v.to) : '') : ''].filter(Boolean).join(' · '))) + ro('Venue', esc(v.venue || '')) + ro('Streamer', esc(m ? m.name : '')) + '</div>' +
    field('lv-promo', 'Promotion for this session', v.promo || '', 'area') + '<div>' + btn('Save promotion', 'live-promo', { id: t.id }) + '</div>' +
    (v.date && v.date <= TODAY ? proofBox(c, t) : '') + (v.hours > 0 ? '<div class="meta">' + ro('Hours streamed', esc(String(v.hours))) + ro('Sales', sm2(v.sales)) + ro('Google review', (v.reviewed ? 'Done' : 'Not yet') + (/^https?:\/\//.test(v.review || '') ? ' · <a href="' + esc(v.review) + '" target="_blank" rel="noopener">View the review ' + I('ext', 'sm') + '</a>' : '')) + '</div>' : '') + '</div>';
  const people = S.team.filter(z => isStreamer(z) || z.id === v.streamer || z.id === v.lead), ti = tierOf(v.streamer), first = v.streamer && !v.buddy && !S.clients.some(x => x.tasks.some(z => z.id !== t.id && z.live && (z.live.streamer === v.streamer || z.live.lead === v.streamer) && z.live.hours > 0));
  const sel = '<div class="field"><label for="lv-streamer">Streamer</label><select id="lv-streamer"><option value="">' + (people.length ? 'Choose who is streaming…' : 'No live streamers yet: set their role on the Team page') + '</option>' + people.map(z => '<option value="' + z.id + '"' + (z.id === v.streamer ? ' selected' : '') + '>' + esc(z.name) + (tierOf(z.id).name ? ' · ' + esc(tierOf(z.id).name) : '') + '</option>').join('') + '</select></div>';
  const st = a ? (a.status === 'paid' ? 'Paid' : a.status === 'pending' && a.date > TODAY ? 'Scheduled · goes to the client on ' + dFmt(a.date) : a.status === 'pending' ? 'Ready to send' : 'Sent') : '';
  return '<div class="card stack livecard"><div class="row between"><h2>Live stream session</h2><span class="row" style="gap:8px">' + (v.sentAt ? '<span class="small muted">' + I('tick', 'sm') + ' Brief sent ' + esc(dFmt(v.sentAt.slice(0, 10))) + '</span>' : '') + btn(I('send', 'sm') + (v.buddy && v.lead ? 'Message first-timer' : 'Message streamer'), 'live-wa', { id: t.id }, 'ghost') + (v.buddy && v.lead ? btn(I('send', 'sm') + 'Message lead', 'live-wa', { id: t.id, who: 'lead' }, 'ghost') : '') + '</span></div>' +
    '<span class="lab2">Schedule</span><div class="meta">' + field('lv-date', 'Date', v.date || '', 'date') + field('lv-report', 'Report time', v.report || '', 'time') + field('lv-from', 'Live from', v.from || '', 'time') + field('lv-to', 'Live until', v.to || '', 'time') + '</div>' + field('lv-venue', 'Venue', v.venue || '') +
    '<span class="lab2">People</span><div class="meta">' + sel + field('lv-model', 'Model', v.model || '') + '</div>' + (A ? '<label class="opt"><input type="checkbox" id="lv-buddy"' + (v.buddy ? ' checked' : '') + '><span><b>Buddy session</b> <span class="small muted">· a first-timer streams with an experienced lead: the lead gets commission only, the first-timer hourly pay only</span></span></label>' + (first ? '<p class="small" style="margin:-4px 0 0;color:var(--warn)">' + I('info', 'sm') + ' This is ' + esc((member(v.streamer) || {}).name || 'their') + '\'s first session. Make it a buddy session?</p>' : '') +
      '<div id="lv-buddybox" class="meta"' + (v.buddy ? '' : ' style="display:none"') + '><div class="field"><label for="lv-lead">Lead (experienced)</label><select id="lv-lead"><option value="">Choose the lead…</option>' + people.filter(z => z.id !== v.streamer).map(z => '<option value="' + z.id + '"' + (z.id === v.lead ? ' selected' : '') + '>' + esc(z.name) + (tierOf(z.id).name ? ' · ' + esc(tierOf(z.id).name) : '') + '</option>').join('') + '</select></div>' + field('lv-lpct', 'Lead\'s commission (%)', String(lvNum(v, 'lpct', tierOf(v.lead).pct)), 'number') + '</div>' +
      '<div class="meta">' + field('lv-srate', (v.buddy ? 'First-timer' : 'Streamer') + '\'s hourly pay (S$)', String(lvNum(v, 'srate', lvNum(v, 'rate', ti.rate))), 'number') + '<div id="lv-spctbox"' + (v.buddy ? ' style="display:none"' : '') + '>' + field('lv-spct', 'Streamer\'s commission (%)', String(lvNum(v, 'spct', ti.pct)), 'number') + '</div></div><p class="small muted" style="margin:-6px 0 0">' + (ti.name ? 'From ' + esc(ti.name) + ' tier' : 'From their Details') + '; change it here for this session only. The client is billed ' + sm((liveCfg(c, t.svc) || {}).rate || 30) + '/hr + ' + livePct(c, t) + '% of sales.</p>' : '') + '<div class="meta" style="display:none"></div>' +
    '<span class="lab2">Promotion and brief</span>' + field('lv-promo', 'Promotion (the client can fill this in too)', v.promo || '', 'area') + field('lv-link', 'Brief and documents link (Google Drive), if you have one', v.link || '') +
    '<div class="stack" style="gap:6px"><span class="lab">Or upload the brief and documents</span>' + (briefFiles(t).length ? '<div class="card files" style="padding:0 12px">' + briefFiles(t).map(fileRow).join('') + '</div>' : '') + '<div><label class="btn ghost" style="cursor:pointer">' + I('upload', 'sm') + (briefFiles(t).length ? 'Upload another' : 'Upload files') + '<input type="file" data-briefup="' + t.id + '" multiple hidden></label></div><span class="small muted">The WhatsApp message says to see the attached files; attach them in WhatsApp before sending.</span></div>' +
    '<span class="lab2">Results</span>' + proofBox(c, t) + '<div class="meta">' + field('lv-hours', 'Hours streamed', v.hours === undefined || v.hours === '' ? '' : String(v.hours), 'number') + field('lv-sales', 'Sales (S$)', v.sales === undefined || v.sales === '' ? '' : String(v.sales), 'number') + '</div>' +
    '<div class="meta">' + field('lv-review', 'Model\'s Google review link', v.review || '') + '<label class="opt" style="align-self:end"><input type="checkbox" id="lv-reviewed"' + (v.reviewed ? ' checked' : '') + '><span>Review done</span></label></div>' +
    (A ? '<div class="livepay"><span class="lab2">' + I('lock', 'sm') + ' Pay · admins only</span>' + (pay ? '<div class="row between"><span class="muted">Bill client: ' + v.hours + ' hr × ' + sm(pay.cfg.rate) + ' + ' + pay.cfg.pct + '% of ' + sm2(v.sales) + '</span><b class="num">' + sm2(pay.bill) + '</b></div><div class="row between"><span class="muted">Pay ' + esc(m ? m.name.split(' ')[0] : 'streamer') + ': ' + v.hours + ' hr × ' + sm(pay.srate) + (pay.spct ? ' + ' + pay.spct + '% of ' + sm2(v.sales) : '') + '</span><b class="num">' + sm2(pay.pay) + '</b></div>' + (v.buddy && v.lead ? '<div class="row between"><span class="muted">Pay ' + esc(((member(v.lead) || {}).name || 'lead').split(' ')[0]) + ' (lead): ' + pay.lpct + '% of ' + sm2(v.sales) + '</span><b class="num">' + sm2(pay.lpay) + '</b></div>' : '') + '<div class="row between" style="border-top:1px solid var(--line);padding-top:6px"><b>Gioia keeps</b><b class="num"' + (pay.keep < 0 ? ' style="color:var(--bad)"' : '') + '>' + sm2(pay.keep) + '</b></div>' : '<p class="small muted" style="margin:0">Enter the hours and sales after the live stream. The client\'s invoice (' + sm((liveCfg(c, t.svc) || {}).rate || 30) + '/hr + ' + ((liveCfg(c, t.svc) || {}).pct || 25) + '% of sales) and the streamer\'s fee are then made for you.</p>') +
      '<div class="row" style="gap:10px;align-items:end;flex-wrap:wrap"><div class="field" style="margin:0"><label for="lv-due">Session invoices are due</label><select id="lv-due">' + [['', 'On receipt'], ['7', '7 days after the invoice date'], ['14', '14 days after the invoice date'], ['30', '30 days after the invoice date']].map(o => '<option value="' + o[0] + '"' + ((c.liveDue || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' + (a ? '<span class="small">Invoice <b>' + esc(a.no) + '</b> · dated ' + esc(dFmt(a.date)) + ' · ' + esc(st) + ' ' + btn('View', 'doc', { type: 'adhoc', id: a.id, cid: c.id }, 'quiet') + (st === 'Ready to send' ? btn(I('send', 'sm') + 'Email client', 'ah-sent', { id: a.id, cid: c.id }, 'sm') : '') + '</span>' : '<span class="small muted">Billed 7 days after the session.</span>') + '</div></div>' : '') +
    '<div>' + btn('Save session', 'live-save', { id: t.id }) + '</div></div>';
}
const sm2 = n => 'S$' + (Number(n) || 0).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function taskPage(c, t) {
  if (!t) return '<div class="lockbox">This task no longer exists.</div>';
  const A = staff(), E = A && !vendorMe(), s = ql(c, t.svc), m = member(t.assignee), cl = S.role === 'client';
  const canSt = A && taskOpen(c, t) && statusOpts(t).length > 1 && !(staged(t) && !curStage(t));
  if (cl && S.confirm === t.id) {
    const mine = t.comments.filter(x => x.client).slice(-1)[0];
    return '<div class="tpage"><button class="backlink" data-a="task-back">' + I('back') + '<h1>Review submitted</h1></button><div class="banner"><span class="big">' + I('tick') + '</span><div><h2 style="font-size:26px">Approved</h2><p style="margin:4px 0 0">You have approved “' + esc(t.title) + '”.</p></div></div>' +
      (mine ? '<div class="stack"><h2>Your comment</h2><div class="card row" style="flex-wrap:nowrap">' + I('chat') + '<span>' + esc(mine.text) + '</span></div></div>' : '') + btn(I('back', 'sm') + 'Back to tasks', 'task-back', {}, 'block bigbtn') + '</div>';
  }
  const label = cLabel(t);
  const assignee = staged(t) ? withNow(c, t) : E ? '<select id="dr-as" data-as="' + t.id + '" aria-label="Assignee"><option value="@client"' + (t.owner === 'client' ? ' selected' : '') + '>Client</option><option value=""' + (t.owner !== 'client' && !t.assignee ? ' selected' : '') + '>Team · unassigned</option>' + teamOpts(t.owner === 'client' ? '' : t.assignee) + '</select>' : E && t.owner === 'gioia' ? '<select id="dr-as" data-as="' + t.id + '" aria-label="Assignee"><option value="">Unassigned</option>' + teamOpts(t.assignee) + '</select>' : '<b>' + (t.owner === 'client' ? (cl ? 'You' : esc(c.contact || 'Client')) : esc(m ? m.name : 'Unassigned')) + '</b>';
  const dueCell = E ? '<input id="dr-due" type="date" data-due="' + t.id + '" value="' + esc(t.due) + '" aria-label="Due date">' : '<b>' + (t.due ? dlong(t.due) : '—') + '</b>';
  const head = '<div class="card stack" style="gap:14px"><div class="row" style="gap:16px;flex-wrap:nowrap;align-items:flex-start"><span class="ticon lg">' + I(svcIcon(t.svc)) + '</span><div class="stack" style="gap:8px">' + (E && S.renaming === t.id ? '<div class="row" style="gap:8px;flex-wrap:nowrap"><input id="tr-title" value="' + esc(t.title) + '" aria-label="Task name" style="font:600 22px var(--display);min-width:280px">' + btn('Save', 'tr-save', { id: t.id }) + btn('Cancel', 'tr-cancel', {}, 'quiet') + '</div>' : '<div class="row" style="gap:6px;flex-wrap:nowrap;align-items:center"><h1 style="font-size:26px">' + esc(t.title) + '</h1>' + (E ? '<button class="iconbtn" data-a="tr-open" data-id="' + t.id + '" aria-label="Rename task" title="Rename task">' + I('edit', 'sm') + '</button>' : '') + (isAdmin() ? '<button class="iconbtn" data-a="td-open" data-id="' + t.id + '" aria-label="Delete task" title="Delete task">' + I('trash', 'sm') + '</button>' : '') + '</div>') + '<span class="row" style="gap:6px">' + (canSt ? '<select class="stpill pill ' + (TONE[t.status] || '') + '" data-ts="' + t.id + '" aria-label="Status" title="Change the status">' + statusOpts(t).map(k => '<option value="' + k + '"' + (t.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>').join('') + '</select>' : pill(t.status, label)) + (t.carried && t.m >= 1 && t.carried.from < t.m ? '<span class="chip carried">' + I('send', 'sm') + 'Carried from ' + esc(mName(c, t.carried.from)) + '</span>' : '') + (t.approve && t.rounds ? '<span class="chip">Revision ' + t.rounds + ' of 2</span>' : '') +
      // admins can switch client approval on or off for a task without steps
      (isAdmin() && !staged(t) && t.owner === 'gioia' && t.status !== 'done' ? '<span class="small muted" style="margin-left:6px">Needs client approval: <b>' + (t.approve ? 'Yes' : 'No') + '</b></span><button class="link small" data-a="t-appr" data-id="' + t.id + '" data-on="' + (t.approve ? '0' : '1') + '">' + (t.approve ? 'Turn off' : 'Turn on') + '</button>' : '') + '</span></div></div>' +
    '<div class="metarow"><div>' + I('user') + '<div class="stack" style="gap:2px;flex:1"><span class="small muted">' + (staged(t) ? 'With now' : cl ? 'Assigned to' : 'Assignee') + '</span><span class="row" style="gap:8px;flex-wrap:nowrap">' + (staged(t) ? whoAv(c, t) : t.owner === 'client' ? stepAv(c, { owner: 'client' }) : avatar(t.assignee)) + assignee + '</span></div></div>' + (A ? '<div>' + I('building') + '<div class="stack" style="gap:2px"><span class="small muted">Client</span><b>' + esc(c.company) + '</b></div></div>' : '') + '<div>' + I('cal') + '<div class="stack" style="gap:2px;flex:1"><span class="small muted">Due date</span>' + dueCell + '</div></div>' + vcCell(c, t) + postCell(c, t, E) + '</div></div>';
  const desc = '<div class="stack" style="gap:6px"><h2>Description</h2>' + (A ? '<textarea id="dr-desc" class="grow" data-desc="' + t.id + '" placeholder="What was done, and what the client should check. The client sees this.">' + esc(t.desc) + '</textarea>' : '<p style="margin:0;white-space:pre-wrap">' + (t.desc ? esc(t.desc) : '<span class="muted">No description.</span>') + '</p>') + '<span class="small muted">' + esc(short(s)) + (mOther(c, t.m) ? ' · ' + mOther(c, t.m) : '') + '</span></div>';
  const cs = curStage(t);
  const status = '';
  const stepsEdit = E && S.editSteps === t.id ? '<div class="card stack"><div class="field"><label for="dr-steps">Steps, one per line. Start each with <b>Client:</b>, <b>Client reviews:</b>, <b>Client approves:</b>, <b>Team:</b> or a team member\'s name, such as <b>' + esc((S.team[1] || S.team[0] || { name: 'Jo' }).name.split(' ')[0]) + ':</b></label><textarea id="dr-steps" rows="9" placeholder="Client: Send the draft&#10;Jo: Edit and optimise&#10;Client approves: Approve the final version&#10;Team: Publish">' + esc(staged(t) ? L.stepsText(t.stages, S.team) : '') + '</textarea></div>' + tplBar('dr-steps') + '<p class="small muted" style="margin:0">' + (staged(t) ? 'Steps already completed stay completed. Clear the box to remove the steps.' : 'The task will start at step 1, and its status will follow whose step it is. The client sees the steps too.') + '</p><div class="row">' + btn('Save steps', 't-steps-save', { id: t.id }) + btn('Cancel', 'steps-cancel', {}, 'quiet') + '</div></div>' : '';
  const stepsBox = stepsEdit ? '<div class="stack" style="gap:8px"><h2>Steps</h2>' + stepsEdit + '</div>' : !staged(t) ? (E ? '<div class="row between card"><span><b>No steps yet.</b> <span class="muted small">Add steps when this work passes back and forth with the client.</span></span>' + btn(I('plus', 'sm') + 'Add steps', 'steps-edit', { id: t.id }, 'ghost') + '</div>' : '') : staged(t) ? '<div class="stack" id="steps" style="gap:8px;scroll-margin-top:90px"><div class="row between"><h2>Steps</h2>' + (E ? '<span class="row small" style="gap:8px"><label for="dr-stage" class="muted">Current step</label><select id="dr-stage" data-stage="' + t.id + '" style="width:auto">' + t.stages.map((x, i) => '<option value="' + i + '"' + (t.stage === i ? ' selected' : '') + (i > L.stepGate(t) ? ' disabled' : '') + '>' + (i + 1) + '. ' + esc(x.title) + (x.owner === 'client' ? ' (client)' : '') + '</option>').join('') + '<option value="' + t.stages.length + '"' + (t.stage >= t.stages.length ? ' selected' : '') + (t.stages.length > L.stepGate(t) ? ' disabled' : '') + '>All completed</option></select><button class="link" data-a="steps-edit" data-id="' + t.id + '">Edit steps</button></span>' : '<span class="small muted">Step ' + Math.min(t.stage + 1, t.stages.length) + ' of ' + t.stages.length + '</span>') + '</div><div class="card steps">' +
    t.stages.map((x, i) => { const who = x.owner === 'client' ? esc(cWho(c, tB(c, t))) + (x.kind === 'approve' ? ' · approval' : x.kind === 'review' ? ' · review' : '') : esc((member(x.assignee) || {}).name || 'Team'), late = x.due && !x.done && x.due < TODAY;
      const ctl = E && !x.done ? '<div class="stpctl">' + (x.owner === 'gioia' ? '<select data-sas="' + t.id + '|' + i + '" aria-label="Step ' + (i + 1) + ' assignee"><option value="">Team (unassigned)</option>' + teamOpts(x.assignee) + '</select>' : '') + '<input type="date" data-sdue="' + t.id + '|' + i + '" value="' + esc(x.due || '') + '" aria-label="Step ' + (i + 1) + ' due date"' + (late ? ' class="late"' : '') + '></div>' : '';
      const now = i === t.stage ? (A && x.owner === 'gioia' ? btn(I('tick', 'sm') + 'Mark done', 't-step', { id: t.id }, 'sm') : A ? btn('Done for client', 'stage-next', { id: t.id }, 'quiet sm') : cl && x.owner === 'client' && x.kind !== 'approve' ? btn(I('tick', 'sm') + 'Done', 't-step', { id: t.id }, 'sm') : '<span class="pill gold">Now</span>') : '';
      return '<div class="stp' + (i === t.stage ? ' now' : '') + (x.done ? ' done' : '') + '"><span class="dot ' + (x.done ? 'on' : '') + '">' + (x.done ? I('tick', 'sm') : i + 1) + '</span><div style="flex:1;min-width:0"><b>' + esc(x.title) + '</b><div class="small muted">' + who + (x.due && (!A || x.done) ? ' · <span' + (late ? ' style="color:var(--crit);font-weight:600"' : '') + '>due ' + dshort(x.due) + '</span>' : '') + (x.done && x.by ? ' · done by ' + esc(x.by) + (x.at ? ', ' + fmtAt(x.at) : '') : '') + '</div>' + ctl + '</div>' + now + (i === t.stage - 1 && x.done && (A ? isAdmin() || x.by === (member(S.me) || {}).name : cl && x.owner === 'client' && !(t.stages[t.stage] && t.stages[t.stage].owner === 'gioia' && t.status !== 'todo')) ? '<button class="link small" data-a="t-step-undo" data-id="' + t.id + '" title="Marked done by mistake? Put this step back.">Undo</button>' : '') + '</div>'; }).join('') + '</div></div>' : '';

  const canAdd = A || (cl && needsClient(t));
  const files = '<div class="stack" id="atts" style="gap:8px;scroll-margin-top:90px"><h2>Attachment (' + t.files.length + ')</h2>' + (t.files.length ? '<div class="card files" style="padding:0 14px">' + t.files.map(fileRow).join('').replace('class="file"', 'class="file" style="border-top:0"') + '</div>' : '<p class="small muted" style="margin:0">Nothing attached yet.</p>') + '<input type="file" id="up-' + t.id + '" data-up="' + t.id + '" multiple hidden>' +
    (canAdd ? '<div class="grid g2">' + btn(I('upload') + 'Upload file', 'pick-file', { key: t.id }, 'quiet block bigbtn') + btn(I('link') + 'Add link', 'link-open', { key: t.id }, 'quiet block bigbtn') + '</div>' : '') + '</div>';
  const comments = '<div class="stack" id="cmts" style="gap:8px;scroll-margin-top:90px"><h2>' + (cl ? 'Activity &amp; comments' : 'Comments') + ' (' + t.comments.length + ')</h2><div class="card stack" style="gap:0;padding:0 16px">' + t.comments.map(x => { const long = x.text.length > 600 && !(S.cmOpen || []).includes(x.id), mine = (x.mentions || []).includes(D.me.key) || (cl && (x.mentions || []).includes('client'));
      return '<div id="cm-' + esc(x.id) + '" class="cmt2' + (x.internal ? ' internal' : '') + (mine ? ' tagged' : '') + '">' + cmtAv(c, x) + '<div style="flex:1;min-width:0"><div class="cmhead"><b>' + (cl && x.client ? 'You' : esc(x.client ? c.contact + ' (Client)' : x.by)) + '</b>' + (x.internal ? '<span class="chip">Team only</span>' : '') + (mine ? '<span class="chip tagchip">Mentions you</span>' : '') + '<span class="small muted" style="margin-left:auto;white-space:nowrap">' + fmtAt(x.at) + (isAdmin() || (x.key ? x.key === D.me.key : cl ? x.client : !x.client && x.by === (member(S.me) || {}).name) ? ' · <button class="link small" data-a="cm-del" data-id="' + t.id + '" data-c="' + esc(x.id) + '">Delete</button>' : '') + '</span></div><div class="cmtxt' + (long ? ' clamp' : '') + '">' + cmText(c, x) + '</div>' + (x.text.length > 600 ? '<button class="link small" data-a="cm-more" data-c="' + esc(x.id) + '">' + (long ? 'Show more' : 'Show less') + '</button>' : '') + '</div></div>'; }).join('') +
    (A ? '' : '') + '<div class="field" style="padding:12px 0"><label for="cm-text">' + (cl && t.status === 'awaiting' ? 'Your comment (needed to request changes, optional when approving)' : cl && staged(t) && cs && cs.owner === 'client' ? 'Add a note for the team (optional)' : 'Add a comment') + '</label><div class="mwrap"><textarea id="cm-text" class="grow" data-mention="' + c.id + '" placeholder="Write a comment. Type @ to tag someone."></textarea><div class="mlist" id="mlist" hidden></div></div><p class="small muted" style="margin:4px 0 0">' + (A ? 'Admins are told about every comment. Type @ to notify someone else on the project.' : 'Type @ to notify someone on the project.') + '</p>' + (cl && (t.status === 'awaiting' || (staged(t) && cs && cs.owner === 'client')) ? '' : '<div class="row">' + btn('Post comment', 't-comment', { id: t.id }, 'ghost') + (A ? '<label class="small row" style="gap:6px;cursor:pointer"><input type="checkbox" id="cm-internal"> Team only (the client won\'t see it)</label>' : '') + '</div>') + '</div></div></div>';
  let main = '';
  if (staged(t)) {
    if (!cs) main = '';
    else if (A && cs.owner === 'gioia') { const nx = t.stages[t.stage + 1]; main = btn(I('send') + 'Complete step ' + (t.stage + 1) + (nx ? ' and pass to ' + (nx.owner === 'client' ? 'the client' : 'the team') : ' and finish'), 't-step', { id: t.id }, 'block bigbtn'); }
    else if (A) main = '<div class="lockbox" style="padding:14px">Waiting for the client: ' + esc(cs.title) + '.</div>' + btn('Mark the client\'s step as done on their behalf', 'stage-next', { id: t.id }, 'quiet block');
    else if (cs.owner === 'client' && cs.kind === 'approve') main = decideBtns(t);
    else if (cs.owner === 'client') main = btn(I('send') + 'Done, send to the team', 't-step', { id: t.id }, 'block bigbtn') + '<p class="small muted" style="margin:0;text-align:center">Add any links above first. The team is notified straight away.</p>';
  } else if (A) {
    if (t.owner === 'gioia' && t.approve && ['todo', 'progress', 'changes', 'cdraft', 'creview'].includes(t.status)) main = btn(I('send') + (t.status === 'changes' ? 'Resubmit for client review' : 'Submit for client review'), 't-submit', { id: t.id }, 'block bigbtn');
    else if (t.status === 'approved' || (t.owner === 'gioia' && !t.approve && t.status !== 'done')) main = btn(I('tick') + 'Mark as completed', 't-done', { id: t.id }, 'block bigbtn') + '<p class="small muted row" style="justify-content:center;gap:6px;margin:0">' + I('clock', 'sm') + 'Approval doesn\'t complete a task, in case there are follow-up actions. The client is notified when you mark it as completed.</p>';
    else if (t.owner === 'client' && t.status !== 'done') main = btn(I('tick') + 'Mark as received', 't-done', { id: t.id }, 'block bigbtn');
    else if (t.status === 'awaiting') main = '<div class="lockbox" style="padding:14px">Waiting for the client to review. You\'ll be notified when they respond.</div>';
  } else {
    if (t.status === 'awaiting') main = decideBtns(t);
    else if (t.owner === 'client' && ['todo', 'cdraft'].includes(t.status)) main = btn(I('send') + 'Mark as sent to the team', 't-sent', { id: t.id }, 'block bigbtn');
  }
  const canPost = isAdmin() && t.m >= 1 && !['general', 'prep'].includes(t.svc) && !t.adhoc && t.status !== 'done' && t.m < c.quote.months;
  if (!taskOpen(c, t)) main = '<div class="lockbox" style="padding:14px">' + I('lock', 'sm') + ' This task is in a locked month. You can plan it now (title, steps, assignee, due date); it can be worked on once its month unlocks.</div>';
  const banner = A && t.status === 'approved' && !staged(t) ? '<div class="banner"><span class="big">' + I('tick') + '</span><div><h2 style="font-size:26px">Client approved</h2><p style="margin:4px 0 0">The client has approved “' + esc(t.title) + '”.</p></div></div>' : '';
  return '<div class="tpage"><button class="backlink" data-a="task-back">' + I('back') + '<h1>' + (banner ? 'Client approved' : 'Task details') + '</h1></button>' + banner + tpw('tk-head', head) + tpw('tk-live', liveCard(c, t)) + tpw('tk-steps', stepsBox) + tpw('tk-desc', desc) + status + tpw('tk-files', files) + tpw('tk-comments', comments) + tpw('tk-main', main + (() => {
    // postpone on the left, reminder on the right when both are there
    const rem = isAdmin() && t.status !== 'done' && taskOpen(c, t) ? btn(I('bell', 'sm') + 'Send reminder', 'nudge-open', { id: t.id }, 'ghost block') : '', post = canPost ? btn(I('cal', 'sm') + 'Postpone task', 'tpost-open', { id: t.id }, 'ghost block') : '';
    return rem && post ? '<div class="btnpair">' + post + rem + '</div>' : post + rem; })()) + (cl ? '' : '<div class="stack" style="gap:8px"><h2>Activity timeline</h2><div class="card">' + timelineHtml(t, c) + '</div></div>') + '</div>';
}
function tplBar(ta) {
  return '<div class="tplbar"><select data-tpl="' + ta + '" aria-label="Use a step template"><option value="">Use a saved template…</option>' + S.templates.map(t => '<option value="' + t.id + '">' + esc(t.name) + ' (' + t.count + ' steps)</option>').join('') + '</select><button class="link" data-a="tpl-save-open" data-ta="' + ta + '">Save these steps as a template</button><button class="link" data-a="tpl-manage">Manage templates</button></div>';
}
function prepTplSection() {
  const L2 = S.prepTemplates.slice().sort((x, y) => x.name.localeCompare(y.name));
  return '<div class="row between" style="margin-top:18px"><div><h1 style="font-size:30px">Preparation templates</h1><p class="muted" style="margin:4px 0 0">Ready-made lists of set-up tasks, such as logins, brand assets and kick-off. Add one to a project\'s Preparation deliverables in one click, then adjust it for that client.</p></div>' + btn(I('plus', 'sm') + 'New preparation template', 'ptpl-open', { id: '' }) + '</div>' +
    (L2.length ? '<div class="grid g2">' + L2.map(t => { const mine = isAdmin() || t.by === S.me;
      return '<div class="card stack"><div class="row between"><h2>' + esc(t.name) + '</h2><span class="chip">' + t.tasks.length + ' tasks</span></div><ol class="tplsteps">' + t.tasks.slice(0, 8).map(k => '<li>' + (k.owner === 'client' ? '<span class="chip client">Client</span> ' : '') + esc(k.title) + (k.steps ? ' <span class="small muted">· ' + L.toStages(k.steps, S.team).length + ' steps</span>' : '') + '</li>').join('') + (t.tasks.length > 8 ? '<li class="muted">and ' + (t.tasks.length - 8) + ' more</li>' : '') + '</ol><div class="row between"><span class="small muted">By ' + esc(t.byName || '') + (t.editedBy && t.editedBy !== t.byName ? ', last edited by ' + esc(t.editedBy) : '') + ' · ' + fmtAt(t.at) + '</span><span class="row" style="gap:6px">' + btn('Edit', 'ptpl-open', { id: t.id }, 'quiet') + (mine ? btn('Delete', 'ptpl-del', { id: t.id }, 'quiet') : '') + '</span></div></div>'; }).join('') + '</div>' : '<div class="lockbox"><h2>No preparation templates yet</h2><p>Create one here, or open a project\'s Preparation deliverables and click "Save as template".</p></div>');
}
function ptplRows() { return S.modal.rows; }
function ptplSync() { const M = S.modal; if (!M || M.kind !== 'ptpl') return; const n = document.getElementById('pt-name'); if (n) M.name = n.value; M.rows.forEach((r, i) => { const t = document.getElementById('pt-t-' + i), o = document.getElementById('pt-o-' + i), s = document.getElementById('pt-s-' + i); if (t) r.title = t.value; if (o) r.owner = o.value; if (s && s.value !== 'keep') r.steps = s.value ? (S.templates.find(z => z.id === s.value) || {}).steps || '' : ''; }); }
function ptplModal(M) {
  const stepSel = (r, i) => { const cur = S.templates.find(z => z.steps === r.steps); return '<select id="pt-s-' + i + '" data-ptrow="1" aria-label="Steps" style="width:auto"><option value="">No steps</option>' + (r.steps && !cur ? '<option value="keep" selected>Current steps (' + L.toStages(r.steps, S.team).length + ')</option>' : '') + S.templates.map(z => '<option value="' + z.id + '"' + (cur && cur.id === z.id ? ' selected' : '') + '>Steps: ' + esc(z.name) + '</option>').join('') + '</select>'; };
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:760px"><h2>' + (M.id ? 'Edit preparation template' : 'New preparation template') + '</h2>' + field('pt-name', 'Template name', M.name || '', 'text', true) +
    '<div class="stack" style="gap:6px"><span class="lab">Tasks</span>' + M.rows.map((r, i) => '<div class="ptrow"><input id="pt-t-' + i + '" value="' + esc(r.title) + '" placeholder="Task, e.g. Send brand assets" aria-label="Task"><select id="pt-o-' + i + '" aria-label="Who does it" style="width:auto"><option value="gioia"' + (r.owner !== 'client' ? ' selected' : '') + '>Team</option><option value="client"' + (r.owner === 'client' ? ' selected' : '') + '>Client</option></select>' + stepSel(r, i) + '<button class="iconbtn" data-a="ptpl-row-del" data-i="' + i + '" aria-label="Remove task">' + I('x', 'sm') + '</button></div>').join('') + '<div>' + btn(I('plus', 'sm') + 'Add task', 'ptpl-row-add', {}, 'ghost') + '</div></div>' +
    '<p class="small muted" style="margin:0">Steps come from your Step templates, for tasks that pass between the team and the client. Adding the template to a project copies the tasks, so later changes here don\'t alter projects that already use it.</p><div class="row">' + btn('Save template', 'ptpl-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
}
const wrapM = (h, body, act, label) => '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>' + h + '</h2>' + body + '<div class="row">' + btn(label, act) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
function ptApplyModal(M, c) {
  const t = S.prepTemplates.find(z => z.id === M.tid) || S.prepTemplates[0], have = new Set(c.tasks.filter(z => z.svc === 'prep').map(z => z.title.toLowerCase()));
  if (!t) return wrapM('Add from a template', '<p class="muted" style="margin:0">There are no preparation templates yet. Create one under Templates.</p>', 'close-modal', 'OK');
  const fresh = t.tasks.filter(k => !have.has(k.title.toLowerCase()));
  return wrapM('Add preparation tasks from a template', '<div class="field"><label for="pa-t">Template</label><select id="pa-t" data-pat="1">' + S.prepTemplates.map(z => '<option value="' + z.id + '"' + (z.id === t.id ? ' selected' : '') + '>' + esc(z.name) + ' (' + z.tasks.length + ' tasks)</option>').join('') + '</select></div><ol class="tplsteps" style="max-height:260px;overflow:auto">' + t.tasks.map(k => '<li' + (have.has(k.title.toLowerCase()) ? ' class="muted"' : '') + '>' + (k.owner === 'client' ? '<span class="chip client">Client</span> ' : '') + esc(k.title) + (have.has(k.title.toLowerCase()) ? ' · already in this project' : '') + '</li>').join('') + '</ol>' + (c.prep !== 'open' ? '<label class="opt"><input type="checkbox" id="pa-start" checked><span>Open preparation now, so the client and team can start</span></label>' : '') + '<p class="small muted" style="margin:0">' + fresh.length + ' task' + (fresh.length === 1 ? '' : 's') + ' will be added. You can assign people and due dates afterwards.</p>', 'ptapply-go', 'Add ' + fresh.length + ' task' + (fresh.length === 1 ? '' : 's'));
}
function templatesPage() {
  return '<div class="row between"><div><h1>Templates</h1><h2 style="margin:14px 0 0">Step templates</h2><p class="muted" style="margin:4px 0 0">Named step flows the whole team can reuse, add to and edit. Pick one when adding steps to a task or a catalogue service, then adjust it for that client.</p></div>' + btn(I('plus', 'sm') + 'New template', 'tpl-open', { id: '' }) + '</div>' +
    (S.templates.length ? '<div class="grid g2">' + S.templates.slice().sort((x, y) => x.name.localeCompare(y.name)).map(t => { const st = L.toStages(t.steps, S.team), mine = isAdmin() || t.by === S.me;
      return '<div class="card stack"><div class="row between"><h2>' + esc(t.name) + '</h2><span class="chip">' + st.length + ' steps</span></div><ol class="tplsteps">' + st.map(x => '<li><span class="chip' + (x.owner === 'client' ? ' client' : '') + '">' + (x.owner === 'client' ? (x.kind === 'approve' ? 'Client approves' : x.kind === 'review' ? 'Client reviews' : 'Client') : esc((member(x.assignee) || {}).name || 'Team')) + '</span> ' + esc(x.title) + '</li>').join('') + '</ol><div class="row between"><span class="small muted">By ' + esc(t.byName || '') + (t.editedBy && t.editedBy !== t.byName ? ', last edited by ' + esc(t.editedBy) : '') + ' · ' + fmtAt(t.at) + '</span>' + '<span class="row" style="gap:6px">' + btn('Edit', 'tpl-open', { id: t.id }, 'quiet') + (mine ? btn('Delete', 'tpl-del-open', { id: t.id }, 'quiet') : '') + '</span>' + '</div></div>'; }).join('') + '</div>' : '<div class="lockbox"><h2>No templates yet</h2><p>Create one here, or open a task with steps and click "Save these steps as a template".</p></div>') + prepTplSection();
}
function tplModal(M) {
  const t = S.templates.find(x => x.id === M.id) || {};
  return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:560px"><h2>' + (M.id ? 'Edit template' : 'Save as a step template') + '</h2>' + field('tp-name', 'Template name', M.name != null ? M.name : t.name || '', 'text', true) + '<div class="field"><label for="tp-steps">Steps, one per line. Start each with <b>Client:</b>, <b>Client reviews:</b>, <b>Client approves:</b>, <b>Team:</b> or a team member\'s name</label><textarea id="tp-steps" rows="10">' + esc(M.steps != null ? M.steps : t.steps || '') + '</textarea></div><p class="small muted" style="margin:0">Everyone on the team can see and use this template. Using it copies the steps, so later changes to the template don\'t alter tasks that already use it.</p><div class="row">' + btn('Save template', 'tpl-save', { id: M.id || '' }) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
}
function budgetBox(b, label) {
  const over = b.balance < 0;
  return '<div class="stack" style="gap:10px"><span class="lab">' + esc(label) + '</span><div class="grid g3 budget"><div class="field"><span class="small muted">Service value</span><b class="num">' + sm(b.value) + '</b></div><div class="field"><span class="small muted">Given to the team</span><b class="num">' + sm(b.assigned) + '</b></div><div class="field"><span class="small muted">' + (over ? 'Over by' : 'Balance') + '</span><b class="num" style="color:var(--' + (over ? 'crit' : b.balance > 0 ? 'ok' : 'ink') + ')">' + sm(Math.abs(b.balance)) + '</b></div></div><span class="small muted">' + (over ? 'The fees add up to more than the client pays for this service.' : 'Every fee on the ' + b.tasks + ' task' + (b.tasks === 1 ? '' : 's') + ' in this service' + (b.s.billing === 'monthly' && !b.s.adhoc ? ' this month' : '') + ' counts towards it.') + '</span></div>';
}
function vcCell(c, t) {
  if (S.role === 'client') return '';
  const cost = L.taskCost(c, S.fees, t), n = cost.own.length + cost.share.length;
  if (!isAdmin()) return n ? '<div class="vccell" data-a="vc-open" data-id="' + t.id + '" role="button" tabindex="0">' + I('coins') + '<div class="stack" style="gap:2px"><span class="small muted">Your fee</span><b>' + sm(cost.total) + '</b></div></div>' : '';
  const v = L.taskValue(c, t), bud = L.svcBudget(c, S.fees, t.svc, t.m);
  return '<div class="vccell" data-a="vc-open" data-id="' + t.id + '" role="button" tabindex="0" title="Edit value and fees">' + I('coins') + '<div class="stack" style="gap:3px"><span class="small muted">Value and cost <span class="link">Edit</span></span>' + (bud ? '<span class="vcline">Balance <b' + (bud.balance < 0 ? ' style="color:var(--crit)"' : '') + '>' + sm(bud.balance) + '</b></span>' : '<span class="vcline">Client pays <b>' + sm(v) + '</b></span>') + '<span class="vcline">Team cost <b>' + sm(cost.total) + '</b></span></div></div>';
}
function moneyPanel(c, t) {
  if (S.role === 'client') return '';
  const cost = L.taskCost(c, S.fees, t), line = x => { const f = x.f, m = member(f.member), w = feeWhere(f); return '<button class="feerow" data-a="' + (isAdmin() ? 'fee-edit' : 'fee-view') + '" data-id="' + f.id + '">' + avatar(f.member) + '<span style="flex:1;text-align:left">' + esc(m ? m.name : 'Removed') + '<br><span class="small muted">' + (f.kind === 'task' ? (w.step || 'This task') : (f.proj ? 'Share of the whole-project fee' : 'Share of the monthly ' + esc(ql(c, f.svc) ? short(ql(c, f.svc)) : '') + ' sum') + ' (' + sm(f.amount) + ' over ' + L.feeTasks(c, f).length + ' tasks, ' + (f.rule === 'all' ? 'all tasks done' : 'pro-rata') + ')') + '</span></span><b class="num">' + sm(x.amount) + '</b>' + (f.kind === 'task' ? feePill(f) : '') + '</button>'; };
  const lines = [...cost.own, ...cost.share];
  if (!isAdmin()) return lines.length ? '<div class="stack" style="gap:8px"><h2>Your fee on this task</h2><div class="card stack">' + lines.map(line).join('') + '</div></div>' : '';
  const v = L.taskValue(c, t), s = ql(c, t.svc), set = t.value !== undefined && t.value !== null && t.value !== '', sib = c.tasks.filter(x => x.svc === t.svc && x.m === t.m).length, bud = L.svcBudget(c, S.fees, t.svc, t.m);
  const share = '<details class="faq"' + (set ? ' open' : '') + '><summary class="small">This task\'s share of the service value (optional, for margin reports)</summary><div class="field" style="margin-top:8px"><label for="tv-val" class="small muted">What the client pays for this task (S$)</label><input id="tv-val" type="number" min="0" data-tval="' + t.id + '" value="' + (set ? esc(t.value) : '') + '" placeholder="' + v + '"><span class="small muted">' + (set ? 'Set by an admin. Clear to split evenly.' : freeWs(s) ? 'Not billed separately.' : 'Shown as ' + sm(v) + ': ' + sm(feeBase(c, s)) + ' ÷ ' + sib + ' tasks. This doesn\'t limit the fees you can give.') + '</span></div></details>';
  return '<div class="stack" style="gap:8px"><div class="row between"><h2>Value and cost</h2><span class="small muted">Admins only</span></div><div class="card stack">' + (bud ? budgetBox(bud, short(s) + (t.m && s.billing === 'monthly' && !s.adhoc ? ', ' + mName(c, t.m) : '')) + '<hr class="sep">' : '') + '<div class="row between"><span class="lab">Fees on this task</span><b class="num">' + sm(cost.total) + '</b></div>' + lines.map(line).join('') + btn(I('plus', 'sm') + 'Add a fee for this task' + (staged(t) ? ' or one of its steps' : ''), 'fee-new', { kind: 'task', cid: c.id, task: t.id }, 'ghost block') + (bud || set ? share : '') + '</div></div>';
}
function newTaskDrawer() {
  const d = S.drawer, c = cAll().find(x => x.id === d.cid) || client(), list = c ? [...wsList(c).filter(s => !freeWs(s)), ...(c.prep === 'open' ? [{ id: 'prep', name: 'Preparation', billing: 'prep' }] : []), { id: 'general', name: 'General (ad-hoc)', billing: 'general' }] : [], s = list.find(x => x.id === d.svc) || null, monthly = s && s.billing === 'monthly' && !s.adhoc;
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="New task"><div class="dhead">' + I('plus') + '<h2>New task</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' +
    '<div class="meta"><div class="field"><label for="nt-cid">Client <span class="req">*</span></label><select id="nt-cid" data-nt="cid">' + S.clients.map(x => '<option value="' + x.id + '"' + (c && x.id === c.id ? ' selected' : '') + '>' + esc(cname(x)) + '</option>').join('') + '</select></div><div class="field"><label for="nt-svc">Deliverable <span class="req">*</span></label><select id="nt-svc" data-nt="svc"><option value="">Choose…</option>' + list.map(x => '<option value="' + esc(x.id) + '"' + (d.svc === x.id ? ' selected' : '') + '>' + esc(short(x)) + (x.billing === 'general' ? ' (not tied to a service)' : x.billing === 'prep' ? ' (before the first month)' : x.adhoc ? ' (added)' : '') + '</option>').join('') + '</select></div>' +
    (monthly ? '<div class="field"><label for="nt-m">Month</label><select id="nt-m" data-nt="m">' + Array.from({ length: c.quote.months }, (_, i) => i + 1).map(x => '<option value="' + x + '"' + (+d.m === x ? ' selected' : '') + '>' + mName(c, x) + (inv(c, x).status === 'paid' ? '' : ' (locked until paid)') + '</option>').join('') + '</select></div>' : '') + '</div>' +
    field('nt-title', 'Task', d.title || '', 'text', true) + field('nt-desc', 'Description (the client sees this)', d.desc || '', 'area') +
    '<div class="meta"><div class="field"><label for="nt-owner">Who does it</label><select id="nt-owner"><option value="gioia">The team</option>' + (S.team.some(isVendor) ? '<option value="vendor">A vendor</option>' : '') + '<option value="client">The client sends it</option></select></div><div class="field"><label for="nt-as">Assigned to</label><select id="nt-as"><option value="">Unassigned</option>' + teamOpts(d.assignee) + '</select></div>' + field('nt-due', 'Due date', d.due || '', 'date') + '<label class="opt" style="align-self:end"><input type="checkbox" id="nt-appr"> Needs client approval</label></div>' +
    '<details class="stack"' + (d.steps ? ' open' : '') + '><summary class="lab" style="cursor:pointer">Steps (optional), for work that passes back and forth with the client</summary><div class="field" style="margin-top:8px"><label for="nt-steps" class="small muted">One step per line. Start each with <b>Client:</b>, <b>Client reviews:</b>, <b>Client approves:</b>, <b>Team:</b> or a team member\'s name to assign that step</label>' + tplBar('nt-steps') + '<textarea id="nt-steps" rows="7" placeholder="Client: Write the original content in Chinese&#10;Jo: Develop the English article and optimise for SEO&#10;Client approves: Approve the final headlines&#10;Team: Publish">' + esc(d.steps || '') + '</textarea></div></details>' +
    '<p class="small muted" style="margin:0">' + (s && s.billing === 'prep' ? 'Preparation tasks are unlocked now, before the first month starts.' : s && s.billing === 'general' ? 'General tasks sit outside the quoted services and are open straight away.' : monthly ? 'Added to the chosen month only. To add it every month, edit the service in the catalogue.' : 'Added to this deliverable.') + '</p><div class="row">' + btn('Add task', 'task-create') + btn('Cancel', 'close', {}, 'quiet') + '</div></div></div></div>';
}
function syncNewTask() { const d = S.drawer; if (!d || d.kind !== 'newtask') return; ['title', 'desc', 'due', 'steps'].forEach(k => { const e = document.getElementById('nt-' + k); if (e) d[k] = e.value; }); const a = document.getElementById('nt-as'); if (a) d.assignee = a.value; }
function quoteDrawer() {
  const d = S.drawer, isNew = d.id === 'new', newAcct = d.aid === 'new', c = isNew ? null : cAll().find(x => x.id === d.id), q = d.q, a = acct(d.aid);
  const opts = [...S.catalogue, ...(c ? c.quote.lines.filter(l => !svc(l.id)) : [])], osvc = id => opts.find(o => o.id === id);
  const tmp = { quote: Object.assign({}, q, { discount: 0, lines: q.ids.map(osvc).filter(Boolean) }), extra: [] };
  const drafts = newAcct ? [] : projectsOf(d.aid).filter(x => !['accepted', 'cancelled'].includes(x.quote.status)), sentNo = c && c.quote.status !== 'pending' && d.no !== c.quote.no;
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="Quotation"><div class="dhead">' + I('doc') + '<h2>' + (isNew ? 'New quotation' : 'Quotation ' + esc(c.quote.no)) + '</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' +
    '<div class="meta"><div class="field"><label for="qd-client">Client <span class="req">*</span></label><select id="qd-client" data-qclient="1"><option value="new"' + (newAcct ? ' selected' : '') + '>New client…</option>' + S.accounts.filter(x => !x.archived || x.id === d.aid).map(x => '<option value="' + x.id + '"' + (x.id === d.aid ? ' selected' : '') + '>' + esc(x.company) + '</option>').join('') + '</select></div>' +
    (newAcct ? '' : '<div class="field"><label for="qd-proj">Project <span class="req">*</span></label><select id="qd-proj" data-qproj="1"><option value="new"' + (isNew ? ' selected' : '') + '>New project…</option>' + drafts.map(x => '<option value="' + x.id + '"' + (x.id === d.id ? ' selected' : '') + '>' + esc(pname(x)) + ' (' + esc(x.quote.no) + ', ' + STATUS[x.quote.status] + ')</option>').join('') + '</select></div>') + '</div>' +
    (newAcct ? '<div class="meta">' + field('qd-company', 'Company', d.company || '', 'text', true) + field('qd-contact', 'Contact person', d.contact || '') + field('qd-email', 'Google email', d.email || '', 'email') + field('qd-website', 'Website', d.website || '') + '</div>' : '') +
    '<div class="meta">' + field('qd-name', 'Project name', d.name || '', 'text', true) + field('qd-no', 'Quotation number', d.no || '', 'text', true) + '</div>' +
    (c && c.quote.status !== 'pending' ? '<label class="opt' + (d.override ? ' on' : '') + '"><input type="checkbox" id="qd-override"' + (d.override ? ' checked' : '') + '><span>This quotation has been sent. Change its number anyway (recorded in the activity log)</span></label>' : '') +
    '<div class="stack" style="gap:8px"><span class="lab">Services <span class="req" style="color:var(--crit)">*</span></span>' + opts.map(s => '<label class="opt ' + (q.ids.includes(s.id) ? 'on' : '') + '"><input type="checkbox" data-qsvc="' + s.id + '"' + (q.ids.includes(s.id) ? ' checked' : '') + '><span style="flex:1"><b>' + esc(s.name) + '</b><br><span class="small muted">' + esc(s.bullets[0] || '') + '</span></span><span class="num"><b>' + money(s.price) + '</b><br><span class="small muted">' + (s.billing === 'once' ? 'one-time' : 'per month') + '</span></span></label>').join('') + '</div>' +
    '<div class="meta"><div class="field"><label for="qd-start">First month</label><input id="qd-start" type="month" data-qf="start" value="' + esc(q.start) + '"></div><div class="field"><label for="qd-months">Contract length (months)</label><input id="qd-months" type="number" min="1" max="24" data-qf="months" value="' + q.months + '"></div></div>' + discEditor('qdd', q.discounts, q.ids.map(osvc).filter(Boolean), tmp) + depEditor('qdp', q.deposit, tmp) +
    '<div class="field"><label for="qd-welcome">Welcome note on the proposal page (optional)</label><textarea id="qd-welcome" class="grow" placeholder="' + esc(S.brand.welcome ? 'Leave empty to use your standard message from Settings' : 'A personal note to the client. Set a standard message in Settings.') + '">' + esc(d.welcome || '') + '</textarea></div>' + scheduleHtml(tmp) +
    (D.email ? field('qd-to', 'Send to (email)', d.to != null ? d.to : (isNew ? d.email || '' : c.email), 'email') : '') +
    '<div class="grid" style="grid-template-columns:1fr 1fr">' + btn(I('doc', 'sm') + 'Preview', 'qd-preview', {}, 'ghost block', !q.ids.length) + btn('Save draft', 'qd-save', {}, 'quiet block', !q.ids.length) + '</div>' + (D.email ? btn(I('send', 'sm') + 'Email quotation to client', 'qd-email', {}, 'block bigbtn', !q.ids.length) + '<p class="small muted" style="margin:0">Sends the quotation as a PDF, with your terms, to the address above, and marks it as sent.</p>' : '<p class="small muted" style="margin:0"><b>Send</b> puts the proposal in the client\'s portal, where they can view it and accept, ask for changes or decline. Let them know with the portal invite from the client page. You can also download the PDF from Preview.</p>') +
    '<div class="grid" style="grid-template-columns:1fr 1fr">' + btn(I('send', 'sm') + (c && ['changes', 'declined'].includes(c.quote.status) ? 'Send updated proposal' : 'Send'), 'qd-send', {}, 'block', !q.ids.length) + btn('Mark as accepted', 'qd-accept', {}, 'quiet block', !q.ids.length) + '</div></div></div></div>';
}
function svcDrawer() {
  const d = S.drawer.draft;
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="Service"><div class="dhead">' + I('layers') + '<h2>' + (d.isNew ? 'Add service' : 'Edit service') + '</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' + field('e-name', 'Service name', d.name, 'text', true) +
    '<div class="meta">' + field('e-price', 'Price ($)', d.price, 'number') + '<div class="field"><label for="e-billing">Billing</label><select id="e-billing"><option value="once"' + (d.billing === 'once' ? ' selected' : '') + '>One-time (Month 1)</option><option value="monthly"' + (d.billing === 'monthly' ? ' selected' : '') + '>Monthly</option></select></div></div>' +
    field('e-bullets', 'Quotation description, one point per line', d.bullets.join('\n'), 'area') + field('e-note', 'Small note under the description', d.note) + '<label class="opt" style="align-items:flex-start"><input type="checkbox" id="e-visits"' + (d.visits ? ' checked' : '') + '><span><b>Includes visits</b><br><span class="small muted">Such as KOM visits or shoots at an outlet. Projects with this service get Appointments on their calendar, and the client confirms visit times there.</span></span></label>' + '<label class="opt" style="align-items:flex-start"><input type="checkbox" id="e-engage"' + (d.engage ? ' checked' : '') + '><span><b>KOM engagement</b><br><span class="small muted">KOMs like and comment on the brand\'s own posts. Tracked in the engagement section of the KOMs tab, and shown on Deliverables from there.</span></span></label>' +
    '<label class="opt" style="align-items:flex-start"><input type="checkbox" id="e-live"' + (d.live ? ' checked' : '') + '><span><b>Live stream sessions</b><br><span class="small muted">Each task is one session, with its date, streamer, promotion and results. Recording the hours and sales makes the client\'s session invoice (7 days after the session) and the streamer\'s fee.</span></span></label>' +
    (d.live ? '<div class="meta">' + field('e-lrate', 'Client pays (S$ per hour)', String(d.liveRate || 30), 'number') + field('e-lpct', 'Commission on sales (%), all to the streamer', String(d.livePct || 25), 'number') + '</div>' : '') + '<h3>Deliverable tasks</h3>' +
    d.tasks.map((t, i) => { const txt = Array.isArray(t[3]) ? L.stepsText(t[3]) : (t[3] || ''), n = L.parseSteps(txt).length, open = (d.open || []).includes(i) || n; return '<div class="stack" style="gap:6px"><div class="trow"><input id="et-title-' + i + '" type="text" value="' + esc(t[0]) + '" aria-label="Task ' + (i + 1) + '" placeholder="Task"><select id="et-owner-' + i + '" aria-label="Task ' + (i + 1) + ' owner"><option value="gioia"' + (t[1] === 'gioia' ? ' selected' : '') + '>Team</option><option value="client"' + (t[1] === 'client' ? ' selected' : '') + '>Client</option></select><label class="small"><input id="et-appr-' + i + '" type="checkbox"' + (t[2] ? ' checked' : '') + '> Approval</label><span class="row" style="gap:10px"><button class="link" data-a="svc-steps" data-i="' + i + '">' + (n ? n + ' steps' : 'Add steps') + '</button><button class="link" data-a="svc-row-del" data-i="' + i + '">Remove</button></span></div>' + (open ? '<textarea id="et-steps-' + i + '" rows="5" aria-label="Steps for task ' + (i + 1) + '" placeholder="Client: …&#10;Team: …&#10;Client approves: …">' + esc(txt) + '</textarea>' + tplBar('et-steps-' + i) : '') + '</div>'; }).join('') + '<p class="small muted" style="margin:0">Steps: one per line, starting with <b>Client:</b>, <b>Client reviews:</b>, <b>Client approves:</b> or <b>Team:</b>. A task with steps passes back and forth, and its status follows the current step.</p>' +
    '<div>' + btn(I('plus', 'sm') + 'Add task', 'svc-row-add', {}, 'quiet') + '</div><h3>Preparation tasks</h3><p class="small muted" style="margin:-6px 0 0">Added when you click Start preparation on a project with this service, before the first month. One per line; start with <b>Client:</b> for things the client sends.</p><textarea id="e-prep" rows="4" placeholder="Client: Send website login details&#10;Kick-off call and goals">' + esc((d.prep || []).map(p => (p[1] === 'client' ? 'Client: ' : '') + p[0]).join('\n')) + '</textarea><p class="small muted" style="margin:0">Changes apply to new quotations. Existing ones keep their own copy.</p><div class="row">' + btn('Save service', 'svc-save') + btn('Cancel', 'close', {}, 'quiet') + (d.isNew ? '' : btn('Delete', 'svc-delete', {}, 'quiet')) + '</div></div></div></div>';
}
/* @mentions: who can be tagged on this project's comments */
function mentionables(c, internal) {
  const onProj = m => m.admin || c.tasks.some(t => t.assignee === m.id || (t.stages || []).some(x => x.assignee === m.id)) || S.fees.some(f => f.cid === c.id && f.member === m.id);
  const ppl = S.team.filter(m => m.active !== false && onProj(m) && 'm:' + m.id !== D.me.key).map(m => ({ key: 'm:' + m.id, name: m.name, sub: 'Gioia team' }));
  if (staff() && !internal && c.contact) ppl.push({ key: 'client', name: c.contact, sub: 'Client · ' + c.company });
  return ppl;
}
function cmText(c, x) {
  const names = (x.mentions || []).map(k => k === 'client' ? c.contact : (member(k.slice(2)) || {}).name).filter(Boolean);
  let h = esc(x.text); names.sort((a, b) => b.length - a.length).forEach(n => { h = h.split('@' + esc(n)).join('<span class="mention">@' + esc(n) + '</span>'); });
  return h;
}
/* where a notification leads: the task (and the comment, step or attachment), or the page or section it is about */
function openGo(go) {
  const [kind, cid, tid, mid] = String(go).split(':'), cl = S.role === 'client', c = cAll().find(x => x.id === cid);
  if (kind === 'mytasks') { if (cl) S.ptab = 'tasks'; else S.view = 'mytasks'; return; }
  if (kind === 'fees') { if (!cl) S.view = 'earnings'; return; }
  if (kind === 'cal') { if (c) S.cid = c.id; if (cl) S.ptab = 'calendar'; else S.view = 'calendar'; return; }
  if (!c) return;
  if (kind === 'kom') { S.cid = c.id; if (cl) S.ptab = 'koms'; else { S.view = 'client'; S.ctab = 'koms'; } return; }
  const t = tid && c.tasks.find(x => x.id === tid);
  if (kind === 'att' && t && (!cl || canSee(c, t))) { ACT.task({ id: t.id, cid: c.id }); S.focus = 'atts'; return; }
  if (kind === 'ws' && tid) { ACT['open-ws']({ cid: c.id, id: tid, m: 1 }); return; }
  if (kind === 'rep') { S.cid = c.id; S.repT = mid || 'social'; S.repM = tid || ''; S.repMs = Object.assign({}, S.repMs, { [S.repT + ':' + c.id]: tid || '' }); if (cl) S.ptab = 'reports'; else { S.view = 'client'; S.ctab = 'reports'; } return; }
  if (kind === 'files') { S.cid = c.id; if (cl) S.ptab = 'files'; else { S.view = 'client'; S.ctab = 'files'; } return; }
  if ((kind === 'task' || kind === 'cm') && t && (!cl || canSee(c, t))) { ACT.task({ id: t.id, cid: c.id }); if (kind === 'cm') { S.focus = mid && t.comments.some(z => z.id === mid) ? 'cm-' + mid : 'cmts'; if (mid) S.cmOpen = [...(S.cmOpen || []), mid]; } return; }
  S.cid = c.id; if (cl) S.ptab = 'overview'; else { S.view = 'client'; S.ctab = 'overview'; }
}
// a KOM notification: open her card, choose the brand, unfold the right panel and scroll to the exact place
function komGo(c, e) {
  const kid = e.kid, t0 = String(e.text || ''), brands = kBrands(c), svc = e.svc && brands.some(b => b.id === e.svc) ? e.svc : brands.length === 1 ? brands[0].id : '';
  S.kOpen = { [kid]: true }; if (S.kb && S.kb !== svc) S.kb = '';
  const visit = e.cal || /visit|appointment|outlet|manager|treatment|^(proposed|booked|confirmed|moved|cancelled|rescheduled)/i.test(t0) && !/reel|draft/i.test(t0);
  let sel = '.khead[data-kid="' + kid + '"]';
  if (svc) {
    const hk = kid + ':' + svc;
    S.kBrand = Object.assign({}, S.kBrand, { [c.id + ':' + kid]: svc });
    S.jSec = Object.assign({}, S.jSec, { [(visit ? 'ap' : 'ct') + ':' + hk]: true });
    if (!visit) {
      const it = /reel|draft|insights|caption|post/i.test(t0) || !jItems(c, kid, svc).some(x => x.kind === 'extra' && t0.includes(x.name)) ? 'reel' : (jItems(c, kid, svc).find(x => x.kind === 'extra' && t0.includes(x.name)) || {}).id;
      const key = 'c:' + c.id + ':' + svc + ':' + kid + ':' + it;
      S.apOpen = Object.assign({}, S.apOpen, { [key]: true });
      if (it === 'reel' && /question|comment|asked for (final )?changes|approved/i.test(t0)) { S.rthOpen = Object.assign({}, S.rthOpen, { [c.id + ':' + svc + ':' + kid]: true }); S.jFlash = { key, text: (t0.match(/"([\s\S]+)"$/) || [])[1] || '' }; sel = '.jcard[data-jk="' + key + '"] .rthread'; }
      else sel = '.jcard[data-jk="' + key + '"]';
    } else sel = '.jsec-ap';
  }
  setTimeout(() => {
    let el = document.querySelector(sel) || document.querySelector('.khead[data-kid="' + kid + '"]');
    if (S.jFlash && S.jFlash.text) { const hit = [...document.querySelectorAll('.jcard[data-jk="' + S.jFlash.key + '"] .rnote')].reverse().find(n => n.textContent.includes(S.jFlash.text.slice(0, 40))); if (hit) { el = hit; hit.classList.add('flash'); } }
    S.jFlash = null;
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 120);
}
// Campaign rules: which of the client's people get this brand's emails (none ticked = everyone)
function kcPeople(c) { const out = []; if (c.email) out.push({ email: c.email.toLowerCase(), name: c.contact || c.email, mail: true }); (c.contacts || []).forEach(z => { if (z.email && !out.some(o => o.email === z.email.toLowerCase())) out.push({ email: z.email.toLowerCase(), name: z.name || z.email, mail: z.mail !== false }); }); return out; }
function kcTo(c, svc, to) { const ppl = kcPeople(c); if (ppl.length < 2) return '';
  return '<div class="field"><label>Client emails for this brand go to</label><div class="row" style="gap:6px 14px;flex-wrap:wrap">' + ppl.map(z => '<label class="opt" style="padding:4px 8px"><input type="checkbox" data-kcto="' + esc(svc) + '" value="' + esc(z.email) + '"' + (to.includes(z.email) ? ' checked' : '') + '><span>' + esc(z.name) + (z.mail ? '' : ' <span class="small muted">(emails off)</span>') + '</span></label>').join('') + '</div><span class="small muted">Draft reels, comments, visit times and confirmations for ' + esc(brandOf(c, svc)) + '. Tick none to send them to everyone with Emails on. Everyone still sees both brands in the portal.</span></div>'; }
// what the send button says: it emails the client (or the person on a quick invoice); a quick invoice with no email is only marked
const sendLbl = r => r.src && r.src.quick ? (r.src.quick.to && r.src.quick.to.email ? 'Email invoice' : 'Mark as sent') : 'Email client';
function noteGo(e) {
  const t0 = String(e.text || ''), cl = S.role === 'client', adm = isAdmin(), c = cAll().find(x => x.id === e.cid), has = re => re.test(t0), head = t0.split(/[:"]/)[0], hasH = re => re.test(head); // head: the notification's own words, not the quoted comment or title
  const to = (view, extra) => { S.view = view; S.menu = null; Object.assign(S, extra || {}); };
  const acc = (asub, cid) => to('billing', { asub, afc: cid || '' });
  const tab = (st, ct) => { if (cl) S.ptab = ct; else to('client', { ctab: st }); };
  const fee = hasH(/\bfees?\b|earned|paid you|^paid |payment details/i);
  // Funds: business expenses, income, transfers, opening balances -> the Funds page, opening the record when it still exists
  if (adm && (e.bx || e.ft || hasH(/business expense|opening balance|^(recorded|updated) (a transfer|income)|^removed (the transfer|the income)/i))) {
    to('funds', { fAcct: '' });
    let id = e.bx || '', k = 'exp';
    if (!id && e.ft) { id = e.ft; k = e.fk || 'in'; }
    if (!id) { const m = t0.match(/business expense (.+?)(?: \(S?\$[\d,.]+\))?$/); const hit = m && (S.bizexp || []).filter(x => x.name === m[1]).slice(-1)[0]; if (hit) id = hit.id; }
    if (id && fundRecs().some(r => r.kind === k && r.id === id)) S.modal = { kind: 'fundview', k, id };
    return;
  }
  if (!c) { // not about one project
    if (cl) { S.ptab = 'overview'; return; }
    if (String(e.cid || '').startsWith('a:') || has(/^deleted the client/i)) return to('clients');
    if (has(/invoice/i)) { // a team invoice: open it, on the list it is in (To pay or Paid)
      const no = (t0.match(/invoice ([A-Z]{1,4}-\d{6}-\d+)/i) || [])[1], b = no && (S.bills || []).find(z => z.no === no);
      if (adm) { acc('teaminv'); S.billF = b ? (b.status === 'paid' ? 'paid' : 'open') : 'all'; } else to('earnings');
      if (b && !b.file) S.modal = { kind: 'doc', type: 'bill', bill: b };
      return;
    }
    if (has(/^paid |removed the payment/i)) return adm ? acc('history') : to('earnings');
    if (has(/payment details/i)) return adm ? to('team') : to('earnings');
    if (has(/welcome email| is now (an admin|a vendor|a team member)|profile photo/i)) return to(adm ? 'team' : 'mytasks');
    if (has(/step template/i)) return to('templates');
    if (has(/KOM directory|KOMs into the directory/i)) return to('koms');
    if (has(/reminder settings|daily reminders/i)) return to(adm ? 'settings' : 'mytasks');
    return to(fee ? 'earnings' : 'mytasks');
  }
  if (e.kom || (e.cal && komOn(c)) || has(/^reminder: (kom visit|check the reel|ask .* for her insights)/i) && komOn(c)) { S.cid = c.id; if (e.kid) komGo(c, e); return tab('koms', 'koms'); }
  if (e.cal || has(/^(proposed (a time|\d+ times) for a visit|booked a visit|confirmed the visit|updated the visit|removed the visit)/i)) { S.cid = c.id; if (cl) S.ptab = 'calendar'; else to('calendar'); return; }
  S.cid = c.id; if (!cl) S.view = 'client';
  // a deleted task: the project's Recently deleted list, where it can be recovered
  if (!cl && /^deleted the task/i.test(t0)) { tab('activity'); S.focus = 'trash'; S.trashFor = (t0.match(/"([^"]+)"/) || [])[1] || ''; return; }
  const quoted = [...t0.matchAll(/"([^"]+)"/g)].map(m => m[1]), t = (e.tid && c.tasks.find(x => x.id === e.tid)) || c.tasks.find(x => quoted.includes(x.title));
  const prep = () => { if (c.prep === 'open' || cl) { ACT['open-ws']({ cid: c.id, id: 'prep', m: 1 }); if (cl) S.ptab = 'tasks'; } else tab('work', 'workspaces'); };
  // fees: the team member's own fees page; admins see the project's fees in Accounts
  if (!cl && fee && !(t && has(/^(assigned you a fee|you have earned)/i))) return adm ? acc('fees', c.id) : to('earnings');
  if (has(/^(preparation started|added \d+ preparation task|saved the preparation tasks)/i)) return prep();
  // reports and leads: open Reports on the right type
  { const ads = hasH(/\bads report\b|\bleads?\b|leads sheet/i), rep = ads || hasH(/social media report|\breport\b/i);
    if (rep && !hasH(/session report|kom|comment|mentioned/i)) { S.repT = ads ? 'ads' : 'social'; if (cl) { S.cid = c.id; S.ptab = 'reports'; return; } return to('client', { cid: c.id, ctab: 'reports' }); } }
  if (t && (!cl || canSee(c, t))) {
    ACT.task({ id: t.id, cid: c.id });
    if (has(/comment|mentioned/i)) { S.focus = e.mid && t.comments.some(z => z.id === e.mid) ? 'cm-' + e.mid : 'cmts'; if (e.mid) S.cmOpen = [...(S.cmOpen || []), e.mid]; }
    else if (has(/^(uploaded|shared a link)/i)) S.focus = 'atts';
    else if (has(/step|steps|undid|moved .* to (completed|step)|is now (for the client|with the team)/i) && L.staged(t)) S.focus = 'steps';
    return;
  }
  if (e.note || hasH(/^added an internal note/i)) { tab('overview', 'overview'); setTimeout(() => { const n = document.getElementById('nn-text'); if (n) n.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 250); return; }
  if (has(/^(uploaded|shared a link|deleted ")/i)) return tab('files', 'files');
  if (has(/expense/i)) { if (adm) { S.acat = 'exp'; return acc('costcat', c.id); } return tab('overview', 'overview'); }
  if (has(/deposit/i)) return adm ? acc('deposits', c.id) : tab('overview', 'invoices');
  if (has(/quotation|proposal|renewal|\bsigned\b/i)) return tab(adm ? 'quote' : 'overview', 'proposal');
  if (has(/invoice|payment|\bpaid\b|refund/i)) return tab(adm ? 'invoices' : 'overview', 'invoices');
  if (has(/unfinished task|^deleted the task|^moved "/i)) return tab('work', 'workspaces');
  return tab('overview', 'overview');
}
function smallModal(M) {
  if (M.kind === 'a2hs') return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:720px;padding:0;overflow:hidden">' + a2hsHtml() + '<div class="row" style="padding:0 20px 18px;justify-content:flex-end">' + btn('Done', 'close-modal', {}, '') + '</div></div></div>';
  const c = cAll().find(x => x.id === M.cid), wrap = (h, body, act, label, cls) => '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>' + h + '</h2>' + body + '<div class="row">' + btn(label, act, {}, cls || '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (M.kind === 'undo') { const t = c && c.tasks.find(z => z.id === M.id), st = t && t.stages[t.stage - 1];
    return wrap('Undo step ' + (t ? t.stage : '') + '?', '<p class="muted" style="margin:0">' + (st ? '"' + esc(st.title) + '" goes back to not done, and the task returns to this step.' : '') + ' Everyone on the task can see the reason.</p><div class="field"><label for="un-why">Why are you undoing it? <span class="req">*</span></label><textarea id="un-why" rows="3" placeholder="For example: marked done by mistake, the files are not ready yet"></textarea></div>', 'undo-go', 'Undo step', 'danger'); }
  if (M.kind === 'remcfg') {
    const r = D.google.remindCfg, sel = (id, v, opts) => '<select id="' + id + '">' + opts.map(([k, l]) => '<option value="' + k + '"' + (+k === +v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>', fld = (l, h) => '<div class="field"><label>' + l + '</label>' + h + '</div>', chk = (id, on, l) => '<label class="opt" style="padding:8px 12px"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span><b>' + l + '</b></span></label>';
    const rng = (a, b, f) => Array.from({ length: b - a + 1 }, (_, k) => a + k).map(n => [n, f(n)]);
    return wrap('Reminder settings', fld('Send each day at', sel('rc-hour', r.hour, rng(6, 20, h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm') + ' (Singapore time)'))) +
      chk('rc-team', r.team, 'Team members and vendors') + '<div class="meta">' + fld('Remind about tasks due', sel('rc-tb', r.teamBefore, rng(1, 7, n => n === 1 ? '1 day before' : n + ' days before'))) + fld('Repeat overdue tasks', sel('rc-oe', r.overdueEvery, rng(0, 14, n => n === 0 ? 'Once only' : n === 1 ? 'Every day' : 'Every ' + n + ' days'))) + '</div>' +
      chk('rc-client', r.client, 'Clients') + '<div class="meta">' + fld('Nudge when work has waited', sel('rc-ca', r.clientAfter, rng(1, 14, n => n === 1 ? '1 day' : n + ' days'))) + fld('Then repeat', sel('rc-ce', r.clientEvery, rng(0, 30, n => n === 0 ? 'Not again' : n === 1 ? 'Every day' : 'Every ' + n + ' days'))) + '</div>' +
      '<div class="meta">' + fld('Invoice reminder', sel('rc-ib', r.invBefore, rng(0, 14, n => n === 0 ? 'None before' : n === 1 ? '1 day before it is due' : n + ' days before it is due'))) + fld('On the due date', sel('rc-id', r.invOnDue ? 1 : 0, [[1, 'Remind them'], [0, 'No reminder']])) + '</div>' +
      chk('rc-admin', r.admin, 'Weekly summary for admins') + fld('Summary day', sel('rc-wd', r.weekday, [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']])), 'remcfg-save', 'Save settings');
  }
  if (M.kind === 'nudge') {
    const c = client(), t = c.tasks.find(z => z.id === M.id), cs = curStage(t), onClient = staged(t) ? !!cs && cs.owner === 'client' : t.owner === 'client' || ['cdraft', 'creview', 'awaiting'].includes(t.status);
    const id = onClient ? '' : (staged(t) && cs && cs.assignee) || t.assignee, m = member(id), who = onClient ? (c.contact || 'the client') : m ? m.name : '';
    if (!onClient && !m) return wrap('Send a reminder', '<p style="margin:0">Nobody is assigned to “' + esc(t.title) + '” yet. Assign someone first, then send the reminder.</p>', 'close-modal', 'OK');
    return wrap('Send a reminder', '<div class="row" style="gap:12px;flex-wrap:nowrap">' + whoAv(c, t) + '<p style="margin:0">' + (onClient ? 'Remind <b>' + esc(who) + '</b> that “' + esc(t.title) + '” is waiting for them.' : 'Remind <b>' + esc(who) + '</b> about “' + esc(t.title) + '”.') + ' They get an email and a notification in the bell.</p></div>' + field('nd-note', 'Note (optional)', '', 'area') + '<p class="small muted" style="margin:0">For example: “Urgent, the client needs this by 3pm today.”</p>', 'nudge-send', 'Send reminder');
  }
  if (M.kind === 'tpost') {
    const c = client(), t = c.tasks.find(z => z.id === M.id), later = Array.from({ length: c.quote.months - t.m }, (_, k) => t.m + 1 + k);
    return wrap('Postpone task', '<p class="small muted" style="margin:0">Move “' + esc(t.title) + '” from ' + esc(mName(c, t.m)) + ' to a later month.' + (t.due ? ' Its due date moves with it.' : '') + '</p><div class="field"><label for="tp-to">Postpone to</label><select id="tp-to">' + later.map(x => '<option value="' + x + '">' + mName(c, x) + (inv(c, x).status === 'paid' ? '' : ' (locked until paid)') + '</option>').join('') + '</select></div>', 'tpost-go', 'Postpone');
  }
  if (M.kind === 'evbrand') {
    const c = cAll().find(z => z.id === M.cid) || client(), e = (c.events || []).find(z => z.id === M.id);
    if (!e) { S.modal = null; return ''; }
    const mb = S.role === 'client' ? myBrands(c) : [], own = b => !mb.length || mb.includes(L.svcBrand(c, b.id)), bs = kBrands(c).slice().sort((a, b) => (own(a) ? 0 : 1) - (own(b) ? 0 : 1));
    const cl = S.role === 'client', tf = '<div class="field"><label for="evc-treat">Treatment or service' + (cl ? ' <span class="req">*</span>' : '') + '</label><input type="text" id="evc-treat" value="' + esc(e.treatment || '') + '" placeholder="For example: Hydrafacial, scalp treatment"><span class="small muted">What the KOM will receive at this visit.</span></div>';
    if (!e.either) return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:440px"><h2>Confirm this visit</h2><p class="muted" style="margin:0">' + esc(e.kom) + (e.outlet ? ' · ' + esc(e.outlet) : '') + ' · ' + esc(dlong(e.date)) + (e.time ? ', ' + esc(e.time) : '') + ' · ' + esc(brandOf(c, e.svc)) + '</p>' + tf + '<div class="row" style="gap:8px">' + btn(I('tick', 'sm') + 'Confirm', 'ev-confirm', { id: e.id, cid: c.id, go: 1 }) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:440px"><h2>Which brand is this visit for?</h2><p class="muted" style="margin:0">' + esc(e.kom) + (e.outlet ? ' · ' + esc(e.outlet) : '') + ' · ' + esc(dlong(e.date)) + (e.time ? ', ' + esc(e.time) : '') + '</p><p class="small muted" style="margin:0">This time was offered to ' + esc(brandOf(c, '*')) + '. Once you confirm it for one brand, it is no longer offered to the other.</p>' + tf + '<div class="stack" style="gap:8px">' +
      bs.map(b => btn(I('tick', 'sm') + 'Confirm for ' + esc(brandOf(c, b.id)), 'ev-confirm', { id: e.id, cid: c.id, svc: b.id, go: 1 }, own(b) ? '' : 'ghost')).join('') + '</div><div class="row">' + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'repnew') {
    const c = cAll().find(z => z.id === M.cid) || client(), kind = M.k, have = repStore(c, kind), nxt = (() => { for (let i = 0; i < 24; i++) { const d = new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1 - i, 1)).toISOString().slice(0, 7); if (!have[d]) return d; } return TODAY.slice(0, 7); })();
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:420px"><h2 style="margin:0">New ' + (kind === 'ads' ? 'ads' : 'social media') + ' report</h2><p class="small muted" style="margin:0">Which month is it for? ' + (kind === 'ads' ? 'You add the spend and results; the leads for that month are already there.' : 'You add each post and its figures.') + '</p>' +
      '<div class="field"><label for="rp-new">Month</label><input type="month" id="rp-new" value="' + esc(nxt) + '"></div><div class="row">' + btn('Start', 'rp-new') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'sumprev') {
    const L2 = M.list, z = L2[M.i] || L2[0];
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:680px;width:96vw"><div class="row between"><h2 style="margin:0">' + (M.k === 'monthly' ? 'Monthly' : 'Tonight\'s') + ' summary, as the client gets it</h2>' + btn('Close', 'close-modal', {}, 'quiet') + '</div>' +
      (L2.length > 1 ? '<div class="row wrap" style="gap:6px">' + L2.map((y, i) => btn(y.subject.split(': ').slice(1).join(': ') || y.subject, 'sp-pick', { i }, i === M.i ? '' : 'quiet')).join('') + '</div>' : '') +
      '<div class="row between" style="gap:10px"><p class="small muted" style="margin:0"><b>' + esc(z.subject) + '</b><br>To: ' + esc(z.to.join(', ')) + '</p>' + (M.k === 'daily' ? btn('Send this now', 'sp-send', { i: M.i }, 'quiet') : '') + '</div>' +
      '<iframe title="Email preview" sandbox="" style="width:100%;height:65vh;border:1px solid var(--line,#e7dfcf);border-radius:12px;background:#f4efe5" srcdoc="' + esc(mailPics(z.html)) + '"></iframe></div></div>';
  }
  if (M.kind === 'rtypes') {
    const c = cAll().find(z => z.id === M.cid) || client(), T = repTypesOf(c);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:460px"><h2 style="margin:0">Reports for this project</h2><p class="small muted" style="margin:0">Tick the reports this project gets. ' + (c.repTypes ? 'You set these.' : 'These are worked out from its services until you save.') + ' The client sees a type once something in it is shared.</p>' +
      REP_TYPES.map(([k, l]) => '<label class="opt"><input type="checkbox" id="rt-' + k + '"' + (T[k] ? ' checked' : '') + '><span>' + l + ({ social: ' <span class="muted">(posts on Instagram and Facebook)</span>', ads: ' <span class="muted">(ad results and the leads sheet)</span>', kom: ' <span class="muted">(coming soon)</span>', live: ' <span class="muted">(coming soon)</span>' }[k]) + '</span></label>').join('') +
      '<div class="row">' + btn('Save', 'rt-save', { cid: c.id }) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'leadnotes') {
    const c = cAll().find(z => z.id === M.cid) || client(), list = ((c.leadNotes || {})[M.id] || []), log = ((c.leadLog || {})[M.id] || []), me = (D.me && (D.me.name || D.me.email)) || '', v = leadSt(c, { id: M.id });
    const lead = ((c.leads || {}).rows || []).find(z => z.id === M.id) || {}, when = a => { const d = new Date(Date.parse(a) + 8 * 3600e3).toISOString(); return d8s(d.slice(0, 10)) + ', ' + hm(d.slice(11, 16)); };
    const items = [].concat(lead.at ? [{ at: lead.at, k: 'in' }] : [], log.map(z => Object.assign({ k: 'st' }, z)), list.map(z => Object.assign({ k: 'note' }, z))).sort((a, b) => (a.at || '').localeCompare(b.at || ''));
    const row = z => z.k === 'in' ? '<div class="lnlog small muted">' + esc(when(z.at)) + ' · Came in from the ' + esc(srcLabel(lead.source)) + ' ad</div>' : z.k === 'st' ? '<div class="lnlog small"><span class="muted">' + esc(when(z.at)) + ' · ' + esc(z.by) + '</span> <span class="lst st-' + (z.st === 'pending' ? 'contacted' : z.st) + '">' + esc(leadStName(z.st === 'pending' ? 'contacted' : z.st)) + '</span>' + (z.info ? ' <span class="muted">' + esc(z.info.replace(/(\d{4}-\d{2}-\d{2})/g, m => d8s(m)).replace(/\b(\d{2}:\d{2})\b/g, m => hm(m))) + '</span>' : '') + '</div>' :
      '<div class="lnitem"><div class="row between" style="gap:8px"><span class="small"><b>' + esc(z.by) + '</b> <span class="muted">· ' + esc(when(z.at)) + '</span></span>' + (isAdmin() || z.by === me ? '<button class="link small" data-a="lead-note-del" data-at="' + esc(z.at) + '">Delete</button>' : '') + '</div><div style="white-space:pre-wrap">' + esc(z.t) + '</div></div>';
    const B = leadDob(lead.dob);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2 style="margin:0">' + esc(M.name) + (B ? ' <span class="lage">' + esc(B.label) + ', age: ' + (B.exact ? '' : 'about ') + B.age + '</span>' : '') + '</h2><p class="small muted" style="margin:0">Status: <span class="lst st-' + v.st + '">' + esc(leadStName(v.st)) + '</span>' + (v.st === 'closed' && v.amt ? ' · ' + m2(v.amt) : '') + '</p>' +
      '<span class="lab">Activity and notes</span><div class="stack" style="gap:8px;max-height:340px;overflow:auto">' + (items.length ? items.map(row).join('') : '<p class="muted" style="margin:0">Nothing yet.</p>') + '</div>' +
      '<div class="field"><label for="ln-t">Add a note</label><textarea id="ln-t" rows="3" placeholder="E.g. Called, wants a 3-room HDB audit in January"></textarea></div>' +
      '<div class="row">' + btn('Add note', 'lead-note-add', { cid: c.id }) + btn('Done', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'leadst') {
    const c = cAll().find(z => z.id === M.cid) || client(), st = M.st, old = (c.leadStat || {})[M.id] || {}, ap = old.appt || {};
    const remind = (id, def) => '<div class="field"><label for="' + id + '">' + (st === 'mia' || st === 'kiv' ? 'Remind to follow up' : 'If they do not reply, remind to follow up') + '</label><select id="' + id + '">' + [[0, st === 'mia' || st === 'kiv' ? 'No reminder' : 'Don\'t remind'], [1, 'After 1 day'], [2, 'After 2 days'], [3, 'After 3 days'], [5, 'After 5 days'], [7, 'After 1 week'], [14, 'After 2 weeks'], [30, 'After 1 month']].map(o => '<option value="' + o[0] + '"' + (o[0] === def ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>';
    const date = (id, l, v) => '<div class="field"><label for="' + id + '">' + l + '</label><input type="date" id="' + id + '" value="' + esc(v || '') + '"></div>', time = (id, l, v) => '<div class="field"><label for="' + id + '">' + l + '</label><input type="time" id="' + id + '" value="' + esc(v || '') + '"></div>';
    const note = (l, ph) => '<div class="field"><label for="ls-note">' + l + '</label><textarea id="ls-note" rows="3" placeholder="' + esc(ph) + '"></textarea></div>';
    let body = '';
    if (st === 'contacted') body = date('ls-date', 'Date contacted', TODAY) + remind('ls-days', 3) + note('Note (optional)', 'E.g. Sent our package over WhatsApp');
    else if (st === 'followed') body = date('ls-date', 'Date followed up', TODAY) + remind('ls-days', 3) + note('Note (optional)', 'E.g. Called again, will reply this week');
    else if (st === 'booked') body = '<div class="kcg kcg-2">' + date('ls-date', 'Appointment date', ap.date) + time('ls-time', 'Time', ap.time) + '</div><div class="field"><label for="ls-loc">Location</label><input id="ls-loc" value="' + esc(ap.loc || '') + '" placeholder="E.g. Her home in Bishan, or our office"></div><p class="small muted" style="margin:0">The appointment goes onto the Calendar (and into Google Calendar if you added it there).</p>' + note('Note (optional)', 'E.g. 4-room HDB, wants a full audit');
    else if (st === 'met') body = '<label class="opt"><input type="checkbox" id="ls-same"' + (ap.date ? ' checked' : ' disabled') + '><span>Same as appt date and time' + (ap.date ? ': ' + esc(d8s(ap.date)) + (ap.time ? ', ' + esc(hm(ap.time)) : '') : ' <span class="muted">(no appointment was recorded for this lead; set Booked appt first to use this)</span>') + '</span></label>' + '<div class="kcg kcg-2" id="ls-when">' + (ap.date ? date('ls-date', 'Date met', ap.date).replace('<input', '<input disabled') + time('ls-time', 'Time', ap.time).replace('<input', '<input disabled') : date('ls-date', 'Date met', TODAY) + time('ls-time', 'Time', '')) + '</div>' + note('Meeting notes', 'What was discussed, what they want next');
    else if (st === 'closed') body = '<div class="field"><label for="ls-amt">How much was closed? (S$, optional: you can add it later)</label><input id="ls-amt" type="number" min="0" step="0.01" value="' + esc(old.amt || '') + '"></div>' + note('Note (optional)', 'E.g. Signed the full home audit package');
    else if (st === 'replied1' || st === 'replied2') body = note('Notes', 'What they said, e.g. Interested, asked about the price for a 4-room HDB');
    else if (st === 'rejected') body = note('Notes', 'Why they said no');
    else if (st === 'na') body = note('Notes', 'Why it does not apply, e.g. Looking for something we do not offer');
    else if (st === 'mia' || st === 'kiv') body = note('Notes', st === 'mia' ? 'E.g. No reply after 2 follow-ups' : 'E.g. Moving house in March, try again then') + remind('ls-days', 0);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:460px"><h2 style="margin:0">' + esc(M.name) + '</h2><p style="margin:0"><span class="lst st-' + st + '">' + esc(leadStName(st)) + '</span></p>' + body +
      '<div class="row">' + btn('Save', 'leadst-save', { cid: c.id }) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'leads') {
    const c = cAll().find(z => z.id === M.cid) || client(), sa = (D.google && D.google.sa) || 'the portal\'s Google account';
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Leads sheet for ' + esc(c.company || c.name) + '</h2>' +
      '<ol class="small" style="margin:0;padding-left:18px;line-height:1.6"><li>In the Google Sheet, click Share and add <b>' + esc(sa) + '</b> as a Viewer.</li><li>Paste the sheet\'s link below and save.</li></ol>' +
      field('lk-url', 'Google Sheet link', c.leadsSheet && c.leadsSheet.id ? 'https://docs.google.com/spreadsheets/d/' + c.leadsSheet.id : '') +
      '<p class="small muted" style="margin:0">The portal reads the first tab every 5 minutes. It looks for the columns Date, Campaign, Name, Email, Phone Number and source in the first row, and leaves out the sample (XXX) row and test entries. The client sees the list on their Reports page; the team does not.</p>' +
      (c.leads && c.leads.err ? '<p class="small warnline" style="margin:0">' + esc(c.leads.err) + '</p>' : '') +
      '<div class="row">' + btn('Save', 'leads-save', { cid: c.id }) + (c.leadsSheet ? btn(I('refresh', 'sm') + 'Check now', 'leads-check', { cid: c.id }, 'ghost') + btn('Unlink', 'leads-unlink', { cid: c.id }, 'quiet') : '') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'logo') {
    const c = cAll().find(z => z.id === M.cid) || client();
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:440px"><h2>Logo for ' + esc(c.company) + '</h2><div class="row" style="gap:16px;flex-wrap:nowrap">' + logoTile(c.company, c.logo, 'width:72px;height:72px;font-size:24px;border-radius:14px') + '<p class="small muted" style="margin:0">Shown on the client\'s projects, invoices list and in their portal. A square PNG or JPG works best.</p></div>' +
      '<div class="stack" style="gap:8px"><label class="btn" style="cursor:pointer;justify-content:center">' + I('upload', 'sm') + (c.logo ? 'Upload a new logo' : 'Upload the logo') + '<input type="file" data-logofile="1" accept="image/*" hidden></label>' + (c.logo ? btn('Remove the logo', 'logo-remove', {}, 'quiet') : '') + '</div><div class="row">' + btn('Done', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'photo' && M.for) {
    const f = M.for, big = '<span class="av pic xl">' + picImg(f.pic, f.name) + '</span>';
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:440px"><h2>Photo for ' + esc(f.name) + '</h2><div class="row" style="gap:16px;flex-wrap:nowrap">' + big + '<p class="small muted" style="margin:0">Upload a photo for them, or go back to the photo from their Google account (picked up when they sign in).</p></div>' +
      '<div class="stack" style="gap:8px"><label class="btn" style="cursor:pointer;justify-content:center">' + I('upload', 'sm') + 'Upload a photo<input type="file" data-picfor="1" accept="image/*" hidden></label>' + btn('Use their Google photo', 'pic-for-set', { m: 'google' }, 'ghost') + btn('Show their initials instead', 'pic-for-set', { m: 'off' }, 'quiet') + '</div><div class="row">' + btn('Done', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'photo') {
    const mode = D.me.picMode, big = '<span class="av pic xl">' + picImg(D.me.pic, D.me.name) + '</span>';
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:440px"><h2>Profile photo</h2><div class="row" style="gap:16px;flex-wrap:nowrap">' + big + '<p class="small muted" style="margin:0">' + (S.role === 'client' ? 'Shown to the Gioia team next to your comments and approvals.' : 'Shown next to your name on tasks, comments and the team list.') + (mode === 'custom' ? ' This is the photo you uploaded.' + (D.me.hasGoogle ? ' You can switch back to your Google photo.' : '') : D.me.hasGoogle ? ' We use your Google photo unless you upload your own.' : ' We have not received a photo from your Google account yet. It is picked up when you sign in, or you can upload one here.') + '</p></div>' +
      '<div class="stack" style="gap:8px"><label class="btn" style="cursor:pointer;justify-content:center">' + I('upload', 'sm') + 'Upload a photo<input type="file" data-picfile="1" accept="image/*" hidden></label>' + (D.me.hasGoogle && mode !== 'google' ? btn('Use my Google photo', 'photo-set', { m: 'google' }, 'ghost') : '') + (mode !== 'off' ? btn('Show my initials instead', 'photo-set', { m: 'off' }, 'quiet') : '') + '</div><div class="row">' + btn('Done', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'bank') {
    const b = S.myBank || {}, me = member(S.me) || {};
    return wrap('Your payment details', '<p class="small muted" style="margin:0">These appear on the invoices you send Gioia. Fill in a bank account, PayNow, or both.</p>' + field('bk-name', 'Your name, as it should appear on invoices', b.name || me.name || '') + field('bk-company', 'Company name (if you bill as a company)', b.company || '') + field('bk-address', 'Address (optional)', b.address || '', 'area') + '<div class="meta">' + field('bk-bankName', 'Bank name', b.bankName || '') + field('bk-accName', 'Account name', b.accName || '') + '</div>' + field('bk-accNo', 'Account number', b.accNo || '') + '<div class="meta">' + field('bk-paynowName', 'PayNow name', b.paynowName || '') + field('bk-paynow', 'PayNow mobile number or UEN', b.paynow || '') + '</div>' + (S.myPay ? '<p class="small muted" style="margin:0">Gioia has this on file for you: ' + esc(S.myPay) + '</p>' : ''), 'bank-save', 'Save details');
  }
  if (M.kind === 'billnew' && M.for !== undefined && M.for !== '' || M.kind === 'billnew' && M.pick) {
    // admin adds an invoice someone sent outside the portal (a vendor with no login, say)
    const who = M.for || '', people = S.team.filter(m => S.fees.some(f => f.member === m.id && billLeft(f) > 0)), list = who ? S.fees.filter(f => f.member === who && billLeft(f) > 0) : [], sel = M.ids || list.map(f => f.id), tot = list.filter(f => sel.includes(f.id)).reduce((a, f) => a + billLeft(f), 0), pm = member(who);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:600px"><h2>Add an invoice you received</h2><p class="small muted" style="margin:0">For an invoice sent to you outside the portal, by email or WhatsApp. It goes into Invoices from the team, ready for Record payment.</p>' +
      '<div class="field"><label for="bn-for">From</label><select id="bn-for"><option value="">Choose the person…</option>' + people.map(m => '<option value="' + m.id + '"' + (m.id === who ? ' selected' : '') + '>' + esc(m.name) + (m.company ? ' · ' + esc(m.company) : '') + '</option>').join('') + '</select></div>' +
      (!people.length ? '<p class="small muted" style="margin:0">Nobody has earned fees waiting to be billed right now. Add their fee first; it needs to be earned (its work done) before it can be billed.</p>' : '') +
      (who ? '<span class="lab">Fees on this invoice</span><div class="card stack" style="padding:8px 12px;max-height:240px;overflow:auto">' + list.map(f => { const w = feeWhere(f); return '<label class="opt" style="border:0;padding:6px 0"><input type="checkbox" data-billfee="' + f.id + '"' + (sel.includes(f.id) ? ' checked' : '') + '><span style="flex:1"><b>' + esc(w.label) + '</b>' + (w.when ? ' <span class="small muted">· ' + esc(w.when) + '</span>' : '') + '<br><span class="small muted">' + esc(cname(w.c)) + '</span></span><b class="num">' + sm(billLeft(f)) + '</b></label>'; }).join('') + '</div><div class="row between"><span>Total</span><b class="num" style="font:600 22px var(--display)">' + sm(tot) + '</b></div>' + (sel.length ? '<p class="small muted" style="margin:0">Period: <b>' + esc(feesPeriod(sel)) + '</b>, taken from the fees ticked.</p>' : '') +
        '<div class="meta">' + field('bn-no', 'Their invoice number', M.no || '') + field('bn-date', 'Invoice date', M.date || sgDay(), 'date') + '</div>' + field('bn-note', 'Note (optional)', M.note || '', 'area') +
        '<div class="stack" style="gap:8px"><span class="lab">Their invoice file</span><label class="btn ghost" style="align-self:flex-start;cursor:pointer">' + I('upload', 'sm') + (BILLFILE ? 'Change file' : 'Choose file') + '<input type="file" data-billfile="1" accept="application/pdf,image/*" hidden></label>' + (BILLFILE ? '<span class="small">' + I('doc', 'sm') + ' ' + esc(BILLFILE.name) + '</span>' : '<span class="small muted">A PDF or photo of what ' + esc(pm ? pm.name : 'they') + ' sent you.</span>') + '</div>' : '') +
      '<div class="row">' + btn('Add invoice', 'bill-submit', {}, '', !who || !sel.length || !BILLFILE) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'billnew') {
    const list = S.fees.filter(f => f.member === S.me && billLeft(f) > 0), sel = M.ids || list.map(f => f.id), tot = list.filter(f => sel.includes(f.id)).reduce((a, f) => a + billLeft(f), 0);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:600px"><h2>Create your invoice to Gioia</h2><p class="small muted" style="margin:0">Tick the fees to include. Only work that is marked done can be billed.</p><div class="card stack" style="padding:8px 12px;max-height:280px;overflow:auto">' + list.map(f => { const w = feeWhere(f); return '<label class="opt" style="border:0;padding:6px 0"><input type="checkbox" data-billfee="' + f.id + '"' + (sel.includes(f.id) ? ' checked' : '') + '><span style="flex:1"><b>' + esc(w.label) + '</b>' + (w.when ? ' <span class="small muted">· ' + esc(w.when) + '</span>' : '') + '<br><span class="small muted">' + esc(cname(w.c)) + '</span>' + (f.note ? '<br><span class="small" style="font-style:italic">' + esc(f.note) + '</span>' : '') + '</span><b class="num">' + sm(billLeft(f)) + '</b></label>'; }).join('') + '</div><div class="row between"><span>Total</span><b class="num" style="font:600 22px var(--display)">' + sm(tot) + '</b></div>' +
      '<div class="meta">' + field('bn-no', 'Your invoice number', M.no || nextBillNo()) + field('bn-date', 'Invoice date', M.date || sgDay(), 'date') + '</div>' + (sel.length ? '<p class="small muted" style="margin:0">Period: <b>' + esc(feesPeriod(sel)) + '</b>, taken from the fees you ticked.</p>' : '') + field('bn-note', 'Note to Gioia (optional)', M.note || '', 'area') +
      (D.uploads ? '<div class="stack" style="gap:8px"><span class="lab">Invoice document</span><label class="opt ' + (!M.own ? 'on' : '') + '"><input type="radio" name="bn-own" data-a="bill-own" data-v=""' + (!M.own ? ' checked' : '') + '><span><b>Use the invoice the portal makes</b><br><span class="small muted">With your payment details on it. Preview it below.</span></span></label><label class="opt ' + (M.own ? 'on' : '') + '"><input type="radio" name="bn-own" data-a="bill-own" data-v="1"' + (M.own ? ' checked' : '') + '><span><b>Upload my own invoice</b><br><span class="small muted">A PDF or photo of your own invoice. Use the same invoice number and total as above.</span></span></label>' +
        (M.own ? '<label class="btn ghost" style="align-self:flex-start;cursor:pointer">' + I('upload', 'sm') + (BILLFILE ? 'Change file' : 'Choose file') + '<input type="file" data-billfile="1" accept="application/pdf,image/*" hidden></label>' + (BILLFILE ? '<span class="small">' + I('doc', 'sm') + ' ' + esc(BILLFILE.name) + '</span>' : '') : '') + '</div>' : '') +
      (hasBank(S.myBank) ? '<div class="small muted">Paid to: ' + esc([S.myBank.bankName && S.myBank.bankName + ' ' + S.myBank.accNo, S.myBank.paynow && 'PayNow ' + S.myBank.paynow].filter(Boolean).join(' · ')) + ' <button class="link" data-a="bank-open">Change</button></div>' : '<div class="small muted">No payment details saved, so make sure they are on your own invoice. <button class="link" data-a="bank-open">Add them</button></div>') +
      '<div class="row">' + (M.own ? '' : btn(I('doc', 'sm') + 'Preview invoice', 'bill-preview', {}, 'ghost', !sel.length)) + btn(I('send', 'sm') + 'Send to Gioia', 'bill-submit', {}, '', !sel.length || (M.own && !BILLFILE)) + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'billpay') {
    const b = S.bills.find(z => z.id === M.id), m = member(b.member);
    return wrap('Mark invoice ' + esc(b.no) + ' as paid', '<p class="small muted" style="margin:0">Pay ' + esc(m ? m.name : b.from.name) + ' ' + sm(b.total) + ' outside the app, then record it here. It is added to their payments, and they get an email.</p>' + '<div class="row between" style="gap:8px;flex-wrap:wrap"><span>Invoice <b>' + esc(b.no) + '</b> · dated ' + esc(dshort(b.date)) + '</span>' + (b.file ? '<a class="btn ghost sm" href="/api/bill-file/' + b.id + '" target="_blank" rel="noopener">' + I('doc', 'sm') + 'View their invoice</a>' : btn(I('doc', 'sm') + 'View invoice', 'bill-view', { id: b.id, back: 1 }, 'ghost sm')) + '</div>' + (hasBank(b.bank) ? '<div class="paybox" style="margin:0"><div>' + bankSummary(Object.assign({ name: b.from.name }, b.bank)) + '</div></div>' : '<p class="small muted" style="margin:0">No payment details saved in the portal; they are on their invoice.</p>') + field('bp-date', 'Date paid', sgDay(), 'date') + field('bp-note', 'Note (optional)', ''), 'bill-pay', 'Mark paid');
  }
  if (M.kind === 'billquery') {
    const b = S.bills.find(z => z.id === M.id);
    return wrap('Question about invoice ' + esc(b.no), '<p class="small muted" style="margin:0">They get an email with your question, and can withdraw the invoice and send a corrected one.</p>' + field('bq-note', 'Your question', '', 'area'), 'bill-query', 'Send question');
  }
  if (M.kind === 'num') {
    const i = M.k === 'q' ? c.quote : M.id ? adhocOf(c, M.id) : inv(c, M.m), sent = i.status !== 'pending';
    return wrap('Change ' + (M.k === 'q' ? 'quotation' : 'invoice') + ' number', '<p class="small muted" style="margin:0">' + esc(cname(c)) + '. Numbers must be unique across all clients.</p>' + field('nm-no', 'Number', i.no, 'text', true) + (sent ? '<label class="opt"><input type="checkbox" id="nm-over"><span>It has already been ' + (i.status === 'sent' ? 'sent' : i.status === 'paid' ? 'paid' : i.status) + '. Change it anyway, and record the change in the activity log</span></label>' : ''), 'num-save', 'Save number');
  }
  if (M.kind === 'delacct') { const a = acct(M.aid); return wrap('Delete ' + esc(a.company) + '?', '<p style="margin:0">This removes the client, their ' + projectsOf(a.id).length + ' project(s), every task, file link and team fee. It can\'t be undone.</p>' + field('da-name', 'Type the company name to confirm', ''), 'del-acct', 'Delete client', 'danger'); }
  if (M.kind === 'qdel') return wrap('Delete quotation ' + esc(c.quote.no) + '?', '<p style="margin:0">This deletes the draft project "' + esc(pname(c)) + '" for ' + esc(c.company) + '. The client account stays.</p>', 'q-del', 'Delete draft', 'danger');
  if (M.kind === 'qcancel') return wrap('Cancel quotation ' + esc(c.quote.no) + '?', '<p style="margin:0">Unpaid invoices become void and their months stay locked. Paid invoices, finished work and the record are kept.</p>' + field('qc-note', 'Reason (optional, team only)', ''), 'q-cancel', 'Cancel quotation', 'danger');
  if (M.kind === 'payout') return payoutModal(M);
  if (M.kind === 'pay') {
    const t = M.id ? adhocOf(c, M.id) : inv(c, +M.m), full = M.id ? t.amount : invTotal(c, +M.m), before = (t.parts || []).reduce((a, q) => a + q.amount, 0), total = full - before, bal = L.depBalance(c), canDep = bal > 0 && !t.deposit && L.depSecurity(c), mode = M.mode || (canDep && M.dep ? 'deposit' : 'paynow'), rest = Math.max(0, total - bal);
    const opt = (v, l) => '<option value="' + v + '"' + (mode === v ? ' selected' : '') + '>' + l + '</option>';
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>Record a payment on ' + esc(t.no) + '</h2><p class="muted" style="margin:0">' + esc(M.id ? t.name : mName(c, t.m)) + ' · invoice ' + sm(full) + (before ? ' · ' + sm(before) + ' already paid · <b>' + sm(total) + ' still owed</b>' : '') + '</p><div class="meta">' + field('py-amt', 'Amount received (S$)', M.amt !== undefined ? M.amt : total, 'number', true) + field('py-date', 'Date paid', M.date || TODAY, 'date', true) +
      '<div class="field"><label for="py-mode">Paid by</label><select id="py-mode" data-pymode="1">' + opt('paynow', 'PayNow') + opt('bank', 'Bank transfer') + (canDep ? opt('deposit', 'Security deposit (' + sm(bal) + ' held)') : '') + opt('other', 'Other') + '</select></div></div>' +
      (mode === 'deposit' ? '<p class="small" style="margin:0;background:var(--card-2);border-radius:8px;padding:8px 10px">' + sm(Math.min(bal, total)) + ' will be taken from deposit ' + esc(L.depositInv(c).no) + ' and recorded as used for this invoice.' + (rest ? ' The deposit does not cover the full amount.' : ' Balance after: ' + sm(bal - total) + '.') + '</p>' + (rest ? '<div class="field"><label for="py-mode2">The remaining ' + sm(rest) + ' was paid by</label><select id="py-mode2"><option value="paynow">PayNow</option><option value="bank">Bank transfer</option><option value="other">Other</option></select></div>' : '') : '') +
      '<div class="meta">' + field('py-ref', 'Payment reference (optional)', '') + field('py-note', 'Note (optional)', '') + '</div><p class="small muted" style="margin:0">Enter less than the amount owed to record a part payment. The invoice shows as Partially paid until the rest comes in.</p><div class="row">' + btn(I('tick', 'sm') + 'Record payment', 'pay-go') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  }
  if (M.kind === 'rfee') { const pm = member(M.prev) || {}, nm = member(M.next); return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>What about ' + esc((pm.name || '').split(' ')[0]) + '\'s fee?</h2><p style="margin:0">' + esc(pm.name || '') + ' has an unpaid fee of <b>' + sm(M.amount) + '</b> for "' + esc(M.what) + '". ' + esc((pm.name || '').split(' ')[0]) + ' will be told the task has been reassigned.</p><div class="stack" style="gap:8px">' + (nm ? btn('Move the fee to ' + esc(nm.name), 'rfee-go', { f: 'move' }, 'block') : '') + btn('Keep it with ' + esc(pm.name || '') + ' (they did part of the work)', 'rfee-go', { f: 'keep' }, 'ghost block') + btn('Remove the fee', 'rfee-go', { f: 'remove' }, 'ghost block') + '</div>' + btn('Cancel, don\'t reassign', 'close-modal', {}, 'quiet') + '</div></div>'; }
  if (M.kind === 'tdel') { const t = c.tasks.find(z => z.id === M.id) || {}, nf = S.fees.filter(f => f.taskId === M.id).length; return wrap('Delete this task?', '<p style="margin:0">"' + esc(t.title || '') + '" will be removed for everyone, including the client.' + (nf ? ' Its unpaid fee' + (nf > 1 ? 's are' : ' is') + ' removed too.' : '') + ' Files added to it stay in the project\'s Files. This cannot be undone.</p>', 'td-go', 'Delete task', 'danger'); }
  if (M.kind === 'ptpl') return ptplModal(M);
  if (M.kind === 'ptapply') return ptApplyModal(M, c);
  if (M.kind === 'ptsave') return wrap('Save as a preparation template', '<p class="small muted" style="margin:0">Saves this project\'s ' + c.tasks.filter(t => t.svc === 'prep').length + ' preparation tasks, with their steps, so you can add them to other projects.</p>' + field('ps-name', 'Template name', '', 'text', true), 'ptsave-go', 'Save template');
  if (M.kind === 'tmd') { const m = member(M.id) || {}; return wrap(esc(m.name) + ': details', '<p class="small muted" style="margin:0">Optional. Payment details show when you record a payment to them.</p><div class="meta">' + field('md-company', 'Company', m.company || '') + field('md-what', 'What they do', m.what || '') + field('md-phone', 'Phone (for WhatsApp)', m.phone || '') + '<div class="field"><label for="md-tier">Live stream pay tier</label><select id="md-tier"><option value="">' + (m.rate ? 'Own rate: ' + sm(m.rate) + '/hr' : 'No tier') + '</option>' + (S.tiers || []).map(z => '<option value="' + z.id + '"' + (m.tier === z.id ? ' selected' : '') + '>' + esc(z.name) + ' · ' + sm(z.rate) + '/hr + ' + z.pct + '%</option>').join('') + '</select></div></div>' + (m.kind !== 'streamer' ? '<label class="opt"><input type="checkbox" id="md-streams"' + (m.streams ? ' checked' : '') + '><span>Also does live streams <span class="small muted">(shows in the Streamer list on sessions)</span></span></label>' : '') + (m.kind !== 'kom' ? '<div class="field"><label for="md-kom">Also a KOM</label><select id="md-kom"><option value="">No</option>' + (S.koms || []).slice().sort((a, b) => a.name.localeCompare(b.name)).map(k => '<option value="' + k.id + '"' + (m.komId === k.id ? ' selected' : '') + '>' + esc(k.name) + (k.ig ? ' · @' + esc(k.ig) : '') + '</option>').join('') + '</select><span class="small muted">Links her to the KOM directory, so her KOM fees are paid to this profile.</span></div>' : '') + '<div class="field"><label for="md-pay">Payment details</label><textarea id="md-pay" rows="2" placeholder="e.g. PayNow UEN, or bank and account name">' + esc(m.pay || '') + '</textarea></div>' + (m.id !== S.me && S.team.length > 1 ? '<details class="faq"><summary class="small">Merge this record into another profile</summary><div class="stack" style="gap:8px;margin-top:8px"><span class="small muted">For when the same person is on the list twice. Her fees, payouts, visits, tasks and history move to the profile you keep, and this record is removed.</span><div class="row" style="gap:8px"><select id="md-into" style="width:auto">' + S.team.filter(z => z.id !== m.id).sort((a, b) => (nkey(a.name) === nkey(m.name) ? 0 : 1) - (nkey(b.name) === nkey(m.name) ? 0 : 1) || a.name.localeCompare(b.name)).map(z => '<option value="' + z.id + '">' + esc(z.name) + ' · ' + roleLab(z) + '</option>').join('') + '</select>' + btn('Merge', 'tm-merge-pick', { from: m.id }, 'quiet sm') + '</div></div></details>' : ''), 'tmd-save', 'Save details'); }
  if (M.kind === 'tmerge') { const a = member(M.from) || {}, b = member(M.into) || {}, owed = id => S.fees.filter(f => f.member === id).reduce((t, f) => t + fx(f).owed, 0);
    return wrap('Merge into one profile', '<div class="mgbox"><div><span class="small muted">Remove</span><b>' + esc(a.name) + '</b><span class="small">' + roleLab(a) + (a.email ? ' · ' + esc(a.email) : '') + '</span></div><div class="mgarrow">' + I('chev', 'sm') + '</div><div><span class="small muted">Keep</span><b>' + esc(b.name) + '</b><span class="small">' + roleLab(b) + (b.email ? ' · ' + esc(b.email) : '') + '</span></div></div><ul class="small" style="margin:0;padding-left:18px"><li>' + esc(b.name) + ' stays ' + roleLab(b).toLowerCase() + (a.kind === 'kom' || a.komId ? ' and is also a KOM' : '') + (a.kind === 'streamer' || a.streams ? ' and also does live streams' : '') + '.</li><li>Fees and payouts move to ' + esc(b.name) + (owed(M.from) ? ' (' + money(owed(M.from)) + ' still owing)' : '') + '.</li><li>Visits, tasks, steps and history move too. Nothing is deleted except the extra record.</li></ul><p class="small muted" style="margin:0">This can\'t be undone.</p>', 'tm-merge-go', 'Merge', 480); }
  if (M.kind === 'depuse') {
    const open = rowsFor(c, false).filter(r => ['pending', 'sent', 'partial'].includes(r.state) && !(r.data.id && (adhocOf(c, r.data.id) || {}).deposit));
    return wrap('Use the deposit for an invoice', '<p class="small muted" style="margin:0">Balance ' + sm(L.depBalance(c)) + '. Usually the final month.</p><div class="field"><label for="du-inv">Invoice</label><select id="du-inv">' + open.map((r, i) => '<option value="' + (r.data.id ? 'a:' + r.data.id : 'm:' + r.data.m) + '"' + (i === open.length - 1 ? ' selected' : '') + '>' + esc(r.no) + ' · ' + esc(r.label) + ' · ' + sm(r.owed) + (r.paid ? ' still owed' : '') + '</option>').join('') + '</select></div>', 'depuse-go', 'Next');
  }
  if (M.kind === 'parts') { const t = M.id ? adhocOf(c, M.id) : inv(c, +M.m), full = M.id ? t.amount : invTotal(c, +M.m), ps = t.parts || [], paid = ps.reduce((a, q) => a + q.amount, 0);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Payments on ' + esc(t.no) + '</h2><p class="muted" style="margin:0">Invoice ' + sm(full) + ' · paid ' + sm(paid) + (full - paid > 0 ? ' · <b>' + sm(full - paid) + ' still owed</b>' : ' · paid in full') + '</p>' + ps.map(q => '<div class="row between dline2"><span><b>' + sm(q.amount) + '</b> · ' + dlong(q.date) + ' · ' + esc(q.fromDeposit ? sm(q.fromDeposit) + ' from deposit' + (q.mode2 ? ' + ' + PAYM[q.mode2] : '') : PAYM[q.mode] || '') + (q.ref ? ' · ref ' + esc(q.ref) : '') + (q.note ? '<br><span class="small muted">' + esc(q.note) + '</span>' : '') + '</span><button class="link small" data-a="pay-undo" data-cid="' + c.id + '" data-m="' + (M.m || '') + '" data-id="' + (M.id || '') + '" data-part="' + q.id + '">Take back</button></div>').join('') + '<div class="row">' + (full - paid > 0 ? btn('Record another payment', 'pay-open', { cid: c.id, pa: M.id ? 'ah-paid' : 'i-paid', m: M.m || '', id: M.id || '' }) : '') + btn('Close', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (M.kind === 'deprefund') { const bal = L.depBalance(c); return wrap('Refund the deposit', '<p class="small muted" style="margin:0">Balance ' + sm(bal) + '. Refund all of it, or part.</p><div class="meta">' + field('dr-amt', 'Amount (S$)', bal, 'number', true) + field('dr-date', 'Date refunded', TODAY, 'date', true) + '<div class="field"><label for="dr-mode">Refunded by</label><select id="dr-mode"><option value="bank">Bank transfer</option><option value="paynow">PayNow</option><option value="other">Other</option></select></div>' + field('dr-ref', 'Payment reference (optional)', '') + field('dr-note', 'Note (optional)', '') + '</div>', 'deprefund-go', 'Record refund'); }
  if (M.kind === 'export') { const noDate = cAll().reduce((n, c) => n + c.invoices.filter(i => i.status === 'paid' && !i.paidAt).length + c.adhoc.filter(i => i.status === 'paid' && !i.paidAt).length, 0);
    return '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Export for accounts</h2><p class="small muted" style="margin:0">A spreadsheet (CSV) of money in and money out between two dates: client invoices paid, and payments to the team, with their invoice numbers. Opens in Excel, Numbers or Google Sheets.</p><div class="meta">' + field('ex-from', 'From', M.from, 'date', true) + field('ex-to', 'To', M.to, 'date', true) + '</div>' + (noDate ? '<p class="small muted" style="margin:0">' + noDate + ' invoice' + (noDate === 1 ? ' was' : 's were') + ' marked paid before paid dates were recorded, so ' + (noDate === 1 ? 'it is' : 'they are') + ' listed with no date at the end.</p>' : '') + '<div class="row">' + btn(I('download', 'sm') + 'Download CSV', 'acc-export-go') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  return '';
}
function linkDrawer() {
  return '<div class="modal" data-a="close-bg"><div class="sheet stack" style="max-width:460px"><h2>Add a link</h2>' + field('ln-url', 'Link', '', 'text', true).replace('<input ', '<input inputmode="url" autocapitalize="off" placeholder="e.g. Google Drive, Canva, Instagram or any web link" ') + field('ln-name', 'Name', '').replace('<input ', '<input placeholder="e.g. Final IG post (optional)" ') + '<div class="row">' + btn('Add link', 'link-add') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
}

/* ---------- Gioia document ---------- */
const m2 = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// tasks moved into month m from an earlier month: they show as a note on that month's invoice
// every task carried out of an earlier month that is now in this month or a later one
const carriedInto = (c, m) => c.tasks.filter(t => t.m >= m && t.carried && t.carried.from < m);
function invNotes(c, a, m) {
  const carry = a ? [] : carriedInto(c, m), src = a || inv(c, m) || {}, by = {};
  carry.forEach(t => (by[t.carried.from] = by[t.carried.from] || []).push(t));
  const cn = Object.keys(by).map(f => '<div class="dcarry"><div class="dch"><b>Carried forward from ' + esc(mName(c, +f)) + '</b><span>Already paid for in ' + esc(mName(c, +f)) + ' · no extra charge</span></div><table class="dct"><thead><tr><th>Service</th><th>Task</th><th>Carried to</th></tr></thead><tbody>' + by[f].sort((x, y) => x.m - y.m).map(t => '<tr><td>' + esc(t.svc && ql(c, t.svc) ? short(ql(c, t.svc)) : '') + '</td><td>' + esc(t.title) + '</td><td>' + (t.m === m ? '<b>' + esc(mName(c, t.m)) + '</b>' : esc(mName(c, t.m))) + '</td></tr>').join('') + '</tbody></table></div>').join('');
  return cn + (src.note ? '<div class="dnote2"><b>Note</b><br>' + esc(src.note).replace(/\n/g, '<br>') + '</div>' : '');
}
// the red PAID stamp with the date, on team and client invoices
const paidStamp = (iso, note) => { const d = new Date(iso + 'T00:00'); return '<div class="dstampwrap"><div class="dstamp" role="img" aria-label="Paid on ' + esc(dlong(iso)) + '"><span class="dstamp-p">PAID</span><span class="dstamp-d">' + esc(String(d.getDate()).padStart(2, '0') + ' ' + ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()] + ' ' + d.getFullYear()) + '</span></div>' + (note ? '<span class="small muted">' + esc(note) + '</span>' : '') + '</div>'; };
function docHtml(c, type, m) {
  const q = c.quote, B = S.brand, isQ = type === 'quote', a = type === 'adhoc' ? adhocOf(c, m) : null, lines = a && a.quick ? a.quick.lines.map(l => ({ s: null, name: l.name, amount: l.amount })) : a && a.live ? [{ s: null, name: a.name.replace('Live stream · ', 'Live stream: ') + (a.live.from ? ', ' + t12(a.live.from) + (a.live.to ? '–' + t12(a.live.to) : '') : '') + (a.live.streamer ? ' · Streamer: ' + a.live.streamer : '') + (a.live.model ? ' · Model: ' + a.live.model : '') + ' · base fee, ' + a.live.hours + ' hr × S$' + a.live.rate + '/hr', amount: a.live.base }, { s: null, name: 'Commission, ' + a.live.pct + '% of sales of ' + m2(a.live.sales), amount: a.live.comm }] : a && a.ads ? a.ads.lines.map(l => ({ s: null, name: l.name + ' ad budget · ' + a.name.replace('Ad spend · ', ''), amount: l.amount })) : a ? [{ s: a.s, name: a.name, amount: a.amount }] : invLines(c, isQ ? 1 : m); let n = 0;
  const rows = lines.map(l => '<tr><td>' + (l.s ? '<div class="lt">' + (++n) + ') ' + esc(l.name) + '</div><ul>' + l.s.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' + (l.s.note ? '<i>' + esc(l.s.note) + '</i>' : '') : '<div class="lt">' + esc(l.name) + '</div>') + '</td><td class="num">' + (l.s && l.s.live && !l.amount ? '' : l.s ? l.amount.toLocaleString('en-SG') : a && (a.ads || a.live || a.quick) ? m2(l.amount) : '') + '</td><td>' + (l.s && l.s.live && !l.amount ? '' : l.s || (a && (a.ads || a.live || a.quick)) ? 1 : '') + '</td><td class="right num">' + (l.s && l.s.live && !l.amount ? '<span class="small">Billed per session</span>' : a && (a.ads || a.live || a.quick) ? m2(l.amount) : money(l.amount)) + '</td></tr>').join('');
  const once = lines.filter(l => l.s && l.s.billing === 'once').reduce((x, l) => x + l.amount, 0), m1 = invTotal(c, 1);
  const foot = isQ ? (once ? '<div class="sub"><span>One-time fee</span><span>' + money(once) + '</span></div>' : '') + '<div class="dbar"><span>Month 1 retainer</span><span>' + money(invLines(c, 1).filter(l => !l.dep).reduce((x, l) => x + l.amount, 0) - once) + '</span></div>' + (L.depositAmt(c) ? '<div class="sub"><span>Deposit on acceptance (' + esc(L.depLabel(L.cleanDeposit(q.deposit)).replace('your first', 'the first')) + ')</span><span>' + money(L.depositAmt(c)) + '</span></div>' : '') + '<h4>Payment Schedule &amp; Project Timeline</h4><ul>' + (L.depositAmt(c) ? '<li>On acceptance: deposit of ' + money(L.depositAmt(c)) + '. ' + esc(L.depUse(c).replace(/your /g, 'the ')) + '</li>' : '') + L.schedule(c).map(x => '<li>' + (x.from === x.to ? 'Month ' + x.from + ' (' + mName(c, x.from) + '): ' + money(x.total) + ' in total.' : 'Month ' + x.from + ' to Month ' + x.to + ': ' + money(x.total) + ' per month.') + '</li>').join('') + (() => { let d = 0; for (let m = 1; m <= q.months; m++) invLines(c, m).forEach(l => { if (l.disc) d -= l.amount; }); return d > 0 ? '<li>Total discounts over the ' + q.months + ' months: ' + money(d) + '. Full term: ' + money(L.contractTotal(c)) + '.</li>' : ''; })() + '</ul>' : a && a.ads ? (() => { const d = a.ads, row = (l, v, cls) => '<div class="adsr' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><span>' + v + '</span></div>';
      return '<div class="adsum">' + (d.gst === 'excl' ? row('Subtotal (before GST)', m2(d.sub)) + row('GST ' + d.rate + '%, charged by the ad platform', m2(d.gstAmt)) : row('Includes GST ' + d.rate + '% of', m2(d.gstAmt), 'm')) + '</div><div class="dbar"><span>Amount due</span><span>' + m2(a.amount) + '</span></div><p class="dnote">Paid to the ad platforms on your behalf, at cost. This is separate from your monthly fees.</p>'; })() : a && a.quick ? (a.quick.gst !== 'none' ? '<div class="adsum">' + (a.quick.gst === 'excl' ? '<div class="sub"><span>Subtotal</span><span>' + m2(a.quick.sub) + '</span></div><div class="sub"><span>GST ' + a.quick.rate + '%</span><span>' + m2(a.quick.gstAmt) + '</span></div>' : '<div class="sub"><span>Includes GST ' + a.quick.rate + '% of</span><span>' + m2(a.quick.gstAmt) + '</span></div>') + '</div>' : '') + '<div class="dbar"><span>Amount due</span><span>' + m2(a.amount) + '</span></div>' + (a.quick.note ? '<p class="dnote">' + esc(a.quick.note).replace(/\n/g, '<br>') + '</p>' : '') : a && a.live ? '<div class="dbar"><span>Amount due</span><span>' + m2(a.amount) + '</span></div><p class="dnote">Live stream on ' + esc(dFmt(a.live.date)) + ': ' + a.live.hours + ' hr streamed, sales of ' + m2(a.live.sales) + '. No GST is charged.</p>' : a ? '<div class="dbar"><span>Total</span><span>' + money(a.amount) + '</span></div>' : '<div class="dbar"><span>Month ' + m + ' total · due ' + due(c, m) + '</span><span>' + money(invTotal(c, m)) + '</span></div>';
  return '<div class="scroll"><div class="doc"><div class="logo2">' + logoImg('green', 64) + '</div><div class="co">' + esc(B.company) + '</div><div class="addr">' + esc(B.address).replace(/\n/g, '<br>') + '</div><div class="row between" style="align-items:flex-start"><div><div class="lab2">Issued to:</div>' + (a && a.quick ? [a.quick.to.contact, a.quick.to.company, a.quick.to.address, a.quick.to.email].filter(Boolean).map(z => esc(z).replace(/\n/g, '<br>')).join('<br>') : esc(c.contact) + '<br>' + esc(c.company) + '<br>' + esc(c.website)) + '</div><div class="right"><span class="lab2">' + (isQ ? 'Quotation no:' : 'Invoice no:') + '</span> <b>' + esc(isQ ? q.no : a ? a.no : inv(c, m).no) + '</b><br><span class="lab2">Date:</span> ' + esc(isQ ? q.date : a ? (a.ads || a.live || a.quick ? dFmt(a.date) : a.date) : due(c, m)) + (a && a.due ? '<br><span class="lab2">Due:</span> ' + esc(dFmt(a.due)) : '') + '</div></div><table><thead><tr><th>Description</th><th>Unit price</th><th>Qty</th><th class="right">Total</th></tr></thead><tbody>' + rows + '</tbody></table>' + foot + (isQ ? '' : (() => { const src = a || inv(c, m); if (!src || src.status !== 'paid') return ''; const pts = src.parts || [], d = src.pay && src.pay.date ? src.pay.date : pts.length ? pts[pts.length - 1].date : src.paidAt ? String(src.paidAt).slice(0, 10) : ''; return d ? paidStamp(d) : ''; })()) + (isQ ? '' : invNotes(c, a, m)) + (isQ ? '' : payBlock()) + (isQ && (B.terms || q.terms || (q.acceptedBy && q.acceptedBy.terms)) ? '<div class="page2"><div class="logo2">' + logoImg('green', 48) + '</div><div class="lab2" style="margin:14px 0 8px">Terms &amp; Conditions</div><div class="terms">' + termsHtml(q.status === 'accepted' && (q.acceptedBy && q.acceptedBy.terms || q.terms) || B.terms) + '</div></div>' : '') + '</div></div>';
}

/* ---------- render ---------- */
let toastT;
/* changing who does a task: if the previous person has an unpaid fee on it, ask what to do with it first */
async function changeAssignee(id, v) {
  const t = (client() || { tasks: [] }).tasks.find(z => z.id === id) || {}, prev = t.owner === 'client' ? '' : t.assignee || '';
  const run = fee => v === '@client' ? api('t-owner', { id, owner: 'client', fee }, { msg: 'Now with the client.' }) : t.owner === 'client' ? api('t-owner', { id, owner: 'gioia', assignee: v }, { msg: 'Now with the team.' }) : api('t-assign', { id, assignee: v, fee }, { msg: v ? 'Reassigned.' : 'Unassigned.' });
  return withFee(t, null, prev, v === '@client' ? '' : v, run);
}
function withFee(t, stage, prev, next, run) {
  const fees = prev && prev !== next ? S.fees.filter(f => f.taskId === t.id && f.member === prev && (stage === null ? f.stage === null || f.stage === undefined : f.stage === stage) && !f.paid) : [];
  if (!isAdmin() || !fees.length) return run('keep');
  S.modal = { kind: 'rfee', run, prev, next, what: stage === null ? t.title : 'Step ' + (stage + 1) + ' of ' + t.title, amount: fees.reduce((a, f) => a + f.amount, 0) }; render();
}
/* accounts export: money in (client invoices paid) and money out (team and vendor payments) */
function accountsCsv(from, to) {
  const inR = d => d && d >= from && d <= to, rows = [], undated = [];
  cAll().forEach(c => rowsFor(c, false).forEach(r => { if (r.state !== 'paid') return; const src = r.data.id ? c.adhoc.find(a => a.id === r.data.id) : c.invoices.find(i => i.m === r.data.m), d = src && src.pay && src.pay.date ? src.pay.date : src && src.paidAt ? src.paidAt.slice(0, 10) : '', dep = src && src.pay && src.pay.mode === 'deposit' ? src.pay.fromDeposit || 0 : 0;
    // an invoice paid from the security deposit is not new money: only any remainder counts as money in
    if (dep && inR(d)) rows.push([d, 'Deposit used', 'Client', c.company, r.no, pname(c) + ' · ' + r.label + ' · paid from deposit (not counted in totals)', '']);
    if (r.amount - dep > 0) { const row = [d, 'Money in', 'Client', c.company, r.no, pname(c) + ' · ' + r.label + (src && src.pay ? ' · ' + (PAYM[src.pay.mode2 || src.pay.mode] || '') : ''), (r.amount - dep).toFixed(2)]; if (!d) undated.push(row); else if (inR(d)) rows.push(row); } }));
  S.clients.forEach(c => { const di = L.depositInv(c); (di && di.uses || []).filter(u => u.type === 'refund' && inR(u.date)).forEach(u => rows.push([u.date, 'Money out', 'Deposit refund', c.company, di.no, pname(c) + ' · ' + (PAYM[u.mode] || '') + (u.note ? ' · ' + u.note : ''), (-u.amount).toFixed(2)])); });
  S.payouts.forEach(p => { if (!inR(p.date)) return; const m = member(p.member) || { name: 'Removed' }; rows.push([p.date, 'Money out', isVendor(m) ? 'Vendor' : 'Team', m.company ? m.company + ' (' + m.name + ')' : m.name, p.invoiceNo || '', p.lines.map(l => l.label || feeWhere(S.fees.find(f => f.id === l.feeId) || {}).label || 'Fee').join('; ') + (p.note ? ' · ' + p.note : ''), (-p.total).toFixed(2)]); });
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v), tin = rows.filter(r => r[1] === 'Money in').reduce((a, r) => a + +r[6], 0), tout = rows.filter(r => r[1] === 'Money out').reduce((a, r) => a + +r[6], 0);
  return [['Date', 'Direction', 'Type', 'Who', 'Invoice no.', 'Description', 'Amount (S$)'], ...rows, ...(undated.length ? [[], ['Paid, date not recorded']].concat(undated) : []), [], ['', '', '', '', '', 'Total in', tin.toFixed(2)], ['', '', '', '', '', 'Total out', tout.toFixed(2)], ['', '', '', '', '', 'Net', (tin + tout).toFixed(2)]].map(r => r.map(q).join(',')).join('\r\n');
}
function downloadCsv(name, text) { const u = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
// hiding a toast only removes the toast, never redraws the page, so text being typed or filled in is never lost
function toast(t, bad) { S.toast = t; S.toastBad = !!bad; clearTimeout(toastT); const app = document.getElementById('app'); if (app) { app.querySelectorAll('.toast').forEach(el => el.remove()); app.insertAdjacentHTML('beforeend', '<div class="toast' + (bad ? ' bad' : '') + '" role="status">' + I(bad ? 'info' : 'tick', 'sm') + esc(t) + '</div>'); } toastT = setTimeout(() => { S.toast = null; document.querySelectorAll('.toast').forEach(el => el.remove()); }, 4200); }
let lastRoute = '';
function render() {
  if (!D) return;
  if (!D.me || !['admin', 'team', 'client'].includes(D.me.role)) { const tb = document.getElementById('tabbar-root'); if (tb) tb.innerHTML = ''; document.getElementById('app').innerHTML = gateHtml(); return; }
  const c = client();
  let overlay = '';
  if (S.drawer) {
    const k = S.drawer.kind;
    if (k === 'newtask') overlay = newTaskDrawer();
    if (k === 'quote') overlay = quoteDrawer();
    if (k === 'svc') overlay = svcDrawer();
    if (k === 'fee') overlay = feeDrawer();
    if (k === 'invoice') overlay = invDrawer();
    if (k === 'renewal') overlay = rnDrawer();
  }
  if (S.modal && S.modal.kind === 'doc') { const dc = S.modal.temp || cAll().find(x => x.id === S.modal.cid) || c; overlay += S.modal.type === 'bill' ? '<div class="modal" data-a="close-bg-modal"><div class="sheet"><div class="row between noprint" style="margin-bottom:12px"><h2>' + (S.modal.back ? 'Preview: invoice ' : 'Invoice ') + esc(S.modal.bill.no) + '</h2><div class="row">' + btn(I('download', 'sm') + 'Print or save as PDF', 'print', {}, 'ghost') + btn(S.modal.back ? 'Back' : 'Close', S.modal.back ? 'bill-back' : 'close-modal', {}, 'quiet') + '</div></div>' + billDoc(S.modal.bill) + '</div></div>' : '<div class="modal" data-a="close-bg-modal"><div class="sheet"><div class="row between noprint" style="margin-bottom:12px"><h2>' + (S.modal.type === 'quote' ? (S.modal.temp ? 'Preview: quotation ' : 'Quotation ') + esc(dc.quote.no) : 'Invoice') + '</h2><div class="row">' + btn(I('download', 'sm') + 'Print or save as PDF', 'print', {}, 'ghost') + btn(S.modal.temp ? 'Back to the quotation' : 'Close', 'close-modal', {}, 'quiet') + '</div></div>' + docHtml(dc, S.modal.type, S.modal.m) + '</div></div>'; }
  if (S.modal && S.modal.kind === 'link') overlay += linkDrawer();
  if (S.modal && S.modal.kind === 'exp') overlay += expModal(S.modal);
  if (S.modal && S.modal.kind === 'qifund' && isAdmin()) overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:460px"><div class="row between"><h2 style="margin:0">Funds account · ' + esc(S.modal.no) + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div>' + qiFundField(S.modal.fund) + '<div class="row">' + btn('Save', 'qi-fund-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'mgrpick' && S.role !== 'client') overlay += mgrPickModal(S.modal);
  if (S.modal && S.modal.kind === 'invconf' && S.role !== 'client') overlay += invConfModal(S.modal);
  if (S.modal && isAdmin()) { const fm = { fundtx: fundTxModal, fundview: fundViewModal, fundopen: fundOpenModal, fundexp: fundExportModal }[S.modal.kind]; if (fm) overlay += fm(S.modal); }
  if (S.modal && S.modal.kind === 'ev') overlay += evModal(S.modal);
  if (S.modal && S.modal.kind === 'kmsg') overlay += kmEditor(S.modal);
  if (S.modal && ['kom', 'slpick', 'kcfg', 'keng', 'krep', 'kd2', 'krtext', 'kvmore', 'kengage', 'kgoal', 'krgo', 'krins', 'kref', 'kredit', 'ksteps', 'jsedit', 'kitem'].includes(S.modal.kind)) overlay += komModals(S.modal);
  if (S.modal && S.modal.kind === 'svr') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Rename this service</h2><p class="small muted" style="margin:0">For this project only. The quotation, invoices and portal show the new name. Task names stay as they are; rename those on each task.</p>' + field('svr-name', 'Service name', S.modal.name) + '<div class="row">' + btn('Save', 'svr-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'rt') { const M = S.modal, c = cAll().find(x => x.id === M.cid); overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>Change start month or length</h2><p class="small muted" style="margin:0">For a project entered with the wrong first month or number of months. Invoices and work keep their month numbers and move to the new calendar months. Unsent invoices and untouched work after the new end are removed.</p><div class="meta">' + field('rt-start', 'First month', M.start, 'month') + field('rt-months', 'Length (months)', String(M.months), 'number') + '</div><p class="small" style="margin:0">Now: ' + esc(mName(c, 1)) + ' to ' + esc(mName(c, c.quote.months)) + ', ' + c.quote.months + ' month' + (c.quote.months === 1 ? '' : 's') + '.</p><div class="row">' + btn('Save', 'rt-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (S.modal && S.modal.kind === 'qi') { const M = S.modal, lines = M.lines, opts = S.clients.filter(c => c.quote.status === 'accepted').sort((a, b) => (a.company + pname(a)).localeCompare(b.company + pname(b))), sub = lines.reduce((a, l) => a + (+l.amount || 0), 0), rate = 9, gstAmt = M.gst === 'excl' ? Math.round(sub * rate) / 100 : M.gst === 'incl' ? Math.round(sub * rate / (100 + rate) * 100) / 100 : 0, total = M.gst === 'excl' ? sub + gstAmt : sub;
    overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:640px"><div class="row between"><h2>' + (M.id ? 'Edit quick invoice' : 'Quick invoice') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><p class="small muted" style="margin:0">Bill anyone without setting up a client. Numbered QI-001, QI-002 and so on.</p>' +
      (M.id ? '' : '<div class="field"><label for="qi-cid">Is it for one of your projects?</label><select id="qi-cid"><option value="">No, a one-off (filed under One-off invoices)</option>' + opts.map(c => '<option value="' + c.id + '"' + (M.cid === c.id ? ' selected' : '') + '>' + esc(c.company + ' · ' + pname(c)) + '</option>').join('') + '</select></div>') +
      (M.cid ? '' : '<h3 style="margin:4px 0 0">Bill to</h3><div class="meta">' + field('qi-company', 'Company or name', M.to.company || '', 'text', true).replace('id="qi-company"', 'id="qi-company" list="qi-past" autocomplete="off"') + '<datalist id="qi-past">' + (S.allClients || []).filter(c => c.oneoff).map(c => '<option value="' + esc(c.company) + '">').join('') + '</datalist>' + field('qi-contact', 'Contact person', M.to.contact || '') + field('qi-email', 'Email (shown on the invoice)', M.to.email || '', 'email') + '</div>' + field('qi-cc', 'CC (optional): more emails that get a copy, separated by commas', M.to.cc || '') + field('qi-address', 'Address (optional)', M.to.address || '', 'area')) +
      '<h3 style="margin:4px 0 0">What it is for</h3>' + lines.map((l, i) => '<div class="row" style="gap:8px;flex-wrap:nowrap"><input type="text" id="qi-ln' + i + '" value="' + esc(l.name) + '" placeholder="Description" aria-label="Description" style="flex:1"><input id="qi-la' + i + '" type="number" step="0.01" value="' + esc(l.amount) + '" placeholder="Amount" aria-label="Amount (S$)" style="width:130px">' + (lines.length > 1 ? '<button class="iconbtn" data-a="qi-ldel" data-i="' + i + '" aria-label="Remove this line">' + I('x', 'sm') + '</button>' : '') + '</div>').join('') +
      '<button class="link small row" style="gap:6px;align-self:flex-start" data-a="qi-ladd">' + I('plus', 'sm') + 'Add a line</button>' +
      '<div class="meta"><div class="field"><label for="qi-gst">GST</label><select id="qi-gst"><option value="none"' + (M.gst === 'none' ? ' selected' : '') + '>No GST</option><option value="excl"' + (M.gst === 'excl' ? ' selected' : '') + '>Add 9% GST</option><option value="incl"' + (M.gst === 'incl' ? ' selected' : '') + '>Amounts include 9% GST</option></select></div><div class="field"><span class="lab">Total</span><b class="num" id="qi-total" style="font:600 22px var(--display);padding-top:6px">' + sm2(total) + '</b></div></div>' +
      '<h3 style="margin:4px 0 0">Team and vendor fees <span class="small muted" style="font-weight:400">(optional)</span></h3>' + (M.oldFees || []).map(f => '<div class="row between small"><span>' + esc((member(f.member) || { name: 'Removed' }).name) + ' · ' + esc(f.note || f.item) + '</span><b class="num">' + sm2(f.amount) + '</b></div>').join('') + (M.oldFees && M.oldFees.length ? '<p class="small muted" style="margin:0">Change or delete these under Accounts → Team &amp; vendor fees.</p>' : '') +
      M.fees.map((f, i) => '<div class="row" style="gap:8px;flex-wrap:nowrap"><select id="qi-fm' + i + '" aria-label="Who" style="width:190px"><option value="">Who…</option>' + S.team.map(z => '<option value="' + z.id + '"' + (z.id === f.member ? ' selected' : '') + '>' + esc(z.name) + '</option>').join('') + '</select><input type="text" id="qi-fn' + i + '" value="' + esc(f.note) + '" placeholder="What for (e.g. photography)" aria-label="What for" style="flex:1"><input type="number" step="0.01" id="qi-fa' + i + '" value="' + esc(f.amount) + '" placeholder="S$" aria-label="Fee (S$)" style="width:110px"><button class="iconbtn" data-a="qi-fdel" data-i="' + i + '" aria-label="Remove this fee">' + I('x', 'sm') + '</button></div>').join('') +
      '<button class="link small row" style="gap:6px;align-self:flex-start" data-a="qi-fadd">' + I('plus', 'sm') + 'Add a fee</button>' +
      (M.fees.length ? '<div class="field"><label for="qi-frule">When the fees are owed</label><select id="qi-frule"><option value="inv"' + (M.frule !== 'now' ? ' selected' : '') + '>When this invoice is paid</option><option value="now"' + (M.frule === 'now' ? ' selected' : '') + '>Straight away</option></select></div>' + (() => { const ft = M.fees.reduce((a, f) => a + (+f.amount || 0), 0); return ft ? '<p class="small muted" style="margin:0">Fees ' + sm2(ft) + ' · Gioia keeps ' + sm2((M.gst === 'excl' ? sub : sub - gstAmt) - ft) + ' (before GST)</p>' : ''; })() : '') +
      '<div class="meta">' + field('qi-date', 'Invoice date', M.date, 'date') + field('qi-due', 'Due date (leave empty for on receipt)', M.due || '', 'date') + field('qi-acc', 'Accounting month (which month\'s P&L it counts in)', M.acc || String(M.date || TODAY).slice(0, 7), 'month') + '</div>' + field('qi-note', 'Note on the invoice (optional)', M.note || '', 'area') +
      qiFundField(M.fund || '') +
      '<div class="row">' + btn(M.id ? 'Save' : 'Create invoice', 'qi-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (S.modal && S.modal.kind === 'evc') { const c = cAll().find(x => x.id === S.modal.cid), e = c && (c.events || []).find(z => z.id === S.modal.id), outs = c && komOn(c) && e ? kRules(c, e.svc).outlets : [];
    overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>Suggest another time</h2><p class="small muted" style="margin:0">' + (e ? 'For the visit by ' + esc(e.kom) + (komOn(c) && kBrands(c).length > 1 ? ' at ' + esc(brandOf(c, evS(e))) : e.outlet ? ' at ' + esc(e.outlet) : '') + '. ' : '') + 'Give up to 3 dates, each with up to 3 times. Gioia will check them with the KOM and confirm one, or offer other times.</p>' + [0, 1, 2].map(i => '<div class="stack" style="gap:4px"><span class="small muted">' + (i ? 'Or date ' + (i + 1) + ' (optional)' : 'Date 1') + ' · up to 3 times</span><div class="row" style="gap:8px;flex-wrap:wrap"><input type="date" id="evc-d' + i + '" aria-label="Date ' + (i + 1) + '" min="' + TODAY + '">' + [0, 1, 2].map(j => '<input type="time" id="evc-t' + i + j + '" aria-label="Date ' + (i + 1) + ', time ' + (j + 1) + '" style="width:118px">').join('') + '</div></div>').join('') +
      (outs.length ? '<div class="field"><label for="evc-o">Outlet</label><select id="evc-o">' + outs.map(o => '<option' + (o === (e.outlet || '') ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + (e.outlet && !outs.includes(e.outlet) ? '<option selected>' + esc(e.outlet) + '</option>' : '') + '<option value=""' + (!e.outlet ? ' selected' : '') + '>Any outlet</option></select></div>' : komOn(c) ? field('evc-o', 'Outlet', e ? e.outlet || '' : '') : '') +
      field('evc-n', 'Note (optional)', '', 'area') + '<div class="row">' + btn('Send to Gioia', 'ev-counter') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (S.modal && S.modal.kind === 'inote') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Note on invoice ' + esc(S.modal.no) + '</h2><p class="small muted" style="margin:0">Printed on the invoice. The client sees it too.</p>' + field('in-note', 'Note', S.modal.note, 'area') + '<div class="row">' + btn('Save', 'inote-save') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'calsub') overlay += calSubModal(S.modal);
  if (S.modal && ['num', 'undo', 'parts', 'delacct', 'qdel', 'qcancel', 'payout', 'export', 'pay', 'depuse', 'deprefund', 'tmd', 'tmerge', 'ptpl', 'ptapply', 'ptsave', 'tdel', 'rfee', 'bank', 'billnew', 'billpay', 'billquery', 'photo', 'remcfg', 'tpost', 'logo', 'evbrand', 'leads', 'leadst', 'leadnotes', 'rtypes', 'sumprev', 'repnew', 'nudge', 'a2hs'].includes(S.modal.kind)) overlay += smallModal(S.modal);
  if (S.modal && S.modal.kind === 'tpl') overlay += tplModal(S.modal);
  if (S.modal && S.modal.kind === 'filedel') { const c0 = cAll().find(x => x.id === S.modal.cid), f0 = c0 && c0.files.find(x => L.fkey(x) === S.modal.k) || {}; overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:460px"><h2>Delete "' + esc(f0.name || 'this file') + '"?</h2><p style="margin:0">' + (f0.drive ? 'It is removed from the app and moved to the Google Drive trash, where it can be restored for 30 days.' : 'The link is removed from the app. The file it points to is not touched.') + '</p><div class="row">' + btn('Delete', 'file-del-go', {}, 'danger') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (S.modal && S.modal.kind === 'mailview') { const m = ((D.google || {}).log || []).find(x => x.id === S.modal.id) || {}; overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:680px"><div class="row between"><h2 style="font-size:20px">' + esc(m.subject || '') + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div><span class="small muted">To ' + esc(m.to || '') + ' · ' + fmtAt(m.at) + (m.sim ? ' · prototype preview, not sent' : '') + '</span>' + (m.html ? '<iframe class="mailframe" title="Email preview" srcdoc="' + esc(mailPics(m.html)) + '"></iframe>' : '<p class="muted">The preview is only kept for the latest emails.</p>') + '</div></div>'; }
  if (S.modal && S.modal.kind === 'cmdel') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:420px"><h2>Delete this comment?</h2><p style="margin:0">It is removed for everyone who can see this task.</p><div class="row">' + btn('Delete comment', 'cm-del-go', {}, 'danger') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'rnextend') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>Extend without a proposal?</h2><p style="margin:0">Use this when the client has already agreed, for example on a call. The new months, invoices and tasks are added straight away, and the client is notified. Nothing is sent for them to accept.</p><div class="row">' + btn('Extend now', 'rn-extend-go') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'qchanges') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:520px"><h2>Request changes</h2><p style="margin:0">Tell us what you would like adjusted: services, timing, budget, anything. We will send an updated proposal here.</p>' + field('qx-changes', 'What would you like changed?', '', 'area') + '<div class="row">' + btn(I('send', 'sm') + 'Send request', 'q-changes-go') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'qdecline') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:480px"><h2>Decline this proposal?</h2><p style="margin:0">We will be notified. If something just needs adjusting, choose Request changes instead and we will send an updated proposal.</p>' + field('qx-reason', 'Anything you would like us to know (optional)', '', 'area') + '<div class="row">' + btn('Decline proposal', 'q-decline-go', {}, 'danger') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'vc') { const vt = c && c.tasks.find(x => x.id === S.modal.id); overlay += vt ? '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:640px"><div class="row between"><h2>' + esc(vt.title) + '</h2><button class="iconbtn" data-a="close-modal" aria-label="Close">' + I('x') + '</button></div>' + moneyPanel(c, vt) + '</div></div>' : ''; }
  if (S.modal && S.modal.kind === 'invite') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:600px"><h2>Portal invite</h2><p class="small muted" style="margin:0">' + (S.modal.copied ? 'Copied. Paste it into an email or WhatsApp, and change anything you like first.' : 'Select the message and copy it.') + '</p><textarea rows="15" class="grow" readonly>' + esc(S.modal.text) + '</textarea><div>' + btn('Done', 'close-modal', {}, 'quiet') + '</div></div></div>';
  if (S.modal && S.modal.kind === 'tpldel') { const t = S.templates.find(x => x.id === S.modal.id) || {}; overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack" style="max-width:460px"><h2>Delete "' + esc(t.name) + '"?</h2><p style="margin:0">It disappears for the whole team. Tasks that already use these steps keep them.</p><div class="row">' + btn('Delete template', 'tpl-delete', {}, 'danger') + btn('Cancel', 'close-modal', {}, 'quiet') + '</div></div></div>'; }
  if (S.modal && S.modal.kind === 'setup') overlay += '<div class="modal" data-a="close-bg-modal"><div class="sheet stack"><h2>Copy this for Claude</h2><p class="small muted" style="margin:0">Your browser blocked automatic copying. Select all the text below and copy it.</p><textarea rows="16" class="mono" readonly>' + esc(S.modal.text) + '</textarea><div>' + btn('Close', 'close-modal', {}, 'quiet') + '</div></div></div>';
  const ae = document.activeElement, fid = ae && ae.id, sel = ae && ae.id && 'selectionStart' in ae ? [ae.selectionStart, ae.selectionEnd] : null;
  // stay where you were when the page itself is redrawn (opening a row, saving a field); start at the top on a new page
  const route = [S.role, S.view, S.view === 'billing' ? '' : S.cid, S.ctab, S.ptab, S.tid, S.ws, S.qtab, S.asub, S.acat].join('|'), mEl = document.querySelector('.main'), keepTop = mEl ? mEl.scrollTop : 0, keepY = window.scrollY, same = route === lastRoute, prevRoute = lastRoute; lastRoute = route;
  // each new page becomes a step in the browser history, so Back and Forward work
  try { if (!S.popping) { if (!prevRoute) history.replaceState(navSnap(), ''); else if (!same) { const cur = Object.assign({}, history.state || {}, { scroll: mEl ? keepTop : keepY }); history.replaceState(cur, ''); history.pushState(navSnap(), ''); } } } catch (x) {}
  // the phone tab bar sits above the app and sticks to the top of the screen
  document.getElementById('app').innerHTML = (S.role === 'client' ? portalShell() : staffShell()) + overlay + (S.toast ? '<div class="toast' + (S.toastBad ? ' bad' : '') + '" role="status">' + I(S.toastBad ? 'info' : 'tick', 'sm') + esc(S.toast) + '</div>' : '');
  { let tb = document.getElementById('tabbar-root'); if (!tb) { tb = document.createElement('div'); tb.id = 'tabbar-root'; const app = document.getElementById('app'); app.parentNode.insertBefore(tb, app); } tb.innerHTML = S.role === 'client' ? portalTabbar() : tabbar(); }
  { const m2 = document.querySelector('.main'), back = S.popping ? (S.popScroll || 0) : null; S.popping = false; S.popScroll = 0; if (m2) m2.scrollTop = back != null ? back : same ? keepTop : 0; window.scrollTo(0, back != null ? back : same ? keepY : 0); }
  // on narrow screens the notifications panel spans the screen just under the bell, so nothing is cut off
  { const bm = document.querySelector('.menu.bellmenu'); if (bm && innerWidth <= 700) { const r = bm.parentElement.getBoundingClientRect(), top = Math.round(r.bottom + 8); bm.style.top = top + 'px'; bm.style.maxHeight = (innerHeight - top - 12) + 'px'; } }
  if (S.focus) { const f = document.getElementById(S.focus); S.focus = null; if (f) { f.scrollIntoView({ block: f.id === 'cmts' ? 'start' : 'center' }); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 2400); } }
  drawTour();
  if (['mt-q', 'gsearch', 'ac-q', 'af-q', 'ml-q'].includes(fid)) { const el = document.getElementById(fid); if (el) { el.focus(); try { if (sel) el.setSelectionRange(sel[0], sel[1]); } catch (x) {} } }
}
const NAVK = ['view', 'cid', 'ctab', 'ptab', 'tid', 'ws', 'wm', 'asub', 'acat', 'afc', 'pws', 'qtab', 'ptg'];
function navSnap() { const o = { app: 1 }; NAVK.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; }); return JSON.parse(JSON.stringify(o)); }
window.addEventListener('popstate', e => { const st = e.state; if (!st || !st.app || !S.role) return; NAVK.forEach(k => { S[k] = st[k]; }); S.menu = null; S.modal = null; S.popping = true; S.popScroll = st.scroll || 0; render(); });
/* a short walkthrough the first time a client opens their portal; it can be replayed from the profile menu */
const TOURS = {
  portal: [
    ['.projbar', 'Your projects', 'Your projects with us are along the top, with a count of what is waiting in each. Tap one to see it. On Overview, All projects shows everything together.'],
    ['.seg[aria-label="Brand"]', 'Your brand', 'You start on the brand you look after. Tap the other brand to see its work, or All to see everything.'],
    ['[data-t="overview"]', 'Start here', 'Anything waiting for you, such as a draft to send or work to approve, shows on your Overview, with a count beside it. If you have more than one project with us, it covers all of them.'],
    ['[data-t="koms"]', 'KOMs', 'Choose your KOMs from the shortlist we prepare. Open a KOM and choose SkinLab or TrichoLab to see her appointments and content. What needs you is at the top: confirming a visit time or reviewing a reel.'],
    ['[data-t="calendar"]', 'Calendar', 'When your content goes live, your due dates, live streams and any visits. Tap a label at the top to hide or show it, and if you have more than one project, choose one or all. If we propose visit times, tap Confirm on the one that suits you, or suggest another time if none work. You can also add it to your Google Calendar.'],
    ['[data-t="workspaces"]', 'Deliverables', 'Deliverables are grouped by service, one set for every month.'],
    ['[data-t="tasks"]', 'Tasks', 'Every task and where it stands. Open one to review, approve, ask for changes, comment or upload files.'],
    ['[data-t="reports"]', 'Reports', 'Your monthly reports: how each post did on Instagram and Facebook, and what your ads spent and brought in. Open an earlier month any time to compare.'],
    ['[data-t="files"]', 'Files', 'Everything shared between you and Gioia, sorted into folders.'],
    ['[data-t="invoices"]', 'Invoices', 'Your invoices with our bank and PayNow details, and your deposit if you have one.'],
    ['[data-t="proposal"]', 'Proposal', 'The proposal you accepted, when it was signed, and the Terms and Conditions you agreed to. You can view it as a PDF any time.'],
    ['.topbar .iconbtn', 'Notifications', 'Updates appear here. We also email you whenever something needs you.'],
    ['[data-t="details"]', 'My details', 'Your contact details and email settings. You can replay this tour from the menu at the top right.'],
    ['.topbar .me', 'Add to home screen', 'Open this menu and choose Add to home screen. It puts the portal on your phone or desktop, so it opens like an app.']
  ],
  team: [
    ['[data-v="mytasks"]', 'My tasks', 'Everything assigned to you across all projects, with due dates. Start here each day. The number shows what is waiting on you.'],
    ['[data-v="clients"]', 'Clients', 'The projects you are working on. Open one to see its deliverables, tasks and files.'],
    ['[data-v="calendar"]', 'Calendar', 'Posting dates, deadlines, live streams and visits across your projects. Click a label at the top to hide or show it. Set a task\'s Goes live date to put it here. If a client suggests another visit time, it waits at the top for you to confirm. You can add it to your Google Calendar too.'],
    ['[data-v="koms"]', 'KOMs', 'The KOM directory. On a project\'s KOMs tab, open a KOM and choose a brand: Needs attention first, then each appointment and each content item with its steps, who does them, and the button for the current step.'],
    ['[data-v="earnings"]', 'Fees & payouts', 'Your fees for each task or month, what you have earned, and where you send Gioia your invoice to get paid.'],
    ['[data-v="files"]', 'Files', 'Files for your projects, sorted into folders.'],
    ['[data-v="templates"]', 'Templates', 'Saved step lists for work that passes back and forth with the client, such as articles, and ready-made preparation task lists.'],
    ['.topbar .iconbtn', 'Notifications', 'Updates on your tasks appear here. We also email you when something needs you.'],
    ['.topbar .me', 'Your menu', 'Email settings, sign out, and Show me around to replay this tour.'],
    ['.topbar .me', 'Add to home screen', 'Also in this menu: Add to home screen. It puts the portal on your phone or desktop, so it opens like an app.']
  ],
  vendor: [
    ['[data-v="mytasks"]', 'My tasks', 'The tasks Gioia has assigned to you, with due dates. Open one to update it, upload files or comment.'],
    ['[data-v="clients"]', 'Projects', 'The projects your tasks belong to.'],
    ['[data-v="earnings"]', 'Fees & payouts', 'What Gioia has agreed to pay you for each task, what is owing, and where you send Gioia your invoice to get paid.'],
    ['[data-v="files"]', 'Files', 'Files on your tasks.'],
    ['.topbar .me', 'Your menu', 'Email settings, sign out, and Show me around to replay this tour.'],
    ['.topbar .me', 'Add to home screen', 'Also in this menu: Add to home screen. It puts the portal on your phone or desktop, so it opens like an app.']
  ],
  task: [
    ['#tk-head', 'This task', 'The client, project, who it is with and the due date. Click the status pill to change where it stands.'],
    ['#tk-steps', 'Steps', 'Work that passes back and forth with the client follows these steps. The current step shows who it is with; when you finish yours, it moves on.'],
    ['#tk-desc', 'Description', 'What was done and what the client should check. The client sees this.'],
    ['.postcell', 'Goes live', 'When this content is posted, and on which platforms. It puts the task on the content calendar.'],
    ['#tk-files', 'Files', 'Attach drafts and finished work here. They are saved in the project\'s Google Drive folder.'],
    ['#tk-comments', 'Comments', 'Talk to the client and the team here. Tick Team only to keep a note internal.'],
    ['#tk-main', 'Move it on', 'This button takes the next step, such as submitting for client review or marking it completed. Completing your work is also what earns your fee.']
  ],
  ctask: [
    ['#tk-head', 'This task', 'What the work is and where it stands.'],
    ['#tk-steps', 'Steps', 'Some work goes back and forth between you and the team. The highlighted step shows whose turn it is.'],
    ['#tk-files', 'Files', 'The drafts or finished work to look at. Click a file to open it.'],
    ['#tk-comments', 'Comments', 'Ask a question or give feedback here, so it stays with the work.'],
    ['#tk-main', 'Your decision', 'Approve the work, or request changes with a comment saying what to change. Each piece includes 2 rounds of changes.']
  ],
  // the first time a client opens each page, a short tour of that page
  coverview: [
    ['.seg[aria-label="Brand"]', 'Your brand', 'You start on the brand you look after. Tap the other brand to see its work, or All to see everything. The same choice applies on Overview, Calendar and Tasks.'],
    ['.pcards', 'Your projects', 'Each project with us, how far along it is, and how many things are waiting for you. Tap one to open it.'],
    ['.covgrid .cabox', 'Waiting for you', 'What needs you now: a visit time to confirm, a reel or a piece of work to approve, or something to send us. Tap the button beside it to go straight there.'],
    ['.obar', 'Progress', 'How much of the project is done.'],
    ['.ctl', 'Recent updates', 'The latest news on your project, newest first. The bell at the top keeps the full list.'],
    ['.clinks', 'Shortcuts', 'Jump to your deliverables, files, activity or invoices.']
  ],
  ckoms: [
    ['.ktiles', 'Your campaign at a glance', 'How many KOMs are chosen, visits done, reels posted, and reels waiting for your review.'],
    ['details', 'About the campaign', 'What the KOMs receive, what we ask of them, and the media brief for each brand.'],
    ['main .chips', 'Brands', 'You start on the brand you look after. Tap the other brand, or All brands, to see the rest. Each KOM can work on SkinLab, TrichoLab or both.'],
    ['.revcard', 'Reels waiting for your review', 'Watch the draft, then Approve it, Ask a question, or Ask for changes. Each reel includes 2 rounds of changes.'],
    ['.komcard .khead', 'Each KOM', 'Tap a KOM, then a brand, to see her appointments and content. Steps marked You are yours: confirming a visit time with the outlet or reviewing her reel. Appointments and Content open and close with a tap.']
  ],
  ccal: [
    ['.seg[aria-label="Brand"]', 'Your brand', 'You start on the brand you look after. Tap the other brand to see its work, or All to see everything. The same choice applies on Overview, Calendar and Tasks.'],
    ['.caltop', 'Month or agenda', 'Move between months with the arrows, choose one project or all of them, and switch between the month view and a list (Agenda).'],
    ['.callayers', 'Show or hide', 'Tap a label to hide or show it: appointments, live streams, posting dates and deadlines.'],
    ['[data-a="cal-sub"]', 'Add to Google Calendar', 'Put these dates in your own Google Calendar. It stays up to date by itself, so new visits and changes show there too.'],
    ['.calq', 'Visit times to confirm', 'When we propose times for a KOM visit, they show here. Tap Confirm on the time that works, or suggest another time.'],
    ['.calgrid', 'The month', 'Tap anything on the calendar to open it.']
  ],
  creports: [
    ['.seg[aria-label="Report type"]', 'Your reports', 'Each service has its own report. Switch between them here. Advertising opens first, then Social Media.'],
    ['.chips', 'Months', 'Tap a month to open its report. The newest is first.'],
    ['.rfold', 'Comparison Report', 'Tap to open: up to the last 6 months side by side, with charts. Arrows show what went up or down.'],
    ['.rtiles', 'The month at a glance', 'This month\'s totals, each with the change from the month before.'],
    ['.rpost', 'Each post', 'How every post did on Instagram and Facebook, with its cover. Engagement is Meta\'s own figure.']
  ],
  cads: [
    ['.chips', 'Months', 'Tap a month to see its ad results and the leads that came in. A month marked with leads only has no figures yet, just the people.'],
    ['.rfold', 'Comparison Report', 'Tap to open: spend, leads and cost per lead month by month, and what the leads turned into: booked appointments, closed deals and the return on ad spend.'],
    ['.rtiles', 'Ad results', 'What was spent and what it brought in. Below, what the leads turned into, from the statuses you set.'],
    ['#funnelcard', 'Lead funnel', 'How far this month\'s leads have got, from their first reply through to closed deals, with the share of all leads at each step.'],
    ['#leadscard', 'Leads from ads', 'Everyone who signed up from the ads, newest first, numbered so you can see how many there are. Tap a number to WhatsApp them, or an email to write to them.'],
    ['button.lst', 'Status', 'Tap to update each lead, from Contacted and the replies through to Booked appt, Met Client and Closed deal (or Rejected, No Response, Keep in View, Not applicable). Some ask for a date, the appointment or notes, and can remind you to follow up.'],
    ['.lnote', 'Activity and notes', 'Everything about a lead: their age and birthday, every status change with its date and time, and your notes. The number shows how many notes there are.']
  ],
  ctasks: [
    ['.seg[aria-label="Brand"]', 'Your brand', 'You see your brand\'s tasks first. Tap the other brand, or All, to see someone else\'s tasks; they show For and her name. The same choice applies on Overview, Calendar and Tasks.'],
    ['.projbar', 'All projects or one', 'Tasks starts with every project together. Tap a project to see just that one and choose a deliverable.'],
    ['.cabox', 'For your KOM campaign', 'Visit times to confirm and reels to review, with a button to go straight to each.'],
    ['.wsselect', 'Choose a deliverable', 'See the tasks for one service, month by month, or all of them.'],
    ['.chips', 'Filter', 'My tasks are waiting for you. Ready for approval is finished work for you to check. Tap a filter to see only those.'],
    ['.tlist', 'Your tasks', 'Open a task to see the files, approve it, ask for changes or leave a comment.']
  ],
  cinv: [
    ['.invtbl', 'Your invoices', 'One for each month of your contract, plus any ad spend invoices.'],
    ['.invtbl .ist', 'Status', 'Sent means it is ready for payment. Pending invoices are for later months and are sent nearer the time. Paid invoices show the date and how they were paid.'],
    ['.invtbl .iact .btn', 'View and pay', 'Open the invoice to see our bank details and a PayNow QR code. You can also save it as a PDF.'],
    ['.depcard', 'Your deposit', 'If your proposal has a deposit, it shows here, with how it has been used.']
  ],
  payouts: [
    ['#fp-tiles', 'Your fees at a glance', 'Owing to you is what you have earned and not been paid yet. A fee is earned when the task or step is marked done.'],
    ['#fp-bank', 'Step 1: your payment details', 'Add your bank account and PayNow once. They go on every invoice the portal makes for you, so Gioia knows where to pay.'],
    ['#fp-bill', 'Step 2: create your invoice', 'When there is something to bill, this shows how much. Click Create invoice, tick the fees to include, and check the number and date.'],
    ['#fp-howto', 'Step 2: create your invoice', 'Once you have earned fees, a Create invoice button appears here, showing how much you can bill. Send your invoice whenever suits you, for example at the end of each month.'],
    ['#fp-invoices', 'Step 3: send and track it', 'Use the invoice the portal makes (preview it first) or upload your own PDF. Then follow it here: sent to Gioia, then paid. You get an email when it is paid.'],
    ['#fp-fees', 'Your fees', 'Every fee agreed with you and its status. Payments to you are listed below.']
  ],
  proposal: [
    ['[data-t="proposal"]', 'Your proposal', 'Read what we will do and the month-by-month breakdown. At the bottom, accept it, ask for changes or decline.'],
    ['#terms', 'Terms and Conditions', 'Please read these before accepting. Ticking the box confirms you agree to them.'],
    ['[data-t="details"]', 'My details', 'Your contact details and email settings. You can replay this tour from the menu at the top right.']
  ]
};
function tourKind() { if (S.role !== 'client') return vendorMe() ? 'vendor' : isAdmin() ? '' : 'team'; const c = client(); return c && hasAccess(c) ? 'portal' : 'proposal'; }
// the visible match: on phones the menu items live in the bottom tab bar, not the hidden side menu
const tourEl = sel => [...document.querySelectorAll(sel)].find(e => e.getClientRects().length) || null;
function tourSteps() { return (TOURS[S.tour.kind] || []).filter(st => !!tourEl(st[0])); }
function drawTour() {
  let box = document.getElementById('tour');
  if (!S.tour && !S.tourChecked && D.tours) { S.tourChecked = true; const k = tourKind(); if (k && !D.tours[k] && !S.modal && !S.drawer) S.tour = { kind: k, i: 0 }; }
  if (!S.tour && D.tours && D.tours[tourKind()] && !S.modal && !S.drawer) {
    const pk = S.role === 'client' ? ({ task: 'ctask', invoices: 'cinv', overview: 'coverview', koms: 'ckoms', calendar: 'ccal', tasks: 'ctasks', reports: S.repT === 'ads' ? 'cads' : 'creports' })[S.ptab] || '' : isAdmin() ? '' : S.view === 'earnings' ? 'payouts' : S.view === 'task' ? 'task' : '';
    if (pk && !D.tours[pk] && S.tourEndTab !== S.ptab) S.tour = { kind: pk, i: 0 };
  }
  if (!S.tour) { if (box) box.remove(); return; }
  const steps = tourSteps(); if (!steps.length) { S.tour = null; if (box) box.remove(); return; }
  if (S.tour.i >= steps.length) S.tour.i = steps.length - 1;
  const [sel, h, t] = steps[S.tour.i], el = tourEl(sel);
  { const r0 = el.getBoundingClientRect(); el.scrollIntoView({ block: r0.top < 70 || r0.bottom > innerHeight - 220 ? (r0.height > innerHeight / 2 ? 'start' : 'center') : 'nearest', inline: 'center' }); }
  const r = el.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight, tw = Math.min(340, W - 24), below = r.bottom + 190 < H || r.top < 200;
  const left = Math.max(12, Math.min(W - tw - 12, r.left + r.width / 2 - tw / 2)), top = below ? Math.min(H - 180, r.bottom + 14) : Math.max(12, r.top - 14 - 170);
  if (!box) { box = document.createElement('div'); box.id = 'tour'; document.body.appendChild(box); }
  box.innerHTML = '<div class="tourspot" style="left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px"></div>' +
    '<div class="tourtip" role="dialog" aria-label="Portal tour" style="left:' + left + 'px;top:' + top + 'px;width:' + tw + 'px"><div class="row between"><span class="eyebrow">' + (S.tour.i + 1) + ' of ' + steps.length + '</span><button class="link small" data-a="tour-skip">Skip tour</button></div><h3 style="margin:2px 0 4px">' + esc(h) + '</h3><p style="margin:0">' + esc(t) + '</p><div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px">' + (S.tour.i ? btn('Back', 'tour-back', {}, 'quiet') : '') + btn(S.tour.i === steps.length - 1 ? 'Got it' : 'Next', 'tour-next') + '</div></div>';
}
let calWasNarrow = calNarrow();
window.addEventListener('resize', () => { if (S.tour) drawTour(); if (calNarrow() !== calWasNarrow) { calWasNarrow = calNarrow(); if (document.querySelector('.calwrap')) render(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'tr-title') { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('button[data-a="tr-save"]'); if (b) b.click(); } else if (e.key === 'Escape') { S.renaming = null; render(); } } });
function renderSearch() {
  const box = document.getElementById('sres'); if (!box) return;
  const q = S.q.toLowerCase(); if (q.length < 2) { box.innerHTML = ''; return; }
  const hits = [];
  S.clients.forEach(c => {
    if ((c.company + ' ' + c.contact).toLowerCase().includes(q)) hits.push(['open-client', { id: c.id }, 'users', c.company, 'Client · ' + pname(c)]);
    wsList(c).forEach(s => { if (s.name.toLowerCase().includes(q)) hits.push(['open-ws', { id: s.id, cid: c.id, m: currentMonth(c) }, 'folder', short(s), 'Deliverables · ' + c.company]); });
    c.tasks.forEach(t => { if (taskOpen(c, t) && t.title.toLowerCase().includes(q)) hits.push(['task', { id: t.id, cid: c.id }, 'check', t.title, 'Task · ' + cname(c) + (t.m ? ' · ' + mName(c, t.m) : '')]); });
    c.files.forEach(f => { if (f.name.toLowerCase().includes(q)) hits.push(['open-client-tab', { id: c.id, t: 'files' }, 'doc', f.name, 'File · ' + c.company]); });
  });
  box.innerHTML = '<div class="sres">' + (hits.slice(0, 12).map(([a, d, ic, t, sub]) => '<button data-a="' + a + '" ' + Object.entries(d).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ') + '>' + I(ic) + '<span><b>' + esc(t) + '</b><br><span class="small muted">' + esc(sub) + '</span></span></button>').join('') || '<p class="small muted" style="padding:8px 10px;margin:0">No matches.</p>') + '</div>';
}

function syncFee() { const d = S.drawer.draft; const g = id => document.getElementById(id); if (g('fe-amt')) d.amount = g('fe-amt').value; if (g('fe-pct')) d.pct = g('fe-pct').value; if (g('fe-item')) d.item = g('fe-item').value.trim(); if (g('fe-note')) d.note = g('fe-note').value.trim(); if (g('fe-acc')) d.acc = g('fe-acc').value; }
function openQuote(id, aid) {
  const c = id && id !== 'new' ? cAll().find(x => x.id === id) : null, nx = new Date(); nx.setMonth(nx.getMonth() + 1);
  const q = c ? { ids: c.quote.lines.map(s => s.id), start: c.quote.start, months: c.quote.months, committed: c.quote.committed, discounts: withKeys(L.discounts(c)), deposit: c.quote.deposit || null } : { ids: [], start: nx.toISOString().slice(0, 7), months: 6, committed: 3, discounts: [], deposit: null };
  S.drawer = { kind: 'quote', id: c ? c.id : 'new', aid: c ? c.aid : (aid || 'new'), name: c ? c.name : '', no: c ? c.quote.no : String(S.nextQuote), welcome: c ? c.quote.welcome || '' : '', q };
}
function syncSvc() {
  const d = S.drawer.draft; d.name = val('e-name'); d.price = Math.max(0, +val('e-price') || 0); d.billing = val('e-billing'); d.note = val('e-note'); const ev = document.getElementById('e-visits'); if (ev) d.visits = ev.checked; const eg = document.getElementById('e-engage'); if (eg) d.engage = eg.checked; const el = document.getElementById('e-live'); if (el) d.live = el.checked; if (document.getElementById('e-lrate')) { d.liveRate = +val('e-lrate') || 30; d.livePct = +val('e-lpct') || 0; }
  d.bullets = val('e-bullets').split('\n').map(x => x.trim()).filter(Boolean);
  if (document.getElementById('e-prep')) d.prep = val('e-prep').split('\n').map(x => x.trim()).filter(Boolean).map(x => /^client\s*:/i.test(x) ? [x.replace(/^client\s*:/i, '').trim(), 'client'] : [x, 'gioia']);
  d.tasks = d.tasks.map((t, i) => { const st = document.getElementById('et-steps-' + i), txt = st ? st.value : (Array.isArray(t[3]) ? L.stepsText(t[3]) : (t[3] || '')); return [val('et-title-' + i), val('et-owner-' + i), document.getElementById('et-appr-' + i).checked && val('et-owner-' + i) === 'gioia', txt]; });
}
function syncQuoteNew() { const d = S.drawer; if (!d || d.kind !== 'quote') return; discSync('qdd'); depSync('qdp'); if (d.aid === 'new') ['company', 'contact', 'email', 'website'].forEach(k => { d[k] = val('qd-' + k); }); ['name', 'no', 'welcome'].forEach(k => { if (document.getElementById('qd-' + k)) d[k] = val('qd-' + k); }); const o = document.getElementById('qd-override'); d.override = !!(o && o.checked); if (document.getElementById('qd-to')) d.to = val('qd-to'); }
function draftQuoteClient() { const d = S.drawer, q = d.q, ex = cAll().find(x => x.id === d.id), c = ex ? clone(ex) : { id: 'draft', company: d.aid !== 'new' && acct(d.aid) ? acct(d.aid).company : d.company || 'New client', contact: d.aid !== 'new' && acct(d.aid) ? acct(d.aid).contact : d.contact || '', website: d.aid !== 'new' && acct(d.aid) ? acct(d.aid).website : d.website || '', quote: { no: d.no || String(S.nextQuote), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase().replace(/ /g, '-'), status: 'pending' }, invoices: [], adhoc: [], extra: [], tasks: [], files: [] }; c.quote = Object.assign({}, c.quote, { no: d.no || c.quote.no, lines: q.ids.map(id => clone(svc(id) || (ex && ql(ex, id)) || {})).filter(s => s.id), start: q.start, months: q.months, committed: Math.min(q.committed, q.months), discount: 0, discounts: q.discounts }); return c; }
function importPage() {
  const im = S.imp || (S.imp = { text: '', preview: null }), pv = im.preview;
  const help = '<details class="card"><summary class="lab" style="cursor:pointer">What a plan looks like</summary><pre class="code">' + esc(PLAN_EXAMPLE) + '</pre></details>';
  let prev = '';
  if (pv) {
    const q = pv.quote;
    prev = '<div class="card stack"><div class="row between"><h2>Preview</h2><span class="pill ' + (pv.client.isNew ? 'info' : 'ok') + '">' + (pv.client.isNew ? 'New client' : 'Existing client') + '</span></div>' +
      '<div class="grid g4">' + [['Client', esc(pv.client.company), esc(pv.client.contact || '') + (pv.client.email ? ' · ' + esc(pv.client.email) : '')], ['Quotation', q ? esc(q.no) + ' · ' + STATUS[q.status] : 'No change', q ? q.start + ' to ' + q.end + ', ' + q.committed + ' committed' : ''], ['Tasks to add', pv.newTasks, pv.tasks.length + (pv.tasks.length === 1 ? ' kind of task' : ' kinds of task')], ['Project value', sm(pv.costing.value), 'Team fees ' + sm(pv.costing.fees) + ' · margin ' + sm(pv.costing.margin)]].map(([a, b, c]) => '<div class="tile"><span class="eyebrow">' + a + '</span><b class="num">' + b + '</b><span class="small muted">' + c + '</span></div>').join('') + '</div>' +
      (q ? '<div><h3>Quotation lines</h3><table class="tbl"><tbody>' + q.lines.map(l => '<tr><td>' + esc(l.name) + '</td><td class="small muted">' + (l.billing === 'once' ? 'One-time' : 'Monthly') + (l.templateTasks ? ' · ' + l.templateTasks + ' template tasks' : '') + '</td><td class="right num">' + money(l.price) + '</td></tr>').join('') + (q.discount ? '<tr><td>Monthly discount from Month 2</td><td></td><td class="right num">' + money(-q.discount) + '</td></tr>' : '') + '</tbody></table><p class="small muted">Month 1: ' + money(q.month1) + (q.months > 1 ? ' · Month 2 onward: ' + money(q.month2) : '') + ' · ' + q.invoices + ' invoices</p></div>' : '') +
      (pv.tasks.length ? '<div><h3>Tasks</h3><table class="tbl"><thead><tr><th>Deliverable</th><th>Task</th><th>Owner</th><th>When</th><th>Due</th></tr></thead><tbody>' + pv.tasks.map(t => '<tr><td>' + esc(t.ws) + '</td><td><b>' + esc(t.title) + '</b>' + (t.steps ? ' <span class="chip">' + t.steps + ' steps</span>' : '') + '</td><td>' + esc(t.owner) + '</td><td class="small">' + esc(t.when || '') + (t.months > 1 ? ' (' + t.months + ')' : '') + '</td><td class="small">' + esc(t.due || '') + '</td></tr>').join('') + '</tbody></table></div>' : '') +
      (pv.fees.length ? '<div><h3>Team fees</h3><table class="tbl"><tbody>' + pv.fees.map(f => '<tr><td><b>' + esc(f.member) + '</b></td><td>' + esc(f.label) + (f.pct ? ' <span class="small muted">' + f.pct + '%</span>' : '') + '</td><td class="right num">' + money(f.each) + (f.months > 1 ? ' × ' + f.months : '') + '</td><td class="right num"><b>' + money(f.total) + '</b></td></tr>').join('') + '</tbody></table></div>' : '') +
      (pv.warnings.length ? '<div class="stack" style="gap:4px">' + pv.warnings.map(w => '<span class="small muted">' + esc(w) + '</span>').join('') + '</div>' : '') +
      '<div class="row">' + btn(I('tick', 'sm') + 'Create project', 'imp-create', {}, 'bigbtn') + btn('Edit the plan', 'imp-clear', {}, 'quiet') + '</div><p class="small muted" style="margin:0">Nothing has been created yet. Creating it records everything in one go and notifies each team member of their fees.</p></div>';
  }
  return '<div class="row between"><div><h1>Import project</h1><p class="muted" style="margin:4px 0 0">Describe a project to Claude, paste the plan it gives you here, check the preview, then create it.</p></div>' + btn(I('doc', 'sm') + 'Copy setup for Claude', 'imp-copy', {}, 'ghost') + '</div>' +
    '<div class="card stack"><ol class="small" style="margin:0;padding-left:20px;line-height:1.7"><li>Click <b>Copy setup for Claude</b> and paste it into your chat with Claude, with the project details and requirements.</li><li>Claude replies with a project plan. Copy it and paste it below.</li><li>Click <b>Preview</b>, check everything, then <b>Create project</b>.</li></ol>' +
    '<div class="field"><label for="imp-text">Project plan</label><textarea id="imp-text" rows="12" class="mono" placeholder="Paste the plan from Claude here">' + esc(im.text) + '</textarea></div><div class="row">' + btn('Preview', 'imp-preview') + (im.text ? btn('Clear', 'imp-reset', {}, 'quiet') : '') + '</div></div>' + prev + help;
}
const PLAN_EXAMPLE = JSON.stringify({ version: 1, client: { company: 'Example Pte Ltd', contact: 'Jane Tan', email: 'jane@example.com', website: 'example.sg' },
  quotation: { start: '2027-01', months: 6, committed: 3, discount: 100, status: 'draft', lines: [{ service: 'web' }, { service: 'social', templateTasks: false }, { name: 'Brand photoshoot', price: 800, billing: 'once', bullets: ['Half-day shoot, 20 edited photos'] }] },
  tasks: [{ service: 'social', month: 'all', title: 'Carousel post', assignee: 'Shi Han', dueDay: 20, steps: ['Client: Send the topic and key points', 'Team: Draft the slides and headlines', 'Client approves: Approve the headlines', 'Team: Design and publish'] },
    { service: 'general', title: 'Kick-off call', assignee: 'Shi Han', due: '2027-01-05', approve: false }],
  fees: [{ member: 'Shi Han', service: 'social', months: 'all', percent: 25 }, { member: 'Shi Han', item: 'Brand photoshoot', amount: 300 }] }, null, 2);
function setupText() {
  const today = sgDay();
  const lines = ['GIOIA CLIENT DESK SETUP (' + today + ')', '', 'Please turn my project description into a project plan for the Client Desk "Import project" screen.', 'Reply with the plan as one JSON code block, in exactly the format of the example below, then a short summary.', 'Use only the service ids, team member names and client names listed here. Ask me if anything is unclear.', '', 'TEAM (use these names for assignee and member):'];
  S.team.forEach(m => lines.push('- ' + m.name + (m.admin ? ' (admin)' : '')));
  lines.push('', 'SERVICE CATALOGUE (id: name, price, billing; template tasks each month or once):');
  S.catalogue.forEach(s => { lines.push('- ' + s.id + ': ' + s.name + ', ' + sm(s.price) + ', ' + (s.billing === 'once' ? 'one-time' : 'monthly')); s.tasks.forEach(t => lines.push('    · ' + t[0] + (t[1] === 'client' ? ' [client sends]' : '') + (t[3] && t[3].length ? ' [' + t[3].length + ' steps]' : ''))); });
  lines.push('', 'CLIENTS (for an existing client use client.existing and leave out quotation if it is already accepted):');
  S.clients.forEach(c => lines.push('- ' + c.company + ': quotation ' + c.quote.no + ' ' + STATUS[c.quote.status] + (c.quote.lines.length ? ', ' + mName(c, 1) + ' to ' + mName(c, c.quote.months) + ', deliverables: ' + wsList(c).map(short).join(', ') : '')));
  lines.push('', 'RULES', '- month: a number (1 = first month of the quotation), a list like [1,2], or "all". Leave it out for one-off services.', '- due: a date like 2027-01-15; or dueDay: day of the month for monthly tasks.', '- steps: lines starting "Client:", "Client reviews:", "Client approves:" or "Team:". Use steps for work that passes back and forth.', '- service "general" is for ad-hoc tasks outside the quoted services.', '- templateTasks: false on a quotation line skips the catalogue tasks, so only the plan\'s tasks are used.', '- replaceTemplateTasks: [{"service": "articles", "months": [2,3]}] removes untouched catalogue tasks for an existing client before adding new ones.', '- fees: amount (S$) or percent of the service price; "item" for one-off work outside a deliverable.', '- paid: [1] marks month 1 invoices as paid (only if I say so).', '', 'EXAMPLE PLAN:', PLAN_EXAMPLE);
  return lines.join('\n');
}
function readPlan() {
  const raw = (val('imp-text') || '').replace(/^[\s\S]*?```(?:json)?\s*/i, m => m.includes('```') ? '' : m).replace(/```[\s\S]*$/, '').trim();
  S.imp.text = val('imp-text');
  try { return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch (e) { toast('That doesn\'t look like a complete plan. Copy the whole code block from Claude and try again.'); return null; }
}

/* ---------- renewals ---------- */
const curPrice = (c, s) => { const r = L.renewals(c).filter(x => x.status === 'accepted' && x.lines.some(l => l.id === s.id)).pop(); return r ? r.lines.find(l => l.id === s.id).price : s.price; };
const openRenewal = c => L.renewals(c).find(r => ['draft', 'sent', 'changes', 'declined'].includes(r.status));
function rnStart(c) {
  const ex = openRenewal(c), cur = wsList(c).filter(s => !freeWs(s) && !s.adhoc);
  if (ex) return { id: ex.id, no: ex.no, months: ex.months, welcome: ex.welcome || '', discounts: withKeys(ex.discounts), lines: [...ex.lines.map(s => ({ s, on: true, price: s.price })), ...cur.filter(s => !ex.lines.some(l => l.id === s.id)).map(s => ({ s, on: false, price: curPrice(c, s) }))] };
  const last = L.renewals(c).filter(r => r.status === 'accepted').pop();
  return { id: '', no: c.quote.no + '-R' + (L.renewals(c).length + 1), months: last ? last.months : (L.renewals(c).length ? 3 : c.quote.months), welcome: '', discounts: [], lines: cur.map(s => ({ s, on: s.billing === 'monthly', price: curPrice(c, s) })) };
}
function rnSync() {
  const d = S.drawer; if (!d || d.kind !== 'renewal') return; const r = d.r, g = id => document.getElementById(id);
  if (g('rn-no')) r.no = g('rn-no').value.trim(); if (g('rn-months')) r.months = Math.min(24, Math.max(1, Math.floor(+g('rn-months').value || 1))); if (g('rn-welcome')) r.welcome = g('rn-welcome').value;
  r.lines.forEach((l, i) => { if (g('rl-on-' + i)) l.on = g('rl-on-' + i).checked; if (g('rl-price-' + i)) l.price = g('rl-price-' + i).value; });
  discSync('rnd');
}
const rnTemp = (c, r) => ({ no: r.no, months: r.months, lines: r.lines.filter(l => l.on).map(l => Object.assign(clone(l.s), { price: +l.price || 0 })), discounts: r.discounts, welcome: r.welcome, status: 'draft' });
function rnDrawer() {
  const d = S.drawer, c = cAll().find(x => x.id === d.cid), r = d.r, from = c.quote.months + 1, pc = L.pseudo(c, rnTemp(c, r)), ex = r.id && L.renewals(c).find(x => x.id === r.id);
  return '<div class="scrim" data-a="close-bg"><div class="drawer" role="dialog" aria-label="Renewal"><div class="dhead">' + I('refresh') + '<h2>Renewal · ' + esc(pname(c)) + '</h2><button class="iconbtn" data-a="close" aria-label="Close">' + I('x') + '</button></div><div class="dbody">' +
    '<p class="muted" style="margin:0">The current contract runs ' + mName(c, 1) + ' to ' + mName(c, c.quote.months) + '. The renewal continues from <b>' + mName(c, from) + '</b>.</p>' + (ex && ex.status !== 'draft' ? '<p class="small" style="margin:0">' + pill(ex.status === 'sent' ? 'awaiting' : ex.status, ex.status === 'sent' ? 'Sent, waiting for the client' : ex.status === 'changes' ? 'Changes requested' : '') + (lastResp(ex, ex.status) ? ' "' + esc(lastResp(ex, ex.status)) + '"' : '') + '</p>' : '') +
    '<div class="meta">' + field('rn-no', 'Renewal number', r.no, 'text', true) + '<div class="field"><label for="rn-months">More months</label><input id="rn-months" type="number" min="1" max="24" data-rnr="1" value="' + r.months + '"><span class="small muted">' + mName(c, from) + ' to ' + mName(c, from + r.months - 1) + '</span></div></div>' +
    '<div class="stack" style="gap:8px"><span class="lab">Services to continue with</span>' + r.lines.map((l, i) => { const was = curPrice(c, l.s); return '<label class="opt ' + (l.on ? 'on' : '') + '"><input type="checkbox" id="rl-on-' + i + '" data-rnr="1"' + (l.on ? ' checked' : '') + '><span style="flex:1"><b>' + esc(short(l.s)) + '</b><br><span class="small muted">' + (l.s.billing === 'once' ? 'One-time, in ' + mName(c, from) : 'Monthly') + ((l.s.tasks || []).length ? ' · ' + l.s.tasks.length + ' tasks from this project' : '') + '</span></span><span class="stack" style="gap:2px;align-items:flex-end"><input id="rl-price-' + i + '" data-rnr="1" type="number" min="0" value="' + esc(l.price) + '" aria-label="Price" style="width:110px;text-align:right">' + (+l.price !== was && L.ql(c, l.s.id) ? '<span class="small muted">was ' + sm(was) + '</span>' : '') + '</span></label>'; }).join('') +
    '<div class="field"><label for="rn-add">Add a service from the catalogue</label><select id="rn-add" data-rnadd="1"><option value="">Choose…</option>' + S.catalogue.filter(s => !r.lines.some(l => l.s.id === s.id)).map(s => '<option value="' + s.id + '">' + esc(s.name) + ' · ' + money(s.price) + '</option>').join('') + '</select></div></div>' +
    discEditor('rnd', r.discounts, rnTemp(c, r).lines, pc, from - 1) + scheduleHtml(pc, from - 1) +
    '<div class="field"><label for="rn-welcome">Note to the client on the renewal page (optional)</label><textarea id="rn-welcome" class="grow" placeholder="Thank you for the past months together. Here is what we propose for the next ' + r.months + '…">' + esc(r.welcome) + '</textarea></div>' +
    btn(I('send', 'sm') + (ex && ['changes', 'declined'].includes(ex.status) ? 'Send updated renewal proposal' : 'Send renewal proposal'), 'rn-save', { then: 'sent' }, 'block bigbtn') +
    '<p class="small muted" style="margin:0">It appears in the client\'s portal to accept, ask for changes or decline. When they accept, the new months, invoices and tasks are added to this project.</p>' +
    '<div class="grid" style="grid-template-columns:1fr 1fr">' + btn('Save draft', 'rn-save', { then: 'draft' }, 'quiet block') + btn('Extend now, without a proposal', 'rn-extend-open', {}, 'quiet block') + '</div>' + (ex ? btn('Delete this renewal', 'rn-del', { id: ex.id }, 'quiet') : '') + '</div></div></div>';
}
function contractCard(c) {
  const q = c.quote, acc = L.renewals(c).filter(r => r.status === 'accepted'), origEnd = acc.length ? acc[0].from - 1 : q.months, open = openRenewal(c);
  const per = [['Original contract', 1, origEnd, 'Quotation ' + q.no]].concat(acc.map(r => ['Renewal ' + r.no, r.from, r.to, r.acceptedBy ? (r.acceptedBy.how || 'Accepted') + ', ' + fmtAt(r.acceptedBy.at) : '']));
  return '<div class="card stack"><div class="row between"><h2>Contract</h2><span class="row" style="gap:10px"><span class="small muted">Ends ' + mName(c, q.months) + '</span>' + (isAdmin() && !acc.length ? '<button class="link small" data-a="rt-open" data-cid="' + c.id + '">Change start month or length</button>' : '') + '</span></div><div class="stack" style="gap:6px">' + per.map(([n, f, t, sub]) => '<div class="row between periodrow"><span><b>' + esc(n) + '</b><br><span class="small muted">' + esc(sub) + '</span></span><span class="num">' + mName(c, f) + ' to ' + mName(c, t) + ' · ' + (t - f + 1) + ' months</span></div>').join('') + '</div>' +
    (open ? '<div class="card stack prepcard"><div class="row between"><span><b>Renewal ' + esc(open.no) + '</b> ' + pill(open.status === 'sent' ? 'awaiting' : open.status, open.status === 'sent' ? 'Sent, waiting for the client' : open.status === 'draft' ? 'Draft' : open.status === 'changes' ? 'Changes requested' : '') + '<br><span class="small muted">' + open.months + ' more months from ' + mName(c, q.months + 1) + (lastResp(open, open.status) ? ' · "' + esc(lastResp(open, open.status)) + '"' : '') + '</span></span><span class="row" style="gap:6px">' + btn('Preview', 'rn-doc', { cid: c.id, rid: open.id }, 'quiet') + btn(open.status === 'sent' ? 'Open' : 'Edit and send', 'rn-open', { cid: c.id }) + '</span></div></div>'
      : '<div class="row between"><span class="small muted">To continue after ' + mName(c, q.months) + ', send the client a renewal proposal. They accept it in their portal, and the new months are added here.</span>' + btn(I('refresh', 'sm') + 'Prepare renewal', 'rn-open', { cid: c.id }) + '</div>') + '</div>';
}

/* ---------- discounts editor, used by the quotation drawer and New project ---------- */
const discList = p => p === 'qdd' ? S.drawer.q.discounts : p === 'rnd' ? S.drawer.r.discounts : S.wiz.discounts;
let discSeq = 0;
function discSync(p) {
  const list = p === 'qdd' ? (S.drawer && S.drawer.q && S.drawer.q.discounts) : p === 'rnd' ? (S.drawer && S.drawer.r && S.drawer.r.discounts) : (S.wiz && S.wiz.discounts); if (!list) return;
  const g = id => document.getElementById(id);
  list.forEach(d => { const k = d.key; if (!g(p + '-value-' + k)) return; ['label', 'type', 'value', 'scope', 'when', 'from', 'to'].forEach(f => { const e = g(p + '-' + f + '-' + k); if (e) d[f] = e.value.trim(); }); });
}
function discEditor(p, list, lines, c, off) {
  off = off || 0; const months = c.quote.months, mo = (id, v) => '<select id="' + id + '" data-dr="' + p + '" aria-label="Month">' + Array.from({ length: months }, (_, i) => i + 1).map(m => '<option value="' + m + '"' + (+v === m ? ' selected' : '') + '>Month ' + (m + off) + ' · ' + MONTHS[ym(c, m).mo].slice(0, 3) + ' ' + String(ym(c, m).y).slice(2) + '</option>').join('') + '</select>';
  return '<div class="stack" style="gap:8px"><span class="lab">Discounts</span>' + (list.length ? list.map(d => { const k = d.key;
    return '<div class="drow"><div class="dline"><input id="' + p + '-label-' + k + '" value="' + esc(d.label || '') + '" placeholder="Name, e.g. Launch discount (optional)" aria-label="Discount name"><button class="iconbtn" data-a="disc-del" data-p="' + p + '" data-k="' + k + '" aria-label="Remove discount">' + I('x', 'sm') + '</button></div><div class="dline"><select id="' + p + '-type-' + k + '" data-dr="' + p + '" aria-label="Discount type" class="dtype"><option value="amount"' + (d.type !== 'pct' ? ' selected' : '') + '>S$</option><option value="pct"' + (d.type === 'pct' ? ' selected' : '') + '>%</option></select><input id="' + p + '-value-' + k + '" data-dr="' + p + '" type="number" min="0" value="' + esc(d.value) + '" placeholder="' + (d.type === 'pct' ? '10' : '100') + '" aria-label="Discount value" class="dval">' +
      '<select id="' + p + '-scope-' + k + '" data-dr="' + p + '" aria-label="Applies to"><option value="all">Whole invoice</option>' + lines.map(s => '<option value="' + esc(s.id) + '"' + (d.scope === s.id ? ' selected' : '') + '>' + esc(short(s)) + ' only</option>').join('') + '</select>' +
      '</div><div class="dline"><select id="' + p + '-when-' + k + '" data-dr="' + p + '" aria-label="When"><option value="once"' + (d.when === 'once' ? ' selected' : '') + '>One-off</option><option value="range"' + (d.when === 'range' ? ' selected' : '') + '>For some months</option><option value="every"' + (d.when === 'every' ? ' selected' : '') + '>Every month</option></select>' +
      (d.when === 'every' ? '<span class="small muted" style="flex:2">All ' + months + ' months</span>' : mo(p + '-from-' + k, d.from) + (d.when === 'range' ? '<span class="small muted">to</span>' + mo(p + '-to-' + k, d.to || months) : '')) + '</div></div>'; }).join('') : '<p class="small muted" style="margin:0">No discounts.</p>') + '<div>' + btn(I('plus', 'sm') + 'Add discount', 'disc-add', { p }, 'quiet') + '</div></div>';
}
function depEditor(p, dep, tmp) {
  const d = dep || {}, amt = L.depositAmt(tmp), o = (v, l, cur) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + l + '</option>';
  return '<div class="field"><label for="' + p + '-type">Deposit on acceptance</label><div class="row" style="gap:8px">' +
    '<select id="' + p + '-type" data-dep="' + p + '" style="width:auto">' + o('', 'No deposit', d.type || '') + o('months', 'Months of fees', d.type) + o('pct', '% of the contract', d.type) + o('amount', 'Fixed amount (S$)', d.type) + '</select>' +
    (d.type ? '<input id="' + p + '-value" type="number" min="0" data-dep="' + p + '" value="' + esc(d.value || '') + '" placeholder="' + (d.type === 'pct' ? 'e.g. 50' : d.type === 'months' ? 'e.g. 2' : 'e.g. 1000') + '" style="width:110px" aria-label="Deposit ' + (d.type === 'pct' ? 'percentage' : d.type === 'months' ? 'months' : 'amount') + '">' +
      '<select id="' + p + '-use" data-dep="' + p + '" style="width:auto" aria-label="How the deposit is used">' + o('first', 'Deduct from the first invoice', d.use || 'first') + o('last', 'Security deposit (held, then used or refunded)', d.use || 'first') + '</select>' : '') +
    '</div><span class="small muted">' + (amt ? 'Deposit of <b>' + sm(amt) + '</b>, invoiced as soon as the client accepts. ' + esc(L.depUse(tmp)) : 'Optional. Invoiced as soon as the client accepts, then either deducted from the first invoice or held as a security deposit that covers the last months.') + '</span></div>';
}
function depSync(p) {
  const t = document.getElementById(p + '-type'); if (!t) return; const v = document.getElementById(p + '-value'), u = document.getElementById(p + '-use'), dep = t.value ? { type: t.value, value: v ? v.value : (t.value === 'months' ? 2 : ''), use: u ? u.value : 'first' } : null;
  if (p === 'qdp' && S.drawer && S.drawer.q) S.drawer.q.deposit = dep; if (p === 'wzp' && S.wiz) S.wiz.deposit = dep;
}
function scheduleHtml(c, off) {
  off = off || 0;
  const g = L.schedule(c), dep = L.depositAmt(c), total = L.contractTotal(c);
  return '<div class="card" style="background:var(--card-2)">' + (dep ? '<div class="row between"><span>' + (L.depSecurity(c) ? 'Security deposit' : 'Deposit') + ' <span class="small muted">on acceptance' + (L.depSecurity(c) ? ', held' : '') + '</span></span><b class="num">' + sm(dep) + '</b></div>' : '') + g.map((x, i) => '<div class="row between"><span>' + (x.from === x.to ? 'Month ' + (x.from + off) : 'Months ' + (x.from + off) + ' to ' + (x.to + off)) + ' <span class="small muted">' + MONTHS[ym(c, x.from).mo].slice(0, 3) + (x.from === x.to ? '' : '–' + MONTHS[ym(c, x.to).mo].slice(0, 3)) + '</span></span><b class="num"' + (i === 0 ? ' style="font:600 20px var(--display)"' : '') + '>' + sm(x.total) + (x.from === x.to ? '' : ' / month') + '</b></div>').join('') + '<div class="row between small muted"><span>Full term, ' + c.quote.months + ' months</span><span class="num">' + sm(total) + '</span></div></div>';
}
const withKeys = list => (list || []).map(d => Object.assign({}, d, { key: ++discSeq }));
/* ---------- New project: one guided form for client, quotation, tasks and team fees ---------- */
const wsvc = id => svc(id) || ((S.wiz && S.wiz.custom) || []).find(s => s.id === id);
const WSTEPS = ['Client', 'Project and services', 'Tasks and fees', 'Check'];
function wizNew(aid) {
  const nx = new Date(); nx.setMonth(nx.getMonth() + 1);
  S.wiz = { step: 1, aid: aid || 'new', client: { company: '', contact: '', email: '', phone: '', website: '' }, name: '', no: String(S.nextQuote), ids: [], start: nx.toISOString().slice(0, 7), months: 6, committed: 3, discounts: [], welcome: '', tasks: [], fees: [], seeded: [], open: [], seq: 0 };
  S.view = 'newproj'; S.drawer = null; S.modal = null;
}
function wizSync() {
  const w = S.wiz; if (!w) return; const g = id => document.getElementById(id), v = id => g(id) ? g(id).value.trim() : null;
  ['company', 'contact', 'email', 'phone', 'website'].forEach(k => { if (v('wz-' + k) !== null) w.client[k] = v('wz-' + k); });
  ['name', 'no', 'start', 'welcome'].forEach(k => { if (v('wz-' + k) !== null) w[k] = v('wz-' + k); });
  if (v('wz-months') !== null) w.months = Math.max(1, Math.floor(+v('wz-months') || 0)); discSync('wzd'); depSync('wzp');
  w.months = Math.min(24, w.months); w.committed = w.months;
  if (document.querySelector('[data-wzsvc]')) w.ids = [...document.querySelectorAll('[data-wzsvc]')].filter(e => e.checked).map(e => e.dataset.wzsvc);
  w.tasks.forEach(t => { const k = t.key; if (v('wt-title-' + k) === null) return; t.title = v('wt-title-' + k); const ow = v('wt-owner-' + k); t.who = ow; t.owner = ow === 'client' ? 'client' : 'gioia'; t.assignee = t.owner === 'client' ? '' : v('wt-as-' + k); if (t.assignee && isVendor(member(t.assignee)) !== (ow === 'vendor')) t.assignee = ''; if (v('wt-due-' + k) !== null) t.dueDay = v('wt-due-' + k); if (v('wt-fee-' + k) !== null) t.fee = v('wt-fee-' + k); if (g('wt-steps-' + k)) t.steps = g('wt-steps-' + k).value; });
  if (v('ns-name') !== null) { w.ns = w.ns || {}; ['name', 'price', 'billing', 'bullets'].forEach(z => { w.ns[z] = g('ns-' + z).value; }); ['visits', 'live'].forEach(z => { const el = g('ns-' + z); if (el) w.ns[z] = el.checked; }); if (g('ns-lrate')) { w.ns.liveRate = +g('ns-lrate').value || 30; w.ns.livePct = +g('ns-lpct').value || 0; } }
  w.fees.forEach(f => { const k = f.key; if (v('wf-member-' + k) === null) return; f.member = v('wf-member-' + k); if (v('wf-svc-' + k) !== null) f.svc = v('wf-svc-' + k); ['rule', 'type', 'amount', 'pct', 'item'].forEach(z => { if (v('wf-' + z + '-' + k) !== null) f[z] = v('wf-' + z + '-' + k); }); });
}
function wizSeed() {
  const w = S.wiz;
  w.ids.forEach(id => { if (w.seeded.includes(id)) return; const s = wsvc(id); if (!s) return; s.tasks.forEach(t => w.tasks.push({ key: ++w.seq, svc: id, title: t[0], owner: t[1], approve: !!t[2], steps: Array.isArray(t[3]) && t[3].length ? L.stepsText(t[3], S.team) : '', assignee: '', dueDay: '', fee: '' })); w.seeded.push(id); });
  w.tasks = w.tasks.filter(t => t.svc === 'general' || w.ids.includes(t.svc)); w.seeded = w.seeded.filter(id => w.ids.includes(id));
  w.fees = w.fees.filter(f => f.svc === '__item' || !f.svc || w.ids.includes(f.svc));
}
function wizClient() { const w = S.wiz, a = w.aid !== 'new' && acct(w.aid); return a ? { company: a.company, contact: a.contact, email: a.email || w.client.email, website: a.website } : w.client; }
function wizTemp() { const w = S.wiz, k = wizClient(); return { id: 'wiz', company: k.company, contact: k.contact, website: k.website, quote: { no: w.no, start: w.start, months: w.months, committed: w.committed, discount: 0, discounts: w.discounts, deposit: w.deposit || null, lines: w.ids.map(wsvc).filter(Boolean), status: 'pending' }, invoices: [], adhoc: [], extra: [], tasks: [], files: [] }; }
function wizMoney() {
  const w = S.wiz, lines = w.ids.map(wsvc).filter(Boolean), n = w.months, monthly = lines.some(s => s.billing === 'monthly');
  const tmp = wizTemp(), value = L.contractTotal(tmp);
  const feeOf = f => { if (!f.member) return 0; if (f.svc === '__item') return +f.amount || 0; const s = wsvc(f.svc); if (!s) return 0; const amt = f.type === 'pct' ? Math.round(s.price * (+f.pct || 0) / 100) : +f.amount || 0; return amt * (s.billing === 'monthly' ? n : 1); };
  const taskFee = t => { const s = wsvc(t.svc); return t.owner === 'client' ? 0 : (+t.fee || 0) * (s && s.billing === 'monthly' ? n : 1); };
  const fees = w.fees.reduce((a, f) => a + feeOf(f), 0) + w.tasks.reduce((a, t) => a + taskFee(t), 0);
  const perMonth = id => w.tasks.filter(t => t.svc === id && t.owner !== 'client').reduce((a, t) => a + (+t.fee || 0), 0) + w.fees.filter(f => f.member && f.svc === id).reduce((a, f) => { const s = wsvc(id); return a + (f.type === 'pct' ? Math.round(s.price * (+f.pct || 0) / 100) : +f.amount || 0); }, 0);
  return { value, fees, margin: value - fees, n, feeOf, perMonth };
}
function wizIssues() {
  const w = S.wiz, k = wizClient(), out = [], lines = w.ids.map(wsvc).filter(Boolean);
  if (w.aid === 'new' && !k.company) out.push(['block', 'The client has no company name.', 1]);
  if (!w.name) out.push(['block', 'The project has no name.', 2]);
  if (!lines.length) out.push(['block', 'No services are chosen yet.', 2]);
  if (!w.no) out.push(['block', 'The quotation has no number.', 2]);
  if (!k.email) out.push(['warn', 'No Google email, so ' + (k.contact || 'the client') + ' can\'t sign in to see the proposal or their portal.', 1]);
  if (w.start && w.start < TODAY.slice(0, 7)) out.push(['warn', 'The first month (' + w.start + ') is already in the past.', 2]);
  lines.forEach(s => {
    const ts = w.tasks.filter(t => t.svc === s.id && t.title), un = ts.filter(t => t.owner !== 'client' && !t.assignee && !L.parseSteps(t.steps, S.team).some(x => x[3]));
    if (!ts.length) out.push(['warn', short(s) + ' has no tasks, so nothing will show under it yet.', 3]);
    const nf = ts.filter(t => +t.fee > 0 && t.owner !== 'client' && !t.assignee); if (nf.length) out.push(['block', nf.length + ' task' + (nf.length === 1 ? '' : 's') + ' in ' + short(s) + ' have a fee but no one assigned.', 3]);
    else if (un.length) out.push(['warn', un.length + ' of ' + ts.length + ' tasks in ' + short(s) + ' have no one assigned.', 3]);
    if (s.billing === 'monthly' && ts.some(t => !t.dueDay)) out.push(['info', ts.filter(t => !t.dueDay).length + ' tasks in ' + short(s) + ' have no due day.', 3]);
    if (!w.fees.some(f => f.member && f.svc === s.id) && !ts.some(t => +t.fee > 0)) out.push(['warn', short(s) + ' has no team fees, so its cost shows as S$0.', 3]);
  });
  w.fees.forEach(f => { if (f.member && !(wizMoney().feeOf(f) > 0)) out.push(['block', 'A team fee for ' + ((member(f.member) || {}).name || 'someone') + ' has no amount.', 3]); if (f.svc === '__item' && f.member && !f.item) out.push(['block', 'A one-off item fee has no name.', 3]); });
  if (!w.welcome && !S.brand.welcome) out.push(['info', 'No welcome note, and there is no standard one in Settings. The proposal page will open straight at the services.', 2]);
  else if (!w.welcome) out.push(['info', 'No personal welcome note: your standard message from Settings will be used.', 2]);
  return out;
}
function wizardPage() {
  const w = S.wiz; if (!w) { S.view = 'clients'; return clientsPage(); }
  const step = w.step, issues = step === 4 ? wizIssues() : [];
  const stepper = '<ol class="wsteps">' + WSTEPS.map((l, i) => '<li class="' + (i + 1 === step ? 'on' : i + 1 < step ? 'done' : '') + '"><button data-a="wz-go" data-s="' + (i + 1) + '"><span class="n">' + (i + 1 < step ? I('tick', 'sm') : i + 1) + '</span>' + l + '</button></li>').join('') + '</ol>';
  let body = '';
  if (step === 1) {
    const a = w.aid !== 'new' && acct(w.aid);
    body = '<div class="card stack"><h2>Who is this project for?</h2><div class="field"><label for="wz-aid">Client</label><select id="wz-aid" data-wzaid="1"><option value="new"' + (w.aid === 'new' ? ' selected' : '') + '>New client…</option>' + S.accounts.filter(x => !x.archived).sort((x, y) => x.company.localeCompare(y.company)).map(x => '<option value="' + x.id + '"' + (x.id === w.aid ? ' selected' : '') + '>' + esc(x.company) + '</option>').join('') + '</select></div>' +
      (a ? '<div class="card" style="background:var(--card-2)"><b>' + esc(a.company) + '</b><div class="small muted">' + esc(a.contact || 'No contact name') + (a.website ? ' · ' + esc(a.website) : '') + ' · ' + projectsOf(a.id).length + ' project(s) already</div>' + (a.email ? '<div class="small" style="margin-top:6px">Signs in with ' + esc(a.email) + '</div>' : field('wz-email', 'Google email (they have none yet; used to sign in)', w.client.email, 'email')) + '</div>' :
        '<div class="meta">' + field('wz-company', 'Company', w.client.company, 'text', true) + field('wz-contact', 'Contact person', w.client.contact) + field('wz-email', 'Google email (used to sign in)', w.client.email, 'email') + field('wz-phone', 'Phone', w.client.phone) + field('wz-website', 'Website', w.client.website) + '</div>') + '</div>';
  }
  if (step === 2) {
    const tmp = wizTemp();
    body = '<div class="card stack"><h2>Project</h2><div class="meta">' + field('wz-name', 'Project name', w.name, 'text', true) + field('wz-no', 'Quotation number', w.no, 'text', true) + '</div></div>' +
      '<div class="card stack"><div class="row between"><h2>Services</h2>' + (w.ns ? '' : btn(I('plus', 'sm') + 'New service', 'wz-ns-open', {}, 'quiet')) + '</div>' + (w.ns ? '<div class="card stack" style="background:var(--card-2)"><h3 style="margin:0">New service</h3><div class="meta">' + field('ns-name', 'Service name', w.ns.name || '', 'text', true) + field('ns-price', 'Price (S$)', w.ns.price || '', 'number', true) + '<div class="field"><label for="ns-billing">Billing</label><select id="ns-billing"><option value="monthly"' + (w.ns.billing !== 'once' ? ' selected' : '') + '>Monthly</option><option value="once"' + (w.ns.billing === 'once' ? ' selected' : '') + '>One-time</option></select></div></div>' + field('ns-bullets', 'Description on the quotation, one point per line', w.ns.bullets || '', 'area') +
        '<label class="opt" style="align-items:flex-start"><input type="checkbox" id="ns-visits"' + (w.ns.visits ? ' checked' : '') + '><span><b>Includes visits</b><br><span class="small muted">KOM visits or shoots. The project gets Appointments on its calendar.</span></span></label>' +
        '<label class="opt" style="align-items:flex-start"><input type="checkbox" id="ns-live"' + (w.ns.live ? ' checked' : '') + '><span><b>Live stream sessions</b><br><span class="small muted">Each task is one session; recording its hours and sales makes the session invoice and the streamer\'s fee.</span></span></label>' +
        (w.ns.live ? '<div class="meta">' + field('ns-lrate', 'Client pays (S$ per hour)', String(w.ns.liveRate || 30), 'number') + field('ns-lpct', 'Commission on sales (%), all to the streamer', String(w.ns.livePct || 25), 'number') + '</div>' : '') + '<p class="small muted" style="margin:0">This service belongs to this project only. It is not added to the Service catalogue. Add its tasks on the next screen.</p><div class="row">' + btn('Add service', 'wz-ns-save') + btn('Cancel', 'wz-ns-cancel', {}, 'quiet') + '</div></div>' : '') + [...S.catalogue, ...(w.custom || [])].map(s => '<label class="opt ' + (w.ids.includes(s.id) ? 'on' : '') + '"><input type="checkbox" data-wzsvc="' + s.id + '" data-wzr="1"' + (w.ids.includes(s.id) ? ' checked' : '') + '><span style="flex:1"><b>' + esc(s.name) + '</b>' + (/^p-/.test(s.id) ? ' <span class="chip">This project only</span> <button class="link small" data-a="wz-ns-del" data-id="' + s.id + '">Remove</button>' : '') + '<br><span class="small muted">' + esc(s.bullets[0] || '') + (/^p-/.test(s.id) ? '' : ' · ' + s.tasks.length + ' tasks' + (s.billing === 'monthly' ? ' a month' : '')) + '</span></span><span class="num"><b>' + money(s.price) + '</b><br><span class="small muted">' + (s.billing === 'once' ? 'one-time' : 'per month') + '</span></span></label>').join('') + '</div>' +
      '<div class="card stack"><h2>Timing and price</h2><div class="meta"><div class="field"><label for="wz-start">First month</label><input id="wz-start" type="month" data-wzr="1" value="' + esc(w.start) + '"></div>' + field('wz-months', 'Contract length (months)', w.months, 'number') + '</div><p class="small muted" style="margin:-4px 0 0">When the contract nears its end, send a renewal proposal from the project\'s Quotation tab to continue.</p>' + discEditor('wzd', w.discounts, w.ids.map(wsvc).filter(Boolean), tmp) + depEditor('wzp', w.deposit, tmp) +
      (w.ids.length ? scheduleHtml(tmp) : '') + '</div>' +
      '<div class="card stack"><h2>Welcome note</h2><div class="field"><label for="wz-welcome">Shown at the top of the proposal page (optional)</label><textarea id="wz-welcome" class="grow" placeholder="' + esc(S.brand.welcome ? 'Leave empty to use your standard message from Settings' : 'A personal note to the client') + '">' + esc(w.welcome) + '</textarea></div></div>';
  }
  if (step === 3) {
    const lines = w.ids.map(wsvc).filter(Boolean), M = wizMoney();
    const row = t => { const k = t.key, n = L.parseSteps(t.steps, S.team).length, op = w.open.includes(k), s = wsvc(t.svc), monthly = s && s.billing === 'monthly', cl = t.owner === 'client', wv = cl ? 'client' : (t.who === 'vendor' || isVendor(member(t.assignee))) ? 'vendor' : 'gioia';
      return '<div class="wtask"><div class="wtrow"><input id="wt-title-' + k + '" value="' + esc(t.title) + '" placeholder="Task" aria-label="Task"><select id="wt-owner-' + k + '" data-wzr="1" aria-label="Who does it"><option value="gioia"' + (wv === 'gioia' ? ' selected' : '') + '>Team</option>' + (S.team.some(isVendor) || wv === 'vendor' ? '<option value="vendor"' + (wv === 'vendor' ? ' selected' : '') + '>Vendor</option>' : '') + '<option value="client"' + (cl ? ' selected' : '') + '>Client sends</option></select><select id="wt-as-' + k + '" data-wzr="1" aria-label="Assigned to"' + (cl ? ' disabled' : '') + '><option value="">' + (cl ? '—' : 'Unassigned') + '</option>' + (cl ? '' : teamOpts(t.assignee, false, wv === 'vendor' ? 'vendor' : 'team')) + '</select>' +
        (cl ? '<span></span>' : '<input id="wt-fee-' + k + '" data-wzr="1" type="number" min="0" value="' + esc(t.fee || '') + '" placeholder="S$" aria-label="Fee for this task">') + (monthly ? '<input id="wt-due-' + k + '" type="number" min="1" max="31" value="' + esc(t.dueDay) + '" placeholder="Day" aria-label="Due day of the month">' : '<span></span>') +
        '<span class="row" style="gap:10px;flex-wrap:nowrap;justify-content:flex-end"><button class="link" data-a="wz-steps" data-k="' + k + '">' + (n ? n + ' steps' : 'Steps') + '</button><button class="iconbtn" data-a="wz-task-del" data-k="' + k + '" aria-label="Remove task">' + I('x', 'sm') + '</button></span></div>' +
        (op ? '<div class="stack" style="gap:6px;padding:4px 0 6px"><textarea id="wt-steps-' + k + '" class="grow" rows="3" placeholder="Client: …&#10;Jo: …&#10;Client approves: …">' + esc(t.steps) + '</textarea>' + tplBar('wt-steps-' + k) + '</div>' : '') + '</div>'; };
    const feeRow = f => { const k = f.key, s = f.svc && f.svc !== '__item' ? wsvc(f.svc) : null;
      return '<div class="wfee"><select id="wf-member-' + k + '" data-wzr="1" aria-label="Team member"><option value="">Team member…</option>' + teamOpts(f.member) + '</select>' +
        (f.svc === '__item' ? '<input id="wf-item-' + k + '" value="' + esc(f.item || '') + '" placeholder="Item, e.g. Photoshoot" aria-label="Item name">' : s && s.billing === 'monthly' ? '<select id="wf-rule-' + k + '" aria-label="When it is paid"><option value="prorata"' + (f.rule !== 'all' ? ' selected' : '') + '>Pro-rata, per task done</option><option value="all"' + (f.rule === 'all' ? ' selected' : '') + '>When all their tasks are done</option></select>' : '<span class="small muted">Paid as the tasks are done</span>') +
        (s ? '<select id="wf-type-' + k + '" data-wzr="1" aria-label="Amount type"><option value="fixed"' + (f.type !== 'pct' ? ' selected' : '') + '>S$</option><option value="pct"' + (f.type === 'pct' ? ' selected' : '') + '>% of price</option></select>' : '<span></span>') +
        (f.type === 'pct' && s ? '<input id="wf-pct-' + k + '" data-wzr="1" type="number" min="0" max="100" value="' + esc(f.pct || '') + '" placeholder="%" aria-label="Percentage">' : '<input id="wf-amount-' + k + '" data-wzr="1" type="number" min="0" value="' + esc(f.amount || '') + '" placeholder="Amount" aria-label="Amount">') +
        '<button class="iconbtn" data-a="wz-fee-del" data-k="' + k + '" aria-label="Remove fee">' + I('x', 'sm') + '</button></div>'; };
    body = lines.map(s => { const pm = M.perMonth(s.id), sf = w.fees.filter(f => f.svc === s.id);
      return '<div class="card stack"><div class="row between" style="align-items:flex-start"><div><h2>' + esc(short(s)) + '</h2><span class="small muted">' + (s.billing === 'monthly' ? 'Every month, ' + w.months + ' months' : 'Once, in ' + mName(wizTemp(), 1)) + '</span>' + (/^p-/.test(s.id) ? '<br><span class="chip" style="margin-top:6px">This project only</span>' : '') + '</div><div class="svcval"><span class="small muted">Client pays</span><b>' + sm(s.price) + (s.billing === 'monthly' ? '<span class="small muted"> / month</span>' : '') + '</b><span class="small ' + (pm > s.price ? 'crit' : 'muted') + '">Team fees ' + sm(pm) + (s.billing === 'monthly' ? ' / month' : '') + '</span></div></div>' +
        '<div class="wthead"><span>Task</span><span>Who does it</span><span>Assigned to</span><span>Fee (S$)</span><span>' + (s.billing === 'monthly' ? 'Due day' : '') + '</span><span></span></div>' + w.tasks.filter(t => t.svc === s.id).map(row).join('') +
        '<div class="row">' + btn(I('plus', 'sm') + 'Add task', 'wz-task-add', { svc: s.id }, 'quiet') + (sf.length ? '' : '<button class="link small" data-a="wz-fee-add" data-svc="' + s.id + '">Or pay someone a ' + (s.billing === 'monthly' ? 'monthly sum' : 'single fee') + ' for this whole service</button>') + '</div>' +
        (sf.length ? '<div class="stack" style="gap:6px"><span class="lab">' + (s.billing === 'monthly' ? 'Monthly sum for the whole service' : 'Fee for the whole service') + '</span>' + sf.map(feeRow).join('') + '<div><button class="link small" data-a="wz-fee-add" data-svc="' + s.id + '">Add another</button></div></div>' : '') + '</div>'; }).join('') +
      '<div class="card stack"><div class="row between"><h2>Other one-off tasks</h2><span class="chip">Not tied to a service</span></div><p class="small muted" style="margin:0">Such as a kick-off call. These go under General and are open straight away.</p>' + (w.tasks.some(t => t.svc === 'general') ? '<div class="wthead"><span>Task</span><span>Who does it</span><span>Assigned to</span><span>Fee (S$)</span><span></span><span></span></div>' : '') + w.tasks.filter(t => t.svc === 'general').map(row).join('') + '<div>' + btn(I('plus', 'sm') + 'Add task', 'wz-task-add', { svc: 'general' }, 'quiet') + '</div></div>' +
      '<div class="card stack"><h2>One-off items</h2><p class="small muted" style="margin:0">Work outside the tasks, such as a photoshoot. Payable straight away.</p>' + w.fees.filter(f => f.svc === '__item').map(feeRow).join('') + '<div>' + btn(I('plus', 'sm') + 'Add item', 'wz-fee-add', { svc: '__item' }, 'quiet') + '</div></div>' +
      '<div class="grid g3">' + ktile('coins', 'g', 'Client pays (' + M.n + ' months)', M.value) + ktile('hourglass', 'o', 'Team fees, same months', M.fees) + ktile('check', 'g', 'Margin', M.margin) + '</div>' +
      '<p class="small muted" style="margin:0">A task fee is paid to the person assigned, once that task is completed; for a monthly service it is paid for each month\'s task. Steps: one per line, starting with Client:, Client reviews:, Client approves:, Team: or a team member\'s name.</p>';
  }
  if (step === 4) {
    const k = wizClient(), lines = w.ids.map(wsvc).filter(Boolean), M = wizMoney(), blocks = issues.filter(x => x[0] === 'block');
    body = '<div class="card stack"><h2>Summary</h2><div class="grid g2 sumgrid"><div><span class="lab">Client</span><b>' + esc(k.company || '—') + '</b><span class="small muted">' + esc(k.contact || '') + (k.email ? ' · ' + esc(k.email) : '') + '</span></div><div><span class="lab">Project</span><b>' + esc(w.name || '—') + '</b><span class="small muted">Quotation ' + esc(w.no) + ' · ' + w.start + ', ' + w.months + ' months</span></div><div><span class="lab">Services</span><b>' + (lines.map(short).join(', ') || '—') + '</b><span class="small muted">' + w.tasks.filter(t => t.title).length + ' tasks set up</span></div><div><span class="lab">Value and team fees (whole contract)</span><b>' + sm(M.value) + ' · ' + sm(M.fees) + '</b><span class="small muted">' + (w.fees.filter(f => f.member).length + w.tasks.filter(t => +t.fee > 0).length) + ' team fees</span></div></div></div>' +
      '<div class="card stack"><h2>' + (issues.length ? 'Worth checking' : 'Everything is covered') + '</h2>' + (issues.length ? issues.map(([lv, t, s]) => '<div class="issue ' + lv + '"><span class="ico-wrap">' + I(lv === 'block' ? 'x' : lv === 'warn' ? 'clock' : 'circle', 'sm') + '</span><span style="flex:1">' + esc(t) + '</span><button class="link" data-a="wz-go" data-s="' + s + '">Fix</button></div>').join('') : '<p class="muted" style="margin:0">Client, services, tasks, assignees and fees are all filled in.</p>') + '</div>' +
      '<div class="card row between"><span class="small muted" style="max-width:560px">' + (blocks.length ? 'Fix the items marked with a cross first.' : '<b>Send</b> puts the proposal in the client\'s portal for them to accept. <b>Save as draft</b> keeps it to yourselves for now. Tasks are created when the proposal is accepted.') + '</span><div class="row">' + btn('Save as draft', 'wz-save', { then: 'draft' }, 'ghost', !!blocks.length) + btn(I('send', 'sm') + 'Send', 'wz-save', { then: 'sent' }, 'bigbtn', !!blocks.length) + '</div></div>';
  }
  return '<div class="crumbs"><button data-a="nav" data-v="clients">Clients</button>' + I('chev', 'sm') + '<b>New project</b></div><div class="row between"><h1>New project</h1>' + btn('Cancel', 'wz-cancel', {}, 'quiet') + '</div>' + stepper + '<div class="stack wizbody">' + body + '</div>' +
    (step < 4 ? '<div class="row between">' + (step > 1 ? btn(I('back', 'sm') + 'Back', 'wz-go', { s: step - 1 }, 'quiet') : '<span></span>') + btn('Next: ' + WSTEPS[step] + ' ' + I('chev', 'sm'), 'wz-go', { s: step + 1 }) + '</div>' : '<div>' + btn(I('back', 'sm') + 'Back', 'wz-go', { s: 3 }, 'quiet') + '</div>');
}

/* ---------- talking to the server ---------- */
let D = null;
function checkFees() {}
const task = id => client().tasks.find(t => t.id === id);
function pickClient(d) { if (d.cid) S.cid = d.cid; }
/* notes written to one person ("Assigned you a fee…") read in the third person for everyone else, e.g. admins */
// a client person's bell shows her own brands' updates and shared ones (Everyone on Tasks or Overview shows all)
const otherBrand = e => { if (S.role !== 'client') return false; const c = cAll().find(z => z.id === e.cid); if (!c) return false; const sel = everyone(c); if (sel === true) return false; const t = e.tid && c.tasks.find(z => z.id === e.tid), b = t ? tB(c, t) : e.svc ? L.svcBrand(c, e.svc) : ''; return !inSel(sel, b); };
const othersMention = e => !!e.priv && /^Mentioned /.test(e.text || '') && e.priv !== ((D && D.me && D.me.id) || S.me);
// one comment, one notification: if it mentioned me, show only the "Mentioned you" line, not the plain comment line too
const dupMention = e => { if (!e.mid || e.priv || !/^(Commented on|Left a team-only comment on) /.test(e.text || '')) return false; const me = (D && D.me && D.me.id) || S.me; return S.feed.some(z => z.mid === e.mid && z.priv === me && /^Mentioned /.test(z.text || '')); };
// lines written to the client ("Please confirm one on your calendar") read from the team's side when a staff member sees them
function forStaff(e) {
  if ((D && D.me && D.me.role === 'client') || !e || !e.text) return e;
  const t = String(e.text), x = t.replace(/\. Please confirm (it|one) on your calendar$/, (m, w) => '. Waiting for the client to confirm ' + w)
    .replace(/ is ready for you to review\b/, ' is ready for the client to review');
  return x === t ? e : Object.assign({}, e, { text: x });
}
function personal(e) {
  e = forStaff(e);
  if (!e.priv || e.priv === ((D && D.me && D.me.id) || S.me)) return e;
  const n = (member(e.priv) || {}).name || 'the team member', t = String(e.text || '');
  const x = t.replace(/^Assigned you /, 'Assigned ' + n + ' ').replace(/^Paid you /, 'Paid ' + n + ' ').replace(/^You have earned (.*?) of your /, n + ' has earned $1 of their ')
    .replace(/no longer on your list/, "no longer on " + n + "'s list").replace(/ is waiting for you\b/, ' is waiting for ' + n).replace(/ tasks are waiting for you\b/, ' tasks are waiting for ' + n).replace(/^Payment details saved$/, n + "'s payment details saved").replace(/^Mentioned you /, 'Mentioned ' + n + ' ');
  return x === t ? e : Object.assign({}, e, { text: x });
}
function adopt(st) {
  D = st;
  // a link from an email (?go=…): remember it through sign-in, then open it once
  const goQ = new URLSearchParams(location.search).get('go'); let go = goQ; try { if (goQ) sessionStorage.setItem('go', goQ); else go = sessionStorage.getItem('go'); } catch (e) {}
  if (D.me && ['admin', 'team', 'client'].includes(D.me.role) && go && !S.goDone) { S.goDone = true; try { sessionStorage.removeItem('go'); history.replaceState(history.state, '', location.pathname); } catch (e) {} setTimeout(() => { openGo(go); render(); }, 0); }
  if (!D.me || !['admin', 'team', 'client'].includes(D.me.role)) return;
  S.brand = D.brand; S.funds = D.funds || { open: {}, tx: [] }; S.team = D.team || []; S.catalogue = D.catalogue || []; S.allClients = D.clients || []; S.clients = S.allClients.filter(c => !c.oneoff); S.allAccounts = D.accounts || []; S.accounts = S.allAccounts.filter(a => !a.oneoff); S.payouts = D.payouts || []; S.fees = D.fees || []; S.feed = (D.feed || []).map(e => personal(e)); S.nextQuote = D.nextQuote || 0; S.invFormat = D.invFormat || ''; S.templates = D.templates || []; S.prepTemplates = D.prepTemplates || []; S.bills = D.bills || []; S.bizexp = D.bizexp || []; S.tiers = D.tiers || []; S.koms = D.koms || []; S.komMsgs = D.komMsgs || {}; S.myBank = D.myBank || null; S.myPay = D.myPay || '';
  cAll().forEach(c => { c.adhoc = c.adhoc || []; c.extra = c.extra || []; c.files = c.files || []; c.tasks.forEach(t => { t.desc = t.desc || ''; t.due = t.due || ''; t.history = t.history || []; t.comments = t.comments || []; t.files = t.files || []; }); });
  if (/signin=failed/.test(location.search)) try { history.replaceState(null, '', location.pathname); } catch (e) {}
  S.role = D.me.role === 'client' ? 'client' : 'admin'; S.me = D.me.id || '';
  if (!cAll().find(c => c.id === S.cid)) S.cid = (D.me.role === 'client' && D.me.cid) || (S.clients[0] || {}).id || '';
  // a refresh reopens the page you were on (a fresh visit starts on My tasks)
  if (!S.init && !go && history.state && history.state.app && S.role !== 'client') NAVK.forEach(k => { if (history.state[k] !== undefined) S[k] = history.state[k]; }); if (!S.init && history.state && history.state.wm && S.cid) { const c0 = cAll().find(x => x.id === S.cid); if (c0) S.wm = currentMonth(c0); }
  if (!S.init && S.view === 'task' && !(cAll().find(c => c.id === S.cid) || { tasks: [] }).tasks.some(t => t.id === S.tid)) S.view = 'mytasks';
  if (!S.init) { S.init = true; S.wsOpen = S.clients.filter(c => c.tasks.some(t => taskOpen(c, t))).map(c => c.id); }
  if (!isAdmin() && ['billing', 'acct', 'catalogue', 'team', 'settings'].includes(S.view)) S.view = 'mytasks';
  if (!client() && ['client', 'ws', 'task'].includes(S.view)) S.view = 'mytasks';
  document.body.classList.toggle('no-upload', !D.uploads); document.body.classList.toggle('no-email', !D.email);
}
async function load() {
  try { const r = await fetch('/api/state', { credentials: 'same-origin' }); const st = await r.json(); if (st.error) throw new Error(st.error); SYNC.version = SYNC.version || st.version; SYNC.sig = sig(st); adopt(st); }
  catch (e) { document.getElementById('app').innerHTML = '<p style="padding:24px">The app could not load. Please refresh the page.</p>'; return; }
  render();
}
async function api(a, p, opts) {
  opts = opts || {}; let res;
  try { const r = await fetch('/api/action', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a, cid: opts.cid || S.cid, p: p || {} }) }); res = await r.json(); }
  catch (e) { toast('Could not reach the server. Check your connection and try again.', true); return null; }
  if (res.error) { toast(res.error, true); return null; }
  SYNC.sig = sig(res.state); SYNC.pending = null; adopt(res.state);
  if (!opts.quiet) toast(opts.msg || (res.logged && res.logged.length ? res.logged[0] : 'Saved.'));
  return res;
}
function gateHtml() {
  const failed = /signin=failed/.test(location.search); let body;
  if (!D.me) body = '<p>Sign in with the Google account your invitation was sent to.</p>' + (failed ? '<p class="pill crit" style="align-self:center">Sign-in did not complete. Please try again.</p>' : '') + (D.googleReady ? '<a class="btn bigbtn" href="/auth/google">Sign in with Google</a>' : '<p class="muted">Google sign-in is being set up. Please check back shortly.</p>') + (D.devLogin ? '<p class="small muted">Local testing: open /auth/dev?email=you@example.com</p>' : '');
  else if (D.me.role === 'pending') body = '<p>You are signed in as <b>' + esc(D.me.email) + '</b>.</p><p>Your proposal is being prepared. We will let you know as soon as it is ready to view here.</p><a class="btn ghost" href="/auth/logout">Sign out</a>';
  else body = '<p>You are signed in as <b>' + esc(D.me.email) + '</b>, but this account is not on the client or team list.</p><p class="muted">Ask your contact to add this email, or sign in with a different Google account.</p><a class="btn ghost" href="/auth/logout">Use a different account</a>';
  return '<div class="gate"><div class="gatelogo">' + logoImg('green', 72) + '</div><div class="card stack" style="text-align:center;align-items:center;gap:14px;padding:30px"><h2>Client Portal</h2>' + body + '</div></div>';
}
function emailPrefCard() {
  return '<div class="card stack" style="max-width:560px"><h2>Email updates</h2><label class="opt ' + (D.emailOn ? 'on' : '') + '"><input type="checkbox" data-epref="1"' + (D.emailOn ? ' checked' : '') + '><span><b>Email me when something needs me</b><br><span class="small muted">Proposals, invoices, work ready for your review or approval, and comments from the team. Sent to ' + esc(D.me.email) + '.</span></span></label></div>';
}
function meMenu() {
  return '<div class="menu" style="width:270px"><div style="padding:8px 10px 10px"><b>' + esc(D.me.name || '') + '</b><br><span class="small muted">' + esc(D.me.email) + '</span><br><span class="small muted">' + (S.role === 'client' ? 'Client' : isAdmin() ? 'Admin' : 'Gioia team') + '</span></div>' + (S.role !== 'client' ? '<label class="mi" style="cursor:pointer"><input type="checkbox" data-epref="1"' + (D.emailOn ? ' checked' : '') + ' style="width:auto"><span>Email me about my work</span></label>' : '') + (tourKind() ? '<button class="mi" data-a="tour-start">' + I('help') + '<span>Show me around</span></button>' : '') + '<button class="mi" data-a="a2hs-open">' + I('download') + '<span>Add to home screen</span></button>' + '<button class="mi" data-a="photo-open">' + I('user') + '<span>Profile photo</span></button><button class="mi" data-a="help-open">' + I('help') + '<span>Help</span></button>' + '<a class="mi" href="/auth/logout">' + I('out') + '<span>Sign out</span></a></div>';
}

/* ---------- actions ---------- */
async function saveQuote(then, msg) {
  syncQuoteNew(); const d = S.drawer;
  const r = await api('q-save', { cid: d.id, aid: d.aid, name: d.name, no: d.no, welcome: d.welcome || '', override: d.override, client: { company: d.company || '', contact: d.contact || '', email: d.email || '', website: d.website || '' }, q: d.q, then }, { msg });
  if (!r) return; S.drawer = null; S.cid = r.out.cid; S.view = 'client'; S.ctab = then === 'accept' ? 'invoices' : 'quote';
}
const ACT = {
  noop() { toast('Not available yet.'); },
  print() { window.print(); return 'skip'; },
  nav(d) { S.view = d.v; S.menu = null; S.moreOpen = false; S.q = ''; if (d.v === 'billing') { S.asub = ''; S.afc = ''; } },
  menu(d) { S.menu = S.menu === d.m ? null : d.m; },
  'bell-only'() { S.bellUnread = !S.bellUnread; S.menu = 'bell'; },
  'seen-all'() { return api('seen', {}, { quiet: true }); },
  'note-open'(d) { S.menu = null; const e = (S.bellList || [])[+d.i] || { cid: d.cid, text: '' }, k = feedKey(e); noteGo(e); if (D && unreadFor(e)) { D.read = [k, ...(D.read || [])]; return api('seen-one', { k }, { quiet: true }); } },
  'open-client'(d) { S.cid = d.id; S.view = 'client'; S.ctab = 'overview'; S.q = ''; },
  'open-client-tab'(d) { S.cid = d.id; S.view = 'client'; S.ctab = d.t; S.q = ''; },
  async 't-appr'(d) { await api('t-approve-set', { id: d.id, on: d.on === '1' }); },
  'a2hs-dev'(d) { S.a2hs = d.id; },
  'a2hs-open'() { S.menu = null; S.moreOpen = false; S.modal = { kind: 'a2hs' }; },
  'tb-more'() { S.moreOpen = !S.moreOpen; },
  async 'trash-backup'() {
    toast('Checking last night\'s backup…');
    const r = await fetch('/api/recover-from-backup', { method: 'POST' }).then(r => r.json()).catch(() => ({ error: 'Could not reach the server.' }));
    if (r.error) return toast(r.error);
    await load(); S.focus = 'trash'; render();
    toast(r.found.length ? r.found.length + ' task' + (r.found.length > 1 ? 's' : '') + ' found in the ' + r.day + ' backup. Tap Recover to bring ' + (r.found.length > 1 ? 'them' : 'it') + ' back.' : 'Nothing deleted since the ' + r.day + ' backup was found in it.');
  },
  async 't-restore'(d) { await api('t-restore', { id: d.id }, { msg: 'Task recovered.' }); },
  'tl-all'(d) { S.tlAll = Object.assign({}, S.tlAll, { [d.id]: !(S.tlAll || {})[d.id] }); },
  'open-ws'(d) { pickClient(d); S.ws = d.id; S.wm = +d.m || 1; S.q = ''; if (S.role === 'client') { S.ptab = 'tasks'; S.pws = d.id; S.ptg = ''; S.pwm = +d.m || 0; } else S.view = 'ws'; },
  'pwm'(d) { S.pwm = +d.m; S.ptg = ''; },
  ctab(d) { S.ctab = d.t; }, ptab(d) { S.ptab = d.t; S.moreOpen = false; if (d.t === 'tasks' && S.role === 'client') { const c = client(), open = c ? c.tasks.filter(t => canSee(c, t)) : []; S.ptg = open.some(t => tGroup(t) === 'client') ? 'client' : open.some(t => tGroup(t) === 'awaiting') ? 'awaiting' : ''; } }, qtab(d) { S.qtab = d.t; }, ifilter(d) { S.ifilter = d.f; },
  ws(d) { S.ws = d.id; }, wm(d) { S.wm = +d.m; }, mode(d) { S.mode = d.m; },
  task(d) { S.editSteps = null; pickClient(d); S.back = { view: S.view, ptab: S.ptab }; S.tid = d.id; S.confirm = null; S.q = ''; if (staff()) S.view = 'task'; else S.ptab = 'task'; const mn = document.querySelector('.main'); if (mn) mn.scrollTop = 0; window.scrollTo(0, 0); },
  'task-back'() { const b = S.back || {}; S.confirm = null; if (staff()) S.view = b.view && b.view !== 'task' ? b.view : 'mytasks'; else S.ptab = b.ptab && b.ptab !== 'task' ? b.ptab : 'tasks'; },
  'mt-mode'(d) { S.mtMode = d.m; S.mtg = ''; try { localStorage.setItem('mtMode', d.m); } catch (e) {} },
  'mt-fold'(d) { const k = d.k, cur = S.mtOpen && k in S.mtOpen ? S.mtOpen[k] : !!(S.mtDef || {})[k]; S.mtOpen = Object.assign({}, S.mtOpen, { [k]: !cur }); },
  'mt-more'(d) { S.mtMore = Object.assign({}, S.mtMore, { [d.k]: true }); },
  'mt-scope'(d) { S.mtScope = d.s; if (d.s === 'me') S.mtWho = ''; }, 'mt-group'(d) { S.mtg = S.mtg === d.g ? '' : d.g; }, 'mt-filters'() { S.mtFilters = !S.mtFilters; }, 'mt-clear'() { S.mtClient = ''; S.mtg = ''; S.mtWho = ''; },
  'p-group'(d) { S.ptg = S.ptg === d.g ? '' : d.g; },
  'ws-toggle'(d) { S.wsOpen = S.wsOpen.includes(d.id) ? S.wsOpen.filter(x => x !== d.id) : [...S.wsOpen, d.id]; },
  'ws-all'(d) { S.wsOpen = d.v === '1' ? S.clients.map(c => c.id) : []; },
  'bill-toggle'(d) { S.billOpen = S.billOpen.includes(d.id) ? S.billOpen.filter(x => x !== d.id) : [...S.billOpen, d.id]; },
  'bill-all'(d) { S.billOpen = d.v === '1' ? S.clients.map(c => c.id) : []; },
  fold(d) { S.fOpen = S.fOpen.includes(d.k) ? S.fOpen.filter(x => x !== d.k) : [...S.fOpen, d.k]; },
  'fold-all'(d) { const c = cAll().find(x => x.id === d.cid), keys = folderNames(c).map(f => c.id + '|' + f); S.fOpen = d.v === '1' ? [...new Set([...S.fOpen, ...keys])] : S.fOpen.filter(k => !keys.includes(k)); },
  'files-toggle'(d) { const k = 'f:' + d.id; S.wsOpen = S.wsOpen.includes(k) ? S.wsOpen.filter(x => x !== k) : [...S.wsOpen, k]; },
  close() { S.drawer = null; }, 'close-modal'() { S.modal = null; },
  doc(d) { S.modal = { kind: 'doc', type: d.type, m: d.type === 'adhoc' ? d.id : (+d.m || 1), cid: d.cid || S.cid }; },
  'task-new'(d) { const c = cAll().find(x => x.id === (d.cid || S.cid)) || S.clients[0]; if (!c) { toast('Add a client first.'); return; } S.drawer = { kind: 'newtask', cid: c.id, svc: d.svc || '', m: +d.m || currentMonth(c) }; },
  async 'task-create'() {
    syncNewTask(); const d = S.drawer, title = (d.title || '').trim(); if (!d.svc) { toast('Choose the deliverable.'); return; } if (!title) { toast('Give the task a name.'); return; }
    const r = await api('task-create', { svc: d.svc, m: +d.m || 1, title, desc: d.desc, owner: val('nt-owner') === 'client' ? 'client' : 'gioia', assignee: val('nt-as'), due: d.due, approve: document.getElementById('nt-appr').checked, steps: d.steps }, { cid: d.cid });
    if (r) { S.drawer = null; S.cid = d.cid; }
  },
  'steps-edit'(d) { S.editSteps = d.id; },
  'steps-cancel'() { S.editSteps = null; },
  async 't-steps-save'(d) { const r = await api('t-steps-set', { id: d.id, steps: val('dr-steps') }); if (r) S.editSteps = null; },
  't-step'(d) { return api('t-step', { id: d.id, text: val('cm-text') }); },
  't-step-undo'(d) { S.modal = { kind: 'undo', id: d.id, cid: (client() || {}).id }; },
  async 'undo-go'() { const why = val('un-why').trim(); if (!why) { toast('Please give a reason for undoing this step.'); const el = document.getElementById('un-why'); if (el) el.focus(); return 'skip'; } const M = S.modal, r = await api('t-step-undo', { id: M.id, reason: why }, { cid: M.cid, msg: 'Step undone. It is back where it was.' }); if (r) S.modal = null; },
  'stage-next'(d) { const t = task(d.id); return api('t-stage-set', { id: d.id, stage: t.stage + 1, behalf: true }); },
  'svc-steps'(d) { syncSvc(); const x = S.drawer.draft; x.open = x.open || []; if (!x.open.includes(+d.i)) x.open.push(+d.i); },
  'imp-preview'() { const plan = readPlan(); if (!plan) return; S.imp.plan = plan; return api('import-preview', { plan }, { quiet: true }).then(r => { if (r) S.imp.preview = r.out; }); },
  'imp-clear'() { S.imp.preview = null; },
  'imp-reset'() { S.imp = { text: '', preview: null }; },
  async 'imp-create'() { const r = await api('import-create', { plan: S.imp.plan }, { msg: 'Project created.' }); if (r && r.out) { S.cid = r.out.cid; S.imp = { text: '', preview: null }; S.view = 'client'; S.ctab = 'overview'; } },
  async 'imp-copy'() { const t = setupText(); try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into your chat with Claude, then add the project details.'); } catch (e) { S.modal = { kind: 'setup', text: t }; } },
  't-submit'(d) { return api('t-submit', { id: d.id }); },
  't-done'(d) { return api('t-done', { id: d.id }); },
  't-sent'(d) { return api('t-sent', { id: d.id }); },
  async 't-approve'(d) { const onPage = S.ptab === 'task'; const r = await api('t-approve', { id: d.id, text: val('cm-text') }); if (r && onPage) S.confirm = d.id; },
  't-comment'(d) { const x = val('cm-text'), int = document.getElementById('cm-internal'), c = client(); if (!x) { toast('Write a comment first.'); return; }
    const ment = c ? mentionables(c, !!(int && int.checked)).filter(m => x.includes('@' + m.name)).map(m => m.key) : [];
    return api('t-comment', { id: d.id, text: x, internal: !!(int && int.checked), mentions: ment }, { msg: (int && int.checked ? 'Team-only comment posted. The client can\'t see it.' : 'Comment posted.') + (ment.length ? ' ' + ment.length + (ment.length === 1 ? ' person' : ' people') + ' notified.' : '') }); },
  'cm-more'(d) { S.cmOpen = S.cmOpen || []; S.cmOpen = S.cmOpen.includes(d.c) ? S.cmOpen.filter(z => z !== d.c) : [...S.cmOpen, d.c]; },
  async 'q-accept-go'(d) { const ag = document.getElementById('qx-agree'), p = { decision: 'accept', agree: !!(ag && ag.checked), name: val('qx-name') }; const r = d.rid ? await api('rn-respond', Object.assign(p, { id: d.rid }), { msg: 'Thank you. Your renewal is accepted.' }) : await api('q-respond', p, { msg: 'Thank you. Your proposal is accepted.' }); if (r) window.scrollTo(0, 0); },
  'q-decline-open'(d) { S.modal = { kind: 'qdecline', rid: d.rid || '' }; },
  async 'q-decline-go'() { const rid = S.modal.rid, r = await api(rid ? 'rn-respond' : 'q-respond', { id: rid, decision: 'decline', text: val('qx-reason') }, { msg: 'Thank you for letting us know.' }); if (r) S.modal = null; },
  'q-changes-open'(d) { S.modal = { kind: 'qchanges', rid: d.rid || '' }; },
  async 'q-changes-go'() { const t = val('qx-changes'); if (!t) { toast('Tell us what you would like changed.'); return; } const rid = S.modal.rid, r = await api(rid ? 'rn-respond' : 'q-respond', { id: rid, decision: 'changes', text: t }, { msg: 'Thank you. We will send you an updated proposal.' }); if (r) S.modal = null; },
  'noop-terms'() { S.openTerms = true; setTimeout(() => { const el = document.getElementById('terms'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 50); },
  'cm-del'(d) { S.modal = { kind: 'cmdel', id: d.id, c: d.c }; },
  async 'cm-del-go'() { const r = await api('t-comment-del', { id: S.modal.id, cid: S.modal.c }, { msg: 'Comment deleted.' }); if (r) S.modal = null; },
  'note-add'(d) { const x = val('nn-text'); if (!x) { toast('Write the note first.'); return; } return api('note-add', { aid: d.aid, text: x }, { msg: 'Note added.' }); },
  'note-edit'(d) { S.noteEdit = d.id; },
  'note-cancel'() { S.noteEdit = null; },
  async 'note-save'(d) { const r = await api('note-edit', { aid: d.aid, id: d.id, text: val('ne-text') }, { msg: 'Note saved.' }); if (r) S.noteEdit = null; },
  'note-del'(d) { return api('note-edit', { aid: d.aid, id: d.id, remove: true }, { msg: 'Note deleted.' }); },
  async 'invite-open'(d) { const c = cAll().find(x => x.id === d.cid), t = inviteText(c, d.email); S.modal = { kind: 'invite', text: t }; try { await navigator.clipboard.writeText(t); S.modal.copied = true; } catch (e) {} },
  't-changes'(d) { const x = val('cm-text'); if (!x) { toast('Write what you would like changed in the comment box first.'); return; } return api('t-changes', { id: d.id, text: x }); },
  'pick-file'(d) { if (!D.uploads) { toast('File uploads arrive with the Google Drive connection. For now, add a link.'); return 'skip'; } const el = document.getElementById('up-' + d.key); if (el) el.click(); return 'skip'; },
  'link-open'(d) { S.modal = { kind: 'link', key: d.key, svc: S.ws }; },
  async 'link-add'() { let url = val('ln-url').trim(); if (url && !/^https?:\/\//i.test(url) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) url = 'https://' + url; if (!/^https?:\/\/\S+$/.test(url)) { toast('Paste the full link, for example https://…'); return; } const r = await api('f-link', { key: S.modal.key, svc: S.modal.svc, url, name: val('ln-name') }); if (r) S.modal = null; },
  'save-details'() { const p = { company: val('d-company'), contact: val('d-contact'), phone: val('d-phone'), website: val('d-website'), email: val('d-email') }; if (document.getElementById('d-project')) p.project = val('d-project'); return api('save-details', p); },
  'arch-toggle'() { S.showArchived = !S.showArchived; },
  'pl-cash'() { const p = S.pl = S.pl || {}, x = p.all = p.all || {}; x.b = x.b === 'cash' ? 'work' : 'cash'; },
  'pl-per'(d) { const p = S.pl = S.pl || {}; (p.all = p.all || {}).p = d.p; },
  'acct-open'(d) { S.cid = d.id; S.view = 'billing'; S.asub = 'project'; },
  asub(d) { if (d.s === 'export') return ACT['acc-xlsx'](); S.asub = d.s; S.afc = d.cid || ''; S.menu = null; if (d.s === 'project' && d.cid) S.cid = d.cid; },
  acat(d) { S.afc = d.cid || (S.asub === 'project' ? '' : S.afc || ''); if (!d.cid && S.asub === 'costs') S.afc = ''; S.asub = 'costcat'; S.acat = d.c; },
  'ap-mode'(d) { const p = aPer(); if (d.m === 'all') S.pfull = true; else { S.pfull = false; p.mode = d.m; if (d.m === 'y' && !p.y) p.y = p.m.slice(0, 4); } },
  'inc-toggle'(d) { S.incOpen = S.incOpen || []; S.incOpen = S.incOpen.includes(d.id) ? S.incOpen.filter(x => x !== d.id) : [...S.incOpen, d.id]; },
  htab(d) { S.htab = d.t; },
  'dv-month'(d) { S.dm = +d.m; S.dmc = d.cid; },
  'parts-open'(d) { S.modal = { kind: 'parts', cid: d.cid, m: d.m, id: d.id }; },
  async 'pay-undo'(d) { const r = await api('pay-undo', { m: d.m, id: d.id, part: d.part }, { cid: d.cid, msg: 'Payment taken back.' }); if (r) S.modal = null; },
  'ac-open'(d) { const o = S.acShut || []; S.acShut = o.includes(d.id) ? o.filter(x => x !== d.id) : [...o, d.id]; },
  'ap-open'(d) { const o = S.apOpen || []; S.apOpen = o.includes(d.id) ? o.filter(x => x !== d.id) : [...o, d.id]; },
  'bexp-new'() { S.modal = { kind: 'exp', biz: true }; },
  'f-acct'(d) { S.fAcct = d.k || ''; },
  'f-clear'() { S.fq = ''; S.fFrom = ''; S.fTo = ''; },
  'f-pass'(d) { const z = fundOwed().find(q => q.a.id === d.id); if (!z) return 'skip'; S.modal = { kind: 'fundtx', fk: 'xfer', inv: z.a.id, v: { 'ft-date': fToday(), 'ft-acct': 'gioia', 'ft-to': z.a.quick.fund, 'ft-amt': String(z.owed), 'ft-desc': 'Passing on invoice ' + z.a.no + ' (' + (z.a.quick.to.company || '') + ')' } }; },
  'f-new'(d) { S.modal = d.kind === 'exp' ? { kind: 'exp', biz: true, fromFunds: true } : { kind: 'fundtx', fk: d.kind }; },
  'f-view'(d) { S.modal = { kind: 'fundview', k: d.kind, id: d.id }; },
  'f-edit'(d) { S.modal = d.kind === 'exp' ? { kind: 'exp', biz: true, id: d.id, fromFunds: true } : { kind: 'fundtx', fk: d.kind, id: d.id }; },
  'f-open'(d) { S.modal = { kind: 'fundopen', k: d.k }; },
  async 'f-open-save'(d) { const r = await api('fund-open', { acct: d.k, amount: val('fo-amt'), date: val('fo-date') }, { cid: '', msg: 'Opening balance saved.' }); if (r) S.modal = null; },
  'f-rmfile'(d) { fSync(); const M = S.modal; if (M && M.files) M.files.splice(Number(d.i), 1); },
  async 'f-save'() { const M = S.modal; if (M.up) { toast('Wait for the upload to finish.'); return; } fSync();
    const r = await api('fund-save', { id: M.id || '', kind: M.fk, acct: val('ft-acct'), to: val('ft-to'), date: val('ft-date'), amount: val('ft-amt'), desc: val('ft-desc'), from: M.fk === 'xfer' ? '' : val('ft-from'), category: val('ft-cat'), note: val('ft-note'), files: M.files || [], inv: M.inv || (M.id ? (((S.funds || {}).tx || []).find(t => t.id === M.id) || {}).inv || '' : '') }, { cid: '', msg: M.fk === 'xfer' ? (M.id ? 'Transfer saved.' : 'Transfer recorded.') : M.id ? 'Income saved.' : 'Income added.' }); if (r) S.modal = null; },
  async 'f-del'(d) { if (!confirm('Delete this record? Both balances it touched will update.')) return 'skip'; const r = await api('fund-del', { id: d.id }, { cid: '', msg: 'Deleted.' }); if (r) S.modal = null; },
  'f-export'() { S.modal = { kind: 'fundexp' }; },
  'f-export-go'() { const a = val('fx-acct'), from = val('fx-from'), to = val('fx-to'); if (!from || !to || from > to) { toast('Choose a date range.'); return 'skip'; }
    const b = fundWorkbook(a, from, to), u = URL.createObjectURL(b), el = document.createElement('a'); el.href = u; el.download = 'Funds ' + (a ? fName(a) : 'all accounts') + ' ' + from + ' to ' + to + '.xlsx'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); S.modal = null; toast('Exported.'); },
  'bexp-edit'(d) { S.modal = { kind: 'exp', biz: true, id: d.id }; },
  async 'bexp-del'(d) { const r = await api('bexp-del', { id: d.id }, { msg: 'Expense removed.' }); if (r) S.modal = null; },
  async 'q-unlock'(d) { await api('q-unlock', { all: d.v === '1' }, { msg: d.v === '1' ? 'All committed months are open once the first payment is in.' : 'Months open as each invoice is paid.' }); },
  async 't-pub'(d) { await api('t-published', { id: d.id, undo: !!d.undo }, { cid: d.cid || S.cid, msg: d.undo ? 'Marked as not published yet.' : 'Marked as published.' }); },
  'cal-pick'(d) { if (S.role === 'client') S.calP = d.v; else S.calC = d.v; S.menu = null; },
  'ad-open'() { S.adOpen = true; },
  'ad-m'(d) { S.adM = ymShift(S.adM, +d.n); S.adF = null; S.adSg = ''; S.adSpentDraft = ''; S.adWho = undefined; S.adDates = null; },
  'adf-add'() { adfSync().lines.push({ name: AD_PLATFORMS[Math.min(S.adF.lines.length, AD_PLATFORMS.length - 1)], amount: '' }); },
  'adf-del'(d) { adfSync().lines.splice(+d.i, 1); },
  'adf-gst'(d) { adfSync().gst = d.g; },
  async 'ad-bill'() { const M = adfSync(); const r = await api('ads-bill', { ym: S.adM, lines: M.lines.map(l => ({ name: l.name, amount: l.amount })), gst: M.gst, rate: 9, date: M.date, due: M.due }, { msg: 'Ad spend invoice created. It is in the invoice list.' }); if (r) S.adF = null; },
  async 'ad-undo'() { if (!confirm('Remove this ad spend invoice?')) return 'skip'; await api('ads-undo', { ym: S.adM }, { msg: 'Invoice removed.' }); },
  'ad-dates-open'() { const X = adsMonth(client(), S.adM); S.adDates = X.a && X.a.id; },
  'ad-dates-cancel'() { S.adDates = null; },
  async 'ad-dates-save'() { const r = await api('ads-dates', { ym: S.adM, date: val('add-date'), due: val('add-due') }, { msg: 'Dates saved.' }); if (r) S.adDates = null; },
  'ad-sg'(d) { S.adSg = d.g; const v = document.getElementById('ads-spent'), w = document.getElementById('ads-who'); S.adSpentDraft = v ? v.value : ''; if (w) S.adWho = w.value; },
  async 'ad-actual'() { return api('ads-actual', { ym: S.adM, amount: val('ada-amt'), results: val('ada-res') }, { msg: val('ada-amt') ? 'Actual ad spend saved.' : 'Cleared.' }); },
  async 'ad-spent'() { const r = await api('ads-spent', { ym: S.adM, spent: val('ads-spent'), gst: adSg(adsMonth(client(), S.adM)), holder: val('ads-who') }, { msg: val('ads-who') ? 'Saved. The claim is in their Fees & payouts.' : 'Saved.' }); if (r) { S.adSpentDraft = ''; S.adWho = undefined; S.adSg = ''; } },
  'inote-open'(d) { const c = cAll().find(x => x.id === d.cid), src = d.id ? adhocOf(c, d.id) : inv(c, +d.m); S.menu = null; S.modal = { kind: 'inote', cid: d.cid, id: d.id || '', m: d.m || '', no: src.no, note: src.note || '' }; },
  async 'inote-save'() { const M = S.modal; const r = await api('inv-note', { id: M.id, m: M.m, note: val('in-note') }, { cid: M.cid, msg: 'Invoice note saved.' }); if (r) S.modal = null; },
  'cal-m'(d) { S.calM = +d.n ? calShift(calMonth(), +d.n) : TODAY.slice(0, 7); },
  'cal-mode'(d) { S.calMode = d.m; },
  'ev-new'(d) { if (S.role === 'client') return 'skip'; const f = S.calC || '', ok = S.clients.filter(c => c.hasVisits && (!f || (f.startsWith('p:') ? c.id === f.slice(2) : c.aid === f.slice(2)))); if (!ok.length) { toast('No project has a service with visits. Tick "Includes visits" on the service in the Service catalogue.'); return 'skip'; } const cid = d.cid || (ok.some(c => c.id === S.cid) && S.view === 'client' && S.cid) || ok[0].id; S.modal = { kind: 'ev', cid, fixed: !!d.cid, date: d.date || '', status: 'proposed' }; },
  'ev-open'(d) { S.modal = { kind: 'ev', cid: d.cid, id: d.id, fixed: true }; },
  'ev-counter-open'(d) { S.modal = { kind: 'evc', cid: d.cid, id: d.id }; },
  async 'ev-counter'() { const M = S.modal, o = document.getElementById('evc-o'), slots = [0, 1, 2].flatMap(i => { const d = val('evc-d' + i), ts = [0, 1, 2].map(j => val('evc-t' + i + j)).filter(Boolean); return d || ts.length ? (ts.length ? ts : ['']).map(t => ({ date: d, time: t })) : []; }), r = await api('ev-counter', { id: M.id, slots, outlet: o ? o.value : undefined, note: val('evc-n') }, { cid: M.cid, msg: 'Sent. Gioia will confirm the time with the KOM.' }); if (r) S.modal = null; },
  'ev-st'(d) { evSync(); S.modal.status = d.s; if (d.s === 'confirmed' || d.s === 'done') S.modal.slots = S.modal.slots.slice(0, 1); },
  'ev-slot-add'() { evSync(); S.modal.slots.push({ date: '', time: '' }); },
  'ev-slot-same'(d) { evSync(); const sl = S.modal.slots, i = +d.i, z = sl[i]; if (!z) return; let j = i; while (j + 1 < sl.length && sl[j + 1].date === z.date) j++; sl.splice(j + 1, 0, { date: z.date, time: '', outlet: z.outlet }); },
  'ev-slot-del'(d) { evSync(); S.modal.slots.splice(+d.i, 1); },
  async 'ev-save'() { const M = evSync(), c = cAll().find(x => x.id === M.cid), e = M.id && c ? (c.events || []).find(z => z.id === M.id) : null, st = M.status || (e ? (e.status === 'counter' ? 'proposed' : ['proposed', 'asking', 'done'].includes(e.status) ? e.status : 'confirmed') : 'confirmed'), prop = st === 'proposed';
    const kmode = komOn(c) && (komPicked(c).length > 0 || !!(e && e.kid));
    if (kmode && !M.kid && !(e && e.kid)) { toast('Choose the KOM.'); return; }
    if (st === 'asking' && komOn(c) && !M.month && !(e && e.month)) M.month = TODAY.slice(0, 7);
    let over = false; { const kid = kmode ? M.kid || (e && e.kid) || '' : '', svc = M.svc || (e && e.svc) || '', was = e && ['confirmed', 'done'].includes(e.status) && e.kid === kid && e.svc === svc;
      if (kmode && ['confirmed', 'done'].includes(st) && !was) { const v = kVisitInfo(c, kid, svc, e ? [e.id].concat(e.gid ? [e.gid] : []) : []); if (v && v.over) { if (!overOk(c, kid, svc, e ? [e.id] : [])) return 'skip'; over = true; } } }
    const r = await api('ev-save', { id: M.id || '', kid: kmode ? M.kid || (e && e.kid) || '' : '', svc: M.svc || (e && e.svc) || '', month: M.month || (e && e.month) || '', film: M.film !== undefined ? M.film : !(e && e.film === false), treatment: M.treatment || '', end: M.end || '', kom: M.kom, outlet: M.outlet, attendee: M.att, manager: M.manager || '', mgrFee: M.mfee, komFee: M.kfee, note: M.note, status: st, over, slots: M.slots.filter(z => z.date) }, { cid: M.cid, msg: st === 'asking' ? 'Visit started. Send her a WhatsApp to ask for her times.' : M.id && !(e && e.status === 'asking') ? 'Visit saved.' : prop ? 'Times sent to the client to confirm.' : 'Visit added to the calendar.' }); if (r) S.modal = null; },
  async 'ev-confirm'(d) { const c = cAll().find(z => z.id === (d.cid || S.cid)) || client(), e = ((c && c.events) || []).find(z => z.id === d.id);
    if (e && !d.go && (e.either || (S.role === 'client' && e.kid))) { S.modal = { kind: 'evbrand', id: d.id, cid: c.id }; return; }
    const tr = document.getElementById('evc-treat'), osvc = d.svc || (e && e.svc) || '', ov = e && e.kid && S.role !== 'client' ? kVisitInfo(c, e.kid, osvc, [e.id].concat(e.gid ? [e.gid] : [])) : null;
    if (ov && ov.over && !overOk(c, e.kid, osvc, [e.id].concat(e.gid ? [e.gid] : []))) return 'skip';
    const r = await api('ev-confirm', { id: d.id, svc: d.svc || '', treatment: tr ? tr.value : '', over: !!(ov && ov.over) }, { cid: d.cid, msg: d.svc ? 'Visit confirmed for ' + brandOf(c, d.svc) + '. It is on the calendar.' : 'Visit confirmed. It is on the calendar.' }); if (r) S.modal = null;
    // other times still offered to the same KOM for the same brand, from a separate proposal: offer to clear them
    if (r && e && e.kid && S.role !== 'client') { const c2 = cAll().find(z => z.id === c.id) || c, svc = d.svc || e.svc || '', left = (c2.events || []).filter(z => z.kid === e.kid && ['proposed', 'counter'].includes(z.status) && (!z.svc || !svc || z.svc === svc));
      if (left.length && confirm((e.kom || 'This KOM') + ' still has ' + left.length + ' other proposed time' + (left.length === 1 ? '' : 's') + (svc && kBrands(c2).length > 1 ? ' for ' + brandOf(c2, svc) : '') + ': ' + left.map(z => dshort(z.date) + (z.time ? ' ' + hm(z.time) : '')).join(', ') + '. Remove ' + (left.length === 1 ? 'it' : 'them') + ' from the calendar?')) { for (const z of left) await api('ev-del', { id: z.id }, { cid: c2.id, quiet: true }); toast('Removed ' + left.length + ' proposed time' + (left.length === 1 ? '' : 's') + '.'); } } },
  async 'ev-del'(d) { const r = await api('ev-del', { id: d.id }, { cid: d.cid, msg: 'Visit removed.' }); if (r) S.modal = null; },
  async 'cal-sub'(d) { S.modal = { kind: 'calsub', tok: d.renew ? '' : (S.modal && S.modal.tok) || '' }; render(); const r = await api('cal-link', { renew: !!d.renew }, { quiet: true }); if (r && r.out && S.modal && S.modal.kind === 'calsub') S.modal.tok = r.out.tok; if (d.renew) toast('New link made. The old one no longer works.'); },
  'cal-copy'() { const i = document.getElementById('cs-url'); if (i) { i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) { document.execCommand('copy'); } toast('Link copied.'); } return 'skip'; },
  'exp-new2'() { S.modal = { kind: 'exp', cid: S.afc || '', pick: !S.afc }; },
  'exp-edit2'(d) { S.modal = { kind: 'exp', cid: d.cid, id: d.id }; },
  'acc-xlsx'() { const w = financeWorkbook(), u = URL.createObjectURL(w.blob), a = document.createElement('a'); a.href = u; a.download = 'Gioia accounts ' + w.name + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast('Exported the accounts for ' + w.name + '. Send the file to your finance team.'); return 'skip'; },
  atab(d) { S.atab = d.t; },
  'ap-all'() { S.apper = { cid: S.cid, mode: 'all', k: '' }; },
  'exp-sel'(d) { S.expSel = d.id; },
  'exp-new'() { S.modal = { kind: 'exp', cid: S.cid }; },
  'exp-edit'(d) { S.modal = { kind: 'exp', cid: S.cid, id: d.id }; },
  'exp-dropfile'() { S.modal.drop = true; },
  async 'exp-del'(d) { const r = await api('exp-del', { id: d.id }, { msg: 'Expense removed.' }); if (r) { S.modal = null; S.expSel = ''; } },
  async 'exp-save'() {
    const M = S.modal; if (M.pick) M.cid = val('ex-cid'); if (M.cid === '_biz') { M.biz = true; M.cid = ''; }
    if (M.biz) { if (M.up) { toast('Wait for the upload to finish.'); return; } fSync(); const r = await api('bexp-save', { id: M.id || '', fund: val('ex-fund') || 'gioia', name: val('ex-name'), payee: val('ex-payee'), amount: val('ex-amt'), date: val('ex-date'), category: val('ex-cat'), ...payerVal(), note: val('ex-note'), files: M.files || [] }, { msg: M.id ? 'Expense saved.' : 'Expense added.' }); if (r) S.modal = null; return; } const fi = document.getElementById('ex-file'), f = fi && fi.files[0], p = { id: M.id || '', name: val('ex-name'), amount: val('ex-amt'), date: val('ex-date'), category: val('ex-cat'), ...payerVal(), note: val('ex-note'), dropFile: !!M.drop };
    if (f) { if (f.size > 25 * 1024 * 1024) { toast('That receipt is over 25 MB.'); return; } try { const r = await fetch('/api/receipt-upload?cid=' + encodeURIComponent(M.cid) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f }), j = await r.json(); if (j.error) { toast(j.error); return; } p.file = j.fileId; p.fileName = f.name; } catch (er) { toast('The receipt did not upload. Check your connection and try again.'); return; } }
    const r = await api('exp-save', p, { msg: M.id ? 'Expense saved.' : 'Expense added.', cid: M.cid }); if (r) { S.modal = null; if (!M.id) { const c = cAll().find(x => x.id === M.cid), last = c && (c.expenses || []).slice(-1)[0]; if (last) S.expSel = last.id; } }
  },
  apv(d) { S.apv = d.v; },
  'acct-archive'(d) { return api('acct-archive', { aid: d.aid, archived: d.v === '1' }, { msg: d.v === '1' ? 'Client archived. Find them with "Show archived" on the Clients page.' : 'Client restored.' }); },
  'del-acct-open'(d) { S.modal = { kind: 'delacct', aid: d.aid }; },
  async 'del-acct'() { const r = await api('acct-delete', { aid: S.modal.aid, confirm: val('da-name') }, { msg: 'Client deleted.' }); if (r) { S.modal = null; S.view = 'clients'; } },
  'q-del-open'(d) { S.modal = { kind: 'qdel', cid: d.cid }; },
  async 'q-del'() { const r = await api('q-delete', {}, { cid: S.modal.cid, msg: 'Draft quotation deleted.' }); if (r) { S.modal = null; S.view = 'clients'; } },
  'q-cancel-open'(d) { S.modal = { kind: 'qcancel', cid: d.cid }; },
  async 'q-cancel'() { const r = await api('q-cancel', { note: val('qc-note') }, { cid: S.modal.cid }); if (r) S.modal = null; },
  'num-open'(d) { S.modal = { kind: 'num', k: d.k, cid: d.cid, m: +d.m || 0, id: d.id || '' }; },
  async 'num-save'() { const M = S.modal, o = document.getElementById('nm-over'); const r = await api(M.k === 'q' ? 'q-number' : 'i-number', { no: val('nm-no'), override: !!(o && o.checked), m: M.m, id: M.id }, { cid: M.cid, msg: 'Number changed.' }); if (r) S.modal = null; },
  'prep-start'(d) { return api('prep-start', {}, { cid: d.cid || S.cid }); },
  'vc-open'(d) { S.modal = { kind: 'vc', id: d.id }; },
  'wz-new'(d) { wizNew(d.aid); window.scrollTo(0, 0); },
  'wz-cancel'() { S.wiz = null; S.view = 'clients'; },
  'wz-go'(d) { wizSync(); const s = Math.min(4, Math.max(1, +d.s)); if (s >= 3) wizSeed(); S.wiz.step = s; window.scrollTo(0, 0); const mn = document.querySelector('.main'); if (mn) mn.scrollTop = 0; },
  'wz-task-add'(d) { wizSync(); const w = S.wiz, k = ++w.seq; w.tasks.push({ key: k, svc: d.svc, title: '', owner: 'gioia', approve: false, steps: '', assignee: '', dueDay: '' }); setTimeout(() => { const e = document.getElementById('wt-title-' + k); if (e) e.focus(); }, 30); },
  'wz-task-del'(d) { wizSync(); S.wiz.tasks = S.wiz.tasks.filter(t => t.key !== +d.k); },
  'wz-steps'(d) { wizSync(); const o = S.wiz.open, k = +d.k; S.wiz.open = o.includes(k) ? o.filter(x => x !== k) : [...o, k]; },
  'wz-fee-add'(d) { wizSync(); const w = S.wiz; w.fees.push({ key: ++w.seq, member: '', svc: d.svc || w.ids[0] || '', rule: 'prorata', type: 'fixed', amount: '', pct: '', item: '' }); },
  'wz-ns-open'() { wizSync(); S.wiz.ns = { name: '', price: '', billing: 'monthly', bullets: '' }; },
  'wz-ns-cancel'() { S.wiz.ns = null; },
  'wz-ns-save'() { wizSync(); const w = S.wiz, n = w.ns; if (!n.name.trim()) { toast('Give the service a name.'); return; } const id = 'p-' + Date.now().toString(36); (w.custom = w.custom || []).push({ id, name: n.name.trim(), price: +n.price || 0, billing: n.billing === 'once' ? 'once' : 'monthly', note: '', bullets: n.bullets.split('\n').map(x => x.trim()).filter(Boolean), tasks: [], visits: !!n.visits, live: !!n.live, liveRate: n.live ? n.liveRate || 30 : 0, livePct: n.live ? (n.livePct === undefined ? 25 : n.livePct) : 0 }); w.ids.push(id); w.ns = null; toast('Added to this project only. It is not saved to the Service catalogue.'); },
  'wz-ns-del'(d) { wizSync(); const w = S.wiz; w.custom = (w.custom || []).filter(s => s.id !== d.id); w.ids = w.ids.filter(x => x !== d.id); },
  'wz-fee-del'(d) { wizSync(); S.wiz.fees = S.wiz.fees.filter(f => f.key !== +d.k); },
  async 'wz-save'(d) {
    wizSync(); const w = S.wiz, payload = { aid: w.aid, client: w.aid === 'new' ? w.client : { email: w.client.email }, name: w.name, no: w.no, ids: w.ids, start: w.start, months: w.months, committed: w.committed, discounts: w.discounts, deposit: w.deposit || null, welcome: w.welcome, tasks: w.tasks.filter(t => t.title).map(t => ({ svc: t.svc, title: t.title, owner: t.owner, approve: t.approve, steps: t.steps, assignee: t.assignee, dueDay: t.dueDay, fee: t.owner === 'client' ? 0 : t.fee })), fees: w.fees.filter(f => f.member), custom: (w.custom || []).filter(s => w.ids.includes(s.id)) };
    const r = await api('project-create', { w: payload, then: d.then }, { msg: d.then === 'sent' ? 'Project created and the proposal is in the client\'s portal.' : 'Project saved as a draft.' });
    if (r && r.out) { S.wiz = null; S.cid = r.out.cid; S.view = 'client'; S.ctab = 'overview'; }
  },
  'disc-add'(d) { if (d.p === 'qdd') syncQuoteNew(); else if (d.p === 'rnd') rnSync(); else wizSync(); const list = discList(d.p), months = d.p === 'qdd' ? S.drawer.q.months : d.p === 'rnd' ? S.drawer.r.months : S.wiz.months; list.push({ key: ++discSeq, label: '', type: 'amount', value: '', scope: 'all', when: 'range', from: Math.min(2, months), to: months }); },
  'disc-del'(d) { if (d.p === 'qdd') syncQuoteNew(); else if (d.p === 'rnd') rnSync(); else wizSync(); const list = discList(d.p), i = list.findIndex(x => x.key === +d.k); if (i >= 0) list.splice(i, 1); },
  'rn-open'(d) { const c = cAll().find(x => x.id === (d.cid || S.cid)); S.drawer = { kind: 'renewal', cid: c.id, r: rnStart(c) }; },
  async 'rn-save'(d) { rnSync(); const dr = S.drawer, r = dr.r, lines = r.lines.filter(l => l.on).map(l => ({ id: l.s.id, price: +l.price || 0 })); if (!lines.length) { toast('Tick at least one service to continue with.'); return; }
    const res = await api('rn-save', { r: { id: r.id, no: r.no, months: r.months, lines, discounts: r.discounts, welcome: r.welcome }, then: d.then }, { cid: dr.cid, msg: d.then === 'sent' ? 'Renewal proposal sent to the client\'s portal.' : d.then === 'extend' ? 'Contract extended. The new months, invoices and tasks are added.' : 'Renewal saved as a draft.' });
    if (res) { S.drawer = null; S.modal = null; } },
  'rn-extend-open'() { rnSync(); S.modal = { kind: 'rnextend' }; },
  'rn-extend-go'() { return ACT['rn-save']({ then: 'extend' }); },
  async 'rn-del'(d) { const res = await api('rn-delete', { id: d.id }, { cid: S.drawer.cid, msg: 'Renewal deleted.' }); if (res) S.drawer = null; },
  'rn-doc'(d) { const c = cAll().find(x => x.id === (d.cid || S.cid)) || client(), r = L.renewals(c).find(x => x.id === d.rid); S.modal = { kind: 'doc', type: 'quote', m: 1, temp: L.pseudo(c, r) }; },
  'file-del-open'(d) { S.modal = { kind: 'filedel', k: d.k, cid: d.cid }; },
  async 'file-del-go'() { const M = S.modal, r = await api('f-del', { key: M.k }, { cid: M.cid, msg: 'File deleted.' }); if (r) S.modal = null; },
  'mail-test'() { return api('mail-test', {}, { msg: 'Test email sent to ' + D.me.email + '.' }); },
  'invite-send'(d) { return api('invite-send', {}, { cid: d.cid, msg: 'Portal invite emailed.' }); },
  'ml-more'() { S.mlN = (S.mlN || 8) + 8; },
  'mail-view'(d) { S.modal = { kind: 'mailview', id: d.id }; },
  async 'backup-now'() { const r = await fetch('/api/backup-now', { method: 'POST' }).then(x => x.json()).catch(() => ({ error: 'The backup did not run.' })); if (r.error) toast(r.error); else { toast(r.last && r.last.ok ? 'Backup saved to Google Drive.' : 'The backup failed: ' + ((r.last && r.last.err) || '')); await load(); } return 'skip'; },
  'cat-mode'(d) { S.catMode = d.m; },
  'tpl-open'(d) { S.modal = { kind: 'tpl', id: d.id || '' }; },
  'tpl-save-open'(d) { const el = document.getElementById(d.ta), txt = el ? el.value.trim() : ''; if (!txt) { toast('Write the steps first, then save them as a template.'); return 'skip'; } if (S.drawer && S.drawer.kind === 'newtask') syncNewTask(); if (S.drawer && S.drawer.kind === 'svc') syncSvc(); S.modal = { kind: 'tpl', id: '', name: '', steps: txt }; },
  async 'tpl-save'(d) { const r = await api('tpl-save', { id: d.id, name: val('tp-name'), steps: document.getElementById('tp-steps').value }, { msg: 'Template saved. Everyone on the team can use it.' }); if (r) S.modal = null; },
  'tpl-manage'() { S.drawer = null; S.modal = null; S.view = 'templates'; },
  'tpl-del-open'(d) { S.modal = { kind: 'tpldel', id: d.id }; },
  async 'tpl-delete'() { const r = await api('tpl-delete', { id: S.modal.id }, { msg: 'Template deleted. Tasks that used it keep their steps.' }); if (r) S.modal = null; },
  'numbers-save'() { return api('numbers-save', { nextQuote: val('n-next'), invFormat: val('n-fmt') }, { msg: 'Numbering saved.' }); },
  'quote-open'(d) { openQuote(d.id, d.aid); },
  'qd-preview'() { syncQuoteNew(); S.modal = { kind: 'doc', type: 'quote', m: 1, temp: draftQuoteClient() }; },
  'qd-save'() { return saveQuote('draft', 'Quotation saved as a draft.'); },
  'qd-send'() { return saveQuote('sent'); },
  'qd-accept'() { return saveQuote('accept'); },
  async 'q-mark-accept'(d) { if (!confirm('Mark this quotation as accepted without the client signing it in the portal? Use this for projects agreed outside the portal, such as past projects. Its invoices and work are created now.')) return 'skip'; await api('q-accept', {}, { cid: d.cid, msg: 'Marked as accepted. The invoices and work are ready.' }); },
  'qd-email'() { toast('Emailing quotations is not connected yet. Download the PDF from Preview, send it yourself, then use Mark as sent.'); return 'skip'; },
  'i-sent'(d) { return api('i-sent', { m: +d.m }, { cid: d.cid || S.cid, msg: 'Invoice emailed to the client.' }); },
  'i-paid'(d) { return api('i-paid', { m: +d.m }, { cid: d.cid || S.cid }); },
  async 'ah-sent'(d) { const r = await api('ah-sent', { id: d.id }, { cid: d.cid || S.cid, quiet: true }); if (r && r.out) toast(r.out.to ? 'Invoice emailed to ' + r.out.to + '.' : r.out.quick ? 'Marked as sent. There is no email on this invoice, so nothing was emailed.' : 'Invoice emailed to the client.'); return r; },
  'ah-paid'(d) { return api('ah-paid', { id: d.id }, { cid: d.cid || S.cid }); },
  renew(d) { return api('renew', {}, { cid: d.cid || S.cid }); },
  'ah-create'(d) { return api('ah-create', { sid: val('ah-svc'), name: val('ah-name'), amount: val('ah-amt'), acc: val('ah-acc') }, { cid: d.cid || S.cid }); },
  'qi-fund-open'(d) { const c = cAll().find(x => x.id === d.cid) || cAll().find(x => (x.adhoc || []).some(a => a.id === d.id)), a = c && c.adhoc.find(z => z.id === d.id); if (!a) return 'skip'; S.modal = { kind: 'qifund', cid: c.id, id: a.id, no: a.no, fund: a.quick.fund || '' }; },
  async 'qi-fund-save'() { const M = S.modal, r = await api('qi-fund', { id: M.id, fund: val('qi-fund') }, { cid: M.cid, msg: 'Saved.' }); if (r) S.modal = null; },
  'qi-new'() { S.modal = { kind: 'qi', cid: '', to: {}, lines: [{ name: '', amount: '' }], fees: [], frule: 'inv', gst: 'none', date: TODAY, due: '', note: '' }; },
  'qi-fadd'() { qiSync(); S.modal.fees.push({ member: '', note: '', amount: '' }); },
  'qi-fdel'(d) { qiSync(); S.modal.fees.splice(+d.i, 1); },
  'qi-edit'(d) { const c = cAll().find(x => x.id === d.cid), a = c && c.adhoc.find(z => z.id === d.id); if (!a) return 'skip'; const q = a.quick; S.modal = { kind: 'qi', fund: q.fund || '', id: a.id, cid: c.oneoff ? '' : c.id, to: Object.assign({}, q.to), lines: q.lines.map(l => ({ name: l.name, amount: String(l.amount) })), gst: q.gst, date: isoOf(a.date), due: a.due ? isoOf(a.due) : '', note: q.note || '', acc: a.acc || '', fees: [], frule: 'inv', oldFees: S.fees.filter(f => f.qi === a.id) }; },
  'svr-open'(d) { const c = client(), l = [...c.quote.lines, ...(c.extra || [])].find(z => z.id === d.sid); S.modal = { kind: 'svr', sid: d.sid, name: l ? l.name : '' }; },
  async 'svr-save'() { const r = await api('svc-rename', { sid: S.modal.sid, name: val('svr-name') }, { msg: 'Renamed. Quotations and invoices show the new name.' }); if (r) S.modal = null; },
  'rt-open'(d) { const c = cAll().find(x => x.id === d.cid); S.modal = { kind: 'rt', cid: c.id, start: c.quote.start, months: c.quote.months }; },
  async 'rt-save'() { const M = S.modal, r = await api('q-retime', { start: val('rt-start'), months: val('rt-months') }, { cid: M.cid, msg: 'Contract updated. The invoices and work now follow the new months.' }); if (r) S.modal = null; },
  'tier-add'() { tierSync(); S.tierDraft.push({ id: '', name: '', rate: 0, pct: 0 }); },
  'tier-del'(d) { tierSync(); S.tierDraft.splice(+d.i, 1); },
  async 'tiers-save'() { tierSync(); const r = await api('tiers-save', { tiers: S.tierDraft }, { msg: 'Tiers saved. New sessions use them; sessions already saved keep their pay unless you change it.' }); if (r) S.tierDraft = null; },
  'qi-ladd'() { qiSync(); S.modal.lines.push({ name: '', amount: '' }); },
  'qi-ldel'(d) { qiSync(); S.modal.lines.splice(+d.i, 1); },
  async 'qi-save'() { const M = qiSync(); const r = await api('qi-save', { id: M.id || '', cid: M.cid, to: M.to, lines: M.lines.filter(l => l.name || l.amount), fees: M.fees.filter(f => f.member || f.amount), frule: M.frule, gst: M.gst, rate: 9, date: M.date, due: M.due, note: M.note, acc: M.acc, fund: M.fund || '' }, { msg: M.id ? 'Invoice saved.' : 'Quick invoice created. View it, then click Email invoice to send it (or Mark as sent if it has no email).' }); if (r) S.modal = null; },
  async 'qi-del'(d) { if (!confirm('Delete this quick invoice? Its number will not be reused.')) return 'skip'; await api('qi-del', { id: d.id }, { cid: d.cid, msg: 'Deleted.' }); },
  'inv-new'() { const ok = S.clients.filter(x => x.quote.status === 'accepted'); if (!ok.length) { toast('Accept a quotation first: invoices belong to a client with an accepted quotation.'); return; } S.drawer = { kind: 'invoice', draft: { cid: (ok.find(x => x.id === S.cid) || ok[0]).id } }; },
  async 'inv-create'() { const cid = val('ni-cid'); const r = await api('ah-create', { sid: val('ni-svc'), name: val('ni-name'), amount: val('ni-amt'), acc: val('ni-acc') }, { cid }); if (r) { S.drawer = null; S.billOpen = [...new Set([...S.billOpen, cid])]; } },
  'svc-new'() { S.drawer = { kind: 'svc', draft: { isNew: true, id: '', name: '', price: 0, billing: 'monthly', note: '', bullets: [], tasks: [['', 'gioia', true]] } }; },
  'svc-edit'(d) { S.drawer = { kind: 'svc', draft: clone(svc(d.id)) }; },
  'svc-row-add'() { syncSvc(); S.drawer.draft.tasks.push(['', 'gioia', true]); },
  'svc-row-del'(d) { syncSvc(); S.drawer.draft.tasks.splice(+d.i, 1); },
  async 'svc-save'() { syncSvc(); const d = S.drawer.draft; if (!d.name) { toast('Give the service a name.'); return; } const r = await api('svc-save', { svc: Object.assign({}, d, { id: d.isNew ? '' : d.id }) }, { msg: 'Service saved.' }); if (r) S.drawer = null; },
  async 'svc-delete'() { const r = await api('svc-delete', { id: S.drawer.draft.id }, { msg: 'Service removed from the catalogue.' }); if (r) S.drawer = null; },
  'ptpl-open'(d) { const t = S.prepTemplates.find(z => z.id === d.id); S.modal = { kind: 'ptpl', id: d.id || '', name: t ? t.name : '', rows: t ? t.tasks.map(k => Object.assign({}, k)) : [{ title: '', owner: 'gioia', steps: '' }, { title: '', owner: 'client', steps: '' }] }; },
  'ptpl-row-add'() { ptplSync(); S.modal.rows.push({ title: '', owner: 'gioia', steps: '' }); },
  'ptpl-row-del'(d) { ptplSync(); S.modal.rows.splice(+d.i, 1); },
  async 'ptpl-save'() { ptplSync(); const M = S.modal; const r = await api('ptpl-save', { id: M.id, name: M.name, tasks: M.rows }, { msg: 'Template saved.' }); if (r) S.modal = null; },
  async 'ptpl-del'(d) { const t = S.prepTemplates.find(z => z.id === d.id); if (!t || !confirm('Delete the "' + t.name + '" preparation template? Projects that already use it keep their tasks.')) return 'skip'; return api('ptpl-delete', { id: d.id }, { msg: 'Template deleted.' }); },
  'ptapply-open'(d) { S.modal = { kind: 'ptapply', cid: d.cid, tid: (S.prepTemplates[0] || {}).id }; },
  async 'ptapply-go'() { const M = S.modal, st = document.getElementById('pa-start'); const r = await api('ptpl-apply', { id: M.tid, start: !!(st && st.checked) }, { cid: M.cid, msg: 'Preparation tasks added.' }); if (r) S.modal = null; },
  'ptsave-open'(d) { S.modal = { kind: 'ptsave', cid: d.cid }; },
  async 'ptsave-go'() { const r = await api('ptpl-from-project', { name: val('ps-name') }, { cid: S.modal.cid, msg: 'Saved as a preparation template.' }); if (r) S.modal = null; },
  async 'team-welcome'(d) { const m = member(d.id); if (await api('team-welcome', { id: d.id }, { msg: 'Welcome email sent to ' + m.email + '.' })) S.modal = null; },
  'tm-details'(d) { S.modal = { kind: 'tmd', id: d.id }; },
  async 'brands-save'() { const c = client(), brands = val('br-list').split(',').map(z => z.trim()).filter(Boolean), people = {}, svcBrand = {};
    L.cPeople(c).forEach(z => { people[z.email] = { brands: [...document.querySelectorAll('input[data-blook="' + z.email + '"]')].filter(i => i.checked).map(i => i.value), brandMail: !!(document.querySelector('input[data-bmail="' + z.email + '"]') || { checked: true }).checked }; });
    document.querySelectorAll('select[data-sbrand]').forEach(e => { if (e.value) svcBrand[e.dataset.sbrand] = e.value; });
    const billTo = [...document.querySelectorAll('input[data-bill]')].filter(i => i.checked).map(i => i.dataset.bill);
    await api('brands-save', { brands, people, svcBrand, billTo }, { msg: 'Brands saved.' }); },
  'rp-m'(d) { S.repMs = S.repMs || {}; S.repMs[S.repT + ':' + S.cid] = d.m; S.repM = d.m; S.repEdit = ''; S.repDraft = null; },
  'rt-pick'(d) { S.tourEndTab = ''; S.repT = d.k; S.repEdit = ''; S.repDraft = null; S.repNew = ''; },
  'rt-open'() { S.modal = { kind: 'rtypes', cid: S.cid }; },
  async 'rt-save'(d) { const t = {}; REP_TYPES.forEach(([k]) => { t[k] = !!(document.getElementById('rt-' + k) || {}).checked; }); const r = await api('rep-types', { types: t }, { cid: d.cid, msg: 'Report types saved.' }); if (r) S.modal = null; },
  'leads-go'(d) { S.cid = d.cid; S.ptab = 'reports'; S.repT = 'ads'; S.repMs = Object.assign({}, S.repMs, { ['ads:' + d.cid]: d.m }); S.repM = d.m; S.pall = false; setTimeout(() => { const e = document.getElementById('leadscard'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120); },
  'lead-notes'(d) { S.modal = { kind: 'leadnotes', cid: d.cid, id: d.id, name: d.name }; },
  async 'lead-note-add'(d) { const M = S.modal, t = ((document.getElementById('ln-t') || {}).value || '').trim(); if (!t) { toast('Write the note first.'); return 'skip'; } await api('lead-note', { id: M.id, t }, { cid: d.cid, msg: 'Note added.' }); },
  async 'lead-note-del'(d) { const M = S.modal; await api('lead-note', { id: M.id, del: d.at }, { cid: M.cid, msg: 'Note deleted.' }); },
  async 'sum-test'(d) { const r = await api('summary-test', { kind: d.k }, { msg: 'Sent to your inbox: the ' + (d.k === 'monthly' ? 'monthly' : 'daily') + ' overview of all clients, marked [Test].' }); if (r && r.out && !r.out.n) toast('Nothing to send today: no client has new leads or anything due.'); },
  async 'sum-prev'(d) { const r = await api('summary-preview', { kind: d.k }, { quiet: true }); if (!r || !r.out) return; if (!r.out.list.length) { toast(d.k === 'monthly' ? 'No client with an active contract to preview.' : 'Nothing would go out tonight: no client has new leads or anything due.'); return; } S.modal = { kind: 'sumprev', k: d.k, list: r.out.list, i: 0 }; render(); },
  async 'sp-send'(d) { const z = S.modal && S.modal.list && S.modal.list[Number(d.i) || 0]; if (!z) return; if (!confirm('Send this email to ' + z.to.join(', ') + ' now?')) return; const r = await api('summary-send', { subject: z.subject }, { msg: 'Sent to ' + z.to.join(', ') + '.' }); if (r) { S.modal = null; render(); } },
  'sp-pick'(d) { if (S.modal && S.modal.kind === 'sumprev') { S.modal.i = Number(d.i) || 0; render(); } },
  'leads-more'(d) { S.leadsAll = S.leadsAll || {}; S.leadsAll[d.ym] = !S.leadsAll[d.ym]; },
  'lead-stmenu'(d) { S.menu = S.menu === 'lead:' + d.id ? null : 'lead:' + d.id; },
  async 'lead-pick'(d) { S.menu = null; if (LEAD_ASK[d.st]) { S.modal = { kind: 'leadst', cid: d.cid, id: d.id, name: d.name, st: d.st }; return; } await api('lead-status', { id: d.id, st: d.st, name: d.name }, { cid: d.cid, msg: d.name + ': ' + leadStName(d.st) + '.' }); },
  async 'leadst-save'(d) { const M = S.modal, g = id => (document.getElementById(id) || {}).value || '', same = document.getElementById('ls-same'), c = cAll().find(z => z.id === d.cid) || client(), ap = (((c.leadStat || {})[M.id] || {}).appt) || {};
    const p = { id: M.id, st: M.st, name: M.name, note: g('ls-note'), date: same && same.checked ? ap.date : g('ls-date'), time: same && same.checked ? ap.time : g('ls-time'), loc: g('ls-loc'), days: g('ls-days'), amt: g('ls-amt') };
    if ((M.st === 'booked' || M.st === 'met') && !p.date) { toast(M.st === 'booked' ? 'Choose the date of the appointment.' : 'Choose when you met.'); return 'skip'; }
    const r = await api('lead-status', p, { cid: d.cid, msg: M.name + ': ' + leadStName(M.st) + '.' }); if (r) S.modal = null; },
  'lead-cal'(d) { const c = cAll().find(z => z.id === d.cid) || client(), l = ((c.leads || {}).rows || []).find(z => z.id === d.id); if (!l) return; S.view = S.role === 'client' ? S.view : 'client'; S.cid = c.id; S.ctab = 'reports'; S.ptab = 'reports'; S.repT = 'ads'; S.repMs = Object.assign({}, S.repMs, { ['ads:' + c.id]: leadYm(l) }); S.modal = { kind: 'leadnotes', cid: c.id, id: l.id, name: l.name }; },
  async 'leads-check'(d) { const r = await api('leads-check', {}, { cid: d.cid, msg: 'Checking the sheet…' }); if (r) setTimeout(() => load().then(() => render()).catch(() => {}), 6000); },
  'leads-open'() { S.modal = { kind: 'leads', cid: S.cid || (client() || {}).id }; },
  async 'leads-save'(d) { const v = (document.getElementById('lk-url') || {}).value || ''; if (!v.trim()) { toast('Paste the Google Sheet link.'); return 'skip'; } const r = await api('leads-link', { url: v }, { cid: d.cid, msg: 'Leads sheet linked. The leads appear within a minute.' }); if (r) { S.modal = null; setTimeout(() => load && load(), 8000); } },
  async 'leads-unlink'(d) { const r = await api('leads-link', { url: '' }, { cid: d.cid, msg: 'Leads sheet unlinked.' }); if (r) S.modal = null; },
  'rp-addm'(d) { const c = client(); S.repNew = d.m; S.repM = d.m; S.repMs = Object.assign({}, S.repMs, { ['ads:' + c.id]: d.m }); S.repEdit = d.m; S.repEditK = 'ads'; S.repDraft = null; },
  'rp-newask'() { S.modal = { kind: 'repnew', cid: S.cid, k: S.repT === 'ads' ? 'ads' : 'social' }; },
  'rp-new'() { const m = val('rp-new'); S.modal = null; if (!/^\d{4}-\d{2}$/.test(m)) { toast('Choose the month.', true); return 'skip'; } const c = client(), kind = S.repT === 'ads' ? 'ads' : 'social'; S.repNew = m; S.repM = m; S.repMs = Object.assign({}, S.repMs, { [kind + ':' + c.id]: m }); S.repEdit = m; S.repEditK = kind; S.repDraft = kind === 'social' && !(c.reports || {})[m] ? [{ id: '', date: '', title: '', ig: {}, fb: {} }] : null; },
  'rp-edit'(d) { S.repEdit = d.m; S.repEditK = S.repT === 'ads' ? 'ads' : 'social'; S.repDraft = null; },
  'rp-cancel'() { S.repEdit = ''; S.repDraft = null; S.repNew = ''; },
  'rp-add'() { const old = ((client().reports || {})[S.repEdit] || { posts: [] }).posts; S.repDraft = repCollect().posts.concat([{ id: '', date: '', title: '', ig: {}, fb: {} }]).map(q => Object.assign({}, old.find(z => z.id === q.id) || {}, q)); },
  'rp-rm'(d) { const old = ((client().reports || {})[S.repEdit] || { posts: [] }).posts, ps = repCollect().posts; ps.splice(Number(d.i), 1); S.repDraft = ps.map(q => Object.assign({}, old.find(z => z.id === q.id) || {}, q)); },
  async 'rp-save'() { const ym = S.repEdit, kind = S.repEditK === 'ads' ? 'ads' : 'social', rep = repCollect(); if (kind === 'ads') delete rep.posts; const r = await api('rep-save', { ym, kind, rep }, { msg: 'Report saved.' }); if (r) { S.repDraft = null; S.repEdit = ''; S.repNew = ''; S.repM = ym; } },
  async 'rp-pub'(d) { const kind = S.repT === 'ads' ? 'ads' : 'social', what = ymLabel(d.m) + (kind === 'ads' ? ' ads' : ' social media') + ' report'; if (d.on && !confirm('Share the ' + what + ' with the client? They get an email the first time.')) return 'skip'; await api('rep-pub', { ym: d.m, on: !!d.on, kind }, { msg: d.on ? 'Shared with the client.' : 'Taken back. The client no longer sees this month.' }); },
  async 'rp-del'(d) { const kind = S.repT === 'ads' ? 'ads' : 'social'; if (!confirm('Delete the ' + ymLabel(d.m) + (kind === 'ads' ? ' ads' : ' social media') + ' report?')) return 'skip'; const r = await api('rep-del', { ym: d.m, kind }, { msg: 'Deleted.' }); if (r) { S.repEdit = ''; S.repM = ''; S.repMs = Object.assign({}, S.repMs, { [kind + ':' + S.cid]: '' }); S.repDraft = null; } },
  'c-brand'(d) { const c = client(); S.cBrand = Object.assign({}, S.cBrand, { [c.aid]: d.v }); cAll().filter(p => p.aid === c.aid).forEach(p => { const hit = d.v === 'all' ? null : kBrands(p).find(b => L.svcBrand(p, b.id) === d.v); S.kb = hit ? hit.id : ''; S.kbInit = Object.assign({}, S.kbInit, { [p.id]: 1 }); }); },
  'kv-open'(d) { if (d.cid) { S.cid = d.cid; S.pall = false; } S.ptab = d.t || 'koms'; if (d.svc) { S.kb = d.svc; S.kbInit = Object.assign({}, S.kbInit, { [S.cid]: 1 }); } window.scrollTo(0, 0); },
  async 'contact-add'() { const r = await api('contact-add', { name: val('ct-name'), email: val('ct-email') }, { msg: 'Added. Send them the invite so they know to sign in.' }); },
  async 'contact-del'(d) { if (!confirm('Remove ' + d.email + '? They will no longer be able to sign in.')) return 'skip'; await api('contact-set', { email: d.email, remove: true }, { msg: 'Removed.' }); },

  async 'live-save'(d) {
    const f = { date: val('lv-date'), report: val('lv-report'), from: val('lv-from'), to: val('lv-to'), venue: val('lv-venue'), streamer: val('lv-streamer'), model: val('lv-model'), promo: val('lv-promo'), link: val('lv-link'), review: val('lv-review'), reviewed: !!(document.getElementById('lv-reviewed') || {}).checked, sales: val('lv-sales'), hours: val('lv-hours') };
    if (document.getElementById('lv-srate')) { f.srate = val('lv-srate'); f.spct = val('lv-spct'); f.buddy = !!document.getElementById('lv-buddy').checked; f.lead = f.buddy ? val('lv-lead') : ''; f.lpct = val('lv-lpct'); }
    if (document.getElementById('lv-due')) f.due = val('lv-due');
    if (f.hours === '' && f.sales !== '') { const h = hrsBetween(f.from, f.to); if (h) f.hours = h; }
    await api('live-save', { id: d.id, f }, { msg: 'Session saved.' });
  },
  async 'live-promo'(d) { await api('live-save', { id: d.id, f: { promo: val('lv-promo') } }, { msg: 'Promotion saved. Gioia will see it.' }); },
  // KOMs
  'kom-edit'(d) { S.modal = { kind: 'kom', id: d.id || '' }; },
  async 'kom-blackit'(d) { const r = await api('kom-black', { id: d.id, on: true, reason: val('ko-black') }, { msg: 'Blacklisted.' }); if (r) S.modal = null; },
  async 'kom-unblack'(d) { if (!confirm('Take her off the blacklist?')) return 'skip'; const r = await api('kom-black', { id: d.id, on: false }, { msg: 'Taken off the blacklist.' }); if (r) S.modal = null; },
  async 'kom-save'(d) { const g = id => val(id), k = { id: d.id || '', name: g('ko-name'), ig: g('ko-ig'), tiktok: g('ko-tiktok'), followers: g('ko-followers'), collab: g('ko-collab'), phone: g('ko-phone'), email: g('ko-email'), release: g('ko-release') };
    if (isAdmin()) ['kids', 'fits', 'address', 'notes'].forEach(f => { k[f] = g('ko-' + f); });
    const r = await api('kom-save', { kom: k }, { msg: 'Saved.' }); if (r) S.modal = null; },
  async 'kom-del'(d) { if (!confirm('Remove this KOM from the directory?')) return 'skip'; const r = await api('kom-del', { id: d.id }, { msg: 'Removed.' }); if (r) S.modal = null; },
  'sl-open'(d) { S.modal = { kind: 'slpick', cid: d.cid, sel: [], q: '' }; },
  async 'sl-add'() { komSlSync(); const M = S.modal; if (!M.sel.length) { toast('Tick the KOMs to add.'); return 'skip'; } const r = await api('sl-add', { ids: M.sel }, { cid: M.cid, msg: M.sel.length + ' added to the shortlist. The client gets an email to choose.' }); if (r) S.modal = null; },
  'sl-pick'(d) { return api('sl-pick', { kid: d.kid, on: !!d.on }, { cid: d.cid, msg: d.on ? 'Chosen.' : 'Unselected.' }); },
  async 'sl-del'(d) { if (!confirm('Take her off the shortlist?')) return 'skip'; return api('sl-del', { kid: d.kid }, { cid: d.cid, msg: 'Taken off the shortlist.' }); },
  'kc-open'(d) { S.modal = { kind: 'kcfg', cid: d.cid }; },
  'ks-open'(d) { S.modal = { kind: 'ksteps', cid: d.cid }; },
  'ks-prev'() { jRowsRead(); const M = S.modal, c = cAll().find(z => z.id === M.cid); M.prev = jTplDiff(c, M.rows); },
  'jb-sel'(d) { const k = d.cid + ':' + d.kid; S.kBrand = Object.assign({}, S.kBrand, { [k]: (S.kBrand || {})[k] === d.svc ? '' : d.svc }); },
  'ap-tog'(d) { S.apOpen = Object.assign({}, S.apOpen, { [d.k]: d.open !== 'true' }); },
  'js-all'(d) { S.jsAll = Object.assign({}, S.jsAll, { [d.k]: !(S.jsAll || {})[d.k] }); },
  'jsec-tog'(d) { const i = d.k.indexOf(':'); S.jSec = Object.assign({}, S.jSec, { [d.k]: !jSecOpen(d.k.slice(0, i), d.k.slice(i + 1)) }); },
  'jh-tog'(d) { S.jHist = Object.assign({}, S.jHist, { [d.k]: !(S.jHist || {})[d.k] }); },
  async 'js-tick'(d) { return api('kstep', { eid: d.eid || '', kid: d.kid || '', svc: d.svc || '', item: d.item || '', step: d.step, undo: !!d.undo }, { cid: d.cid, msg: d.undo ? 'Step reopened.' : 'Step done.' }); },
  'jse-open'(d) { const c = cAll().find(z => z.id === d.cid), e = d.eid ? (c.events || []).find(z => z.id === d.eid) : null; S.modal = { kind: 'jsedit', cid: d.cid, eid: d.eid || '', kid: d.kid || '', svc: d.svc || '', item: d.item || '', label: e ? e.kom + (e.date ? ', ' + dshort(e.date) : '') : (kdir(d.kid) || {}).name + ' · ' + (d.item === 'reel' ? 'Reel' : ((komEng(c, d.kid, d.svc).extra || []).find(z => z.id === d.item) || {}).name || 'Content') }; },
  'jr-add'(d) { jRowsRead(); S.modal.rows[d.kd].push({ id: '', title: '', who: 'team', assignee: '' }); },
  'jr-del'(d) { jRowsRead(); S.modal.rows[d.kd].splice(+d.i, 1); },
  'jr-move'(d) { jRowsRead(); const a = S.modal.rows[d.kd], i = +d.i; if (i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; },
  async 'jse-save'() { jRowsRead(); const M = S.modal; if (await api('ksteps-edit', { eid: M.eid, kid: M.kid, svc: M.svc, item: M.item, steps: M.rows.one }, { cid: M.cid, msg: 'Steps saved.' })) S.modal = null; },
  async 'jse-reset'() { const M = S.modal; if (await api('ksteps-edit', { eid: M.eid, kid: M.kid, svc: M.svc, item: M.item, reset: true }, { cid: M.cid, msg: 'Back to the campaign\'s steps.' })) S.modal = null; },
  'ki-open'(d) { S.modal = { kind: 'kitem', cid: d.cid, kid: d.kid, svc: d.svc || '', id: d.item && d.item !== 'reel' ? d.item : '' }; },
  async 'ki-save'() { const M = S.modal; if (await api('kitem-save', { kid: M.kid, svc: M.svc, id: M.id, name: val('ki-n'), draft: val('ki-d'), url: val('ki-u') }, { cid: M.cid, msg: M.id ? 'Saved.' : 'Content added.' })) S.modal = null; },
  async 'ki-del'() { const M = S.modal; if (!confirm('Remove this content and its steps?')) return 'skip'; if (await api('kitem-save', { kid: M.kid, svc: M.svc, id: M.id, del: true }, { cid: M.cid, msg: 'Removed.' })) S.modal = null; },
  async 'ks-save'() { jRowsRead(); const M = S.modal; if (await api('ktpl-save', { visit: M.rows.visit, content: M.rows.content }, { cid: M.cid, msg: 'Saved. New and open steps follow these.' })) S.modal = null; },
  async 'kc-save'() { const M = S.modal, g = id => val(id), c = cAll().find(z => z.id === M.cid), bs = kBrands(c), cfg = { intro: g('kc-intro'), insDays: g('kc-ins'), limit: g('kc-limit'), onsite: g('kc-onsite'), reelDays: g('kc-reel'), rounds: g('kc-rounds'), postDays: g('kc-post') };
    if (bs.length) { cfg.brands = {}; bs.forEach(b => { const p = 'kc-' + b.id + '-'; cfg.brands[b.id] = { outlets: g(p + 'outlets'), brief: g(p + 'brief'), shoot: g(p + 'shoot'), tags: g(p + 'tags'), reels: g(p + 'reels'), visits: g(p + 'visits'), mgrFirst: !!(document.getElementById(p + 'mgrfirst') || {}).checked }; const tb = [...document.querySelectorAll('input[data-kcto="' + b.id + '"]')]; if (tb.length) cfg.brands[b.id].to = tb.filter(i => i.checked).map(i => i.value); }); } else { const p = 'kc--'; Object.assign(cfg, { visits: g(p + 'visits'), mgrFirst: !!(document.getElementById(p + 'mgrfirst') || {}).checked, outlets: g(p + 'outlets'), brief: g(p + 'brief'), shoot: g(p + 'shoot'), tags: g(p + 'tags') }); }
    const old = komCfg(c); cfg.manager = old.manager; cfg.pay = old.pay; cfg.fee = old.fee;
    const r = await api('kcfg-save', { cfg }, { cid: M.cid, msg: 'Campaign rules saved.' }); if (r) S.modal = null; },
  'ke-open'(d) { S.modal = { kind: 'keng', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  async 'ke-save'() { const M = S.modal, r = await api('eng-save', { kid: M.kid, svc: M.svc, f: { pay: val('ke-pay'), amount: val('ke-amount'), product: val('ke-product'), note: val('ke-note'), skip: !!(document.getElementById('ke-skip') || {}).checked } }, { cid: M.cid, msg: 'Saved.' }); if (r) S.modal = null; },
  'kv-new'(d) { S.modal = { kind: 'ev', cid: d.cid, fixed: true, kid: d.kid, svc: d.svc || '', status: 'asking' }; },
  'kb-set'(d) { S.kb = d.v || ''; },
  'kvf-set'(d) { S.kvf = d.v || ''; },
  'kvf-clear'() { S.kvf = ''; S.kvq = ''; },
  'dv-kom'(d) { pickClient(d); S.kb = d.svc || ''; if (S.role === 'client') S.ptab = 'koms'; else { S.view = 'client'; S.ctab = 'koms'; } window.scrollTo(0, 0); },
  'kv-goto'(d) { if (d.reel) { const c = cAll().find(x => x.id === d.cid); if (c) { S.cid = c.id; S.view = 'client'; S.ctab = 'koms'; return komGo(c, { kid: d.kid, svc: d.svc, text: 'reel' }); } } S.cid = d.cid; S.view = 'client'; S.ctab = 'koms'; S.kOpen = { [d.kid]: true }; setTimeout(() => { const el = document.querySelector('.khead[data-kid="' + d.kid + '"]'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); },
  'pb-all'() { S.pall = true; },
  'pb-go'(d) { const p = S.clients.find(z => z.id === d.cid); if (!p) return 'skip'; S.cid = p.id; S.pall = false; S.moreOpen = false; S.tid = '';
    if (!hasAccess(p)) S.ptab = 'proposal'; else if (S.ptab === 'koms' && !komOn(p)) S.ptab = 'overview'; else if (['task', 'renewal'].includes(S.ptab)) S.ptab = 'overview'; },
  'p-go'(d) { if (d.cid) S.cid = d.cid; S.ptab = d.t || 'overview'; S.moreOpen = false; const mn = document.querySelector('.main'); if (mn) mn.scrollTop = 0; window.scrollTo(0, 0); },
  'kabout-tog'() { S.kAbout = !S.kAbout; },
  'kf-col'(d) { const F = S.kf; F.col = F.col.includes(d.w) ? F.col.filter(z => z !== d.w) : F.col.concat([d.w]); },
  'kf-open'() { S.kfOpen = !S.kfOpen; },
  'kf-tog'(d) { S.kf[d.k] = !S.kf[d.k]; },
  'kf-clear'() { S.kf = null; S.kq = ''; },
  'kref-open'(d) { S.modal = { kind: 'kref', cid: d.cid, kid: d.kid }; },
  async 'kref-save'() { const M = S.modal, r = await api('kref-save', { kid: M.kid, ref: val('kref-v') }, { cid: M.cid, msg: 'Saved.' }); if (r) S.modal = null; },
  'kc-tog'(d) { const o = S.kOpen || (S.kOpen = {}); o[d.kid] = !o[d.kid]; },
  'kc-all'(d) { S.kOpen = {}; if (d.open) komPicked(client()).forEach(z => { S.kOpen[z.kid] = true; }); },
  'kg-open'(d) { S.modal = { kind: 'kengage', cid: d.cid, id: d.id || '' }; },
  'kgoal-open'(d) { S.modal = { kind: 'kgoal', cid: d.cid }; },
  async 'kgoal-save'() { const M = S.modal, c = cAll().find(z => z.id === M.cid), goals = {}; engBrands(c).forEach(b => { goals[b.id] = val('kq-g-' + b.id); }); const r = await api('eng-goals', { f: { min: val('kq-min'), goals } }, { cid: M.cid, msg: 'Goals saved.' }); if (r) S.modal = null; },
  async 'kg-save'() { const M = S.modal, kids = [...document.querySelectorAll('[data-kgk]')].filter(el => el.checked).map(el => el.dataset.kgk); const r = await api('eng-post', { id: M.id || '', f: { svc: val('kg-svc'), url: val('kg-url'), date: val('kg-date'), count: val('kg-count'), kids } }, { cid: M.cid, msg: 'Saved.' }); if (r) S.modal = null; },
  async 'kg-del'(d) { if (!confirm('Remove this reel from the engagement list?')) return 'skip'; const r = await api('eng-post', { id: d.id, del: true }, { cid: S.modal.cid, msg: 'Removed.' }); if (r) S.modal = null; },
  async 'kv-wa'(d) { const c = cAll().find(z => z.id === d.cid), e = c && (c.events || []).find(z => z.id === d.id); if (!e) return 'skip'; const kd = kdir(e.kid) || {};
    await waTo(kd.phone, komMsg(c, e, d.step), kd.name || e.kom); await api('ev-sent', { id: e.id, step: d.step }, { cid: c.id, quiet: true }); },
  'kv-d2'(d) { S.modal = { kind: 'kd2', cid: d.cid, id: d.id }; },
  async 'kd2-send'() { const M = S.modal, c = cAll().find(z => z.id === M.cid), e = (c.events || []).find(z => z.id === M.id), kd = kdir(e.kid) || {};
    await waTo(kd.phone, komMsg(c, e, 'd2'), kd.name); const r = await api('ev-sent', { id: e.id, step: 'd2', expected: val('kd-exp'), note: val('kd-note') }, { cid: c.id, msg: 'Saved.' }); if (r) S.modal = null; },
  'kv-report'(d) { S.modal = { kind: 'krep', cid: d.cid, id: d.id }; },
  async 'kr-save'() { const M = S.modal, r = await api('ev-report', { id: M.id, r: { arrived: val('kr-arrived'), shot: val('kr-shot'), notes: val('kr-notes'), link: val('kr-link') } }, { cid: M.cid, msg: 'Report saved. The visit is done.' }); if (r) S.modal = null; },
  'kv-mgr'(d) { S.modal = { kind: 'mgrpick', cid: d.cid, id: d.id }; },
  async 'mgr-save'(d) { const M = S.modal || {}, mid = val('mp-who'); if (!mid) return toast('Choose the team member.');
    const r = await api('ev-mgr', { id: M.id, manager: mid }, { cid: M.cid }); if (!r) return; S.modal = null; const o = r.out || {};
    toast('On-site manager confirmed.' + (o.sent ? ' Calendar invite sent to ' + o.to.length + ' ' + (o.to.length === 1 ? 'person' : 'people') + '.' : '') + ((o.missing || []).length ? ' Not sent to: ' + o.missing.join(', ') + '.' : '')); },
  'kv-invite'(d) { S.modal = { kind: 'invconf', cid: d.cid, id: d.id }; },
  async 'inv-send'(d) { const M = S.modal || {}; const r = await api('ev-invite', { id: M.id }, { cid: M.cid }); if (!r) return; S.modal = null;
    const o = r.out || {}; toast('Calendar invite sent to ' + (o.to || []).length + ' ' + ((o.to || []).length === 1 ? 'person' : 'people') + '.' + ((o.missing || []).length ? ' Not sent to: ' + o.missing.join(', ') + '.' : '')); },
  'kv-more'(d) { S.modal = { kind: 'kvmore', cid: d.cid, id: d.id }; },
  async 'kv-mark'(d) { if (d.s === 'cancelled' && !confirm('Cancel this visit?')) return 'skip'; const r = await api('ev-mark', { id: d.id, status: d.s }, { cid: d.cid, msg: { done: 'Marked as done.', hold: 'On hold.', cancelled: 'Visit cancelled.', confirmed: 'Booked again.', noshow: 'Marked as a no-show.' }[d.s] }); if (r) S.modal = null; },
  'kv-showc'() { S.showCancelled = !S.showCancelled; },
  'sl-toggle'(d) { S.slOpen = !!(d && d.v); },
  'kr-draft'(d) { S.modal = { kind: 'krtext', what: 'draft', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  'kr-edit'(d) { S.modal = { kind: 'kredit', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  async 'kre-save'() { const M = S.modal, r = await api('reel-save', { kid: M.kid, svc: M.svc, f: { editDraft: true, link: val('kre-l'), caption: val('kre-c'), note: val('kre-n') } }, { cid: M.cid, msg: 'Draft updated.' }); if (r) S.modal = null; },
  'kr-post'(d) { S.modal = { kind: 'krtext', what: 'post', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  'kr-exp'(d) { S.modal = { kind: 'krtext', what: 'exp', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  'kr-chg'(d) { S.modal = { kind: 'krtext', what: 'chg', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  async 'krt-save'() { const M = S.modal, v = val('krt-v'); let r;
    if (M.what === 'ok') r = await api('reel-review', { kid: M.kid, svc: M.svc, ok: true, note: v }, { cid: M.cid, msg: 'Approved. Gioia will tell her to post.' });
    else if (M.what === 'msg') r = await api('reel-msg', { kid: M.kid, svc: M.svc, text: v, kind: M.to || 'reply' }, { cid: M.cid, msg: S.role === 'client' ? 'Question sent. Gioia will reply here.' : M.to === 'internal' ? 'Note saved.' : 'Comment sent to the client.' });
    else if (M.what === 'chg') r = await api('reel-review', { kid: M.kid, svc: M.svc, ok: false, note: v }, { cid: M.cid, msg: 'Sent to Gioia. The KOM will make the changes.' });
    else if (M.what === 'exp') r = await api('reel-save', { kid: M.kid, svc: M.svc, f: { expected: v } }, { cid: M.cid, msg: 'Saved.' });
    else if (M.what === 'draft') r = await api('reel-save', { kid: M.kid, svc: M.svc, f: { draft: v, note: val('krt-n'), caption: val('krt-c') } }, { cid: M.cid, msg: 'Sent to the client to review.' });
    else { const g = komEng(cAll().find(z => z.id === M.cid), M.kid, M.svc), force = g.reel.status !== 'approved' && g.reel.status !== 'posted'; if (force && !confirm('The client has not approved this reel. Record the post anyway?')) return 'skip';
      r = await api('reel-save', { kid: M.kid, svc: M.svc, force, f: { url: v, date: val('krt-d'), stories: val('krt-n') } }, { cid: M.cid, msg: 'Post recorded.' }); }
    if (r) S.modal = null; },
  async 'kr-extra'(d) { if (!confirm('Allow one more round of changes on this reel? The client will be able to ask for changes again.')) return 'skip'; return api('reel-save', { kid: d.kid, svc: d.svc || '', f: { extraRound: true } }, { cid: d.cid, msg: 'One more round allowed.' }); },
  'kr-msg'(d) { S.modal = { kind: 'krtext', what: 'msg', cid: d.cid, kid: d.kid, svc: d.svc || '', to: 'reply' }; },
  'krm-to'(d) { S.modal.draft = val('krt-v'); S.modal.to = d.v; },
  'rth-all'(d) { S.rthOpen = Object.assign({}, S.rthOpen, { [d.k]: !(S.rthOpen || {})[d.k] }); },
  async 'kr-ok'(d) { if (S.role === 'client') { S.modal = { kind: 'krtext', what: 'ok', cid: d.cid, kid: d.kid, svc: d.svc || '' }; return; } if (!confirm('Approve the reel for the client?')) return 'skip'; return api('reel-review', { kid: d.kid, svc: d.svc || '', ok: true }, { cid: d.cid, msg: 'Approved. Gioia will tell her to post.' }); },
  'km-open'() { S.modal = { kind: 'kmsg', key: 'welcome' }; },
  'km-pick'(d) { S.modal = { kind: 'kmsg', key: d.k }; },
  'km-ins'(d) { const t = document.getElementById('km-text'); if (!t) return 'skip'; const a = t.selectionStart, b = t.selectionEnd, ins = '{' + d.k + '}'; t.value = t.value.slice(0, a) + ins + t.value.slice(b); t.focus(); t.setSelectionRange(a + ins.length, a + ins.length); S.modal.text = t.value; const p = kmPreview(t.value), el = document.getElementById('km-prev'); if (p && el) el.textContent = p.text; return 'skip'; },
  async 'km-save'() { const M = S.modal, t = val('km-text'); const r = await api('kmsg-save', { key: M.key, text: t }, { msg: 'Template saved.' }); if (r) S.modal = { kind: 'kmsg', key: M.key }; },
  async 'km-reset'() { if (!confirm('Go back to the original wording for this message?')) return 'skip'; const M = S.modal, r = await api('kmsg-save', { key: M.key, text: '' }, { msg: 'Back to the original.' }); if (r) S.modal = { kind: 'kmsg', key: M.key }; },
  'kr-go'(d) { S.modal = { kind: 'krgo', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  async 'kgo-send'() { const M = S.modal, c = cAll().find(z => z.id === M.cid), kd = kdir(M.kid) || {}, on = val('kgo-d'); if (!on) { toast('Choose the date she should post.'); return 'skip'; }
    await waTo(kd.phone, reelMsg(c, M.kid, 'go', M.svc, on), kd.name); const r = await api('reel-save', { kid: M.kid, svc: M.svc, f: { go: 1, postOn: on } }, { cid: c.id, msg: 'Saved.' }); if (r) S.modal = null; },
  'kr-ins'(d) { S.modal = { kind: 'krins', cid: d.cid, kid: d.kid, svc: d.svc || '' }; },
  async 'kin-save'() { const M = S.modal, nums = {}; INSF.forEach(([n]) => { nums[n] = val('kin-' + n); }); const r = await api('reel-save', { kid: M.kid, svc: M.svc, f: { insights: val('kin-v'), insNote: val('kin-n'), nums } }, { cid: M.cid, msg: 'Insights saved.' }); if (r) S.modal = null; },
  async 'kr-wa'(d) { const c = cAll().find(z => z.id === d.cid), kd = kdir(d.kid) || {}; await waTo(kd.phone, reelMsg(c, d.kid, d.step, d.svc || ''), kd.name); if (d.step === 'go') await api('reel-save', { kid: d.kid, svc: d.svc || '', f: { go: 1 } }, { cid: c.id, quiet: true }); if (d.step === 'insights') await api('reel-save', { kid: d.kid, svc: d.svc || '', f: { askIns: 1 } }, { cid: c.id, quiet: true }); },
  async 'live-wa'(d) {
    const c = client(), t = c.tasks.find(z => z.id === d.id), v = (t && t.live) || {};
    if (!v.streamer) { toast('Choose the streamer and save the session first.'); return; }
    const txt = liveMsg(c, t, d.who), m = member(d.who === 'lead' ? v.lead : v.streamer); let ph = String((m && m.phone) || '').replace(/\D/g, ''); if (ph.length === 8) ph = '65' + ph;
    if (ph) window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(txt), '_blank');
    else { try { await navigator.clipboard.writeText(txt); toast('No phone number saved for ' + (m ? m.name : 'them') + ', so the message is copied. Paste it into WhatsApp.'); } catch (e) { S.modal = { kind: 'invite', text: txt }; render(); } }
    await api('live-save', { id: d.id, f: { sent: 1 } }, { quiet: true });
  },

  async 'tmd-save'() { const r = await api('team-update', { id: S.modal.id, company: val('md-company'), what: val('md-what'), phone: val('md-phone'), tier: val('md-tier'), pay: val('md-pay'), streams: !!(document.getElementById('md-streams') || {}).checked }, { msg: 'Details saved.' }); if (!r) return; const kel = document.getElementById('md-kom'); if (kel && kel.value !== ((member(S.modal.id) || {}).komId || '')) { if (!await api('team-also', { id: S.modal.id, komId: kel.value }, { msg: 'Details saved.' })) return; } S.modal = null; },
  'tm-merge'(d) { S.modal = { kind: 'tmerge', from: d.from, into: d.into }; },
  'tm-merge-pick'(d) { S.modal = { kind: 'tmerge', from: d.from, into: val('md-into') }; },
  async 'tm-merge-go'() { const b = member(S.modal.into) || {}; if (await api('team-merge', { from: S.modal.from, into: S.modal.into }, { msg: 'Merged. ' + (b.name || '') + ' now has one profile.' })) S.modal = null; },
  async 'team-add'() { const name = val('tm-name'), email = val('tm-email'); S.tmDraft = { name, email, role: val('tm-role'), company: val('tm-company'), streams: !!(document.getElementById('tm-streams') || {}).checked, kom: val('tm-kom') }; const r = await api('team-add', { name, email, role: val('tm-role'), company: val('tm-company'), streams: !!(document.getElementById('tm-streams') || {}).checked, komId: val('tm-kom') }, { msg: name + ' added.' + (email ? ' A welcome email with the sign-in link is on its way to ' + email + '.' : '') }); if (r) S.tmDraft = null; return r; },
  'team-del'(d) { return api('team-del', { id: d.id }, { msg: 'Team member removed.' }); },
  async 'brand-save'() {
    const B = S.brand, g = id => document.getElementById(id) ? val(id) : undefined, pay = {}; PAYF.forEach(([k]) => { const v = g('pay-' + k); pay[k] = v === undefined ? (B.pay || {})[k] || '' : v; });
    const brand = { mark: g('b-mark') ?? B.mark, tagline: g('b-tagline') ?? B.tagline, company: g('b-company') ?? B.company, address: g('b-address') ?? B.address, terms: g('b-terms') ?? B.terms, welcome: g('b-welcome') ?? B.welcome, pay };
    if (S.payQr !== undefined) brand.qr = S.payQr;
    const r = await api('brand-save', { brand }, { msg: 'Settings saved.' }); if (r) S.payQr = undefined;
  },
  'payqr-del'() { S.payQr = ''; toast('QR code removed. Click Save payment details to keep this.'); },
  'fee-new'(d) { if (S.modal && S.modal.kind === 'vc') S.modal = null; const c = cAll().find(x => x.id === (d.cid || S.cid)) || S.clients[0]; if (!c) { toast('Add a client first.'); return; } S.drawer = { kind: 'fee', draft: { isNew: true, id: '', kind: d.kind || 'month', member: d.member || '', cid: c.id, svc: d.svc || '', m: +d.m || 1, taskId: d.task || '', stage: d.stage !== undefined ? d.stage : '', rule: 'prorata', amount: '', note: '', repeat: false, type: 'fixed', pct: '', item: '', paid: 0 } }; },
  'fee-edit'(d) { if (S.modal && S.modal.kind === 'vc') S.modal = null; const f = S.fees.find(x => x.id === d.id);
    if (f && f.exp) { const c = f.cid && cAll().find(x => x.id === f.cid); if (f.cid && !(c && (c.expenses || []).some(z => z.id === f.xid))) { toast('The expense for this claim is no longer there.'); return 'skip'; } S.modal = f.cid ? { kind: 'exp', cid: f.cid, id: f.xid } : { kind: 'exp', biz: true, id: f.xid }; return; } S.drawer = { kind: 'fee', draft: Object.assign({ type: f.pct ? 'pct' : 'fixed' }, clone(f), { stage: f.stage === null || f.stage === undefined ? '' : f.stage }) }; },
  'fee-type'(d) { syncFee(); S.drawer.draft.type = d.t; },
  'fee-kind'(d) { syncFee(); S.drawer.draft.kind = d.k; },
  'fee-rule'(d) { syncFee(); S.drawer.draft.rule = d.r; },
  'fee-view'(d) { // open the work the fee is for: the task, the deliverable's month, or the project
    const f = S.fees.find(x => x.id === d.id), c = f && cAll().find(x => x.id === f.cid);
    if (f && f.exp) { toast('An expense you paid. Tick it in Create invoice to claim it back.'); return 'skip'; }
    if (!c) { toast('That project is no longer available to you.'); return 'skip'; }
    if (f.kind === 'task' && c.tasks.some(t => t.id === f.taskId)) return ACT.task({ id: f.taskId, cid: c.id });
    if ((f.kind === 'month' || !f.kind) && f.svc) return ACT['open-ws']({ cid: c.id, id: f.svc, m: f.m || 1 });
    pickClient({ cid: c.id }); S.view = 'client'; S.ctab = 'overview';
  },
  async 'fee-save'() {
    syncFee(); const d = S.drawer.draft;
    const r = await api('fee-save', { fee: { id: d.isNew ? '' : d.id, kind: d.kind, member: d.member, cid: d.cid, svc: d.svc, m: d.m, taskId: d.taskId, stage: d.stage, rule: d.rule, item: d.item, type: d.type, pct: d.pct, amount: d.amount, note: d.note, repeat: d.repeat, acc: d.acc || '' } }, { msg: d.isNew ? 'Fee assigned. Only they and the admins can see it.' : 'Fee updated.' });
    if (r) S.drawer = null;
  },
  'payout-open'(d) { S.modal = { kind: 'payout', member: d.member }; },
  async 'payout-save'() {
    const p = { member: S.modal.member, date: val('po-date'), note: val('po-note'), invoiceNo: val('po-inv'), invoiceDate: val('po-invdate') }, fi = document.getElementById('po-file'), f = fi && fi.files[0];
    if (f) { try { const r = await fetch('/api/vendor-upload?member=' + encodeURIComponent(p.member) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f }), j = await r.json(); if (!r.ok) throw new Error(j.error || 'The upload did not go through.'); p.fileId = j.fileId; p.fileName = f.name; } catch (e) { toast(e.message); return; } }
    const r = await api('payout-create', p, { msg: 'Payment recorded.' }); if (r) S.modal = null;
  },
  'tour-next'() { const n = tourSteps().length; if (S.tour.i < n - 1) { S.tour.i++; drawTour(); return 'skip'; } return ACT['tour-skip'](); },
  'tour-back'() { S.tour.i = Math.max(0, S.tour.i - 1); drawTour(); return 'skip'; },
  'tour-skip'() { const k = S.tour && S.tour.kind; S.tour = null; S.tourEndTab = S.role === 'client' ? S.ptab : ''; if (k && !(D.tours || {})[k]) { D.tours = Object.assign({}, D.tours, { [k]: true }); api('tour-done', { kind: k }, { quiet: true }); } drawTour(); return 'skip'; },
  'tour-start'() { S.menu = null; S.tour = { kind: tourKind(), i: 0 }; },
  'tour-pay'() { S.tour = { kind: 'payouts', i: 0 }; },
  'tour-pay-go'() { S.view = 'earnings'; render(); S.tour = { kind: 'payouts', i: 0 }; },
  'remcfg-open'() { S.modal = { kind: 'remcfg' }; },
  'remcfg-save'() { const v = id => (document.getElementById(id) || {}).value, ck = id => !!(document.getElementById(id) || {}).checked;
    return api('rem-cfg', { cfg: { hour: v('rc-hour'), team: ck('rc-team'), teamBefore: v('rc-tb'), overdueEvery: v('rc-oe'), client: ck('rc-client'), clientAfter: v('rc-ca'), clientEvery: v('rc-ce'), invBefore: v('rc-ib'), invOnDue: v('rc-id') === '1', admin: ck('rc-admin'), weekday: v('rc-wd') } }, { cid: '' }).then(r => { if (r) { S.modal = null; render(); } }); },
  'nudge-open'(d) { S.modal = { kind: 'nudge', id: d.id }; },
  'nudge-send'() { const id = S.modal.id; return api('t-nudge', { id, note: val('nd-note') }, { cid: S.cid, msg: 'Reminder sent.' }).then(r => { if (r) { S.modal = null; render(); } }); },
  'tpost-open'(d) { S.modal = { kind: 'tpost', id: d.id }; },
  'tpost-go'() { const id = S.modal.id, to = +val('tp-to'); return api('t-month', { id, to }, { cid: S.cid }).then(r => { if (r) { S.modal = null; render(); } }); },
  'logo-open'(d) { S.modal = { kind: 'logo', cid: d.cid }; },
  'logo-remove'() { return api('logo-set', { remove: true }, { cid: S.modal.cid }).then(r => { if (r) { S.modal = null; render(); } }); },
  'pic-for'(d) { S.modal = { kind: 'photo', for: { email: d.e, member: d.mid || '', name: d.n, pic: d.p || '' } }; },
  'pic-for-set'(d) { const f = S.modal.for; return api('pic-set', { email: f.email, member: f.member, name: f.name, mode: d.m }, { cid: '' }).then(r => { if (r) { S.modal = null; render(); } }); },
  'photo-open'() { S.menu = null; S.modal = { kind: 'photo' }; },
  'photo-set'(d) { return api('me-pic', { mode: d.m }, { cid: '' }); },
  'help-open'() { S.menu = null; if (S.role === 'client') S.ptab = 'help'; else S.view = 'help'; },
  async 'rfee-go'(d) { const run = S.modal.run; S.modal = null; await run(d.f); },
  'td-open'(d) { S.modal = { kind: 'tdel', cid: S.cid, id: d.id }; },
  async 'td-go'() { const r = await api('t-delete', { id: S.modal.id }, { cid: S.modal.cid, msg: 'Task deleted.' }); if (r) { S.modal = null; ACT['task-back'](); } },
  'tr-open'(d) { S.renaming = d.id; setTimeout(() => { const el = document.getElementById('tr-title'); if (el) { el.focus(); el.select(); } }, 30); },
  'tr-cancel'() { S.renaming = null; },
  async 'tr-save'(d) { const r = await api('t-rename', { id: d.id, title: val('tr-title') }, { msg: 'Task renamed.' }); if (r) S.renaming = null; },
  'pay-open'(d) { S.modal = { kind: 'pay', cid: d.cid, pa: d.pa, m: d.m, id: d.id }; },
  async 'pay-go'() { const M = S.modal, p = { amount: val('py-amt'), ref: val('py-ref'), date: val('py-date'), mode: val('py-mode'), mode2: document.getElementById('py-mode2') ? val('py-mode2') : '', note: val('py-note') }; if (M.id) p.id = M.id; else p.m = +M.m; const r = await api(M.pa, p, { cid: M.cid }); if (r) S.modal = null; },
  'depuse-open'(d) { S.modal = { kind: 'depuse', cid: d.cid }; },
  'depuse-go'() { const v = val('du-inv'), M = S.modal; S.modal = { kind: 'pay', cid: M.cid, pa: v[0] === 'a' ? 'ah-paid' : 'i-paid', m: v[0] === 'm' ? v.slice(2) : '', id: v[0] === 'a' ? v.slice(2) : '', mode: 'deposit', dep: true }; },
  'deprefund-open'(d) { S.modal = { kind: 'deprefund', cid: d.cid }; },
  async 'deprefund-go'() { const r = await api('dep-refund', { amount: val('dr-amt'), date: val('dr-date'), mode: val('dr-mode'), ref: val('dr-ref'), note: val('dr-note') }, { cid: S.modal.cid }); if (r) S.modal = null; },
  'dep-undo'(d) { return api('dep-undo', { id: d.id }, { cid: d.cid }); },
  'bank-open'() { S.modal = { kind: 'bank', back: S.modal && S.modal.kind === 'billnew' ? billDraft() : null }; },
  'bank-save'() { const v = k => val('bk-' + k), back = S.modal.back; return api('me-bank', { bank: { name: v('name'), company: v('company'), address: v('address'), bankName: v('bankName'), accName: v('accName'), accNo: v('accNo'), paynowName: v('paynowName'), paynow: v('paynow') } }, { cid: '' }).then(r => { if (r) { S.modal = back; render(); } }); },
  'bill-new'() { BILLFILE = null; S.modal = { kind: 'billnew' }; },
  'bill-add'(d) { BILLFILE = null; S.modal = { kind: 'billnew', pick: true, for: d.m || '', own: true }; },
  'bill-own'(d) { S.modal = Object.assign(billDraft(), { own: !!d.v }); },
  'bill-preview'() { const M = billDraft(), me = member(S.me) || {}, bk = S.myBank || {}, list = S.fees.filter(f => M.ids.includes(f.id) && billLeft(f) > 0), lines = list.map(f => { const w = feeWhere(f); return { feeId: f.id, amount: billLeft(f), label: cname(w.c) + ' · ' + w.label }; });
    S.modal = { kind: 'doc', type: 'bill', back: M, bill: { no: M.no, date: M.date, period: M.period, note: M.note, lines, total: lines.reduce((a, l) => a + l.amount, 0), from: { name: bk.name || me.name, company: bk.company, address: bk.address, email: '' }, bank: bk } }; },
  'bill-back'() { S.modal = S.modal.back; },
  async 'bill-submit'() {
    const M = billDraft(), p = { feeIds: M.ids, no: M.no, date: M.date, period: M.period, note: M.note }; if (M.for) { p.member = M.for; if (!M.no) { toast('Enter their invoice number.'); return; } }
    if (M.own) { const f = BILLFILE; if (!f) { toast(M.for ? 'Choose the invoice file they sent you.' : 'Choose your invoice file.'); return; } try { const r = await fetch('/api/vendor-upload?member=' + encodeURIComponent(M.for || S.me) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f }), j = await r.json(); if (!r.ok) throw new Error(j.error || 'The upload did not go through.'); p.fileId = j.fileId; p.fileName = f.name; } catch (e) { toast(e.message); return; } }
    const r = await api('bill-submit', p, { cid: '' }); if (r) { BILLFILE = null; S.modal = null; render(); }
  },
  'bill-view'(d) { const b = S.bills.find(z => z.id === d.id); if (b && b.file) { const a = document.createElement('a'); a.href = '/api/bill-file/' + b.id; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return 'skip'; } if (b) S.modal = Object.assign({ kind: 'doc', type: 'bill', bill: b }, d.back && S.modal ? { back: S.modal } : {}); },
  'bill-withdraw'(d) { return api('bill-withdraw', { id: d.id }, { cid: '' }); },
  'bill-approve'(d) { return api('bill-approve', { id: d.id }, { cid: '' }); },
  'bill-query-open'(d) { S.modal = { kind: 'billquery', id: d.id }; },
  'bill-query'() { return api('bill-query', { id: S.modal.id, note: val('bq-note') }, { cid: '' }).then(r => { if (r) { S.modal = null; render(); } }); },
  'bill-pay-open'(d) { S.modal = { kind: 'billpay', id: d.id }; },
  'bill-pay'() { return api('bill-pay', { id: S.modal.id, date: val('bp-date'), note: val('bp-note') }, { cid: '' }).then(r => { if (r) { S.modal = null; render(); } }); },
  'bill-filter'(d) { S.billF = d.f; },
  'q-signed'(d) { return api('q-signed', { name: val('qs-name'), date: val('qs-date') }, { cid: d.cid }).then(r => { if (r) { S.editSigned = false; render(); } }); },
  'q-signed-clear'(d) { return api('q-signed', { clear: true }, { cid: d.cid }).then(() => { S.editSigned = false; render(); }); },
  'q-signed-edit'() { S.editSigned = !S.editSigned; render(); },
  'acc-export'() { S.modal = { kind: 'export', from: TODAY.slice(0, 8) + '01', to: TODAY }; render(); },
  'acc-export-go'() { const from = val('ex-from'), to = val('ex-to'); if (!from || !to || from > to) return toast('Choose a start date before the end date.'); downloadCsv('Gioia accounts ' + from + ' to ' + to + '.csv', accountsCsv(from, to)); S.modal = null; render(); },
  'payout-del'(d) { return api('payout-del', { id: d.id }, { msg: 'Payment removed. Those fees are owing again.' }); },
  async 'fee-del'(d) { const r = await api('fee-del', { id: d.id }, { msg: 'Fee deleted.' }); if (r) S.drawer = null; }
};
document.addEventListener('click', async e => {
  if (!D || !D.me) return;
  if (e.target.closest('.inl')) return;
  const el = e.target.closest('[data-a]');
  if (!el) { if (S.menu && !e.target.closest('.menu')) { S.menu = null; render(); } return; }
  const a = el.dataset.a;
  if (a === 'close-bg' || a === 'close-bg-modal') { if (e.target === el) { if (a === 'close-bg') S.drawer = null; else S.modal = null; render(); } return; }
  if (el.disabled || !ACT[a]) return;
  if (a !== 'menu' && (!el.closest('.menu') || el.closest('.imenu'))) S.menu = null;
  const out = ACT[a](el.dataset);
  if (out === 'skip') return;
  render();
  if (out && out.then) { el.disabled = true; const v = await out; if (v !== 'skip') render(); }
});
const grow = el => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
new MutationObserver(() => document.querySelectorAll('textarea.grow').forEach(grow)).observe(document.getElementById('app'), { childList: true });
document.addEventListener('input', e => { if (e.target.matches && e.target.matches('textarea.grow')) grow(e.target); });
/* Help search: filter the answers in place, without redrawing the page */
document.addEventListener('toggle', e => { if (e.target && e.target.dataset && e.target.dataset.fold === 'cmp') S.cmpOpen = e.target.open; }, true);
document.addEventListener('input', e => {
  if (e.target.id !== 'help-q') return;
  const q = e.target.value.trim().toLowerCase(); let any = false;
  document.querySelectorAll('.helpsec').forEach(sec => { let n = 0; sec.querySelectorAll('details.faq').forEach(d => { const hit = !q || d.textContent.toLowerCase().includes(q); d.hidden = !hit; d.open = !!q && hit; if (hit) n++; }); sec.hidden = !n; if (n) any = true; });
  const none = document.getElementById('help-none'); if (none) none.hidden = any;
});
document.addEventListener('input', e => { if (e.target.id === 'km-text' && S.modal && S.modal.kind === 'kmsg') { S.modal.text = e.target.value; const p = kmPreview(e.target.value), el = document.getElementById('km-prev'); if (p && el) el.textContent = p.text; } });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.kfsel; if (k) { S.kf[k] = e.target.value; render(); } });
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.fq) { S.fq = e.target.value; render(); const el = document.querySelector('[data-fq]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } return; } if (e.target.id === 'gsearch') { S.q = e.target.value; renderSearch(); } else if (e.target.dataset.mtq) { S.mtq = e.target.value; render(); } else if (e.target.dataset.mlq) { S.mlQ = e.target.value; S.mlN = 8; render(); } else if (e.target.dataset.acq) { S.acq = e.target.value; render(); } else if (e.target.dataset.iq) { S.iq = e.target.value; render(); const el = document.querySelector('[data-iq]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } else if (e.target.dataset.afq) { S.afq = e.target.value; render(); } else if (e.target.id === 'kq' || e.target.id === 'slq' || e.target.id === 'kvq') { const id = e.target.id; if (id === 'kq') S.kq = e.target.value; else if (id === 'kvq') S.kvq = e.target.value; else { komSlSync(); S.modal.q = e.target.value; } render(); const el = document.getElementById(id); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } });
async function uploadFiles(key, files) {
  const svcId = key === 'ws' ? S.ws : '', cid = S.cid; let last = null;
  for (const f of files) {
    if (f.size > 25 * 1024 * 1024) { toast('"' + f.name + '" is over 25 MB. Share it as a link instead (Google Drive, Dropbox, WeTransfer…).'); continue; }
    toast('Uploading "' + f.name + '"…');
    try {
      const r = await fetch('/api/upload?cid=' + encodeURIComponent(cid) + '&key=' + encodeURIComponent(key) + '&svc=' + encodeURIComponent(svcId || '') + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: { 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      const j = await r.json(); if (j.error) { toast(j.error); continue; } last = j;
    } catch (err) { toast('The upload did not go through. Check your connection and try again.'); }
  }
  if (last) { adopt(last.state); render(); toast(files.length === 1 ? 'Uploaded to Google Drive.' : 'Files uploaded to Google Drive.'); }
}
document.addEventListener('change', async e => {
  if (e.target && e.target.dataset && e.target.dataset.fup) { const fl = Array.from(e.target.files || []); e.target.value = ''; if (fl.length) fUpload(fl); return; }
  if (e.target && e.target.dataset && e.target.dataset.fdate) { S[e.target.dataset.fdate === 'from' ? 'fFrom' : 'fTo'] = e.target.value; render(); return; }
  // the visit form: choosing the brand or the KOM updates the fee and outlets shown
  if (e.target && e.target.id === 'ls-same') { ['ls-date', 'ls-time'].forEach(id => { const f = document.getElementById(id); if (f) f.disabled = e.target.checked; }); return; }
  if (e.target && e.target.dataset && e.target.dataset.lead) { const t = e.target, d = t.dataset; if (t.value === 'closed') { S.modal = { kind: 'leadclose', cid: d.cid, id: d.lead, name: d.lname }; render(); return; }
    api('lead-status', { id: d.lead, st: t.value, name: d.lname }, { cid: d.cid, msg: d.lname + ': ' + (LEAD_ST.find(z => z[0] === t.value) || [])[1] + '.' }); return; }
  if (e.target && (e.target.id === 'ev-svc' || e.target.id === 'ev-kid' || e.target.id === 'ev-film') && S.modal && S.modal.kind === 'ev') { evSync(); render(); return; }
  // the visit form: a different project shows its own KOMs, brands and fees
  if (e.target && e.target.id === 'ev-cid' && S.modal && S.modal.kind === 'ev') { evSync(); S.modal.kid = undefined; S.modal.svc = undefined; S.modal.kfee = undefined; render(); return; }
  if (e.target.dataset && e.target.dataset.remtoggle) { await api('rem-toggle', { on: e.target.checked }, { cid: '' }); render(); return; }
  if (e.target.dataset && e.target.dataset.rpcover) { const f = e.target.files[0], id = e.target.dataset.rpcover; if (f) { try { const data = await shrinkCover(f); await api('rep-cover', { ym: S.repEdit, id, data }, { msg: 'Cover added.' }); S.repDraft = null; } catch (er) { toast('That picture could not be used. Try a PNG or JPG.', true); } } render(); return; }
  if (e.target.dataset && e.target.dataset.logofile) { const f = e.target.files[0], cid = S.modal && S.modal.cid; if (f && cid) { try { const data = await shrinkLogo(f); const r = await api('logo-set', { data }, { cid }); if (r) S.modal = null; } catch (er) { toast('That logo could not be used. Try a PNG or JPG.'); } } render(); return; }
  if (e.target.dataset && e.target.dataset.picfor) { const f = e.target.files[0], who = S.modal && S.modal.for; if (f && who) { try { const data = await shrinkPhoto(f); const r = await api('pic-set', { email: who.email, member: who.member, name: who.name, mode: 'custom', data }, { cid: '' }); if (r) S.modal = null; } catch (er) { toast('That photo could not be used. Try a JPG or PNG.'); } } render(); return; }
  if (e.target.dataset && e.target.dataset.picfile) { const f = e.target.files[0]; if (f) { try { const data = await shrinkPhoto(f); await api('me-pic', { mode: 'custom', data }, { cid: '' }); } catch (er) { toast('That photo could not be used. Try a JPG or PNG.'); } } render(); return; }
  if (e.target.dataset && e.target.dataset.billfee) { S.modal = billDraft(); render(); return; }
  if (S.modal && S.modal.kind === 'qi' && /^qi-la\d/.test(e.target.id)) { const M = qiSync(), sub = M.lines.reduce((a, l) => a + (+l.amount || 0), 0), g = M.gst === 'excl' ? Math.round(sub * 9) / 100 : 0, el = document.getElementById('qi-total'); if (el) el.textContent = sm2(sub + g); return; }
  if (S.modal && S.modal.kind === 'qi' && /^qi-fa\d/.test(e.target.id)) { qiSync(); return; }
  if (S.modal && S.modal.kind === 'qi' && ['qi-cid', 'qi-gst'].includes(e.target.id)) { qiSync(); render(); return; }
  if (e.target.id === 'lv-buddy') { const on = e.target.checked, b = document.getElementById('lv-buddybox'), p = document.getElementById('lv-spctbox'); if (b) b.style.display = on ? '' : 'none'; if (p) p.style.display = on ? 'none' : ''; return; }
  if (e.target.id === 'lv-streamer' && document.getElementById('lv-srate')) { const ti = tierOf(e.target.value); document.getElementById('lv-srate').value = ti.rate; document.getElementById('lv-spct').value = ti.pct; return; }
  if (e.target.id === 'lv-lead' && document.getElementById('lv-lpct')) { document.getElementById('lv-lpct').value = tierOf(e.target.value).pct; return; }
  if (e.target.id === 'e-live' && S.drawer) { syncSvc(); render(); return; }
  if (e.target.id === 'ns-live' && S.wiz) { wizSync(); render(); return; }
  if (e.target.dataset && e.target.dataset.ctmail) { await api('contact-set', { email: e.target.dataset.ctmail, mail: e.target.checked }, { msg: e.target.checked ? 'Emails on.' : 'Emails off.' }); return; }
  if (e.target.id === 'bn-for' && S.modal && S.modal.kind === 'billnew') { S.modal = Object.assign(billDraft(), { for: e.target.value, ids: null }); render(); return; }
  if (e.target.dataset && e.target.dataset.billfile) { BILLFILE = e.target.files[0] || BILLFILE; S.modal = billDraft(); render(); return; }
  const d = e.target.dataset; if (!D || !D.me) return;
  if (d.depnote) { await api('dep-note', { notes: e.target.value }, { cid: d.depnote, msg: 'Notes saved.' }); render(); return; }
  if (d.briefup) { const c = client(), t = c.tasks.find(z => z.id === d.briefup), fs = [...e.target.files].map(f => new File([f], 'Brief · ' + (t ? t.title : '') + ' · ' + f.name, { type: f.type })); e.target.value = ''; if (fs.length && t) await uploadFiles(t.id, fs); return; }
  if (d.salesup) { const c = client(), t = c.tasks.find(z => z.id === d.salesup), fs = [...e.target.files].map(f => new File([f], 'Sales screenshot · ' + (t ? t.title : '') + ' · ' + f.name, { type: f.type })); e.target.value = ''; if (!fs.length || !t) return;
    await uploadFiles(t.id, fs); const t2 = client().tasks.find(z => z.id === t.id), st = t2 && L.curStage(t2);
    if (st && st.owner === (S.role === 'client' ? 'client' : 'gioia') && /sales/i.test(st.title)) { await api('t-step', { id: t.id }, { quiet: true }); toast('Thank you. The screenshot is with Gioia.'); } return; }
  if (d.up) { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) await uploadFiles(d.up, fs); return; }
  if (d.payqr) { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 600 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, 0, 0, cv.width, cv.height); let u = cv.toDataURL('image/png'); if (u.length > 190000) u = cv.toDataURL('image/jpeg', 0.9); S.payQr = u; render(); toast('Click Save payment details to keep the new QR code.'); }; img.src = r.result; }; r.readAsDataURL(f); return; }
  if (d.dep) { if (d.dep === 'qdp') syncQuoteNew(); else wizSync(); depSync(d.dep); render(); return; }
  if (d.pymode) { S.modal.mode = e.target.value; S.modal.date = val('py-date'); S.modal.amt = val('py-amt'); render(); return; }
  if (d.pat) { S.modal.tid = e.target.value; render(); return; }
  if (d.lass !== undefined) { await changeAssignee(d.lass, e.target.value); render(); return; }
  if (d.lgo !== undefined) { const t = (client() || { tasks: [] }).tasks.find(z => z.id === d.lgo); await api('t-post', { id: d.lgo, date: e.target.value, platform: (t && t.post && t.post.platform) || '' }, { msg: e.target.value ? 'Go-live date set.' + (t && t.post && t.post.platform ? '' : ' Open the task to tick its platforms.') : 'Go-live date cleared.' }); render(); return; }
  if (d.ldue !== undefined) { await api('t-due', { id: d.ldue, due: e.target.value }, { msg: e.target.value ? 'Due date set.' : 'Due date cleared.' }); render(); return; }
  if (d.lst !== undefined) { await api('t-status', { id: d.lst, status: e.target.value }, { msg: 'Status updated.', cid: d.lcid }); render(); return; }
  if (d.lstage !== undefined) { await api('t-stage-set', { id: d.lstage, stage: +e.target.value }, { msg: 'Step updated.', cid: d.lcid }); render(); return; }
  if (d.mlst !== undefined) { S.mlSt = e.target.value; S.mlN = 8; render(); return; }
  if (e.target.id === 'nt-owner') { const as = document.getElementById('nt-as'); if (as) { as.innerHTML = '<option value="">' + (e.target.value === 'client' ? '—' : 'Unassigned') + '</option>' + (e.target.value === 'client' ? '' : teamOpts(as.value, false, e.target.value === 'vendor' ? 'vendor' : 'team')); as.disabled = e.target.value === 'client'; } return; }
  if (d.epref) { await api('email-pref', { on: e.target.checked }, { msg: e.target.checked ? 'Emails are on.' : 'Emails are off. You will still see everything in the app.' }); return; }
  if (d.ts) await api('t-status', { id: d.ts, status: e.target.value });
  else if (d.as) await changeAssignee(d.as, e.target.value);
  else if (d.due) await api('t-due', { id: d.due, due: e.target.value });
  else if (d.desc) await api('t-desc', { id: d.desc, desc: e.target.value }, { msg: 'Description saved. The client sees it on the task.' });
  else if (d.te) await api('team-update', { id: d.te, email: e.target.value }, { msg: 'Email saved.' });
  else if (d.tn) await api('team-update', { id: d.tn, name: e.target.value }, { msg: 'Name saved.' });
  else if (d.trole) { const r = await api('team-update', { id: d.trole, role: e.target.value }, { msg: 'Role updated.' }); if (!r) render(); }
  else if (d.tv) { const [id, k] = d.tv.split('|'); await api('team-update', { id, [k]: e.target.value }, { msg: 'Saved.' }); }
  else if (d.nt) { syncNewTask(); S.drawer[d.nt] = e.target.value; if (d.nt === 'cid') { S.drawer.svc = ''; S.drawer.m = 1; } }
  else if (d.stage) await api('t-stage-set', { id: d.stage, stage: +e.target.value });
  else if (d.tpl !== undefined && d.tpl) { const t = S.templates.find(x => x.id === e.target.value), ta = document.getElementById(d.tpl); if (t && ta) { ta.value = t.steps; if (d.tpl === 'nt-steps' && S.drawer) S.drawer.steps = t.steps; toast('Steps from "' + t.name + '" filled in. Adjust them, then save.'); } e.target.value = ''; return; }
  else if (d.dr) { if (d.dr === 'qdd') syncQuoteNew(); else if (d.dr === 'rnd') rnSync(); else wizSync(); }
  else if (d.rnr) { rnSync(); }
  else if (d.rnadd) { rnSync(); const s = svc(e.target.value); if (s) S.drawer.r.lines.push({ s: clone(s), on: true, price: s.price }); }
  else if (d.wzaid) { wizSync(); S.wiz.aid = e.target.value; }
  else if (e.target.dataset.wzr) { wizSync(); }
  else if (d.sas) { const [id, i] = d.sas.split('|'), t = (client() || { tasks: [] }).tasks.find(z => z.id === id) || {}, prev = ((t.stages || [])[+i] || {}).assignee || ''; await withFee(t, +i, prev, e.target.value, fee => api('t-stage-assign', { id, i: +i, assignee: e.target.value, fee }, { msg: 'Step reassigned.' })); }
  else if (d.sdue) { const [id, i] = d.sdue.split('|'); await api('t-stage-due', { id, i: +i, due: e.target.value }); }
  else if (d.tval) await api('t-value', { id: d.tval, value: e.target.value }, { msg: e.target.value === '' ? 'Value split evenly again.' : 'Task value saved.' });
  else if (d.mtclient) { S.mtClient = e.target.value; }
  else if (d.mtwho) { S.mtWho = e.target.value; }
  else if (d.fe) { const x = S.drawer.draft; syncFee(); if (d.fe === 'repeat') x.repeat = e.target.checked; else if (!['amount', 'pct'].includes(d.fe)) x[d.fe] = e.target.value; if (d.fe === 'cid') { x.svc = ''; x.m = 1; x.taskId = ''; x.stage = ''; } if (d.fe === 'svc') x.m = 1; if (d.fe === 'taskId') x.stage = ''; if (d.fe === 'amount') return; }
  else if (d.acs !== undefined && e.target.dataset.acs) { S.acs = e.target.value; }
  else if (d.callay) { S.calSet = true; calLayers()[d.callay] = e.target.checked; }
  else if (d.calc !== undefined) { S.calC = e.target.value; }
  else if (d.calp !== undefined) { S.calP = e.target.value; }
  else if (d.calpost) { const t = (client() || { tasks: [] }).tasks.find(z => z.id === d.calpost), dt = document.getElementById('tp-date'), pf = [...document.querySelectorAll('.tp-pf:checked')].map(z => z.value).join(', '); if (!dt || !dt.value) { if (e.target.type === 'checkbox') { toast('Choose the go-live date first.'); e.target.checked = false; return; } } await api('t-post', { id: d.calpost, date: dt ? dt.value : '', platform: pf }, { msg: dt && dt.value ? 'Go-live date saved.' : 'Go-live date cleared.' }); }
  else if (e.target.dataset.acf !== undefined) { S.acf = e.target.value; }
  else if (e.target.dataset.apsel) { const p = aPer(); if (p.mode === 'y') p.y = e.target.value; else p.m = e.target.value; }
  else if (e.target.dataset.ppa) { const x = cAll().find(c => c.aid === e.target.value); if (x) S.cid = x.id; }
  else if (e.target.dataset.ist !== undefined && e.target.dataset.ist) { S.ist = e.target.value; }
  else if (e.target.dataset.afc) { S.afc = e.target.value; }
  else if (e.target.dataset.acctproj) { S.cid = e.target.value; S.expSel = ''; }
  else if (e.target.dataset.apmode) { S.apper = { cid: S.cid, mode: e.target.value, k: '' }; }
  else if (e.target.dataset.apk) { S.apper = { cid: S.cid, mode: 'month', k: e.target.value }; }
  else if (e.target.dataset.plp) { const p = S.pl = S.pl || {}, k = e.target.dataset.plp; (p[k] = p[k] || {}).p = e.target.value; }
  else if (e.target.dataset.afs) { S.afs = e.target.value; }
  else if (d.pws) { S.pws = e.target.value; S.ptg = ''; S.pwm = 0; }
  else if (d.qclient) { syncQuoteNew(); const keep = S.drawer; openQuote('new', e.target.value); Object.assign(S.drawer, { q: keep.q, name: keep.name, no: keep.no, welcome: keep.welcome }); }
  else if (d.qproj) { syncQuoteNew(); const keep = S.drawer; if (e.target.value === 'new') { openQuote('new', keep.aid); Object.assign(S.drawer, { q: keep.q, name: '', no: String(S.nextQuote) }); } else openQuote(e.target.value); }
  else if (d.pswitch) { S.cid = e.target.value; if (S.role === 'client') { S.ptab = 'overview'; S.pws = ''; } else if (['ws', 'task'].includes(S.view)) S.view = 'client'; }
  else if (d.qsvc) { syncQuoteNew(); const q = S.drawer.q; q.ids = e.target.checked ? [...q.ids, d.qsvc] : q.ids.filter(x => x !== d.qsvc); }
  else if (d.qf) { syncQuoteNew(); const q = S.drawer.q, k = d.qf; setTimeout(() => { if (S.drawer && S.drawer.q) S.drawer.q.committed = S.drawer.q.months; }); if (k === 'start') { if (e.target.value) q.start = e.target.value; } else { q[k] = Math.max(k === 'discount' ? 0 : 1, Math.floor(+e.target.value || 0)); if (k !== 'discount') q[k] = Math.min(q[k], 24); } if (q.committed > q.months) q.committed = q.months; }
  else return;
  render();
});
/* drag a card between columns (team only) */
/* list view: drag a row up or down to change the order */
document.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('[data-ldrag]'); if (!r || e.target.closest('.inl')) return; S.ldrag = r.dataset.ldrag; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', S.ldrag); } catch (x) {} });
document.addEventListener('dragover', e => { if (!S.ldrag) return; const r = e.target.closest('[data-ldrag]'); if (!r) return; e.preventDefault(); const b = r.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2; document.querySelectorAll('.listrow.dropb,.listrow.dropa').forEach(x => x.classList.remove('dropb', 'dropa')); if (r.dataset.ldrag !== S.ldrag) r.classList.add(after ? 'dropa' : 'dropb'); });
document.addEventListener('drop', async e => { if (!S.ldrag) return; const r = e.target.closest('[data-ldrag]'); e.preventDefault(); const from = S.ldrag; S.ldrag = null; document.querySelectorAll('.listrow.dropb,.listrow.dropa,.listrow.dragging').forEach(x => x.classList.remove('dropb', 'dropa', 'dragging'));
  if (!r || r.dataset.ldrag === from) return; const ids = [...r.parentNode.querySelectorAll('[data-ldrag]')].map(x => x.dataset.ldrag).filter(id => id !== from), b = r.getBoundingClientRect(), at = ids.indexOf(r.dataset.ldrag) + (e.clientY > b.top + b.height / 2 ? 1 : 0);
  ids.splice(at, 0, from); await api('t-reorder', { ids }, { msg: 'Order saved.' }); render(); });
document.addEventListener('dragend', () => { if (!S.ldrag) return; S.ldrag = null; document.querySelectorAll('.listrow.dropb,.listrow.dropa,.listrow.dragging').forEach(x => x.classList.remove('dropb', 'dropa', 'dragging')); });
document.addEventListener('dragstart', e => { const el = e.target.closest('[data-drag]'); if (!el) return; S.drag = el.dataset.drag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', S.drag); } catch (x) {} });
document.addEventListener('dragover', e => { const col = e.target.closest('[data-col]'); if (!col || !S.drag) return; e.preventDefault(); document.querySelectorAll('.col.over').forEach(x => x !== col && x.classList.remove('over')); col.classList.add('over'); });
document.addEventListener('dragleave', e => { const col = e.target.closest('[data-col]'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('over'); });
document.addEventListener('drop', async e => {
  const col = e.target.closest('[data-col]'); if (!col || !S.drag) return; e.preventDefault();
  const t = task(S.drag), to = col.dataset.col; S.drag = null;
  if (!t || COLS.find(x => x[0] === to)[2].includes(t.status)) return render();
  if (staged(t)) { toast('This task follows its steps. Open it to complete or change the current step.'); return render(); }
  const target = to === 'client' ? (t.owner === 'client' ? 'cdraft' : 'creview') : to;
  if (!statusOpts(t).includes(target)) { toast(t.owner === 'client' ? 'Items the client sends go from Pending action to Completed once received.' : 'That status does not apply: this task does not need client approval.'); return render(); }
  await api('t-status', { id: t.id, status: target }); render();
});
document.addEventListener('dragend', () => { S.drag = null; document.querySelectorAll('.col.over').forEach(x => x.classList.remove('over')); });
/* live updates: fetch the latest data every 20 seconds and when the tab comes back into view.
   Changes are shown straight away unless you are typing or have a panel open; then they wait until you finish. */
const SYNC = { sig: '', version: '', pending: null, busy: false, newVersion: false };
function sig(st) { const c = Object.assign({}, st); delete c.version; return JSON.stringify(c); }
function userBusy() {
  const a = document.activeElement, typing = a && a.closest && a.closest('#app') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !['checkbox', 'radio', 'file', 'search'].includes(a.type);
  const unsaved = [...document.querySelectorAll('#app textarea, #app input')].some(el => !['file', 'checkbox', 'radio', 'search'].includes(el.type) && el.value !== el.defaultValue);
  return !!(S.drawer || S.modal || S.menu || S.drag || SYNC.busy || typing || unsaved);
}
function applyPending() {
  if (!SYNC.pending || userBusy()) return;
  const st = SYNC.pending, m = document.querySelector('.main'), top = m ? m.scrollTop : 0, wy = window.scrollY;
  SYNC.pending = null; adopt(st); render();
  const m2 = document.querySelector('.main'); if (m2) m2.scrollTop = top; window.scrollTo(0, wy);
}
async function syncNow() {
  if (!D || !D.me || document.hidden || SYNC.busy) return;
  try {
    const r = await fetch('/api/state', { credentials: 'same-origin' }); if (!r.ok) return; const st = await r.json(); if (st.error) return;
    if (st.version && SYNC.version && st.version !== SYNC.version && !SYNC.newVersion) { SYNC.newVersion = true; showUpdateBar(); }
    const s2 = sig(st); if (s2 === SYNC.sig) return; SYNC.sig = s2; SYNC.pending = st; applyPending();
  } catch (e) { /* offline for a moment: try again next time */ }
}
function showUpdateBar() {
  if (document.getElementById('updbar')) return;
  const b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>A new version of the app is ready.</span><button type="button">Reload</button>';
  b.querySelector('button').addEventListener('click', () => location.reload()); document.body.appendChild(b);
}
setInterval(syncNow, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
window.addEventListener('focus', syncNow);
document.addEventListener('focusout', () => setTimeout(applyPending, 50));
document.addEventListener('click', () => setTimeout(applyPending, 50));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && D && D.me) { if (S.modal) S.modal = null; else if (S.drawer) S.drawer = null; else S.menu = null; render(); } });
load();
/* a photo that will not load (for example a Google address that has expired) falls back to initials */
document.addEventListener('error', e => { const img = e.target; if (img && img.tagName === 'IMG' && img.parentElement && img.parentElement.classList.contains('pic')) { const av = img.parentElement, nm = av.getAttribute('title') || (D && D.me && D.me.name) || '?'; av.classList.remove('pic'); av.textContent = initials(nm); } }, true);
/* @mention suggestions in the comment box: type @ and pick a person; the text keeps "@Full Name" */
(() => {
  let sel = 0, items = [], start = -1;
  const box = () => document.getElementById('mlist'), ta = () => document.querySelector('textarea[data-mention]');
  const hide = () => { const b = box(); if (b) b.hidden = true; items = []; start = -1; };
  const show = t => {
    const c = cAll().find(x => x.id === t.dataset.mention), pos = t.selectionStart, before = t.value.slice(0, pos), m = before.match(/(^|\s)@([^\s@]{0,30})$/);
    if (!c || !m) return hide();
    const q = m[2].toLowerCase(), int = document.getElementById('cm-internal');
    items = mentionables(c, !!(int && int.checked)).filter(p => !q || p.name.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || p.name.toLowerCase().startsWith(q)).slice(0, 6);
    start = pos - m[2].length - 1; sel = Math.min(sel, Math.max(0, items.length - 1));
    const b = box(); if (!b) return; if (!items.length) return hide();
    b.innerHTML = items.map((p, i) => '<button type="button" class="mitem' + (i === sel ? ' on' : '') + '" data-mi="' + i + '">' + (p.key === 'client' ? (client() && client().pic ? '<span class="av pic">' + picImg(client().pic, p.name) + '</span>' : '<span class="av cl">' + esc(initials(p.name)) + '</span>') : avatar(p.key.slice(2))) + '<span><b>' + esc(p.name) + '</b><span class="small muted"> · ' + esc(p.sub) + '</span></span></button>').join('');
    b.hidden = false;
  };
  const pick = i => { const t = ta(), p = items[i]; if (!t || !p || start < 0) return; const end = t.selectionStart, ins = '@' + p.name + ' '; t.value = t.value.slice(0, start) + ins + t.value.slice(end); const at = start + ins.length; t.focus(); t.setSelectionRange(at, at); hide(); };
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('textarea[data-mention]')) { sel = 0; show(e.target); } });
  document.addEventListener('keydown', e => {
    if (!e.target.matches || !e.target.matches('textarea[data-mention]') || !items.length || box().hidden) return;
    if (e.key === 'ArrowDown') { sel = (sel + 1) % items.length; show(e.target); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + items.length) % items.length; show(e.target); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { pick(sel); e.preventDefault(); }
    else if (e.key === 'Escape') { hide(); e.preventDefault(); }
  });
  document.addEventListener('mousedown', e => { const b = e.target.closest && e.target.closest('[data-mi]'); if (b) { e.preventDefault(); pick(+b.dataset.mi); } else if (!(e.target.closest && e.target.closest('#mlist'))) hide(); });
})();
