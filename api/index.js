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
const JSONC = new Set(['data', 'members']), ARRC = new Set(['member_emails']);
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
  'create index if not exists sentinel_mc_pid on sentinel_mc (pid, id)'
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
  return u ? { email: r[0].email, u } : null;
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
    return send(res, 200, { token: await newSession(email), user: view(u, email) });
  }

  if (p === '/api/admin/role' && m === 'POST') {
    if (!isAdmin(req)) return send(res, 403, { error: 'Clé administrateur requise.' });
    const b = await body(req), em = clip(b.email, 120).toLowerCase(), u = EMAIL.test(em) && await getU(em);
    if (!u || !ROLES.includes(b.role)) return send(res, 400, { error: 'Compte ou rôle inconnu.' });
    u.r = b.role; await putU(em, u); return send(res, 200, { ok: true });
  }
  if (p === '/api/admin/activate' || p === '/api/pay/webhook') {
    if (m !== 'POST') return send(res, 405, { error: 'POST requis.' });
    const ok = p === '/api/pay/webhook' ? HOOK && eqs(req.headers['x-webhook-secret'] || '', HOOK) : isAdmin(req);
    if (!ok) return send(res, 403, { error: 'Non autorisé.' });
    const b = await body(req), em = clip(b.email, 120).toLowerCase(), u = EMAIL.test(em) && await getU(em), mo = Math.min(36, Math.max(1, +b.months || 1));
    if (!u) return send(res, 404, { error: 'Compte inconnu.' });
    u.paid_until = Math.max(Date.now(), u.paid_until || 0) + mo * 30 * DAY; await putU(em, u);
    return send(res, 200, { ok: true, paid_until: u.paid_until });
  }

  const a = await authUser(req);
  if (!a) return send(res, 401, { error: 'Session expirée, reconnectez-vous.' });

  if (p === '/api/me' && m === 'GET') return send(res, 200, { user: view(a.u, a.email), pay: PAYINFO, ref: 'SEN-' + sha(a.email).slice(0, 8).toUpperCase() });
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
  return send(res, 404, { error: 'Route inconnue.' });
}

module.exports = async (req, res) => {
  try { await route(req, res); }
  catch (e) {
    console.error('API', e && e.message);
    if (!res.headersSent) send(res, e && e.status === 503 ? 503 : 500, { error: e && e.status === 503 ? 'Base de données non configurée.' : 'Erreur du serveur.' });
  }
};
