'use strict';
// SENTINEL 3D — API serverless (Vercel) sur Postgres (Neon ou Supabase). Aucune dépendance.
const crypto = require('crypto');
const SB = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const ADMIN = process.env.ADMIN_KEY || '';
const HOOK = process.env.PAY_WEBHOOK_SECRET || '';
const PAYINFO = process.env.PAY_INFO || 'Contactez l’administrateur pour régler votre abonnement.';
const DAY = 864e5;
const PRIV = ['cbp', 'cdc'];
const ROLES = ['pomp', 'prev', 'cbp', 'cdc', 'arch', 'prop', 'chan'];
const DECS = ['Visite de contrôle', 'Mise en demeure', 'Fermeture administrative', 'Avis favorable', 'Classement sans suite'];
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

// ---- Accès base : Postgres serverless (Neon) par HTTP, ou PostgREST (Supabase) si configuré
const DBURL = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING || '';
const COL = /^[a-z_]+$/;
const JSONC = new Set(['data', 'members', 'model', 'state', 'st', 'v']), ARRC = new Set(['member_emails']);
const pgArr = a => '{' + a.map(x => '"' + String(x).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',') + '}';
const parseArr = s => { s = String(s).trim(); if (s === '{}') return []; return s.slice(1, -1).split(',').map(x => x.replace(/^"|"$/g, '').replace(/\\(.)/g, '$1')); };
function bind(col, v, ps) {
  if (JSONC.has(col)) { ps.push(JSON.stringify(v)); return '$' + ps.length + '::jsonb'; }
  if (ARRC.has(col)) { ps.push(pgArr(v)); return '$' + ps.length + '::text[]'; }
  ps.push(v == null ? null : String(v)); return '$' + ps.length;
}
const col = c => { if (!COL.test(c)) throw new Error('colonne invalide'); return '"' + c + '"'; };
function whereSql(params, ps) {
  const w = [];
  for (const [k, v] of Object.entries(params || {})) {
    if (k === 'select' || k === 'order' || k === 'limit') continue;
    if (k === 'or') {
      const m = /^\(owner\.eq\.(.+),member_emails\.cs\.\{(.+)\}\)$/.exec(v);
      if (!m) throw new Error('filtre invalide');
      ps.push(m[1]); const i = ps.length;
      w.push('("owner" = $' + i + ' OR "member_emails" @> ARRAY[$' + i + ']::text[])'); continue;
    }
    const m = /^(eq|neq|gt|lt|in)\.([\s\S]*)$/.exec(v);
    if (!m) throw new Error('filtre invalide');
    if (m[1] === 'in') {
      const list = m[2].replace(/^\(|\)$/g, '').split(',');
      w.push(col(k) + ' in (' + list.map(x => bind(k, x, ps)).join(',') + ')');
    } else w.push(col(k) + ' ' + { eq: '=', neq: '<>', gt: '>', lt: '<' }[m[1]] + ' ' + bind(k, m[2], ps));
  }
  return w.length ? ' where ' + w.join(' and ') : '';
}
function toSql(method, table, params, body, prefer) {
  if (!/^sentinel_[a-z]+$/.test(table)) throw new Error('table invalide');
  const ps = []; let query, rows = false;
  if (method === 'GET') {
    const sel = (params.select || '*') === '*' ? '*' : params.select.split(',').map(col).join(',');
    query = 'select ' + sel + ' from ' + table + whereSql(params, ps);
    if (params.order) { const [c, d] = params.order.split('.'); query += ' order by ' + col(c) + (d === 'desc' ? ' desc' : ' asc'); }
    if (params.limit) query += ' limit ' + (parseInt(params.limit, 10) || 1);
    rows = true;
  } else if (method === 'POST') {
    const list = Array.isArray(body) ? body : [body], cols = Object.keys(list[0]);
    const vals = list.map(r => '(' + cols.map(c => bind(c, r[c], ps)).join(',') + ')').join(',');
    query = 'insert into ' + table + ' (' + cols.map(col).join(',') + ') values ' + vals;
  } else if (method === 'PATCH') {
    const set = Object.keys(body).map(c => col(c) + ' = ' + bind(c, body[c], ps)).join(', ');
    query = 'update ' + table + ' set ' + set + whereSql(params, ps);
    if (prefer === 'return=representation') { query += ' returning *'; rows = true; }
  } else if (method === 'DELETE') {
    query = 'delete from ' + table + whereSql(params, ps);
  } else throw new Error('méthode invalide');
  return { query, params: ps, rows };
}
function fixRows(r) {
  const types = {}; (r.fields || []).forEach(f => { types[f.name] = f.dataTypeID; });
  return (r.rows || []).map(row => {
    const o = {};
    for (const k of Object.keys(row)) {
      let v = row[k]; const t = types[k];
      if (v != null) {
        if ([20, 21, 23, 700, 701, 1700].includes(t)) v = Number(v);
        else if (t === 16) v = v === true || v === 't' || v === 'true';
        else if ((t === 3802 || t === 114) && typeof v === 'string') v = JSON.parse(v);
        else if (t === 1009 && typeof v === 'string') v = parseArr(v);
      }
      o[k] = v;
    }
    return o;
  });
}
const SCHEMA = [
  'create table if not exists sentinel_users (email text primary key, data jsonb not null)',
  'create table if not exists sentinel_sessions (h text primary key, email text not null, exp bigint not null)',
  'create index if not exists sentinel_sessions_exp on sentinel_sessions (exp)',
  'create table if not exists sentinel_rl (k text not null, t bigint not null)',
  'create index if not exists sentinel_rl_kt on sentinel_rl (k, t)',
  'create table if not exists sentinel_fiches (id bigint primary key, byemail text not null, s text not null, data jsonb not null)',
  'create index if not exists sentinel_fiches_s on sentinel_fiches (s)',
  'create index if not exists sentinel_fiches_by on sentinel_fiches (byemail)',
  "create table if not exists sentinel_projects (id text primary key, owner text not null, name text not null, members jsonb not null default '[]', member_emails text[] not null default '{}', rev integer not null default 1, updated bigint not null, data jsonb not null)",
  'create index if not exists sentinel_projects_owner on sentinel_projects (owner)',
  'create index if not exists sentinel_projects_members on sentinel_projects using gin (member_emails)',
  'create table if not exists sentinel_mc (id bigint generated always as identity primary key, pid text not null, d text not null, u text not null, r text not null, t text not null)',
  'create index if not exists sentinel_mc_pid on sentinel_mc (pid, id)',
  'create table if not exists sentinel_devices (id text primary key, email text not null default \'\', ua text not null default \'\', phone text not null default \'\', app text not null default \'web\', ver text not null default \'\', first bigint not null, last bigint not null)',
  'create index if not exists sentinel_devices_last on sentinel_devices (last)',
  'create table if not exists sentinel_cfg (k text primary key, v jsonb not null)',
  'create table if not exists sentinel_pay (id bigint generated always as identity primary key, email text not null, months int not null, src text not null, note text not null default \'\', at bigint not null)',
  "create table if not exists sentinel_sims (id text primary key, owner text not null, name text not null, members jsonb not null default '[]', member_emails text[] not null default '{}', live boolean not null default false, ver bigint not null default 0, updated bigint not null, nf int not null default 0, lastf bigint not null default 0, model jsonb not null, state jsonb)",
  'create index if not exists sentinel_sims_owner on sentinel_sims (owner)',
  'create index if not exists sentinel_sims_members on sentinel_sims using gin (member_emails)',
  'create table if not exists sentinel_frames (id bigint generated always as identity primary key, sid text not null, n int not null, t bigint not null, st jsonb not null)',
  'create index if not exists sentinel_frames_sid on sentinel_frames (sid, n)'
];
let schemaOk = false;
async function neon(payload) {
  const host = new URL(DBURL).host;
  const r = await fetch('https://' + host + '/sql', { method: 'POST', headers: { 'content-type': 'application/json', 'Neon-Connection-String': DBURL }, body: JSON.stringify(payload) });
  const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch (e) { j = { message: txt }; }
  if (!r.ok) { const e = new Error('db ' + r.status + ' ' + String(j.message || txt).slice(0, 300)); e.pg = j.code; e.status = j.code === '23505' ? 409 : 500; throw e; }
  return j;
}
async function qNeon(method, table, params, body, prefer) {
  const s = toSql(method, table, params || {}, body, prefer);
  const run = () => neon({ query: s.query, params: s.params });
  let j;
  try { j = await run(); }
  catch (e) {
    if (e.pg !== '42P01' || schemaOk) throw e;
    await neon({ queries: SCHEMA.map(query => ({ query, params: [] })) }); schemaOk = true;
    j = await run();
  }
  return s.rows ? fixRows(j) : null;
}
async function q(method, table, params, body, prefer) {
  if (DBURL) return qNeon(method, table, params, body, prefer);
  if (!SB || !KEY) { const e = new Error('Base de données non configurée'); e.status = 503; throw e; }
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  const h = { apikey: KEY, 'content-type': 'application/json' };
  if (KEY.startsWith('eyJ')) h.authorization = 'Bearer ' + KEY;
  if (prefer) h.prefer = prefer;
  const r = await fetch(SB + '/rest/v1/' + table + qs, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  if (!r.ok) { const e = new Error('db ' + r.status + ' ' + txt.slice(0, 300)); e.status = r.status; throw e; }
  return txt ? JSON.parse(txt) : null;
}
const REP = 'return=representation', MIN = 'return=minimal';
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const eqs = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const hashPin = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString('hex');
const clip = (x, n) => String(x == null ? '' : x).slice(0, n);

// ---- Abonnement
const days = u => Math.floor((Date.now() - u.d0) / DAY);
const paid = u => !!(u.paid_until && u.paid_until > Date.now());
const access = u => paid(u) ? 'full' : days(u) < 30 ? 'full' : days(u) < 45 ? 'demo' : 'exp';
const view = (u, email) => ({ email, n: u.n, r: u.r, d0: u.d0, days: days(u), paid: paid(u), paid_until: u.paid_until || 0, access: access(u) });

// ---- Limitation de débit (table sentinel_rl)
async function limited(k, max, win) {
  const r = await q('GET', 'sentinel_rl', { k: 'eq.' + k, t: 'gt.' + (Date.now() - win), select: 't' });
  return r.length >= max;
}
const hit = k => q('POST', 'sentinel_rl', null, { k, t: Date.now() }, MIN);

// ---- Utilisateurs et sessions
const getU = async e => { const r = await q('GET', 'sentinel_users', { email: 'eq.' + e, select: 'data' }); return r[0] ? r[0].data : null; };
const putU = (e, d) => q('PATCH', 'sentinel_users', { email: 'eq.' + e }, { data: d }, MIN);
async function newSession(email) {
  const t = crypto.randomBytes(24).toString('hex');
  await q('POST', 'sentinel_sessions', null, { h: sha(t), email, exp: Date.now() + 30 * DAY }, MIN);
  q('DELETE', 'sentinel_sessions', { exp: 'lt.' + Date.now() }, undefined, MIN).catch(() => {});
  q('DELETE', 'sentinel_rl', { t: 'lt.' + (Date.now() - DAY) }, undefined, MIN).catch(() => {});
  return t;
}
async function authUser(req) {
  const m = /^Bearer (\w{40,})$/.exec(req.headers.authorization || '');
  if (!m) return null;
  const r = await q('GET', 'sentinel_sessions', { h: 'eq.' + sha(m[1]), exp: 'gt.' + Date.now(), select: 'email' });
  if (!r[0]) return null;
  const u = await getU(r[0].email);
  return u && !u.susp ? { email: r[0].email, u } : null;
}
const isAdmin = req => ADMIN && eqs(req.headers['x-admin-key'] || '', ADMIN);

// ---- Fiches de prévention
function fq(a, extra) {
  const p = Object.assign({ select: 'id,s,data', order: 'id.desc', limit: '200' }, extra || {});
  if (a.u.r === 'prev') p.byemail = 'eq.' + a.email;
  else if (a.u.r === 'cbp') p.s = 'neq.Brouillon';
  else if (a.u.r === 'cdc') p.s = 'in.(Transmise,Décidée)';
  else return null;
  return p;
}
const outF = x => Object.assign({}, x.data, { id: x.id, s: x.s });

// ---- Projets (bâtiments)
const lvl = (pr, a) => pr.owner === a.email ? 'owner' : ((pr.members || []).find(m => m.email === a.email) || {}).level || null;
async function pOut(pr, a, full) {
  const o = { id: pr.id, name: pr.name, owner: pr.owner_n || pr.owner, lvl: lvl(pr, a), rev: pr.rev, updated: pr.updated };
  if (full) {
    o.data = pr.data;
    if (o.lvl === 'owner') o.members = await Promise.all((pr.members || []).map(async m => { const u = await getU(m.email); return { email: m.email, level: m.level, n: u ? u.n : m.email }; }));
  }
  return o;
}
function validData(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.G) || d.G.length !== 3) return false;
  if (!Number.isInteger(d.W) || !Number.isInteger(d.H) || d.W < 8 || d.W > 96 || d.H < 8 || d.H > 60) return false;
  if (!d.G.every(g => Array.isArray(g) && g.length === d.H && g.every(r => Array.isArray(r) && r.length === d.W && r.every(c => Number.isInteger(c) && c >= 0 && c <= 4)))) return false;
  return JSON.stringify(d).length < 2.5e6;
}
const getP = async id => (await q('GET', 'sentinel_projects', { id: 'eq.' + id, select: '*' }))[0] || null;
const ownerName = async e => { const u = await getU(e); return u ? u.n : e; };

