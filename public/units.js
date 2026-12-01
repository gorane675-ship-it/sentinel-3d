/* SENTINEL 3D — unités pilotables (drones, robot, pompiers, secouriste), vue embarquée,
   essai de capacité en situation d'incendie. Exposé : window.SXU */
(() => {
  'use strict';
  const T = THREE, $ = SX.$, esc = SX.esc;
  const SPEC = {
    drone_reco: { n: 'Drone de reconnaissance (quadricoptère)', ic: '🚁', air: true, model: 'reco', v: 7, en: 25, tMax: 60, tKill: 110, thermal: false, fov: 78, vis: 3.4, pre: 'D', d: 'Caméra optique : la fumée l’aveugle. Autonomie 25 min. Supporte environ 60 °C avant dommages.' },
    drone_therm: { n: 'Drone thermique ISR (hexacoptère)', ic: '🛸', air: true, model: 'therm', v: 9, en: 35, tMax: 55, tKill: 95, thermal: true, fov: 72, vis: 3.6, pre: 'T', d: 'Caméra thermique : voit à travers la fumée. Autonomie 35 min. Supporte environ 55 °C.' },
    robot: { n: 'Robot rampant chenillé', ic: '🤖', model: 'robot', v: 1.5, en: 90, tMax: 150, tKill: 420, thermal: true, fov: 82, vis: 3.2, eyes: .38, pre: 'R', d: 'Chenilles, caméra thermique, autonomie 90 min. Ne monte pas les escaliers. Supporte environ 150 °C.' },
    pomp_ari: { n: 'Pompier en tenue de feu + ARI', ic: '🧑‍🚒', model: 'pomp', v: 1.3, en: 30, tMax: 90, tKill: 320, ari: true, fov: 84, vis: 1.6, eyes: 1.6, pre: 'P', d: 'Tenue de feu, appareil respiratoire : 30 min d’air au repos, environ 17 min en effort. Chaleur : danger au-delà de 90 °C.' },
    pomp_lance: { n: 'Pompier porte-lance (500 L/min)', ic: '🔥', model: 'pomp', v: 1.2, en: 30, tMax: 90, tKill: 320, ari: true, lance: true, fov: 84, vis: 1.6, eyes: 1.6, pre: 'L', d: 'Comme le pompier ARI, avec une lance : le jet refroidit autour de lui (−45 % de chaleur ressentie), 2 000 L d’eau.' },
    secouriste: { n: 'Secouriste (sans ARI)', ic: '⛑️', model: 'med', v: 1.4, en: 120, tMax: 45, tKill: 120, fov: 84, vis: 1.6, eyes: 1.6, pre: 'S', d: 'Sans appareil respiratoire : la fumée l’intoxique rapidement. Supporte environ 45 °C.' }
  };
  const EQI = {
    ext: ['Extincteur 6 kg', 'Portée 3 à 6 m, 9 à 15 s. Maîtrise un foyer naissant (moins de 2 m²).'],
    sec: ['Trousse de premiers secours', 'Pansements, couverture de survie, garrot, oxygène portable.'],
    bra: ['Brancard', 'Évacuation d’une victime : vitesse de portage 0,6 m/s.'],
    hyd: ['Hydrant', 'Débit selon le réseau ; 1 à 4 lances.'],
    col: ['Colonne sèche', 'Alimentée par un engin au pied du bâtiment.'],
    eau: ['Point d’eau naturel ou artificiel', 'Réserve pour le pompage.'],
    fpt: ['FPT · Camion pompe', 'Citerne 3 000 L · pompe 2 000 L/min · jet 40 m · 6 pompiers.'],
    vsav: ['VSAV · Ambulance', 'Secours à personne : 2 brancards, oxygène, défibrillateur.'],
    epa: ['EPA · Échelle aérienne 30 m', 'Sauvetage en hauteur jusqu’à 30 m (environ 9 étages), portée latérale 20 m.']
  };
  const list = [], DEG = Math.PI / 180;
  let sel = null, placing = null, picking = null, nextN = 1, thermalView = false, fullPov = false, lastW = 0, lastH = 0;
  const inp = { f: 0, b: 0, l: 0, r: 0, rl: 0, rr: 0, up: 0, dn: 0, boost: 0 };
  let selRemote = null, remoteThermal = false;
  const ucam = new T.PerspectiveCamera(75, 1.6, .05, 400), fogCol = new T.Color(0x2b2f33);
  const pos = u => new T.Vector3(u.x, u.f * SX.gap + .15 + u.y, u.z);
  const cellOf = (x, z) => [Math.floor(x / SX.CS + SX.W / 2), Math.floor(z / SX.CS + SX.H / 2)];
  const cx2x = cx => (cx - SX.W / 2 + .5) * SX.CS, cz2z = cy => (cy - SX.H / 2 + .5) * SX.CS;
  const fmtT = () => 'T+' + SX.t.toFixed(1) + ' min';

  // ---------- Création / maillage ----------
  function label(txt, col) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 10, 128, 44); x.font = '700 34px sans-serif'; x.fillStyle = col; x.textAlign = 'center'; x.fillText(txt, 64, 46);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.set(3.4, 1.7, 1); return s;
  }
  function build(u) {
    const sp = SPEC[u.k], o = new T.Group(), m = sp.air || sp.model === 'robot' ? SXM.drone(sp.model === 'robot' ? 'robot' : sp.model) : SXM.human(sp.model, list.length);
    m.scale.setScalar(sp.vis); m.rotation.order = 'YXZ'; o.add(m); u.model = m;
    const r = new T.Mesh(new T.RingGeometry(.9, 1.1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: .0, depthTest: false }));
    r.position.y = .02; r.scale.setScalar(sp.vis * .6); o.add(r); u.ring = r;
    u.line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, -1, 0)]), new T.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: .5 })); u.line.visible = !!sp.air; o.add(u.line);
    u.tag = label(u.name, '#ffffff'); u.tag.position.y = sp.air ? sp.vis * .5 + .6 : sp.vis * 1.95; o.add(u.tag);
    SX.S.add(o); u.obj = o;
  }
  function add(k, f, cx, cy) {
    const sp = SPEC[k]; if (!sp || list.length >= 12) return null;
    const u = { id: sp.pre + (nextN++), k, name: sp.pre + (nextN - 1), f, x: cx2x(cx), z: cz2z(cy), y: sp.air ? 1.2 : 0, hd: 0, pitch: sp.air ? -.25 : 0, hp: 100, en: 100, al: true, T: 22, sm: 0, burn: false, water: 2000, spray: false, dist: 0, maxT: 22, minEn: 100, wk: 0, mv: 0, log: [], why: '', first: null, thermal: !!sp.thermal, remote: false };
    build(u); list.push(u); logu(u, 'Mise en place (' + SX.NAMES[f] + ')'); return u;
  }
  function addAtEntrance(k) {
    const e = SX.EX[0] != null ? SX.EX[0] : SX.near(0, true), f = SX.ff(e); let cx = SX.fx(e), cy = SX.fy(e);
    const mx = Math.sign(SX.W / 2 - cx), my = Math.sign(SX.H / 2 - cy), horiz = Math.abs(SX.W / 2 - cx) >= Math.abs(SX.H / 2 - cy);
    for (let i = 0; i < 3; i++) { const nx = cx + (horiz ? mx : 0), ny = cy + (horiz ? 0 : my); if (blocked(f, nx, ny)) break; cx = nx; cy = ny; }
    const u = add(k, f, cx, cy); if (u) { u.hd = Math.atan2(horiz ? mx : 0, horiz ? 0 : my) || 0; if (horiz) u.hd = mx > 0 ? Math.PI / 2 : -Math.PI / 2; else u.hd = my > 0 ? 0 : Math.PI; select(u.id); } return u;
  }
  function remove(u) { SX.S.remove(u.obj); list.splice(list.indexOf(u), 1); if (sel === u.id) select(null); }
  function clear() { while (list.length) remove(list[0]); nextN = 1; select(null); }
  const get = id => list.find(u => u.id === id);
  const logu = (u, s) => { u.log.push(fmtT() + ' · ' + s); if (u.log.length > 60) u.log.shift(); };

  // ---------- Physique ----------
  const blocked = (f, cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= SX.W || cy >= SX.H) return true;
    const v = SX.G[f][cy][cx]; return v === 1 || v === 4;
  };
  const canAt = (f, x, z, r) => { for (const [a, b] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const [cx, cy] = cellOf(x + a, z + b); if (blocked(f, cx, cy)) return false; } return true; };
  function env(u) {
    const [cx, cy] = cellOf(u.x, u.z), tt = SX.t, CS = SX.CS, W = SX.W, H = SX.H;
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return { T: 22, sm: 0, burn: false };
    let Tm = 22, burn = false;
    for (let df = -1; df <= 1; df++) {
      const f2 = u.f + df; if (f2 < 0 || f2 >= SX.NF) continue; const w = df === 0 ? 1 : .35;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x2 = cx + dx, y2 = cy + dy; if (x2 < 0 || y2 < 0 || x2 >= W || y2 >= H) continue;
        if (!SX.bn(SX.id(f2, x2, y2), tt)) continue;
        const dd = Math.hypot(dx, dy) * CS; Tm += w * 480 / (1 + (dd / 1.6) * (dd / 1.6));
        if (df === 0 && dx === 0 && dy === 0) burn = true;
      }
    }
    if (burn) Tm = Math.max(Tm, 650);
    const d = SX.fd[SX.id(u.f, cx, cy)]; let sm = 0;
    if (d >= 0 && d * SX.KS <= tt) sm = Math.min(1, .5 + (tt - d * SX.KS) * .1);
    return { T: Math.min(Tm, 900), sm, burn };
  }
  function stairs(u, dir) {
    const [cx, cy] = cellOf(u.x, u.z); if (SX.G[u.f][cy] === undefined || SX.G[u.f][cy][cx] !== 3) return false;
    const f2 = u.f + dir; if (f2 < 0 || f2 >= SX.NF || blocked(f2, cx, cy)) return false;
    u.f = f2; if (SPEC[u.k].air) u.y = dir > 0 ? .5 : SX.FH - .55; else u.y = 0; logu(u, 'Escalier → ' + SX.NAMES[f2]); return true;
  }
  function physics(u, dt, dts, manual) {
    const sp = SPEC[u.k]; let moving = false;
    if (u.al) {
      if (manual) {
        u.hd += (inp.rr - inp.rl) * 1.9 * dt;
        const fw = inp.f - inp.b, st = inp.r - inp.l, wear = .45 + .55 * u.hp / 100, v = sp.v * (inp.boost ? 1.6 : 1) * (sp.air ? 1 : wear) * (sp.ari || sp.model === 'med' ? 1 : 1);
        if ((fw || st) && u.en > 0) {
          const n = Math.hypot(fw, st), sm = (!sp.air && u.sm > .3 ? .7 : 1);
          const dx = (Math.sin(u.hd) * fw - Math.cos(u.hd) * st) / n * v * sm * dt, dz = (Math.cos(u.hd) * fw + Math.sin(u.hd) * st) / n * v * sm * dt, r = sp.air ? .2 : .28;
          if (canAt(u.f, u.x + dx, u.z, r)) u.x += dx; if (canAt(u.f, u.x, u.z + dz, r)) u.z += dz;
          u.dist += Math.hypot(dx, dz); moving = true; u.wk += dt * v * 5;
        }
        const vz = inp.up - inp.dn;
        if (vz && u.en > 0) {
          if (sp.air) {
            u.y += vz * 2.5 * dt; const top = SX.FH - .35;
            if (u.y > top) { u.y = top; if (!stairs(u, 1)) u.y = top; }
            if (u.y < .25) { u.y = .25; stairs(u, -1); }
          } else if (sp.model !== 'robot' && !u.stairLock) { if (stairs(u, vz > 0 ? 1 : -1)) u.stairLock = 25; }
        }
        if (u.stairLock) u.stairLock--;
        if (sp.air) u.pitch = Math.max(-1.1, Math.min(.5, u.pitch + (inp.pu || 0) * dt));
      }
    } else if (sp.air && u.y > 0) u.y = Math.max(0, u.y - 3 * dt);
    if (!u.remote) u.mv = moving ? 1 : 0;
    if (u.remote) return;
    // environnement, usure, consommation (temps de simulation)
    const e = env(u); u.T = e.T; u.sm = e.sm; u.burn = e.burn;
    let Tm = e.T; if (u.spray && u.water > 0) Tm = 22 + (Tm - 22) * .55;
    u.maxT = Math.max(u.maxT, Tm);
    if (!u.al || dts <= 0) return;
    let dmg = 0;
    if (Tm > sp.tMax) { dmg += (Tm - sp.tMax) / (sp.tKill - sp.tMax) * 5; u.why = 'chaleur (' + Math.round(Tm) + ' °C)'; if (u.first == null) { u.first = SX.t; logu(u, 'Seuil de chaleur dépassé : ' + Math.round(Tm) + ' °C (limite ' + sp.tMax + ' °C)'); } }
    if (!sp.air && !sp.ari && u.sm > .2) { dmg += u.sm * (sp.model === 'med' ? 1.1 : .5); u.why = 'fumées toxiques'; }
    if (sp.ari && u.en <= 0) { dmg += 3 + u.sm * 6; u.why = 'air épuisé'; }
    if (u.spray && u.water > 0) { u.water = Math.max(0, u.water - 500 / 60 * dts); if (u.water === 0) logu(u, 'Citerne vide'); }
    u.hp = Math.max(0, u.hp - dmg * dts);
    const base = 100 / (sp.en * 60), moveF = sp.air ? 1.25 : (moving ? 1.8 : 1), heatF = 1 + Math.max(0, Tm - 22) / 250;
    const before = u.en; u.en = Math.max(0, u.en - base * moveF * heatF * dts); u.minEn = Math.min(u.minEn, u.en);
    if (before > 15 && u.en <= 15) logu(u, (sp.ari ? 'Air' : 'Énergie') + ' à 15 %');
    if (u.en <= 0 && before > 0) { logu(u, sp.air ? 'Batterie épuisée : atterrissage forcé' : sp.ari ? 'Air épuisé : retrait immédiat' : 'Énergie épuisée'); if (sp.air || sp.model === 'robot') { u.al = false; u.why = 'énergie épuisée'; } }
    if (u.hp <= 0 && u.al) { u.al = false; logu(u, 'Hors d’état : ' + u.why); if (u.id === sel) toast(u.name + ' hors d’état (' + u.why + ')'); }
  }

  // ---------- Entrées clavier / pad ----------
  const KEYS = { ArrowUp: 'f', z: 'f', w: 'f', ArrowDown: 'b', s: 'b', ArrowLeft: 'l', q: 'l', ArrowRight: 'r', d: 'r', a: 'rl', e: 'rr', r: 'up', PageUp: 'up', f: 'dn', PageDown: 'dn', Shift: 'boost' };
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '');
  addEventListener('keydown', e => { if (typing(e) || !sel) return; const k = KEYS[e.key] || KEYS[(e.key || '').toLowerCase()]; if (k) { inp[k] = 1; e.preventDefault(); } if (e.key === 't') toggleThermal(); if (e.key === 'v') toggleFull(); if (e.key === 'l') toggleSpray(); });
  addEventListener('keyup', e => { const k = KEYS[e.key] || KEYS[(e.key || '').toLowerCase()]; if (k) inp[k] = 0; });
  addEventListener('blur', () => { for (const k in inp) inp[k] = 0; });

  // ---------- Interface ----------
  const css = document.createElement('style');
  css.textContent = `#pad{width:160px;position:fixed;left:8px;bottom:calc(var(--uih,40vh) + 8px);z-index:11;background:var(--pan);border:1px solid var(--cy);border-radius:8px;padding:6px;touch-action:none;user-select:none}
#pad .g{display:grid;grid-template-columns:repeat(3,46px);gap:4px}#pad button{height:40px;padding:0;font-size:15px;touch-action:none}
#pad .ln{font-size:9px;color:var(--dim);text-align:center;margin:3px 0}#pad .tr{display:flex;gap:4px;margin-top:4px}#pad .tr button{flex:1;height:32px;font-size:11px;padding:0 2px}
#pip{position:fixed;right:8px;bottom:calc(var(--uih,40vh) + 8px);width:min(54vw,430px);aspect-ratio:16/10;z-index:11;border:2px solid var(--cy);border-radius:6px;pointer-events:none;overflow:hidden}
#pip.full{inset:0;width:auto;aspect-ratio:auto;border-radius:0;border:0}#pip .th{position:absolute;inset:0;pointer-events:none;backdrop-filter:grayscale(1) contrast(1.5) sepia(1) hue-rotate(-25deg) saturate(5) brightness(1.1)}
#pip .hud{position:absolute;left:0;right:0;top:0;padding:3px 6px;background:linear-gradient(rgba(0,0,0,.7),transparent);font-size:10px;color:#fff;text-shadow:0 0 3px #000}
#pip .al{position:absolute;left:0;right:0;bottom:0;padding:3px 6px;background:rgba(0,0,0,.55);font-size:11px;color:#ffb300}
#pip .xh{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px;border:1px solid rgba(255,255,255,.7);border-radius:50%}
#pbtn{position:fixed;right:8px;bottom:calc(var(--uih,40vh) + 14px + min(54vw,430px)*.625);z-index:12;display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;max-width:62vw}body.pf #pbtn{bottom:12px}body.pf #uit{display:none}#pbtn button{padding:4px 7px;font-size:11px;background:var(--pan)}
#uinfo{position:fixed;left:50%;top:calc(60px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:14;max-width:min(92vw,420px);background:var(--pan);border:1px solid var(--cy);border-left:4px solid var(--cy);padding:8px 10px;font-size:11px;line-height:1.45;user-select:text}
#uinfo[hidden],#pad[hidden],#pip[hidden],#pbtn[hidden]{display:none}`;
  document.head.appendChild(css);
  const pad = document.createElement('div'); pad.id = 'pad'; pad.hidden = true;
  pad.innerHTML = `<div class="ln" id="pn"></div><div class="g">
<button class="b" data-k="rl" title="Tourner à gauche">⟲</button><button class="b" data-k="f" title="Avant">▲</button><button class="b" data-k="rr" title="Tourner à droite">⟳</button>
<button class="b" data-k="l" title="Gauche">◀</button><button class="b" id="pbo" title="Accélérer">⚡</button><button class="b" data-k="r" title="Droite">▶</button>
<button class="b" data-k="dn" title="Descendre">⤓</button><button class="b" data-k="b" title="Arrière">▼</button><button class="b" data-k="up" title="Monter">⤒</button></div>
<div class="tr"><button class="b" data-k="pd" title="Caméra vers le bas">📷↓</button><button class="b" data-k="pu" title="Caméra vers le haut">📷↑</button></div>
<div class="ln">Avant · Arrière · Gauche · Droite · ⟲⟳ pivoter · ⤒⤓ monter/descendre ou escalier</div>`;
  document.body.appendChild(pad);
  pad.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k, on = v => e => { e.preventDefault(); if (k === 'pd') inp.pu = v ? -1 : 0; else if (k === 'pu') inp.pu = v ? 1 : 0; else inp[k] = v; };
    b.addEventListener('pointerdown', on(1)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, on(0)));
  });
  pad.querySelector('#pbo').addEventListener('pointerdown', e => { e.preventDefault(); inp.boost = inp.boost ? 0 : 1; e.target.classList.toggle('on', !!inp.boost); });
  const pip = document.createElement('div'); pip.id = 'pip'; pip.hidden = true;
  pip.innerHTML = '<div class="hud"></div><div class="xh"></div><div class="th" hidden></div><div class="al"></div>';
  document.body.appendChild(pip);
  const pbtn = document.createElement('div'); pbtn.id = 'pbtn'; pbtn.hidden = true;
  pbtn.innerHTML = '<button class="b" id="pbt">Thermique</button><button class="b" id="pbf">Plein écran</button><button class="b" id="pbl" hidden>Lance</button><button class="b" id="pbs">⏸/▶</button><button class="b" id="pb1">×1</button><button class="b" id="pb6">×6</button><button class="b" id="pb36">×36</button><button class="b" id="pbx">Libérer</button>';
  document.body.appendChild(pbtn);
  const info = document.createElement('div'); info.id = 'uinfo'; info.hidden = true; document.body.appendChild(info);
  info.onclick = () => { info.hidden = true; };
  let toastT = 0; function toast(h) { info.innerHTML = h; info.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { info.hidden = true; }, 6000); }
  function toggleThermal() { const u = get(sel); if (!u) return; if (!SPEC[u.k].thermal) { toast('Cette unité n’a qu’une caméra optique : la fumée la rend aveugle. Utilisez le drone thermique ou le robot.'); return; } thermalView = !thermalView; pbtn.querySelector('#pbt').classList.toggle('on', thermalView); }
  function toggleFull() { fullPov = !fullPov; document.body.classList.toggle('pf', fullPov); pip.classList.toggle('full', fullPov); pbtn.querySelector('#pbf').classList.toggle('on', fullPov); }
  function toggleSpray() { const u = get(sel); if (u && SPEC[u.k].lance) { u.spray = !u.spray; logu(u, u.spray ? 'Lance ouverte' : 'Lance fermée'); pbtn.querySelector('#pbl').classList.toggle('on', u.spray); } }
  const setSpd = v => { SX.SPD = v; if (!SX.playing) SX.playing = true; };
  pbtn.querySelector('#pbt').onclick = toggleThermal; pbtn.querySelector('#pbf').onclick = toggleFull; pbtn.querySelector('#pbl').onclick = toggleSpray;
  pbtn.querySelector('#pbs').onclick = () => { SX.playing = !SX.playing; };
  pbtn.querySelector('#pb1').onclick = () => setSpd(1 / 60); pbtn.querySelector('#pb6').onclick = () => setSpd(.1); pbtn.querySelector('#pb36').onclick = () => setSpd(.6);
  pbtn.querySelector('#pbx').onclick = () => select(null);

  function select(id) {
    sel = id; const u = id && get(id);
    if (!u) { sel = null; pad.hidden = true; if (!selRemote) { pip.hidden = true; pbtn.hidden = true; } for (const k in inp) inp[k] = 0; list.forEach(x => { x.ring.material.opacity = 0; }); return; }
    list.forEach(x => { x.ring.material.opacity = x === u ? .85 : 0; });
    thermalView = !!SPEC[u.k].thermal; pbtn.querySelector('#pbt').classList.toggle('on', thermalView);
    pad.hidden = !!SX.viewer; pip.hidden = false; pbtn.hidden = !!SX.viewer;
    pbtn.querySelector('#pbl').hidden = !SPEC[u.k].lance; pad.querySelectorAll('[data-k="dn"],[data-k="up"]').forEach(b => { b.hidden = false; });
    pad.querySelectorAll('[data-k="pd"],[data-k="pu"]').forEach(b => { b.style.visibility = SPEC[u.k].air ? 'visible' : 'hidden'; });
    pad.querySelector('#pn').textContent = SPEC[u.k].ic + ' ' + u.name + ' · ' + SPEC[u.k].n;
  }

  // ---------- Sélection au toucher ----------
  function screenOf(v) { const p = v.clone().project(SX.cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p.z]; }
  function onTap(e) {
    if (picking) { const c = SX.cellAt(e); if (c) { const cb = picking; picking = null; document.body.style.cursor = ''; cb(c); return true; } return true; }
    if (placing) { const c = SX.cellAt(e); if (c && !blocked(c[0], c[1], c[2])) { const u = add(placing, c[0], c[1], c[2]); placing = null; if (u) select(u.id); } return true; }
    const cand = [];
    list.forEach(u => { const [x, y, z] = screenOf(pos(u)); if (z < 1) cand.push({ d: Math.hypot(x - e.clientX, y - e.clientY) - 10, t: 'u', o: u }); });
    SX.eq.forEach((q, i) => { const p = SX.P(q.i); const [x, y, z] = screenOf(p); if (z < 1) cand.push({ d: Math.hypot(x - e.clientX, y - e.clientY), t: 'e', o: q }); });
    SX.pp.forEach(o => { if (o.st === 2) return; const p = SX.P(o.c); if (o.n >= 0 && o.p > 0) p.lerp(SX.P(o.n), Math.min(1, o.p)); const [x, y, z] = screenOf(p); if (z < 1) cand.push({ d: Math.hypot(x - e.clientX, y - e.clientY) + 6, t: 'p', o }); });
    cand.sort((a, b) => a.d - b.d);
    const c = cand[0]; if (!c || c.d > 34) return false;
    if (c.t === 'u') { if (!c.o.remote || true) select(c.o.id); showUnit(c.o); return true; }
    if (c.t === 'e') { showEq(c.o); return true; }
    showPerson(c.o); return true;
  }
  const surface = () => { let n = 0; for (let i = 0; i < SX.N; i++) if (SX.fd[i] >= 0 && SX.bn(i, SX.t)) n++; return n * SX.CS * SX.CS; };
  function showUnit(u) {
    const sp = SPEC[u.k];
    toast(`<b>${sp.ic} ${esc(u.name)} · ${esc(sp.n)}</b><br>${esc(sp.d)}<br>État : <b>${u.al ? 'opérationnel' : 'hors d’état (' + esc(u.why) + ')'}</b> · santé ${Math.round(u.hp)} % · ${sp.air || sp.model === 'robot' ? 'batterie' : sp.ari ? 'air' : 'énergie'} ${Math.round(u.en)} %`);
  }
  function showEq(q) {
    const i = EQI[q.k] || [q.k, ''], p = SX.P(q.i); let extra = '';
    const fires = []; for (let k = 0; k < SX.N; k++) if (SX.fd[k] >= 0 && SX.bn(k, SX.t)) fires.push(k);
    const S = surface(), tfire = fires.length ? Math.min(...fires.map(k => Math.hypot(SX.X(SX.fx(k)) - p.x, SX.Z(SX.fy(k)) - p.z))) : null;
    if (q.k === 'ext') extra = `<br>Surface en feu actuelle : <b>${S.toFixed(0)} m²</b> → ${S < 2 ? '<span class="gr">extincteur adapté</span>' : '<span class="rd">insuffisant : feu trop développé, évacuer</span>'}${tfire != null ? '<br>Foyer le plus proche : ' + tfire.toFixed(0) + ' m' : ''}`;
    if (q.k === 'fpt' || q.k === 'epa') {
      const reach = q.k === 'fpt' ? 40 : 20, need = S * 10;
      extra = `<br>Foyer le plus proche : ${tfire != null ? tfire.toFixed(0) + ' m · ' + (tfire <= reach ? '<span class="gr">dans la portée du jet (' + reach + ' m)</span>' : '<span class="rd">hors de portée (' + reach + ' m)</span>') : 'aucun feu à ce stade'}<br>Surface en feu ${S.toFixed(0)} m² → besoin ≈ ${need.toFixed(0)} L/min (10 L/min/m²) · pompe 2 000 L/min : ${need <= 2000 ? '<span class="gr">suffisante</span>' : '<span class="rd">insuffisante : engager un 2ᵉ engin</span>'}`;
    }
    if (['hyd', 'col', 'eau'].includes(q.k)) extra = `<br>Débit déclaré : <b>${q.q || 1000} L/min</b>`;
    toast(`<b>${esc(i[0])}</b><br>${esc(i[1])}${extra}`);
  }
  function showPerson(o) {
    const nm = { emp: 'Employé', vic: 'Victime', pomp: 'Pompier' }[o.k] || o.k, sg = ['conscient', 'inconscient', 'état critique', 'décédé'][o.st === 1 ? 3 : o.sg];
    toast(`<b>${nm}</b> · ${SX.NAMES[SX.ff(o.c)]} · ${o.k === 'pomp' ? (o.st ? 'hors d’état' : o.carry ? 'porte une victime' : 'en intervention') : sg}${o.sv ? ' · sauvé' : ''}`);
  }

  // ---------- Boucle ----------
  function pre(now, dt) {
    if (SX.W !== lastW || SX.H !== lastH) { if (lastW) clear(); lastW = SX.W; lastH = SX.H; }
    const dts = SX.playing && !SX.viewer ? dt * SX.SPD * 60 : 0;
    list.forEach(u => {
      if (u.remote) { u.x += (u.tx - u.x) * .25; u.z += (u.tz - u.z) * .25; u.y += (u.ty - u.y) * .25; let dh = u.thd - u.hd; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); u.hd += dh * .25; u.f = u.tf; physics(u, dt, 0, false); }
      else physics(u, dt, dts, u.id === sel);
      const p = pos(u), sp = SPEC[u.k]; u.obj.position.copy(p);
      const m = u.model; m.rotation.y = u.hd;
      if (sp.air) { m.position.y = Math.sin(now / 300 + u.x) * .03 * (u.al ? 1 : 0); m.rotation.x = u.al ? (u.mv ? .12 : 0) : .3; SXM.spin(m, dt, u.al && u.en > 0); m.userData.leds.forEach((l, i) => { l.visible = u.al ? ((now / (i ? 250 : 500)) % 1 < .6) : false; }); if (m.userData.cam) m.userData.cam.rotation.x = -u.pitch * .6; u.line.geometry.setFromPoints([new T.Vector3(), new T.Vector3(0, -u.y, 0)]); }
      else if (sp.model === 'robot') { m.rotation.z = 0; }
      else { SXM.walk(m, u.wk, u.mv && u.al ? .7 : 0); m.userData.body.rotation.x = u.al ? 0 : 0; u.obj.rotation.x = 0; m.rotation.x = u.al ? 0 : -Math.PI / 2; m.position.y = u.al ? 0 : .25 * sp.vis / 1.6; }
      u.tag.material.opacity = 1;
    });
    const f = SX.viewer ? get(selRemote) : get(sel);
    if (f && !pip.hidden) updateHud(f);
  }
  function updateHud(u) {
    const sp = SPEC[u.k], hud = pip.querySelector('.hud'), al = pip.querySelector('.al'), th = pip.querySelector('.th');
    const enName = sp.air || sp.model === 'robot' ? 'BAT' : sp.ari ? 'AIR' : 'FORME', c = v => v < 25 ? '#ff5252' : v < 50 ? '#ffb300' : '#39ff88';
    hud.innerHTML = `<b>${sp.ic} ${esc(u.name)}</b> · ${esc(SX.NAMES[u.f])} · cap ${(((u.hd / DEG) % 360 + 360) % 360).toFixed(0)}° · ${fmtT()}<br>${enName} <b style="color:${c(u.en)}">${Math.round(u.en)}%</b> · SANTÉ <b style="color:${c(u.hp)}">${Math.round(u.hp)}%</b> · TEMP <b style="color:${u.T > sp.tMax ? '#ff5252' : '#fff'}">${Math.round(u.T)}°C</b> · FUMÉE ${Math.round(u.sm * 100)}%${sp.lance ? ' · EAU ' + Math.round(u.water) + ' L' : ''}`;
    const tv = SX.viewer ? remoteThermal : thermalView, al2 = [];
    if (!u.al) al2.push('✖ HORS D’ÉTAT · ' + u.why); else {
      if (u.T > sp.tMax) al2.push('⚠ SURCHAUFFE'); if (u.en < 15) al2.push('⚠ ' + enName + ' FAIBLE');
      if (!tv && !sp.thermal && u.sm > .6) al2.push('⚠ CAMÉRA AVEUGLÉE PAR LA FUMÉE'); if (u.burn) al2.push('🔥 DANS LE FOYER');
    }
    al.innerHTML = al2.join(' · '); al.style.display = al2.length ? '' : 'none'; th.hidden = !tv;
  }
  function renderPov(u, tv) {
    const sp = SPEC[u.k], R = SX.R, S = SX.S, r = pip.getBoundingClientRect();
    if (r.width < 10) return;
    const p = pos(u), dir = new T.Vector3(Math.sin(u.hd) * Math.cos(u.pitch), Math.sin(u.pitch), Math.cos(u.hd) * Math.cos(u.pitch));
    p.y += sp.air ? 0 : (u.al ? sp.eyes : .3); ucam.position.copy(p); ucam.up.set(0, 1, 0); ucam.lookAt(p.clone().add(dir));
    ucam.fov = sp.fov; ucam.aspect = r.width / r.height; ucam.updateProjectionMatrix();
    const see = tv && sp.thermal, dens = see ? .012 + u.sm * .05 : .012 + u.sm * .34; S.fog = new T.FogExp2(see ? 0x201008 : fogCol, dens);
    const oc = new T.Color(); R.getClearColor(oc); const oa = R.getClearAlpha();
    u.obj.visible = false; list.forEach(x => { x.tag.visible = false; });
    R.setClearColor(tv ? 0x0a0604 : 0x0b0d10, 1); R.setScissorTest(true);
    const x = r.left, y = innerHeight - r.bottom; R.setViewport(x, y, r.width, r.height); R.setScissor(x, y, r.width, r.height);
    R.render(S, ucam);
    R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor(oc, oa); S.fog = null;
    u.obj.visible = true; list.forEach(x2 => { x2.tag.visible = true; });
  }
  function post() {
    if (pip.hidden) return;
    const u = SX.viewer ? get(selRemote) : get(sel); if (!u) return;
    renderPov(u, SX.viewer ? remoteThermal : thermalView);
  }

  // ---------- Panneaux ----------
  function panel() {
    const rows = Object.entries(SPEC).map(([k, s]) => `<div class="cd"><b>${s.ic} ${esc(s.n)}</b><br><span style="font-size:10px">${esc(s.d)}</span><br><button class="b" data-a="in" data-k="${k}">Placer à l’entrée</button> <button class="b" data-a="pl" data-k="${k}">Placer sur le plan</button></div>`).join('');
    const act = list.map(u => `<div class="cd">${SPEC[u.k].ic} <b>${esc(u.name)}</b> · ${esc(SX.NAMES[u.f])} · ${u.al ? 'opérationnel' : '<span class="rd">hors d’état</span>'} · santé ${Math.round(u.hp)} % · ${Math.round(u.en)} % <button class="b" data-a="se" data-k="${u.id}">Piloter</button> <button class="b" data-a="rm" data-k="${u.id}">Retirer</button></div>`).join('');
    SX.openM(`<h2>UNITÉS PILOTABLES</h2><div class="cd" style="font-size:11px">Choisissez une unité, placez-la, puis pilotez-la avec les flèches de l’écran ou le clavier (Z/S avant-arrière, Q/D gauche-droite, A/E pivoter, R/F monter-descendre, T thermique, V plein écran). Appuyez sur ▶ Temps (ou ×1, ×6, ×36) pour que le feu progresse : l’usure, la chaleur et la fumée s’appliquent alors comme en situation réelle. ×1 = temps réel.</div><button class="b" id="uc">Retirer toutes les unités</button> <button class="b" id="ub">Bilan de capacité</button>${act ? '<h2>EN PLACE</h2>' + act : ''}<h2>CATALOGUE</h2>${rows}`);
    const M = $('mb'); M.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a, k = b.dataset.k;
      if (a === 'in') { addAtEntrance(k); $('md').hidden = true; }
      else if (a === 'pl') { placing = k; $('md').hidden = true; toast('Touchez une case libre du plan pour placer l’unité.'); }
      else if (a === 'se') { select(k); $('md').hidden = true; }
      else if (a === 'rm') { remove(get(k)); panel(); }
    });
    $('uc').onclick = () => { clear(); panel(); }; $('ub').onclick = report;
  }
  function report() {
    const rows = list.map(u => { const sp = SPEC[u.k]; return `<div class="cd"><b>${sp.ic} ${esc(u.name)} · ${esc(sp.n)}</b><br>Statut : ${u.al ? '<span class="gr">opérationnel</span>' : '<span class="rd">hors d’état : ' + esc(u.why) + '</span>'}<br>Santé ${Math.round(u.hp)} % · énergie restante ${Math.round(u.en)} % (minimum ${Math.round(u.minEn)} %)<br>Température maximale subie : <b>${Math.round(u.maxT)} °C</b> (limite ${sp.tMax} °C)${u.first != null ? ' · dépassée à T+' + u.first.toFixed(1) + ' min' : ''}<br>Distance parcourue : ${u.dist.toFixed(0)} m<br><span style="font-size:10px">${u.log.map(esc).join('<br>')}</span></div>`; }).join('') || '<div class="cd">Aucune unité en place.</div>';
    SX.openM('<h2>BILAN DE CAPACITÉ</h2><div class="cd" style="font-size:11px">Résultat de l’essai en conditions d’incendie : chaleur, fumée, autonomie. Valeurs indicatives du modèle.</div>' + rows + '<button class="b" id="bx">Exporter le bilan</button>');
    $('bx').onclick = () => SX.dl_('bilan-capacite.txt', 'BILAN DE CAPACITÉ · SENTINEL 3D\n\n' + list.map(u => { const sp = SPEC[u.k]; return `${u.name} ${sp.n}\n  statut : ${u.al ? 'opérationnel' : 'hors d’état (' + u.why + ')'}\n  santé ${Math.round(u.hp)} % · énergie ${Math.round(u.en)} % · température max ${Math.round(u.maxT)} °C (limite ${sp.tMax})\n  distance ${u.dist.toFixed(0)} m\n  ${u.log.join('\n  ')}\n`; }).join('\n'), 'text/plain');
  }

  // ---------- Diffusion (simulations partagées) ----------
  const r2 = v => Math.round(v * 100) / 100;
  function getState() { return list.filter(u => !u.remote).map(u => [u.id, u.k, u.f, r2(u.x), r2(u.z), r2(u.y), r2(u.hd), Math.round(u.hp), Math.round(u.en), u.al ? 1 : 0, r2(u.pitch), Math.round(u.T), Math.round(u.sm * 100), u.why || '']); }
  function applyState(arr, selId, thermal) {
    const seen = new Set();
    (arr || []).forEach(a => {
      let u = get(a[0]);
      if (!u) { const sp = SPEC[a[1]]; if (!sp) return; u = { id: a[0], k: a[1], name: a[0], f: a[2], x: a[3], z: a[4], y: a[5], hd: a[6], pitch: a[10], hp: 100, en: 100, al: true, T: 22, sm: 0, burn: false, dist: 0, maxT: 22, minEn: 100, wk: 0, mv: 0, log: [], remote: true, thermal: !!sp.thermal }; build(u); list.push(u); u.x = a[3]; u.z = a[4]; u.y = a[5]; u.hd = a[6]; }
      u.remote = true; u.tf = a[2]; u.tx = a[3]; u.tz = a[4]; u.ty = a[5]; u.thd = a[6]; u.pitch = a[10]; u.hp = a[7]; u.en = a[8]; u.al = !!a[9]; u.T = a[11]; u.sm = a[12] / 100; u.why = a[13]; u.mv = Math.hypot(u.tx - u.x, u.tz - u.z) > .02 ? 1 : 0; if (u.mv) u.wk += .3; seen.add(a[0]);
    });
    list.filter(u => u.remote && !seen.has(u.id)).forEach(remove);
    selRemote = selId && get(selId) ? selId : null; remoteThermal = !!thermal;
    if (selRemote) { pip.hidden = false; pad.hidden = true; pbtn.hidden = true; } else if (SX.viewer) pip.hidden = true;
  }
  function leaveRemote() { list.filter(u => u.remote).forEach(remove); selRemote = null; pip.hidden = !sel; }

  { const ui = $('ui'), ro = () => document.documentElement.style.setProperty('--uih', ui.classList.contains('mini') ? '0px' : ui.offsetHeight + 'px'); if (window.ResizeObserver) new ResizeObserver(ro).observe(ui); ro(); }
  SX.pre = pre; SX.post = post; SX.onTap = onTap;
  SX.addTool('🚁', 'Unités pilotables (drones, pompiers, robot)', panel);
  window.SXU = { SPEC, list, add, addAtEntrance, select, clear, getState, applyState, leaveRemote, report, get selected() { return sel; }, get thermal() { return thermalView; }, get fullpov() { return fullPov; }, pickCell(cb, msg) { picking = cb; toast(msg || 'Touchez une case du plan.'); }, toast };
})();
