/* SENTINELLE 5D — Plan GPS : fond de carte réel (OpenStreetMap / satellite) sous le bâtiment et la scène. */
window.SXG = (() => {
  const T = SX.T, $ = SX.$, E = SXE, X = SXD.x, N = 7, D2R = Math.PI / 180, RE = 6378137;
  const TILES = { plan: z => `https://tile.openstreetmap.org/${z.z}/${z.x}/${z.y}.png`, sat: z => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z.z}/${z.y}/${z.x}` };
  const ATTR = { plan: '© les contributeurs d’OpenStreetMap', sat: 'Imagerie © Esri, Maxar, Earthstar Geographics' };
  const cache = new Map(); let mapG = null;
  const gps = () => E.site().gps || null;
  const mpp = (lat, z) => 156543.03392 * Math.cos(lat * D2R) / Math.pow(2, z);
  const tileXY = (lat, lon, z) => { const n = Math.pow(2, z), s = Math.sin(lat * D2R); return [(lon + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
  const key = g => [g.lat.toFixed(5), g.lon.toFixed(5), g.z, g.style].join('|');
  function texFor(g) {
    const k = key(g); if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas'); c.width = c.height = N * 256; const x = c.getContext('2d'); x.fillStyle = '#cfd8dc'; x.fillRect(0, 0, c.width, c.height);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; t.encoding = T.sRGBEncoding; const rec = { t, c, x, done: 0, err: 0 }; cache.set(k, rec);
    const [tx, ty] = tileXY(g.lat, g.lon, g.z), x0 = Math.floor(tx) - (N >> 1), y0 = Math.floor(ty) - (N >> 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { x.drawImage(im, i * 256, j * 256); t.needsUpdate = true; rec.done++; status(); }; im.onerror = () => { rec.err++; rec.done++; status(); };
      im.src = (TILES[g.style] || TILES.plan)({ z: g.z, x: x0 + i, y: y0 + j });
    }
    return rec;
  }
  function status() { const g = gps(); if (!g) return; const r = cache.get(key(g)); const el = document.getElementById('s5gst'); if (el && r) el.textContent = r.done < N * N ? 'Chargement de la carte… ' + r.done + '/' + N * N : r.err ? 'Carte chargée (' + r.err + ' tuiles manquantes — connexion ?)' : 'Carte chargée'; }
  // coordonnées ↔ monde (x est, z sud) autour du centre de la carte, avec rotation
  function toLL(wx, wz) { const g = gps(); if (!g) return null; const r = -(g.rot || 0) * D2R, c = Math.cos(r), s = Math.sin(r), x = wx * c + wz * s, z = -wx * s + wz * c; return [g.lat - z / RE / D2R, g.lon + x / (RE * Math.cos(g.lat * D2R)) / D2R]; }
  const ll = (wx, wz) => { const p = toLL(wx, wz); return p ? p[0].toFixed(5) + ', ' + p[1].toFixed(5) : ''; };
  function build(grp, s) {
    mapG = null; const g = s.gps; if (!g) { attr(); return; }
    const sz = N * 256 * mpp(g.lat, g.z), [tx, ty] = tileXY(g.lat, g.lon, g.z), rec = texFor(g);
    const dx = (Math.floor(tx) - (N >> 1) + N / 2 - tx) * 256 * mpp(g.lat, g.z), dz = (Math.floor(ty) - (N >> 1) + N / 2 - ty) * 256 * mpp(g.lat, g.z);
    const m = new T.Mesh(new T.PlaneGeometry(sz, sz), new T.MeshBasicMaterial({ map: rec.t })); m.rotation.x = -Math.PI / 2; m.position.set(dx, -.15, dz); m.receiveShadow = false;
    mapG = new T.Group(); mapG.rotation.y = (g.rot || 0) * D2R; mapG.add(m); grp.add(mapG); attr();
  }
  function attr() { let el = document.getElementById('s5attr'); const g = gps(), on = g && SXD.on && E.vis; if (!on) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 's5attr'; el.style.cssText = 'position:absolute;left:10px;bottom:calc(var(--s5h,176px) + 66px);font:11px system-ui;background:rgba(255,255,255,.8);color:#222;padding:2px 6px;border-radius:6px;pointer-events:none'; (document.getElementById('s5') || document.body).appendChild(el); } el.textContent = ATTR[g.style] || ATTR.plan; }
  E.HK.rebuild.push(build); E.HK.vis.push(() => setTimeout(attr, 0));
  E.HK.tap.push((id, g, e) => {
    if (id === 'gps:place') { const gp = gps(); if (!gp) { X.hint('Chargez d’abord une carte (menu ☰ → Plan GPS).'); return true; } const p = toLL(g[0], g[1]); X.push(); gp.lat = p[0]; gp.lon = p[1]; X.hint('Bâtiment posé ici : ' + p[0].toFixed(5) + ', ' + p[1].toFixed(5)); shiftScene(g); E.rebuild(); return true; }
    if (id === 'gps:info') { X.hint('GPS : ' + (ll(g[0], g[1]) || 'aucune carte chargée')); return true; }
    return false;
  });
  // quand on repositionne le bâtiment sur la carte, la scène (routes, véhicules) suit le même mouvement
  function shiftScene(g) { const s = E.site(), dx = -g[0], dz = -g[1]; s.objs.forEach(o => { o.x += dx; o.z += dz; if (o.p) { o.p.x += dx; o.p.z += dz; } }); s.roads.forEach(r => r.pts.forEach(p => { p[0] += dx; p[1] += dz; })); (s.waters || []).forEach(w => w.pts.forEach(p => { p[0] += dx; p[1] += dz; })); }
  const R = E.register;
  R('Carte', 'gps:open', 'Plan GPS (carte réelle)', '🗺️', 0, () => { });
  R('Carte', 'gps:place', 'Poser le bâtiment ici', '📍', 0, () => { });
  R('Carte', 'gps:info', 'Coordonnées d’un point', '🧭', 0, () => { });
  E.HK.tool = (E.HK.tool || []); E.HK.tool.push(t => { if (t === 'site:gps:open') { X.setTool('site:select'); panelGps(); return true; } return false; });

  function inp(id, n, v, extra) { return `<label style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0">${n}<input id="${id}" value="${v}" ${extra || ''} style="width:150px;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"></label>`; }
  function panelGps() {
    if (window.SXR && !SXR.gate('Plan GPS')) return; const g0 = gps() || { lat: 5.3364, lon: -4.0267, z: 18, style: 'plan', rot: 0 };
    let m = document.getElementById('s5new'); if (m) m.remove(); m = document.createElement('div'); m.id = 's5new'; document.body.appendChild(m);
    m.innerHTML = `<div class="s5card" style="max-height:92vh;overflow:auto"><button class="s5x" id="nx">✕</button><h2>Plan GPS · carte réelle</h2>
      <p class="s5n" style="margin:0 0 8px">Le fond de carte vient d’OpenStreetMap ou d’une image satellite et nécessite une connexion internet. Placez ensuite votre bâtiment sur la vraie parcelle, ajoutez routes, véhicules et secours pour simuler un plan d’opération interne ou reconstituer un accident.</p>
      <div style="display:flex;gap:6px"><input id="gq" placeholder="Adresse, ville, lieu-dit…" style="flex:1;padding:10px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"><button class="s5btn" id="gs" style="background:#00e5ff;color:#04102a">🔍</button></div>
      <div id="gr" style="display:grid;gap:4px;margin:6px 0"></div>
      <div class="s5a" style="margin:6px 0"><button id="gl" class="o">📡 Ma position</button></div>
      ${inp('gla', 'Latitude', g0.lat)}${inp('glo', 'Longitude', g0.lon)}
      <label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0">Fond<select id="gst" style="padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"><option value="plan">Plan (rues)</option><option value="sat">Satellite</option></select></label>
      <label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0">Niveau de zoom<select id="gz" style="padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e">${[16, 17, 18, 19].map(z => `<option value="${z}">${z} · ${(N * 256 * mpp(g0.lat, z) / 1000).toFixed(1)} km</option>`).join('')}</select></label>
      <label style="display:block;margin:6px 0">Orientation du plan sur la carte : <b id="grv">${g0.rot || 0}°</b><input id="gro" type="range" min="-180" max="180" value="${g0.rot || 0}" style="width:100%"></label>
      <div id="s5gst" class="s5n"></div>
      <div class="s5a"><button id="gok">Charger la carte</button><button id="gpl" class="o">📍 Poser le bâtiment sur la carte</button><button id="grm" class="o">Retirer la carte</button></div></div>`;
    m.onclick = e => { if (e.target === m) m.remove(); }; m.querySelector('#nx').onclick = () => m.remove();
    $('gst').value = g0.style; $('gz').value = g0.z; $('gro').oninput = e => $('grv').textContent = e.target.value + '°';
    $('gs').onclick = async () => { const q = $('gq').value.trim(); if (!q) return; $('gr').textContent = 'Recherche…'; try { const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=fr&q=' + encodeURIComponent(q)), j = await r.json(); $('gr').innerHTML = ''; if (!j.length) $('gr').textContent = 'Aucun résultat.'; j.forEach(p => { const b = document.createElement('button'); b.className = 'pi'; b.style.cssText = 'text-align:left;background:#0d1c3d;border:1px solid #1d3a6e;border-radius:10px;color:#dbe8ff;padding:8px 10px;font:13px system-ui;cursor:pointer'; b.textContent = p.display_name; b.onclick = () => { $('gla').value = (+p.lat).toFixed(5); $('glo').value = (+p.lon).toFixed(5); $('gr').innerHTML = ''; }; $('gr').appendChild(b); }); } catch (e) { $('gr').textContent = 'Recherche impossible (connexion ?).'; } };
    $('gq').onkeydown = e => { if (e.key === 'Enter') $('gs').click(); };
    $('gl').onclick = () => { if (!navigator.geolocation) { $('s5gst').textContent = 'Position indisponible sur cet appareil.'; return; } $('s5gst').textContent = 'Localisation…'; navigator.geolocation.getCurrentPosition(p => { $('gla').value = p.coords.latitude.toFixed(5); $('glo').value = p.coords.longitude.toFixed(5); $('s5gst').textContent = 'Position trouvée (précision ' + Math.round(p.coords.accuracy) + ' m).'; }, () => { $('s5gst').textContent = 'Position refusée ou indisponible.'; }, { enableHighAccuracy: true, timeout: 12000 }); };
    const apply = () => { const lat = +$('gla').value, lon = +$('glo').value; if (!(Math.abs(lat) <= 85 && Math.abs(lon) <= 180)) { $('s5gst').textContent = 'Coordonnées invalides.'; return false; } X.push(); E.site().gps = { lat, lon, z: +$('gz').value, style: $('gst').value, rot: +$('gro').value }; if (window.SXR && !SXR.real) SXR.setReal(true); E.rebuild(); SXPAN.x = 0; SXPAN.z = 0; SX.rd = 70; return true; };
    $('gok').onclick = () => { if (apply()) { setTimeout(status, 100); m.remove(); X.hint('Carte en cours de chargement…'); } };
    $('gpl').onclick = () => { if (apply()) { m.remove(); X.setTool('site:gps:place'); X.hint('Touchez la carte à l’endroit où se trouve le bâtiment'); } };
    $('grm').onclick = () => { X.push(); delete E.site().gps; E.rebuild(); m.remove(); };
  }
  return { panel: panelGps, ll, toLL, tileXY, mpp, build, get cache() { return cache; } };
})();