// ---- Réponses
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(obj));
}
async function body(req) {
  let b = req.body;
  if (b === undefined || b === null) {
    const c = []; let n = 0;
    for await (const d of req) { n += d.length; if (n > 4e6) throw new Error('Requête trop volumineuse'); c.push(d); }
    b = c.length ? Buffer.concat(c).toString() : '';
  }
  if (Buffer.isBuffer(b)) b = b.toString();
  if (typeof b === 'string') { try { return b ? JSON.parse(b) : {}; } catch (e) { throw new Error('JSON invalide'); } }
  return b || {};
}

// ---- Configuration partagée et journal des paiements
const getCfg = async k => { const r = await q('GET', 'sentinel_cfg', { k: 'eq.' + k, select: 'v' }); return r[0] ? r[0].v : null; };
const setCfg = async (k, v) => { const r = await q('PATCH', 'sentinel_cfg', { k: 'eq.' + k }, { v }, REP); if (!r.length) await q('POST', 'sentinel_cfg', null, { k, v }, MIN); };
const logPay = (email, months, src, note) => q('POST', 'sentinel_pay', null, { email, months, src, note: note || '', at: Date.now() }, MIN);
async function admGate(req, ip) {
  if (!ADMIN) return [503, 'Clé administrateur non configurée : ajoutez la variable ADMIN_KEY dans Vercel.'];
  const k = 'adm' + ip;
  if (await limited(k, 8, 9e5)) return [429, 'Trop d’essais. Réessayez dans 15 minutes.'];
  if (isAdmin(req)) return null;
  await hit(k); return [403, 'Clé administrateur incorrecte.'];
}

