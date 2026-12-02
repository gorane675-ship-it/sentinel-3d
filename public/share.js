/* SENTINEL 3D — dossiers de simulation partagés (direct + relecture), import de scénarios
   papier (Word, PDF, image), reconstitution d'un incendie depuis un rapport. Exposé : window.SXS */
(() => {
  'use strict';
  const $ = SX.$, esc = SX.esc, api = SX.api, KC = ['emp', 'vic', 'pomp'];
  const css = document.createElement('style');
  css.textContent = `#sbn{position:fixed;left:50%;top:calc(46px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:16;max-width:94vw;background:var(--pan);border:1px solid var(--cy);border-radius:6px;padding:5px 9px;font-size:11px;text-align:center}
#sbn[hidden],#rpl[hidden]{display:none}#sbn .b{padding:3px 8px;font-size:11px}.live{color:#ff3d2e;font-weight:700;animation:bl 1.2s infinite}@keyframes bl{50%{opacity:.35}}
#rpl{position:fixed;left:50%;bottom:calc(var(--uih,40vh) + 70px);transform:translateX(-50%);z-index:15;max-width:90vw;background:rgba(0,0,0,.72);color:#fff;border-left:4px solid #ff3d2e;padding:6px 10px;font-size:12px}
.scn img{max-width:100%;border:1px solid var(--cy);margin:4px 0}.scn .doc{background:#fff;color:#111;padding:8px;max-height:46vh;overflow:auto;user-select:text}.scn .doc table{border-collapse:collapse}.scn .doc td,.scn .doc th{border:1px solid #888;padding:2px 4px}`;
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'sbn'; bar.hidden = true; document.body.appendChild(bar);
  const cap = document.createElement('div'); cap.id = 'rpl'; cap.hidden = true; document.body.appendChild(cap);
  const r2 = v => Math.round(v * 100) / 100;
  const fmtD = d => new Date(d).toLocaleString('fr-FR');

  // =================== Simulations partagées ===================
  let host = null, watch = null, replay = null, follow = true, lastEq = '';
  const stopAll = () => { if (host) { clearInterval(host.timer); api('/api/sims/' + host.id + '/end', {}).catch(() => {}); host = null; }
    if (watch) { clearInterval(watch.timer); watch = null; } if (replay) { clearInterval(replay.timer); replay = null; }
    SX.viewer = false; SXU.leaveRemote(); bar.hidden = true; ['tl', 'pl', 'tm'].forEach(k => { $(k).disabled = false; }); };

  function packState() {
    return { t: r2(SX.t), run: SX.playing ? 1 : 0, ig: SX.IG, k: SX.K, spd: SX.SPD,
      pp: SX.pp.map(o => [KC.indexOf(o.k), o.c, o.n, r2(o.p), o.st, o.sg, o.sv ? 1 : 0]),
      eq: SX.eq.map(e => [e.k, e.i, e.q || 0]), un: SXU.getState(), sel: SXU.selected, th: SXU.thermal ? 1 : 0,
      cam: { th: r2(SX.th), ph: r2(SX.ph), rd: r2(SX.rd) } };
  }
  function applyState(st, opt) {
    if (st.ig != null && st.ig !== SX.IG) SX.setIG(st.ig);
    if (st.k && Math.abs(st.k - SX.K) > 1e-6) SX.setK(st.k);
    SX.t = st.t;
    SX.pp = (st.pp || []).map(a => { const o = SX.mkP(KC[a[0]] || 'emp', a[1]); o.c0 = a[1]; o.c = a[1]; o.n = a[2]; o.p = a[3]; o.st = a[4]; o.sg = a[5]; o.sv = a[6]; return o; });
    const es = JSON.stringify(st.eq || []);
    if (es !== lastEq) { lastEq = es; SX.eq = (st.eq || []).map(a => ({ k: a[0], i: a[1], q: a[2] })); SX.drawEq(); }
    SXU.applyState(st.un || [], st.sel, st.th);
    if (follow && st.cam) { SX.th = st.cam.th; SX.ph = st.cam.ph; SX.rd = st.cam.rd; }
  }
  function enterViewer(sim, mode) {
    SX.viewer = true; SXU.clear(); SX.loadP(sim.model); $('tl').value = 'go'; ['tl', 'pl', 'tm'].forEach(k => { $(k).disabled = true; }); lastEq = '';
    $('bn').value = sim.name;
  }
  async function watchSim(id) {
    stopAll();
    let r; try { r = (await api('/api/sims/' + id)).sim; } catch (e) { alert(e.message); return; }
    enterViewer(r, 'watch'); watch = { id, ver: 0, name: r.name, live: false };
    const head = () => { bar.hidden = false; bar.innerHTML = `${watch.live ? '<span class="live">● DIRECT</span>' : '○ Hors diffusion'} · <b>${esc(r.name)}</b> · organisateur ${esc(r.owner)} · T+${SX.t.toFixed(1)} min <button class="b" id="sf">${follow ? 'Vue de l’organisateur : oui' : 'Vue libre'}</button> ${r.model.scen ? '<button class="b" id="ss">Scénario</button>' : ''}${r.nf ? ' <button class="b" id="sr">Relire</button>' : ''} <button class="b" id="sq">Quitter</button>`;
      $('sf').onclick = () => { follow = !follow; head(); }; $('sq').onclick = stopAll; if ($('ss')) $('ss').onclick = () => scenView(r.model.scen); if ($('sr')) $('sr').onclick = () => replaySim(r); };
    const poll = async () => {
      if (!watch || watch.id !== id) return;
      try { const j = await api('/api/sims/' + id + '/poll', { since: watch.ver }); watch.live = j.live; r.nf = j.nf; if (j.state && j.ver !== watch.ver) { watch.ver = j.ver; applyState(j.state); } head(); } catch (e) { }
    };
    await poll(); watch.timer = setInterval(poll, 1200); head();
  }
  async function hostSim(id) {
    stopAll();
    let r; try { r = (await api('/api/sims/' + id)).sim; } catch (e) { alert(e.message); return; }
    SXU.clear(); SX.loadP(r.model); $('bn').value = r.name; host = { id, name: r.name, n: 0, err: '' };
    const draw = () => { bar.hidden = false; bar.innerHTML = `<span class="live">● EN DIRECT</span> · <b>${esc(r.name)}</b> · vos invités voient cet écran${host.err ? ' · <span class="rd">' + esc(host.err) + '</span>' : ''} <button class="b" id="sm1">Mettre à jour la maquette</button> <button class="b" id="sm2">Scénario papier</button> <button class="b" id="sm3">Arrêter</button>`;
      $('sm3').onclick = stopAll; $('sm2').onclick = scenPanel;
      $('sm1').onclick = async () => { try { const m = SX.snap(); if (r.model.scen) m.scen = r.model.scen; await api('/api/sims/' + id, { model: m }, 'PUT'); r.model = m; alert('Maquette mise à jour pour les invités.'); } catch (e) { alert(e.message); } }; };
    const push = async () => { if (!host) return; try { await api('/api/sims/' + id + '/live', { state: packState() }); host.err = ''; } catch (e) { host.err = e.message; } if (host && ++host.n % 5 === 0) draw(); };
    draw(); push(); host.timer = setInterval(push, 1000);
  }
  async function replaySim(r) {
    if (replay) { clearInterval(replay.timer); replay = null; }
    if (watch) { clearInterval(watch.timer); watch = null; }
    const frames = []; bar.hidden = false; bar.textContent = 'Chargement de l’enregistrement…';
    try { for (let from = 0; ;) { const j = await api('/api/sims/' + r.id + '/frames', { from }); frames.push(...j.frames); if (!j.frames.length || frames.length >= j.nf) break; from = frames.length; } } catch (e) { alert(e.message); return; }
    if (!frames.length) { alert('Aucun enregistrement pour ce dossier.'); bar.hidden = true; return; }
    SX.viewer = true; replay = { i: 0, play: true, sp: 1 };
    const show = () => { const f = frames[replay.i]; applyState(f.st); bar.innerHTML = `<b>RELECTURE</b> · ${esc(r.name)} · ${fmtD(f.t)} · T+${SX.t.toFixed(1)} min <input id="rs1" type="range" min="0" max="${frames.length - 1}" value="${replay.i}" style="width:30vw"> <button class="b" id="rp">${replay.play ? '⏸' : '▶'}</button> <button class="b" id="rx">×${replay.sp}</button> <button class="b" id="rq">Quitter</button>`;
      $('rs1').oninput = e => { replay.i = +e.target.value; replay.play = false; show(); }; $('rp').onclick = () => { replay.play = !replay.play; show(); }; $('rx').onclick = () => { replay.sp = replay.sp === 1 ? 4 : replay.sp === 4 ? 10 : 1; show(); }; $('rq').onclick = stopAll; };
    show(); let acc = 0;
    replay.timer = setInterval(() => { if (!replay.play) return; acc += 250 * replay.sp; if (acc >= 5000) { acc = 0; if (replay.i < frames.length - 1) { replay.i++; show(); } else { replay.play = false; show(); } } }, 250);
  }

  // ---------- Liste, création, invitation ----------
  async function simPanel() {
    if (!SX.API) { alert('Les simulations partagées nécessitent le mode serveur (connexion Internet).'); return; }
    let L = []; try { L = (await api('/api/sims')).sims; } catch (e) { alert(e.message); return; }
    const LV = { owner: 'organisateur', edit: 'édition', view: 'lecture' };
    SX.openM(`<h2>SIMULATIONS PARTAGÉES</h2><div class="cd" style="font-size:11px">Créez un dossier de simulation à partir du bâtiment affiché, invitez des collègues par e-mail, puis diffusez en direct : ils suivent votre écran (feu, personnes, drones, vue embarquée). Un absent peut revoir l’enregistrement ensuite.</div><input id="sn" placeholder="Nom du dossier (ex. Exercice du 12 décembre)"><button class="b" id="sc">Créer depuis le bâtiment affiché</button><div id="sx" class="rd"></div>` +
      (L.map(s => `<div class="cd"><b>${esc(s.name)}</b> ${s.live ? '<span class="live">● EN DIRECT</span>' : ''}<br><span style="font-size:10px">${esc(s.owner)} · ${LV[s.lvl]} · ${fmtD(s.updated)}</span><br>${s.lvl !== 'view' ? `<button class="b" data-a="h" data-i="${s.id}">Ouvrir et diffuser</button> ` : ''}<button class="b" data-a="w" data-i="${s.id}">Regarder${s.live ? ' en direct' : ''}</button> ${s.lvl === 'owner' ? `<button class="b" data-a="i" data-i="${s.id}" data-n="${esc(s.name)}">Inviter</button> <button class="b" data-a="d" data-i="${s.id}">Supprimer</button>` : ''}</div>`).join('') || '<div class="cd">Aucun dossier pour l’instant.</div>'));
    $('sc').onclick = async () => { const n = $('sn').value.trim(); if (!n) { $('sx').textContent = 'Donnez un nom.'; return; } try { const r = await api('/api/sims', { name: n, model: SX.snap() }); simPanel(); } catch (e) { $('sx').textContent = e.message; } };
    $('mb').querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a, id = b.dataset.i;
      if (a === 'h') { $('md').hidden = true; hostSim(id); } else if (a === 'w') { $('md').hidden = true; watchSim(id); }
      else if (a === 'i') inviteUI(id, b.dataset.n); else if (a === 'd' && confirm('Supprimer ce dossier et son enregistrement ?')) { try { await api('/api/sims/' + id, null, 'DELETE'); simPanel(); } catch (e) { alert(e.message); } }
    });
  }
  async function inviteUI(id, name, members) {
    if (!members) { try { members = (await api('/api/sims/' + id)).sim.members || []; } catch (e) { alert(e.message); return; } }
    SX.openM(`<h2>INVITER · ${esc(name)}</h2><div class="cd" style="font-size:11px">La personne doit avoir créé son compte. « Lecture » : elle regarde en direct et relit. « Édition » : elle peut aussi diffuser.</div><input id="ie" type="email" placeholder="E-mail de l’invité"><select id="il"><option value="view">Lecture (regarder)</option><option value="edit">Édition (diffuser)</option></select><button class="b" id="ia">Inviter</button> <button class="b" id="ib">← Retour</button><div id="ix" class="rd"></div>` +
      (members.map(m => `<div class="cd">${esc(m.email)} · <b>${m.level === 'edit' ? 'édition' : 'lecture'}</b> <button class="b" data-r="${esc(m.email)}">Retirer</button></div>`).join('') || '<div class="cd">Aucun invité.</div>'));
    const go = async (email, level) => { try { const r = await api('/api/sims/' + id + '/share', { email, level }); inviteUI(id, name, r.members); } catch (e) { $('ix').textContent = e.message; } };
    $('ia').onclick = () => go($('ie').value, $('il').value); $('ib').onclick = simPanel; $('mb').querySelectorAll('[data-r]').forEach(b => b.onclick = () => go(b.dataset.r, 'remove'));
  }

  // =================== Scénario papier (Word, PDF, image) ===================
  const loadJS = u => new Promise((ok, ko) => { if (document.querySelector('script[src="' + u + '"]')) return ok(); const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error('Bibliothèque indisponible (connexion Internet requise)')); document.head.appendChild(s); });
  const shrink = (src, max, q) => new Promise(ok => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; im.onerror = () => ok(null); im.src = src; });
  function clean(html) {
    const ok = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'STRONG', 'EM', 'B', 'I', 'U', 'BR', 'SPAN', 'IMG']);
    const d = new DOMParser().parseFromString(html, 'text/html'), out = document.createElement('div');
    const walk = (n, to) => n.childNodes.forEach(c => {
      if (c.nodeType === 3) to.appendChild(document.createTextNode(c.nodeValue));
      else if (c.nodeType === 1) {
        if (!ok.has(c.tagName)) { walk(c, to); return; }
        if (c.tagName === 'IMG') { const s = c.getAttribute('src') || ''; if (/^data:image\/(png|jpe?g|gif|webp);base64,/.test(s)) { const i = document.createElement('img'); i.src = s; to.appendChild(i); } return; }
        const e = document.createElement(c.tagName); walk(c, e); to.appendChild(e);
      }
    });
    walk(d.body, out); return out.innerHTML;
  }
  async function readFile(file) {
    const n = file.name.toLowerCase(), res = { name: file.name, text: '', pages: [], html: '' };
    if (/\.(png|jpe?g|webp|gif|bmp)$/.test(n) || file.type.startsWith('image/')) {
      const u = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); }); res.pages.push(await shrink(u, 1400, .75));
    } else if (n.endsWith('.pdf')) {
      await loadJS('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      for (let p = 1; p <= Math.min(pdf.numPages, 8); p++) {
        const pg = await pdf.getPage(p), tc = await pg.getTextContent(); res.text += tc.items.map(i => i.str).join(' ') + '\n';
        if (p <= 6) { const vp = pg.getViewport({ scale: 1.3 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; res.pages.push(c.toDataURL('image/jpeg', .7)); }
      }
    } else if (n.endsWith('.docx')) {
      await loadJS('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js');
      const ab = await file.arrayBuffer(), h = await mammoth.convertToHtml({ arrayBuffer: ab }), t = await mammoth.extractRawText({ arrayBuffer: ab });
      res.html = clean(h.value); res.text = t.value;
    } else if (n.endsWith('.txt')) res.text = await file.text();
    else throw new Error('Format non pris en charge (Word .docx, PDF, image ou .txt).');
    res.text = res.text.replace(/\s+\n/g, '\n').slice(0, 20000); return res;
  }
  function timeline(text) {
    const out = [], lines = text.split(/\n|(?<=[.!?])\s+/).map(x => x.trim()).filter(x => x.length > 4);
    for (const l of lines) {
      let m, clock = null, rel = null;
      if ((m = /(?:^|\D)([01]?\d|2[0-3])\s*(?:h|H|:)\s*([0-5]\d)?(?!\d)/.exec(l))) clock = (+m[1]) * 60 + (+m[2] || 0);
      else if ((m = /\bT\s*\+\s*(\d{1,3})/i.exec(l)) || (m = /(?:après|apres|au bout de|à|a)\s+(\d{1,3})\s*(?:min|minutes|mn)\b/i.exec(l)) || (m = /(\d{1,3})\s*(?:min|minutes|mn)\b/i.exec(l))) rel = +m[1];
      if (clock != null || rel != null) out.push({ txt: l.slice(0, 220), clock, rel });
    }
    return out;
  }
  let curScen = null;
  function scenView(sc0, fresh) {
    const okImg = p => typeof p === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p);
    const sc = { name: String(sc0.name || 'Scénario'), text: String(sc0.text || ''), html: sc0.html ? clean(String(sc0.html)) : '', pages: (sc0.pages || []).filter(okImg) };
    curScen = sc; const tl = timeline(sc.text || '');
    SX.openM(`<h2>SCÉNARIO · ${esc(sc.name)}</h2><div class="scn">` +
      (sc.html ? `<div class="doc">${sc.html}</div>` : '') +
      sc.pages.map((p, i) => `<div><img src="${p}" alt="Page ${i + 1}"><br><button class="b" data-l="${i}">Utiliser comme calque de l’étage choisi</button></div>`).join('') +
      (!sc.html && sc.text ? `<div class="cd" style="font-size:11px;max-height:30vh;overflow:auto;white-space:pre-wrap">${esc(sc.text.slice(0, 4000))}</div>` : '') +
      `<h2>CHRONOLOGIE DÉTECTÉE</h2>` + (tl.length ? tl.map(x => `<div class="cd" style="font-size:11px"><b>${x.clock != null ? String(Math.floor(x.clock / 60)).padStart(2, '0') + ':' + String(x.clock % 60).padStart(2, '0') : 'T+' + x.rel + ' min'}</b> · ${esc(x.txt)}</div>`).join('') : '<div class="cd">Aucune heure détectée dans le texte.</div>') +
      `<button class="b" id="sr1">Reconstituer l’incendie depuis ce scénario</button> ${fresh && host ? '<button class="b" id="sr2">Joindre au dossier diffusé</button>' : ''}</div>`);
    $('mb').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const f = Math.max(0, SX.sel), u = sc.pages[+b.dataset.l]; SX.imgs[f] = u; SX.setImg(f, u); $('md').hidden = true; SXU.toast('Plan placé en calque sur ' + SX.NAMES[f] + '.'); });
    $('sr1').onclick = () => repPanel(tl.map(x => ({ t: x.clock != null ? String(Math.floor(x.clock / 60)).padStart(2, '0') + ':' + String(x.clock % 60).padStart(2, '0') : String(x.rel), txt: x.txt, cell: null })));
    if ($('sr2')) $('sr2').onclick = async () => { try { const m = SX.snap(); m.scen = { name: sc.name, text: sc.text.slice(0, 8000), html: sc.html && sc.html.length < 150000 ? sc.html : '', pages: await Promise.all(sc.pages.slice(0, 3).map(p => shrink(p, 900, .6))) }; await api('/api/sims/' + host.id, { model: m }, 'PUT'); alert('Scénario joint : vos invités peuvent l’ouvrir.'); } catch (e) { alert(e.message); } };
  }
  function scenPanel() {
    SX.openM(`<h2>SCÉNARIO PAPIER</h2><div class="cd" style="font-size:11px">Importez un scénario ou un rapport : Word (.docx), PDF, photo ou scan (image). Vous pouvez le lire, utiliser un plan comme calque sur le bâtiment, et en tirer la chronologie pour reconstituer l’incendie.</div><label class="b" style="display:block;text-align:center;padding:12px">Choisir un fichier<input id="sf1" type="file" accept=".docx,.pdf,.txt,image/*" hidden></label><div id="sx" class="am"></div>`);
    $('sf1').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('sx').textContent = 'Lecture du fichier…'; try { scenView(await readFile(f), true); } catch (er) { $('sx').textContent = er.message; } };
  }

  // =================== Reconstitution depuis un rapport ===================
  let REP = { obs: [], active: false, sched: [] };
  const parseT = s => { s = String(s).trim(); let m; if ((m = /^(\d{1,2})\s*[h:]\s*(\d{2})?$/i.exec(s))) return { clock: +m[1] * 60 + (+m[2] || 0) }; if ((m = /^\+?\s*(\d{1,3})(?:[.,]\d+)?\s*(?:min|mn|')?$/i.exec(s))) return { rel: +m[1] }; return null; };
  function normObs() {
    const L = REP.obs.map(o => ({ o, p: parseT(o.t) })).filter(x => x.p), clocks = L.filter(x => x.p.clock != null);
    const useClock = clocks.length >= Math.max(2, L.length - clocks.length);
    const base = useClock ? Math.min(...clocks.map(x => x.p.clock)) : 0;
    return L.map(x => ({ ...x, m: useClock ? (x.p.clock != null ? x.p.clock - base : null) : (x.p.rel != null ? x.p.rel : null) })).filter(x => x.m != null);
  }
  const cellIdx = c => SX.id(c[0], c[1], c[2]);
  function fit(pts, t0) { // t = a + K*d  (a fixé si t0 défini)
    if (!pts.length) return null;
    if (t0 != null) { const num = pts.reduce((s, p) => s + p.d * (p.t - t0), 0), den = pts.reduce((s, p) => s + p.d * p.d, 0); if (!den) return null; const K = num / den; return { K, a: t0, e: Math.sqrt(pts.reduce((s, p) => s + (p.t - t0 - K * p.d) ** 2, 0) / pts.length) }; }
    const n = pts.length, sd = pts.reduce((s, p) => s + p.d, 0), st = pts.reduce((s, p) => s + p.t, 0), sdd = pts.reduce((s, p) => s + p.d * p.d, 0), sdt = pts.reduce((s, p) => s + p.d * p.t, 0), den = n * sdd - sd * sd;
    if (Math.abs(den) < 1e-9) return null; const K = (n * sdt - sd * st) / den, a = (st - K * sd) / n;
    return { K, a, e: Math.sqrt(pts.reduce((s, p) => s + (p.t - a - K * p.d) ** 2, 0) / n) };
  }
  function analyse() {
    const N = normObs().filter(x => x.o.cell); const out = [];
    if (N.length < 2) return { err: 'Placez au moins 2 observations sur le plan (bouton 📍) avec leur heure.' };
    const tmin = Math.min(...N.map(x => x.m));
    // 1) origine connue : le foyer actuel
    const known = REP.originSet;
    if (known) {
      const pts = N.map(x => ({ d: SX.fd[cellIdx(x.o.cell)], t: x.m - tmin, ...x })).filter(p => p.d > 0);
      const r = fit(pts, REP.t0 != null ? REP.t0 : null);
      if (!r || r.K <= 0) return { err: 'Les observations ne permettent pas de caler la vitesse (distances nulles ou incohérentes).' };
      return { mode: 'connue', K: r.K, a: r.a, e: r.e, ig: SX.IG, pts, tmin };
    }
    // 2) origine inconnue : meilleur foyer parmi toutes les cases
    if (N.length < 3) return { err: 'Sans foyer connu, placez au moins 3 observations (ou choisissez le foyer avec 📍 Foyer).' };
    const D = N.map(x => SX.bfs([cellIdx(x.o.cell)], -1)), cand = [];
    for (let c = 0; c < SX.N; c++) {
      const f = SX.ff(c), y = SX.fy(c), x = SX.fx(c), v = SX.G[f][y][x]; if (v !== 0 && v !== 2) continue;
      const pts = N.map((o, j) => ({ d: D[j][c], t: o.m - tmin })); if (pts.some(p => p.d < 0)) continue;
      const r = fit(pts); if (!r || r.K < .05 || r.K > 4) continue; cand.push({ c, ...r });
    }
    cand.sort((a, b) => a.e - b.e);
    const top = []; for (const k of cand) { if (top.length >= 3) break; if (top.every(t => Math.hypot(SX.fx(t.c) - SX.fx(k.c), SX.fy(t.c) - SX.fy(k.c)) > 4 || SX.ff(t.c) !== SX.ff(k.c))) top.push(k); }
    if (!top.length) return { err: 'Aucune origine cohérente trouvée : vérifiez les heures et les cases.' };
    return { mode: 'inconnue', top, N, tmin };
  }
  function repPanel(pre) {
    if (pre && pre.length) REP.obs = pre;
    if (!REP.obs.length) REP.obs.push({ t: '', txt: '', cell: null });
    const row = (o, i) => `<div class="cd"><input data-f="t" data-i="${i}" value="${esc(o.t)}" placeholder="Heure (14:32) ou minutes (+8)" style="width:44%"><button class="b" data-p="${i}">${o.cell ? '📍 ' + SX.NAMES[o.cell[0]] + ' ' + o.cell[1] + ',' + o.cell[2] : '📍 Placer'}</button> <button class="b" data-x="${i}">✕</button><input data-f="txt" data-i="${i}" value="${esc(o.txt)}" placeholder="Constat (ex. fumée dense au couloir)"></div>`;
    SX.openM(`<h2>RECONSTITUTION D’UN INCENDIE</h2><div class="cd" style="font-size:11px">Saisissez les constats du rapport avec leur heure et leur lieu (touchez 📍 puis la case sur le plan). L’outil retrouve le foyer le plus probable, calibre la vitesse de propagation du modèle sur ces constats, puis vous rejouez le sinistre en 3D. Estimation indicative : elle n’établit pas les causes.</div>${REP.obs.map(row).join('')}<button class="b" id="ra">+ Constat</button> <button class="b" id="rf">📍 Foyer connu</button> <button class="b" id="ro">Analyser</button><div id="rz"></div>`);
    const M = $('mb'), keep = () => M.querySelectorAll('[data-f]').forEach(e => { REP.obs[+e.dataset.i][e.dataset.f] = e.value; });
    M.querySelectorAll('[data-f]').forEach(e => e.oninput = keep);
    $('ra').onclick = () => { keep(); REP.obs.push({ t: '', txt: '', cell: null }); repPanel(); };
    M.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { keep(); REP.obs.splice(+b.dataset.x, 1); repPanel(); });
    M.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { keep(); $('md').hidden = true; SXU.pickCell(c => { REP.obs[+b.dataset.p].cell = c; repPanel(); }, 'Touchez la case où le constat a été fait.'); });
    $('rf').onclick = () => { keep(); $('md').hidden = true; SXU.pickCell(c => { SX.setIG(cellIdx(c)); REP.originSet = true; repPanel(); }, 'Touchez la case du départ de feu connu.'); };
    $('ro').onclick = () => {
      keep(); const r = analyse(), z = $('rz');
      if (r.err) { z.innerHTML = '<div class="cd rd">' + esc(r.err) + '</div>'; return; }
      const CS = SX.CS;
      if (r.mode === 'connue') {
        z.innerHTML = `<div class="cd gr">Vitesse de propagation calibrée : <b>${r.K.toFixed(2)} min par case</b> (≈ ${(CS / r.K).toFixed(1)} m/min) · écart moyen ±${r.e.toFixed(1)} min</div>` + r.pts.map(p => `<div class="cd" style="font-size:11px">${esc(p.o.txt || 'Constat')} · ${SX.NAMES[p.o.cell[0]]} · observé T+${p.t.toFixed(0)} min · modèle T+${(r.a + r.K * p.d).toFixed(1)} min</div>`).join('') + '<button class="b" id="rg">Caler le modèle et rejouer</button>';
        $('rg').onclick = () => { applyRep(r.ig, r.K, r.a, r.tmin); };
      } else {
        z.innerHTML = '<div class="cd gr"><b>Origines les plus probables</b></div>' + r.top.map((k, i) => `<div class="cd"><b>${i + 1}. ${SX.NAMES[SX.ff(k.c)]} · case ${SX.fx(k.c)},${SX.fy(k.c)}</b><br>Vitesse ${k.K.toFixed(2)} min/case (≈ ${(CS / k.K).toFixed(1)} m/min) · début estimé ${k.a <= 0 ? 'T' + k.a.toFixed(1) : 'T+' + k.a.toFixed(1)} min avant le premier constat · écart ±${k.e.toFixed(1)} min<br><button class="b" data-g="${i}">Placer ce foyer et rejouer</button></div>`).join('');
        z.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const k = r.top[+b.dataset.g]; REP.originSet = true; applyRep(k.c, k.K, k.a, r.tmin); });
      }
    };
  }
  function applyRep(ig, K, a, tmin) {
    K = Math.min(3, Math.max(.1, K)); SX.setK(K); SX.setIG(ig); REP.originSet = true;
    const off = a; // T0 du modèle = ignition ; constat i à (m_i - tmin) - a depuis l'ignition
    REP.active = true; REP.sched = normObs().map(x => ({ at: (x.m - tmin) - off, txt: x.o.txt, clock: x.p.clock })).filter(x => x.txt).sort((p, q) => p.at - q.at);
    SX.t = 0; SX.SPD = .1; SX.playing = true; $('md').hidden = true; SXU.toast(`Reconstitution lancée : propagation calée à ${K.toFixed(2)} min/case. Le foyer est placé ; le temps s’écoule à ×6.`);
  }
  setInterval(() => {
    if (!REP.active || !REP.sched.length) { cap.hidden = true; return; }
    const shown = REP.sched.filter(s => s.at <= SX.t + .01).slice(-2);
    if (!shown.length) { cap.hidden = true; return; } cap.hidden = false;
    cap.innerHTML = shown.map(s => `<b>T+${Math.max(0, s.at).toFixed(0)} min</b> · ${esc(s.txt)}`).join('<br>');
  }, 500);

  SX.addTool('🎬', 'Simulations partagées (direct, invités, relecture)', simPanel);
  SX.addTool('📄', 'Scénario papier : Word, PDF, image', scenPanel);
  SX.addTool('📑', 'Reconstituer un incendie depuis un rapport', () => repPanel());
  window.SXS = { readFile, simPanel, watchSim, hostSim, stopAll, scenPanel, repPanel, loadModel: m => { stopAll(); SXU.clear(); SX.loadP(m); } };
})();
