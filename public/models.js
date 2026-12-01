/* SENTINEL 3D — modèles 3D réalistes (procéduraux, sans fichier externe).
   Personnes à l'échelle humaine (1,75 m), engins et matériel aux dimensions réelles.
   Exposé : window.SXM */
(() => {
  'use strict';
  const T = THREE;
  const matCache = {}, geoCache = {};
  const mat = (c, o) => {
    const k = c + JSON.stringify(o || {});
    return matCache[k] || (matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .72, metalness: .05 }, o || {})));
  };
  const geo = (k, f) => geoCache[k] || (geoCache[k] = f());
  const cyl = (rt, rb, h, n = 14) => geo('c' + [rt, rb, h, n], () => new T.CylinderGeometry(rt, rb, h, n));
  const box = (w, h, d) => geo('b' + [w, h, d], () => new T.BoxGeometry(w, h, d));
  const sph = (r, a = 14, b = 10) => geo('s' + [r, a, b], () => new T.SphereGeometry(r, a, b));
  const part = (g, ge, m, x, y, z, rx, ry, rz) => {
    const o = new T.Mesh(ge, m); o.position.set(x || 0, y || 0, z || 0);
    if (rx) o.rotation.x = rx; if (ry) o.rotation.y = ry; if (rz) o.rotation.z = rz;
    g.add(o); return o;
  };
  const REFL = () => mat(0xe6ecef, { roughness: .25, metalness: .6 });
  const GLASS = () => mat(0x10202c, { roughness: .1, metalness: .85 });

  // ---------- Silhouette humaine articulée ----------
  const LOOKS = {
    pomp: { jacket: 0xc2a05a, pants: 0x8d7240, helmet: 0xece6d3, scba: true },
    med: { jacket: 0xe65100, pants: 0x37474f, helmet: 0xffffff, scba: false },
    civ0: { jacket: 0x3a6ea5, pants: 0x2b2f3a }, civ1: { jacket: 0xd9d4c7, pants: 0x4a4036 },
    civ2: { jacket: 0x7b5ea7, pants: 0x222831 }, civ3: { jacket: 0x5f7f5a, pants: 0x394150 }
  };
  const SKIN = [0x8d5a3b, 0x6b4128, 0xa06a45, 0x5a3825];
  function human(look, seed) {
    const L = typeof look === 'string' ? LOOKS[look] : look, s = seed || 0;
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const skin = mat(SKIN[s % SKIN.length], { roughness: .6 }), jm = mat(L.jacket), pm = mat(L.pants), dark = mat(0x16181b, { roughness: .9 });
    const pomp = !!L.helmet;
    // jambes (pivot à la hanche)
    const mkLeg = x => {
      const p = new T.Group(); p.position.set(x, .93, 0);
      part(p, cyl(.095, .075, .86), pm, 0, -.43, 0);
      part(p, box(.13, .09, .28), dark, 0, -.9, .05);
      if (pomp) part(p, cyl(.098, .098, .045), REFL(), 0, -.5, 0);
      body.add(p); return p;
    };
    const legL = mkLeg(-.1), legR = mkLeg(.1);
    // tronc
    const tw = pomp ? .46 : .41, td = pomp ? .27 : .23;
    part(body, box(tw, .58, td), jm, 0, 1.2, 0);
    part(body, box(tw * .95, .1, td * 1.02), pm, 0, .94, 0);
    if (pomp) { part(body, box(tw * 1.02, .06, td * 1.05), REFL(), 0, 1.13, 0); part(body, box(tw * 1.02, .06, td * 1.05), REFL(), 0, 1.3, 0); }
    // bras (pivot à l'épaule)
    const mkArm = x => {
      const p = new T.Group(); p.position.set(x, 1.45, 0);
      part(p, sph(.075), jm, 0, 0, 0);
      part(p, cyl(.065, .052, .6), jm, 0, -.3, 0);
      if (pomp) part(p, cyl(.067, .067, .04), REFL(), 0, -.38, 0);
      part(p, sph(.06), pomp ? dark : skin, 0, -.64, 0);
      body.add(p); return p;
    };
    const armL = mkArm(-tw / 2 - .07), armR = mkArm(tw / 2 + .07);
    // cou et tête
    part(body, cyl(.05, .055, .08), skin, 0, 1.52, 0);
    const head = new T.Group(); head.position.set(0, 1.65, 0); body.add(head);
    const h = part(head, sph(.112), skin, 0, 0, 0); h.scale.set(.95, 1.12, 1);
    if (pomp) {
      part(head, geo('helm', () => new T.SphereGeometry(.155, 18, 12, 0, Math.PI * 2, 0, Math.PI * .56)), mat(L.helmet, { roughness: .35, metalness: .15 }), 0, .015, 0);
      part(head, cyl(.19, .19, .012, 20), mat(L.helmet, { roughness: .4 }), 0, .02, -.02);
      part(head, box(.24, .05, .02), mat(0xb71c1c), 0, .085, .15);
      part(head, box(.2, .1, .03), GLASS(), 0, -.02, .13);
    } else {
      part(head, geo('hair', () => new T.SphereGeometry(.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * .5)), mat(0x15110e, { roughness: .95 }), 0, .015, -.005);
    }
    // ARI : deux bouteilles sur le dos
    if (L.scba) {
      part(body, box(.3, .42, .06), dark, 0, 1.22, -td / 2 - .03);
      part(body, cyl(.075, .075, .55), mat(0x9aa7ae, { metalness: .6, roughness: .3 }), -.08, 1.2, -td / 2 - .11);
      part(body, cyl(.075, .075, .55), mat(0x9aa7ae, { metalness: .6, roughness: .3 }), .08, 1.2, -td / 2 - .11);
      part(body, sph(.035), mat(0xffc400), 0, 1.5, -td / 2 - .1);
    }
    g.userData = { legL, legR, armL, armR, body, head };
    return g;
  }
  function walk(h, phase, amp) {
    const u = h.userData; if (!u) return;
    u.legL.rotation.x = Math.sin(phase) * amp; u.legR.rotation.x = -Math.sin(phase) * amp;
    u.armL.rotation.x = -Math.sin(phase) * amp * .8; u.armR.rotation.x = Math.sin(phase) * amp * .8;
  }

  // ---------- Fusion en une seule géométrie colorée (pour les foules instanciées) ----------
  function merged(group) {
    group.updateMatrixWorld(true);
    const P = [], N = [], C = [];
    group.traverse(o => {
      if (!o.isMesh) return;
      let ge = o.geometry.clone(); ge.applyMatrix4(o.matrixWorld);
      if (ge.index) ge = ge.toNonIndexed(); ge.computeVertexNormals();
      const p = ge.attributes.position.array, n = ge.attributes.normal.array, c = o.material.color;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); }
      for (let i = 0; i < p.length / 3; i++) C.push(c.r, c.g, c.b);
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return out;
  }

  // ---------- Drones et robot ----------
  function drone(kind) {
    const g = new T.Group(), rotors = [], leds = [];
    const dark = mat(0x23272e, { roughness: .45, metalness: .35 });
    if (kind === 'robot') {
      const y = mat(0xf2b705, { roughness: .5, metalness: .2 }), tread = mat(0x101214, { roughness: .95 });
      part(g, box(.5, .16, .34), y, 0, .17, 0);
      [-1, 1].forEach(s => {
        part(g, box(.56, .13, .1), tread, s * .22, .09, 0).rotation.y = Math.PI / 2;
        [-.2, 0, .2].forEach(z => part(g, cyl(.055, .055, .1), dark, s * .22, .09, z, 0, 0, Math.PI / 2));
      });
      part(g, cyl(.02, .02, .2), dark, -.18, .36, -.1);
      const arm = part(g, cyl(.018, .018, .3), dark, .08, .3, .05, .5, 0, 0);
      const cam = part(g, sph(.045), dark, .08, .4, .17); part(g, cyl(.016, .016, .03), mat(0x0a0a0a), .08, .4, .21, Math.PI / 2, 0, 0);
      leds.push(part(g, sph(.012), mat(0x39ff88, { emissive: 0x39ff88, emissiveIntensity: 1 }), .2, .26, .16));
      g.userData = { rotors, leds, cam, crawler: true };
      return g;
    }
    const hex = kind === 'therm', n = hex ? 6 : 4, R = hex ? .36 : .27;
    const acc = hex ? mat(0x1976d2, { roughness: .4, metalness: .3 }) : mat(0xff6d00, { roughness: .45, metalness: .25 });
    part(g, box(hex ? .24 : .18, .07, hex ? .24 : .18), dark, 0, .09, 0);
    part(g, box(hex ? .2 : .14, .03, hex ? .2 : .14), acc, 0, .14, 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (n === 4 ? Math.PI / 4 : 0), ar = new T.Group(); ar.rotation.y = -a; g.add(ar);
      part(ar, cyl(.014, .014, R), dark, R / 2, .1, 0, 0, 0, Math.PI / 2);
      part(ar, cyl(.03, .03, .05), dark, R, .12, 0);
      const rot = new T.Group(); rot.position.set(R, .16, 0); ar.add(rot);
      part(rot, cyl(.13, .13, .004, 24), mat(0xaab4bd, { transparent: true, opacity: .28, roughness: .3 }), 0, 0, 0);
      part(rot, box(.26, .006, .022), dark, 0, .003, 0);
      rotors.push(rot);
      part(ar, cyl(.01, .01, .09), dark, R, .03, 0);
    }
    const cam = new T.Group(); cam.position.set(0, .05, .09); g.add(cam);
    part(cam, sph(hex ? .06 : .045), dark, 0, 0, 0);
    part(cam, cyl(.022, .022, .04), mat(0x050505, { metalness: .9, roughness: .1 }), 0, 0, .05, Math.PI / 2, 0, 0);
    if (hex) part(cam, cyl(.018, .018, .03), mat(0xb71c1c, { emissive: 0x7f0000 }), .05, 0, .04, Math.PI / 2, 0, 0);
    [-1, 1].forEach(s => { part(g, cyl(.008, .008, .1), dark, s * .08, .02, .07, 0, 0, s * .25); part(g, cyl(.008, .008, .1), dark, s * .08, .02, -.07, 0, 0, s * .25); });
    leds.push(part(g, sph(.014), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, .1, .11));
    leds.push(part(g, sph(.014), mat(0xff1744, { emissive: 0xff1744, emissiveIntensity: 1 }), 0, .1, -.11));
    g.userData = { rotors, leds, cam };
    return g;
  }
  function spin(d, dt, on) {
    const u = d.userData; if (!u || !u.rotors) return;
    u.rotors.forEach((r, i) => { r.rotation.y += (i % 2 ? -1 : 1) * dt * (on ? 60 : 0); });
  }

  // ---------- Engins ----------
  function wheel(g, x, y, z, r, w) {
    part(g, cyl(r, r, w, 18), mat(0x111214, { roughness: .95 }), x, y, z, 0, 0, Math.PI / 2);
    part(g, cyl(r * .55, r * .55, w + .02, 14), mat(0x9aa0a6, { metalness: .7, roughness: .35 }), x, y, z, 0, 0, Math.PI / 2);
  }
  function lights(g, y, z, n, w, col) {
    for (let i = 0; i < n; i++) part(g, box(w / n * .8, .1, .16), mat(col, { emissive: col, emissiveIntensity: .9 }), -w / 2 + (i + .5) * (w / n), y, z);
  }
  function truck(kind) {
    const g = new T.Group();
    const red = mat(0xc41e1e, { roughness: .35, metalness: .25 }), gray = mat(0x8a9096, { roughness: .6, metalness: .4 });
    if (kind === 'vsav') {
      const wh = mat(0xf4f6f7, { roughness: .35, metalness: .15 });
      part(g, box(2.2, .35, 5.6), mat(0x20242a), 0, .55, 0);
      part(g, box(2.2, 1.95, 3.3), wh, 0, 1.75, -1.1);
      part(g, box(2.1, 1.35, 1.7), wh, 0, 1.38, 1.85);
      part(g, box(2.0, .75, .08), GLASS(), 0, 1.75, 2.72);
      part(g, box(2.22, .22, 5.0), mat(0xff6d00), 0, 1.15, -.2);
      part(g, box(.7, .16, .06), mat(0x2e7d32), 1.12, 2.1, -1.1); part(g, box(.16, .7, .06), mat(0x2e7d32), 1.12, 2.1, -1.1);
      part(g, box(.7, .16, .06), mat(0x2e7d32), -1.12, 2.1, -1.1); part(g, box(.16, .7, .06), mat(0x2e7d32), -1.12, 2.1, -1.1);
      lights(g, 2.82, -.2, 2, 1.7, 0x2979ff); lights(g, 2.45, 2.74, 3, 1.4, 0x2979ff);
      [1.8, -1.6].forEach(z => { wheel(g, -1.0, .5, z, .5, .3); wheel(g, 1.0, .5, z, .5, .3); });
      g.userData = { len: 5.6 }; return g;
    }
    // FPT (camion pompe) et EPA (échelle aérienne)
    part(g, box(2.4, .4, 8), mat(0x1c1f24), 0, .62, 0);
    part(g, box(2.5, 1.9, 2.0), red, 0, 1.75, 2.9);
    part(g, box(2.4, .85, .08), GLASS(), 0, 2.1, 3.92);
    part(g, box(2.5, 2.1, 5.2), red, 0, 1.9, -.9);
    for (let i = 0; i < 3; i++) { part(g, box(.05, 1.4, 1.3), gray, 1.27, 1.7, -2.4 + i * 1.5); part(g, box(.05, 1.4, 1.3), gray, -1.27, 1.7, -2.4 + i * 1.5); }
    part(g, box(2.52, .14, 8), mat(0xffd600, { roughness: .4 }), 0, 1.15, 0);
    part(g, box(2.52, .07, 8), mat(0xffffff, { roughness: .4 }), 0, 1.3, 0);
    lights(g, 2.95, 3.0, 4, 2.0, 0x2979ff); lights(g, 3.0, -2.9, 2, 1.6, 0x2979ff);
    [3.1, -.6, -2.6].forEach(z => { wheel(g, -1.15, .55, z, .55, .36); wheel(g, 1.15, .55, z, .55, .36); });
    if (kind === 'epa') {
      part(g, cyl(.6, .7, .4), gray, 0, 3.1, -1.4);
      const lad = new T.Group(); lad.position.set(0, 3.4, -1.4); lad.rotation.x = -.62; g.add(lad);
      [-.35, .35].forEach(x => part(lad, box(.07, .12, 14), gray, x, 0, 7));
      for (let i = 0; i < 28; i++) part(lad, box(.7, .04, .04), gray, 0, 0, .3 + i * .5);
      part(lad, box(1.0, .5, .9), mat(0xbdbdbd, { metalness: .5 }), 0, .1, 14.2);
      [-1.2, 1.2].forEach(x => part(g, box(.1, .1, .9), gray, x, .35, -2.2).rotation.y = 0);
    } else {
      part(g, box(.14, .14, 6.0), gray, -.75, 3.1, -.9); part(g, box(.14, .14, 6.0), gray, .75, 3.1, -.9);
      for (let i = 0; i < 12; i++) part(g, box(1.5, .05, .05), gray, 0, 3.12, -3.5 + i * .5);
      part(g, cyl(.4, .4, .9, 16), mat(0xb0b6bb, { metalness: .6, roughness: .35 }), 0, 3.05, -3.7, 0, 0, Math.PI / 2);
    }
    g.userData = { len: 8 }; return g;
  }

  // ---------- Matériel ----------
  function equip(kind) {
    const g = new T.Group(), VIS = { ext: 2.4, sec: 2.4, bra: 1.8, hyd: 2.3, col: 2.0, eau: 1.2 }[kind] || 1;
    const red = mat(0xc41e1e, { roughness: .35, metalness: .2 }), steel = mat(0x9aa3aa, { roughness: .35, metalness: .7 });
    const ring = mat({ ext: 0xff5252, sec: 0xffffff, bra: 0xb388ff, hyd: 0x3d8bff, col: 0xff7043, eau: 0x00b0ff }[kind] || 0xffffff, { emissive: 0x111111 });
    let inner = new T.Group();
    if (kind === 'ext') {
      part(inner, cyl(.075, .075, .42), red, 0, .25, 0); part(inner, sph(.075), red, 0, .46, 0);
      part(inner, cyl(.025, .025, .09), mat(0x111111), 0, .53, 0); part(inner, box(.16, .025, .03), mat(0x111111), .03, .57, 0);
      part(inner, cyl(.012, .012, .3), mat(0x111111), .09, .3, 0, 0, 0, .35);
      part(inner, cyl(.077, .077, .06), mat(0xffd600), 0, .3, 0);
    } else if (kind === 'sec') {
      part(inner, box(.36, .24, .13), mat(0xf4f6f7, { roughness: .4 }), 0, .2, 0);
      part(inner, box(.16, .05, .005), mat(0x2e7d32), 0, .2, .068); part(inner, box(.05, .16, .005), mat(0x2e7d32), 0, .2, .068);
      part(inner, box(.14, .03, .03), mat(0x111111), 0, .34, 0);
    } else if (kind === 'bra') {
      const al = mat(0xcfd8dc, { metalness: .8, roughness: .3 });
      part(inner, box(.55, .06, 1.9), mat(0xff7043, { roughness: .8 }), 0, .78, 0);
      [-.27, .27].forEach(x => part(inner, box(.04, .05, 1.95), al, x, .74, 0));
      [-.7, .7].forEach(z => { part(inner, box(.5, .04, .04), al, 0, .4, z, 0, 0, .5); part(inner, box(.5, .04, .04), al, 0, .4, z, 0, 0, -.5); wheel(inner, -.25, .1, z, .1, .05); wheel(inner, .25, .1, z, .1, .05); });
      [-.3, .1, .5].forEach(z => part(inner, box(.6, .015, .06), mat(0x212121), 0, .82, z));
    } else if (kind === 'hyd') {
      part(inner, cyl(.12, .14, .62), mat(0xd32f2f, { roughness: .4, metalness: .3 }), 0, .34, 0);
      part(inner, sph(.125), mat(0xd32f2f, { roughness: .4 }), 0, .66, 0);
      part(inner, cyl(.045, .045, .06), steel, 0, .8, 0);
      [-1, 1].forEach(s => { part(inner, cyl(.055, .055, .1), steel, s * .16, .46, 0, 0, 0, Math.PI / 2); part(inner, cyl(.04, .04, .03), mat(0x222222), s * .22, .46, 0, 0, 0, Math.PI / 2); });
      part(inner, cyl(.14, .14, .03), mat(0xffd600), 0, .18, 0);
    } else if (kind === 'col') {
      part(inner, cyl(.045, .045, 1.5), red, 0, .75, 0);
      [.35, .85].forEach(y => { part(inner, cyl(.07, .07, .09), steel, .0, y, .05, Math.PI / 2, 0, 0); part(inner, cyl(.05, .05, .03), mat(0x222222), 0, y, .11, Math.PI / 2, 0, 0); });
      part(inner, box(.16, .12, .03), mat(0xffd600), 0, 1.45, .05); part(inner, box(.1, .05, .1), steel, 0, 1.52, 0);
    } else if (kind === 'eau') {
      part(inner, cyl(.9, .95, .3, 28), mat(0xb0bec5, { roughness: .7 }), 0, .15, 0);
      part(inner, cyl(.85, .85, .02, 28), mat(0x1e88e5, { roughness: .05, metalness: .3, transparent: true, opacity: .8 }), 0, .29, 0);
    } else if (kind === 'fpt' || kind === 'vsav' || kind === 'epa') {
      const t = truck(kind); t.rotation.y = Math.PI; return t;
    } else return null;
    inner.scale.setScalar(VIS); g.add(inner);
    part(g, cyl(.55 * Math.min(VIS, 1.6), .55 * Math.min(VIS, 1.6), .02, 24), ring, 0, .015, 0);
    return g;
  }

  // ---------- Foule instanciée (personnes de la simulation) ----------
  let crowd = null;
  function initCrowd() {
    if (crowd || !window.SX) return;
    const S = SX.S;
    S.add(new T.HemisphereLight(0xd5e6ff, 0x1a2233, .95));
    const sun = new T.DirectionalLight(0xffffff, .85); sun.position.set(40, 80, 30); S.add(sun);
    const mk = (look, seed) => {
      const m = new T.InstancedMesh(merged(human(look, seed)), new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: .05 }), 400);
      m.frustumCulled = false; m.count = 0; S.add(m); return m;
    };
    crowd = { pomp: mk('pomp', 0), civ: [mk('civ0', 0), mk('civ1', 1), mk('civ2', 2), mk('civ3', 3)], o: new T.Object3D(), c: new T.Color() };
  }
  const VIS_H = 1.5;
  function drawPeople(pp, P, ring, pal) {
    initCrowd(); if (!crowd) return;
    const now = performance.now() / 1000, cnt = { pomp: 0, c0: 0, c1: 0, c2: 0, c3: 0 }, o = crowd.o;
    let r = 0;
    pp.forEach((p, i) => {
      if (p.st === 2) { o.position.set(0, -50, 0); o.scale.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrix(); ring.setMatrixAt(i, o.matrix); return; }
      const a = P(p.c); let moving = false;
      if (p.n >= 0 && p.p > 0) { const b = P(p.n); const dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) + Math.abs(dz) > 1e-4) p._hd = Math.atan2(dx, dz); a.lerp(b, Math.min(1, p.p)); moving = p.st === 0 && p.sg === 0; }
      const down = p.st === 1 || p.sg >= 1;
      o.rotation.order = 'YXZ'; o.rotation.set(down ? -Math.PI / 2 : (moving ? .07 : 0), (p._hd || 0) + (down ? (i % 5) * .6 : 0), 0);
      o.position.set(a.x, a.y - .15 + (down ? .15 : moving ? Math.abs(Math.sin(now * 7 + i)) * .05 : 0), a.z);
      o.scale.setScalar(VIS_H); o.updateMatrix();
      const key = p.k === 'pomp' ? 'pomp' : 'c' + (i % 4), mesh = key === 'pomp' ? crowd.pomp : crowd.civ[i % 4];
      mesh.setMatrixAt(cnt[key]++, o.matrix);
      o.position.y = a.y - .1; o.rotation.set(0, 0, 0); o.scale.setScalar(1.1); o.updateMatrix(); ring.setMatrixAt(i, o.matrix);
      crowd.c.copy(p.st === 1 ? pal[2] : p.k === 'pomp' ? pal[1] : p.sg === 1 ? pal[3] : p.sg === 2 ? pal[4] : pal[0]); ring.setColorAt(i, crowd.c);
    });
    crowd.pomp.count = cnt.pomp; crowd.civ.forEach((m, k) => { m.count = cnt['c' + k]; });
    [crowd.pomp, ...crowd.civ].forEach(m => { m.instanceMatrix.needsUpdate = true; });
    ring.count = pp.length; ring.instanceMatrix.needsUpdate = true; if (ring.instanceColor) ring.instanceColor.needsUpdate = true;
  }

  window.SXM = { human, walk, drone, spin, truck, equip, drawPeople, LOOKS, mat };
})();
