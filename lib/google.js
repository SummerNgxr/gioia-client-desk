/* Google Workspace connection through a service account:
   - email is sent as EMAIL_FROM (projects@gioia.asia) through the Gmail API, using domain-wide delegation (gmail.send; calendar.events for visit invites)
   - files live in one shared drive (DRIVE_ID) that the service account is a member of */
'use strict';
const crypto = require('crypto');

function makeGoogle({ serviceAccount, emailFrom, driveId, fromName }) {
  let sa = null;
  try { sa = serviceAccount ? JSON.parse(serviceAccount) : null; } catch (e) { console.error('GOOGLE_SERVICE_ACCOUNT is not valid JSON'); }
  const mailReady = !!(sa && sa.private_key && sa.client_email && emailFrom);
  const driveReady = !!(sa && sa.private_key && sa.client_email && driveId);
  const tokens = {};

  const b64url = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  async function token(scope, sub) {
    const key = scope + '|' + (sub || ''), t = tokens[key];
    if (t && t.exp > Date.now() + 60000) return t.token;
    const now = Math.floor(Date.now() / 1000);
    const claim = Object.assign({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }, sub ? { sub } : {});
    const unsigned = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify(claim));
    const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key);
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64url(sig) });
    const j = await r.json();
    if (!r.ok) throw new Error('Google sign-in failed: ' + (j.error_description || j.error || r.status));
    tokens[key] = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
    return j.access_token;
  }
  async function call(url, opt, scope, sub) {
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + await token(scope, sub) }, (opt || {}).headers || {}) }));
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = (j.error && (j.error.message || j.error)) || m; } catch (e) {} throw new Error(m); }
    return r;
  }

  /* ---------- email ---------- */
  const enc = s => '=?UTF-8?B?' + Buffer.from(s).toString('base64') + '?=';
  // inline: pictures shown inside the email (e.g. a PayNow QR), each { cid, type, data (base64) }, referred to as src="cid:<cid>"
  async function sendMail({ to, cc, subject, html, text, replyTo, inline, ics }) {
    // ics: a calendar invite { method: REQUEST|CANCEL, data }; sent as the calendar part (Gmail, Outlook and Apple Mail show Yes/No and add it to the calendar) and as invite.ics
    if (!mailReady) throw new Error('Email is not connected yet.');
    const boundary = 'b' + crypto.randomBytes(8).toString('hex'), rel = 'r' + crypto.randomBytes(8).toString('hex'), pics = (inline || []).filter(z => z && z.cid && z.data);
    const wrap = b => String(b).replace(/(.{76})/g, '$1\r\n');
    const alt = [
      '--' + boundary, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(text || '').toString('base64'),
      '--' + boundary, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(html || '').toString('base64'),
      ...(ics && ics.data ? ['--' + boundary, 'Content-Type: text/calendar; charset=UTF-8; method=' + (ics.method || 'REQUEST'), 'Content-Transfer-Encoding: base64', '', wrap(Buffer.from(ics.data).toString('base64'))] : []),
      '--' + boundary + '--'];
    const head = ['From: ' + enc(fromName || 'Gioia') + ' <' + emailFrom + '>', 'To: ' + to, cc ? 'Cc: ' + String(cc).replace(/[\r\n]/g, '') : '', replyTo ? 'Reply-To: ' + replyTo : '', 'Subject: ' + enc(subject), 'MIME-Version: 1.0'].filter(Boolean);
    const raw = (pics.length
      ? [...head, 'Content-Type: multipart/related; boundary="' + rel + '"', '', '--' + rel, 'Content-Type: multipart/alternative; boundary="' + boundary + '"', '', ...alt,
        ...pics.flatMap(z => ['--' + rel, 'Content-Type: ' + (z.type || 'image/png'), 'Content-Transfer-Encoding: base64', 'Content-ID: <' + z.cid + '>', 'Content-Disposition: inline; filename="' + z.cid + '.' + String(z.type || 'image/png').split('/')[1] + '"', '', wrap(z.data)]), '--' + rel + '--', '']
      : ics && ics.data ? [...head, 'Content-Type: multipart/mixed; boundary="' + rel + '"', '', '--' + rel, 'Content-Type: multipart/alternative; boundary="' + boundary + '"', '', ...alt,
        '--' + rel, 'Content-Type: application/ics; name="invite.ics"', 'Content-Disposition: attachment; filename="invite.ics"', 'Content-Transfer-Encoding: base64', '', wrap(Buffer.from(ics.data).toString('base64')), '--' + rel + '--', '']
      : [...head, 'Content-Type: multipart/alternative; boundary="' + boundary + '"', '', ...alt, '']).join('\r\n');
    await call('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: b64url(raw) }) }, 'https://www.googleapis.com/auth/gmail.send', emailFrom);
  }

  /* ---------- drive ---------- */
  const DS = 'https://www.googleapis.com/auth/drive', all = 'supportsAllDrives=true&includeItemsFromAllDrives=true';
  const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  async function folder(name, parent) {
    // find or create a folder by name inside its parent
    const p = parent || driveId, query = "mimeType='application/vnd.google-apps.folder' and trashed=false and name='" + q(name) + "' and '" + p + "' in parents";
    const r = await (await call('https://www.googleapis.com/drive/v3/files?' + all + '&corpora=drive&driveId=' + driveId + '&fields=files(id,name)&q=' + encodeURIComponent(query), {}, DS)).json();
    if (r.files && r.files[0]) return r.files[0].id;
    const c = await (await call('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [p] }) }, DS)).json();
    return c.id;
  }
  async function folderPath(parts) { let id = driveId; for (const n of parts) id = await folder(String(n).replace(/[\/\\]/g, '-').slice(0, 120) || 'Untitled', id); return id; }
  async function upload(parent, name, mime, buf) {
    const boundary = 'u' + crypto.randomBytes(8).toString('hex');
    const body = Buffer.concat([Buffer.from('--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [parent] }) + '\r\n--' + boundary + '\r\nContent-Type: ' + (mime || 'application/octet-stream') + '\r\n\r\n'), buf, Buffer.from('\r\n--' + boundary + '--')]);
    return (await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body }, DS)).json();
  }
  async function download(id) { return call('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media&supportsAllDrives=true', {}, DS); }
  async function list(parent) { const query = "'" + parent + "' in parents and trashed=false"; return ((await (await call('https://www.googleapis.com/drive/v3/files?' + all + '&corpora=drive&driveId=' + driveId + '&orderBy=name&pageSize=200&fields=files(id,name)&q=' + encodeURIComponent(query), {}, DS)).json()).files) || []; }
  // move to the shared drive's trash (a content manager can do this; deleting for good needs a manager)
  async function trash(id) { await call('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?supportsAllDrives=true', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }, DS); }
  async function remove(id) { await call('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?supportsAllDrives=true', { method: 'DELETE' }, DS); }

  // start-up check, without sending anything: can it sign in for email, and can it see the shared drive?
  async function check() {
    const out = { mail: mailReady ? 'configured' : 'not configured', drive: driveReady ? 'configured' : 'not configured' };
    if (mailReady) { try { await token('https://www.googleapis.com/auth/gmail.send', emailFrom); out.mail = 'ok, sending as ' + emailFrom; } catch (e) { out.mail = 'FAILED: ' + e.message; } }
    if (driveReady) { try { const r = await (await call('https://www.googleapis.com/drive/v3/drives/' + encodeURIComponent(driveId) + '?fields=name', {}, DS)).json(); out.drive = 'ok, shared drive "' + r.name + '"'; } catch (e) { out.drive = 'FAILED: ' + e.message; } }
    return out;
  }
  // a Google Sheet shared (view-only) with the service account: every row of its first tab.
  // Read through the Drive connection (exported as CSV), so the separate Sheets API does not have to be switched on.
  function parseCsv(t) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < t.length; i++) { const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; continue; }
      if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += ch; }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  async function sheetRows(id) {
    if (!(sa && sa.private_key)) throw new Error('Google is not connected');
    const r = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '/export?mimeType=text%2Fcsv&supportsAllDrives=true', { headers: { Authorization: 'Bearer ' + await token(DS) } });
    if (!r.ok) { const t = await r.text(); console.error('Leads sheet ' + r.status + ' for ' + id + ': ' + t.slice(0, 600));
      if (/Export only supports|fileNotExportable|not supported/i.test(t)) throw new Error('This file is an Excel (.xlsx) file, not a Google Sheet. In Google Sheets choose File > Save as Google Sheets, share the new sheet and link that one.');
      throw new Error(r.status === 403 || r.status === 404 ? 'The portal cannot open this sheet. Share it (Viewer) with ' + sa.client_email + ', then click Check now.' : 'Drive ' + r.status + ': ' + t.slice(0, 160)); }
    return parseCsv((await r.text()).replace(/^\uFEFF/, ''));
  }
  // a visit's event on the sender's own calendar; Google sends the invitation, updates and cancellation to the guests (sendUpdates=all).
  // Needs the calendar.events scope added to the service account's domain-wide delegation; until then this throws and the portal emails the invite instead.
  let calOff = 0;
  async function calendar(kind, id, ev) {
    if (!mailReady) throw new Error('Google is not connected');
    const base = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', q = '?sendUpdates=all', sc = 'https://www.googleapis.com/auth/calendar.events';
    if (kind === 'cancel') { if (!id) throw new Error('No calendar event to cancel'); const r = await fetch(base + '/' + encodeURIComponent(id) + q, { method: 'DELETE', headers: { Authorization: 'Bearer ' + await token(sc, emailFrom) } }); if (!r.ok && r.status !== 410 && r.status !== 404) throw new Error('Calendar ' + r.status); return id; }
    if (calOff > Date.now()) throw new Error('No calendar access yet');
    let res; try { res = await call(kind === 'update' && id ? base + '/' + encodeURIComponent(id) + q : base + q, { method: kind === 'update' && id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ev) }, sc, emailFrom); }
    catch (e) { if (/sign-in failed|unauthorized|access_denied|403|insufficient/i.test(e.message)) calOff = Date.now() + 10 * 60000; throw e; } // no access yet: stop asking for 10 minutes
    const j = await res.json(); return j.id || id;
  }
  return { calendar, sheetRows, check, mailReady, driveReady, sendMail, folderPath, upload, download, list, remove, trash, account: sa ? sa.client_email : '' };
}
module.exports = makeGoogle;
