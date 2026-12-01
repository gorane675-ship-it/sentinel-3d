/* SENTINEL 3D — appareils, messages / mises à jour à distance, espace administrateur. Exposé : window.SXA */
(() => {
  'use strict';
  const $ = SX.$, esc = SX.esc, VER = window.SENTINEL_VER || '2.0.0';
  const css = document.createElement('style');
  css.textContent = `#adm{position:fixed;inset:0;z-index:45;background:var(--bg);overflow:auto;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 30px;user-select:text;-webkit-user-select:text;touch-action:pan-y}
#adm[hidden],#ntc[hidden],#upd[hidden]{display:none}#adm h2{font:700 14px Orbitron,ui-monospace,monospace;color:var(--cy);letter-spacing:.1em;margin:10px 0 6px}
#adm .tabs{display:flex;gap:4px;flex-wrap:wrap;margin:8px 0}#adm .tabs .b{padding:6px 9px}
#adm input,#adm select,#adm textarea{background:rgba(128,128,128,.12);border:1px solid var(--cy);color:var(--tx);padding:7px;border-radius:3px;font:inherit;max-width:100%}
#adm textarea{width:100%}#adm .t{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px}#adm .t div{border:1px solid rgba(128,128,128,.35);padding:8px;text-align:center}#adm .t b{display:block;font:700 20px Orbitron,ui-monospace,monospace;color:var(--cy)}
#adm .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#777;margin-right:5px}#adm .dot.on{background:#39ff88;box-shadow:0 0 6px #39ff88}
#adm pre{white-space:pre-wrap;background:#000;color:#9fe;padding:8px;max-height:36vh;overflow:auto;font-size:11px;border:1px solid var(--cy)}
#ntc{position:fixed;left:0;right:0;top:0;z-index:50;background:#1565c0;color:#fff;padding:calc(6px + env(safe-area-inset-top,0px)) 10px 6px;font-size:12px;text-align:center}
#upd{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:20px}#upd>div{background:var(--bg);border:2px solid var(--cy);padding:18px;max-width:420px;text-align:center}`;
  document.head.appendChild(css);

  // =================== Appareil : présence et messages ===================
  const devId = () => { try { let d = localStorage.getItem('sent_dev'); if (!d) { d = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('sent_dev', d); } return d; } catch (e) { return 'tmp' + Math.random().toString(36).slice(2, 12); } };
  const phone = () => { const ua = navigator.userAgent; let m = /Android [\d.]+;\s*([^;)]+)/.exec(ua); if (m) return m[1].replace(/ Build.*/, '').trim(); if (/iPhone/.test(ua)) return 'iPhone'; if (/iPad/.test(ua)) return 'iPad'; if (/Windows/.test(ua)) return 'PC Windows'; if (/Mac OS/.test(ua)) return 'Mac'; if (/Linux/.test(ua)) return 'PC Linux'; return 'Inconnu'; };
  const appKind = () => window.AndroidApp ? 'apk' : (window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'pwa' : 'web');
  const ntc = document.createElement('div'); ntc.id = 'ntc'; ntc.hidden = true; document.body.appendChild(ntc);
  const upd = document.createElement('div'); upd.id = 'upd'; upd.hidden = true; document.body.appendChild(upd);
  const seen = () => { try { return localStorage.getItem('sent_ntc') || ''; } catch (e) { return ''; } };
  const mark = n => { try { localStorage.setItem('sent_ntc', String(n.id)); } catch (e) { } };
  async function doUpdate() {
    try { if (navigator.serviceWorker) (await navigator.serviceWorker.getRegistrations()).forEach(r => r.unregister()); if (window.caches) (await caches.keys()).forEach(k => caches.delete(k)); } catch (e) { }
    location.reload();
  }
  let cd = null;
  function notice(n) {
    if (!n || !n.msg || String(n.id) === seen()) return;
    if (n.kind === 'update') {
      if (!upd.hidden) return; let s = 20;
      const draw = () => { upd.innerHTML = `<div><h2 style="color:var(--cy);font:700 15px Orbitron,monospace">MISE À JOUR</h2><p style="margin:10px 0">${esc(n.msg)}</p><p style="font-size:11px;color:var(--dim)">Mise à jour automatique dans ${s} s</p><button class="b" id="uy">Mettre à jour maintenant</button> <button class="b" id="un">Plus tard</button></div>`; $('uy').onclick = () => { mark(n); doUpdate(); }; $('un').onclick = () => { clearInterval(cd); upd.hidden = true; mark(n); }; };
      upd.hidden = false; draw(); cd = setInterval(() => { if (--s <= 0) { clearInterval(cd); mark(n); doUpdate(); } else draw(); }, 1000);
    } else { ntc.hidden = false; ntc.innerHTML = `📢 ${esc(n.msg)} <button class="b" id="nk" style="padding:2px 8px;margin-left:8px">OK</button>`; $('nk').onclick = () => { mark(n); ntc.hidden = true; }; }
  }
  async function hello() {
    if (!SX.API) return;
    try {
      const h = { 'content-type': 'application/json' }; let t = null; try { t = localStorage.getItem('sent_tok'); } catch (e) { }
      if (t) h.authorization = 'Bearer ' + t;
      const r = await fetch('/api/hello', { method: 'POST', headers: h, body: JSON.stringify({ id: devId(), ua: navigator.userAgent, model: phone(), app: appKind(), ver: VER }) });
      if (r.ok) notice((await r.json()).notice);
    } catch (e) { }
  }
  let started = false;
  const boot = setInterval(() => { if (SX.API && !started) { started = true; clearInterval(boot); hello(); setInterval(hello, 60000); } }, 2000);

  // =================== Espace administrateur ===================
  const KEY = 'sent_adm', akey = () => { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  async function adm(path, body, method) {
    const r = await fetch(path, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', 'x-admin-key': akey() }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur ' + r.status); return j;
  }
  const A = document.createElement('div'); A.id = 'adm'; A.hidden = true; document.body.appendChild(A);
  let tab = 'home', D = null, timer = null, hist = [], plan = null;
  const close = () => { A.hidden = true; clearInterval(timer); };
  function login() {
    if (!SX.API) { alert('L’espace administrateur nécessite le mode serveur (connexion Internet).'); return; }
    if (akey()) { adm('/api/admin/check', {}).then(open).catch(() => { try { sessionStorage.removeItem(KEY); } catch (e) { } login(); }); return; }
    A.hidden = false;
    A.innerHTML = `<h2>ADMINISTRATEUR</h2><div class="cd">Mot de passe administrateur</div><input id="ak" type="password" autocomplete="current-password" placeholder="Mot de passe" style="width:100%"><div id="ax" class="rd"></div><button class="b" id="ag">Entrer</button> <button class="b" id="ac">Annuler</button>`;
    $('ac').onclick = close;
    const go = async () => { try { sessionStorage.setItem(KEY, $('ak').value); await adm('/api/admin/check', {}); open(); } catch (e) { try { sessionStorage.removeItem(KEY); } catch (e2) { } $('ax').textContent = e.message; } };
    $('ag').onclick = go; $('ak').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  async function refresh() { try { D = await adm('/api/admin/overview'); draw(); } catch (e) { A.querySelector('#abody') && (A.querySelector('#abody').innerHTML = '<div class="cd rd">' + esc(e.message) + '</div>'); } }
  function open() { A.hidden = false; A.innerHTML = '<h2>ADMINISTRATEUR</h2><div class="cd">Chargement…</div>'; refresh(); clearInterval(timer); timer = setInterval(() => { if (tab !== 'cons' && tab !== 'diff') refresh(); }, 15000); }
  const TABS = [['home', 'Accueil'], ['users', 'Comptes'], ['dev', 'Appareils'], ['pay', 'Paiements'], ['diff', 'Diffusion'], ['cons', 'Console'], ['app', 'Application']];
  const ago = t => { const m = Math.round((D.now - t) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' j'; };
  const isOn = d => D.now - d.last < 150000, APPN = { apk: 'APK Android', pwa: 'App installée', web: 'Navigateur' };
  function draw() {
    A.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><h2>ADMINISTRATEUR · SENTINEL 3D v${esc(VER)}</h2><button class="b" id="aq">Fermer ✕</button></div><div class="tabs">${TABS.map(t => `<button class="b${tab === t[0] ? ' on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div id="abody"></div>`;
    $('aq').onclick = close; A.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
    const B = $('abody'); ({ home, users, dev, pay, diff, cons, app }[tab])(B);
  }
  function home(B) {
    const u = D.users, acc = { full: 0, demo: 0, exp: 0 }; u.forEach(x => acc[x.access]++); const paid = u.filter(x => x.paid).length, on = D.devices.filter(isOn);
    B.innerHTML = `<div class="t"><div><b>${u.length}</b>comptes</div><div><b>${paid}</b>abonnés</div><div><b>${acc.full - paid}</b>en essai</div><div><b>${acc.demo}</b>en démo</div><div><b>${acc.exp}</b>expirés</div><div><b>${u.filter(x => x.susp).length}</b>suspendus</div></div><h2>APPAREILS</h2><div class="t"><div><b>${D.devices.length}</b>installés</div><div><b style="color:#39ff88">${on.length}</b>connectés</div><div><b>${D.devices.filter(d => d.app === 'apk').length}</b>APK</div><div><b>${D.devices.filter(d => d.app === 'pwa').length}</b>app installée</div><div><b>${D.devices.filter(d => d.app === 'web').length}</b>navigateur</div></div><h2>CONNECTÉS MAINTENANT</h2>${on.map(d => `<div class="cd"><span class="dot on"></span><b>${esc(d.phone || 'Inconnu')}</b> · ${APPN[d.app] || d.app} · ${esc(d.email || 'non connecté')}</div>`).join('') || '<div class="cd">Personne pour l’instant.</div>'}<h2>MESSAGE EN COURS</h2><div class="cd">${D.notice && D.notice.msg ? esc(D.notice.msg) + ' <i>(' + (D.notice.kind === 'update' ? 'mise à jour' : 'information') + ')</i>' : 'Aucun.'}</div><div class="cd">Console : ${D.ai.mode === 'off' ? 'mode manuel' : 'IA ' + D.ai.mode}</div>`;
  }
  async function cmd(text, confirmed) {
    const r = await adm('/api/admin/cmd', { text, confirm: !!confirmed }); return r.results.map(x => x.res.join('\n')).join('\n');
  }
  function users(B) {
    const f = (users.f || '').toLowerCase(), L = D.users.filter(x => !f || (x.email + x.n).toLowerCase().includes(f)).slice(0, 80), ROLES = SX.ROLES;
    B.innerHTML = `<input id="uf" placeholder="Rechercher (nom, e-mail)" value="${esc(users.f || '')}" style="width:100%">` + L.map(x => `<div class="cd"><b>${esc(x.n)}</b> · ${esc(x.email)}<br><span style="font-size:11px">${x.susp ? '<span class="rd">SUSPENDU</span>' : x.paid ? '<span class="gr">abonné jusqu’au ' + new Date(x.paid_until).toLocaleDateString('fr-FR') + '</span>' : x.access === 'full' ? 'essai (jour ' + x.days + '/30)' : x.access === 'demo' ? 'démo' : '<span class="rd">expiré</span>'}</span><br><select data-role="${esc(x.email)}">${ROLES.map(r => `<option value="${r[0]}"${r[0] === x.r ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select> <button class="b" data-c="activer ${esc(x.email)} 1">+1 mois</button> <button class="b" data-c="activer ${esc(x.email)} 12">+12 mois</button> <button class="b" data-c="revoquer ${esc(x.email)}">Retirer abonnement</button> <button class="b" data-c="${x.susp ? 'reactiver' : 'suspendre'} ${esc(x.email)}">${x.susp ? 'Réactiver' : 'Suspendre'}</button> <button class="b" data-c="supprimer ${esc(x.email)}" data-cf="1">Supprimer</button></div>`).join('') || '<div class="cd">Aucun compte.</div>';
    $('uf').oninput = e => { users.f = e.target.value; users(B); $('uf').focus(); $('uf').setSelectionRange(99, 99); };
    const run = async (c, ask) => { if (ask && !confirm('Supprimer définitivement ce compte ?')) return; try { const t = await cmd(c, true); alert(t); refresh(); } catch (e) { alert(e.message); } };
    B.querySelectorAll('[data-c]').forEach(b => b.onclick = () => run(b.dataset.c, !!b.dataset.cf));
    B.querySelectorAll('[data-role]').forEach(s => s.onchange = () => run('role ' + s.dataset.role + ' ' + s.value));
  }
  function dev(B) {
    B.innerHTML = `<div class="cd" style="font-size:11px">Chaque appareil qui ouvre l’application envoie son modèle, son type d’installation et son dernier passage. ${D.devices.length} appareil(s).</div>` + D.devices.map(d => `<div class="cd"><span class="dot${isOn(d) ? ' on' : ''}"></span><b>${esc(d.phone || 'Inconnu')}</b> · ${APPN[d.app] || esc(d.app)} · v${esc(d.ver || '?')}<br><span style="font-size:11px">Compte : ${esc(d.email || 'non connecté')} · vu ${ago(d.last)} · installé ${new Date(d.first).toLocaleDateString('fr-FR')}</span></div>`).join('');
  }
  function pay(B) {
    B.innerHTML = `<div class="cd"><b>Enregistrer un paiement reçu</b><br><input id="pe" type="email" placeholder="E-mail du compte" style="width:100%"><br><input id="pm" type="number" min="1" max="36" value="1" style="width:80px"> mois <input id="pn" placeholder="Référence (Orange Money, Wave…)"> <button class="b" id="pg">Activer l’abonnement</button><div id="px" class="rd"></div></div><h2>HISTORIQUE</h2>` + (D.pay.map(p => `<div class="cd" style="font-size:11px">${new Date(p.at).toLocaleString('fr-FR')} · ${esc(p.email)} · +${p.months} mois · ${esc(p.src)}${p.note ? ' · ' + esc(p.note) : ''}</div>`).join('') || '<div class="cd">Aucun paiement enregistré.</div>');
    $('pg').onclick = async () => { try { await adm('/api/admin/activate', { email: $('pe').value, months: +$('pm').value, note: $('pn').value }); refresh(); } catch (e) { $('px').textContent = e.message; } };
  }
  function diff(B) {
    B.innerHTML = `<div class="cd" style="font-size:11px">Le message s’affiche sur l’écran de tous les appareils qui ont l’application (à leur prochaine connexion, 1 minute au plus). Une « mise à jour » demande à chaque appareil de recharger la dernière version, sans réinstallation.</div><textarea id="dm" rows="3" maxlength="500" placeholder="Message à afficher…"></textarea><button class="b" id="d1">Envoyer le message</button> <button class="b" id="d2">Demander une mise à jour</button> <button class="b" id="d3">Retirer le message</button><div class="cd">En cours : ${D.notice && D.notice.msg ? esc(D.notice.msg) : 'aucun'}</div><div id="dx" class="gr"></div>`;
    const send = async (kind) => { try { await adm('/api/admin/notice', { msg: $('dm').value, kind }); $('dx').textContent = 'Diffusé.'; refresh(); } catch (e) { $('dx').textContent = e.message; $('dx').className = 'rd'; } };
    $('d1').onclick = () => send('info'); $('d2').onclick = () => send('update'); $('d3').onclick = async () => { await adm('/api/admin/notice', { clear: true }); refresh(); };
  }
  function cons(B) {
    const m = D.ai.mode, av = { claude: D.ai.claude, gemini: D.ai.gemini };
    B.innerHTML = `<div class="cd"><b>Console de commandes</b> · mode actuel : <b>${m === 'off' ? 'manuel' : 'IA ' + m}</b><br><button class="b${m === 'off' ? ' on' : ''}" data-m="off">Manuel</button> <button class="b${m === 'claude' ? ' on' : ''}" data-m="claude">Claude</button> <button class="b${m === 'gemini' ? ' on' : ''}" data-m="gemini">Gemini</button><br><span style="font-size:10px">${av.claude ? '✔' : '✖ clé ANTHROPIC_API_KEY absente'} Claude · ${av.gemini ? '✔' : '✖ clé GEMINI_API_KEY absente'} Gemini. En mode IA, décrivez ce que vous voulez en français : l’IA propose des commandes, vous validez avant exécution. Elle ne reçoit aucune donnée de comptes. Commencez par « / » pour forcer une commande manuelle.</span></div><pre id="cl">${esc(hist.join('\n') || 'Tapez « aide » pour la liste des commandes.')}</pre><div id="cp"></div><input id="ci" placeholder="${m === 'off' ? 'Commande (ex. activer paul@x.ci 3)' : 'Demande en français (ex. active 3 mois pour paul@x.ci)'}" style="width:100%"><button class="b" id="cs">Envoyer</button>`;
    B.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { try { await adm('/api/admin/ai', { mode: b.dataset.m }); await refresh(); } catch (e) { alert(e.message); } });
    const log = s => { hist.push(s); if (hist.length > 80) hist.shift(); const p = $('cl'); if (p) { p.textContent = hist.join('\n'); p.scrollTop = 1e9; } };
    const show = () => { const c = $('cp'); if (!c) return; c.innerHTML = plan ? `<div class="cd"><b>Plan proposé (${esc(plan.provider)})</b><br>${plan.plan.map(x => '• ' + esc(x)).join('<br>') || 'Aucune commande applicable.'}<br>${plan.plan.length ? '<button class="b" id="px">Exécuter le plan</button> ' : ''}<button class="b" id="pc">Annuler</button></div>` : ''; if (!plan) return;
      $('pc').onclick = () => { plan = null; show(); };
      if ($('px')) $('px').onclick = async () => { const p = plan; if (p.plan.some(x => /^supprimer/i.test(x)) && !confirm('Le plan supprime un compte définitivement. Confirmer ?')) return; plan = null; show(); try { const r = await adm('/api/admin/cmd', { cmds: p.plan, confirm: true }); r.results.forEach(x => log('> ' + x.cmd + '\n' + x.res.join('\n'))); refresh(); } catch (e) { log('Erreur : ' + e.message); } }; };
    show();
    const go = async () => {
      const t = $('ci').value.trim(); if (!t) return; $('ci').value = ''; log('$ ' + t);
      try {
        if (m === 'off' || t.startsWith('/')) { log(await cmd(t.replace(/^\//, ''), false)); }
        else { const r = await adm('/api/admin/cmd', { text: t, ai: true }); if (r.error) log('IA : ' + r.error); else { plan = r; log('IA (' + r.provider + ') : ' + (r.plan.length ? r.plan.length + ' commande(s) proposée(s), à valider.' : 'rien à exécuter.')); show(); } }
      } catch (e) { log('Erreur : ' + e.message); }
    };
    $('cs').onclick = go; $('ci').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  async function app(B) {
    B.innerHTML = '<div class="cd">Chargement…</div>';
    let P = { projects: [], sims: [] }; try { P = await adm('/api/admin/projects'); } catch (e) { B.innerHTML = '<div class="cd rd">' + esc(e.message) + '</div>'; return; }
    B.innerHTML = `<div class="cd">L’administrateur a accès à toute l’application : cartographie, unités, simulations, scénarios, reconstitution.<br><button class="b" id="ae">Ouvrir l’application en mode administrateur</button></div><h2>BÂTIMENTS (${P.projects.length})</h2>` + (P.projects.map(p => `<div class="cd"><b>${esc(p.name)}</b> · ${esc(p.owner)} · ${new Date(p.updated).toLocaleDateString('fr-FR')} <button class="b" data-p="${p.id}">Ouvrir</button></div>`).join('') || '<div class="cd">Aucun.</div>') + `<h2>SIMULATIONS (${P.sims.length})</h2>` + (P.sims.map(p => `<div class="cd"><b>${esc(p.name)}</b> ${p.live ? '<span class="live">● direct</span>' : ''} · ${esc(p.owner)} <button class="b" data-s="${p.id}">Ouvrir la maquette</button></div>`).join('') || '<div class="cd">Aucune.</div>');
    const enter = () => { SX.enter('admin', { n: 'Administrateur', r: 'adm', paid: true, days: 0, d0: Date.now(), admin: true }); close(); };
    $('ae').onclick = enter;
    B.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { try { const r = await adm('/api/admin/project/' + b.dataset.p); enter(); SXS.loadModel(r.project.data); $('bn').value = r.project.name; } catch (e) { alert(e.message); } });
    B.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { try { const r = await adm('/api/admin/sim/' + b.dataset.s); enter(); SXS.loadModel(r.sim.model); $('bn').value = r.sim.name; } catch (e) { alert(e.message); } });
  }
  window.SXA = { login, hello };
})();
