// Il prato: un piccolo gioco a pixel, visto di lato.
// Tieni premuto per annaffiare: l'acqua bagna la terra, e dove la terra è bagnata spuntano e crescono
// piante e fiori. Gli animaletti ci vivono, passeggiano, annusano i fiori; li puoi prendere per la
// collottola e lasciare dove vuoi.
(() => {
  const dlg = document.getElementById("prato"), cv = dlg.querySelector("canvas"), ctx = cv.getContext("2d");
  const buf = document.createElement("canvas"), b = buf.getContext("2d");   // il mondo, a bassa risoluzione
  const bg = document.createElement("canvas"), bgc = bg.getContext("2d");   // cielo e colline, fermi
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // tavolozza: pastelli caldi, contorni scuri ma non neri
  const P = {
    sky: ["#8fcfe3", "#a8dbe6", "#c4e7e6", "#ddf0e2", "#f3f1d8"],
    cloud: "#ffffff", cloudSh: "#dcefef",
    far: "#a7d3b0", farHi: "#bfe0c2", near: "#86c08f", nearHi: "#9fd09a", tree: "#6aa878", treeSh: "#558f66",
    grass: ["#5f9e58", "#71b061", "#86c46c", "#a3d576"], soil: ["#8a6447", "#795739", "#68492f"], wet: ["#735239", "#66482f", "#583e27"],
    water: "#7fd0f0", waterHi: "#d4f2fb", stem: "#4f8f4a", stemHi: "#66a85a", leaf: "#5aa852", leafHi: "#7cc263",
    line: "#2d2a32", heart: "#ff7f9e"
  };
  const FLOWERS = [
    {k: "margherita", petal: "#fbfbf6", core: "#ffcf4a", h: [16, 26]},
    {k: "tulipano", petal: "#ff8fa3", core: "#e86a86", h: [13, 20]},
    {k: "papavero", petal: "#ff6b5b", core: "#3b2d33", h: [18, 30]},
    {k: "campanula", petal: "#8fb4ff", core: "#6d93e6", h: [14, 20]},
    {k: "lavanda", petal: "#b99bff", core: "#9a7ae6", h: [18, 28]},
    {k: "girasole", petal: "#ffd25e", core: "#8a5a35", h: [32, 46]},
    {k: "cosmea", petal: "#ffb3d9", core: "#ffd25e", h: [18, 26]}
  ];
  const COLORS = ["#ffe37f", "#ffb3c7", "#a8e6c1", "#a9d4ff", "#cdb8ff", "#ffc89a", "#d7f07a"];
  // lo stesso animaletto della pagina, con la faccia a destra
  const BODY = ["..AAAAAAAAAAA..", "AABBBBBBBBBBBAA", "ABBBBBBBBBBBBBA", "ABBBBBBBBBBBBBA",
                "ABBBBBBBABBBABA", "ABBBBBBBBAAABBA", "ABBBBBBBBBBBBBA", "ABAAAAABAAAAABA"];
  const LEGS = [1, 4, 7, 13];

  let S = 3, W = 0, H = 0, G = 0, t = 0, raf = 0, last = 0;
  let wet = [], tuft = [], plants = [], drops = [], bits = [], clouds = [], flies = [], pals = [];
  const ptr = {x: -99, y: -99, in: false, down: false, pour: 0};
  let held = null;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.random() * a.length | 0];

  // ---------- il mondo ----------
  function resize() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    S = Math.max(3, Math.round(r.width / 240));   // pixel grossi: circa 240 pixel di mondo in larghezza
    const oW = W;
    W = Math.ceil(r.width / S); H = Math.ceil(r.height / S); G = Math.round(H * .76);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
    buf.width = bg.width = W; buf.height = bg.height = H;
    if (W !== oW) {
      wet = Array.from({length: W}, (_, x) => wet[x] || 0);
      tuft = Array.from({length: W}, (_, x) => tuft[x] ?? (Math.random() * 4 | 0));
    }
    paintBackground();
    pals.forEach(p => { p.fx = Math.min(W - 8, Math.max(8, p.fx)); if (p.mode !== "held") p.fy = Math.min(p.fy, G); });
    plants = plants.filter(p => p.x < W - 2);
  }

  // cielo a bande con retinatura ordinata, colline lontane e vicine con qualche albero tondo
  function paintBackground() {
    const img = bgc.createImageData(W, H), d = img.data;
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const sky = P.sky.map(hex);
    for (let y = 0; y < H; y++) {
      const f = Math.min(.999, y / G) * (sky.length - 1), i = f | 0, fr = f - i;
      for (let x = 0; x < W; x++) {
        const c = fr * 16 > bayer[(y & 3) * 4 + (x & 3)] + .5 ? sky[i + 1] : sky[i], o = (y * W + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    bgc.putImageData(img, 0, 0);
    const hill = (base, amp, seed, col, hi) => {
      for (let x = 0; x < W; x++) {
        const y = Math.round(base - amp * (Math.sin(x / 37 + seed) * .6 + Math.sin(x / 13 + seed * 2) * .25 + Math.sin(x / 71 + seed * 3) * .4));
        bgc.fillStyle = col; bgc.fillRect(x, y, 1, G - y + 1);
        bgc.fillStyle = hi; bgc.fillRect(x, y, 1, 1);
      }
    };
    hill(G - H * .2, H * .06, 1.7, P.far, P.farHi);
    hill(G - H * .08, H * .04, 4.2, P.near, P.nearHi);
    // alberelli tondi sulla collina vicina, sempre negli stessi posti
    for (let x = 17; x < W - 10; x += 47 + (x * 7 % 23)) {
      const y = Math.round(G - H * .08 - H * .04 * (Math.sin(x / 37 + 4.2) * .6 + Math.sin(x / 13 + 8.4) * .25 + Math.sin(x / 71 + 12.6) * .4));
      bgc.fillStyle = P.treeSh; bgc.fillRect(x, y - 4, 1, 5);
      blob(bgc, x, y - 8, 5, 4, P.tree, P.treeSh);
    }
  }
  function blob(g, cx, cy, rx, ry, col, sh) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2));
      g.fillStyle = y > ry / 3 && sh ? sh : col; g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }

  function makeClouds() {
    clouds = Array.from({length: 4}, (_, i) => ({x: rnd(0, W), y: rnd(8, G * .35), w: rnd(10, 22) | 0, v: rnd(1.2, 3)}));
  }
  function drawClouds() {
    for (const c of clouds) {
      c.x += c.v * dt; if (c.x - c.w * 2 > W) { c.x = -c.w * 2; c.y = rnd(8, G * .35); }
      const x = Math.round(c.x), y = Math.round(c.y);
      blob(b, x, y, c.w, 3, P.cloud, P.cloudSh);
      blob(b, x - (c.w >> 1), y - 2, c.w >> 1, 3, P.cloud);
      blob(b, x + (c.w >> 2), y - 3, c.w >> 2, 3, P.cloud);
    }
  }

  // terra: più scura dove è bagnata; ciuffi d'erba che crescono un po' con l'acqua e ondeggiano
  function drawGround() {
    const D = H - G - 1;
    for (let x = 0; x < W; x++) {
      // umidità ammorbidita sui vicini: una macchia che si allarga, non una colonna
      let m = 0; for (let k = -4; k <= 4; k++) m += (wet[x + k] || 0) * (5 - Math.abs(k)); m /= 25;
      const depth = Math.min(D * .6, m * D * .55);
      for (let y = G + 1; y < H; y++) {
        const k = y - G - 1, band = Math.min(2, k / (D / 3) | 0);
        // la parte bagnata scende con l'acqua; al confine un pixel sì e uno no
        const isWet = k < depth - 1 || (k < depth + 1 && (x + y) % 2 === 0);
        b.fillStyle = (isWet ? P.wet : P.soil)[band]; b.fillRect(x, y, 1, 1);
      }
      if ((x * 13 + 7) % 11 === 0) { b.fillStyle = P.soil[2]; b.fillRect(x, G + 4 + (x * 7 % (D - 5)), 2, 1); }   // sassolini
      if ((x * 29 + 3) % 37 === 0) { b.fillStyle = P.soil[0]; b.fillRect(x, G + 3 + (x * 5 % (D - 4)), 1, 1); }
      const h = 1 + tuft[x] + Math.round(Math.min(1, m * 1.4) * 3), sway = calm ? 0 : Math.round(Math.sin(t * 1.6 + x * .35) * (h > 3 ? 1 : 0));
      for (let i = 0; i < h; i++) {
        b.fillStyle = P.grass[Math.min(3, i + (x % 3 === 0 ? 1 : 0))];
        b.fillRect(x + (i === h - 1 ? sway : 0), G - i, 1, 1);
      }
      b.fillStyle = P.grass[0]; b.fillRect(x, G + 1, 1, 1);
    }
  }

  // ---------- acqua ----------
  function pour() {
    if (!ptr.down || held || !ptr.in) { ptr.pour = Math.max(0, ptr.pour - dt * 4); return; }
    ptr.pour = Math.min(1, ptr.pour + dt * 5);
    const sx = ptr.x / S, sy = ptr.y / S;
    const n = Math.round(rnd(1, 3) * ptr.pour * 60 * dt + Math.random());
    for (let i = 0; i < n; i++) drops.push({x: sx + rnd(-1.2, 1.2), y: sy + rnd(0, 1), vx: rnd(-6, 6), vy: rnd(10, 30), big: Math.random() < .3});
  }
  function drawDrops() {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += 260 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      // una goccia che cade su un animaletto: si scrolla
      const hit = pals.find(p => { const w = unit(p) / S; return p.mode !== "held" && Math.abs(d.x - p.fx) < 7 * w && d.y > p.fy - 9 * w && d.y < p.fy; });
      if (hit) { hit.shake = Math.max(hit.shake, .5); drops.splice(i, 1); continue; }
      if (d.y >= G - 1) {
        const x = Math.round(d.x);
        for (let k = -2; k <= 2; k++) if (wet[x + k] !== undefined) wet[x + k] = Math.min(1.4, wet[x + k] + (k ? .006 : .014));
        if (Math.random() < .35) bits.push({x: d.x, y: G - 1, vx: rnd(-14, 14), vy: rnd(-30, -10), life: .3, c: P.waterHi});
        drops.splice(i, 1); continue;
      }
      b.fillStyle = d.big ? P.water : P.waterHi; b.fillRect(Math.round(d.x), Math.round(d.y), 1, d.big ? 2 : 1);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const s = bits[i];
      s.life -= dt; s.vy += 200 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) { bits.splice(i, 1); continue; }
      b.fillStyle = s.c; b.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
    for (let x = 0; x < W; x++) wet[x] *= 1 - .035 * dt;   // la terra si asciuga piano (metà in circa 20 secondi)
  }

  // ---------- piante ----------
  function sprout() {
    if (plants.length > W / 5) return;
    for (let tries = 0; tries < 3; tries++) {
      const x = 3 + (Math.random() * (W - 6) | 0);
      if (wet[x] < .55 || Math.random() > dt * 4) continue;
      if (plants.some(p => Math.abs(p.x - x) < 6)) continue;
      const f = pick(FLOWERS), hmax = Math.round(rnd(f.h[0], f.h[1]));
      const leaves = [];
      for (let y = 3; y < hmax - 4; y += 3 + (Math.random() * 3 | 0)) leaves.push({y, side: leaves.length % 2 ? 1 : -1, len: 2 + (Math.random() * 2 | 0)});
      plants.push({x, f, hmax, g: 0, leaves, ph: rnd(0, 6), bloom: 0});
      return;
    }
  }
  function drawPlants() {
    for (const p of plants) {
      const m = Math.min(1, wet[p.x] * 1.6);
      if (p.g < 1) p.g = Math.min(1, p.g + dt * .055 * m);
      else p.bloom = Math.min(1, p.bloom + dt * .5 * Math.max(.3, m));
      const h = Math.max(1, Math.round(p.hmax * Math.min(1, p.g / .85)));
      const sway = i => calm ? 0 : Math.round(Math.sin(t * 1.1 + p.ph) * 1.6 * (i / p.hmax) ** 2);
      // germoglio: due foglioline
      if (h < 4) {
        b.fillStyle = P.stem; b.fillRect(p.x, G - h + 1, 1, h);
        b.fillStyle = P.leafHi; b.fillRect(p.x - 1, G - h, 1, 1); b.fillRect(p.x + 1, G - h, 1, 1);
        continue;
      }
      for (let i = 0; i < h; i++) { b.fillStyle = i % 4 === 1 ? P.stemHi : P.stem; b.fillRect(p.x + sway(i), G - i, 1, 1); }
      for (const l of p.leaves) {
        if (l.y > h - 3) continue;
        const sx = p.x + sway(l.y);
        for (let j = 1; j <= l.len; j++) {
          b.fillStyle = j === l.len ? P.leafHi : P.leaf;
          b.fillRect(sx + l.side * j, G - l.y - (j >> 1), 1, 1);
        }
      }
      const tx = p.x + sway(h), ty = G - h;
      if (p.g >= .85) flower(p, tx, ty, p.g < 1 ? 0 : p.bloom);
    }
  }
  // le teste dei fiori: bocciolo verde che si apre nel fiore
  function flower(p, x, y, o) {
    const f = p.f, px = (dx, dy, c) => { b.fillStyle = c; b.fillRect(x + dx, y + dy, 1, 1); };
    if (o < .25) { px(0, 0, P.leaf); px(0, -1, f.petal); px(-1, 0, P.leaf); px(1, 0, P.leaf); return; }
    const r = o < .6 ? 1 : 2;
    switch (f.k) {
      case "margherita": case "cosmea":
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) px(dx * r, dy * r - r, f.petal);
        if (r === 2) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) px(dx * 3, dy * 3 - 2, f.petal);
        px(0, -r, f.core); if (r === 2) { px(1, -2, f.core); px(0, -1, f.core); px(1, -1, f.core); }
        break;
      case "tulipano":
        for (let dy = 0; dy < 2 + r; dy++) for (let dx = -r + (dy === 0 ? 1 : 0); dx <= r - (dy === 0 ? 1 : 0); dx++) px(dx, -dy - 1, dy === 0 ? f.core : f.petal);
        px(-r, -2 - r, f.petal); px(r, -2 - r, f.petal); if (r === 2) px(0, -4, f.petal);
        break;
      case "papavero":
        blob(b, x, y - 1 - r, r + 1, r, f.petal);
        px(0, -1 - r, f.core); if (r === 2) { px(-1, -3, f.core); px(1, -3, f.core); }
        break;
      case "campanula": // campanelle che pendono dalla punta incurvata
        px(1, 0, P.stem); px(2, 1, P.stem);
        for (let k = 0; k < (r === 2 ? 3 : 2); k++) { const bx = 2 + k * 2 - 2, by = 2 + k; px(bx, by, f.petal); px(bx - 1, by + 1, f.petal); px(bx, by + 1, f.petal); px(bx + 1, by + 1, f.core); }
        break;
      case "lavanda": // spiga: chicchi viola lungo la parte alta
        for (let k = 0; k < 3 + r * 2; k++) px(k % 2 ? 1 : -1, -k, k % 3 ? f.petal : f.core);
        px(0, -3 - r * 2, f.petal);
        break;
      case "girasole":
        blob(b, x, y - 3, r + 2, r + 2, f.petal);
        blob(b, x, y - 3, r, r, f.core);
        px(-1, -3 - r, "#6b4428");
        break;
    }
  }

  // ---------- farfalle: arrivano quando ci sono fiori aperti ----------
  function drawFlies() {
    const open = plants.filter(p => p.bloom > .6);
    if (flies.length < Math.min(4, open.length >> 1) && Math.random() < dt * .3)
      flies.push({x: Math.random() < .5 ? -4 : W + 4, y: rnd(G * .3, G * .7), c: pick(["#fbfbf6", "#ffd25e", "#ffb3d9", "#8fb4ff"]), to: null, wait: 0, ph: rnd(0, 6)});
    for (const f of flies) {
      if (!f.to || (f.wait -= dt) < -rnd(3, 6)) { f.to = pick(open) || null; f.wait = rnd(1.5, 3); }
      const tx = f.to ? f.to.x : W / 2, ty = f.to ? G - f.to.hmax - 4 : G * .4;
      f.x += (tx - f.x) * dt * .8 + Math.sin(t * 3 + f.ph) * dt * 8;
      f.y += (ty - f.y) * dt * .8 + Math.cos(t * 4 + f.ph) * dt * 10;
      const x = Math.round(f.x), y = Math.round(f.y), up = Math.sin(t * 18 + f.ph) > 0;
      b.fillStyle = P.line; b.fillRect(x, y, 1, 1);
      b.fillStyle = f.c; b.fillRect(x - 1, y - (up ? 1 : 0), 1, 1); b.fillRect(x + 1, y - (up ? 1 : 0), 1, 1);
      if (up) { b.fillRect(x - 1, y - 2, 1, 1); b.fillRect(x + 1, y - 2, 1, 1); }
    }
  }

  // ---------- gli animaletti ----------
  function newPal(color, k) {
    return {color, k, fx: rnd(20, W - 20), fy: G, dir: Math.random() < .5 ? 1 : -1, mode: "idle", timer: rnd(.5, 2),
            tx: 0, step: 0, blink: rnd(2, 5), ang: 0, va: 0, leg: 0, vl: 0, st: 1, vs: 0, sq: 0, vy: 0, vx: 0,
            shake: 0, heart: 0, px: 0, pvx: 0, svx: 0};
  }
  const unit = p => Math.max(2, Math.round(S * p.k));   // un pixel dello sprite in px dello schermo, intero

  function think(p) {
    if (p.mode === "held") return heldPhysics(p);
    if (p.mode === "fall") {
      p.vy += 900 * dt; p.fy += p.vy * dt; p.fx = Math.min(W - 8, Math.max(8, p.fx + p.vx * dt));
      p.va += (-p.ang * 30 - p.va * 3) * dt; p.ang += p.va * dt;
      p.st += (1 - p.st) * 8 * dt; p.leg *= 1 - 8 * dt;
      if (p.fy >= G) { p.fy = G; p.vy = 0; p.sq = calm ? 0 : 1; p.mode = "idle"; p.timer = rnd(.6, 1.4); }
      return;
    }
    p.ang *= 1 - 10 * dt; p.st += (1 - p.st) * 10 * dt; p.leg *= 1 - 10 * dt;
    p.timer -= dt;
    if (p.mode === "walk") {
      const d = p.tx - p.fx; p.dir = Math.sign(d) || p.dir;
      p.fx += p.dir * Math.min(Math.abs(d), (9 + p.k * 4) * dt); p.step += dt;
      // passando accanto a un fiore aperto, a volte si ferma ad annusarlo
      const fl = plants.find(q => q.bloom > .8 && Math.abs(q.x - p.fx) < 3);
      if (fl && !p.smelled?.has(fl) && Math.random() < .5) {
        (p.smelled ||= new Set()).add(fl); p.mode = "smell"; p.timer = rnd(1.6, 2.6); p.heart = 1.2;
        p.dir = fl.x >= p.fx ? 1 : -1;
      } else if (Math.abs(d) < .5 || p.timer < -8) { p.mode = "idle"; p.timer = rnd(1, 4); }
    } else if (p.timer <= 0) {
      if (Math.random() < .7) { p.mode = "walk"; p.tx = Math.min(W - 10, Math.max(10, p.fx + rnd(-60, 60))); p.timer = 0; }
      else { p.mode = "idle"; p.timer = rnd(1, 3); if (Math.random() < .4) p.dir *= -1; }
    }
  }
  function heldPhysics(p) {
    // lo stesso pendolo della pagina: appeso alla collottola, oscilla e si smorza
    const v = (p.px - p.pvx) / dt; p.pvx = p.px;
    const sv = p.svx + (v - p.svx) * Math.min(1, dt * 18), ax = (sv - p.svx) / dt; p.svx = sv;
    const th = p.ang;
    let w = p.va;
    w += (-85 * Math.sin(th) - 2.6 * w + (calm ? 0 : ax / 400 * Math.cos(th) + sv / 50)) * dt;
    p.ang = Math.max(-1.2, Math.min(1.2, th + w * dt)); p.va = w;
    p.vl += ((p.ang * .7 - p.leg) * 70 - p.vl * 5) * dt; p.leg += p.vl * dt;
    p.vs += ((1.07 - p.st) * 180 - p.vs * 9) * dt; p.st += p.vs * dt;
  }

  function drawPal(p) {
    const u = unit(p);
    p.blink -= dt; if (p.blink < -.12) p.blink = rnd(2.5, 5.5);
    p.sq += -p.sq * 9 * dt; p.shake = Math.max(0, p.shake - dt); p.heart = Math.max(0, p.heart - dt);
    const lift = p.mode === "held" || p.mode === "fall" ? 0 : (p.mode === "walk" ? (p.step * 5 | 0) % 2 : ((t * .36 + p.k) % 1 > .55 ? 1 : 0));
    const legLen = p.mode === "held" || p.mode === "fall" ? 3 : 1 + lift;
    const shx = p.shake > 0 ? Math.round(Math.sin(t * 60) * u * .6) : 0;
    ctx.save();
    ctx.translate(p.fx * S - 7.5 * u + shx, p.fy * S - 9 * u);
    const pvx = (p.dir > 0 ? 8 : 7) * u;
    ctx.translate(pvx, 0); ctx.rotate(p.ang); ctx.scale(1, p.st); ctx.translate(-pvx, 0);
    ctx.translate(7.5 * u, 9 * u); ctx.scale(1 + p.sq * .25, 1 - p.sq * .25); ctx.translate(-7.5 * u, -9 * u);
    if (p.dir < 0) { ctx.translate(15 * u, 0); ctx.scale(-1, 1); }
    const by = -lift, closed = p.mode === "held" || p.mode === "smell", blink = p.blink < 0;
    BODY.forEach((row, y) => {
      for (let x = 0; x < 15; x++) {
        let ch = row[x];
        if (ch === ".") continue;
        if (y === 4 && (x === 8 || x === 12) && (closed || blink)) ch = "B";
        ctx.fillStyle = ch === "A" ? P.line : p.color;
        ctx.fillRect(x * u, (y + by) * u, u + .5, u + .5);
      }
    });
    if (closed) { ctx.fillStyle = P.line; ctx.fillRect(7 * u, 4 * u + by * u, 2 * u, u); ctx.fillRect(12 * u, 4 * u + by * u, 2 * u, u); }
    for (const lx of LEGS) {
      ctx.save(); ctx.translate((lx + .5) * u, (8 + by) * u); if (legLen === 3) ctx.rotate(p.leg);
      ctx.fillStyle = P.line; ctx.fillRect(-.5 * u, 0, u, legLen * u); ctx.restore();
    }
    ctx.restore();
    if (p.heart > 0) { // cuoricino che sale
      const hy = p.fy * S - 9 * u - (1.2 - p.heart) * 14 * S - 6 * S, hx = p.fx * S - 2.5 * S;
      ctx.globalAlpha = Math.min(1, p.heart * 2); ctx.fillStyle = P.heart;
      [".#.#.", "#####", "#####", ".###.", "..#.."].forEach((r, y) => [...r].forEach((c, x) => c === "#" && ctx.fillRect(hx + x * S, hy + y * S, S, S)));
      ctx.globalAlpha = 1;
    }
  }
  function palAt(x, y) { // x, y in px dello schermo
    for (let i = pals.length - 1; i >= 0; i--) {
      const p = pals[i], u = unit(p);
      if (Math.abs(x - p.fx * S) < 8.5 * u && y < p.fy * S + u && y > p.fy * S - 10.5 * u) return p;
    }
  }

  // ---------- l'annaffiatoio (il cursore) ----------
  const CAN = [
    "....######........",
    "...#......#.......",
    "..#........#......",
    "############....##",
    "#hhhhhhhhhh#...#w#",
    "#cccccccccc#..#c#.",
    "#cccccccccc#.#c#..",
    "#cccccccccc##c#...",
    "#ccccccccccccc#...",
    "#cccccccccc####...",
    "#dddddddddd#......",
    "############......"];
  function drawCan() {
    if (!ptr.in || held) return;
    const hover = !ptr.down && palAt(ptr.x, ptr.y);
    cv.style.cursor = hover ? "grab" : "none";
    if (hover) return;
    const s = Math.max(2, S - 1), tilt = -.2 + ptr.pour * .75;   // si inclina quando versa
    const col = {"#": P.line, h: "#d8eef3", c: "#9ccbdc", d: "#7fb2c6", w: "#d8eef3"};
    ctx.save(); ctx.translate(ptr.x, ptr.y); ctx.rotate(tilt); ctx.translate(-16.5 * s, -3.5 * s);
    CAN.forEach((r, y) => [...r].forEach((c, x) => { if (c !== ".") { ctx.fillStyle = col[c]; ctx.fillRect(x * s, y * s, s + .4, s + .4); } }));
    ctx.restore();
  }

  // ---------- il ciclo ----------
  let dt = .016;
  function frame(now) {
    dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
    b.drawImage(bg, 0, 0);
    drawClouds(); pour(); sprout(); drawPlants(); drawGround(); drawDrops(); drawFlies();
    ctx.drawImage(buf, 0, 0, W * S, H * S);
    pals.forEach(think);
    [...pals].sort((a, c) => (a === held) - (c === held)).forEach(drawPal);
    drawCan();
    raf = requestAnimationFrame(frame);
  }

  // ---------- input ----------
  const pos = e => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
  cv.addEventListener("pointerdown", e => {
    pos(e); ptr.in = true; ptr.down = true; cv.setPointerCapture(e.pointerId); e.preventDefault();
    const p = palAt(ptr.x, ptr.y);
    if (p) { held = p; p.mode = "held"; p.va = 0; p.vs = calm ? 0 : 3; p.px = p.pvx = ptr.x; p.svx = 0; follow(p); cv.style.cursor = "grabbing"; }
  });
  cv.addEventListener("pointermove", e => { pos(e); ptr.in = true; if (held) { held.px = ptr.x; follow(held); } });
  const up = () => {
    ptr.down = false;
    if (held) { held.mode = "fall"; held.vy = 0; held.vx = held.svx / S * .3; held = null; }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !ptr.down) ptr.in = false; });
  function follow(p) { // la collottola sotto il dito
    const u = unit(p), pvx = (p.dir > 0 ? 8 : 7) * u;
    p.fx = (ptr.x - pvx + 7.5 * u) / S; p.fy = Math.min(G, (ptr.y + 9 * u) / S);
  }

  // ---------- apri / chiudi ----------
  let ready = false;
  function open() {
    if (!dlg.open) dlg.showModal();
    requestAnimationFrame(() => {
      resize();
      if (!ready) {
        ready = true; makeClouds();
        pals = [newPal(COLORS[0], 1), ...COLORS.slice(1).sort(() => Math.random() - .5).slice(0, 3).map(c => newPal(c, rnd(.67, 1.34)))];
        // qualche piantina già nata, per non partire da un prato vuoto
        for (let i = 0; i < 4; i++) { const x = rnd(10, W - 10) | 0; for (let k = -3; k <= 3; k++) if (x + k < W) wet[x + k] = .9; }
        for (let i = 0; i < 60; i++) { dt = .1; sprout(); }
        plants.forEach(p => { p.g = Math.random() < .5 ? 1 : rnd(.3, .8); p.bloom = p.g === 1 ? 1 : 0; });
      }
      last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    });
  }
  dlg.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; });
  addEventListener("resize", () => { if (dlg.open) resize(); });
  // in sola lettura, per i test: dove sono gli animaletti e chi è tenuto in mano
  window.Prato = {open, get pals() { return pals.map(p => ({x: p.fx * S, y: p.fy * S, u: unit(p), mode: p.mode})); }};
})();
