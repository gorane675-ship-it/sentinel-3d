/* SENTINELLE 5D — Studio de conception (pièces, bâtiment, intérieur, extérieur) + test de résistance.
   Les données propres au studio (meubles, fenêtres, portes coupe-feu) sont dans D ; les murs, portes,
   piliers et escaliers restent dans la grille G du moteur. */
window.SXD = (() => {
  const T = SX.T, $ = SX.$;
  const NF = SX.NF;
  let on = false, mode3 = true, cur = 0, tool = null, toolArg = null, rot = 0, hist = [], redo = [];
  let D = blank(), selItem = null, ghostM = null, drag = null, hover = null, allFloors = false;
  const FG = [];                      // groupes de meubles par étage
  function blank() { return { v: 1, fur: [], win: [], door: {} }; }
  const key = (f, x, y) => f + ',' + x + ',' + y;

  // ───────────────────────── Catalogue ─────────────────────────
  // dimensions en mètres (largeur x, profondeur z), mj = charge calorifique de l'objet (MJ), m = pièces 3D
  const B = (w, h, d, x, y, z, c) => ({ t: 'b', w, h, d, x, y, z, c });
  const C = (r, h, x, y, z, c) => ({ t: 'c', r, h, x, y, z, c });
  const CAT = [
    // Salon
    { id: 'canape', n: 'Canapé', cat: 'Salon', ic: '🛋️', w: 2, d: .9, mj: 2600, m: [B(2, .4, .9, 0, .1, 0, 0x6d7f99), B(2, .45, .22, 0, .4, -.34, 0x5c6c85), B(.22, .3, .9, -.89, .4, 0, 0x5c6c85), B(.22, .3, .9, .89, .4, 0, 0x5c6c85)] },
    { id: 'fauteuil', n: 'Fauteuil', cat: 'Salon', ic: '💺', w: .9, d: .9, mj: 900, m: [B(.9, .4, .9, 0, .1, 0, 0x8a6f5a), B(.9, .45, .2, 0, .4, -.35, 0x76604e)] },
    { id: 'tablebasse', n: 'Table basse', cat: 'Salon', ic: '🪵', w: 1, d: .6, mj: 220, m: [B(1, .05, .6, 0, .4, 0, 0xb08968), B(.06, .4, .06, -.44, 0, -.24, 0x7a5a3e), B(.06, .4, .06, .44, 0, -.24, 0x7a5a3e), B(.06, .4, .06, -.44, 0, .24, 0x7a5a3e), B(.06, .4, .06, .44, 0, .24, 0x7a5a3e)] },
    { id: 'tv', n: 'Meuble TV', cat: 'Salon', ic: '📺', w: 1.6, d: .45, mj: 700, m: [B(1.6, .45, .45, 0, 0, 0, 0x4e4034), B(1.0, .6, .06, 0, .6, 0, 0x111418)] },
    { id: 'biblio', n: 'Bibliothèque', cat: 'Salon', ic: '📚', w: 1.2, d: .35, mj: 1300, m: [B(1.2, 2, .35, 0, 0, 0, 0x8b6a4a), B(1.1, .3, .3, 0, .3, .02, 0xb23a3a), B(1.1, .3, .3, 0, .9, .02, 0x3a6ab2), B(1.1, .3, .3, 0, 1.5, .02, 0xd0b24a)] },
    // Chambre
    { id: 'lit', n: 'Lit double', cat: 'Chambre', ic: '🛏️', w: 1.6, d: 2, mj: 2800, m: [B(1.6, .3, 2, 0, 0, 0, 0x7a5a3e), B(1.5, .2, 1.9, 0, .3, .02, 0xe8e2d6), B(1.6, .8, .08, 0, 0, -.96, 0x6a4c33)] },
    { id: 'armoire', n: 'Armoire', cat: 'Chambre', ic: '🚪', w: 1.2, d: .6, mj: 1900, m: [B(1.2, 2.1, .6, 0, 0, 0, 0xa07b58)] },
    { id: 'chevet', n: 'Table de chevet', cat: 'Chambre', ic: '🛋', w: .45, d: .4, mj: 160, m: [B(.45, .5, .4, 0, 0, 0, 0x8b6a4a)] },
    { id: 'commode', n: 'Commode', cat: 'Chambre', ic: '🗄️', w: 1, d: .5, mj: 750, m: [B(1, .85, .5, 0, 0, 0, 0x9a7857)] },
    // Cuisine
    { id: 'cuisiniere', n: 'Cuisinière gaz', cat: 'Cuisine', ic: '🍳', w: .6, d: .6, mj: 450, gaz: 1, m: [B(.6, .9, .6, 0, 0, 0, 0xe4e7ea), B(.5, .02, .5, 0, .9, 0, 0x22262b)] },
    { id: 'frigo', n: 'Réfrigérateur', cat: 'Cuisine', ic: '🧊', w: .7, d: .7, mj: 350, m: [B(.7, 1.8, .7, 0, 0, 0, 0xdfe6ec)] },
    { id: 'plan', n: 'Plan de travail', cat: 'Cuisine', ic: '🍽️', w: 1.6, d: .6, mj: 520, m: [B(1.6, .9, .6, 0, 0, 0, 0xc8b79a), B(1.6, .04, .62, 0, .9, 0, 0x555b61)] },
    { id: 'evier', n: 'Évier', cat: 'Cuisine', ic: '🚰', w: .8, d: .6, mj: 80, m: [B(.8, .85, .6, 0, 0, 0, 0xd8dde1), B(.5, .03, .4, 0, .85, 0, 0x8f9aa3)] },
    { id: 'table', n: 'Table à manger', cat: 'Cuisine', ic: '🍴', w: 1.4, d: .8, mj: 420, m: [B(1.4, .05, .8, 0, .72, 0, 0xb08968), B(.07, .72, .07, -.62, 0, -.32, 0x7a5a3e), B(.07, .72, .07, .62, 0, -.32, 0x7a5a3e), B(.07, .72, .07, -.62, 0, .32, 0x7a5a3e), B(.07, .72, .07, .62, 0, .32, 0x7a5a3e)] },
    { id: 'chaise', n: 'Chaise', cat: 'Cuisine', ic: '🪑', w: .45, d: .45, mj: 120, m: [B(.45, .04, .45, 0, .45, 0, 0xa07b58), B(.45, .45, .04, 0, .5, -.2, 0xa07b58), B(.04, .45, .04, -.2, 0, -.2, 0x7a5a3e), B(.04, .45, .04, .2, 0, -.2, 0x7a5a3e), B(.04, .45, .04, -.2, 0, .2, 0x7a5a3e), B(.04, .45, .04, .2, 0, .2, 0x7a5a3e)] },
    // Bureau
    { id: 'bureau', n: 'Bureau', cat: 'Bureau', ic: '🖥️', w: 1.4, d: .7, mj: 520, m: [B(1.4, .04, .7, 0, .72, 0, 0xc9b79a), B(.04, .72, .6, -.65, 0, 0, 0x777f87), B(.04, .72, .6, .65, 0, 0, 0x777f87), B(.5, .32, .04, 0, .76, -.15, 0x1a1d22), B(.4, .02, .15, 0, .76, .1, 0x2a2e33)] },
    { id: 'fauteuilb', n: 'Chaise de bureau', cat: 'Bureau', ic: '💺', w: .6, d: .6, mj: 160, m: [B(.5, .08, .5, 0, .45, 0, 0x2f3640), B(.5, .5, .06, 0, .55, -.22, 0x2f3640), C(.04, .45, 0, 0, 0, 0x555b61), B(.55, .04, .55, 0, .02, 0, 0x444a52)] },
    { id: 'etagere', n: 'Étagère à papiers', cat: 'Bureau', ic: '🗂️', w: 1, d: .4, mj: 3500, m: [B(1, 1.9, .4, 0, 0, 0, 0x8a949e), B(.9, .28, .34, 0, .25, .02, 0xe9e3d3), B(.9, .28, .34, 0, .75, .02, 0xd8d0bb), B(.9, .28, .34, 0, 1.25, .02, 0xe9e3d3)] },
    { id: 'archives', n: 'Armoire d’archives', cat: 'Bureau', ic: '🗃️', w: 1, d: .5, mj: 5200, m: [B(1, 1.8, .5, 0, 0, 0, 0x6f7a85), B(.9, .02, .02, 0, 1.2, .26, 0xd0d6db), B(.9, .02, .02, 0, .6, .26, 0xd0d6db)] },
    { id: 'imprimante', n: 'Imprimante', cat: 'Bureau', ic: '🖨️', w: .5, d: .4, mj: 220, m: [B(.5, .3, .4, 0, 0, 0, 0xcfd3d7)] },
    // Stockage
    { id: 'palette', n: 'Palette de cartons', cat: 'Stockage', ic: '📦', w: 1.2, d: .8, mj: 6500, m: [B(1.2, .14, .8, 0, 0, 0, 0x8d6e49), B(1.1, 1.1, .7, 0, .14, 0, 0xb98f5a)] },
    { id: 'rayonnage', n: 'Rayonnage', cat: 'Stockage', ic: '🏗️', w: 2, d: .6, mj: 5200, m: [B(2, 2.4, .6, 0, 0, 0, 0x4a6d9c), B(1.8, .5, .5, 0, .2, 0, 0xb98f5a), B(1.8, .5, .5, 0, 1.0, 0, 0xc89b63), B(1.8, .5, .5, 0, 1.8, 0, 0xb98f5a)] },
    { id: 'futs', n: 'Fûts de produits', cat: 'Stockage', ic: '🛢️', w: .6, d: .6, mj: 9500, chim: 1, m: [C(.28, .9, 0, 0, 0, 0xc1352c), C(.285, .04, 0, .45, 0, 0x7a1d17)] },
    { id: 'bouteille', n: 'Bouteille de gaz', cat: 'Stockage', ic: '🧯', w: .35, d: .35, mj: 1600, gaz: 1, m: [C(.15, .7, 0, 0, 0, 0x6aa84f), C(.06, .12, 0, .7, 0, 0x555b61)] },
    // Technique
    { id: 'tableau', n: 'Tableau électrique', cat: 'Technique', ic: '⚡', w: .6, d: .25, mj: 320, elec: 1, m: [B(.6, 1.2, .25, 0, .6, 0, 0xb9c0c7), B(.5, .9, .02, 0, .75, .13, 0x2a2e33)] },
    { id: 'groupe', n: 'Groupe électrogène', cat: 'Technique', ic: '🔌', w: 1.2, d: .6, mj: 2100, m: [B(1.2, .8, .6, 0, 0, 0, 0xe0a100), B(.3, .3, .3, .3, .8, 0, 0x555b61)] },
    { id: 'chaudiere', n: 'Chaudière', cat: 'Technique', ic: '🔥', w: .6, d: .6, mj: 600, gaz: 1, m: [B(.6, 1.0, .6, 0, 0, 0, 0xe9ecef), B(.4, .1, .02, 0, .8, .31, 0x2a2e33)] },
    { id: 'clim', n: 'Climatiseur', cat: 'Technique', ic: '❄️', w: .9, d: .25, mj: 150, m: [B(.9, .3, .25, 0, 2.1, 0, 0xf1f4f6)] },
    // Extérieur
    { id: 'arbre', n: 'Arbre', cat: 'Extérieur', ic: '🌳', w: 1.6, d: 1.6, mj: 1800, ext: 1, m: [C(.12, 1.6, 0, 0, 0, 0x6b4a2d), B(1.5, 1.5, 1.5, 0, 1.4, 0, 0x3f8f4a)] },
    { id: 'haie', n: 'Haie', cat: 'Extérieur', ic: '🌿', w: 3, d: .6, mj: 900, ext: 1, m: [B(3, 1.1, .6, 0, 0, 0, 0x3a7d44)] },
    { id: 'voiture', n: 'Voiture', cat: 'Extérieur', ic: '🚗', w: 4.4, d: 1.8, mj: 8000, ext: 1, m: [B(4.4, .6, 1.8, 0, .25, 0, 0x2f5f9e), B(2.3, .55, 1.6, -.2, .85, 0, 0x2b5489), B(.1, .3, .3, 2.1, .4, .6, 0xffe9a6), B(.1, .3, .3, 2.1, .4, -.6, 0xffe9a6), C(.32, .22, -1.4, 0, .85, 0x15181c), C(.32, .22, 1.4, 0, .85, 0x15181c), C(.32, .22, -1.4, 0, -.85, 0x15181c), C(.32, .22, 1.4, 0, -.85, 0x15181c)] },
    { id: 'cloture', n: 'Clôture', cat: 'Extérieur', ic: '🚧', w: 3, d: .15, mj: 0, ext: 1, m: [B(3, 1.2, .06, 0, 0, 0, 0x9aa6b2)] },
    { id: 'banc', n: 'Banc', cat: 'Extérieur', ic: '🪑', w: 1.5, d: .5, mj: 160, ext: 1, m: [B(1.5, .06, .45, 0, .45, 0, 0xb08968), B(1.5, .4, .06, 0, .5, -.22, 0xb08968)] },
    { id: 'citerne', n: 'Citerne de gaz', cat: 'Extérieur', ic: '⛽', w: 2.4, d: 1.2, mj: 30000, gaz: 1, ext: 1, m: [C(.6, 2.2, 0, .0, 0, 0xdfe3e6)] },
  ];
  // Matériel de sécurité et occupants : gérés par le moteur existant
  const SAFE = [
    { id: 'eq:ext', n: 'Extincteur', ic: '🧯' }, { id: 'eq:hyd', n: 'Hydrant', ic: '🚒' }, { id: 'eq:sec', n: 'Secours', ic: '⛑️' },
    { id: 'eq:col', n: 'Colonne sèche', ic: '🔧' }, { id: 'eq:eau', n: 'Point d’eau', ic: '💧' }, { id: 'eq:bra', n: 'Bras de grue', ic: '🏗' },
    { id: 'pp:emp', n: 'Employé', ic: '🧍' }, { id: 'pp:vic', n: 'Victime', ic: '🛌' }, { id: 'pp:pomp', n: 'Sapeur-pompier', ic: '🧑‍🚒' },
  ];
  const byId = Object.fromEntries(CAT.map(c => [c.id, c]));

  // ───────────────────────── Maillage ─────────────────────────
  const mats = {};
  const mat = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
  function build(it) {
    const g = new T.Group();
    it.m.forEach(p => {
      const m = p.t === 'b' ? new T.Mesh(new T.BoxGeometry(p.w, p.h, p.d), mat(p.c)) : new T.Mesh(new T.CylinderGeometry(p.r, p.r, p.h, 14), mat(p.c));
      m.position.set(p.x, p.y + p.h / 2, p.z); g.add(m);
    });
    return g;
  }
  const dims = (it, r) => { const cs = SX.CS, a = Math.max(1, Math.round(it.w / cs)), b = Math.max(1, Math.round(it.d / cs)); return r % 2 ? [b, a] : [a, b]; };
  const cellsOf = o => { const it = byId[o.k], [a, b] = dims(it, o.r), out = []; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) out.push([o.x + i, o.y + j]); return out; };
  function place3(o) {
    const it = byId[o.k], [a, b] = dims(it, o.r), g = build(it);
    g.rotation.y = -(o.r || 0) * Math.PI / 2;
    const cx = (o.x + a / 2 - SX.W / 2) * SX.CS, cz = (o.y + b / 2 - SX.H / 2) * SX.CS;
    g.position.set(cx, .02, cz); g.userData.o = o; return g;
  }
  function refresh() {
    for (let f = 0; f < NF; f++) {
      const fl = SX.FL[f]; if (!fl) continue;
      if (FG[f] && FG[f].parent) FG[f].parent.remove(FG[f]);
      const g = new T.Group(); FG[f] = g; fl.add(g);
      D.fur.filter(o => o.f === f).forEach(o => g.add(place3(o)));
      D.win.filter(w => w.f === f).forEach(w => g.add(winMesh(w)));
      // portes coupe-feu : bandeau coloré
      Object.keys(D.door).forEach(k => { const [ff, x, y] = k.split(',').map(Number); if (ff !== f || !D.door[k]) return;
        const m = new T.Mesh(new T.BoxGeometry(SX.CS * 1.02, .12, SX.CS * 1.02), new T.MeshBasicMaterial({ color: D.door[k] >= 90 ? 0xff1744 : D.door[k] >= 60 ? 0xff6d00 : 0xffd600 }));
        m.position.set((x - SX.W / 2 + .5) * SX.CS, 2.4, (y - SX.H / 2 + .5) * SX.CS); g.add(m); });
    }
    applyVis();
    if (window.SXR) try { SXR.afterRefresh(); } catch (e) { console.error(e); }
  }
  function winMesh(w) {
    const cs = SX.CS, G = SX.G[w.f], lr = G[w.y][w.x - 1] === 1 && G[w.y][w.x + 1] === 1;
    const m = new T.Mesh(lr ? new T.BoxGeometry(cs * 1.02, 1.1, .14) : new T.BoxGeometry(.14, 1.1, cs * 1.02), new T.MeshBasicMaterial({ color: 0x66d0ff, transparent: true, opacity: .55 }));
    m.position.set((w.x - SX.W / 2 + .5) * cs, 1.55, (w.y - SX.H / 2 + .5) * cs); return m;
  }

  // ───────────────────────── Historique ─────────────────────────
  const snapState = () => JSON.stringify({ W: SX.W, H: SX.H, CS: SX.CS, mats: SX.mats, G: SX.G, D, eq: SX.eq, pp: SX.pp.map(o => ({ k: o.k, c: o.c0 })) });
  function push() { D.done = false; hist.push(snapState()); if (hist.length > 60) hist.shift(); redo = []; ui(); }
  function restore(s) {
    const o = JSON.parse(s);
    if (o.W !== SX.W || o.H !== SX.H || o.CS !== SX.CS) SX.newB(o.W, o.H, o.CS);
    for (let f = 0; f < NF; f++) for (let y = 0; y < SX.H; y++) for (let x = 0; x < SX.W; x++) SX.G[f][y][x] = o.G[f][y][x];
    o.mats.forEach((m, i) => SX.mats[i] = m);
    D = o.D; SX.eq = o.eq; SX.pp = o.pp.map(p => SX.mkP(p.k, p.c)); SX.rebuildAll();
  }
  const undo = () => { if (!hist.length) return; redo.push(snapState()); restore(hist.pop()); ui(); };
  const redoF = () => { if (!redo.length) return; hist.push(snapState()); restore(redo.pop()); ui(); };

  // ───────────────────────── Modifications ─────────────────────────
  const inb = (x, y) => x >= 0 && y >= 0 && x < SX.W && y < SX.H;
  function clearCell(f, x, y) {
    D.fur = D.fur.filter(o => !(o.f === f && cellsOf(o).some(c => c[0] === x && c[1] === y)));
    D.win = D.win.filter(w => !(w.f === f && w.x === x && w.y === y)); delete D.door[key(f, x, y)];
  }
  function setWall(f, x, y) { if (!inb(x, y)) return; if (SX.G[f][y][x] === 2) return; clearCell(f, x, y); SX.G[f][y][x] = 1; }
  function rectWalls(f, x0, y0, x1, y1) {
    const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1);
    for (let x = a; x <= b; x++) { setWall(f, x, c); setWall(f, x, d); }
    for (let y = c; y <= d; y++) { setWall(f, a, y); setWall(f, b, y); }
  }
  function lineWalls(f, x0, y0, x1, y1) { if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) { const a = Math.min(x0, x1), b = Math.max(x0, x1); for (let x = a; x <= b; x++) setWall(f, x, y0); } else { const a = Math.min(y0, y1), b = Math.max(y0, y1); for (let y = a; y <= b; y++) setWall(f, x0, y); } }
  function eraseRect(f, x0, y0, x1, y1) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) if (inb(x, y)) { clearCell(f, x, y); SX.G[f][y][x] = 0; } }
  function fits(it, x, y, r, f) {
    const o = { k: it.id, x, y, r, f };
    return cellsOf(o).every(([a, b]) => inb(a, b) && (SX.G[f][b][a] === 0)) &&
      !D.fur.some(q => q.f === f && cellsOf(q).some(c => cellsOf(o).some(d => d[0] === c[0] && d[1] === c[1])));
  }
  function stamp(f, x, y) {
    const G = SX.G;
    if (tool === 'door') { if (G[f][y][x] === 1 || G[f][y][x] === 2) { push(); clearCell(f, x, y); G[f][y][x] = 2; if (toolArg) D.door[key(f, x, y)] = toolArg; SX.rebuildAll(); } else hint('Touchez un mur pour y placer la porte.'); return; }
    if (tool === 'window') { if (G[f][y][x] === 1) { push(); if (!D.win.some(w => w.f === f && w.x === x && w.y === y)) D.win.push({ f, x, y }); refresh(); calc(); } else hint('Touchez un mur pour y placer la fenêtre.'); return; }
    if (tool === 'stairs') { if (f >= NF - 1) { hint('Pas d’étage au-dessus.'); return; } if (G[f][y][x] === 1) return; push(); for (let dx = 0; dx < 2; dx++) if (inb(x + dx, y)) { clearCell(f, x + dx, y); clearCell(f + 1, x + dx, y); G[f][y][x + dx] = 3; G[f + 1][y][x + dx] = 3; } SX.rebuildAll(); return; }
    if (tool === 'pillar') { push(); clearCell(f, x, y); G[f][y][x] = 4; SX.rebuildAll(); return; }
    if (tool && tool.startsWith('item:')) {
      const it = byId[tool.slice(5)]; if (!fits(it, x, y, rot, f)) { hint('Emplacement occupé ou hors pièce.'); return; }
      push(); D.fur.push({ k: it.id, x, y, r: rot, f }); refresh(); calc(); return;
    }
    if (tool && tool.startsWith('eq:')) { if (G[f][y][x] !== 0 && G[f][y][x] !== 2) return; push(); SX.eq.push({ k: tool.slice(3), i: SX.id(f, x, y), q: 1000 }); SX.drawEq(); return; }
    if (tool && tool.startsWith('pp:')) { if (G[f][y][x] === 1 || G[f][y][x] === 4) return; push(); SX.pp.push(SX.mkP(tool.slice(3), SX.id(f, x, y))); SX.rsim(); SX.upd(); return; }
    if (tool === 'select' || !tool) {
      let found = D.fur.find(o => o.f === f && cellsOf(o).some(c => c[0] === x && c[1] === y));
      selItem = found || null; ui(); return;
    }
  }
  const calc = () => { SX.calcFire(); SX.rsim(); SX.upd(); };

  // ───────────────────────── Visibilité 2D / 3D ─────────────────────────
  function applyVis() {
    for (let f = 0; f < NF; f++) if (SX.FL[f]) SX.FL[f].visible = !on || allFloors ? true : mode3 ? f <= cur : f === cur;
    if (on) { SX.setGhost(true); }
  }
  function setMode(m3) {
    mode3 = m3; if (!on) return;
    const ex = SX.$('ex'); if (ex) { if (!m3) { ex.dataset.old = ex.value; ex.value = 0; } else if (ex.dataset.old !== undefined) { ex.value = ex.dataset.old; } SX.layout(); }
    if (m3) { SX.ph = 0.95; SX.th = 0.7; SX.rd = Math.max(SX.rd, Math.hypot(SX.W, SX.H) * SX.CS * .9); }
    applyVis(); ui();
  }
  function setFloor(f) { cur = f; applyVis(); ui(); }

  // ───────────────────────── Pointeur ─────────────────────────
  const cv = SX.$('c');
  const DRAG = () => on && (tool === 'room' || tool === 'wall' || tool === 'erase');
  function cellOf(e) { const c = SX.cellAt(e); return c && c[0] === cur ? c : null; }
  function marker(c, e) {
    if (!ghostM) { ghostM = new T.Group(); SX.S.add(ghostM); }
    while (ghostM.children.length) ghostM.remove(ghostM.children[0]);
    if (!c || !on) return;
    let a = 1, b = 1, ok = true;
    if (tool && tool.startsWith('item:')) { const it = byId[tool.slice(5)]; [a, b] = dims(it, rot); ok = fits(it, c[1], c[2], rot, cur); }
    const cs = SX.CS, m = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(a * cs, .05, b * cs)), new T.LineBasicMaterial({ color: ok ? 0x39ff88 : 0xff3d2e }));
    m.position.set((c[1] + a / 2 - SX.W / 2) * cs, cur * SX.gap + .2, (c[2] + b / 2 - SX.H / 2) * cs); ghostM.add(m);
  }
  function boxPreview(x0, y0, x1, y1, rect) {
    if (!ghostM) { ghostM = new T.Group(); SX.S.add(ghostM); }
    while (ghostM.children.length) ghostM.remove(ghostM.children[0]);
    const cs = SX.CS; let a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(y0, y1), d = Math.max(y0, y1);
    if (!rect && tool === 'wall') { if (Math.abs(x1 - x0) >= Math.abs(y1 - y0)) { c = d = y0; } else { a = b = x0; } }
    const m = new T.Mesh(new T.BoxGeometry((b - a + 1) * cs, .08, (d - c + 1) * cs), new T.MeshBasicMaterial({ color: tool === 'erase' ? 0xff3d2e : 0x00e5ff, transparent: true, opacity: .35 }));
    m.position.set(((a + b + 1) / 2 - SX.W / 2) * cs, cur * SX.gap + .25, ((c + d + 1) / 2 - SX.H / 2) * cs); ghostM.add(m);
    ghostM.userData.len = Math.max(b - a + 1, d - c + 1) * cs; ghostM.userData.dim = [(b - a + 1) * cs, (d - c + 1) * cs];
    const L = document.getElementById('s5dim'); if (L) { L.hidden = false; L.textContent = tool === 'wall' ? ghostM.userData.len.toFixed(1) + ' m' : ghostM.userData.dim[0].toFixed(1) + ' × ' + ghostM.userData.dim[1].toFixed(1) + ' m  (' + (ghostM.userData.dim[0] * ghostM.userData.dim[1]).toFixed(1) + ' m²)'; }
  }
  cv.addEventListener('pointerdown', e => {
    if (!DRAG()) return; const c = cellOf(e); if (!c) return;
    e.stopImmediatePropagation(); try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    drag = { x0: c[1], y0: c[2], x1: c[1], y1: c[2] }; boxPreview(c[1], c[2], c[1], c[2], tool !== 'wall');
  }, true);
  cv.addEventListener('pointermove', e => {
    if (drag) { e.stopImmediatePropagation(); const c = cellOf(e); if (c) { drag.x1 = c[1]; drag.y1 = c[2]; boxPreview(drag.x0, drag.y0, drag.x1, drag.y1, tool !== 'wall'); } return; }
    if (on && e.buttons === 0 || (on && e.pointerType === 'mouse')) { hover = cellOf(e); if (tool && tool !== 'select') marker(hover, e); }
  }, true);
  cv.addEventListener('pointerup', e => {
    if (!drag) return; e.stopImmediatePropagation(); const d = drag; drag = null;
    const L = document.getElementById('s5dim'); if (L) L.hidden = true;
    if (ghostM) while (ghostM.children.length) ghostM.remove(ghostM.children[0]);
    push();
    if (tool === 'room') rectWalls(cur, d.x0, d.y0, d.x1, d.y1);
    else if (tool === 'wall') lineWalls(cur, d.x0, d.y0, d.x1, d.y1);
    else eraseRect(cur, d.x0, d.y0, d.x1, d.y1);
    SX.rebuildAll();
  }, true);
  const prevTap = SX.onTap;
  SX.onTap = e => {
    if (on) { const c = cellOf(e) || (() => { const q = SX.cellAt(e); return q; })(); if (c) { if (c[0] !== cur) setFloor(c[0]); stamp(c[0], c[1], c[2]); } return true; }
    return prevTap ? prevTap(e) : false;
  };
  const prePrev = SX.pre;
  SX.pre = (now, dt) => { if (on && !mode3) { SX.ph = .16; SX.th = 0; } if (prePrev) prePrev(now, dt); };
  addEventListener('keydown', e => { if (!on) return; if (e.key === 'r' || e.key === 'R') { rot = (rot + 1) % 4; ui(); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } if (e.key === 'Delete' && selItem) delItem(); });
  function delItem() { if (!selItem) return; push(); D.fur = D.fur.filter(o => o !== selItem); selItem = null; refresh(); calc(); ui(); }

  // ───────────────────────── Moteur du feu : combustible, portes CF, façades ─────────────────────────
  function fuelMap() {
    const m = new Map(), cs = SX.CS;
    D.fur.forEach(o => { const it = byId[o.k], cells = cellsOf(o); cells.forEach(([x, y]) => { const i = SX.id(o.f, x, y); m.set(i, (m.get(i) || 0) + it.mj / cells.length / (cs * cs)); }); });
    return m;
  }
  function adjustFire() {
    const fd = SX.fd, N = fd.length, K = SX.K, dist = new Float64Array(N).fill(Infinity), fm = fuelMap();
    const ig = SX.IG; if (fd[ig] < 0) return;
    const FAC = 6 / K;                       // propagation par façade : ≈ 6 min
    const extra = new Map();
    D.win.forEach(w => { if (w.f >= NF - 1) return; const up = D.win.find(q => q.f === w.f + 1 && q.x === w.x && q.y === w.y); if (!up) return;
      const inner = (f, x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => inb(a, b) && SX.G[f][b][a] !== 1 && SX.G[f][b][a] !== 4).map(([a, b]) => SX.id(f, a, b));
      const lo = inner(w.f, w.x, w.y), hi = inner(w.f + 1, w.x, w.y);
      lo.forEach(a => hi.forEach(b => { (extra.get(a) || extra.set(a, []).get(a)).push([b, FAC]); (extra.get(b) || extra.set(b, []).get(b)).push([a, FAC * 1.6]); })); });
    const cost = v => {
      let c = 1; const d = fm.get(v);
      if (d) c = 1 / (1 + Math.min(1.6, d / 700) * .9);
      const f = SX.G[SX.ff ? SX.ff(v) : 0]; const ff = SX.ff(v), x = SX.fx(v), y = SX.fy(v);
      if (SX.G[ff][y][x] === 2) { const r = D.door[key(ff, x, y)] || 0; c += r / K; }
      return Math.max(.4, c);
    };
    // tas binaire
    const h = [], push = (d, v) => { h.push([d, v]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
    const pop = () => { const t = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (; ;) { let a = i * 2 + 1, b = a + 1, m = i; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === i) break;[h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; };
    dist[ig] = 0; push(0, ig);
    while (h.length) { const [d, u] = pop(); if (d > dist[u]) continue;
      for (const v of SX.nb(u)) { const nd = d + cost(v); if (nd < dist[v]) { dist[v] = nd; push(nd, v); } }
      const ex = extra.get(u); if (ex) for (const [v, c] of ex) { const nd = d + c; if (nd < dist[v]) { dist[v] = nd; push(nd, v); } } }
    for (let i = 0; i < N; i++) if (fd[i] >= 0 && isFinite(dist[i])) fd[i] = Math.min(32000, Math.round(dist[i]));
  }

  // ───────────────────────── Test de résistance ─────────────────────────
  function rooms() {
    const W = SX.W, H = SX.H, seen = new Uint8Array(SX.N), out = [];
    for (let f = 0; f < NF; f++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = SX.G[f][y][x], i = SX.id(f, x, y); if (seen[i] || (c !== 0 && c !== 3)) continue;
      const q = [i]; seen[i] = 1; const cells = []; let doors = new Set(), edge = false;
      for (let a = 0; a < q.length; a++) { const u = q[a], ux = SX.fx(u), uy = SX.fy(u); cells.push(u);
        if (ux === 0 || uy === 0 || ux === W - 1 || uy === H - 1) edge = true;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = ux + dx, ny = uy + dy; if (!inb(nx, ny)) { edge = true; return; } const cc = SX.G[f][ny][nx], v = SX.id(f, nx, ny);
          if (cc === 2) doors.add(key(f, nx, ny)); else if ((cc === 0 || cc === 3) && !seen[v]) { seen[v] = 1; q.push(v); } }); }
      if (cells.length >= 3) out.push({ f, cells, doors: [...doors], edge });
    }
    return out;
  }
  function runTest(req) {
    const K = SX.K, KS = SX.KS, cs = SX.CS, fd = SX.fd, fm = fuelMap(), res = { rooms: [], reco: [], req };
    const area = n => n * cs * cs;
    // Pièces
    const used0 = [0, 1, 2].map(f => SX.G[f].some(r => r.some(c => c === 1)));
    const R = rooms().filter(r => used0[r.f]);
    R.forEach((r, n) => {
      const mj = r.cells.reduce((s, i) => s + (fm.get(i) || 0) * cs * cs, 0), a = area(r.cells.length), dens = mj / Math.max(1, a);
      let arr = Infinity; r.cells.forEach(i => { if (fd[i] >= 0) arr = Math.min(arr, fd[i] * K); });
      const minDoor = r.doors.length ? Math.min(...r.doors.map(k => D.door[k] || 0)) : 0;
      const win = D.win.filter(w => w.f === r.f && r.cells.some(i => Math.abs(SX.fx(i) - w.x) + Math.abs(SX.fy(i) - w.y) === 1)).length;
      const fo = dens > 400 ? arr + Math.max(2, 14 - dens / 120) : Infinity;
      res.rooms.push({ n: n + 1, f: r.f, a, dens, arr, doors: r.doors.length, minDoor, win, fo, name: 'Local ' + (n + 1) + ' · ' + SX.$('ex') && 0 });
    });
    res.rooms = res.rooms.filter(q => used0[q.f]); res.rooms.forEach(q => q.name = 'Local ' + q.n + ' (' + ['RDC', 'Ét. 1', 'Ét. 2'][q.f] + ')');
    const totalMJ = D.fur.reduce((s, o) => s + byId[o.k].mj, 0), usable = R.reduce((s, r) => s + area(r.cells.length), 0);
    res.fuelAvg = usable ? totalMJ / usable : 0;
    // Structure
    let collapse = Infinity, weak = null;
    SX.PCT.forEach((tc, i) => { if (tc < collapse) { collapse = tc; weak = i; } });
    const mTxt = SX.mats.map(k => SX.MAT[k][0]);
    let wallRes = Infinity; for (let f = 0; f < NF; f++) wallRes = Math.min(wallRes, SX.MAT[SX.mats[f]][1]);
    res.collapse = collapse; res.weak = weak; res.matTxt = mTxt; res.pillars = [0, 1, 2].map(f => SX.G[f].flat().filter(c => c === 4).length);
    // Évacuation
    const exits = new Set(SX.EX), ev = [];
    SX.pp.filter(p => p.k === 'emp' || p.k === 'vic').forEach(p => {
      const s = p.c0, path = SX.sp(s, u => exits.has(u), -1);
      if (!path) { ev.push({ k: p.k, ok: false, why: 'aucun chemin vers une sortie', c: s }); return; }
      const v = p.k === 'vic' ? 0 : 1.1, pre = p.k === 'vic' ? 0 : 1.5; // minutes de pré-mouvement
      if (p.k === 'vic') { const tt = fd[s] >= 0 ? fd[s] * KS + 3 : Infinity; ev.push({ k: 'vic', ok: tt > 10, why: 'doit être secourue : fumée à T+' + (fd[s] >= 0 ? (fd[s] * KS).toFixed(1) : '—') + ' min', c: s, tt }); return; }
      let tm = pre, ok = true, why = '';
      for (let j = 0; j < path.length; j++) { const u = path[j]; tm += (j ? cs / v / 60 : 0);
        const tf = fd[u] >= 0 ? fd[u] * K : Infinity, ts = fd[u] >= 0 ? fd[u] * KS + 2 : Infinity;
        if (tm >= tf) { ok = false; why = 'coupé par le feu à T+' + tf.toFixed(1) + ' min'; break; }
        if (tm >= ts) { ok = false; why = 'fumées intenables à T+' + ts.toFixed(1) + ' min'; break; } }
      ev.push({ k: 'emp', ok, why: ok ? 'sortie atteinte en ' + (tm * 60).toFixed(0) + ' s' : why, c: s, t: tm });
    });
    res.ev = ev; res.nOk = ev.filter(e => e.ok).length; res.nEv = ev.length;
    // Équipement
    const exts = SX.eq.filter(e => e.k === 'ext').length, hyd = SX.eq.filter(e => e.k === 'hyd' || e.k === 'col').length;
    const perFloor = [0, 1, 2].map(f => SX.eq.filter(e => e.k === 'ext' && SX.ff(e.i) === f).length);
    const areaF = [0, 1, 2].map(f => area(R.filter(r => r.f === f).reduce((s, r) => s + r.cells.length, 0)));
    res.exts = exts; res.hyd = hyd; res.perFloor = perFloor; res.areaF = areaF;
    const used = [0, 1, 2].map(f => SX.G[f].some(r => r.some(c => c === 1)));
    const needExt = areaF.reduce((s, a, f) => s + (used[f] && a > 0 ? Math.max(1, Math.ceil(a / 200)) : 0), 0);
    res.needExt = needExt;
    // Notes
    const sStruct = !isFinite(collapse) ? 100 : Math.max(0, Math.min(100, collapse / req * 100));
    const sFuel = Math.max(0, Math.min(100, 100 - Math.max(0, res.fuelAvg - 200) / 8));
    const big = res.rooms.filter(q => q.a > 150 && q.doors > 0);
    const rated = res.rooms.filter(q => q.doors > 0 && q.minDoor >= 30).length, all = res.rooms.filter(q => q.doors > 0).length;
    const sComp = all ? Math.min(100, 100 * rated / all) : 50;
    const sEvac = res.nEv ? 100 * res.nOk / res.nEv : 70;
    const sEq = Math.min(100, 100 * Math.min(1, exts / Math.max(1, needExt)) * (hyd ? 1 : .7));
    res.scores = { structure: Math.round(sStruct), compartimentage: Math.round(sComp), charge: Math.round(sFuel), evacuation: Math.round(sEvac), equipement: Math.round(sEq) };
    res.total = Math.round(sStruct * .3 + sComp * .2 + sFuel * .15 + sEvac * .25 + sEq * .1);
    res.grade = res.total >= 85 ? 'A' : res.total >= 70 ? 'B' : res.total >= 55 ? 'C' : res.total >= 40 ? 'D' : 'E';
    // Recommandations
    const rc = res.reco;
    if (isFinite(collapse) && collapse < req) rc.push('Stabilité insuffisante : première ruine à T+' + collapse.toFixed(0) + ' min pour ' + req + ' min exigées. Protéger les poteaux (acier protégé, béton armé) ou augmenter leur résistance.');
    if (!isFinite(collapse) && !res.pillars.some(n => n)) rc.push('Aucun poteau modélisé : la stabilité repose uniquement sur le matériau (' + mTxt[0] + ', ' + wallRes + ' min).');
    res.rooms.filter(q => q.dens > 500).forEach(q => rc.push(q.name + ' : charge combustible élevée (' + q.dens.toFixed(0) + ' MJ/m²). Réduire le stockage ou compartimenter.'));
    res.rooms.filter(q => q.doors > 0 && q.minDoor < 30 && q.dens > 300).forEach(q => rc.push(q.name + ' : porte non coupe-feu pour un local chargé. Installer une porte CF 30 minimum.'));
    res.rooms.filter(q => isFinite(q.fo) && q.win > 0).forEach(q => rc.push(q.name + ' : risque d’embrasement généralisé vers T+' + q.fo.toFixed(0) + ' min et de propagation par façade (fenêtres alignées).'));
    ev.filter(e => !e.ok && e.k === 'emp').slice(0, 3).forEach(e => rc.push('Occupant en danger : ' + e.why + '. Ajouter une sortie ou un escalier protégé.'));
    if (exts < needExt) rc.push('Extincteurs insuffisants : ' + exts + ' présent(s), ' + needExt + ' recommandé(s) (1 pour 200 m² par niveau).');
    if (!hyd) rc.push('Aucun hydrant ou colonne sèche à proximité du bâtiment.');
    if (!rc.length) rc.push('Aucun point faible détecté avec les hypothèses du modèle.');
    return res;
  }

  function showReport(res) {
    let m = document.getElementById('s5r'); if (!m) { m = document.createElement('div'); m.id = 's5r'; document.body.appendChild(m); }
    const col = res.total >= 70 ? '#39ff88' : res.total >= 55 ? '#ffd600' : '#ff4d4d';
    const bar = (n, v) => `<div class="s5b"><span>${n}</span><i><b style="width:${v}%;background:${v >= 70 ? '#39ff88' : v >= 45 ? '#ffd600' : '#ff4d4d'}"></b></i><em>${v}</em></div>`;
    m.innerHTML = `<div class="s5card"><button class="s5x" id="s5rx" aria-label="Fermer">✕</button>
      <h2>Test de résistance</h2>
      <div class="s5top"><div class="s5ring" style="--c:${col};--p:${res.total * 3.6}deg"><b>${res.grade}</b><small>${res.total}/100</small></div>
      <div class="s5bars">${bar('Stabilité', res.scores.structure)}${bar('Compartimentage', res.scores.compartimentage)}${bar('Charge combustible', res.scores.charge)}${bar('Évacuation', res.scores.evacuation)}${bar('Équipement', res.scores.equipement)}</div></div>
      <div class="s5g"><div><small>Charge moyenne</small><b>${res.fuelAvg.toFixed(0)} MJ/m²</b></div><div><small>Première ruine</small><b>${isFinite(res.collapse) ? 'T+' + res.collapse.toFixed(0) + ' min' : '—'}</b></div><div><small>Évacués à temps</small><b>${res.nOk}/${res.nEv}</b></div><div><small>Extincteurs</small><b>${res.exts}/${res.needExt}</b></div></div>
      <h3>Points à corriger</h3><ul>${res.reco.map(r => `<li>${SX.esc(r)}</li>`).join('')}</ul>
      <h3>Locaux</h3><div class="s5t"><table><tr><th>Local</th><th>m²</th><th>MJ/m²</th><th>Feu atteint</th><th>Porte</th></tr>${res.rooms.map(q => `<tr><td>${q.name}</td><td>${q.a.toFixed(0)}</td><td>${q.dens.toFixed(0)}</td><td>${isFinite(q.arr) ? 'T+' + q.arr.toFixed(1) : '—'}</td><td>${q.doors ? (q.minDoor ? 'CF ' + q.minDoor : 'simple') : '—'}</td></tr>`).join('')}</table></div>
      <p class="s5n">Résultats indicatifs d’un modèle simplifié (propagation par distance pondérée, ruine des poteaux par matériau, évacuation à 1,1 m/s). Ils ne remplacent ni une étude de sécurité incendie ni l’avis d’un bureau de contrôle.</p>
      <div class="s5a"><button id="s5sim">Lancer la simulation</button><button id="s5exp" class="o">Exporter le rapport</button><button id="s5mod" class="o">Modifier le plan</button></div></div>`;
    m.hidden = false;
    document.getElementById('s5rx').onclick = () => m.hidden = true;
    document.getElementById('s5mod').onclick = () => { m.hidden = true; D.done = false; ui(); };
    document.getElementById('s5sim').onclick = () => { m.hidden = true; close(); SX.t = 0; SX.SPD = .6; SX.playing = true; };
    document.getElementById('s5exp').onclick = () => {
      const h = '<!doctype html><meta charset="utf-8"><title>Rapport Sentinelle 5D</title><body style="font:14px system-ui;max-width:760px;margin:24px auto;padding:0 16px">' + m.querySelector('.s5card').innerHTML.replace(/<button[^>]*>.*?<\/button>/g, '') + '</body>';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([h], { type: 'text/html' })); a.download = 'rapport-resistance-sentinelle-5d.html'; a.click();
    };
  }

  // ───────────────────────── Modèles prêts à l'emploi ─────────────────────────
  function newBuilding(wm, hm, cs, name, fill) {
    const w = Math.min(96, Math.round(wm / cs)), h = Math.min(60, Math.round(hm / cs));
    push(); D = blank(); SX.newB(w, h, cs, name);
    const m = v => Math.round(v / cs);
    if (fill) fill(m, w, h);
    SX.rebuildAll(); cur = 0; selItem = null; rot = 0; SX.th = .7; SX.ph = .95; SX.rd = Math.max(40, Math.hypot(w, h) * cs * 1.2); ui();
  }
  const TPL = {
    vide: (m, w, h) => { rectWalls(0, 0, 0, w - 1, h - 1); SX.G[0][h >> 1][0] = 2; },
    maison: (m, w, h) => {
      rectWalls(0, 0, 0, w - 1, h - 1); lineWalls(0, m(5), 0, m(5), h - 1); lineWalls(0, m(5), m(4.5), w - 1, m(4.5)); lineWalls(0, 0, m(4.5), m(5), m(4.5));
      SX.G[0][h - 1][m(3)] = 2; SX.G[0][m(2)][m(5)] = 2; SX.G[0][m(4.5)][m(8)] = 2; SX.G[0][m(2)][0] = 0; SX.G[0][m(4.5)][m(2)] = 2;
      [[m(2), 0], [m(8), 0], [m(11), 0], [m(11), h - 1], [m(8), h - 1]].forEach(([x, y]) => { if (SX.G[0][y][x] === 1) D.win.push({ f: 0, x, y }); });
      const at = (id, x, y, r = 0) => { const it = byId[id]; if (fits(it, m(x), m(y), r, 0)) D.fur.push({ k: id, x: m(x), y: m(y), r, f: 0 }); };
      at('canape', 7, 1); at('tablebasse', 7.5, 2.4); at('tv', 8.2, .3); at('table', 6, 5.5); at('plan', 6, 7.3); at('cuisiniere', 10.3, 7.2); at('frigo', 11.2, 5.5);
      at('lit', 1, .3); at('armoire', 3.4, .3); at('chevet', .3, .3);
      SX.eq.push({ k: 'ext', i: SX.id(0, m(5.8), m(5)), q: 1000 }); SX.pp.push(SX.mkP('emp', SX.id(0, m(7), m(3))));
    },
    bureaux: (m, w, h) => {
      for (let f = 0; f < 2; f++) { rectWalls(f, 0, 0, w - 1, h - 1); lineWalls(f, m(18), 0, m(18), h - 1); lineWalls(f, 0, m(6), m(18), m(6)); SX.G[f][m(3)][m(18)] = 2; D.door[key(f, m(18), m(3))] = 60; SX.G[f][m(6)][m(5)] = 2; SX.G[f][m(6)][m(12)] = 2;
        for (let x = 2; x < 28; x += 3) { const xx = m(x); if (SX.G[f][0][xx] === 1) D.win.push({ f, x: xx, y: 0 }); if (SX.G[f][h - 1][xx] === 1) D.win.push({ f, x: xx, y: h - 1 }); } }
      SX.G[0][h >> 1][0] = 2; SX.G[0][h >> 1][w - 1] = 2; SX.G[0][h - 1][m(10)] = 2;
      [[m(20), m(4)], [m(20), m(10)]].forEach(([x, y]) => { for (let f = 0; f < 2; f++) { SX.G[f][y][x] = 3; SX.G[f][y][x + 1] = 3; } });
      SX.G[2][m(4)][m(20)] = 3; SX.G[2][m(4)][m(20) + 1] = 3;
      [[m(8), m(9)], [m(14), m(9)], [m(8), m(13)], [m(14), m(13)]].forEach(([x, y]) => { for (let f = 0; f < 2; f++) SX.G[f][y][x] = 4; });
      for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) { const it = byId.bureau, x = m(2 + (i % 3) * 4.5) , y = m(8 + Math.floor(i / 3) * 4); if (fits(it, x, y, 0, f)) D.fur.push({ k: 'bureau', x, y, r: 0, f }); if (fits(byId.fauteuilb, x + 1, y + 2, 0, f)) D.fur.push({ k: 'fauteuilb', x: x + 1, y: y + 2, r: 0, f }); }
      if (fits(byId.archives, m(3), m(1), 0, 0)) D.fur.push({ k: 'archives', x: m(3), y: m(1), r: 0, f: 0 });
      SX.eq.push({ k: 'ext', i: SX.id(0, m(10), m(7)), q: 1000 }, { k: 'ext', i: SX.id(1, m(10), m(7)), q: 1000 }, { k: 'hyd', i: SX.id(0, m(1), m(1)), q: 1000 });
      [[0, 10, 11], [0, 24, 5], [1, 10, 11], [1, 6, 4], [1, 28, 12]].forEach(([f, x, y]) => SX.pp.push(SX.mkP('emp', SX.id(f, m(x), m(y)))));
    },
    entrepot: (m, w, h) => {
      rectWalls(0, 0, 0, w - 1, h - 1); lineWalls(0, m(28), 0, m(28), h - 1); SX.G[0][m(5)][m(28)] = 2; D.door[key(0, m(28), m(5))] = 90;
      SX.G[0][h - 1][m(8)] = 2; SX.G[0][h - 1][m(20)] = 2; SX.G[0][h >> 1][w - 1] = 2;
      for (let x = 4; x < 26; x += 5) for (let y = 3; y < 22; y += 7) { if (fits(byId.rayonnage, m(x), m(y), 0, 0)) D.fur.push({ k: 'rayonnage', x: m(x), y: m(y), r: 0, f: 0 }); if (fits(byId.palette, m(x), m(y + 1.5), 0, 0)) D.fur.push({ k: 'palette', x: m(x), y: m(y + 1.5), r: 0, f: 0 }); }
      if (fits(byId.futs, m(32), m(3), 0, 0)) D.fur.push({ k: 'futs', x: m(32), y: m(3), r: 0, f: 0 }); if (fits(byId.tableau, m(30), m(1), 0, 0)) D.fur.push({ k: 'tableau', x: m(30), y: m(1), r: 0, f: 0 });
      for (let x = 3; x < 40; x += 8) { const xx = m(x); if (SX.G[0][0][xx] === 1) D.win.push({ f: 0, x: xx, y: 0 }); }
      SX.eq.push({ k: 'ext', i: SX.id(0, m(2), m(2)), q: 1000 }, { k: 'ext', i: SX.id(0, m(26), m(2)), q: 1000 }, { k: 'hyd', i: SX.id(0, m(1), h >> 1), q: 1000 });
      [[10, 12], [20, 18], [34, 8]].forEach(([x, y]) => SX.pp.push(SX.mkP('emp', SX.id(0, m(x), m(y)))));
    }
  };
  const TPLS = [
    { n: 'Maison F3', sub: '14 × 9 m · 1 niveau', w: 14, h: 9, cs: .5, f: TPL.maison },
    { n: 'Immeuble de bureaux', sub: '36 × 18 m · 3 niveaux', w: 36, h: 18, cs: .5, f: TPL.bureaux },
    { n: 'Entrepôt', sub: '42 × 26 m · 1 niveau', w: 42, h: 26, cs: .5, f: TPL.entrepot },
    { n: 'Plan vide', sub: '30 × 20 m', w: 30, h: 20, cs: .5, f: TPL.vide },
  ];

  // ───────────────────────── Interface ─────────────────────────
  let tab = 'pieces', catSel = 'Salon', query = '', siteCat = 'Bâtiments';
  const css = document.createElement('style');
  css.textContent = `
#s5{position:fixed;inset:0;z-index:30;pointer-events:none;font:14px system-ui,Segoe UI,Roboto,sans-serif;color:#dbe8ff}
#s5>*{pointer-events:auto}
.s5btn{background:rgba(8,16,36,.92);border:1px solid #1d3a6e;color:#dbe8ff;border-radius:14px;min-width:46px;height:46px;font:600 13px system-ui;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:0 12px}
.s5btn.on{background:#00e5ff;color:#04102a;border-color:#00e5ff}
#s5back{position:absolute;left:10px;top:max(10px,env(safe-area-inset-top))}
#s5side{position:absolute;right:10px;top:max(64px,calc(env(safe-area-inset-top) + 54px));display:flex;flex-direction:column;background:rgba(8,16,36,.92);border:1px solid #1d3a6e;border-radius:22px;overflow:hidden}
#s5side .s5btn{border:0;border-radius:0;height:50px;width:54px;border-bottom:1px solid #1d3a6e;font-size:18px}
#s5side .s5btn:last-child{border-bottom:0}
#s5side .s5btn{height:46px;width:50px}
.s5done{position:absolute;right:10px;top:max(10px,env(safe-area-inset-top));background:#1b5e20!important;border-color:#39ff88!important;color:#eaffea!important;font-size:13px!important}
.s5done.ok{background:#39ff88!important;color:#04200c!important}
#s5pop{position:absolute;right:68px;top:max(64px,calc(env(safe-area-inset-top) + 54px));background:rgba(8,16,36,.97);border:1px solid #1d3a6e;border-radius:16px;padding:6px;min-width:210px;max-width:78vw;box-shadow:0 8px 30px #000a;z-index:5}
#s5pop button.pi{display:flex;gap:10px;align-items:center;width:100%;background:none;border:0;color:#dbe8ff;font:600 14px system-ui;padding:10px 12px;border-radius:10px;cursor:pointer;text-align:left}
#s5pop button.pi:hover,#s5pop button.pi.on{background:#12306a}
#s5pop label.pr{display:block;padding:8px 12px;font-size:13px;color:#9db8e8}#s5pop input[type=range]{width:100%}
#s5rot2{position:absolute;left:10px;top:max(64px,calc(env(safe-area-inset-top) + 54px));display:flex;gap:4px;background:rgba(8,16,36,.92);border:1px solid #1d3a6e;border-radius:22px;padding:4px}
#s5rot2 .s5btn{border:0;min-width:42px;height:42px;padding:0 8px;font-size:17px;background:none}
#s5flo{position:absolute;right:10px;bottom:calc(var(--s5h,176px) + 10px);display:flex;flex-direction:column;gap:6px}
#s5hist{position:absolute;left:10px;bottom:calc(var(--s5h,176px) + 10px);display:flex;gap:4px}
#s5info{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);background:rgba(8,16,36,.92);border:1px solid #1d3a6e;border-radius:14px;padding:8px 14px;max-width:60vw;text-align:center;font-size:13px}
#s5dim{position:absolute;left:50%;top:80px;transform:translateX(-50%);background:#00e5ff;color:#04102a;border-radius:10px;padding:6px 12px;font-weight:700}
#s5tray{position:absolute;left:0;right:0;bottom:0;background:rgba(8,16,36,.96);border-top:1px solid #1d3a6e;border-radius:22px 22px 0 0;padding:8px 10px max(8px,env(safe-area-inset-bottom))}
#s5items{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 8px;min-height:92px;scrollbar-width:thin}
.s5it{flex:0 0 92px;height:88px;background:#0d1c3d;border:1px solid #1d3a6e;border-radius:14px;color:#dbe8ff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:600 12px system-ui;text-align:center;cursor:pointer;padding:4px}
.s5it span{font-size:26px;line-height:1}.s5it.on{border-color:#00e5ff;box-shadow:0 0 0 2px #00e5ff55}
#s5cats{display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px}
.s5ch{flex:0 0 auto;padding:6px 12px;border-radius:99px;background:#0d1c3d;border:1px solid #1d3a6e;color:#9db8e8;font:600 12px system-ui;cursor:pointer}.s5ch.on{background:#00e5ff;color:#04102a}
#s5tabs{display:flex;justify-content:space-around;border-top:1px solid #1d3a6e;padding-top:6px}
#s5tabs button{background:none;border:0;color:#7f95c0;font:600 12px system-ui;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 8px;cursor:pointer}
#s5tabs button span{font-size:20px}#s5tabs button.on{color:#00e5ff}
#s5sel{position:absolute;left:50%;bottom:calc(var(--s5h,176px) + 10px);transform:translateX(-50%);display:flex;gap:8px}
#s5r{position:fixed;inset:0;z-index:60;background:rgba(2,6,16,.78);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px}
#s5r[hidden]{display:none}
.s5card{position:relative;background:#0a1530;border:1px solid #1d3a6e;border-radius:18px;max-width:640px;width:100%;padding:20px;color:#dbe8ff;font:14px/1.45 system-ui}
.s5card h2{margin:0 0 12px;font-size:20px}.s5card h3{margin:16px 0 6px;font-size:14px;color:#6aa8ff;text-transform:uppercase;letter-spacing:.06em}
.s5x{position:absolute;right:12px;top:12px;background:none;border:0;color:#dbe8ff;font-size:20px;cursor:pointer}
.s5top{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.s5ring{width:120px;height:120px;border-radius:50%;background:conic-gradient(var(--c) var(--p),#16264a 0);display:grid;place-items:center;position:relative;flex:0 0 auto}
.s5ring::before{content:"";position:absolute;inset:10px;border-radius:50%;background:#0a1530}
.s5ring b{position:relative;font-size:40px;line-height:1;color:var(--c)}.s5ring small{position:relative;margin-top:-24px;color:#9db8e8}
.s5bars{flex:1;min-width:200px;display:grid;gap:6px}.s5b{display:grid;grid-template-columns:130px 1fr 30px;gap:8px;align-items:center;font-size:12px}
.s5b i{height:8px;background:#16264a;border-radius:4px;overflow:hidden}.s5b b{display:block;height:100%}.s5b em{font-style:normal;text-align:right}
.s5g{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:14px}.s5g div{background:#0d1c3d;border-radius:10px;padding:8px 10px}.s5g small{display:block;color:#7f95c0;font-size:11px}.s5g b{font-size:16px}
.s5card ul{margin:0;padding-left:18px}.s5card li{margin:4px 0}
.s5t{overflow-x:auto}.s5t table{border-collapse:collapse;width:100%;font-size:12px}.s5t th,.s5t td{padding:5px 8px;border-bottom:1px solid #1d3a6e;text-align:left;white-space:nowrap}
.s5n{color:#7f95c0;font-size:12px;margin-top:12px}.s5a{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.s5a button{background:#00e5ff;color:#04102a;border:0;border-radius:10px;padding:10px 16px;font:700 14px system-ui;cursor:pointer}.s5a button.o{background:none;color:#00e5ff;border:1px solid #00e5ff}
#s5new{position:fixed;inset:0;z-index:61;background:rgba(2,6,16,.8);display:flex;align-items:flex-end;justify-content:center}
#s5new .s5card{border-radius:22px 22px 0 0;max-width:560px}.s5tp{display:grid;gap:8px}.s5tp button{background:#0d1c3d;border:1px solid #1d3a6e;border-radius:14px;color:#dbe8ff;padding:12px 14px;text-align:left;font:600 15px system-ui;cursor:pointer}.s5tp small{display:block;color:#7f95c0;font-weight:400;font-size:12px;margin-top:2px}
@media(max-width:520px){#s5info{max-width:48vw;font-size:12px}.s5b{grid-template-columns:100px 1fr 28px}}
`;
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 's5'; root.hidden = true; document.body.appendChild(root);
  const info = t => { const e = document.getElementById('s5info'); if (e) e.textContent = t; };
  const hint = t => info(t);
  function tools() {
    if (tab === 'pieces') return [
      { id: 'room', n: 'Pièce', ic: '⬜' }, { id: 'wall', n: 'Mur', ic: '▬' }, { id: 'erase', n: 'Gomme', ic: '🧽' }, { id: 'select', n: 'Sélection', ic: '👆' }, { id: 'tpl', n: 'Modèles', ic: '🏠' }];
    if (tab === 'bat') return [
      { id: 'door', n: 'Porte', ic: '🚪', a: 0 }, { id: 'door', n: 'Porte CF 30', ic: '🟨', a: 30 }, { id: 'door', n: 'Porte CF 60', ic: '🟧', a: 60 }, { id: 'door', n: 'Porte CF 90', ic: '🟥', a: 90 },
      { id: 'window', n: 'Fenêtre', ic: '🪟' }, { id: 'stairs', n: 'Escalier', ic: '🪜' }, { id: 'pillar', n: 'Poteau', ic: '🏛️' }, { id: 'mat', n: 'Matériau', ic: '🧱' }];
    if (tab === 'int') return catSel === 'Sécurité' ? SAFE.map(s => ({ id: s.id, n: s.n, ic: s.ic })) : CAT.filter(c => c.cat === catSel).map(c => ({ id: 'item:' + c.id, n: c.n, ic: c.ic }));
    if (tab === 'site') return window.SXE ? SXE.tools(siteCat) : [];
    if (tab === 'ext') return CAT.filter(c => c.cat === 'Extérieur').map(c => ({ id: 'item:' + c.id, n: c.n, ic: c.ic }));
    if (tab === 'rech') { const q = query.trim().toLowerCase(); return CAT.concat(SAFE.map(s => ({ ...s, cat: 'Sécurité', id: s.id }))).filter(c => !q || c.n.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q)).map(c => ({ id: c.id.includes(':') ? c.id : 'item:' + c.id, n: c.n, ic: c.ic })); }
    return [];
  }
  const g0 = id => document.getElementById(id);
  function ui() {
    if (!on) return;
    const cats = ['Salon', 'Chambre', 'Cuisine', 'Bureau', 'Stockage', 'Technique', 'Sécurité'];
    root.innerHTML = `
    <button class="s5btn" id="s5back" aria-label="Quitter le studio">←</button>
    <div id="s5info">${infoText()}</div><div id="s5dim" hidden></div>
    <button class="s5btn s5done ${D.done ? 'ok' : ''}" id="s5done" title="Le plan est terminé : lancer le test de résistance au feu">✔ ${D.done ? 'Plan terminé' : 'Plan terminé ?'}</button>
    <div id="s5side">
      <button class="s5btn ${mode3 ? '' : 'on'}" id="s5mode" title="Vue 2D / 3D">${mode3 ? '2D' : '3D'}</button>
      ${window.SXR ? `<button class="s5btn ${SXR.real ? 'on' : ''}" id="s5v1" title="${SXR.real ? 'Revenir à la vue hologramme' : 'Vue photoréaliste'}">${SXR.real ? '🔷' : '🏡'}</button><button class="s5btn" id="s5rotb" title="Rotation du bâtiment">🔄</button>` : ''}
      <button class="s5btn" id="s5opt" title="Affichage">🎛️</button>
      <button class="s5btn" id="s5menu" title="Outils">☰</button>
    </div>
    <div id="s5hist"><button class="s5btn" id="s5un" aria-label="Annuler" ${hist.length ? '' : 'disabled style="opacity:.4"'}>↶</button><button class="s5btn" id="s5re" aria-label="Rétablir" ${redo.length ? '' : 'disabled style="opacity:.4"'}>↷</button>${tool && tool.startsWith('item:') ? '<button class="s5btn" id="s5rot" aria-label="Pivoter">⟳ ' + rot * 90 + '°</button>' : ''}</div>
    <div id="s5flo">${[2, 1, 0].map(f => `<button class="s5btn ${cur === f ? 'on' : ''}" data-f="${f}">${f === 0 ? 'RDC' : f}</button>`).join('')}<button class="s5btn ${allFloors ? 'on' : ''}" id="s5all" title="Afficher tous les étages">▤</button></div>
    ${selItem ? `<div id="s5sel"><button class="s5btn" id="s5r90">⟳ Pivoter</button><button class="s5btn" id="s5del">🗑 Supprimer</button></div>` : ''}
    <div id="s5tray">
      ${tab === 'int' ? `<div id="s5cats">${cats.map(c => `<button class="s5ch ${c === catSel ? 'on' : ''}" data-c="${c}">${c}</button>`).join('')}</div>` : ''}
      ${tab === 'site' && window.SXE ? `<div id="s5cats">${SXE.cats.map(c => `<button class="s5ch ${c === siteCat ? 'on' : ''}" data-sc="${c}">${c}</button>`).join('')}</div>` : ''}
      ${tab === 'rech' ? `<input id="s5q" placeholder="Rechercher un objet ou une catégorie" value="${SX.esc(query)}" style="width:100%;margin:2px 0 8px;padding:10px 12px;border-radius:12px;border:1px solid #1d3a6e;background:#0d1c3d;color:#dbe8ff;font:14px system-ui">` : ''}
      <div id="s5items">${tools().map((t, i) => `<button class="s5it ${(tool === t.id || (tool && t.id && tool === t.id)) && (t.a === undefined || t.a === toolArg) ? 'on' : ''}" data-i="${i}"><span>${t.ic}</span>${t.n}</button>`).join('') || '<div style="padding:20px;color:#7f95c0">Aucun résultat</div>'}</div>
      <div id="s5tabs">${[['pieces', '⬜', 'Pièces'], ['bat', '🏢', 'Bâtiment'], ['int', '🛋️', 'Intérieur'], ['ext', '🌳', 'Extérieur'], ['site', '🛣️', 'Site'], ['rech', '🔍', 'Recherche']].map(([k, ic, n]) => `<button class="${tab === k ? 'on' : ''}" data-t="${k}"><span>${ic}</span>${n}</button>`).join('')}</div>
    </div>`;
    root.style.setProperty('--s5h', g0('s5tray').offsetHeight + 'px');
    root.onpointerdown = e => { const p = document.getElementById('s5pop'); if (p && !p.contains(e.target) && !e.target.closest('#s5opt,#s5menu')) p.remove(); };
    const g = id => document.getElementById(id);
    g('s5back').onclick = close; g('s5mode').onclick = () => setMode(!mode3);
    g('s5done').onclick = finish; g('s5opt').onclick = () => pop('s5opt', optItems()); g('s5menu').onclick = () => pop('s5menu', menuItems());
    g('s5un').onclick = undo; g('s5re').onclick = redoF; if (g('s5rot')) g('s5rot').onclick = () => { rot = (rot + 1) % 4; ui(); };
    g('s5all').onclick = () => { allFloors = !allFloors; applyVis(); ui(); };
    root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => setFloor(+b.dataset.f));
    root.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; if (tab === 'site' && window.SXR && !SXR.real) SXR.setReal(true); ui(); });
    root.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { catSel = b.dataset.c; ui(); });
    root.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { siteCat = b.dataset.sc; ui(); });
    if (g('s5q')) { g('s5q').oninput = e => { query = e.target.value; const p = e.target.selectionStart; ui(); const q = g('s5q'); q.focus(); q.setSelectionRange(p, p); }; }
    root.querySelectorAll('.s5it').forEach(b => b.onclick = () => {
      const t = tools()[+b.dataset.i]; if (t.id === 'tpl') { tplDialog(); return; } if (t.id === 'mat') { matDialog(); return; }
      tool = t.id; toolArg = t.a === undefined ? null : t.a; selItem = null; if (window.SXE && typeof tool === 'string' && tool.startsWith('site:')) SXE.onTool(tool); if (ghostM) while (ghostM.children.length) ghostM.remove(ghostM.children[0]); ui(); });
    if (g('s5r90')) g('s5r90').onclick = () => { selItem.r = (selItem.r + 1) % 4; const it = byId[selItem.k]; if (!fits({ ...it, id: it.id }, selItem.x, selItem.y, selItem.r, selItem.f) && false) { } refresh(); calc(); };
    if (g('s5del')) g('s5del').onclick = delItem;
    if (window.SXR) try { SXR.decorate(root); } catch (e) { console.error(e); }
  }

  // ───────── Menus regroupés ─────────
  function pop(id, items) {
    const old = document.getElementById('s5pop'), same = old && old.dataset.for === id; if (old) old.remove(); if (same) return;
    const d = document.createElement('div'); d.id = 's5pop'; d.dataset.for = id; root.appendChild(d);
    items.forEach(it => { if (it.html) { const l = document.createElement('label'); l.className = 'pr'; l.innerHTML = it.html; d.appendChild(l); if (it.init) it.init(l); return; }
      const b = document.createElement('button'); b.className = 'pi' + (it.on ? ' on' : ''); b.id = it.id || ''; b.innerHTML = '<span style="font-size:18px">' + it.ic + '</span>' + it.n; b.onclick = () => { d.remove(); it.fn(); }; d.appendChild(b); });
  }
  const menuItems = () => [
    { id: 's5test', ic: '🔥', n: 'Test de résistance au feu', fn: () => showReport(runTest(+(localStorage.getItem('s5req') || 60))) },
    ...(window.SXR ? [{ id: 's5sc', ic: '📱', n: 'Scanner une pièce', fn: SXR.scan }, { id: 's5ip', ic: '🗺️', n: 'Importer un plan d’étage', fn: SXR.importPlan }, { id: 's5ia', ic: '✨', n: 'Assistant IA', fn: SXR.assistant }] : []),
    ...(window.SXE ? [{ id: 's5sites', ic: '🛣️', n: 'Scènes de site (accident, école…)', fn: () => { if (SXR.gate('Site et reconstitution')) SXE.scenes(); } }, { id: 's5fiche', ic: '📋', n: 'Fiche de reconstitution / POI', fn: SXE.fiche }] : []),
    ...(window.SXG ? [{ id: 's5gps', ic: '🗺️', n: 'Plan GPS (carte réelle)', fn: () => SXG.panel() }] : []),
    { id: 's5more', ic: '🏠', n: 'Nouveau bâtiment / modèles', fn: tplDialog },
    { id: 's5cfg', ic: '⚙️', n: 'Réglages (exigence, foyer)', fn: cfg },
    { id: 's5cam', ic: '📷', n: 'Photo de la maquette', fn: shot },
  ];
  const optItems = () => [
    { html: 'Écartement des étages<input type="range" id="s5ex" min="0" max="100" value="' + (SX.$('ex') ? SX.$('ex').value : 40) + '">', init: l => { l.querySelector('input').oninput = e => { const x = SX.$('ex'); if (x) { x.value = e.target.value; SX.layout(); } }; } },
    { ic: '▤', n: allFloors ? 'Étage actif seulement' : 'Afficher tous les étages', fn: () => { allFloors = !allFloors; applyVis(); ui(); } },
    ...(window.SXE ? [{ ic: '🎯', n: 'Centrer sur la scène (choc / site)', fn: () => SXE.focus('scene') }, { ic: '🏠', n: 'Centrer sur le bâtiment', fn: () => SXE.focus('b') }] : []),
    { ic: '⬆️', n: 'Vue de dessus', fn: () => { if (!mode3) setMode(true); SX.ph = .18; } },
    { ic: '🏢', n: 'Vue 3/4', fn: () => { if (!mode3) setMode(true); SX.ph = .95; SX.th = .7; } },
    { ic: '🧭', n: 'Vue de face', fn: () => { if (!mode3) setMode(true); SX.ph = 1.35; SX.th = 0; } },
  ];

  // ───────── Plan terminé → simulation de résistance ─────────
  function finish() {
    const R = rooms(), walls = SX.G.some(f => f.some(r => r.some(c => c === 1))), cs = SX.CS;
    if (!walls) { modal('<button class="s5x" id="nx">✕</button><h2>Plan vide</h2><p>Dessinez au moins quelques murs avant de terminer le plan.</p>'); document.querySelector('#s5new #nx').onclick = () => document.getElementById('s5new').remove(); return; }
    const area = R.reduce((s, r) => s + r.cells.length * cs * cs, 0), exits = SX.EX.length, ext = SX.eq.filter(e => e.k === 'ext').length, occ = SX.pp.filter(p => p.k === 'emp' || p.k === 'vic').length, ig = SX.IG;
    const warn = []; if (!R.some(r => r.edge) && !D.fur.length) { } if (exits < 1) warn.push('Aucune porte donnant sur l’extérieur : l’évacuation ne pourra pas être évaluée.'); if (!occ) warn.push('Aucun occupant placé : l’évacuation ne sera pas évaluée.'); if (!ext) warn.push('Aucun extincteur placé.'); if (!D.fur.length) warn.push('Aucun meuble : la charge combustible sera nulle.');
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Terminer le plan</h2>
      <div class="s5g"><div><small>Surface utile</small><b>${area.toFixed(0)} m²</b></div><div><small>Locaux</small><b>${R.length}</b></div><div><small>Meubles</small><b>${D.fur.length}</b></div><div><small>Sorties</small><b>${exits}</b></div><div><small>Occupants</small><b>${occ}</b></div><div><small>Extincteurs</small><b>${ext}</b></div></div>
      <p class="s5n">Foyer de l’incendie : ${['RDC', 'Étage 1', 'Étage 2'][SX.ff(ig)]}, case ${SX.fx(ig)},${SX.fy(ig)}. <a href="#" id="fy" style="color:#00e5ff">Le changer</a></p>
      <label style="display:flex;justify-content:space-between;align-items:center;margin:8px 0">Exigence de stabilité au feu<select id="rq" style="padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e">${[30, 60, 90, 120].map(v => `<option value="${v}">SF ${v} min</option>`).join('')}</select></label>
      ${warn.length ? '<ul>' + warn.map(w => '<li>' + SX.esc(w) + '</li>').join('') + '</ul>' : '<p class="s5n">Tout est en place pour le test.</p>'}
      <div class="s5a"><button id="go">🔥 Plan terminé : tester la résistance</button><button id="bk" class="o">Continuer la conception</button></div>`);
    m.querySelector('#rq').value = localStorage.getItem('s5req') || 60;
    m.querySelector('#nx').onclick = m.querySelector('#bk').onclick = () => m.remove();
    m.querySelector('#fy').onclick = e => { e.preventDefault(); m.remove(); tool = 'foyer'; info('Touchez la pièce où le feu démarre'); };
    m.querySelector('#go').onclick = () => { localStorage.setItem('s5req', m.querySelector('#rq').value); m.remove(); D.done = true; SX.rebuildAll(); ui(); showReport(runTest(+m.querySelector('#rq').value || 60)); };
  }
  function infoText() {
    const nm = (D.done ? '✔ Plan terminé · ' : '') + ['RDC', 'Étage 1', 'Étage 2'][cur];
    if (!tool) return nm + ' · choisissez un outil en bas';
    const names = { 'site:select': 'Touchez un objet du site pour le modifier', 'site:erase': 'Touchez un objet ou une route pour l’effacer', room: 'Glissez pour tracer une pièce', wall: 'Glissez pour tracer un mur', erase: 'Glissez pour effacer', select: 'Touchez un meuble pour le modifier', door: 'Touchez un mur pour poser la porte', window: 'Touchez un mur pour poser la fenêtre', stairs: 'Touchez le sol pour poser un escalier', pillar: 'Touchez le sol pour poser un poteau' };
    return nm + ' · ' + (names[tool] || (tool.startsWith('site:') ? 'Touchez le terrain pour placer' : tool.startsWith('item:') ? 'Touchez pour placer · R pour pivoter' : tool.startsWith('pp:') ? 'Touchez pour placer la personne' : 'Touchez pour placer'));
  }
  function shot() {
    SX.R.render(SX.S, SX.cam); const a = document.createElement('a'); a.href = SX.R.domElement.toDataURL('image/png'); a.download = 'sentinelle-5d.png'; a.click();
  }
  function modal(html) {
    let m = document.getElementById('s5new'); if (!m) { m = document.createElement('div'); m.id = 's5new'; document.body.appendChild(m); }
    m.innerHTML = `<div class="s5card">${html}</div>`; m.hidden = false; m.onclick = e => { if (e.target === m) m.remove(); }; return m;
  }
  function tplDialog() {
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Nouveau bâtiment</h2><div class="s5tp">${TPLS.map((t, i) => `<button data-i="${i}">${t.n}<small>${t.sub}</small></button>`).join('')}</div><p class="s5n">Un nouveau bâtiment remplace le plan actuel. Vous pouvez annuler avec ↶.</p>`);
    m.querySelector('#nx').onclick = () => m.remove();
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const t = TPLS[+b.dataset.i]; m.remove(); newBuilding(t.w, t.h, t.cs, t.n, t.f); });
  }
  function matDialog() {
    const opts = Object.entries(SX.MAT).map(([k, v]) => `<option value="${k}">${v[0]} (≈ ${v[1]} min)</option>`).join('');
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Matériaux de structure</h2><p class="s5n">La résistance au feu de la structure dépend du matériau de chaque niveau.</p>${[0, 1, 2].map(f => `<label style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin:8px 0">${['RDC', 'Étage 1', 'Étage 2'][f]}<select data-f="${f}" style="padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e">${opts}</select></label>`).join('')}<div class="s5a"><button id="ok">Appliquer</button></div>`);
    m.querySelectorAll('select').forEach(s => s.value = SX.mats[+s.dataset.f]);
    m.querySelector('#nx').onclick = () => m.remove();
    m.querySelector('#ok').onclick = () => { m.querySelectorAll('select').forEach(s => SX.mats[+s.dataset.f] = s.value); m.remove(); SX.rebuildAll(); };
  }
  function cfg() {
    const m = modal(`<button class="s5x" id="nx">✕</button><h2>Réglages</h2>
      <label style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin:8px 0">Exigence de stabilité au feu<select id="rq" style="padding:8px;border-radius:10px;background:#0d1c3d;color:#dbe8ff;border:1px solid #1d3a6e">${[30, 60, 90, 120].map(v => `<option value="${v}">SF ${v} min</option>`).join('')}</select></label>
      <label style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin:8px 0">Foyer de l’incendie<button class="s5btn" id="ig" style="min-width:140px">Choisir sur le plan</button></label>
      <p class="s5n">Taille d’une case : ${SX.CS} m. Le foyer se place en touchant le plan après avoir choisi « Choisir sur le plan ».</p>`);
    m.querySelector('#rq').value = localStorage.getItem('s5req') || 60;
    m.querySelector('#rq').onchange = e => localStorage.setItem('s5req', e.target.value);
    m.querySelector('#nx').onclick = () => m.remove();
    m.querySelector('#ig').onclick = () => { m.remove(); tool = 'foyer'; info('Touchez la pièce où le feu démarre'); };
  }
  const stampPrev = stamp;
  const stamp2 = (f, x, y) => { if (tool === 'foyer') { SX.setIG(SX.id(f, x, y)); tool = 'select'; ui(); hint('Foyer déplacé'); return; } stampPrev(f, x, y); };
  // remplace stamp dans le gestionnaire de tap
  const tapPrev = SX.onTap;
  SX.onTap = e => {
    if (on) { const c = SX.cellAt(e); if (c) { if (c[0] !== cur) setFloor(c[0]); stamp2(c[0], c[1], c[2]); } return true; }
    return prevTap ? prevTap(e) : false;
  };

  function open() {
    if (on) return; on = true; mode3 = true; root.hidden = false; tool = tool || 'room';
    ['ui', 'tb', 'top', 'lg', 'in', 'uit', 'dmo', 'st', 'sm'].forEach(i => { const e = $(i); if (e) { e.dataset.s5 = e.style.display; e.style.display = 'none'; } });
    SX.setGhost(true); SX.rd = Math.max(SX.rd, 50);
    applyVis(); ui();
  }
  function close() {
    if (!on) return; if (window.SXE) try { SXE.setVis(false); } catch (e) { }
    if (window.SXR) try { SXR.leave(); } catch (e) { console.error(e); } on = false; root.hidden = true; drag = null;
    ['ui', 'tb', 'top', 'lg', 'in', 'uit', 'dmo', 'st', 'sm'].forEach(i => { const e = $(i); if (e) e.style.display = e.dataset.s5 || ''; });
    if (ghostM) while (ghostM.children.length) ghostM.remove(ghostM.children[0]);
    const ex = $('ex'); if (ex && ex.dataset.old !== undefined && !mode3) ex.value = ex.dataset.old;
    mode3 = true; for (let f = 0; f < NF; f++) if (SX.FL[f]) SX.FL[f].visible = true; SX.layout();
  }
  // bouton d'accès
  const btn = SX.addTool('🏗️', 'Studio de conception Sentinelle 5D', open);

  return {
    x: { setTool(t) { tool = t; ui(); }, get on() { return on; }, get FG() { return FG; }, push, rectWalls, lineWalls, setWall, fits, byId, calc, refresh, newBuilding, TPLS, showReport, hint, ui, rooms, cellsOf, inb, key, eraseRect, clearCell, get cur() { return cur; }, get D() { return D; }, set D(v) { D = v; }, setFloor, setMode, get mode3() { return mode3; }, get tool() { return tool; }, close },
    get on() { return on; }, open, close, refresh, adjustFire, runTest, undo, get D() { return D; }, CAT,
    dump: () => D.fur.length || D.win.length || D.done || (D.site && (D.site.objs.length || D.site.roads.length)) || Object.keys(D.door).length ? JSON.parse(JSON.stringify(D)) : undefined,
    load: o => { D = o && o.v ? JSON.parse(JSON.stringify(o)) : blank(); hist = []; redo = []; selItem = null; },
  };
})();
