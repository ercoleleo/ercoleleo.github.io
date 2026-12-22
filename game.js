// Il prato: un piccolo gioco a pixel, visto di lato.
// Stile: tavolozza ridotta e polverosa (il colore più scuro è un indaco, mai il nero), alberi fatti di
// grappoli illuminati dall'alto a sinistra, lontananza che sfuma nel viola, il Vesuvio nella foschia,
// strati che si spostano col mouse, e uno stagno in basso che riflette tutto.
// Si gioca così: tieni premuto per annaffiare; dove la terra resta bagnata nascono e crescono piante
// e fiori; gli animaletti ci vivono e li puoi prendere per la collottola e lasciare dove vuoi.
(() => {
  const dlg = document.getElementById("prato"), cv = dlg.querySelector("canvas"), ctx = cv.getContext("2d");
  const buf = document.createElement("canvas"), b = buf.getContext("2d");   // il mondo, a bassa risoluzione
  const layer = () => { const c = document.createElement("canvas"); return [c, c.getContext("2d")]; };
  const [skyC, skyG] = layer(), [farC, farG] = layer(), [wood1C, wood1G] = layer(), [wood2C, wood2G] = layer(), [treeC, treeG] = layer();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- tavolozza ----------
  const INK = "#2e2a45";
  const P = {
    sky: ["#6f95c0", "#7fa3c9", "#93b4d3", "#acc5db", "#c6d5dc", "#dadfd6"],
    cloud: ["#9aa7c8", "#b9c3d8", "#d7d8dc", "#ece5d3", "#f6f0e0"],
    haze: ["#a5abd0", "#b3bad8", "#c2c8de"],                 // il Vesuvio e i monti lontani
    wood1: ["#8288b9", "#9097c3", "#9ea6cc"],                // bosco lontano, quasi cielo
    wood2: ["#4f4d7d", "#5e5d8e", "#6f709f", "#4a6b7a"],     // bosco vicino, viola e verde-azzurro
    teal: [INK, "#2f5a5f", "#3f7d73", "#5aa083", "#86c08f", "#b9db95"],
    autumn: [INK, "#7c3a45", "#b9573e", "#df8a3e", "#efb65b", "#f6d98d"],
    bark: [INK, "#4c3550", "#6d4a55", "#8f6660"],
    grass: ["#2f5a5f", "#3f7d5f", "#5c9a63", "#80b56a", "#a9cd77", "#d3e39a"],
    soil: ["#5e4458", "#4c3550", "#3d2b47"], wet: ["#45304e", "#3a2945", "#30223c"],
    water: "#2d2f5c", glint: "#b9cfe6", mote: "#f6efd2",
    drop: ["#9cc0e3", "#d9e8f0"], heart: "#ef8a9a"
  };
  const COLORS = ["#f0d27a", "#eea0a6", "#8fcaa5", "#9cc0e3", "#b9a8de", "#efa57c", "#c9d97c"];
  // gli sprite dei fiori: L chiaro, M medio, D ombra, C cuore, c cuore in ombra
  const FLOWERS = [
    {k: "margherita", h: [18, 27], c: {L: "#f6efdc", M: "#d9d4d3", D: "#a9a7c4", C: "#f0b850", c: "#c97f3a"},
      s: ["..L.L..", ".LLLLL.", "LLLCCLL", ".LCCcL.", "MLLccMM", ".MMMMM.", "..M.M.."]},
    {k: "papavero", h: [20, 31], c: {L: "#f39070", M: "#d9573f", D: "#8e3f45", C: "#4c3550", c: INK},
      s: [".L...L.", "LLL.LLL", "LLMLMLM", "MMMcMMD", ".MDcDD.", "..DDD.."]},
    {k: "tulipano", h: [14, 21], c: {L: "#f5b3bd", M: "#e0849a", D: "#a4567a"},
      s: ["L.L.M", "LLLMM", "LLMMD", "LMMMD", ".MMD.", "..D.."]},
    {k: "girasole", h: [34, 48], c: {L: "#f8d673", M: "#e5a640", D: "#b4693a", C: "#7a4a3e", c: "#4c3550"},
      s: ["...L.L...", ".LLLLLLM.", ".LLCCCMM.", "LLCCccCMM", ".LCCccCM.", "LLCcccCMM", ".MMCCCMD.", ".MMMMMMD.", "...M.D..."]},
    {k: "cosmea", h: [20, 28], c: {L: "#f8c6dc", M: "#e293bb", D: "#a75f8f", C: "#f0b850", c: "#c97f3a"},
      s: [".L...L.", "LLL.LMM", ".LLcMM.", "..cCc..", ".MMcDD.", "MMD.DDD", ".D...D."]},
    {k: "lavanda", h: [20, 30], c: {L: "#c1b3ea", M: "#9585cc", D: "#625a98"}, spike: true},
    {k: "campanula", h: [16, 23], c: {L: "#b0c6f0", M: "#8199d8", D: "#56609e"}, bells: true},
    {k: "alberello", h: [24, 34], tree: true}
  ];
  // l'animaletto della pagina, con la faccia a destra
  const BODY = ["..AAAAAAAAAAA..", "AABBBBBBBBBBBAA", "ABBBBBBBBBBBBBA", "ABBBBBBBBBBBBBA",
                "ABBBBBBBABBBABA", "ABBBBBBBBAAABBA", "ABBBBBBBBBBBBBA", "ABAAAAABAAAAABA"];
  const LEGS = [1, 4, 7, 13];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dith = (x, y, f) => f * 16 > BAYER[(y & 3) * 4 + (x & 3)] + .5;

  let S = 3, W = 0, H = 0, G = 0, WL = 0, t = 0, dt = .016, raf = 0, last = 0, par = 0;
  let wet = [], tuft = [], plants = [], drops = [], bits = [], clouds = [], flies = [], motes = [], pals = [];
  const ptr = {x: -99, y: -99, in: false, down: false, pour: 0};
  let held = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.random() * a.length | 0];
  const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let r = Math.imul(s ^ s >>> 15, 1 | s); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
  const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };

  // ---------- alberi a grappoli (luce dall'alto a sinistra, ombra in basso a destra) ----------
  function clusterTree(g, x, base, trunkH, rx, ry, ramp, seed, grow = 1) {
    const R = seeded(seed), cy = base - trunkH;
    // tronco con radici, chiaro sul lato sinistro
    const tw = Math.max(1, Math.round((rx > 9 ? 3 : 2) * grow));
    for (let y = cy; y <= base; y++) for (let i = 0; i < tw; i++) px(g, x - (tw >> 1) + i, y, P.bark[i === 0 ? 3 : i === tw - 1 ? 1 : 2]);
    if (grow > .6) { px(g, x - tw, base, P.bark[2]); px(g, x + tw - (tw >> 1), base, P.bark[1]); px(g, x - tw - 1, base, P.bark[1]); }
    if (rx * grow < 1.5) return;
    rx *= grow; ry *= grow;
    // tanti piccoli grappoli dentro l'ellisse della chioma, disegnati dal basso verso l'alto
    const n = Math.max(3, Math.round(rx * ry / 7)), cl = [];
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R());
      cl.push({x: x + Math.cos(a) * d * (rx - 2), y: cy + Math.sin(a) * d * (ry - 2), r: 2.5 + R() * Math.min(3, rx / 3)});
    }
    cl.sort((p, q) => q.y - p.y);
    for (const c of cl) {
      const lx = (c.x - x) / rx, ly = (c.y - cy) / ry, L = -(lx * .55 + ly * .85);
      const band = Math.max(1, Math.min(ramp.length - 2, Math.round(2.4 + L * 1.6)));
      const r = c.r, ri = Math.ceil(r);
      for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const k = (dx * .55 + dy * .85) / r;
        let bnd = band;
        if (k > .5) bnd = band - 1; else if (k < -.45 && band >= 2) bnd = band + 1;
        px(g, Math.round(c.x + dx), Math.round(c.y + dy), ramp[Math.max(1, bnd)]);
      }
    }
    // dettagli: qualche buco scuro e qualche foglia accesa
    for (let i = 0; i < n / 2; i++) {
      const c = cl[R() * cl.length | 0];
      px(g, Math.round(c.x + (R() - .5) * c.r), Math.round(c.y + (R() - .2) * c.r), R() < .5 ? ramp[1] : ramp[ramp.length - 1]);
    }
  }

  // ---------- gli strati fermi, ridisegnati solo quando cambia la misura ----------
  function paintLayers() {
    // cielo a bande con retinatura ordinata
    skyC.width = W; skyC.height = H;
    const img = skyG.createImageData(W, H), d = img.data, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const sky = P.sky.map(hex);
    for (let y = 0; y < H; y++) {
      const f = Math.min(.999, y / WL) * (sky.length - 1), i = f | 0, fr = f - i;
      for (let x = 0; x < W; x++) {
        const c = dith(x, y, fr) ? sky[Math.min(i + 1, sky.length - 1)] : sky[i], o = (y * W + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    skyG.putImageData(img, 0, 0);

    // lontano: colline nella foschia e il Vesuvio (il Somma a sinistra, il cono a destra)
    const M = 8; farC.width = W + M * 2; farC.height = H;
    for (let x = 0; x < W + M * 2; x++) {
      const hy = Math.round(G - H * .2 - H * .035 * Math.sin(x / 29 + 1) - H * .02 * Math.sin(x / 11));
      farG.fillStyle = P.haze[2]; farG.fillRect(x, hy, 1, H - hy);
    }
    // il Vesuvio: il cono a destra con la cima tronca, il Somma più basso e frastagliato a sinistra;
    // versante sinistro in luce, destro in ombra, qualche canalone, la base che si perde nella foschia
    const vx = Math.round(W * .7) + M, vb = Math.round(G - H * .17), vh = H * .2, vw = W * .2;
    const top = [];
    for (let x = -Math.round(vw * 1.5); x <= vw; x++) {
      const cone = vh * (1 - Math.abs((x - vw * .1) / (vw * .9)) ** 1.35);
      const somma = vh * .78 * (1 - Math.abs((x + vw * .55) / (vw * .95)) ** 1.7) + Math.sin(x * .9) * .8;
      let y = Math.max(cone, somma);
      if (Math.abs(x - vw * .1) < vw * .09) y = Math.min(y, vh * .93);      // la cima tronca
      top[x] = Math.round(vb - Math.max(0, y));
    }
    const R = seeded(7);
    for (let x = -Math.round(vw * 1.5); x <= vw; x++) {
      const X = vx + x, ty = top[x], slope = (top[x + 1] ?? ty) - (top[x - 1] ?? ty);
      const g0 = 3 + (R() * 3 | 0), gully = R() < .1 ? g0 + 2 + (R() * vh * .4 | 0) : 0;
      for (let y = ty; y < vb + 4; y++) {
        const depth = (y - ty) / Math.max(1, vb - ty);
        let c = slope > 0 ? P.haze[2] : slope < 0 ? P.haze[0] : P.haze[1];       // luce a sinistra, ombra a destra
        if (y - ty > g0 && y - ty < gully && (y + X) % 3) c = P.haze[0];
        if (dith(X, y, Math.min(1, depth * 1.4 - .3))) c = P.haze[2];             // la base sfuma nella foschia
        px(farG, X, y, c);
      }
      px(farG, X, ty, "#c9cfe2");
    }
    // boschi: due fasce di sagome a grappoli, la più lontana quasi colore del cielo
    const woods = (g, c, w, top, var_, colors, seed, step) => {
      c.width = W + w * 2; c.height = H; const R = seeded(seed);
      g.fillStyle = colors[0]; g.fillRect(0, top + var_, c.width, H);
      for (let x = -4; x < c.width + 4; x += step + (R() * step | 0)) {
        const r = 3 + R() * (step * .8), y = top + R() * var_;
        g.fillStyle = colors[0]; g.fillRect(Math.round(x), Math.round(y), 1, H);
        for (let k = 0; k < 4; k++) {
          const cx = x + (R() - .5) * r * 1.4, cy = y - R() * r * 1.4, rr = r * (.6 + R() * .4);
          for (let dy = -Math.ceil(rr); dy <= rr; dy++) for (let dx = -Math.ceil(rr); dx <= rr; dx++) {
            if (dx * dx + dy * dy > rr * rr) continue;
            const lit = dx * .5 + dy * .85 < -rr * .45;
            px(g, Math.round(cx + dx), Math.round(cy + dy), lit ? colors[2] : colors[colors.length > 3 && dy > rr * .3 ? 3 : 1]);
          }
        }
      }
    };
    woods(wood1G, wood1C, 8, G - H * .19, 6, P.wood1, 11, 5);
    woods(wood2G, wood2C, 14, G - H * .1, 6, P.wood2, 23, 6);

    // alberi grandi che fanno da cornice, sulla riva, uno d'autunno e uno verde-azzurro
    treeC.width = W; treeC.height = H;
    // su schermi stretti alberi più bassi e uno in meno, perché non diventino lecca-lecca
    const narrow = W < 170, rA = Math.max(11, Math.min(17, W * .09)), rB = Math.max(10, Math.min(14, W * .075));
    clusterTree(treeG, 9, G, Math.round(Math.min(H * .3, rA * 2.3)), rA, Math.min(15, rA * .9), P.autumn, 5);
    clusterTree(treeG, W - 12, G, Math.round(Math.min(H * .26, rB * 2.2)), rB, Math.min(13, rB * .9), P.teal, 9);
    if (!narrow) clusterTree(treeG, W - 30, G, Math.round(H * .17), 9, 8, P.autumn, 13);
  }

  // nuvole: cumuli a grappoli, base piatta, ombra lavanda sotto
  function cloudSprite(seed) {
    const R = seeded(seed), w = 26 + (R() * 22 | 0), h = 14, [c, g] = layer();
    c.width = w + 8; c.height = h + 4;
    const cl = [];
    for (let i = 0; i < w / 4; i++) cl.push({x: 4 + R() * w, y: h - 3 - R() * (h - 6) * Math.sin(Math.PI * i / (w / 4)), r: 3 + R() * 4});
    cl.sort((p, q) => q.y - p.y);
    for (const k of cl) for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      if (dx * dx + dy * dy > k.r * k.r) continue;
      const Y = Math.round(k.y + dy); if (Y > h) continue;    // base piatta
      const sh = (dx * .4 + dy * .9) / k.r, hgt = Y / h;
      const band = hgt > .85 ? 0 : hgt > .65 ? 1 : sh > .4 ? 2 : sh < -.5 ? 4 : 3;
      px(g, Math.round(k.x + dx), Y, P.cloud[band]);
    }
    return c;
  }

  function resize() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    S = Math.max(3, Math.round(r.width / 240));
    const oW = W;
    W = Math.ceil(r.width / S); H = Math.ceil(r.height / S); G = Math.round(H * .66); WL = G + 6;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
    buf.width = W; buf.height = H; b.imageSmoothingEnabled = false;
    if (W !== oW) {
      wet = Array.from({length: W}, (_, x) => wet[x] || 0);
      tuft = Array.from({length: W}, (_, x) => tuft[x] ?? (Math.random() * 4 | 0));
    }
    paintLayers();
    pals.forEach(p => { p.fx = Math.min(W - 8, Math.max(8, p.fx)); if (p.mode !== "held") p.fy = G; });
    plants = plants.filter(p => p.x < W - 2);
  }

  // ---------- la scena, un fotogramma ----------
  function drawSky() {
    b.drawImage(skyC, 0, 0);
    for (const c of clouds) {
      c.x += c.v * dt; if (c.x > W + 4) { c.x = -c.img.width - 4; c.y = rnd(4, H * .25) | 0; }
      b.drawImage(c.img, Math.round(c.x - par * 1), c.y);
    }
    b.drawImage(farC, Math.round(-8 - par * 2), 0);
    b.drawImage(wood1C, Math.round(-8 - par * 4), 0);
    // raggi di luce in diagonale, che respirano piano
    b.save(); b.globalCompositeOperation = "lighter"; b.fillStyle = "#3a3324";
    for (let i = 0; i < 3; i++) {
      b.globalAlpha = (calm ? .5 : .35 + .25 * Math.sin(t * .4 + i * 2)) * .45;
      const x0 = W * (.18 + i * .27);
      b.beginPath(); b.moveTo(x0, 0); b.lineTo(x0 + 8 + i * 3, 0); b.lineTo(x0 + 8 + i * 3 + H * .55, G); b.lineTo(x0 + H * .55, G); b.fill();
    }
    b.restore();
    b.drawImage(wood2C, Math.round(-14 - par * 6), 0);
    b.drawImage(treeC, 0, 0);
  }

  // riva: erba fitta a più toni sopra, terra viola-bruna sul fronte, più scura dove è bagnata
  function drawBank() {
    const D = WL - G - 1;
    for (let x = 0; x < W; x++) {
      let m = 0; for (let k = -3; k <= 3; k++) m += (wet[x + k] || 0) * (4 - Math.abs(k)); m /= 16;
      for (let y = G + 1; y < WL; y++) {
        const k = y - G - 1, isWet = dith(x, y, Math.min(1, m * 1.3));
        px(b, x, y, (isWet ? P.wet : P.soil)[Math.min(2, k * 3 / D | 0)]);
      }
      if ((x * 7) % 13 === 0) px(b, x, WL - 1 - (x % 3), P.soil[0]);              // sassolini
      if ((x * 11) % 17 === 0) { px(b, x, G + 1, P.grass[1]); px(b, x, G + 2, P.grass[0]); }   // erba che ricade sul bordo
      const h = 1 + tuft[x] + Math.round(Math.min(1, m * 1.4) * 3);
      const sway = calm ? 0 : Math.round(Math.sin(t * 1.4 + x * .3) * (h > 3 ? 1 : 0));
      for (let i = 0; i < h; i++) px(b, x + (i === h - 1 ? sway : 0), G - i, P.grass[Math.min(5, i + 1 + (x % 4 === 0 ? 1 : 0))]);
      px(b, x, G, P.grass[x % 3 ? 2 : 1]);
      if ((x * 31) % 47 === 0) px(b, x + sway, G - h, ["#f6efdc", "#eea0a6", "#f0d27a"][x % 3]);   // fiorellini nell'erba
    }
  }

  // lo stagno: la scena capovolta, con increspature che crescono verso il basso, velata d'indaco
  function drawWater() {
    for (let i = 0; i < H - WL; i++) {
      const src = WL - 1 - Math.round(i * 1.15);
      if (src < 0) break;
      const ox = calm ? 0 : Math.round(Math.sin(t * 1.3 + i * .55) * (.4 + i / (H - WL) * 1.6));
      b.drawImage(buf, 0, src, W, 1, ox, WL + i, W, 1);
    }
    b.globalAlpha = .5; b.fillStyle = P.water; b.fillRect(0, WL, W, H - WL); b.globalAlpha = 1;
    b.fillStyle = INK; b.fillRect(0, WL, W, 1);
    // luccichii orizzontali che scorrono
    for (let k = 0; k < W / 9; k++) {
      const y = WL + 2 + (k * 7 % (H - WL - 3)), len = 2 + k % 4;
      const x = Math.round((k * 37 + t * (3 + k % 3) * (k % 2 ? 1 : -1)) % (W + 10) + W + 10) % (W + 10) - 5;
      b.globalAlpha = .35 + .3 * Math.sin(t * 2 + k); b.fillStyle = P.glint; b.fillRect(x, y, len, 1);
    }
    b.globalAlpha = 1;
  }

  // granelli di polline che salgono piano e brillano
  function drawMotes() {
    while (motes.length < W / 12) motes.push({x: rnd(0, W), y: rnd(G * .3, G), v: rnd(1, 3), ph: rnd(0, 6)});
    for (const m of motes) {
      m.y -= m.v * dt; m.x += Math.sin(t * .8 + m.ph) * dt * 2;
      if (m.y < G * .2) { m.y = G - rnd(0, 6); m.x = rnd(0, W); }
      const a = .4 + .6 * Math.max(0, Math.sin(t * 1.7 + m.ph));
      b.globalAlpha = a; px(b, Math.round(m.x), Math.round(m.y), P.mote);
    }
    b.globalAlpha = 1;
  }

  // ---------- acqua dell'annaffiatoio ----------
  function pour() {
    if (!ptr.down || held || !ptr.in) { ptr.pour = Math.max(0, ptr.pour - dt * 4); return; }
    ptr.pour = Math.min(1, ptr.pour + dt * 5);
    const n = Math.round(rnd(1, 3) * ptr.pour * 60 * dt + Math.random());
    for (let i = 0; i < n; i++) drops.push({x: ptr.x / S + rnd(-1.2, 1.2), y: ptr.y / S + rnd(0, 1), vx: rnd(-6, 6), vy: rnd(10, 30), big: Math.random() < .3});
  }
  function drawDrops() {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += 260 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const hit = pals.find(p => { const w = unit(p) / S; return p.mode !== "held" && Math.abs(d.x - p.fx) < 7 * w && d.y > p.fy - 9 * w && d.y < p.fy; });
      if (hit) { hit.shake = Math.max(hit.shake, .5); drops.splice(i, 1); continue; }
      if (d.y >= G - 1) {
        const x = Math.round(d.x);
        for (let k = -2; k <= 2; k++) if (wet[x + k] !== undefined) wet[x + k] = Math.min(1.4, wet[x + k] + (k ? .006 : .014));
        if (Math.random() < .35) bits.push({x: d.x, y: G - 1, vx: rnd(-14, 14), vy: rnd(-30, -10), life: .3});
        drops.splice(i, 1); continue;
      }
      b.fillStyle = P.drop[d.big ? 0 : 1]; b.fillRect(Math.round(d.x), Math.round(d.y), 1, d.big ? 2 : 1);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const s = bits[i];
      s.life -= dt; s.vy += 200 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) { bits.splice(i, 1); continue; }
      px(b, Math.round(s.x), Math.round(s.y), P.drop[1]);
    }
    for (let x = 0; x < W; x++) wet[x] *= 1 - .035 * dt;   // la terra si asciuga piano (metà in circa 20 secondi)
  }

  // ---------- piante ----------
  const treeZone = x => x < 24 || x > W - (W < 170 ? 24 : 40);      // sotto gli alberi grandi non nasce niente
  function sprout() {
    if (plants.length > W / 6) return;
    for (let tries = 0; tries < 3; tries++) {
      const x = 3 + (Math.random() * (W - 6) | 0);
      if (wet[x] < .55 || Math.random() > dt * 4 || treeZone(x)) continue;
      const f = Math.random() < .08 ? FLOWERS[7] : pick(FLOWERS.slice(0, 7));
      if (plants.some(p => Math.abs(p.x - x) < (f.tree || p.f.tree ? 14 : 6))) continue;
      const hmax = Math.round(rnd(f.h[0], f.h[1])), leaves = [];
      for (let y = 3; y < hmax - 5; y += 3 + (Math.random() * 3 | 0)) leaves.push({y, side: leaves.length % 2 ? 1 : -1, big: Math.random() < .5});
      plants.push({x, f, hmax, g: 0, leaves, ph: rnd(0, 6), bloom: 0, seed: Math.random() * 1e9 | 0});
      return;
    }
  }
  function drawPlants() {
    const SG = P.grass;
    for (const p of plants) {
      const m = Math.min(1, wet[p.x] * 1.6);
      if (p.g < 1) p.g = Math.min(1, p.g + dt * (p.f.tree ? .03 : .055) * m);
      else p.bloom = Math.min(1, p.bloom + dt * .5 * Math.max(.3, m));
      if (p.f.tree) { // l'alberello: un piccolo albero a grappoli che cresce con l'acqua
        clusterTree(b, p.x, G, Math.round(p.hmax * .55 * Math.max(.2, p.g)), 8, 7, P.teal, p.seed, Math.max(.05, p.g));
        continue;
      }
      const h = Math.max(1, Math.round(p.hmax * Math.min(1, p.g / .85)));
      const sway = i => calm ? 0 : Math.round(Math.sin(t * 1.1 + p.ph) * 1.6 * (i / p.hmax) ** 2);
      if (h < 4) { // germoglio
        px(b, p.x, G, SG[1]); for (let i = 1; i < h; i++) px(b, p.x, G - i, SG[2]);
        px(b, p.x - 1, G - h, SG[4]); px(b, p.x + 1, G - h, SG[3]); px(b, p.x - 2, G - h + 1, SG[3]);
        continue;
      }
      for (let i = 0; i < h; i++) { px(b, p.x + sway(i), G - i, SG[1]); if (i % 3 === 1) px(b, p.x + sway(i), G - i, SG[2]); }
      for (const l of p.leaves) { // foglie a due toni, chiare sopra
        if (l.y > h - 3) continue;
        const sx = p.x + sway(l.y), s = l.side, y = G - l.y;
        px(b, sx + s, y, SG[2]); px(b, sx + s * 2, y - 1, SG[3]); px(b, sx + s * 2, y, SG[1]);
        if (l.big) { px(b, sx + s * 3, y - 1, SG[4]); px(b, sx + s * 3, y - 2, SG[3]); px(b, sx + s, y - 1, SG[3]); }
      }
      const tx = p.x + sway(h), ty = G - h;
      if (p.g >= .85) flowerHead(p, tx, ty);
    }
  }
  function flowerHead(p, x, y) {
    const f = p.f, c = f.c, o = p.g < 1 ? 0 : p.bloom;
    if (o < .35) { // bocciolo chiuso con la punta del colore
      px(b, x, y, P.grass[2]); px(b, x - 1, y, P.grass[1]); px(b, x + 1, y, P.grass[3]);
      px(b, x, y - 1, c.M); px(b, x, y - 2, o > .15 ? c.L : P.grass[3]); if (o > .15) px(b, x - 1, y - 1, c.D);
      return;
    }
    if (f.spike) { // lavanda: spiga di chicchi lungo la cima
      const n = o < .7 ? 4 : 7;
      for (let k = 0; k < n; k++) { px(b, x + (k % 2 ? 1 : -1), y - k, k % 3 === 0 ? c.D : c.M); if (k % 2) px(b, x, y - k, c.L); }
      px(b, x, y - n, c.L); return;
    }
    if (f.bells) { // campanula: la punta si incurva e ne pendono le campanelle
      px(b, x + 1, y, P.grass[2]); px(b, x + 2, y + 1, P.grass[2]); px(b, x + 3, y + 1, P.grass[1]);
      const n = o < .7 ? 2 : 3;
      for (let k = 0; k < n; k++) { const bx = x + 1 + k * 2, by = y + 2 + k; px(b, bx, by, c.L); px(b, bx - 1, by + 1, c.L); px(b, bx, by + 1, c.M); px(b, bx + 1, by + 1, c.D); px(b, bx - 1, by + 2, c.M); px(b, bx + 1, by + 2, c.D); }
      return;
    }
    const s = f.s, half = o < .7;   // a metà fioritura si vede solo il cuore dello sprite
    const rows = half ? s.slice(1, -1) : s, w = s[0].length, ox = x - (w >> 1), oy = y - rows.length + (half ? 0 : 1);
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch === "." || (half && (i === 0 || i === w - 1))) return;
      px(b, ox + i, oy + j, c[ch]);
    }));
  }

  // ---------- farfalle: arrivano quando ci sono fiori aperti ----------
  function drawFlies() {
    const open = plants.filter(p => p.bloom > .6 && !p.f.tree);
    if (flies.length < Math.min(4, open.length >> 1) && Math.random() < dt * .3)
      flies.push({x: Math.random() < .5 ? -4 : W + 4, y: rnd(G * .4, G * .8), c: pick(["#f6efdc", "#f0d27a", "#eea0a6", "#9cc0e3"]), to: null, wait: 0, ph: rnd(0, 6)});
    for (const f of flies) {
      if (!f.to || (f.wait -= dt) < -rnd(3, 6)) { f.to = pick(open) || null; f.wait = rnd(1.5, 3); }
      const tx = f.to ? f.to.x : W / 2, ty = f.to ? G - f.to.hmax - 5 : G * .5;
      f.x += (tx - f.x) * dt * .8 + Math.sin(t * 3 + f.ph) * dt * 8;
      f.y += (ty - f.y) * dt * .8 + Math.cos(t * 4 + f.ph) * dt * 10;
      const x = Math.round(f.x), y = Math.round(f.y), up = Math.sin(t * 18 + f.ph) > 0;
      px(b, x, y, INK);
      b.fillStyle = f.c; b.fillRect(x - 1, y - (up ? 1 : 0), 1, 1); b.fillRect(x + 1, y - (up ? 1 : 0), 1, 1);
      if (up) { b.fillRect(x - 1, y - 2, 1, 1); b.fillRect(x + 1, y - 2, 1, 1); }
    }
  }

  // ---------- gli animaletti ----------
  function newPal(color, k) {
    return {color, k, fx: rnd(30, W - 44), fy: G, dir: Math.random() < .5 ? 1 : -1, mode: "idle", timer: rnd(.5, 2),
            tx: 0, step: 0, blink: rnd(2, 5), ang: 0, va: 0, leg: 0, vl: 0, st: 1, vs: 0, sq: 0, vy: 0, vx: 0,
            shake: 0, heart: 0, px: 0, pvx: 0, svx: 0};
  }
  const unit = p => Math.max(2, Math.round(S * p.k));   // un pixel dello sprite, in px dello schermo, intero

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
      const fl = plants.find(q => q.bloom > .8 && !q.f.tree && Math.abs(q.x - p.fx) < 3);
      if (fl && !p.smelled?.has(fl) && Math.random() < .5) {   // si ferma ad annusare un fiore
        (p.smelled ||= new Set()).add(fl); p.mode = "smell"; p.timer = rnd(1.6, 2.6); p.heart = 1.2;
        p.dir = fl.x >= p.fx ? 1 : -1;
      } else if (Math.abs(d) < .5 || p.timer < -8) { p.mode = "idle"; p.timer = rnd(1, 4); }
    } else if (p.timer <= 0) {
      if (Math.random() < .7) { p.mode = "walk"; p.tx = Math.min(W - 10, Math.max(10, p.fx + rnd(-60, 60))); p.timer = 0; }
      else { p.mode = "idle"; p.timer = rnd(1, 3); if (Math.random() < .4) p.dir *= -1; }
    }
  }
  function heldPhysics(p) { // lo stesso pendolo della pagina, appeso alla collottola
    const v = (p.px - p.pvx) / dt; p.pvx = p.px;
    const sv = p.svx + (v - p.svx) * Math.min(1, dt * 18), ax = (sv - p.svx) / dt; p.svx = sv;
    let w = p.va;
    w += (-85 * Math.sin(p.ang) - 2.6 * w + (calm ? 0 : ax / 400 * Math.cos(p.ang) + sv / 50)) * dt;
    p.ang = Math.max(-1.2, Math.min(1.2, p.ang + w * dt)); p.va = w;
    p.vl += ((p.ang * .7 - p.leg) * 70 - p.vl * 5) * dt; p.leg += p.vl * dt;
    p.vs += ((1.07 - p.st) * 180 - p.vs * 9) * dt; p.st += p.vs * dt;
  }

  function drawPal(p, mirror) {
    const u = unit(p);
    if (!mirror) {
      p.blink -= dt; if (p.blink < -.12) p.blink = rnd(2.5, 5.5);
      p.sq += -p.sq * 9 * dt; p.shake = Math.max(0, p.shake - dt); p.heart = Math.max(0, p.heart - dt);
    }
    const hang = p.mode === "held" || p.mode === "fall";
    const lift = hang ? 0 : (p.mode === "walk" ? (p.step * 5 | 0) % 2 : ((t * .36 + p.k) % 1 > .55 ? 1 : 0));
    const legLen = hang ? 3 : 1 + lift;
    const shx = p.shake > 0 ? Math.round(Math.sin(t * 60) * u * .6) : 0;
    ctx.save();
    if (mirror) { // riflesso nello stagno: capovolto attorno al pelo dell'acqua
      ctx.beginPath(); ctx.rect(0, WL * S, W * S, (H - WL) * S); ctx.clip();
      ctx.translate(0, 2 * WL * S); ctx.scale(1, -1);
      ctx.globalAlpha = .45; ctx.filter = "brightness(.62) saturate(.7)";
    }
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
        ctx.fillStyle = ch === "A" ? INK : p.color;
        ctx.fillRect(x * u, (y + by) * u, u + .5, u + .5);
      }
    });
    // un filo di luce in alto a sinistra e ombra in basso, come negli alberi
    ctx.globalAlpha *= .22; ctx.fillStyle = "#ffffff"; ctx.fillRect(2 * u, (1 + by) * u, 6 * u, u);
    ctx.fillStyle = INK; ctx.fillRect(1 * u, (6 + by) * u, 13 * u, u); ctx.globalAlpha /= .22;
    if (closed) { ctx.fillStyle = INK; ctx.fillRect(7 * u, (4 + by) * u, 2 * u, u); ctx.fillRect(12 * u, (4 + by) * u, 2 * u, u); }
    for (const lx of LEGS) {
      ctx.save(); ctx.translate((lx + .5) * u, (8 + by) * u); if (legLen === 3) ctx.rotate(p.leg);
      ctx.fillStyle = INK; ctx.fillRect(-.5 * u, 0, u, legLen * u); ctx.restore();
    }
    ctx.restore();
    if (p.heart > 0 && !mirror) { // cuoricino che sale
      const hy = p.fy * S - 9 * u - (1.2 - p.heart) * 14 * S - 6 * S, hx = p.fx * S - 2.5 * S;
      ctx.globalAlpha = Math.min(1, p.heart * 2);
      [".#.#.", "#####", "#####", ".###.", "..#.."].forEach((r, y) => [...r].forEach((c, x) => {
        if (c !== "#") return; ctx.fillStyle = y < 2 && x < 2 ? "#f8c6d0" : P.heart; ctx.fillRect(hx + x * S, hy + y * S, S, S);
      }));
      ctx.globalAlpha = 1;
    }
  }
  function palAt(x, y) { // x, y in px dello schermo
    for (let i = pals.length - 1; i >= 0; i--) {
      const p = pals[i], u = unit(p);
      if (Math.abs(x - p.fx * S) < 8.5 * u && y < p.fy * S + u && y > p.fy * S - 10.5 * u) return p;
    }
  }

  // ---------- l'annaffiatoio (il cursore): latta verde-azzurra, la punta del beccuccio è il cursore ----------
  const CAN = [
    "....######........",
    "...#......#.......",
    "..#........#......",
    "############....##",
    "#hhhhhhhhhh#...#w#",
    "#cchhcccccc#..#c#.",
    "#chcccccccd#.#c#..",
    "#cccccccccd##c#...",
    "#ccccccccccdc#....",
    "#cccccccccd####...",
    "#dddddddddd#......",
    "############......"];
  function drawCan() {
    if (!ptr.in || held) return;
    const hover = !ptr.down && palAt(ptr.x, ptr.y);
    cv.style.cursor = hover ? "grab" : "none";
    if (hover) return;
    const s = Math.max(2, S - 1), tilt = -.2 + ptr.pour * .75;
    const col = {"#": INK, h: "#b4dccd", c: "#6faaa2", d: "#3f7470", w: "#dcefe6"};
    ctx.save(); ctx.translate(ptr.x, ptr.y); ctx.rotate(tilt); ctx.translate(-16.5 * s, -3.5 * s);
    CAN.forEach((r, y) => [...r].forEach((c, x) => { if (c !== ".") { ctx.fillStyle = col[c]; ctx.fillRect(x * s, y * s, s + .4, s + .4); } }));
    ctx.restore();
  }

  // ---------- il ciclo ----------
  function frame(now) {
    dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
    const target = ptr.in && !calm ? (ptr.x / (W * S) - .5) * 2 : 0;
    par += (target - par) * Math.min(1, dt * 2.5);           // gli strati lontani seguono piano il mouse
    drawSky(); pour(); sprout(); drawPlants(); drawBank(); drawFlies(); drawMotes(); drawDrops();
    drawWater();
    ctx.drawImage(buf, 0, 0, W * S, H * S);
    pals.forEach(think);
    pals.forEach(p => { if (p.mode !== "held") drawPal(p, true); });
    [...pals].sort((a, c) => (a === held) - (c === held)).forEach(p => drawPal(p, false));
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
        ready = true;
        clouds = [3, 17, 29, 41].map((s, i) => ({img: cloudSprite(s), x: W * i / 4 + rnd(-10, 10), y: rnd(4, H * .25) | 0, v: rnd(1, 2.4)}));
        pals = [newPal(COLORS[0], 1), ...COLORS.slice(1).sort(() => Math.random() - .5).slice(0, 3).map(c => newPal(c, rnd(.67, 1.34)))];
        // qualche piantina già nata, per non partire da un prato vuoto
        for (let i = 0; i < 4; i++) { const x = rnd(30, W - 46) | 0; for (let k = -3; k <= 3; k++) if (x + k < W) wet[x + k] = .9; }
        for (let i = 0; i < 60; i++) { dt = .1; sprout(); }
        plants.forEach(p => { p.g = Math.random() < .5 ? 1 : rnd(.3, .8); p.bloom = p.g === 1 ? 1 : 0; });
      }
      last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    });
  }
  dlg.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; });
  addEventListener("resize", () => { if (dlg.open) resize(); });
  // in sola lettura, per i test: dove sono gli animaletti
  window.Prato = {open, get pals() { return pals.map(p => ({x: p.fx * S, y: p.fy * S, u: unit(p), mode: p.mode})); }};
})();