// ---- Console de commandes (manuelle, ou traduite par une IA puis validée par l'administrateur)
const AIDE = ['aide · cette liste', 'stats · chiffres généraux', 'users [texte] · comptes (filtre facultatif)', 'online · appareils connectés (2 min)', 'devices · appareils installés',
  'activer <email> [mois] · active l’abonnement', 'revoquer <email> · retire l’abonnement', 'role <email> <pomp|prev|cbp|cdc|arch|prop|chan>', 'suspendre <email> · reactiver <email>',
  'supprimer <email> · supprime le compte (confirmation)', 'diffuser <texte> · message à tous les écrans', 'maj <texte> · demande de mise à jour affichée sur tous les écrans', 'retirer · efface le message en cours', 'ia <off|claude|gemini> · mode de la console'];
const CMDS = ['aide', 'stats', 'users', 'online', 'devices', 'activer', 'revoquer', 'role', 'suspendre', 'reactiver', 'supprimer', 'diffuser', 'maj', 'retirer', 'ia'];
async function runCmd(line, confirm) {
  const t = String(line).trim().split(/\s+/), c = (t.shift() || '').toLowerCase(), rest = t.join(' ');
  if (!CMDS.includes(c)) return ['Commande inconnue. Tapez « aide ».'];
  const need = async () => { const em = (t[0] || '').toLowerCase(); const u = EMAIL.test(em) && await getU(em); return u ? [em, u] : null; };
  if (c === 'aide') return AIDE;
  if (c === 'stats') {
    const us = await q('GET', 'sentinel_users', { select: 'email,data', limit: '5000' }), dv = await q('GET', 'sentinel_devices', { select: 'app,last', limit: '5000' });
    const acc = { full: 0, demo: 0, exp: 0 }; let pd = 0; us.forEach(r => { acc[access(r.data)]++; if (paid(r.data)) pd++; });
    return [`Comptes : ${us.length} (abonnés ${pd} · essai ${acc.full - pd} · démo ${acc.demo} · expirés ${acc.exp})`, `Appareils : ${dv.length} (APK ${dv.filter(d => d.app === 'apk').length}) · connectés maintenant : ${dv.filter(d => Date.now() - d.last < 150000).length}`];
  }
  if (c === 'users') {
    const us = (await q('GET', 'sentinel_users', { select: 'email,data', limit: '2000' })).filter(r => !rest || (r.email + ' ' + r.data.n).toLowerCase().includes(rest.toLowerCase()));
    return [us.length + ' compte(s)'].concat(us.slice(0, 40).map(r => `${r.email} · ${r.data.n} · ${r.data.r} · ${r.data.susp ? 'SUSPENDU' : paid(r.data) ? 'abonné' : access(r.data)}`));
  }
  if (c === 'online' || c === 'devices') {
    const dv = await q('GET', 'sentinel_devices', { select: '*', order: 'last.desc', limit: '200' }), L = c === 'online' ? dv.filter(d => Date.now() - d.last < 150000) : dv;
    return [L.length + ' appareil(s)'].concat(L.slice(0, 40).map(d => `${d.phone || 'inconnu'} · ${d.app} · ${d.email || 'non connecté'} · vu il y a ${Math.round((Date.now() - d.last) / 60000)} min`));
  }
  if (c === 'retirer') { await setCfg('notice', null); return ['Message retiré.']; }
  if (c === 'diffuser' || c === 'maj') {
    if (!rest) return ['Texte manquant.'];
    await setCfg('notice', { id: Date.now(), msg: clip(rest, 500), kind: c === 'maj' ? 'update' : 'info', at: Date.now() });
    return [c === 'maj' ? 'Demande de mise à jour diffusée à tous les appareils.' : 'Message diffusé à tous les appareils.'];
  }
  if (c === 'ia') { if (!['off', 'claude', 'gemini'].includes(t[0])) return ['Utilisez : ia off | ia claude | ia gemini']; await setCfg('ai', { mode: t[0] }); return ['Console : ' + (t[0] === 'off' ? 'mode manuel' : 'IA ' + t[0])]; }
  const x = await need(); if (!x) return ['Compte introuvable (e-mail attendu en premier argument).'];
  const [em, u] = x;
  if (c === 'activer') { const mo = Math.min(36, Math.max(1, +t[1] || 1)); u.paid_until = Math.max(Date.now(), u.paid_until || 0) + mo * 30 * DAY; await putU(em, u); await logPay(em, mo, 'admin', 'console'); return [`${em} : abonnement actif jusqu’au ${new Date(u.paid_until).toISOString().slice(0, 10)}`]; }
  if (c === 'revoquer') { u.paid_until = 0; await putU(em, u); return [em + ' : abonnement retiré.']; }
  if (c === 'role') { if (!ROLES.includes(t[1])) return ['Rôle inconnu.']; u.r = t[1]; await putU(em, u); return [`${em} : rôle ${t[1]}`]; }
  if (c === 'suspendre') { u.susp = true; await putU(em, u); await q('DELETE', 'sentinel_sessions', { email: 'eq.' + em }, undefined, MIN); return [em + ' : compte suspendu et déconnecté.']; }
  if (c === 'reactiver') { delete u.susp; await putU(em, u); return [em + ' : compte réactivé.']; }
  if (c === 'supprimer') {
    if (!confirm) return ['CONFIRMATION REQUISE : supprimer définitivement ' + em];
    await q('DELETE', 'sentinel_sessions', { email: 'eq.' + em }, undefined, MIN); await q('DELETE', 'sentinel_users', { email: 'eq.' + em }, undefined, MIN); return [em + ' : compte supprimé.'];
  }
  return ['Commande inconnue.'];
}
const AI_SYS = 'Tu es l’assistant d’administration de l’application SENTINEL 3D. Traduis la demande de l’administrateur en commandes EXACTEMENT de cette liste, sans inventer d’option :\n' + AIDE.join('\n') + '\nRéponds UNIQUEMENT avec un tableau JSON de chaînes (une commande par élément, 10 maximum), par exemple ["activer paul@x.ci 3","diffuser Réunion demain 8h"]. Si la demande est impossible avec ces commandes, réponds []. N’exécute rien : tu proposes seulement. Aucune autre phrase.';
async function aiPlan(text) {
  const cfg = (await getCfg('ai')) || {}, mode = cfg.mode || 'off';
  if (mode === 'off') return { error: 'Mode manuel : activez Claude ou Gemini pour utiliser l’IA.' };
  let out = '';
  if (mode === 'claude') {
    const key = process.env.ANTHROPIC_API_KEY; if (!key) return { error: 'Variable ANTHROPIC_API_KEY absente dans Vercel.' };
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 500, system: AI_SYS, messages: [{ role: 'user', content: text }] }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) return { error: 'Claude : ' + clip((j.error && j.error.message) || r.status, 160) };
    out = ((j.content || [])[0] || {}).text || '';
  } else {
    const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY; if (!key) return { error: 'Variable GEMINI_API_KEY absente dans Vercel.' };
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (process.env.GEMINI_MODEL || 'gemini-2.5-flash') + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: AI_SYS }] }, contents: [{ role: 'user', parts: [{ text }] }] }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) return { error: 'Gemini : ' + clip((j.error && j.error.message) || r.status, 160) };
    out = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(x => x.text || '').join('');
  }
  let plan = []; try { const m = /\[[\s\S]*\]/.exec(out); plan = JSON.parse(m ? m[0] : '[]'); } catch (e) { return { error: 'Réponse de l’IA illisible.' }; }
  plan = plan.filter(x => typeof x === 'string' && CMDS.includes(x.trim().split(/\s+/)[0].toLowerCase())).slice(0, 10).map(x => clip(x, 300));
  return { plan, provider: mode };
}

