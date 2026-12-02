/* SENTINELLE 5D — Site et reconstitution (vue photoréaliste) : routes, bâtiments, véhicules, rue, personnes,
   sinistres ; scénario animé (trajectoires, vitesses, impact, incendie) ; fiche de reconstitution pour POI. */
window.SXE = (() => {
  const T = SX.T, $ = SX.$, X = SXD.x, PI = Math.PI;
  const site = () => X.D.site || (X.D.site = { roads: [], objs: [], notes: '' });
  let grp = null, meshes = new Map(), sel = null, pend = null, ang = 0, mv = null, aim = null, ring = null;
  const PL = { t: 0, playing: false, T: 0 };
  let vis = false, uid = 1; const HK = { rebuild: [], tap: [], tick: [], vis: [], tool: [] };

  // ───────── Matériaux et briques ─────────
  const MC = {}, mat = (c, o) => { const k = c + JSON.stringify(o || {}); return MC[k] || (MC[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: 0 }, o || {}))); };
  const bx = (g, w, h, d, x, y, z, c, o) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const cy = (g, r, h, x, y, z, c, o, axis, r2) => { const m = new T.Mesh(new T.CylinderGeometry(r2 == null ? r : r2, r, h, 14), mat(c, o)); m.position.set(x, y + h / 2, z); if (axis === 'z') { m.rotation.x = PI / 2; m.position.y = y + r; } if (axis === 'x') { m.rotation.z = PI / 2; m.position.y = y + r; } m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const sp = (g, r, x, y, z, c, o) => { const m = new T.Mesh(new T.SphereGeometry(r, 12, 10), mat(c, o)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const roof = (g, w, h, d, x, y, z, c) => { const m = new T.Mesh(new T.ConeGeometry(Math.SQRT2, 1, 4), mat(c, { roughness: .7 })); m.rotation.y = PI / 4; m.scale.set(w / 2, h, d / 2); m.position.set(x, y + h / 2, z); m.castShadow = true; g.add(m); return m; };
  const GL = { color: 0x24323f, roughness: .15, metalness: .4 };
  let FAC = null;
  const facTex = () => FAC || (FAC = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e4dccb'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#31475c'; x.fillRect(22, 30, 38, 58); x.fillRect(76, 30, 38, 58); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(22, 30, 38, 8); x.fillRect(76, 30, 38, 8); x.fillStyle = '#b9ae98'; x.fillRect(18, 88, 46, 5); x.fillRect(72, 88, 46, 5); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })());
  function block(g, w, floors, d, x, z, tint, fh) {
    fh = fh || 3.2; const h = floors * fh, mk = (rx) => { const t = facTex().clone(); t.needsUpdate = true; t.repeat.set(rx / 3.4, floors); return new T.MeshStandardMaterial({ map: t, color: tint || 0xffffff, roughness: .85 }); };
    const rm = mat(0x8d8f91, { roughness: .9 }), m = new T.Mesh(new T.BoxGeometry(w, h, d), [mk(d), mk(d), rm, rm, mk(w), mk(w)]); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); bx(g, w + .3, .35, d + .3, x, h, z, 0xb8b4aa); return m;
  }
  const wheel = (g, r, x, z) => { cy(g, r, .22, x, 0, z, 0x15181c, { roughness: .9 }, 'z'); };
  function car(g, L, W, H, c, o) {
    bx(g, L, H * .42, W, 0, .28, 0, c, o); bx(g, L * .52, H * .34, W * .92, -L * .06, .28 + H * .42, 0, c, o); bx(g, L * .52 + .02, H * .22, W * .92 + .02, -L * .06, .28 + H * .47, 0, 0x24323f, GL);
    [[.31, 1], [-.31, 1], [.31, -1], [-.31, -1]].forEach(([a, b]) => wheel(g, .32, L * a, b * W / 2)); bx(g, .06, .16, W * .8, L / 2, .5, 0, 0xfff2b8, { emissive: 0x665500 }); bx(g, .06, .16, W * .8, -L / 2, .5, 0, 0xb71c1c, { emissive: 0x330000 });
  }
  const person = (g, c, s) => { const p = new T.Group(); bx(p, .26, .8, .2, 0, 0, 0, 0x2f3d55); bx(p, .38, .62, .22, 0, .8, 0, c); sp(p, .12, 0, 1.58, 0, 0xc68642); p.scale.setScalar(s || 1); g.add(p); return p; };

  // ───────── Catalogue ─────────
  const B = {
    maison: g => { bx(g, 9, 3, 6.5, 0, 0, 0, 0xeadfc4); roof(g, 10.4, 2.1, 7.9, 0, 3, 0, 0xa4412c); bx(g, 1, 2.1, .12, -2, 0, 3.3, 0x6b4426); [[2, 1.2], [-3.2, 1.2], [3.2, 1.2]].forEach(([x]) => bx(g, 1.3, 1.1, .1, x, 1.0, 3.28, 0x31475c, GL)); },
    villa: g => { block(g, 11, 2, 8, 0, 0, 0xf2e8d4); roof(g, 12.2, 1.8, 9.2, 0, 6.4, 0, 0x8a3d2a); bx(g, 3.2, 3, 2, 3.5, 0, 5, 0xe9ddc2); },
    ecole: g => { block(g, 26, 1, 8, 0, 0, 0xfff1d6, 3.6); block(g, 8, 1, 14, -9, 7.5, 0xfff1d6, 3.6); bx(g, 26.4, .3, 8.4, 0, 3.6, 0, 0xf77f00); bx(g, 8.4, .3, 14.4, -9, 3.6, 7.5, 0xf77f00); bx(g, 26, .12, .12, 0, 3.7, 4.1, 0x009e60); cy(g, .07, 9, 8, 0, 9, 0xcfd3d6); [[0xf77f00, 0], [0xffffff, .55], [0x009e60, 1.1]].forEach(([c, o]) => bx(g, .55, .9, .04, 8.3 + o + .25, 7.8, 9, c)); bx(g, 18, .05, 10, 7, 0, 12, 0xb8b0a2); },
    immeuble: g => { block(g, 14, 5, 12, 0, 0, 0xf0e6d6); bx(g, 3, 3, 2, 0, 0, 7, 0x8d9aa5); },
    boutique: g => { bx(g, 6, 2.8, 5, 0, 0, 0, 0xd96a3a); const r = bx(g, 6.6, .12, 5.6, 0, 2.8, 0, 0x9aa3ab, { metalness: .5 }); r.rotation.x = .06; bx(g, 3, .5, .08, 0, 2.2, 2.55, 0xffd54f); bx(g, 2.5, 1.7, .08, 0, .3, 2.52, 0x31475c, GL); },
    entrepot: g => { bx(g, 22, 6, 13, 0, 0, 0, 0xb8bec4, { metalness: .3 }); const r = bx(g, 22.6, .2, 7.6, 0, 6, -3.3, 0x7d858c); r.rotation.x = .26; const r2 = bx(g, 22.6, .2, 7.6, 0, 6, 3.3, 0x7d858c); r2.rotation.x = -.26; bx(g, 5, 4.5, .15, 0, 0, 6.55, 0x42586e); },
    station: g => { bx(g, 14, .3, 8, 0, 5, 0, 0xd32f2f); [[-5.5, -3], [5.5, -3], [-5.5, 3], [5.5, 3]].forEach(([x, z]) => cy(g, .25, 5, x, 0, z, 0xe0e0e0)); [-3, 3].forEach(x => bx(g, .7, 1.5, .5, x, 0, 0, 0xeeeeee)); bx(g, 5, 3, 4, 10, 0, -2, 0xfafafa); },
    mur: g => { bx(g, 6, 2, .25, 0, 0, 0, 0xcfc6b4); bx(g, 6.1, .12, .35, 0, 2, 0, 0xa79d89); },
    voiture: g => car(g, 4.4, 1.8, 1.45, 0x2f5f9e, { metalness: .5, roughness: .35 }),
    suv: g => car(g, 4.8, 1.95, 1.75, 0x2b2f33, { metalness: .5, roughness: .3 }),
    taxi: g => { car(g, 4.4, 1.8, 1.45, 0xf2c200, { metalness: .4, roughness: .4 }); bx(g, .7, .2, .3, -.3, 1.75, 0, 0xfafafa); },
    gbaka: g => { bx(g, 5.6, 1.25, 2, 0, .3, 0, 0xf4f4f4); bx(g, 4.6, .95, 1.9, -.5, 1.5, 0, 0xf4f4f4); bx(g, 4.62, .5, 1.92, -.5, 1.7, 0, 0x24323f, GL); bx(g, 5.62, .25, 2.02, 0, .75, 0, 0x2e7d32); [[.32, 1], [-.32, 1], [.32, -1], [-.32, -1]].forEach(([a, b]) => wheel(g, .36, 5.6 * a, b)); },
    camion: g => { bx(g, 2.2, 2.2, 2.45, 3.1, .5, 0, 0xc62828); bx(g, 5.8, 2.6, 2.5, -1, .7, 0, 0xcfd8dc); bx(g, .1, 1, 2.3, 4.25, 1.5, 0, 0x24323f, GL); [[3.2, 1], [3.2, -1], [-.6, 1], [-.6, -1], [-2.4, 1], [-2.4, -1]].forEach(([x, b]) => wheel(g, .5, x, b * 1.1)); },
    bus: g => { bx(g, 11, 2.7, 2.55, 0, .45, 0, 0x1565c0); bx(g, 10.4, .9, 2.58, 0, 1.55, 0, 0x24323f, GL); bx(g, 11.05, .22, 2.6, 0, .85, 0, 0xfafafa); [[3.4, 1], [3.4, -1], [-3.2, 1], [-3.2, -1]].forEach(([x, b]) => wheel(g, .5, x, b * 1.1)); },
    moto: g => { bx(g, 1.9, .3, .25, 0, .45, 0, 0x37474f); bx(g, .5, .45, .3, .1, .75, 0, 0xc62828); wheel(g, .33, .75, 0); wheel(g, .33, -.75, 0); bx(g, .06, .6, .6, .85, .85, 0, 0x222222); },
    ambulance: g => { bx(g, 5.4, 2.4, 2.05, -.2, .5, 0, 0xfafafa); bx(g, 1.9, 1.8, 2.0, 2.7, .5, 0, 0xfafafa); bx(g, .06, .9, 1.8, 3.66, 1.3, 0, 0x24323f, GL); bx(g, 5.42, .3, 2.08, -.2, 1.2, 0, 0xd32f2f); bx(g, .1, .9, .3, -.2, 2.7, 0, 0xd32f2f); bx(g, .9, .22, .22, 2.7, 2.35, 0, 0x2962ff, { emissive: 0x112266 }); [[2.6, 1], [2.6, -1], [-2, 1], [-2, -1]].forEach(([x, b]) => wheel(g, .4, x, b)); },
    pompier: g => { bx(g, 2.2, 2.4, 2.5, 3.1, .5, 0, 0xc62828); bx(g, 5.8, 2.1, 2.5, -1, .6, 0, 0xc62828); bx(g, 5.6, .15, .4, -1, 2.75, 0, 0xcfd3d6); bx(g, 5.8, .18, 2.52, -1, 1.5, 0, 0xfafafa); bx(g, .1, 1, 2.3, 4.25, 1.55, 0, 0x24323f, GL); bx(g, 1.2, .22, .22, 3.1, 2.95, 0, 0x2962ff, { emissive: 0x112266 }); [[3.2, 1], [3.2, -1], [-.8, 1], [-.8, -1], [-2.5, 1], [-2.5, -1]].forEach(([x, b]) => wheel(g, .5, x, b * 1.1)); },
    citerne: g => { bx(g, 2.2, 2.2, 2.45, 3.6, .5, 0, 0xeeeeee); cy(g, 1.15, 6.4, -1.2, .8, 0, 0xcfd3d6, { metalness: .6, roughness: .3 }, 'x'); [[3.6, 1], [3.6, -1], [-.2, 1], [-.2, -1], [-2.3, 1], [-2.3, -1]].forEach(([x, b]) => wheel(g, .5, x, b * 1.1)); bx(g, .5, .5, .5, -1.2, 3.1, 0, 0xffb300); },
    lampadaire: g => { cy(g, .08, 7, 0, 0, 0, 0x5b6770); bx(g, 1.8, .1, .1, .8, 7, 0, 0x5b6770); bx(g, .6, .14, .3, 1.6, 6.9, 0, 0xfff3b0, { emissive: 0x887722 }); },
    feu: g => { cy(g, .08, 5, 0, 0, 0, 0x37474f); bx(g, .35, 1.1, .3, 0, 4, 0, 0x1c1f22); sp(g, .1, 0, 4.85, .17, 0xd32f2f, { emissive: 0x550000 }); sp(g, .1, 0, 4.55, .17, 0xf9a825, { emissive: 0x442200 }); sp(g, .1, 0, 4.25, .17, 0x2e7d32, { emissive: 0x002200 }); },
    stop: g => { cy(g, .04, 2.4, 0, 0, 0, 0xb0b5b9); const s = new T.Mesh(new T.CylinderGeometry(.45, .45, .04, 8), mat(0xd32f2f)); s.rotation.x = PI / 2; s.rotation.z = PI / 8; s.position.set(0, 2.4, .04); g.add(s); },
    panneauecole: g => { cy(g, .04, 2.4, 0, 0, 0, 0xb0b5b9); const s = new T.Mesh(new T.CylinderGeometry(.5, .5, .04, 3), mat(0xffd600)); s.rotation.x = PI / 2; s.position.set(0, 2.5, .04); g.add(s); },
    plot: g => { const c = new T.Mesh(new T.ConeGeometry(.17, .6, 10), mat(0xff6d00)); c.position.y = .3; c.castShadow = true; g.add(c); bx(g, .4, .04, .4, 0, 0, 0, 0xff6d00); },
    barriere: g => { bx(g, 3, .14, .06, 0, .8, 0, 0xfafafa); bx(g, 3, .14, .062, 0, .55, 0, 0xd32f2f); bx(g, .08, .95, .08, -1.4, 0, 0, 0x777c80); bx(g, .08, .95, .08, 1.4, 0, 0, 0x777c80); },
    arbre: g => { cy(g, .22, 3.4, 0, 0, 0, 0x6b4a2d, null, null, .15); sp(g, 2, 0, 4.6, 0, 0x3f8f4a, { roughness: 1 }); sp(g, 1.4, 1, 3.9, .6, 0x4c9d57, { roughness: 1 }); },
    palmier: g => { cy(g, .25, 7.5, 0, 0, 0, 0x8a6c45, null, null, .18); for (let i = 0; i < 7; i++) { const l = bx(g, 3.2, .06, .5, 0, 7.4, 0, 0x2e7d32); l.geometry.translate(1.5, 0, 0); l.rotation.y = i * .9; l.rotation.z = -.4; } },
    abribus: g => { bx(g, 4.2, .12, 1.9, 0, 2.5, 0, 0x607d8b); [[-2, -.8], [2, -.8]].forEach(([x, z]) => bx(g, .1, 2.5, .1, x, 0, z, 0x455a64)); bx(g, 3.8, 1.2, .05, 0, .5, -.9, 0x90caf9, { transparent: true, opacity: .4 }); bx(g, 3, .12, .5, 0, .5, -.4, 0x8d6e63); },
    poteau: g => { cy(g, .14, 9, 0, 0, 0, 0x7a6a58); bx(g, 2.2, .12, .12, 0, 8.4, 0, 0x4e4438); },
    borne: g => { cy(g, .15, .9, 0, 0, 0, 0xd32f2f); cy(g, .18, .1, 0, .8, 0, 0xb71c1c); },
    dosdane: g => { bx(g, 4, .1, 1, 0, 0, 0, 0xffd600); bx(g, 4, .105, .3, 0, 0, 0, 0x222222); },
    passage: g => { for (let i = -3; i <= 3; i++) bx(g, .45, .03, 3.4, 0, .02, i * .85, 0xf5f5f5); },
    pieton: g => person(g, 0xc2185b), ecolier: g => person(g, 0x1e88e5, .72), enfant: g => person(g, 0xfbc02d, .6), adulte: g => person(g, 0x558b2f),
    victime: g => { const p = new T.Group(); person(p, 0xe53935); p.rotation.z = PI / 2; p.position.set(.9, .22, 0); g.add(p); },
    flamme: g => { for (let i = 0; i < 4; i++) { const c = new T.Mesh(new T.ConeGeometry(.5 - i * .06, 1.6 - i * .18, 8), new T.MeshBasicMaterial({ color: [0xff3d00, 0xff9100, 0xffd600, 0xff6d00][i], transparent: true, opacity: .75, depthWrite: false })); c.position.set((i - 1.5) * .25, .8, (i % 2 - .5) * .3); c.userData.fl = i; g.add(c); } },
    fumee: g => { for (let i = 0; i < 6; i++) { const s = sp(g, .9, 0, 0, 0, 0x4a4a4a, { transparent: true, opacity: .45, roughness: 1 }); s.userData.sm = i; s.castShadow = false; } },
    freinage: g => { bx(g, 10, .012, .22, 0, .03, .7, 0x1b1b1b, { roughness: 1 }); bx(g, 10, .012, .22, 0, .03, -.7, 0x1b1b1b, { roughness: 1 }); },
    huile: g => { const m = new T.Mesh(new T.CircleGeometry(1.1, 18), mat(0x151515, { roughness: .2 })); m.rotation.x = -PI / 2; m.position.y = .03; g.add(m); },
    debris: g => { for (let i = 0; i < 14; i++) { const b = bx(g, .1 + (i * 37 % 20) / 60, .05, .1 + (i * 53 % 20) / 70, ((i * 29) % 40) / 10 - 2, 0, ((i * 41) % 30) / 10 - 1.5, [0x9aa3ab, 0x2f5f9e, 0x222222, 0xc62828][i % 4]); b.rotation.y = i; } },
    impact: g => { const r = new T.Mesh(new T.TorusGeometry(.9, .09, 8, 28), new T.MeshBasicMaterial({ color: 0xff1744 })); r.rotation.x = PI / 2; r.position.y = .1; g.add(r); [PI / 4, -PI / 4].forEach(a => { const b = new T.Mesh(new T.BoxGeometry(1.8, .05, .14), new T.MeshBasicMaterial({ color: 0xff1744 })); b.rotation.y = a; b.position.y = .1; g.add(b); }); },
    ruban: g => { bx(g, 6, .04, .05, 0, 1.0, 0, 0xffd600); bx(g, .06, 1.1, .06, -3, 0, 0, 0x777c80); bx(g, .06, 1.1, .06, 3, 0, 0, 0x777c80); },
  };
  const CAT = [
    ['Bâtiments', [['maison', 'Maison', '🏠', 6], ['villa', 'Villa à étage', '🏡', 7], ['ecole', 'École', '🏫', 14], ['immeuble', 'Immeuble R+4', '🏢', 9], ['boutique', 'Boutique', '🏪', 4], ['entrepot', 'Entrepôt', '🏭', 12], ['station', 'Station-service', '⛽', 8], ['mur', 'Mur de clôture', '🧱', 3]]],
    ['Véhicules', [['voiture', 'Voiture', '🚗', 3], ['suv', '4×4 / SUV', '🚙', 3], ['taxi', 'Taxi', '🚕', 3], ['gbaka', 'Minibus (gbaka)', '🚐', 3.5], ['camion', 'Camion', '🚚', 5], ['bus', 'Bus', '🚌', 6], ['moto', 'Moto', '🏍️', 1.5], ['ambulance', 'Ambulance', '🚑', 4], ['pompier', 'Camion de pompiers', '🚒', 5], ['citerne', 'Camion-citerne', '🛢️', 6]]],
    ['Rue', [['lampadaire', 'Lampadaire', '💡', 1], ['feu', 'Feu tricolore', '🚦', 1], ['stop', 'Panneau stop', '🛑', 1], ['panneauecole', 'Panneau école', '⚠️', 1], ['passage', 'Passage piéton', '🦓', 3], ['dosdane', 'Dos d’âne', '〰️', 2], ['plot', 'Cône', '🔶', .5], ['barriere', 'Barrière', '🚧', 1.5], ['arbre', 'Arbre', '🌳', 2], ['palmier', 'Palmier', '🌴', 1], ['abribus', 'Abribus', '🚏', 2], ['poteau', 'Poteau électrique', '⚡', 1], ['borne', 'Borne d’incendie', '🧯', .5]]],
    ['Personnes', [['pieton', 'Piéton', '🚶', .6], ['adulte', 'Adulte', '🧍', .6], ['ecolier', 'Écolier', '🧒', .5], ['enfant', 'Enfant', '👦', .5], ['victime', 'Victime au sol', '🛌', 1.2]]],
    ['Sinistre', [['flamme', 'Flammes', '🔥', 1.5], ['fumee', 'Fumée', '💨', 1.5], ['freinage', 'Trace de freinage', '〰', 5], ['huile', 'Flaque d’huile', '🛢', 1], ['debris', 'Débris', '🔩', 2], ['impact', 'Point d’impact', '💥', 1], ['ruban', 'Périmètre', '🟨', 3]]],
    ['Routes', [['road:rue2', 'Rue 2 voies', '🛣️', 0], ['road:rue4', 'Route 4 voies', '🛤️', 0], ['road:piste', 'Piste en terre', '🟫', 0], ['road:trottoir', 'Trottoir', '▫️', 0]]],
  ];
  const BY = {}; CAT.forEach(([c, l]) => l.forEach(([id, n, ic, r]) => BY[id] = { id, n, ic, r, cat: c }));
  const VEH = new Set(['voiture', 'suv', 'taxi', 'gbaka', 'camion', 'bus', 'moto', 'ambulance', 'pompier', 'citerne']);
  const RD = { rue2: { w: 7, c: 0x3b3f44, mk: 1, h: .02, n: 'Rue' }, rue4: { w: 14, c: 0x363a3f, mk: 2, h: .02, n: 'Route 4 voies' }, piste: { w: 4.5, c: 0xb4845a, mk: 0, h: .015, n: 'Piste' }, trottoir: { w: 1.8, c: 0xb9b5ab, mk: 0, h: .14, n: 'Trottoir' }, autoroute: { w: 22, c: 0x33373b, mk: 2, h: .02, n: 'Autoroute' }, fleuve: { w: 30, c: 0x2f7fae, mk: 0, h: -.02, n: 'Fleuve', water: 1 } };

  // ───────── Construction de la scène ─────────
  let WM = null;
  function waterMat() { if (WM) return WM; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#2a76a6'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(255,255,255,${.04 + (i % 7) * .012})`; x.lineWidth = 1.5; x.beginPath(); const px = (i * 53) % 128, py = (i * 29) % 128; x.moveTo(px, py); x.quadraticCurveTo(px + 8, py - 4, px + 16, py); x.stroke(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(30, 30); WM = new T.MeshStandardMaterial({ map: t, color: 0xbfe6ff, roughness: .12, metalness: .35, transparent: true, opacity: .93 }); return WM; }
  const WC = { mer: 0x1d6aa0, lagune: 0x3b8f9e, lac: 0x2c7cb0 };
  function waterMesh(w, i) {
    const g = new T.Group(), sh = new T.Shape(); w.pts.forEach((p, k) => k ? sh.lineTo(p[0], -p[1]) : sh.moveTo(p[0], -p[1])); sh.closePath();
    const m = new T.Mesh(new T.ShapeGeometry(sh), waterMat()); m.rotation.x = -PI / 2; m.position.y = -.04 + i * .001; m.receiveShadow = true; g.add(m);
    const tint = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: WC[w.type] || 0x2c7cb0, transparent: true, opacity: .35 })); tint.rotation.x = -PI / 2; tint.position.y = -.035 + i * .001; g.add(tint);
    return g;
  }
  function roadMesh(r, i) {
    const g = new T.Group(), d = RD[r.type] || RD.rue2, P = r.pts, y = d.h + i * .002;
    const slab = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) return; const m = new T.Mesh(new T.BoxGeometry(L, .2, d.w), d.water ? waterMat() : mat(d.c, { roughness: .95 })); m.position.set((a[0] + b[0]) / 2, y - .1, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(dz, dx); m.receiveShadow = true; g.add(m);
      if (d.mk) { const n = Math.floor(L / 3); for (let k = 0; k < n; k++) { const t = (k + .5) / n, mk = new T.Mesh(new T.BoxGeometry(d.mk === 2 ? 3 : 1.6, .02, d.mk === 2 ? .4 : .16), mat(d.mk === 2 ? 0xffd600 : 0xf4f4f4, { roughness: .7 })); mk.position.set(a[0] + dx * t, y + .012, a[1] + dz * t); mk.rotation.y = m.rotation.y; g.add(mk); }
        [-1, 1].forEach(s => { const e = new T.Mesh(new T.BoxGeometry(L, .02, .14), mat(0xf4f4f4)); const ox = -Math.sin(m.rotation.y) * 0, nx = Math.sin(-m.rotation.y), nz = Math.cos(-m.rotation.y); e.position.set((a[0] + b[0]) / 2 + (-dz / L) * (d.w / 2 - .35) * s, y + .012, (a[1] + b[1]) / 2 + (dx / L) * (d.w / 2 - .35) * s); e.rotation.y = m.rotation.y; g.add(e); }); } };
    for (let k = 0; k < P.length - 1; k++) slab(P[k], P[k + 1]);
    P.forEach((p, k) => { if (k && k < P.length - 1 || true) { const c = new T.Mesh(new T.CylinderGeometry(d.w / 2, d.w / 2, .2, 20), d.water ? waterMat() : mat(d.c, { roughness: .95 })); c.position.set(p[0], y - .1, p[1]); c.receiveShadow = true; g.add(c); } });
    return g;
  }
  function objMesh(o) {
    const g = new T.Group(); (B[o.k] || B.plot)(g); g.scale.setScalar(o.s || 1); g.userData.o = o;
    if (o.fire) { const f = new T.Group(); B.flamme(f); const sm = new T.Group(); B.fumee(sm); sm.position.y = 1.5; const w = new T.Group(); w.add(f, sm); w.userData.fx = o; g.add(w); w.position.y = VEH.has(o.k) ? 1.5 : 2; w.scale.setScalar(2); }
    return g;
  }
  function rebuild() {
    if (!grp) { grp = new T.Group(); SX.S.add(grp); }
    while (grp.children.length) grp.remove(grp.children[0]); meshes.clear();
    const s = site(); (s.waters || []).forEach((w, i) => grp.add(waterMesh(w, i))); s.roads.forEach((r, i) => grp.add(roadMesh(r, i)));
    HK.rebuild.forEach(f => { try { f(grp, s); } catch (er) { console.error(er); } });
    if (pend && pend.pts.length) { if (pend.water) { if (pend.pts.length > 2) grp.add(waterMesh({ type: pend.type, pts: pend.pts }, 40)); pend.pts.forEach(p => { const k = new T.Mesh(new T.SphereGeometry(.8, 8, 6), new T.MeshBasicMaterial({ color: 0x00e5ff })); k.position.set(p[0], .5, p[1]); grp.add(k); }); } else grp.add(roadMesh({ type: pend.type, pts: pend.pts }, 40)); }
    s.objs.forEach(o => { o.id = o.id || uid++; const m = objMesh(o); meshes.set(o.id, m); grp.add(m); });
    uid = Math.max(uid, ...s.objs.map(o => o.id || 0), 0) + 1; ring = null;
    grp.visible = vis; calcT(); poseAll();
  }
  function pose(o, t) {
    if (!o.p) return { x: o.x, z: o.z, a: o.a || 0 };
    const dx = o.p.x - o.x, dz = o.p.z - o.z, L = Math.hypot(dx, dz), v = Math.max(.1, (o.p.v || 30) / 3.6), dur = L / v, u = Math.max(0, Math.min(1, (t - (o.p.d || 0)) / Math.max(.01, dur)));
    return { x: o.x + dx * u, z: o.z + dz * u, a: (o.a || 0) + (((o.p.a != null ? o.p.a : o.a) || 0) - (o.a || 0)) * u };
  }
  function calcT() { let T0 = 0; site().objs.forEach(o => { if (o.p) { const L = Math.hypot(o.p.x - o.x, o.p.z - o.z); T0 = Math.max(T0, (o.p.d || 0) + L / Math.max(.1, (o.p.v || 30) / 3.6)); } if (o.k === 'impact' && o.at) T0 = Math.max(T0, o.at + 2); if (o.fire) T0 = Math.max(T0, (o.fire.at || 0) + 3); }); PL.T = Math.ceil(T0 + 2); }
  function poseAll() {
    const t = PL.t;
    site().objs.forEach(o => { const m = meshes.get(o.id); if (!m) return; const p = pose(o, t); m.position.set(p.x, 0, p.z); m.rotation.y = p.a; m.rotation.z = o.roll ? PI / 2 * o.roll : 0; if (o.roll) m.position.y = .9;
      m.children.forEach(c => { if (c.userData.fx) c.visible = t >= (o.fire.at || 0); }); if (o.k === 'impact' && o.at) m.visible = true; });
    if (ring) { const o = sel, p = o && pose(o, t); if (o) ring.position.set(p.x, .12, p.z); }
  }
  function tick(now, dt) {
    if (!vis) return; const s = now / 1000;
    if (PL.playing) { PL.t += dt; if (PL.t >= PL.T) { PL.t = PL.T; PL.playing = false; bar(); } slider(); poseAll(); }
    HK.tick.forEach(f => f(now, dt)); if (WM) WM.map.offset.set(s * .004, s * .003);
    grp.traverse(c => { const u = c.userData; if (u.rot) c.rotation.y += dt * 22; if (u.jt != null) { const k = (s * 1.1 + u.jt / 14) % 1; c.position.set(k * u.jl, 1.3 + 3.2 * k - 4.6 * k * k, 0); c.scale.setScalar(.7 + k * .9); c.material.opacity = .85 - .5 * k; } if (u.fl != null) { const k = 1 + .25 * Math.sin(s * 12 + u.fl * 2) + .1 * Math.sin(s * 23 + u.fl); c.scale.set(1, k, 1); } if (u.sm != null) { const ph = (s * .35 + u.sm / 6) % 1; c.position.y = ph * 8; c.position.x = Math.sin(ph * 5 + u.sm) * 1.1; c.scale.setScalar(.6 + ph * 2.4); c.material.opacity = .5 * (1 - ph); } });
    site().objs.forEach(o => { if (o.k === 'impact' && o.at != null) { const m = meshes.get(o.id); if (m) { const d = PL.t - o.at; m.scale.setScalar((o.s || 1) * (d >= 0 && d < 1.5 ? 1 + .4 * Math.sin(d * 14) : 1)); } } });
  }
  const preP = SX.pre; SX.pre = (n, dt) => { try { tick(n, dt); } catch (e) { console.error(e); } if (preP) preP(n, dt); };

  // ───────── Interaction ─────────
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0), ray = new T.Raycaster(), V = new T.Vector3();
  function ground(e) { ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), SX.cam); const p = ray.ray.intersectPlane(plane, V); return p ? [p.x, p.z] : null; }
  const isSite = () => { const t = X.tool; return typeof t === 'string' && t.startsWith('site:'); };
  function onTap(e) {
    if (!SXD.on || !isSite()) return false;
    if (!(window.SXR && SXR.real)) { SXR.setReal(true); if (!SXR.real) return true; }
    const g = ground(e); if (!g) return true; const id = X.tool.slice(5), s = site();
    if (mv) { X.push(); const o = mv; mv = null; if (o.p && o._dest) { o.p.x = g[0]; o.p.z = g[1]; delete o._dest; } else { o.x = g[0]; o.z = g[1]; } rebuild(); panel(); return true; }
    for (const h of HK.tap) { let r = false; try { r = h(id, g, e); } catch (er) { console.error(er); } if (r) return true; }
    if (id.startsWith('water:')) { const type = id.slice(6); if (!pend || pend.type !== type) pend = { type, pts: [], water: 1 }; pend.pts.push(g); rebuild(); panel(); X.hint('Touchez les points du rivage — « Terminer » pour fermer le plan d’eau'); return true; }
    if (id.startsWith('road:')) { const type = id.slice(5); if (!pend || pend.type !== type) pend = { type, pts: [] }; const last = pend.pts[pend.pts.length - 1]; if (last && Math.hypot(last[0] - g[0], last[1] - g[1]) < 1.2) { endRoad(); return true; } pend.pts.push(g); rebuild(); panel(); X.hint('Touchez le point suivant — « Terminer » pour finir'); return true; }
    if (id === 'select') { let best = null, bd = 1e9; s.objs.forEach(o => { const p = pose(o, PL.t), d = Math.hypot(p.x - g[0], p.z - g[1]), r = Math.max(1.8, (BY[o.k] ? BY[o.k].r : 1) * (o.s || 1) + .8); if (d < r && d < bd) { bd = d; best = o; } }); select(best); return true; }
    if (id === 'erase') { let best = null, bd = 1e9; s.objs.forEach(o => { const d = Math.hypot(o.x - g[0], o.z - g[1]); if (d < 3 && d < bd) { bd = d; best = o; } }); if (best) { X.push(); s.objs.splice(s.objs.indexOf(best), 1); if (sel === best) sel = null; rebuild(); panel(); } else { for (let i = (s.waters || []).length - 1; i >= 0; i--) { if (inPoly(g, s.waters[i].pts)) { X.push(); s.waters.splice(i, 1); rebuild(); return true; } } for (let i = s.roads.length - 1; i >= 0; i--) { const r = s.roads[i], w = (RD[r.type] || RD.rue2).w / 2; if (r.pts.some((p, k) => k < r.pts.length - 1 && distSeg(g, p, r.pts[k + 1]) < w)) { X.push(); s.roads.splice(i, 1); rebuild(); break; } } } return true; }
    if (BY[id]) { X.push(); const o = { id: uid++, k: id, x: g[0], z: g[1], a: ang, s: 1 }; if (id === 'impact') o.at = 0; s.objs.push(o); sel = o; rebuild(); panel(); return true; }
    return true;
  }
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
  const prevTap = SX.onTap; SX.onTap = e => { if (onTap(e)) return true; return prevTap ? prevTap(e) : false; };
  function endRoad() { if (pend && pend.water) { if (pend.pts.length > 2) { X.push(); (site().waters || (site().waters = [])).push({ type: pend.type, pts: pend.pts.slice() }); } } else if (pend && pend.pts.length > 1) { X.push(); site().roads.push({ type: pend.type, pts: pend.pts.slice() }); } pend = null; rebuild(); panel(); }
  function select(o) {
    sel = o; if (grp) { if (ring) grp.remove(ring); ring = null; if (o) { ring = new T.Mesh(new T.TorusGeometry(Math.max(1.2, (BY[o.k] ? BY[o.k].r : 1) * (o.s || 1)), .08, 8, 30), new T.MeshBasicMaterial({ color: 0x00e5ff })); ring.rotation.x = PI / 2; grp.add(ring); } } poseAll(); panel();
  }
  addEventListener('pointermove', e => { if (pend && pend.pts.length && SXD.on) { const g = ground(e); if (g) { aim = g; /* aperçu léger */ } } }, true);

  // ───────── Panneaux ─────────
  function el(id, css) { let d = document.getElementById(id); if (!d) { d = document.createElement('div'); d.id = id; d.style.cssText = css; (document.getElementById('s5') || document.body).appendChild(d); } return d; }
  const btnCss = 'class="s5btn" style="min-width:44px;height:42px;padding:0 10px;font-size:14px"';
  function panel() {
    const root = document.getElementById('s5'); if (!root) return;
    const h = getComputedStyle(root).getPropertyValue('--s5h') || '176px';
    let d = el('s5se', 'position:absolute;left:50%;transform:translateX(-50%);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:92vw;pointer-events:auto;bottom:calc(' + h + ' + 66px)');
    d.style.bottom = 'calc(' + h + ' + 66px)'; d.innerHTML = ''; if (!SXD.on) { d.remove(); return; }
    const add = (t, fn, title) => { const b = document.createElement('button'); b.className = 's5btn'; b.style.cssText = 'min-width:44px;height:42px;padding:0 10px;font-size:14px'; b.innerHTML = t; b.title = title || ''; b.onclick = fn; d.appendChild(b); return b; };
    if (pend && pend.pts.length) { add(pend.water ? '✔ Terminer le plan d’eau' : '✔ Terminer la route', endRoad); add('↶ Point', () => { pend.pts.pop(); rebuild(); panel(); }); add('✕', () => { pend = null; rebuild(); panel(); }); return; }
    if (!sel) { if (isSite() && X.tool !== 'site:select' && !X.tool.startsWith('site:road')) { add('⟲ 15°', () => { ang -= PI / 12; X.hint('Orientation ' + Math.round(-ang * 180 / PI) + '°'); }, 'Orienter le prochain objet'); add('⟳ 15°', () => { ang += PI / 12; X.hint('Orientation ' + Math.round(-ang * 180 / PI) + '°'); }); } return; }
    const o = sel, isV = VEH.has(o.k);
    add('⟲', () => { X.push(); o.a = (o.a || 0) - PI / 12; if (o.p) o.p.a = (o.p.a != null ? o.p.a : o.a) - PI / 12; rebuild(); select(o); }, 'Pivoter à gauche');
    add('⟳', () => { X.push(); o.a = (o.a || 0) + PI / 12; if (o.p) o.p.a = (o.p.a != null ? o.p.a : o.a) + PI / 12; rebuild(); select(o); }, 'Pivoter à droite');
    add('➖', () => { X.push(); o.s = Math.max(.3, (o.s || 1) - .15); rebuild(); select(o); }); add('➕', () => { X.push(); o.s = Math.min(4, (o.s || 1) + .15); rebuild(); select(o); });
    add('✥ Déplacer', () => { mv = o; X.hint('Touchez le nouvel emplacement'); });
    if (isV) {
      add('🎯 Trajectoire', () => { if (!o.p) o.p = { x: o.x, z: o.z, v: 40, d: 0 }; o.p._dest = 1; mv = o; X.hint('Touchez le point d’arrivée du véhicule'); });
      if (o.p) { add('Vitesse ' + o.p.v + ' km/h', () => { const v = prompt('Vitesse (km/h)', o.p.v); if (v != null && +v > 0) { X.push(); o.p.v = +v; rebuild(); select(o); } }); add('Départ ' + (o.p.d || 0) + ' s', () => { const v = prompt('Retard au départ (s)', o.p.d || 0); if (v != null && +v >= 0) { X.push(); o.p.d = +v; rebuild(); select(o); } }); add('✕ Trajet', () => { X.push(); delete o.p; rebuild(); select(o); }); }
      add(o.roll ? '↩ Redresser' : '⤵ Renverser', () => { X.push(); o.roll = o.roll ? 0 : 1; rebuild(); select(o); });
    }
    if (o.k === 'impact') add('Instant ' + (o.at || 0) + ' s', () => { const v = prompt('Instant du choc (s)', o.at || 0); if (v != null && +v >= 0) { X.push(); o.at = +v; rebuild(); select(o); } });
    if (o.k !== 'flamme' && o.k !== 'fumee') add(o.fire ? '🔥 Éteindre' : '🔥 Mettre en feu', () => { X.push(); if (o.fire) delete o.fire; else { const v = prompt('Le feu démarre à (s)', PL.t || 0); o.fire = { at: v == null ? 0 : +v || 0 }; } rebuild(); select(o); });
    add('🗑', () => { X.push(); site().objs.splice(site().objs.indexOf(o), 1); sel = null; rebuild(); panel(); }, 'Supprimer'); add('✓', () => select(null));
  }
  function bar() {
    const root = document.getElementById('s5'); if (!root) return; let d = document.getElementById('s5tl');
    const show = SXD.on && vis && (site().objs.some(o => o.p || o.fire || o.k === 'impact')); if (!show) { if (d) d.remove(); return; }
    const h = getComputedStyle(root).getPropertyValue('--s5h') || '176px';
    if (!d) { d = document.createElement('div'); d.id = 's5tl'; d.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;background:rgba(8,16,36,.94);border:1px solid #1d3a6e;border-radius:16px;padding:6px 12px;pointer-events:auto;width:min(560px,90vw)'; root.appendChild(d); }
    d.style.bottom = 'calc(' + h + ' + 10px)';
    d.innerHTML = `<button class="s5btn" id="tlp" style="min-width:44px;height:40px">${PL.playing ? '⏸' : '▶'}</button><button class="s5btn" id="tlr" style="min-width:40px;height:40px" title="Début">⏮</button><input id="tls" type="range" min="0" max="${PL.T * 10}" value="${Math.round(PL.t * 10)}" style="flex:1"><span id="tlt" style="min-width:74px;text-align:right;font:600 13px system-ui">${PL.t.toFixed(1)} / ${PL.T} s</span>`;
    $('tlp').onclick = () => { if (PL.t >= PL.T) PL.t = 0; PL.playing = !PL.playing; bar(); }; $('tlr').onclick = () => { PL.t = 0; PL.playing = false; poseAll(); bar(); };
    $('tls').oninput = e => { PL.playing = false; PL.t = +e.target.value / 10; poseAll(); const t = $('tlt'); if (t) t.textContent = PL.t.toFixed(1) + ' / ' + PL.T + ' s'; };
  }
  function slider() { const s = $('tls'), t = $('tlt'); if (s) s.value = Math.round(PL.t * 10); if (t) t.textContent = PL.t.toFixed(1) + ' / ' + PL.T + ' s'; }

  // ───────── Scènes prêtes à l’emploi ─────────
  function ext() { return [SX.W * SX.CS / 2, SX.H * SX.CS / 2]; }
  const CUSTOM = {}, CT = [['carrefour', 'Accident de carrefour', 'Voiture, 4×4, moto, incendie, secours en route'], ['ecole', 'École et rue', 'Passage piéton, écoliers, ralentisseurs, minibus'], ['quartier', 'Quartier de maisons', 'Rue, maisons, boutique, borne d’incendie'], ['citerne', 'Camion-citerne renversé', 'Fuite, flammes, station-service, périmètre']];
  function addScene(id, title, sub, fn) { CUSTOM[id] = fn; CT.push([id, title, sub]); }
  function scene(name) {
    X.push(); const s = site(), [hw, hh] = ext(), z0 = hh + 11, o = (k, x, z, a, extra) => s.objs.push(Object.assign({ id: uid++, k, x, z, a: a || 0, s: 1 }, extra || {}));
    const road = (type, pts) => s.roads.push({ type, pts });
    road('rue2', [[-hw - 60, z0], [hw + 80, z0]]); road('trottoir', [[-hw - 60, z0 - 5.2], [hw + 80, z0 - 5.2]]); road('trottoir', [[-hw - 60, z0 + 5.2], [hw + 80, z0 + 5.2]]);
    for (let x = -hw - 20; x < hw + 60; x += 22) { o('lampadaire', x, z0 - 6.4, PI); o('arbre', x + 8, z0 - 8.5); }
    if (name === 'carrefour') {
      const cx = hw + 24; road('rue2', [[cx, z0 - 55], [cx, z0 + 55]]); o('feu', cx - 5, z0 - 5.5, 0); o('feu', cx + 5, z0 + 5.5, PI); o('passage', cx - 6.5, z0, 0); o('passage', cx + 6.5, z0, 0); o('stop', cx + 4.2, z0 - 20, 0);
      o('voiture', cx - 22, z0 + 1.8, 0, { p: { x: cx - 1, z: z0 + 1.8, v: 55, d: 0 }, s: 1 }); o('suv', cx + 1.8, z0 - 26, -PI / 2, { p: { x: cx + 1.8, z: z0 - 1.4, v: 40, d: 1.2 } });
      o('impact', cx, z0 + .2, 0, { at: 3.1 }); o('freinage', cx - 8, z0 + 1.8, 0); o('debris', cx + 1, z0 + 1, 0); o('moto', cx + 14, z0 - 1.8, PI, { p: { x: cx + 6, z: z0 - 1.8, v: 30, d: 3.4 } });
      s.objs.find(q => q.k === 'suv').fire = { at: 5 }; o('pompier', cx + 55, z0 + 1.8, PI, { p: { x: cx + 14, z: z0 + 1.8, v: 45, d: 8 } }); o('ambulance', cx + 62, z0 - 1.8, PI, { p: { x: cx + 18, z: z0 - 1.8, v: 45, d: 9 } });
    } else if (name === 'ecole') {
      o('ecole', hw + 40, z0 - 24, 0); o('panneauecole', hw + 14, z0 - 6.4, 0); o('passage', hw + 30, z0, 0); o('dosdane', hw + 24, z0, 0); o('dosdane', hw + 36, z0, 0); for (let i = 0; i < 6; i++) o(i % 2 ? 'ecolier' : 'enfant', hw + 28 + i * .9, z0 - 7 + (i % 3) * .6, i); o('gbaka', hw + 8, z0 + 1.8, 0, { p: { x: hw + 60, z: z0 + 1.8, v: 30, d: 0 } }); o('abribus', hw + 6, z0 - 8.4, 0); o('mur', hw + 40, z0 - 12, 0);
    } else if (name === 'quartier') {
      for (let i = 0; i < 4; i++) { o('maison', hw + 14 + i * 14, z0 - 18, 0); o('arbre', hw + 9 + i * 14, z0 - 10); o('palmier', hw + 19 + i * 14, z0 - 9.5); } o('villa', hw + 20, z0 + 22, PI); o('boutique', hw + 52, z0 + 16, PI); o('borne', hw + 30, z0 - 7); o('poteau', hw + 26, z0 - 6.8); o('voiture', hw + 10, z0 + 1.8, 0); o('taxi', hw + 36, z0 - 1.8, PI);
    } else if (CUSTOM[name]) { CUSTOM[name](o, road, s, hw, hh, z0);
    } else if (name === 'citerne') {
      const cx = hw + 20; o('citerne', cx, z0 + 1.8, 0, { roll: 1, a: .15, fire: { at: 1 } }); o('station', hw + 40, z0 - 20, 0); o('voiture', cx - 12, z0 - 1.8, PI, { p: { x: cx - 5, z: z0 - 1.8, v: 60, d: 0 } }); o('impact', cx - 3, z0 + 1, 0, { at: 1 }); o('flamme', cx + 1, z0 + 1.8, 0, {}); o('ruban', cx - 14, z0 + 5, 0); o('pompier', cx + 50, z0 + 1.8, PI, { p: { x: cx + 12, z: z0 + 1.8, v: 40, d: 6 } }); o('borne', cx + 10, z0 - 6.5);
    }
    sel = null; rebuild(); bar(); panel(); SX.rd = Math.max(SX.rd, 70); X.hint('Scène « ' + name + ' » créée — rejouez le scénario avec ▶');
  }
  function scenes() {
    const m = document.createElement('div'); m.id = 's5new'; m.innerHTML = `<div class="s5card" style="max-height:92vh;overflow:auto"><button class="s5x" id="nx">✕</button><h2>Scènes de site</h2><div class="s5tp">${CT.map(([i, t, d]) => `<button data-s="${i}">${t}<small>${d}</small></button>`).join('')}</div><p class="s5n">Les objets sont posés autour du bâtiment du studio ; vous pouvez ensuite les déplacer, les pivoter ou changer les vitesses.</p></div>`;
    document.body.appendChild(m); m.onclick = e => { if (e.target === m) m.remove(); }; m.querySelector('#nx').onclick = () => m.remove();
    m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { m.remove(); if (!SXR.real) SXR.setReal(true); scene(b.dataset.s); });
  }

  // ───────── Fiche de reconstitution ─────────
  function fiche() {
    const m = document.createElement('div'); m.id = 's5new'; const d = new Date().toISOString().slice(0, 10), s = site();
    m.innerHTML = `<div class="s5card" style="max-height:92vh;overflow:auto"><button class="s5x" id="nx">✕</button><h2>Fiche de reconstitution</h2>
    ${[['ft', 'Titre', 'Accident de la circulation'], ['fl', 'Lieu', ''], ['fd', 'Date', d]].map(([i, n, v]) => `<label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0;gap:10px">${n}<input id="${i}" value="${v}" style="flex:1;max-width:330px;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e"></label>`).join('')}
    <label style="display:block;margin:6px 0">Circonstances et observations<textarea id="fn" rows="4" style="width:100%;padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e">${(s.notes || '').replace(/</g, '&lt;')}</textarea></label>
    <p class="s5n">La fiche reprend la vue actuelle, la liste des éléments, les vitesses et instants du scénario. Elle sert de support de débriefing ou de plan d’opération interne ; elle reste une reconstitution indicative.</p><div class="s5a"><button id="fo">Exporter la fiche</button></div></div>`;
    document.body.appendChild(m); m.onclick = e => { if (e.target === m) m.remove(); }; m.querySelector('#nx').onclick = () => m.remove();
    m.querySelector('#fo').onclick = () => {
      s.notes = m.querySelector('#fn').value; SX.R.render(SX.S, SX.cam); const img = SX.R.domElement.toDataURL('image/jpeg', .85), esc = SX.esc;
      const rows = s.objs.filter(o => BY[o.k]).map(o => `<tr><td>${esc(BY[o.k].n)}</td><td>${o.x.toFixed(1)} ; ${o.z.toFixed(1)}${window.SXG && SXG.ll(o.x, o.z) ? '<br>GPS ' + SXG.ll(o.x, o.z) : ''}</td><td>${o.p ? o.p.v + ' km/h' : '—'}</td><td>${o.p ? (o.p.d || 0) + ' s' : '—'}</td><td>${o.k === 'impact' ? (o.at || 0) + ' s' : o.fire ? 'feu à ' + (o.fire.at || 0) + ' s' : o.roll ? 'renversé' : ''}</td></tr>`).join('');
      const h = `<!doctype html><meta charset="utf-8"><title>${esc(m.querySelector('#ft').value)}</title><body style="font:14px system-ui;max-width:860px;margin:24px auto;padding:0 16px;color:#111"><h1 style="margin:0">${esc(m.querySelector('#ft').value)}</h1><p>${esc(m.querySelector('#fl').value)} · ${esc(m.querySelector('#fd').value)} · Sentinelle 5D</p><img src="${img}" style="width:100%;border-radius:8px"><h2>Circonstances</h2><p style="white-space:pre-wrap">${esc(s.notes)}</p><h2>Éléments</h2><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th>Élément</th><th>Position (m)</th><th>Vitesse</th><th>Départ</th><th>Événement</th></tr>${rows}</table><p style="color:#666;font-size:12px">Reconstitution indicative réalisée avec Sentinelle 5D. Elle ne remplace ni une expertise ni un procès-verbal.</p></body>`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([h], { type: 'text/html' })); a.download = 'fiche-reconstitution-sentinelle-5d.html'; a.click(); m.remove();
    };
  }

  // ───────── Intégration au studio ─────────
  function setVis(v) { vis = v; HK.vis.forEach(f => f(v)); if (!v) { SXPAN.x = 0; SXPAN.z = 0; } if (grp) grp.visible = v; if (!v) { sel = null; pend = null; } rebuild(); bar(); panel(); }
  function tools(cat) { const c = CAT.find(x => x[0] === cat) || CAT[0]; const a = c[1].map(([id, n, ic]) => ({ id: 'site:' + id, n, ic })); if (cat === 'Routes' || cat === 'Eau') a.push({ id: 'site:erase', n: 'Gomme', ic: '🧽' }); return [{ id: 'site:select', n: 'Sélection', ic: '👆' }].concat(a); }
  function onTool(t) { for (const f of (HK.tool || [])) { if (f(t)) return; } if (!(window.SXR && SXR.real)) SXR.setReal(true); sel = null; pend = null; mv = null; rebuild(); panel(); bar(); }
  function register(cat, id, n, ic, r, fn, veh) { B[id] = fn; BY[id] = { id, n, ic, r, cat }; if (veh) VEH.add(id); let c = CAT.find(x => x[0] === cat); if (!c) { c = [cat, []]; CAT.splice(Math.max(0, CAT.length - 1), 0, c); } c[1].push([id, n, ic, r]); }
  window.SXPAN = window.SXPAN || { x: 0, z: 0 };
  function focus(mode) {
    const s = site(); let pts = [];
    if (mode === 'sel' && sel) pts = [[sel.x, sel.z]]; else if (mode === 'scene') { const im = s.objs.find(o => o.k === 'impact'); pts = im ? [[im.x, im.z]] : s.objs.map(o => [o.x, o.z]); }
    if (!pts.length) { SXPAN.x = 0; SXPAN.z = 0; return; }
    SXPAN.x = pts.reduce((a, p) => a + p[0], 0) / pts.length; SXPAN.z = pts.reduce((a, p) => a + p[1], 0) / pts.length; if (mode === 'scene') SX.rd = 40;
  }
  return { register, addScene, HK, H: { T, bx, cy, sp, roof, car, person, wheel, mat, waterMat, std: mat }, get group() { return grp; }, site, get vis() { return vis; }, rebuild, select, focus, tools, get cats() { return CAT.map(c => c[0]); }, onTool, rebuild, setVis, panel, bar, scenes, fiche, scene, onSelectClear: () => select(null), BY, CAT, PL, get active() { return vis; } };
})();
