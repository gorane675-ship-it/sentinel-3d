/* SENTINELLE 5D — Catalogue sapeurs-pompiers, secours, embarcations, plans d'eau, poids lourds et autoroute. */
(() => {
  const E = SXE, H = E.H, T = H.T, { bx, cy, sp, roof, car, person, wheel } = H, PI = Math.PI, R = E.register;
  const GL = { color: 0x24323f, roughness: .15, metalness: .4 }, LIT = { emissive: 0x112266 };
  // ───── briques communes
  function truck(g, o) {
    const L = o.L || 7, W = o.W || 2.5, cab = o.cab || 0xc62828, body = o.body || 0xc62828, cl = L * .28;
    bx(g, cl, 2.3, W, L / 2 - cl / 2, .55, 0, cab); bx(g, .1, 1.0, W * .9, L / 2 + .02, 1.55, 0, 0x24323f, GL);
    bx(g, L - cl, o.bh || 2.2, W, -cl / 2, .75, 0, body); if (o.stripe) bx(g, L - cl + .02, .2, W + .02, -cl / 2, 1.3, 0, o.stripe);
    if (o.bar !== false) bx(g, cl * .5, .18, W * .7, L / 2 - cl / 2, 2.85, 0, 0x2962ff, LIT);
    const ax = o.axles || [L / 2 - cl / 2, -L / 2 + 1.4]; ax.forEach(x => [1, -1].forEach(s => wheel(g, .5, x, s * (W / 2 - .1))));
  }
  const trailer = (g, L, c) => { bx(g, L, 2.9, 2.55, 0, .9, 0, c); [-1, -2.4, -3.8].forEach((d, i) => [1, -1].forEach(s => wheel(g, .5, -L / 2 + 1.2 + i * 1.3, s * 1.1))); };
  const motoc = (g, c, c2) => { bx(g, 1.9, .3, .25, 0, .45, 0, 0x37474f); bx(g, .55, .45, .32, .1, .75, 0, c); bx(g, .5, .3, .34, -.5, .7, 0, c2 || c); wheel(g, .33, .75, 0); wheel(g, .33, -.75, 0); bx(g, .06, .6, .6, .85, .85, 0, 0x222222); bx(g, .3, .12, .3, .1, 1.3, 0, 0x2962ff, LIT); };
  // ───── Engins pompiers
  R('Engins', 'fpt', 'FPT fourgon pompe-tonne', '🚒', 5, g => truck(g, { L: 7.8, stripe: 0xfafafa }), true);
  R('Engins', 'epa', 'EPA échelle aérienne', '🪜', 8, g => { truck(g, { L: 10, W: 2.5, bh: 1.4, stripe: 0xfafafa, axles: [3.6, -.5, -3.6] }); const l = bx(g, 14, .3, .6, -1.5, 0, 0, 0xcfd3d6); l.rotation.z = .35; l.position.set(1.8, 3.8, 0); [0, 1].forEach(i => { const r = bx(g, 14, .08, .08, 0, 0, i ? .3 : -.3, 0x9aa3ab); r.rotation.z = .35; r.position.set(1.8, 4.0, 0); }); bx(g, 1, .6, .8, -3.2, 2.3, 0, 0xb71c1c); }, true);
  R('Engins', 'ccf', 'CCF feux de forêt', '🔥', 5, g => { truck(g, { L: 6.4, bh: 1.6, stripe: 0xfafafa }); cy(g, 1.05, 4, -1.3, 1.8, 0, 0xb71c1c, { metalness: .3 }, 'x'); }, true);
  R('Engins', 'cit_pomp', 'Citerne feux urbains', '🛢️', 7, g => { truck(g, { L: 9, bh: .4, stripe: 0xfafafa, axles: [3.4, -2.4, -3.8] }); cy(g, 1.1, 5.6, -1.6, 1.15, 0, 0xc62828, { metalness: .5, roughness: .3 }, 'x'); }, true);
  R('Engins', 'vsav', 'VSAV secours à victime', '🚑', 4, g => { bx(g, 5.4, 2.4, 2.05, -.2, .5, 0, 0xfafafa); bx(g, 1.9, 1.8, 2.0, 2.7, .5, 0, 0xc62828); bx(g, .06, .9, 1.8, 3.66, 1.3, 0, 0x24323f, GL); bx(g, 5.42, .35, 2.08, -.2, 1.0, 0, 0xc62828); bx(g, .9, .22, .22, 2.7, 2.35, 0, 0x2962ff, LIT); [[2.6, 1], [2.6, -1], [-2, 1], [-2, -1]].forEach(([x, b]) => wheel(g, .4, x, b)); }, true);
  R('Engins', 'vsr', 'VSR secours routier', '🛠️', 5, g => { truck(g, { L: 7, bh: 2.1, stripe: 0xffd600 }); bx(g, 2, .12, 2, -1.6, 2.9, 0, 0x9aa3ab); }, true);
  R('Engins', 'vlcg', 'VL chef de groupe', '🚙', 3, g => { car(g, 4.8, 1.95, 1.75, 0xc62828, { metalness: .4 }); bx(g, 1.2, .2, .3, -.2, 1.85, 0, 0x2962ff, LIT); bx(g, 4.82, .12, 1.97, 0, .55, 0, 0xfafafa); }, true);
  R('Engins', 'fourgon_p', 'Fourgon (VTU)', '🚐', 4, g => { bx(g, 5.4, 1.5, 2, 0, .35, 0, 0xc62828); bx(g, 4.2, .9, 1.95, -.4, 1.6, 0, 0xc62828); bx(g, 4.2, .55, 1.97, -.4, 1.75, 0, 0x24323f, GL); bx(g, .9, .2, .3, 1, 2.5, 0, 0x2962ff, LIT); [[1.8, 1], [1.8, -1], [-1.8, 1], [-1.8, -1]].forEach(([x, b]) => wheel(g, .36, x, b)); }, true);
  R('Engins', 'pc', 'Poste de commandement', '📡', 4, g => { bx(g, 5.4, 2.6, 2.1, -.2, .5, 0, 0xfafafa); bx(g, 1.9, 1.8, 2.0, 2.7, .5, 0, 0xfafafa); bx(g, 5.42, .3, 2.12, -.2, 1.5, 0, 0xc62828); cy(g, .05, 3, -1.5, 3.1, 0, 0x777c80); sp(g, .25, -1.5, 6.2, 0, 0xdfe3e6); [[2.6, 1], [2.6, -1], [-2, 1], [-2, -1]].forEach(([x, b]) => wheel(g, .4, x, b)); }, true);
  R('Engins', 'moto_p', 'Moto d’intervention rapide', '🏍️', 2, g => motoc(g, 0xc62828, 0xfafafa), true);
  R('Engins', 'quad', 'Quad / SSV', '🛻', 2, g => { bx(g, 2.2, .5, 1.3, 0, .35, 0, 0xc62828); bx(g, .8, .6, .9, .3, .85, 0, 0x222222); [[.8, 1], [.8, -1], [-.8, 1], [-.8, -1]].forEach(([x, b]) => wheel(g, .3, x, b * .7)); }, true);
  R('Engins', 'helico', 'Hélicoptère de secours', '🚁', 8, g => { const b = sp(g, 1.3, 0, 2, 0, 0xc62828); b.scale.set(1.5, .9, .9); bx(g, 5, .3, .3, -3.5, 2.2, 0, 0xc62828); bx(g, .1, 1.2, .1, -5.8, 2.2, 0, 0xc62828); [-1, 1].forEach(s => bx(g, 3, .06, .08, 0, .35, s * .9, 0x333333)); const r = new T.Group(); r.position.y = 3.35; bx(r, 9, .05, .3, 0, 0, 0, 0x222222); bx(r, .3, .05, 9, 0, 0, 0, 0x222222); r.userData.rot = 1; g.add(r); bx(g, .2, 1.0, 1.4, 1.5, 1.7, 0, 0x24323f, GL); });
  // ───── Secours d'urgence
  R('Secours', 'samu', 'Ambulance SAMU', '🚑', 4, g => { bx(g, 5.4, 2.4, 2.05, -.2, .5, 0, 0xfafafa); bx(g, 1.9, 1.8, 2.0, 2.7, .5, 0, 0xfafafa); bx(g, .06, .9, 1.8, 3.66, 1.3, 0, 0x24323f, GL); bx(g, 5.42, .3, 2.08, -.2, 1.0, 0, 0x1565c0); bx(g, .1, .8, .3, -.2, 2.7, 0, 0x1565c0); bx(g, .9, .22, .22, 2.7, 2.35, 0, 0x2962ff, LIT); [[2.6, 1], [2.6, -1], [-2, 1], [-2, -1]].forEach(([x, b]) => wheel(g, .4, x, b)); }, true);
  R('Secours', 'smur', 'SMUR (réanimation)', '🏥', 4, g => { bx(g, 5.4, 2.4, 2.05, -.2, .5, 0, 0xfafafa); bx(g, 1.9, 1.8, 2.0, 2.7, .5, 0, 0xfafafa); bx(g, 5.42, .3, 2.08, -.2, 1.0, 0, 0xf9a825); bx(g, .9, .22, .22, 2.7, 2.35, 0, 0x2962ff, LIT); [[2.6, 1], [2.6, -1], [-2, 1], [-2, -1]].forEach(([x, b]) => wheel(g, .4, x, b)); }, true);
  R('Secours', 'police', 'Véhicule de police', '🚓', 3, g => { car(g, 4.5, 1.85, 1.5, 0x263238, { metalness: .5, roughness: .35 }); bx(g, 1.3, .2, .3, -.2, 1.5, 0, 0x2962ff, LIT); bx(g, 4.52, .3, 1.87, 0, .6, 0, 0xfafafa); }, true);
  R('Secours', 'gendarmerie', 'Véhicule de gendarmerie', '👮', 3, g => { car(g, 4.8, 1.95, 1.75, 0x1b5e20, { metalness: .4 }); bx(g, 1.3, .2, .3, -.2, 1.85, 0, 0x2962ff, LIT); }, true);
  R('Secours', 'depanneuse', 'Dépanneuse', '🛻', 5, g => { truck(g, { L: 7, cab: 0xf9a825, body: 0x37474f, bh: .5, bar: true, stripe: null }); const a = bx(g, 4, .2, .3, -1.4, 0, 0, 0xf9a825); a.rotation.z = .6; a.position.set(-2, 2, 0); }, true);
  R('Secours', 'fourgon', 'Fourgon utilitaire', '🚐', 4, g => { bx(g, 5.4, 1.6, 2, 0, .35, 0, 0xf2f2f2); bx(g, 4.2, .9, 1.95, -.4, 1.7, 0, 0xf2f2f2); [[1.8, 1], [1.8, -1], [-1.8, 1], [-1.8, -1]].forEach(([x, b]) => wheel(g, .36, x, b)); }, true);
  // ───── Poids lourds et cars
  R('Véhicules', 'semi', 'Semi-remorque', '🚛', 9, g => { const c = new T.Group(); truck(c, { L: 5, W: 2.5, cab: 0xf9a825, body: 0x37474f, bh: .5, bar: false, axles: [1.6] }); c.position.x = 7.2; g.add(c); trailer(g, 12.5, 0xe0e4e8); bx(g, .4, .5, 2, 2.6, .55, 0, 0x37474f); }, true);
  R('Véhicules', 'car', 'Autocar', '🚌', 7, g => { bx(g, 12, 3, 2.55, 0, .5, 0, 0xf4f4f4); bx(g, 11.6, 1.1, 2.58, 0, 1.6, 0, 0x24323f, GL); bx(g, 12.02, .3, 2.6, 0, .9, 0, 0x1565c0); [[4, 1], [4, -1], [-3.6, 1], [-3.6, -1], [-4.9, 1], [-4.9, -1]].forEach(([x, b]) => wheel(g, .5, x, b * 1.1)); }, true);
  R('Véhicules', 'benne', 'Camion-benne', '🚚', 6, g => { truck(g, { L: 7.5, cab: 0xf9a825, body: 0x546e7a, bh: 1.6, bar: false, axles: [2.8, -1.6, -2.8] }); }, true);
  R('Véhicules', 'tracteur', 'Tracteur / engin agricole', '🚜', 4, g => { bx(g, 3, 1.2, 1.6, 0, .6, 0, 0x2e7d32); bx(g, 1.3, 1.3, 1.4, -.5, 1.8, 0, 0x2e7d32); wheel(g, .8, -1, 1); wheel(g, .8, -1, -1); wheel(g, .5, 1.2, .8); wheel(g, .5, 1.2, -.8); }, true);
  R('Rue', 'glissiere', 'Glissière de sécurité', '〰️', 3, g => { bx(g, 6, .3, .08, 0, .5, 0, 0xb0b5b9, { metalness: .6 }); [-2.5, 0, 2.5].forEach(x => bx(g, .1, .7, .1, x, 0, 0, 0x777c80)); });
  R('Rue', 'portique', 'Portique autoroutier', '🛣️', 8, g => { bx(g, .3, 7, .3, -8, 0, 0, 0x607d8b); bx(g, .3, 7, .3, 8, 0, 0, 0x607d8b); bx(g, 16.3, .5, .4, 0, 6.6, 0, 0x607d8b); bx(g, 3, 1.5, .1, 0, 5, .25, 0x1b5e20); });
  R('Rue', 'peage', 'Péage', '🚧', 6, g => { bx(g, 4, .3, 12, 0, 4.5, 0, 0x546e7a); bx(g, 1.4, 1.6, 2, 0, 0, 0, 0xcfd3d6); bx(g, 1, .15, 3.5, 0, 1.2, -2.8, 0xfafafa); });
  // ───── Personnel
  function sapeur(g, o) {
    const p = new T.Group(); bx(p, .26, .8, .2, 0, 0, 0, o.pants || 0x1c2533); bx(p, .4, .64, .24, 0, .8, 0, o.jacket || 0xc2a15a); sp(p, .12, 0, 1.6, 0, 0xc68642); const h = new T.Mesh(new T.SphereGeometry(.15, 10, 8, 0, PI * 2, 0, PI / 2), H.mat(o.helmet || 0xc62828)); h.position.set(0, 1.63, 0); p.add(h);
    if (o.ari) { cy(p, .12, .6, 0, 1.0, -.2, 0xd0d4d8, { metalness: .5 }); sp(p, .1, 0, 1.56, .1, 0x222222); }
    if (o.vest) bx(p, .42, .3, .26, 0, 1.0, 0, o.vest);
    if (o.s) p.scale.setScalar(o.s); g.add(p); return p;
  }
  R('Pompiers', 'sp', 'Sapeur-pompier', '🧑‍🚒', .6, g => sapeur(g, {}));
  R('Pompiers', 'sp_ari', 'Pompier avec ARI', '😷', .6, g => sapeur(g, { ari: 1, jacket: 0x37474f }));
  R('Pompiers', 'chef', 'Chef de garde', '🎖️', .6, g => sapeur(g, { helmet: 0xfafafa, vest: 0xffd600 }));
  R('Pompiers', 'secouriste', 'Secouriste', '⛑️', .6, g => sapeur(g, { jacket: 0xc62828, helmet: 0xfafafa, pants: 0x263238 }));
  R('Pompiers', 'medecin', 'Médecin / infirmier', '🩺', .6, g => sapeur(g, { jacket: 0x1565c0, helmet: 0xfafafa }));
  R('Pompiers', 'plongeur', 'Plongeur-sauveteur', '🤿', .6, g => sapeur(g, { jacket: 0x111111, pants: 0x111111, helmet: 0xf9a825, ari: 1 }));
  R('Pompiers', 'policier', 'Policier / gendarme', '👮', .6, g => sapeur(g, { jacket: 0x263238, helmet: 0x263238, vest: 0xffd600 }));
  const chien = g => { const d = new T.Group(); bx(d, .7, .3, .28, 0, .35, 0, 0x8d6e63); bx(d, .3, .26, .24, .45, .55, 0, 0x8d6e63); bx(d, .12, .08, .1, .66, .56, 0, 0x222222); [[.25, .1], [.25, -.1], [-.25, .1], [-.25, -.1]].forEach(([x, z]) => bx(d, .08, .35, .08, x, 0, z, 0x6d4c41)); const t = bx(d, .3, .06, .06, -.5, .55, 0, 0x8d6e63); t.rotation.z = .6; g.add(d); return d; };
  R('Pompiers', 'chien', 'Chien de recherche', '🐕', .8, g => chien(g));
  R('Pompiers', 'cyno', 'Cynophile + chien', '🐕‍🦺', 1.5, g => { sapeur(g, { vest: 0xff6d00 }); const d = chien(g); d.position.set(.9, 0, .3); });
  // ───── Matériel
  R('Matériel', 'lance', 'Lance incendie', '🧯', 1, g => { cy(g, .08, 1.2, 0, .1, 0, 0xffd600, null, 'x'); bx(g, .5, .08, .5, -.8, 0, 0, 0xc62828); });
  R('Matériel', 'jet', 'Jet d’eau (lance en action)', '💦', 7, g => { const L = 11; for (let i = 0; i < 14; i++) { const s = sp(g, .13, 0, 1.3, 0, 0xcfeaff, { transparent: true, opacity: .8, roughness: .2 }); s.userData.jt = i; s.userData.jl = L; s.castShadow = false; } cy(g, .1, 1, -.3, 0, 0, 0xffd600, null, 'x'); });
  R('Matériel', 'tuyau', 'Ligne de tuyaux', '🧵', 5, g => { bx(g, 12, .12, .18, 0, 0, 0, 0xe8d84a); [-5.8, 5.8].forEach(x => bx(g, .2, .2, .22, x, 0, 0, 0xb0b5b9)); });
  R('Matériel', 'devidoir', 'Dévidoir', '🎡', 1, g => { cy(g, .55, .3, 0, .3, 0, 0xc62828, null, 'z'); bx(g, 1.3, .08, .5, 0, .1, 0, 0x777c80); });
  R('Matériel', 'motopompe', 'Motopompe', '⚙️', 1.2, g => { bx(g, 1.2, .8, .7, 0, .2, 0, 0xc62828); cy(g, .12, .4, .4, 1.0, 0, 0x555b61); });
  R('Matériel', 'citerne_souple', 'Citerne souple', '🛢', 3, g => { bx(g, 4, .8, 4, 0, 0, 0, 0x2e7d32, { roughness: .6 }); });
  R('Matériel', 'echelle_main', 'Échelle à main', '🪜', 2, g => { [-.25, .25].forEach(z => { const r = bx(g, 6, .06, .06, 0, 0, z, 0xcfd3d6); r.rotation.z = .8; r.position.set(0, 2.2, z); }); });
  R('Matériel', 'desincarcer', 'Lot de désincarcération', '🔧', 1.5, g => { bx(g, 1.2, .3, .7, 0, 0, 0, 0xc62828); bx(g, .9, .15, .15, 0, .45, 0, 0xffd600); bx(g, .15, .15, .9, .2, .3, .4, 0xffd600); });
  R('Matériel', 'brancard', 'Brancard', '🛏️', 1.2, g => { bx(g, 1.9, .1, .6, 0, .75, 0, 0xfafafa); [[-.8, .2], [.8, .2], [-.8, -.2], [.8, -.2]].forEach(([x, z]) => bx(g, .05, .75, .05, x, 0, z, 0x9aa3ab)); });
  R('Matériel', 'barnum', 'Tente / barnum PC', '⛺', 4, g => { bx(g, 5, .1, 4, 0, 2.6, 0, 0xfafafa); [[-2.3, -1.8], [2.3, -1.8], [-2.3, 1.8], [2.3, 1.8]].forEach(([x, z]) => bx(g, .08, 2.6, .08, x, 0, z, 0x777c80)); bx(g, 5, .5, .05, 0, 2.2, 2, 0xc62828); });
  R('Matériel', 'projecteur', 'Projecteur d’éclairage', '🔦', 1, g => { cy(g, .05, 4, 0, 0, 0, 0x777c80); bx(g, .9, .5, .2, 0, 3.8, 0, 0xfafafa, { emissive: 0x777755 }); bx(g, 1, .2, 1, 0, 0, 0, 0x555b61); });
  R('Matériel', 'ventilateur', 'Ventilateur de désenfumage', '🌀', 1.2, g => { cy(g, .6, .35, 0, .5, 0, 0xc62828, null, 'x'); bx(g, .8, .08, .8, 0, 0, 0, 0x555b61); });
  R('Matériel', 'bache', 'Bâche de sauvetage', '🟦', 2, g => { bx(g, 3.5, .03, 3.5, 0, 0, 0, 0xffd600); });
  R('Matériel', 'canon', 'Lance-canon monitor', '🔱', 2, g => { bx(g, .8, .4, .8, 0, 0, 0, 0xc62828); cy(g, .12, 1.4, 0, .4, 0, 0xffd600, null, 'x'); });
  // ───── Eau : embarcations et plans d'eau
  const hull = (g, L, W, h, c, y) => { const sh = new T.Shape(); sh.moveTo(-L / 2, -W / 2); sh.lineTo(L / 2 - W * .9, -W / 2); sh.lineTo(L / 2, 0); sh.lineTo(L / 2 - W * .9, W / 2); sh.lineTo(-L / 2, W / 2); sh.closePath(); const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }), H.mat(c, { roughness: .6 })); m.rotation.x = -PI / 2; m.position.y = y == null ? -.3 : y; m.castShadow = true; g.add(m); return m; };
  R('Eau', 'bateau_pompe', 'Bateau-pompe', '🚤', 8, g => { hull(g, 16, 5, 1.6, 0xc62828); bx(g, 5, 2, 3.6, -1, 1.3, 0, 0xfafafa); bx(g, 4.8, .8, 3.7, -1, 2, 0, 0x24323f, GL); [[3.5, 1], [3.5, -1]].forEach(([x, s]) => cy(g, .12, 1.2, x, 1.3, s * .9, 0xffd600)); bx(g, .8, .2, .3, -1, 3.35, 0, 0x2962ff, LIT); }, true);
  R('Eau', 'vedette', 'Vedette de sauvetage', '🛥️', 5, g => { hull(g, 9, 3, 1, 0xfafafa); bx(g, 3, 1.4, 2.2, -.8, .7, 0, 0xc62828); bx(g, 2.9, .6, 2.3, -.8, 1.2, 0, 0x24323f, GL); bx(g, .7, .2, .3, -.8, 2.1, 0, 0x2962ff, LIT); }, true);
  R('Eau', 'zodiac', 'Canot pneumatique', '🛟', 3, g => { const m = new T.Mesh(new T.TorusGeometry(1, .28, 10, 24), H.mat(0x37474f)); m.scale.set(2.1, 1.2, 1); m.rotation.x = PI / 2; m.position.y = .1; g.add(m); bx(g, 3, .05, 1.5, 0, .1, 0, 0x555b61); bx(g, .5, .5, .3, -1.7, .2, 0, 0x222222); }, true);
  R('Eau', 'jetski', 'Scooter de sauvetage', '🏍', 2, g => { hull(g, 3, 1.1, .45, 0xf9a825, -.1); bx(g, 1, .4, .5, -.2, .35, 0, 0x222222); bx(g, .1, .5, .8, .5, .4, 0, 0x555b61); }, true);
  R('Eau', 'pirogue', 'Pirogue', '🛶', 3, g => { hull(g, 7, 1.1, .5, 0x8d6e63, -.15); }, true);
  R('Eau', 'cargo', 'Cargo', '🚢', 18, g => { hull(g, 60, 11, 5, 0x37474f, -2); bx(g, 8, 8, 10, -22, 3, 0, 0xfafafa); bx(g, 2, 5, 2, -22, 10, 0, 0x555b61); [[-5, 0], [0, 0], [5, 0], [10, 0], [15, 0]].forEach(([x]) => bx(g, 4, 2.6, 8, x, 3, 0, [0xc62828, 0x1565c0, 0x2e7d32, 0xf9a825, 0xc62828][Math.abs(x / 5) | 0])); }, true);
  R('Eau', 'ponton', 'Ponton / quai', '⚓', 6, g => { bx(g, 14, .5, 3, 0, 0, 0, 0x8d6e63); for (let i = -3; i <= 3; i++) bx(g, .3, 1, .3, i * 2, -.6, 1.4, 0x6d4c41); });
  R('Eau', 'bouee', 'Bouée de sauvetage', '⭕', .6, g => { const t = new T.Mesh(new T.TorusGeometry(.35, .1, 8, 18), H.mat(0xd32f2f)); t.rotation.x = PI / 2; t.position.y = .12; g.add(t); });
  R('Eau', 'water:mer', 'Mer (tracer le rivage)', '🌊', 0, () => { });
  R('Eau', 'water:lagune', 'Lagune', '🏝️', 0, () => { });
  R('Eau', 'water:lac', 'Lac / étang', '🏞️', 0, () => { });
  R('Eau', 'road:fleuve', 'Fleuve / rivière', '〰️', 0, () => { });
  R('Routes', 'road:autoroute', 'Autoroute', '🛣', 0, () => { });
})();
// ───── Scènes d'intervention et d'accident
const PI = Math.PI;
SXE.addScene('autoroute', 'Autoroute : poids lourd et car', 'Carambolage, incendie, secours routier, SAMU, glissières', (o, road, s, hw, hh, z0) => {
  const x0 = hw + 8; road('autoroute', [[-hw - 80, z0 + 6], [hw + 260, z0 + 6]]); road('autoroute', [[-hw - 80, z0 - 10], [hw + 260, z0 - 10]]);
  for (let x = x0 - 40; x < x0 + 200; x += 6) o('glissiere', x, z0 - 2, 0);
  o('portique', x0 + 120, z0 - 2, 0);
  const cx = x0 + 90;
  o('semi', cx - 40, z0 + 2, 0, { p: { x: cx + 4, z: z0 + 3, v: 85, d: 0 }, roll: 0 }); o('car', cx - 70, z0 + 6.5, 0, { p: { x: cx - 5, z: z0 + 6.5, v: 95, d: 0 } });
  o('voiture', cx + 25, z0 + 3, 0, { p: { x: cx + 12, z: z0 + 3, v: 30, d: 0 } }); o('impact', cx, z0 + 4, 0, { at: 3.4 }); o('debris', cx + 5, z0 + 4, 0); o('freinage', cx - 14, z0 + 3, 0);
  s.objs.find(q => q.k === 'semi').fire = { at: 4.5 }; s.objs.find(q => q.k === 'car').roll = 1;
  o('flamme', cx + 3, z0 + 3, 0, {}); o('victime', cx + 8, z0 + 8.5, 0);
  o('vsr', cx + 160, z0 - 6.5, PI, { p: { x: cx + 14, z: z0 - 6.5, v: 70, d: 8 } }); o('fpt', cx + 175, z0 - 10, PI, { p: { x: cx + 18, z: z0 - 10, v: 70, d: 9 } }); o('samu', cx + 190, z0 - 6.5, PI, { p: { x: cx + 24, z: z0 - 6.5, v: 70, d: 10 } }); o('police', cx - 20, z0 - 6.5, 0, { p: { x: cx - 8, z: z0 - 6.5, v: 40, d: 7 } });
  for (let i = 0; i < 6; i++) o('plot', cx - 25 - i * 4, z0 + 1.2 + i * .8, 0);
  SX.rd = 90;
});
SXE.addScene('intervention', 'Intervention : feu de bâtiment', 'FPT, échelle aérienne, VSAV, jets, tuyaux, PC, cynophile', (o, road, s, hw, hh, z0) => {
  road('rue2', [[-hw - 40, hh + 14], [hw + 40, hh + 14]]);
  const zf = hh + 9.5;
  o('fpt', -6, zf, 0, { s: 1 }); o('epa', 8, zf, 0); o('vsav', 20, zf, 0); o('pc', -20, zf, 0); o('vlcg', -30, zf + 3, 0); o('moto_p', 32, zf + 2.5, 0);
  o('barnum', 14, zf - 4, 0); o('brancard', 22, zf - 3.5, 0); o('desincarcer', 24, zf - 5, 0); o('projecteur', -12, zf - 4, 0); o('motopompe', -2, zf - 3, 0); o('ventilateur', 3, zf - 7, 0);
  for (let i = 0; i < 3; i++) o('tuyau', -4 + i * 4, zf - 5 - i * 1.5, -.3 + i * .15);
  o('jet', -6, hh + 3.5, -PI / 2, { s: 1 }); o('jet', 4, hh + 3.5, -PI / 2 + .25); o('jet', 14, hh + 4.5, -PI / 2 - .3);
  [-8, -3, 2, 9].forEach((x, i) => o(i % 2 ? 'sp_ari' : 'sp', x, hh + 4.8 + (i % 2), -PI / 2)); o('chef', -18, zf - 3, 0); o('secouriste', 20, zf - 6, 0); o('cyno', 26, zf - 7, 0); o('borne', 0, hh + 12, 0);
  s.objs.push({ id: 9001, k: 'flamme', x: 0, z: 0, a: 0, s: 3 }); s.objs.push({ id: 9002, k: 'fumee', x: 0, z: 0, a: 0, s: 3 });
  o('fpt', hw + 60, zf, PI, { p: { x: hw + 12, z: zf, v: 40, d: 0 } });
  SX.rd = 70;
});
SXE.addScene('lagune', 'Sauvetage sur plan d’eau', 'Lagune, vedette, bateau-pompe, plongeur, ponton, secours', (o, road, s, hw, hh, z0) => {
  const zs = hh + 30; (s.waters || (s.waters = [])).push({ type: 'lagune', pts: [[-hw - 120, zs], [hw + 160, zs - 8], [hw + 200, zs + 90], [hw + 40, zs + 150], [-hw - 100, zs + 120]] });
  o('ponton', hw + 20, zs + 3, 0); o('bateau_pompe', hw + 55, zs + 26, 0.3, { p: { x: hw + 10, z: zs + 60, v: 20, d: 0 } }); o('vedette', hw + 90, zs + 40, 2.9, { p: { x: hw + 40, z: zs + 22, v: 35, d: 1 } });
  o('pirogue', hw + 30, zs + 44, .4, { roll: 1 }); o('plongeur', hw + 22, zs + 6, 0); o('zodiac', hw + 12, zs + 16, .8, { p: { x: hw + 28, z: zs + 40, v: 15, d: 2 } }); o('bouee', hw + 28, zs + 38, 0); o('jetski', hw + 70, zs + 60, 1, { p: { x: hw + 34, z: zs + 44, v: 40, d: 3 } });
  o('vsav', hw + 8, zs - 10.5, 0); o('fpt', hw - 5, zs - 10.5, 0); o('sp', hw + 4, zs - 6.5, 0); o('secouriste', hw + 12, zs - 7, 0); o('cargo', hw + 140, zs + 110, -.4);
  road('rue2', [[-hw - 40, zs - 14], [hw + 90, zs - 14]]);
  SX.rd = 100;
});