const STUDIO_SYS = 'Tu es l’assistant de conception de SENTINELLE 5D (plans de bâtiments, mobilier, sécurité incendie). Traduis la demande en actions JSON. Réponds UNIQUEMENT par un objet {"say":"réponse courte en français","actions":[...]}. Actions possibles (distances en mètres depuis le coin haut-gauche du plan, étage f = 0,1,2) : {"op":"template","name":"maison|bureaux|entrepot|vide"}, {"op":"room","f":0,"x":2,"y":2,"w":5,"h":4}, {"op":"item","id":"canape|fauteuil|tablebasse|tv|biblio|lit|armoire|chevet|commode|cuisiniere|frigo|plan|evier|table|chaise|bureau|fauteuilb|etagere|archives|imprimante|palette|rayonnage|futs|bouteille|tableau|groupe|chaudiere|clim|arbre|haie|voiture|cloture|banc|citerne","f":0,"x":3,"y":3,"r":0}, {"op":"door","f":0,"x":4,"y":2,"cf":0|30|60|90}, {"op":"window","f":0,"x":4,"y":2}, {"op":"equip","k":"ext|hyd|sec","f":0,"x":3,"y":3}, {"op":"people","k":"emp|vic|pomp","f":0,"x":3,"y":3}, {"op":"test"}, {"op":"view","mode":"holo|photo"}. Maximum 25 actions. Ne rien inventer d’autre.';
async function aiText(sys, text, maxTok) {
  const cfg = (await getCfg('ai')) || {}, mode = cfg.mode || 'off';
  if (mode === 'off') return { error: 'off' };
  if (mode === 'claude') {
    const key = process.env.ANTHROPIC_API_KEY; if (!key) return { error: 'ANTHROPIC_API_KEY absente.' };
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: maxTok || 900, system: sys, messages: [{ role: 'user', content: text }] }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) return { error: 'Claude : ' + clip((j.error && j.error.message) || r.status, 160) };
    return { text: ((j.content || [])[0] || {}).text || '', provider: mode };
  }
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY; if (!key) return { error: 'GEMINI_API_KEY absente.' };
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (process.env.GEMINI_MODEL || 'gemini-2.5-flash') + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text }] }] }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) return { error: 'Gemini : ' + clip((j.error && j.error.message) || r.status, 160) };
  return { text: (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(x => x.text || '').join(''), provider: mode };
}

