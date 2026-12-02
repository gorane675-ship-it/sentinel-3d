/* SENTINELLE 5D — Mode 2 du studio : vue photoréaliste, scanner de pièce, import de plan, assistant IA, abonnement. */
window.SXR = (() => {
  const T = SX.T, $ = SX.$, X = SXD.x, NF = SX.NF;
  let real = false, extra = null; const RG = []; let sun = null, hemi = null, saved = null, ground = null, last = null;
  const esc = SX.esc;

  // ───────────── Abonnement ─────────────
  const FEATS = ['Vue photoréaliste (ombres, matières, ciel)', 'Scanner de pièce avec le téléphone', 'Import de plan d’étage (image, PDF, Word)', 'Assistant IA de conception'];
  function gate(name) {
    let a = 'full'; try { a = SX.access(); } catch (e) { }
    if (a === 'full') return true;
    modal(`<button class="s5x" id="nx">✕</button><h2>Fonction Pro · ${esc(name)}</h2>
      <p class="s5n" style="margin:0 0 10px">${a === 'demo' ? 'Vous êtes en mode démo.' : 'Votre abonnement est terminé.'} Le mode 2 de Sentinelle 5D est réservé aux abonnés :</p>
      <ul>${FEATS.map(f => `<li>${f}</li>`).join('')}</ul>
      <h3>Abonnements</h3>${(SX.PLANS || []).map(p => `<div class="s5g" style="display:block;margin:6px 0"><div><b>${esc(p[0])}</b><small>${esc(p[1])}</small></div></div>`).join('')}
      <div class="s5a"><button id="ab">Comment s’abonner</button></div>`);
    $('ab').onclick = () => { $('s5new') && $('s5new').remove(); try { X.close(); } catch (e) { } SX.subUI(); };
    return false;
  }
  function modal(html) {
    let m = document.getElementById('s5new'); if (!m) { m = document.createElement('div'); m.id = 's5new'; document.body.appendChild(m); }
    m.innerHTML = `<div class="s5card" style="max-height:92vh;overflow:auto">${html}</div>`; m.hidden = false; m.onclick = e => { if (e.target === m) m.remove(); };
    const x = m.querySelector('#nx'); if (x) x.onclick = () => m.remove(); return m;
  }

  // ───────────── Vue photoréaliste ─────────────
  const cvT = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  let TX = null;
  function textures() {
    if (TX) return TX;
    TX = {
      wood: cvT(256, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { const l = 52 + rnd() * 14; c.fillStyle = `hsl(28,${42 + rnd() * 10}%,${l}%)`; c.fillRect(0, i * 32, w, 32); for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(80,45,20,${.05 + rnd() * .08})`; c.beginPath(); const y = i * 32 + rnd() * 32; c.moveTo(0, y); c.lineTo(w, y + (rnd() - .5) * 3); c.stroke(); } c.fillStyle = 'rgba(40,20,8,.55)'; c.fillRect(0, i * 32, w, 1.5); const o = (i % 2) * 90 + rnd() * 40; c.fillRect(o, i * 32, 1.5, 32); } }),
      tile: cvT(128, 128, (c, w, h) => { c.fillStyle = '#d9d6cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#ecebe6'; c.fillRect(2, 2, 62, 62); c.fillRect(66, 2, 60, 62); c.fillRect(2, 66, 62, 60); c.fillRect(66, 66, 60, 60); }),
      plaster: cvT(128, 128, (c, w, h) => { c.fillStyle = '#efeae0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '120,110,95'},${rnd() * .06})`; c.fillRect(rnd() * w, rnd() * h, 2, 2); } }),
      grass: cvT(128, 128, (c, w, h) => { c.fillStyle = '#4f8a46'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { c.fillStyle = `hsl(${95 + rnd() * 25},${40 + rnd() * 20}%,${28 + rnd() * 18}%)`; c.fillRect(rnd() * w, rnd() * h, 1.5, 3); } }),
      concrete: cvT(128, 128, (c, w, h) => { c.fillStyle = '#a9adb1'; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,40,40'},${rnd() * .08})`; c.fillRect(rnd() * w, rnd() * h, 2, 2); } }),
    };
    return TX;
  }
  const std = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: .85, metalness: 0 }, o));
  function buildReal(f) {
    const G = SX.G[f], W = SX.W, H = SX.H, CS = SX.CS, FH = SX.FH, tx = textures(), g = new T.Group();
    const px = x => (x - W / 2 + .5) * CS, pz = y => (y - H / 2 + .5) * CS;
    const winSet = new Set(X.D.win.filter(w => w.f === f).map(w => w.x + ',' + w.y));
    const walls = [], doors = [], stairs = [], pil = []; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = G[y][x]; if (!c) continue; if (c === 1 || c === 2 || c === 4) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (c === 1) (winSet.has(x + ',' + y) ? doors.push({ x, y, w: 1 }) : walls.push([x, y])); else if (c === 2) doors.push({ x, y, d: 1 }); else if (c === 3) stairs.push([x, y]); else if (c === 4) pil.push([x, y]); }
    // sol
    if (x1 >= 0) {
      const w = (x1 - x0 + 1) * CS, d = (y1 - y0 + 1) * CS, t = f === 0 ? tx.wood.clone() : tx.wood.clone(); t.needsUpdate = true; t.repeat.set(w / 2.2, d / 2.2);
      const fl = new T.Mesh(new T.BoxGeometry(w, .14, d), std({ map: t, roughness: .55 })); fl.position.set(((x0 + x1) / 2 + .5 - W / 2) * CS, -.07, ((y0 + y1) / 2 + .5 - H / 2) * CS); fl.receiveShadow = true; g.add(fl);
    }
    // murs (instanciés)
    if (walls.length) {
      const pm = std({ map: tx.plaster, roughness: .95 }), im = new T.InstancedMesh(new T.BoxGeometry(CS, FH, CS), pm, walls.length), m4 = new T.Matrix4();
      walls.forEach(([x, y], i) => { m4.makeTranslation(px(x), FH / 2, pz(y)); im.setMatrixAt(i, m4); }); im.castShadow = im.receiveShadow = true; g.add(im);
      const bm = std({ color: 0x8a7d6c, roughness: .6 }), ib = new T.InstancedMesh(new T.BoxGeometry(CS * 1.04, .12, CS * 1.04), bm, walls.length);
      walls.forEach(([x, y], i) => { m4.makeTranslation(px(x), .06, pz(y)); ib.setMatrixAt(i, m4); }); g.add(ib);
    }
    // portes et fenêtres
    const glass = std({ color: 0xbfe3f5, roughness: .05, transparent: true, opacity: .28 }), frame = std({ color: 0xf4f4f2, roughness: .5 }), wood = std({ color: 0x8a5a33, roughness: .55 });
    const horiz = (x, y) => (G[y][x - 1] === 1 || G[y][x - 1] === 2) && (G[y][x + 1] === 1 || G[y][x + 1] === 2);
    doors.forEach(o => {
      const h = horiz(o.x, o.y), cx = px(o.x), cz = pz(o.y), sx = h ? CS : CS * .3, sz = h ? CS * .3 : CS;
      const add = (w, hh, d, y, m, ox = 0, oz = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, hh, d), m); b.position.set(cx + ox, y, cz + oz); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
      if (o.d) {
        const rating = X.D.door[f + ',' + o.x + ',' + o.y] || 0, lm = rating ? std({ color: rating >= 90 ? 0xb71c1c : rating >= 60 ? 0xd9622b : 0xc9a227, roughness: .4, metalness: .5 }) : wood;
        add(h ? CS * 1.0 : CS * .12, 2.05, h ? CS * .12 : CS * 1.0, 1.025, lm); add(h ? CS * 1.04 : CS * .96, FH - 2.1, h ? CS * 1.04 : CS * .96, 2.1 + (FH - 2.1) / 2, std({ map: tx.plaster }));
      } else {
        add(sx * 1.04, .9, sz * 1.04, .45, std({ map: tx.plaster })); add(sx * 1.04, FH - 2.0, sz * 1.04, 2.0 + (FH - 2.0) / 2, std({ map: tx.plaster }));
        add(h ? CS : CS * .04, 1.1, h ? CS * .04 : CS, 1.55, glass); add(h ? CS * 1.04 : CS * .08, .06, h ? CS * .08 : CS * 1.04, 1.0, frame); add(h ? CS * 1.04 : CS * .08, .06, h ? CS * .08 : CS * 1.04, 2.1, frame);
      }
    });
    // escaliers
    const sm = std({ map: tx.concrete, roughness: .8 }), rows = new Map(); stairs.forEach(([x, y]) => { const k = y; (rows.get(k) || rows.set(k, []).get(k)).push(x); });
    rows.forEach((xs, y) => { xs.sort((a, b) => a - b); let s = xs[0], p = xs[0]; const flush = (a, b) => { const n = Math.max(8, (b - a + 1) * 6), run = (b - a + 1) * CS, sw = CS * 2;
      for (let i = 0; i < n; i++) { const hh = FH * (i + 1) / n, st = new T.Mesh(new T.BoxGeometry(run / n, hh, sw), sm); st.position.set(px(a) - CS / 2 + (i + .5) * run / n, hh / 2, pz(y)); st.castShadow = st.receiveShadow = true; g.add(st); } };
      for (let i = 1; i < xs.length; i++) { if (xs[i] !== p + 1) { flush(s, p); s = xs[i]; } p = xs[i]; } flush(s, p); });
    // poteaux
    if (pil.length) { const pm = std({ map: tx.concrete, roughness: .75 }), ip = new T.InstancedMesh(new T.BoxGeometry(CS * .9, FH, CS * .9), pm, pil.length), m4 = new T.Matrix4(); pil.forEach(([x, y], i) => { m4.makeTranslation(px(x), FH / 2, pz(y)); ip.setMatrixAt(i, m4); }); ip.castShadow = ip.receiveShadow = true; g.add(ip); }
    return g;
  }
  function relight(fg) { fg.traverse(o => { if (o.isMesh && o.material && o.material.isMeshLambertMaterial) { if (!o.material.__std) o.material.__std = std({ color: o.material.color.getHex(), roughness: .7 }); o.material = o.material.__std; } if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
  function setupEnv(on) {
    const R = SX.R, S = SX.S;
    if (on) {
      saved = { bg: S.background, fog: S.fog, tm: R.toneMapping, ex: R.toneMappingExposure, sh: R.shadowMap.enabled, st: R.shadowMap.type };
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .78;
      S.background = new T.Color(0xa9cfee); S.fog = new T.Fog(0xcfe4f4, 120, 420);
      sun = new T.DirectionalLight(0xfff1d6, .7); sun.position.set(40, 70, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      const c = sun.shadow.camera, e = Math.max(40, Math.hypot(SX.W, SX.H) * SX.CS * .75); c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 5; c.far = 220; sun.shadow.bias = -.0006; S.add(sun);
      hemi = new T.HemisphereLight(0xdcebff, 0x6b6253, .4); S.add(hemi);
      ground = new T.Mesh(new T.PlaneGeometry(600, 600), std({ map: textures().grass, roughness: 1 })); ground.material.map = textures().grass.clone(); ground.material.map.needsUpdate = true; ground.material.map.repeat.set(140, 140); ground.rotation.x = -Math.PI / 2; ground.position.y = -.16; ground.receiveShadow = true; S.add(ground);
    } else if (saved) {
      R.toneMapping = saved.tm; R.toneMappingExposure = saved.ex; R.shadowMap.enabled = saved.sh; R.shadowMap.type = saved.st; S.background = saved.bg; S.fog = saved.fog;
      [sun, hemi, ground].forEach(o => o && S.remove(o)); sun = hemi = ground = null; saved = null;
    }
  }
  function afterRefresh() { if (real) { applyReal(); if (window.SXE) SXE.rebuild(); } }
  function applyReal() {
    for (let f = 0; f < NF; f++) {
      const fl = SX.FL[f]; if (!fl) continue;
      if (RG[f] && RG[f].parent) RG[f].parent.remove(RG[f]);
      RG[f] = buildReal(f); fl.add(RG[f]);
      fl.children.forEach(ch => { const keep = ch === RG[f] || ch === X.FG[f] || SX.plates.includes(ch); if (!keep) { if (ch.userData.__h === undefined) ch.userData.__h = ch.visible; ch.visible = false; } else if (ch === X.FG[f]) relight(ch); });
    }
    SX.layout();
  }
  function setReal(v) {
    if (v === real) return; if (v && !gate('Vue photoréaliste')) return;
    real = v; setupEnv(v); if (window.SXE) SXE.setVis(v);
    if (v) { padOn = true; SX.rd = Math.max(22, Math.hypot(SX.W, SX.H) * SX.CS * .75); applyReal(); X.hint('Vue photoréaliste active'); } else { for (let f = 0; f < NF; f++) { const fl = SX.FL[f]; if (!fl) continue; if (RG[f] && RG[f].parent) RG[f].parent.remove(RG[f]); fl.children.forEach(ch => { if (ch.userData.__h !== undefined) { ch.visible = ch.userData.__h; delete ch.userData.__h; } }); } X.refresh(); SX.layout(); }
    X.ui();
  }
  function leave() { if (real) setReal(false); }

  // ───────────── Scanner de pièce ─────────────
  // Direction de visée (axe −z du téléphone) dans le repère terrestre : x est, y nord, z haut (formule W3C).
  const D2R = Math.PI / 180;
  function aim(alpha, beta, gamma) {
    const a = alpha * D2R, b = beta * D2R, g = gamma * D2R;
    const vx = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), vy = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g), vz = -Math.cos(b) * Math.cos(g);
    return { vx, vy, vz, pitch: Math.asin(Math.max(-1, Math.min(1, -vz))) / D2R };
  }
  function groundPoint(o, h) { // o = aim ; retourne [x,y] en mètres par rapport à l'opérateur
    if (o.pitch < 8) return null; const hz = Math.hypot(o.vx, o.vy); if (hz < 1e-6) return null;
    const d = h / Math.tan(o.pitch * D2R); return [o.vx / hz * d, o.vy / hz * d];
  }
  function polyToWalls(pts, f, ox, oy) { // pts en mètres ; ox,oy = position du coin min en mètres
    const CS = SX.CS, mx = Math.min(...pts.map(p => p[0])), my = Math.min(...pts.map(p => p[1]));
    const c = pts.map(p => [Math.round((p[0] - mx + ox) / CS), Math.round((p[1] - my + oy) / CS)]);
    X.push();
    for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; bres(a[0], a[1], b[0], b[1], (x, y) => X.setWall(f, x, y)); }
    SX.rebuildAll();
    return { maxx: Math.max(...c.map(p => p[0])) * CS, maxy: Math.max(...c.map(p => p[1])) * CS };
  }
  function bres(x0, y0, x1, y1, fn) { const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (; ;) { if (X.inb(x0, y0)) fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
  let stream = null, orient = null, scanPts = [];
  async function scan() {
    if (!gate('Scanner de pièce')) return;
    const sensors = typeof DeviceOrientationEvent !== 'undefined' && 'ontouchstart' in window;
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Scanner une pièce</h2>
      <p class="s5n" style="margin:0 0 10px">Mesure assistée par les capteurs du téléphone (pas un scanner LiDAR) : précision d’environ 5 à 10 %. Placez-vous au centre de la pièce, téléphone à hauteur constante, et visez chaque coin <b>au sol</b>.</p>
      <label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0">Hauteur du téléphone (m)<input id="sch" type="number" step=".05" min=".8" max="2" value="1.4" style="width:90px;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"></label>
      <div class="s5a">${sensors ? '<button id="scs">📱 Démarrer le scan</button>' : ''}<button id="scm" class="${sensors ? 'o' : ''}">✏️ Saisir les dimensions</button></div>`);
    if (sensors) $('scs').onclick = () => { const h = +$('sch').value || 1.4; m.remove(); liveScan(h); };
    $('scm').onclick = () => { m.remove(); manual(); };
  }
  function manual() {
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Dimensions de la pièce</h2>
      <p class="s5n" style="margin:0 0 10px">Mesurez avec un mètre ou un télémètre laser. La pièce est ajoutée à l’étage affiché${last ? ', accolée à la précédente' : ''}.</p>
      ${[['sl', 'Longueur (m)', 5], ['sw', 'Largeur (m)', 4]].map(([i, n, v]) => `<label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0">${n}<input id="${i}" type="number" step=".1" min="1" value="${v}" style="width:90px;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"></label>`).join('')}
      <div class="s5a"><button id="ok">Ajouter au plan</button></div>`);
    $('ok').onclick = () => { const l = +$('sl').value, w = +$('sw').value; if (!(l > 0 && w > 0)) return; m.remove(); addRoomPoly([[0, 0], [l, 0], [l, w], [0, w]]); };
  }
  function addRoomPoly(pts) {
    const f = X.cur, ox = last && last.f === f ? last.maxx : 1.5, oy = last && last.f === f ? last.miny : 1.5, mx = Math.min(...pts.map(p => p[1]));
    const r = polyToWalls(pts, f, ox, oy); last = { f, maxx: r.maxx, miny: oy };
    X.hint('Pièce ajoutée : ' + (Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0]))).toFixed(1) + ' × ' + (Math.max(...pts.map(p => p[1])) - mx).toFixed(1) + ' m');
  }
  async function liveScan(h) {
    scanPts = [];
    const wrap = document.createElement('div'); wrap.id = 's5scan'; wrap.style.cssText = 'position:fixed;inset:0;z-index:70;background:#000;color:#fff;font:14px system-ui';
    wrap.innerHTML = `<video id="s5v" playsinline muted autoplay style="width:100%;height:100%;object-fit:cover"></video>
      <div style="position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border:2px solid #00e5ff;border-radius:50%"></div><div style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#00e5ff;border-radius:50%"></div>
      <div id="s5st" style="position:absolute;left:12px;right:12px;top:max(12px,env(safe-area-inset-top));background:rgba(0,0,0,.6);padding:10px;border-radius:12px">Visez un coin au sol puis touchez « Marquer ».</div>
      <div style="position:absolute;left:12px;right:12px;bottom:max(16px,env(safe-area-inset-bottom));display:flex;gap:8px"><button id="s5mk" class="s5btn" style="flex:1">📍 Marquer le coin</button><button id="s5un2" class="s5btn">↶</button><button id="s5fin" class="s5btn" style="flex:1;background:#00e5ff;color:#04102a">✔ Terminer</button><button id="s5cx" class="s5btn">✕</button></div>`;
    document.body.appendChild(wrap);
    try { if (DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') throw new Error('Capteurs refusés'); } } catch (e) { wrap.remove(); X.hint('Capteurs de mouvement refusés'); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); $('s5v').srcObject = stream; } catch (e) { $('s5st').textContent = 'Caméra indisponible : le scan fonctionne quand même avec les capteurs.'; }
    let cur = null;
    orient = ev => { if (ev.beta == null) return; cur = aim(ev.alpha || 0, ev.beta, ev.gamma || 0); const p = groundPoint(cur, h); $('s5st').textContent = p ? `Inclinaison ${cur.pitch.toFixed(0)}° · distance au sol ${Math.hypot(p[0], p[1]).toFixed(2)} m · ${scanPts.length} coin(s)` : 'Inclinez davantage vers le sol (> 8°)'; };
    addEventListener('deviceorientation', orient);
    const stop = () => { removeEventListener('deviceorientation', orient); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; wrap.remove(); };
    $('s5mk').onclick = () => { const p = cur && groundPoint(cur, h); if (!p) return; scanPts.push(p); navigator.vibrate && navigator.vibrate(30); };
    $('s5un2').onclick = () => scanPts.pop(); $('s5cx').onclick = stop;
    $('s5fin').onclick = () => { if (scanPts.length < 3) { $('s5st').textContent = 'Marquez au moins 3 coins.'; return; } const pts = scanPts.slice(); stop(); addRoomPoly(pts); };
  }

  // ───────────── Import de plan d’étage ─────────────
  let planImg = null;
  function importPlan() {
    if (!gate('Import de plan d’étage')) return;
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Importer un plan d’étage</h2>
      <p class="s5n" style="margin:0 0 10px">Image (photo, scan), PDF ou Word. Les traits sombres deviennent des murs ; vérifiez l’aperçu puis ajustez l’échelle et la sensibilité. Les portes et fenêtres sont à placer ensuite.</p>
      <input type="file" id="pf" accept="image/*,.pdf,.docx" style="width:100%;margin:4px 0 10px">
      <canvas id="pv" width="520" height="320" style="width:100%;background:#fff;border-radius:10px;display:none"></canvas>
      <div id="pc" hidden>
      <label style="display:flex;justify-content:space-between;align-items:center;margin:8px 0">Largeur réelle du plan (m)<input id="pw" type="number" min="3" step=".5" value="${Math.round(SX.W * SX.CS * .8)}" style="width:90px;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"></label>
      <label style="display:flex;justify-content:space-between;align-items:center;margin:8px 0">Sensibilité des traits<input id="ps" type="range" min="2" max="40" value="12" style="width:55%"></label>
      <label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="pk" checked> Garder le plan en calque sous le bâtiment</label>
      <div id="pn" class="s5n"></div>
      <div class="s5a"><button id="ok">Créer les murs à cet étage</button></div></div>`);
    let res = null;
    const gridOf = () => {
      if (!planImg) return null; const CS = SX.CS, wm = +$('pw').value || 20, sens = (+$('ps').value) / 100;
      let nw = Math.max(4, Math.round(wm / CS)), nh = Math.round(nw * planImg.h / planImg.w); const k = Math.min(1, (SX.W - 2) / nw, (SX.H - 2) / nh); nw = Math.round(nw * k); nh = Math.round(nh * k);
      const c = document.createElement('canvas'), S = 8; c.width = nw * S; c.height = nh * S; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(planImg.el, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data, cells = []; const cnt = new Uint8Array(nw * nh);
      for (let cy = 0; cy < nh; cy++) for (let cx = 0; cx < nw; cx++) { let dk = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const p = ((cy * S + j) * c.width + cx * S + i) * 4; if (d[p] * .3 + d[p + 1] * .59 + d[p + 2] * .11 < 120) dk++; } cnt[cy * nw + cx] = dk / (S * S) >= sens ? 1 : 0; }
      const at = (x, y) => x >= 0 && y >= 0 && x < nw && y < nh ? cnt[y * nw + x] : 0, keep = new Uint8Array(nw * nh);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) if (at(x, y)) { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && at(x + i, y + j)) n++; if (n >= 2) keep[y * nw + x] = 1; }
      let cntw = 0; keep.forEach(v => cntw += v); return { nw, nh, keep, n: cntw };
    };
    const preview = () => {
      res = gridOf(); const pv = $('pv'), x = pv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, pv.width, pv.height); const s = Math.min(pv.width / res.nw, pv.height / res.nh);
      x.globalAlpha = .45; x.drawImage(planImg.el, 0, 0, res.nw * s, res.nh * s); x.globalAlpha = 1; x.fillStyle = 'rgba(230,30,30,.85)'; for (let y = 0; y < res.nh; y++) for (let i = 0; i < res.nw; i++) if (res.keep[y * res.nw + i]) x.fillRect(i * s, y * s, Math.ceil(s), Math.ceil(s));
      $('pn').textContent = res.n + ' cases de mur détectées — ' + (res.nw * SX.CS).toFixed(0) + ' × ' + (res.nh * SX.CS).toFixed(0) + ' m';
    };
    $('pf').onchange = async e => {
      const f = e.target.files[0]; if (!f) return; $('pn') && ($('pn').textContent = 'Lecture…');
      try {
        const r = await SXS.readFile(f), u = r.pages && r.pages[0]; if (!u) throw new Error('Aucune image dans ce fichier (essayez un PDF, une photo ou un scan).');
        const im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = () => ko(new Error('Image illisible')); im.src = u; });
        planImg = { el: im, w: im.naturalWidth, h: im.naturalHeight, url: u }; $('pv').style.display = 'block'; $('pc').hidden = false; preview();
      } catch (er) { modal('<button class="s5x" id="nx">✕</button><h2>Import impossible</h2><p>' + esc(er.message) + '</p>'); }
    };
    $('pw').oninput = $('ps').oninput = () => planImg && preview();
    $('ok').onclick = () => {
      if (!res) return; const f = X.cur; X.push();
      for (let y = 0; y < res.nh; y++) for (let x = 0; x < res.nw; x++) if (res.keep[y * res.nw + x]) X.setWall(f, x + 1, y + 1);
      const keepImg = $('pk').checked, url = planImg.url; m.remove(); SX.rebuildAll();
      if (keepImg) { try { SX.setImg(f, url); setTimeout(() => X.refresh(), 400); } catch (e) { } }
      X.hint('Plan importé : vérifiez les murs, ajoutez portes et fenêtres.');
    };
  }

  // ───────────── Assistant IA ─────────────
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ALIAS = { canape: ['canape', 'sofa'], fauteuil: ['fauteuil'], tablebasse: ['table basse'], tv: ['meuble tv', 'television', 'tele'], biblio: ['bibliotheque'], lit: ['lit'], armoire: ['armoire'], chevet: ['chevet'], commode: ['commode'], cuisiniere: ['cuisiniere', 'gazini'], frigo: ['frigo', 'refrigerateur'], plan: ['plan de travail'], evier: ['evier'], table: ['table'], chaise: ['chaise'], bureau: ['bureau'], fauteuilb: ['chaise de bureau'], etagere: ['etagere'], archives: ['archive'], imprimante: ['imprimante'], palette: ['palette', 'carton'], rayonnage: ['rayonnage'], futs: ['fut', 'produit chimique'], bouteille: ['bouteille de gaz', 'bouteille'], tableau: ['tableau electrique'], groupe: ['groupe electrogene'], chaudiere: ['chaudiere'], clim: ['clim'], arbre: ['arbre'], haie: ['haie'], voiture: ['voiture'], cloture: ['cloture'], banc: ['banc'], citerne: ['citerne'] };
  const NUM = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
  function freeSpot(id, f) {
    const it = X.byId[id], rooms = X.rooms().filter(r => r.f === f); const cs = SX.CS;
    for (const r of rooms.sort((a, b) => b.cells.length - a.cells.length)) for (const i of r.cells) { const x = SX.fx(i), y = SX.fy(i); for (const rt of [0, 1]) if (X.fits(it, x, y, rt, f)) return [x, y, rt]; }
    return null;
  }
  function execActions(acts) {
    const out = [], CS = SX.CS, m = v => Math.round(v / CS); let pushed = false; const P = () => { if (!pushed) { X.push(); pushed = true; } };
    for (const a of acts) {
      try {
        const f = a.f != null ? Math.max(0, Math.min(NF - 1, a.f | 0)) : X.cur;
        if (a.op === 'template') { const names = { maison: 0, bureaux: 1, bureau: 1, entrepot: 2, vide: 3 }, t = X.TPLS[names[a.name] ?? 3]; X.newBuilding(t.w, t.h, t.cs, t.n, t.f); out.push('Modèle « ' + t.n + ' » créé.'); pushed = true; }
        else if (a.op === 'room') { P(); const x = m(a.x), y = m(a.y), w = Math.max(2, m(a.w)), h = Math.max(2, m(a.h)); X.rectWalls(f, x, y, x + w, y + h); out.push('Pièce ' + a.w + '×' + a.h + ' m ajoutée.'); }
        else if (a.op === 'item') { const it = X.byId[a.id]; if (!it) { out.push('Objet inconnu : ' + a.id); continue; } P(); let x = a.x != null ? m(a.x) : null, y = a.y != null ? m(a.y) : null, r = a.r | 0, spot = null; if (x == null || !X.fits(it, x, y, r, f)) spot = freeSpot(a.id, f); else spot = [x, y, r]; if (!spot) { out.push('Pas de place pour ' + it.n + '.'); continue; } X.D.fur.push({ k: it.id, x: spot[0], y: spot[1], r: spot[2], f }); out.push(it.n + ' placé.'); }
        else if (a.op === 'door') { P(); const x = m(a.x), y = m(a.y); if (X.inb(x, y)) { X.clearCell(f, x, y); SX.G[f][y][x] = 2; if (a.cf) X.D.door[X.key(f, x, y)] = +a.cf; out.push('Porte posée.'); } }
        else if (a.op === 'window') { P(); const x = m(a.x), y = m(a.y); if (X.inb(x, y) && SX.G[f][y][x] === 1) { X.D.win.push({ f, x, y }); out.push('Fenêtre posée.'); } else out.push('Fenêtre : il faut un mur à cet endroit.'); }
        else if (a.op === 'equip') { P(); const x = m(a.x), y = m(a.y); SX.eq.push({ k: a.k, i: SX.id(f, x, y), q: 1000 }); SX.drawEq(); out.push('Équipement placé.'); }
        else if (a.op === 'people') { P(); const x = m(a.x), y = m(a.y); SX.pp.push(SX.mkP(a.k, SX.id(f, x, y))); out.push('Personne ajoutée.'); }
        else if (a.op === 'test') { SX.rebuildAll(); X.showReport(SXD.runTest(+(localStorage.getItem('s5req') || 60))); out.push('Test de résistance lancé.'); }
        else if (a.op === 'view') { setReal(a.mode === 'photo'); out.push(a.mode === 'photo' ? 'Vue photoréaliste.' : 'Vue hologramme.'); }
      } catch (e) { console.error(e); out.push('Erreur : ' + e.message); }
    }
    if (pushed) { X.refresh(); X.calc(); SX.rebuildAll(); }
    return out;
  }
  function localParse(t0) {
    let t = norm(t0); const acts = [], f = X.cur, CS = SX.CS;
    if (/mode photo|photorealiste|vue photo|realiste/.test(t)) return [{ op: 'view', mode: 'photo' }];
    if (/hologramme|mode holo|vue holo/.test(t)) return [{ op: 'view', mode: 'holo' }];
    if (/test|resistance|simul/.test(t) && !/ajout/.test(t)) return [{ op: 'test' }];
    const tm = /(maison|bureaux?|entrepot|plan vide|vide)/.exec(t); if (tm && /(cree|nouveau|nouvelle|genere|fais|construi)/.test(t) && !/piece|salle|chambre/.test(t)) return [{ op: 'template', name: tm[1].replace('plan ', '') }];
    const rm = /(\d+(?:[.,]\d+)?)\s*(?:m)?\s*(?:x|par|sur)\s*(\d+(?:[.,]\d+)?)/.exec(t);
    if (rm && /(piece|salle|chambre|salon|cuisine|bureau|local|magasin|cave|garage)/.test(t)) {
      const w = +rm[1].replace(',', '.'), h = +rm[2].replace(',', '.'), ox = last && last.f === f ? last.maxx : 2, oy = last && last.f === f ? last.miny : 2; acts.push({ op: 'room', f, x: ox, y: oy, w, h }); last = { f, maxx: ox + w, miny: oy };
    }
    for (const [id, names] of Object.entries(ALIAS).sort((a, b) => Math.max(...b[1].map(s => s.length)) - Math.max(...a[1].map(s => s.length)))) {
      const nm = names.find(n => new RegExp('(^|[^a-z])' + n + 's?([^a-z]|$)').test(t)); if (!nm) continue;
      const q = new RegExp('(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\\s+(?:[a-z]+\\s+)?' + nm).exec(t); const n = q ? (NUM[q[1]] || +q[1]) : 1;
      for (let i = 0; i < Math.min(12, n); i++) acts.push({ op: 'item', id, f });
      t = t.replace(new RegExp('(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)?\\s*(?:[a-z]+\\s+)?' + nm + 's?'), ' ');
    }
    const em = /(\d+|un|une|deux|trois|quatre|cinq)?\s*(extincteur|hydrant|employe|pompier|victime)/.exec(t);
    if (em && !acts.length) { const n = NUM[em[1]] || +em[1] || 1, k = { extincteur: ['equip', 'ext'], hydrant: ['equip', 'hyd'], employe: ['people', 'emp'], pompier: ['people', 'pomp'], victime: ['people', 'vic'] }[em[2]];
      for (let i = 0; i < Math.min(10, n); i++) { const rooms = X.rooms().filter(r => r.f === f).sort((a, b) => b.cells.length - a.cells.length); const r = rooms[0]; if (!r) break; const c = r.cells[Math.floor(Math.random() * r.cells.length)]; acts.push({ op: k[0], k: k[1], f, x: SX.fx(c) * CS, y: SX.fy(c) * CS }); } }
    return acts;
  }
  const hist = [];
  function assistant() {
    if (!gate('Assistant IA')) return;
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Assistant de conception</h2>
      <div id="ia" style="max-height:34vh;overflow:auto;font-size:13px;display:grid;gap:6px;margin-bottom:10px">${hist.map(h => `<div style="background:${h.u ? '#0d1c3d' : '#102a52'};padding:8px 10px;border-radius:10px">${esc(h.t)}</div>`).join('') || '<div class="s5n">Exemples : « Crée une pièce de 5 sur 4 », « Ajoute 3 chaises et une table », « Place deux extincteurs », « Lance le test de résistance », « Passe en vue photoréaliste ».</div>'}</div>
      <div style="display:flex;gap:6px"><input id="iq" placeholder="Décrivez ce que vous voulez construire…" style="flex:1;padding:12px;border-radius:12px;border:1px solid #1d3a6e;background:#0d1c3d;color:#dbe8ff;font:14px system-ui"><button id="is" class="s5btn" style="background:#00e5ff;color:#04102a">➤</button></div>`);
    const log = (u, t) => { hist.push({ u, t }); const d = document.createElement('div'); d.style.cssText = `background:${u ? '#0d1c3d' : '#102a52'};padding:8px 10px;border-radius:10px`; d.textContent = t; const L = $('ia'); if (L) { if (L.querySelector('.s5n')) L.innerHTML = ''; L.appendChild(d); L.scrollTop = 1e6; } };
    const send = async () => {
      const q = $('iq').value.trim(); if (!q) return; $('iq').value = ''; log(true, q);
      let acts = null, say = '';
      try { const ctx = `${SX.W}x${SX.H} cases de ${SX.CS} m, étage affiché ${X.cur}, ${X.D.fur.length} meubles`; const r = await SX.api('/api/studio/ai', { text: q, ctx }); if (!r.off && !r.error) { acts = r.actions || []; say = (r.say || '') + (r.provider ? ' (' + r.provider + ')' : ''); } else if (r.error) say = 'IA : ' + r.error + ' — mode local utilisé.'; } catch (e) { }
      if (!acts) acts = localParse(q);
      if (!acts.length) { log(false, say || 'Je n’ai pas compris. Essayez : « pièce de 4 sur 3 », « ajoute un canapé », « lance le test ».'); return; }
      const out = execActions(acts); log(false, (say ? say + '\n' : '') + out.join(' '));
    };
    $('is').onclick = send; $('iq').onkeydown = e => { if (e.key === 'Enter') send(); }; setTimeout(() => $('iq') && $('iq').focus(), 50);
  }

  // ───────────── Rotation du bâtiment + boutons ─────────────
  let spin = false, tgt = null, padOn = true;
  const prePrev = SX.pre;
  SX.pre = (n, dt) => {
    if (SXD.on) {
      if (tgt != null) { const d = tgt - SX.th; if (Math.abs(d) < .008) { SX.th = tgt; tgt = null; } else SX.th += d * Math.min(1, dt * 6); }
      else if (spin && X.mode3) SX.th -= .45 * dt;
    }
    if (prePrev) prePrev(n, dt);
  };
  function turn(dir) { if (!X.mode3) X.setMode(true); spin = false; tgt = (tgt != null ? tgt : SX.th) + dir * Math.PI / 2; }
  function pad(root) {
    let p = root.querySelector('#s5rot2'); if (p) p.remove(); if (!padOn) return;
    p = document.createElement('div'); p.id = 's5rot2';
    p.innerHTML = `<button class="s5btn" id="s5rl" title="Tourner à gauche de 90°">⟲</button><button class="s5btn ${spin ? 'on' : ''}" id="s5rs" title="Rotation continue">${spin ? '⏸' : '🔁'}</button><button class="s5btn" id="s5rr" title="Tourner à droite de 90°">⟳</button><button class="s5btn" id="s5rn" title="Remettre la face avant">🧭</button>`;
    root.appendChild(p);
    p.querySelector('#s5rl').onclick = () => turn(-1); p.querySelector('#s5rr').onclick = () => turn(1);
    p.querySelector('#s5rs').onclick = () => { if (!X.mode3) X.setMode(true); spin = !spin; tgt = null; pad(root); };
    p.querySelector('#s5rn').onclick = () => { if (!X.mode3) X.setMode(true); spin = false; tgt = Math.round(SX.th / (2 * Math.PI)) * 2 * Math.PI; SX.ph = .95; pad(root); };
  }
  function decorate(root) {
    const v = $('s5v1'); if (v) v.onclick = () => setReal(!real);
    const r = $('s5rotb'); if (r) { r.classList.toggle('on', padOn); r.onclick = () => { padOn = !padOn; decorate(root); }; }
    pad(root);
  }
  return { decorate, afterRefresh, leave, setReal, assistant, scan, importPlan, aim, groundPoint, localParse, execActions, get real() { return real; }, gate, turn };
})();