async function route(req, res) {
  const url = new URL(req.url, 'http://x'), rp = url.searchParams.get('__p'), p = (rp !== null ? '/api/' + rp : url.pathname).replace(/\/+$/, ''), m = req.method;
  const ip = clip((req.headers['x-forwarded-for'] || '').split(',')[0].trim(), 60) || 'ip';
  if (p === '/api/ping') return send(res, 200, { ok: true });

  if (p === '/api/register' && m === 'POST') {
    if (await limited('reg' + ip, 20, 36e5)) return send(res, 429, { error: 'Trop de tentatives, réessayez plus tard.' });
    await hit('reg' + ip);
    const b = await body(req), email = clip(b.email, 120).trim().toLowerCase(), pin = String(b.pin || '');
    if (!EMAIL.test(email)) return send(res, 400, { error: 'E-mail invalide.' });
    if (pin.length < 6) return send(res, 400, { error: 'Le code doit contenir au moins 6 caractères.' });
    if (!clip(b.name, 80).trim()) return send(res, 400, { error: 'Nom requis.' });
    if (!ROLES.includes(b.role) || PRIV.includes(b.role)) return send(res, 400, { error: 'Rôle non disponible à l’inscription : les rôles de chef sont attribués par l’administrateur.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const u = { n: clip(b.name, 80).trim(), r: b.role, salt, h: hashPin(pin, salt), d0: Date.now(), paid_until: 0 };
    try { await q('POST', 'sentinel_users', null, { email, data: u }, MIN); }
    catch (e) { if (e.status === 409) return send(res, 409, { error: 'Compte déjà existant.' }); throw e; }
    return send(res, 200, { token: await newSession(email), user: view(u, email) });
  }

  if (p === '/api/login' && m === 'POST') {
    const b = await body(req), email = clip(b.email, 120).trim().toLowerCase(), key = 'log' + ip + email;
    if (!EMAIL.test(email)) return send(res, 401, { error: 'Identifiants incorrects.' });
    if (await limited(key, 5, 9e5)) return send(res, 429, { error: 'Trop d’essais. Réessayez dans 15 minutes.' });
    const u = await getU(email);
    if (!u || !eqs(u.h, hashPin(String(b.pin || ''), u.salt))) { await hit(key); return send(res, 401, { error: 'Identifiants incorrects.' }); }
    if (u.susp) return send(res, 403, { error: 'Compte suspendu. Contactez l’administrateur.' });
    return send(res, 200, { token: await newSession(email), user: view(u, email) });
  }

  // ---- Appareils : chaque installation signale sa présence et reçoit les messages de l'administrateur
  if (p === '/api/hello' && m === 'POST') {
    const b = await body(req), id = /^[A-Za-z0-9_-]{8,48}$/.test(String(b.id || '')) ? String(b.id) : null;
    if (!id) return send(res, 400, { error: 'Identifiant appareil invalide.' });
    const a0 = await authUser(req), row = { ua: clip(b.ua, 220), phone: clip(b.model, 60), app: ['apk', 'pwa', 'web'].includes(b.app) ? b.app : 'web', ver: clip(b.ver, 20), last: Date.now() };
    if (a0) row.email = a0.email;
    const r = await q('PATCH', 'sentinel_devices', { id: 'eq.' + id }, row, REP);
    if (!r.length) {
      if (await limited('dev' + ip, 30, 36e5)) return send(res, 429, { error: 'Trop d’appareils.' });
      await hit('dev' + ip);
      await q('POST', 'sentinel_devices', null, Object.assign({ id, email: '', first: Date.now() }, row), MIN);
    }
    return send(res, 200, { notice: await getCfg('notice') });
  }

  // ---- Administration (clé ADMIN_KEY, essais limités)
  if (p.startsWith('/api/admin/') || p === '/api/pay/webhook' || p === '/api/admin') {
    if (p !== '/api/pay/webhook') {
      const g = await admGate(req, ip);
      if (g) return send(res, g[0], { error: g[1] });
    }
    if (p === '/api/admin/check') return send(res, 200, { ok: true });
    if (p === '/api/admin/overview' && m === 'GET') {
      const us = await q('GET', 'sentinel_users', { select: 'email,data', limit: '2000' });
      const dv = await q('GET', 'sentinel_devices', { select: '*', order: 'last.desc', limit: '500' });
      const pay = await q('GET', 'sentinel_pay', { select: '*', order: 'id.desc', limit: '60' });
      const ai = (await getCfg('ai')) || {};
      return send(res, 200, {
        now: Date.now(), notice: await getCfg('notice'),
        users: us.map(r => Object.assign(view(r.data, r.email), { susp: !!r.data.susp })),
        devices: dv, pay,
        ai: { mode: ai.mode || 'off', claude: !!process.env.ANTHROPIC_API_KEY, gemini: !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) }
      });
    }
    if (p === '/api/admin/cmd' && m === 'POST') {
      const b = await body(req);
      if (Array.isArray(b.cmds)) {
        const out = [];
        for (const c of b.cmds.slice(0, 10)) out.push({ cmd: clip(c, 300), res: await runCmd(clip(c, 300), !!b.confirm) });
        return send(res, 200, { results: out });
      }
      const text = clip(b.text, 600).trim();
      if (!text) return send(res, 400, { error: 'Commande vide.' });
      if (b.ai) return send(res, 200, await aiPlan(text));
      return send(res, 200, { results: [{ cmd: text, res: await runCmd(text, !!b.confirm) }] });
    }
    if (p === '/api/admin/role' && m === 'POST') {
      const b = await body(req);
      return send(res, 200, { lines: await runCmd('role ' + clip(b.email, 120) + ' ' + clip(b.role, 10), true) });
    }
    if (p === '/api/admin/activate' || p === '/api/pay/webhook') {
      if (m !== 'POST') return send(res, 405, { error: 'POST requis.' });
      if (p === '/api/pay/webhook' && !(HOOK && eqs(req.headers['x-webhook-secret'] || '', HOOK))) return send(res, 403, { error: 'Non autorisé.' });
      const b = await body(req), em = clip(b.email, 120).toLowerCase(), u = EMAIL.test(em) && await getU(em), mo = Math.min(36, Math.max(1, +b.months || 1));
      if (!u) return send(res, 404, { error: 'Compte inconnu.' });
      u.paid_until = Math.max(Date.now(), u.paid_until || 0) + mo * 30 * DAY; await putU(em, u);
      await logPay(em, mo, p === '/api/pay/webhook' ? 'prestataire' : 'admin', clip(b.note || b.ref, 120));
      return send(res, 200, { ok: true, paid_until: u.paid_until });
    }
    if (p === '/api/admin/notice' && m === 'POST') {
      const b = await body(req), msg = clip(b.msg, 500).trim();
      if (b.clear) { await setCfg('notice', null); return send(res, 200, { ok: true }); }
      if (!msg) return send(res, 400, { error: 'Message vide.' });
      const n = { id: Date.now(), msg, kind: b.kind === 'update' ? 'update' : 'info', at: Date.now() };
      await setCfg('notice', n); return send(res, 200, { ok: true, notice: n });
    }
    if (p === '/api/admin/ai' && m === 'POST') {
      const b = await body(req);
      if (!['off', 'claude', 'gemini'].includes(b.mode)) return send(res, 400, { error: 'Mode inconnu.' });
      await setCfg('ai', { mode: b.mode }); return send(res, 200, { ok: true });
    }
    if (p === '/api/admin/projects' && m === 'GET') {
      const rows = await q('GET', 'sentinel_projects', { select: 'id,name,owner,rev,updated', order: 'updated.desc', limit: '300' });
      const sims = await q('GET', 'sentinel_sims', { select: 'id,name,owner,live,updated', order: 'updated.desc', limit: '300' });
      return send(res, 200, { projects: rows, sims });
    }
    const ap = /^\/api\/admin\/(project|sim)\/([a-f0-9]{16})$/.exec(p);
    if (ap && m === 'GET') {
      const r = (await q('GET', ap[1] === 'sim' ? 'sentinel_sims' : 'sentinel_projects', { id: 'eq.' + ap[2], select: '*' }))[0];
      if (!r) return send(res, 404, { error: 'Introuvable.' });
      return send(res, 200, ap[1] === 'sim' ? { sim: { id: r.id, name: r.name, owner: r.owner, model: r.model, live: r.live, nf: r.nf } } : { project: { id: r.id, name: r.name, owner: r.owner, rev: r.rev, data: r.data } });
    }
    return send(res, 404, { error: 'Route inconnue.' });
  }

  const a = await authUser(req);
  if (!a) return send(res, 401, { error: 'Session expirée, reconnectez-vous.' });

  if (p === '/api/me' && m === 'GET') return send(res, 200, { user: view(a.u, a.email), pay: PAYINFO, ref: 'SEN-' + sha(a.email).slice(0, 8).toUpperCase() });
  if (p === '/api/studio/ai' && m === 'POST') {
    if (access(a.u) !== 'full') return send(res, 402, { error: 'Assistant IA réservé aux abonnés.' });
    const b = await body(req), text = clip(b.text, 600).trim(); if (!text) return send(res, 400, { error: 'Demande vide.' });
    const r = await aiText(STUDIO_SYS, 'Bâtiment actuel : ' + clip(b.ctx, 400) + '\nDemande : ' + text, 1200);
    if (r.error) return send(res, 200, { off: r.error === 'off', error: r.error === 'off' ? undefined : r.error });
    let o = null; try { const mm = /\{[\s\S]*\}/.exec(r.text); o = JSON.parse(mm ? mm[0] : '{}'); } catch (e) { return send(res, 200, { error: 'Réponse de l’IA illisible.' }); }
    return send(res, 200, { say: clip(o.say, 400), actions: (Array.isArray(o.actions) ? o.actions : []).slice(0, 25), provider: r.provider });
  }
  if (access(a.u) === 'exp') return send(res, 402, { error: 'Abonnement requis.' });
  const write = () => access(a.u) === 'full';

  // Fiches
  if (p === '/api/fiches' && m === 'GET') { const pq = fq(a); return send(res, 200, { fiches: pq ? (await q('GET', 'sentinel_fiches', pq)).map(outF) : [] }); }
  if (p === '/api/fiches' && m === 'POST') {
    if (a.u.r !== 'prev') return send(res, 403, { error: 'Réservé aux agents de prévention.' });
    const b = await body(req);
    if (!clip(b.n, 120).trim()) return send(res, 400, { error: 'Nom du bâtiment requis.' });
    const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    const data = { n: clip(b.n, 120), a: clip(b.a, 200), t: clip(b.t, 40), r: clip(b.r, 20), o: clip(b.o, 4000), by: a.u.n, dec: '', hist: [] };
    if (b.b && typeof b.b === 'object') { if (!validData(b.b)) return send(res, 400, { error: 'Maquette invalide.' }); data.b = b.b; }
    await q('POST', 'sentinel_fiches', null, { id, byemail: a.email, s: 'Brouillon', data }, MIN);
    return send(res, 200, { ok: true });
  }
  const fm = /^\/api\/fiches\/(\d+)(?:\/(send|transmit|decide))?$/.exec(p);
  if (fm) {
    const pq = fq(a, { id: 'eq.' + fm[1] }), row = pq && (await q('GET', 'sentinel_fiches', pq))[0];
    if (!row) return send(res, 404, { error: 'Fiche introuvable.' });
    const f = outF(row), act = fm[2], log = s => { row.data.hist = (row.data.hist || []).concat({ d: new Date().toISOString(), u: a.u.n, r: a.u.r, s }); };
    if (m === 'DELETE') {
      if (!((a.u.r === 'prev' && f.s === 'Brouillon') || a.u.r === 'cbp')) return send(res, 403, { error: 'Suppression non autorisée.' });
      await q('DELETE', 'sentinel_fiches', { id: 'eq.' + fm[1] }, undefined, MIN); return send(res, 200, { ok: true });
    }
    if (m === 'POST' && act) {
      if (access(a.u) !== 'full') return send(res, 403, { error: 'Mode démo : fonction réservée aux abonnés.' });
      let from, to;
      if (act === 'send') {
        if (a.u.r !== 'prev' || f.s !== 'Brouillon') return send(res, 403, { error: 'Envoi impossible.' });
        from = 'Brouillon'; to = 'Reçue'; log('Envoyée au chef du bureau prévention');
      } else if (act === 'transmit') {
        if (a.u.r !== 'cbp' || f.s !== 'Reçue') return send(res, 403, { error: 'Transmission impossible.' });
        from = 'Reçue'; to = 'Transmise'; log('Transmise au chef de corps');
      } else {
        const b = await body(req);
        if (a.u.r !== 'cdc' || f.s !== 'Transmise' || !DECS.includes(b.dec)) return send(res, 403, { error: 'Décision impossible.' });
        from = 'Transmise'; to = 'Décidée'; row.data.dec = b.dec; log('Décision : ' + b.dec);
      }
      // Changement d'état conditionnel : refusé si la fiche a changé entre-temps
      const upd = await q('PATCH', 'sentinel_fiches', { id: 'eq.' + fm[1], s: 'eq.' + from }, { s: to, data: row.data }, REP);
      if (!upd.length) return send(res, 409, { error: 'La fiche a déjà changé d’état.' });
      return send(res, 200, { ok: true });
    }
  }

  // Projets
  const pm = /^\/api\/projects(?:\/([a-f0-9]{16}))?(?:\/(share|mc))?$/.exec(p);
  if (pm) {
    const pid = pm[1], sub = pm[2];
    if (!pid) {
      if (m === 'GET') {
        const e = a.email, rows = await q('GET', 'sentinel_projects', { select: 'id,name,owner,members,rev,updated', or: '(owner.eq.' + e + ',member_emails.cs.{' + e + '})', order: 'updated.desc', limit: '200' });
        const out = []; for (const r of rows) { r.owner_n = await ownerName(r.owner); out.push(await pOut(r, a, false)); }
        return send(res, 200, { projects: out });
      }
      if (m === 'POST') {
        if (!write()) return send(res, 403, { error: 'Mode démo : sauvegarde réservée aux abonnés.' });
        const mine = await q('GET', 'sentinel_projects', { owner: 'eq.' + a.email, select: 'id', limit: '51' });
        if (mine.length >= 50) return send(res, 400, { error: 'Limite de 50 bâtiments atteinte.' });
        const b = await body(req), name = clip(b.name, 100).trim();
        if (!name) return send(res, 400, { error: 'Nom du bâtiment requis.' });
        if (!validData(b.data)) return send(res, 400, { error: 'Maquette invalide ou trop volumineuse.' });
        const row = { id: crypto.randomBytes(8).toString('hex'), owner: a.email, name, members: [], member_emails: [], rev: 1, updated: Date.now(), data: b.data };
        await q('POST', 'sentinel_projects', null, row, MIN);
        row.owner_n = a.u.n; return send(res, 200, { project: await pOut(row, a, false) });
      }
    } else {
      const pr = await getP(pid), l = pr && lvl(pr, a);
      if (!pr || !l) return send(res, 404, { error: 'Bâtiment introuvable.' });
      pr.owner_n = await ownerName(pr.owner);
      if (!sub) {
        if (m === 'GET') {
          const o = await pOut(pr, a, true);
          o.mc = await q('GET', 'sentinel_mc', { pid: 'eq.' + pid, select: 'id,d,u,r,t', order: 'id.desc', limit: '1000' });
          return send(res, 200, { project: o });
        }
        if (m === 'PUT') {
          if (!write()) return send(res, 403, { error: 'Mode démo : sauvegarde réservée aux abonnés.' });
          if (l === 'view') return send(res, 403, { error: 'Accès en lecture seule.' });
          const b = await body(req);
          if (!validData(b.data)) return send(res, 400, { error: 'Maquette invalide ou trop volumineuse.' });
          // Mise à jour atomique : refusée si la révision a changé
          const upd = await q('PATCH', 'sentinel_projects', { id: 'eq.' + pid, rev: 'eq.' + (+b.rev || 0) }, { data: b.data, rev: (+b.rev || 0) + 1, updated: Date.now() }, REP);
          if (!upd.length) return send(res, 409, { error: 'Ce bâtiment a été modifié par un autre membre depuis votre ouverture. Rouvrez-le, ou enregistrez-le sous un autre nom.' });
          upd[0].owner_n = pr.owner_n; return send(res, 200, { project: await pOut(upd[0], a, false) });
        }
        if (m === 'DELETE') {
          if (l !== 'owner') return send(res, 403, { error: 'Réservé au propriétaire du dossier.' });
          await q('DELETE', 'sentinel_mc', { pid: 'eq.' + pid }, undefined, MIN);
          await q('DELETE', 'sentinel_projects', { id: 'eq.' + pid }, undefined, MIN); return send(res, 200, { ok: true });
        }
      }
      if (sub === 'share' && m === 'POST') {
        if (l !== 'owner') return send(res, 403, { error: 'Réservé au propriétaire du dossier.' });
        if (!write()) return send(res, 403, { error: 'Mode démo : partage réservé aux abonnés.' });
        if (await limited('shr' + a.email, 30, 36e5)) return send(res, 429, { error: 'Trop de tentatives de partage.' });
        await hit('shr' + a.email);
        const b = await body(req), em = clip(b.email, 120).trim().toLowerCase();
        if (!['edit', 'view', 'remove'].includes(b.level)) return send(res, 400, { error: 'Niveau inconnu.' });
        if (!EMAIL.test(em)) return send(res, 400, { error: 'E-mail invalide.' });
        if (em === a.email) return send(res, 400, { error: 'Vous êtes déjà propriétaire.' });
        let ms = (pr.members || []).slice();
        if (b.level === 'remove') ms = ms.filter(x => x.email !== em);
        else {
          if (!(await getU(em))) return send(res, 404, { error: 'Aucun compte avec cet e-mail. La personne doit d’abord créer son compte.' });
          const x = ms.find(y => y.email === em);
          if (x) x.level = b.level; else if (ms.length >= 30) return send(res, 400, { error: 'Limite de 30 membres.' }); else ms.push({ email: em, level: b.level });
        }
        pr.members = ms;
        await q('PATCH', 'sentinel_projects', { id: 'eq.' + pid }, { members: ms, member_emails: ms.map(x => x.email) }, MIN);
        return send(res, 200, { project: await pOut(pr, a, true) });
      }
      if (sub === 'mc' && m === 'POST') {
        if (!write()) return send(res, 403, { error: 'Mode démo : main courante réservée aux abonnés.' });
        const b = await body(req), ts = (Array.isArray(b.ts) ? b.ts : [b.t]).map(x => clip(x, 2000).trim()).filter(Boolean).slice(0, 20);
        if (!ts.length) return send(res, 400, { error: 'Texte vide.' });
        const have = await q('GET', 'sentinel_mc', { pid: 'eq.' + pid, select: 'id', limit: '1001' });
        if (have.length + ts.length > 1000) return send(res, 400, { error: 'Main courante pleine (1000 entrées).' });
        // Journal en ajout seul : auteur, rôle et heure sont posés par le serveur
        const d = new Date().toISOString();
        await q('POST', 'sentinel_mc', null, ts.map(t => ({ pid, d, u: a.u.n, r: a.u.r, t })), MIN);
        return send(res, 200, { mc: await q('GET', 'sentinel_mc', { pid: 'eq.' + pid, select: 'id,d,u,r,t', order: 'id.desc', limit: '1000' }) });
      }
    }
  }

  // Simulations partagées (dossiers de simulation suivis en direct, puis rejouables)
  const sm = /^\/api\/sims(?:\/([a-f0-9]{16}))?(?:\/(share|live|poll|frames|end))?$/.exec(p);
  if (sm) {
    const sid = sm[1], sub = sm[2];
    const slvl = (r) => r.owner === a.email ? 'owner' : ((r.members || []).find(x => x.email === a.email) || {}).level || null;
    if (!sid) {
      if (m === 'GET') {
        const e = a.email, rows = await q('GET', 'sentinel_sims', { select: 'id,name,owner,members,live,ver,updated', or: '(owner.eq.' + e + ',member_emails.cs.{' + e + '})', order: 'updated.desc', limit: '100' });
        const out = []; for (const r of rows) out.push({ id: r.id, name: r.name, owner: await ownerName(r.owner), lvl: slvl(r), live: r.live && Date.now() - r.ver < 20000, ver: r.ver, updated: r.updated });
        return send(res, 200, { sims: out });
      }
      if (m === 'POST') {
        if (!write()) return send(res, 403, { error: 'Mode démo : simulations partagées réservées aux abonnés.' });
        const mine = await q('GET', 'sentinel_sims', { owner: 'eq.' + a.email, select: 'id', limit: '31' });
        if (mine.length >= 30) return send(res, 400, { error: 'Limite de 30 dossiers de simulation atteinte.' });
        const b = await body(req), name = clip(b.name, 100).trim();
        if (!name) return send(res, 400, { error: 'Nom du dossier requis.' });
        if (!validData(b.model)) return send(res, 400, { error: 'Maquette invalide ou trop volumineuse.' });
        const id = crypto.randomBytes(8).toString('hex'), now = Date.now();
        await q('POST', 'sentinel_sims', null, { id, owner: a.email, name, members: [], member_emails: [], live: false, ver: 0, updated: now, nf: 0, lastf: 0, model: b.model }, MIN);
        return send(res, 200, { sim: { id, name, lvl: 'owner' } });
      }
    } else {
      const r = (await q('GET', 'sentinel_sims', { id: 'eq.' + sid, select: '*' }))[0], l = r && slvl(r);
      if (!r || !l) return send(res, 404, { error: 'Simulation introuvable.' });
      if (!sub) {
        if (m === 'GET') return send(res, 200, { sim: { id: r.id, name: r.name, owner: await ownerName(r.owner), lvl: l, model: r.model, live: r.live && Date.now() - r.ver < 20000, ver: r.ver, nf: r.nf, state: r.state, members: l === 'owner' ? r.members : undefined } });
        if (m === 'PUT') {
          if (l === 'view' || !write()) return send(res, 403, { error: 'Modification non autorisée.' });
          const b = await body(req), upd = { updated: Date.now() };
          if (b.name) upd.name = clip(b.name, 100);
          if (b.model) { if (!validData(b.model)) return send(res, 400, { error: 'Maquette invalide.' }); upd.model = b.model; }
          await q('PATCH', 'sentinel_sims', { id: 'eq.' + sid }, upd, MIN); return send(res, 200, { ok: true });
        }
        if (m === 'DELETE') {
          if (l !== 'owner') return send(res, 403, { error: 'Réservé au propriétaire du dossier.' });
          await q('DELETE', 'sentinel_frames', { sid: 'eq.' + sid }, undefined, MIN);
          await q('DELETE', 'sentinel_sims', { id: 'eq.' + sid }, undefined, MIN); return send(res, 200, { ok: true });
        }
      }
      if (sub === 'live' && m === 'POST') {
        if (l === 'view' || !write()) return send(res, 403, { error: 'Seul l’organisateur peut diffuser.' });
        const b = await body(req), st = b.state;
        if (!st || typeof st !== 'object' || JSON.stringify(st).length > 90000) return send(res, 400, { error: 'État invalide ou trop volumineux.' });
        const now = Date.now(), upd = { state: st, live: true, ver: now, updated: now };
        if (now - r.lastf >= 5000 && r.nf < 2000) { await q('POST', 'sentinel_frames', null, { sid, n: r.nf, t: now, st }, MIN); upd.nf = r.nf + 1; upd.lastf = now; }
        await q('PATCH', 'sentinel_sims', { id: 'eq.' + sid }, upd, MIN);
        return send(res, 200, { ok: true, ver: now });
      }
      if (sub === 'end' && m === 'POST') {
        if (l === 'view') return send(res, 403, { error: 'Non autorisé.' });
        await q('PATCH', 'sentinel_sims', { id: 'eq.' + sid }, { live: false }, MIN); return send(res, 200, { ok: true });
      }
      if (sub === 'poll' && m === 'POST') {
        const b = await body(req);
        return send(res, 200, { live: r.live && Date.now() - r.ver < 20000, ver: r.ver, nf: r.nf, state: +b.since === r.ver ? undefined : r.state });
      }
      if (sub === 'frames' && m === 'POST') {
        const b = await body(req), from = Math.max(0, +b.from || 0);
        const rows = await q('GET', 'sentinel_frames', { sid: 'eq.' + sid, n: 'gt.' + (from - 1), select: 'n,t,st', order: 'n.asc', limit: '120' });
        return send(res, 200, { frames: rows, nf: r.nf });
      }
      if (sub === 'share' && m === 'POST') {
        if (l !== 'owner') return send(res, 403, { error: 'Réservé au propriétaire du dossier.' });
        if (!write()) return send(res, 403, { error: 'Mode démo : partage réservé aux abonnés.' });
        if (await limited('shr' + a.email, 30, 36e5)) return send(res, 429, { error: 'Trop de tentatives de partage.' });
        await hit('shr' + a.email);
        const b = await body(req), em = clip(b.email, 120).trim().toLowerCase();
        if (!['edit', 'view', 'remove'].includes(b.level)) return send(res, 400, { error: 'Niveau inconnu.' });
        if (!EMAIL.test(em)) return send(res, 400, { error: 'E-mail invalide.' });
        if (em === a.email) return send(res, 400, { error: 'Vous êtes déjà propriétaire.' });
        let ms = (r.members || []).slice();
        if (b.level === 'remove') ms = ms.filter(x => x.email !== em);
        else {
          if (!(await getU(em))) return send(res, 404, { error: 'Aucun compte avec cet e-mail. La personne doit d’abord créer son compte.' });
          const x = ms.find(y => y.email === em);
          if (x) x.level = b.level; else if (ms.length >= 50) return send(res, 400, { error: 'Limite de 50 invités.' }); else ms.push({ email: em, level: b.level });
        }
        await q('PATCH', 'sentinel_sims', { id: 'eq.' + sid }, { members: ms, member_emails: ms.map(x => x.email) }, MIN);
        return send(res, 200, { members: ms });
      }
    }
  }
  return send(res, 404, { error: 'Route inconnue.' });
}

module.exports = async (req, res) => {
  try { await route(req, res); }
  catch (e) {
    console.error('API', e && e.message);
    if (!res.headersSent) send(res, e && e.status === 503 ? 503 : 500, { error: e && e.status === 503 ? 'Base de données non configurée.' : 'Erreur du serveur.' });
  }
};
