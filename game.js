// Il prato: un piccolo gioco a pixel, visto di lato.
// Stile: forme geometriche e piatte, a blocchi; la luce cambia col giorno (alba, giorno, tramonto,
// notte); ogni elemento ha il suo contorno scuro.
// Colori: una tavolozza di 23 tinte, fatta di due scale che si incontrano nel giallo, una fredda
// (blu notte, blu, petrolio, verde, giallo) e una calda (giallo, ocra, arancio, rosso, vino, viola),
// più i quasi-neri. Ogni elemento della scena è una voce a sé nella tabella E, con le sue tinte
// (contorno, ombra, base, luce) scelte da quella tavolozza; nel resto del codice non c'è nessun colore.
// La luce: il sole viene dall'alto a sinistra; la "luce" va sui bordi in alto e a sinistra, l'"ombra"
// in basso e a destra. La profondità: il lontano è freddo e scuro, sagome blu nella foschia; più ci si
// avvicina più si scalda e si schiarisce, fino al prato al sole in primo piano. I colori caldi
// (alberi rossi, fiori, animaletti, annaffiatoio) sono gli accenti, sul fondo freddo.
// Tecnica, come nei giochi a pixel che girano lisci: quasi tutto è un'immagine già pronta disegnata
// in un colpo solo, il mondo è una tela piccola ingrandita una volta sola, niente filtri.
// Si gioca così: tieni premuto per annaffiare; dove la terra resta bagnata nascono e crescono piante
// e fiori; gli animaletti ci vivono, li prendi per la collottola e li lasci dove vuoi; spinti sotto
// terra si schiacciano e, lasciati, saltano in aria.
(() => {
  const root = document.getElementById("prato"), cv = root.querySelector("canvas"), ctx = cv.getContext("2d");
  const layer = (w = 1, h = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", {willReadFrequently: false})]; };
  const [buf, b] = layer();        // la scena intera, a bassa risoluzione
  const [wld, w] = layer();        // il mondo senza il cielo: si tinge con la luce dell'ora
  const [farC, farG] = layer(), [wood1C, wood1G] = layer(), [wood2C, wood2G] = layer();
  const [treeC, treeG] = layer(), [bankC, bankG] = layer(), [reflC, reflG] = layer(), [tmpC, tmpG] = layer();
  const skies = [];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- la tavolozza: 23 tinte, e niente fuori da qui ----------
  const T = {
    nero: "#000000", rosso: "#ad2626", cremisi: "#891925", vino: "#6d0e38", prugna: "#520740",
    viola: "#340849", melanzana: "#13042e", notte: "#03021b", inchiostro: "#0e082e", indaco: "#100937",
    bluNotte: "#101c52", blu: "#1a3b6d", petrolio: "#257180", acqua: "#329282", smeraldo: "#389b6a",
    verde: "#48ad50", prato: "#8fc85b", lime: "#c3db63", limone: "#e4e16c",
    ocra: "#d1a654", ambra: "#c8893e", terracotta: "#bf6b42", mattone: "#b64335"
  };
  // più quieta: ogni tinta perde un quarto del suo colore, verso il grigio della stessa luminosità
  const MUTE = .27;
  for (const k in T) {
    const [r, g, b2] = [1, 3, 5].map(i => parseInt(T[k].slice(i, i + 2), 16)), l = .3 * r + .59 * g + .11 * b2;
    T[k] = "#" + [r, g, b2].map(v => Math.round(v + (l - v) * MUTE).toString(16).padStart(2, "0")).join("");
  }
  // le due scale, dal più scuro al più chiaro: servono a trovare la tinta vicina più chiara o più scura
  const SCALE = [
    [T.bluNotte, T.blu, T.petrolio, T.acqua, T.smeraldo, T.verde, T.prato, T.lime, T.limone],
    [T.viola, T.prugna, T.vino, T.cremisi, T.rosso, T.mattone, T.terracotta, T.ambra, T.ocra, T.limone]
  ];
  const near = (c, k) => { for (const sc of SCALE) { const i = sc.indexOf(c); if (i >= 0) return sc[Math.max(0, Math.min(sc.length - 1, i + k))]; } return c; };
  const INK = T.notte;                 // il contorno di tutto ciò che sta in primo piano

  // ---------- gli elementi della scena, ognuno con le sue tinte ----------
  const E = {
    // in cielo
    sole:        {core: T.limone, halo: T.lime},
    luna:        {core: T.limone, halo: T.blu},
    stelle:      T.limone,
    nuvole:      {light: T.lime, base: T.acqua, shade: T.petrolio},                // della stessa famiglia del cielo, accese in cima
    raggi:       T.limone,
    // lontano: sagome fredde, contorno appena più scuro della loro tinta
    lontano:     {light: T.blu, shade: T.bluNotte, line: T.indaco},               // il Vesuvio e le colline: la sagoma più scura
    boscoLontano:{light: T.acqua, base: T.petrolio, line: T.blu},
    boscoVicino: {light: T.verde, base: T.smeraldo, line: T.bluNotte},
    // in primo piano: al sole, col contorno quasi nero
    alberoRosso: {light: T.ocra, base: T.ambra, shade: T.terracotta, line: INK},
    alberoVerde: {light: T.lime, base: T.prato, shade: T.verde, line: INK},
    tronco:      {light: T.vino, shade: T.prugna},
    erba:        {light: T.prato, base: T.verde, shade: T.smeraldo, line: INK},
    terra:       {top: T.viola, deep: T.melanzana, wet: T.notte},
    stagno:      {veil: T.bluNotte, edge: INK, glint: T.acqua, glintNight: T.lime},
    gocce:       {big: T.petrolio, small: T.lime},
    lucciole:    {glow: T.lime, core: T.limone},
    pulviscolo:  T.limone,
    farfalle:    [T.limone, T.terracotta, T.prato],
    cuore:       {base: T.rosso, light: T.terracotta},
    annaffiatoio:{light: T.ocra, base: T.ambra, shade: T.terracotta, line: INK},    // rame
    animaletti:  [T.limone, T.lime, T.prato, T.ocra, T.ambra, T.terracotta, T.acqua]
  };
  // l'ora del giorno: il cielo (una tinta sola, piatta) e la luce che tinge la scena, con la sua forza
  const HOURS = {
    giorno:   {sky: T.petrolio,      tint: T.limone,     a: 0},
    tramonto: {sky: T.vino,      tint: T.terracotta, a: .22},
    notte:    {sky: T.notte, tint: T.inchiostro, a: .5},
    alba:     {sky: T.viola,      tint: T.ambra,      a: .15}
  };
  const DAY = 150;
  const KEYS = [[0, "giorno"], [.42, "giorno"], [.5, "tramonto"], [.57, "notte"], [.86, "notte"], [.93, "alba"], [1, "giorno"]];
  const NAMES = Object.keys(HOURS);
  const COLORS = E.animaletti;
  // i fiori: stesso disegno per tutti, L luce, M base, D ombra (la tinta vicina più scura), K cuore
  const FLOWERS = [
    {k: "margherita", h: [12, 19], leaf: "small", c: {L: T.limone, M: T.lime, D: T.ocra, K: T.ambra},
      s: ["..L..", ".LKM.", "LKKKM", ".MKD.", "..D.."]},
    {k: "papavero", h: [14, 22], leaf: "small", c: {L: T.mattone, M: T.rosso, D: T.cremisi, K: INK},
      s: ["L...M", "LLMMM", "LMKMD", ".MMD."]},
    {k: "tulipano", h: [10, 15], leaf: "blade", c: {L: T.terracotta, M: T.mattone, D: T.rosso},
      s: ["L.M", "LMM", "LMD", ".M."]},
    {k: "girasole", h: [30, 42], leaf: "broad", c: {L: T.limone, M: T.ocra, D: T.ambra, K: T.prugna},
      s: [".L.L.L.", "LLMMMMD", ".MKKKD.", "LMKKKMD", ".MKKKD.", "LMMMMDD", ".D.D.D."]},
    {k: "lavanda", h: [16, 24], leaf: "blade", c: {L: T.vino, M: T.prugna, D: T.viola}, spike: true},
    {k: "campanula", h: [13, 19], leaf: "small", c: {L: T.acqua, M: T.petrolio, D: T.blu}, bells: true},
    {k: "alberello", h: [30, 42], tree: true}
  ];
  const ramp = e => [e.shade, e.base, e.light];
  // l'animaletto della pagina, con la faccia a destra
  const BODY = ["..AAAAAAAAAAA..", "AABBBBBBBBBBBAA", "ABBBBBBBBBBBBBA", "ABBBBBBBBBBBBBA",
                "ABBBBBBBABBBABA", "ABBBBBBBBAAABBA", "ABBBBBBBBBBBBBA", "ABAAAAABAAAAABA"];
  const LEGS = [1, 4, 7, 13];

  let intro = 1, pageBg = "#fcfcfb", running = false;
  // l'entrata in scena: 0 → 1 in poco più di due secondi; seg(a, b) è il pezzo di quella corsa che va da a a b
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const seg = (a, z, back) => { const x = clamp01((intro - a) / (z - a)); if (back) { const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; } return 1 - (1 - x) ** 3; };
  let S = 3, W = 0, H = 0, G = 0, WL = 0, t = 0, dt = .016, raf = 0, last = 0, par = 0, day = .08;
  let wet = [], plants = [], drops = [], bits = [], clouds = [], flies = [], motes = [], pals = [], stars = [], bugs = [];
  let light = {a: 0, tint: T.limone, night: 0, sun: 1};
  const ptr = {x: -99, y: -99, in: false, down: false, pour: 0};
  let held = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.random() * a.length | 0];
  const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let r = Math.imul(s ^ s >>> 15, 1 | s); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
  const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, f) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, "0")).join(""); };

  // contorno scuro attorno a tutto ciò che è disegnato su una tela trasparente (un pixel, ai quattro lati)
  function outline(c, color) {
    const g = c.getContext("2d"), cw = c.width, ch = c.height;
    if (!cw || !ch) return;
    const d = g.getImageData(0, 0, cw, ch).data, solid = new Uint8Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) solid[i] = d[i * 4 + 3] > 0;
    g.fillStyle = color;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < cw - 1 && solid[i + 1]) || (y > 0 && solid[i - cw]) || (y < ch - 1 && solid[i + cw])) g.fillRect(x, y, 1, 1);
    }
  }

  // ---------- alberi geometrici: chioma a blocchi arrotondati, fascia chiara in alto, ombra in basso ----------
  function blockTree(g, x, base, trunkH, cw, chh, ramp, seed, grow = 1) {
    const R = seeded(seed), top = base - trunkH;
    const tw = Math.max(1, Math.round((cw > 18 ? 3 : 2) * Math.min(1, grow * 1.5)));
    g.fillStyle = E.tronco.light; g.fillRect(x - (tw >> 1), top, tw, trunkH + 1);
    if (tw > 1) { g.fillStyle = E.tronco.shade; g.fillRect(x - (tw >> 1) + tw - 1, top, 1, trunkH + 1); }
    cw = Math.round(cw * grow); chh = Math.round(chh * grow);
    if (cw < 3) return;
    // due o tre blocchi sovrapposti, il più largo in basso
    const tiers = cw > 14 ? 3 : 2, boxes = [];
    for (let i = 0; i < tiers; i++) {
      const bw = Math.round(cw * (1 - i * .22)), bh = Math.round(chh * (.55 - i * .08)) + 2;
      const by = Math.round(top + chh * .25 - i * chh * .32 - bh / 2), bx = Math.round(x - bw / 2 + (R() - .5) * 3 * grow);
      boxes.push([bx, by, bw, bh]);
    }
    for (const [bx, by, bw, bh] of boxes) {
      const r = Math.min(3, bh >> 1);
      for (let yy = 0; yy < bh; yy++) {
        const inset = yy < r ? r - yy : yy >= bh - r ? yy - (bh - r - 1) : 0;   // angoli smussati a gradini
        const col = yy < 2 ? ramp[2] : yy >= bh - 2 ? ramp[0] : ramp[1];
        g.fillStyle = col; g.fillRect(bx + inset, by + yy, bw - inset * 2, 1);
      }
      // qualche foglia accesa, quadratini a due pixel
      for (let k = 0; k < bw / 7; k++) { g.fillStyle = ramp[2]; g.fillRect(bx + 2 + (R() * (bw - 5) | 0), by + 2 + (R() * Math.max(1, bh - 5) | 0), 2, 1); }
    }
  }

  // ---------- gli strati fermi, disegnati una volta per misura ----------
  function paintLayers() {
    // i cieli delle quattro ore: una tinta piatta ciascuno
    skies.length = 0;
    for (const n of NAMES) {
      const [c, g] = layer(W, H);
      g.fillStyle = HOURS[n].sky; g.fillRect(0, 0, W, H);
      skies.push(c);
    }

    // lontano: colline e il Vesuvio, due toni, contorno morbido color crepuscolo
    const M = 8; farC.width = W + M * 2; farC.height = H; farG.clearRect(0, 0, farC.width, H);
    farG.fillStyle = E.lontano.light;
    for (let x = 0; x < farC.width; x++) { const hy = Math.round(G - H * .2 - H * .03 * Math.sin(x / 29 + 1)); farG.fillRect(x, hy, 1, H - hy); }
    const vx = Math.round(W * .7) + M, vb = Math.round(G - H * .17), vh = H * .2, vw = W * .2, top = {};
    for (let x = -Math.round(vw * 1.5); x <= vw; x++) {
      const cone = vh * (1 - Math.abs((x - vw * .1) / (vw * .9)) ** 1.35);
      const somma = vh * .78 * (1 - Math.abs((x + vw * .55) / (vw * .95)) ** 1.7);
      let y = Math.max(cone, somma);
      if (Math.abs(x - vw * .1) < vw * .09) y = Math.min(y, vh * .93);      // la cima tronca
      top[x] = Math.round(vb - Math.max(0, y));
    }
    for (let x = -Math.round(vw * 1.5); x <= vw; x++) {
      farG.fillStyle = x < vw * .1 ? E.lontano.light : E.lontano.shade;   // una faccia in luce, l'altra in ombra
      farG.fillRect(vx + x, top[x], 1, vb + 2 - top[x]);
    }
    outline(farC, E.lontano.line);

    // boschi: sagome piatte a grappoli, bordo in alto acceso, contorno più scuro della loro tinta
    const woods = (g, c, m, top, colors, seed, step, line) => {
      c.width = W + m * 2; c.height = H; g.clearRect(0, 0, c.width, H);
      const R = seeded(seed), cw = c.width, sky = new Int16Array(cw).fill(H);
      for (let x = -4; x < cw + 4; x += step + (R() * step | 0)) {
        const r = 3 + R() * (step * .8), y = top + R() * 6;
        for (let k = 0; k < 3; k++) {
          const cx = x + (R() - .5) * r * 1.4, cy = y - R() * r * 1.2, rr = r * (.6 + R() * .4);
          for (let dx = -Math.ceil(rr); dx <= rr; dx++) {
            const X = Math.round(cx + dx); if (X < 0 || X >= cw) continue;
            sky[X] = Math.min(sky[X], Math.round(cy - Math.sqrt(Math.max(0, rr * rr - dx * dx))));
          }
        }
      }
      for (let X = 0; X < cw; X++) {
        const y = Math.min(sky[X], Math.round(top + 6));
        g.fillStyle = colors[0]; g.fillRect(X, y, 1, H - y);
        g.fillStyle = colors[1]; g.fillRect(X, y, 1, X > 0 && sky[X - 1] > sky[X] ? 2 : 1);
      }
      outline(c, line);
    };
    woods(wood1G, wood1C, 8, G - H * .15, [E.boscoLontano.base, E.boscoLontano.light], 11, 5, E.boscoLontano.line);
    woods(wood2G, wood2C, 14, G - H * .065, [E.boscoVicino.base, E.boscoVicino.light], 23, 6, E.boscoVicino.line);

    // due alberi grandi a far da cornice, col contorno scuro
    treeC.width = W; treeC.height = H;
    const cA = Math.max(20, Math.min(32, W * .16)), cB = Math.max(18, Math.min(26, W * .13));
    blockTree(treeG, 10, G, Math.round(Math.min(H * .3, cA * 1.3)), cA, Math.min(30, cA * .95), ramp(E.alberoRosso), 5);
    blockTree(treeG, W - 12, G, Math.round(Math.min(H * .26, cB * 1.3)), cB, Math.min(26, cB * .95), ramp(E.alberoVerde), 9);
    outline(treeC, INK);

    // riva: erba in tre toni, terra in due, contorno scuro sul bordo dell'erba
    bankC.width = W; bankC.height = WL - G + 5;
    const R = seeded(3);
    bankG.fillStyle = E.terra.top; bankG.fillRect(0, 5, W, 3);
    bankG.fillStyle = E.terra.deep; bankG.fillRect(0, 8, W, bankC.height - 8);
    for (let x = 0; x < W; x++) {
      const h = 1 + (R() * 3 | 0);
      for (let i = 0; i < h; i++) px(bankG, x, 4 - i, ramp(E.erba)[Math.min(2, i + (x % 3 === 0 ? 1 : 0))]);
      px(bankG, x, 5, E.erba.shade);
    }
    outline(bankC, E.erba.line);
  }

  // nuvole: forme piatte a blocchi, crema con il fondo color nebbia e un contorno tenue
  function cloudSprite(seed) {
    const R = seeded(seed), cw = 26 + (R() * 22 | 0), [c, g] = layer(cw + 6, 14);
    const n = 3 + (R() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const bw = Math.round(cw * (.35 + R() * .3)), bh = 4 + (R() * 5 | 0), bx = 3 + Math.round((cw - bw) * i / (n - 1)), by = 12 - bh;
      g.fillStyle = E.nuvole.base; g.fillRect(bx + 1, by, bw - 2, bh); g.fillRect(bx, by + 1, bw, bh - 1);
      g.fillStyle = E.nuvole.light; g.fillRect(bx + 1, by, bw - 2, 1);
    }
    g.fillStyle = E.nuvole.shade; g.fillRect(3, 11, cw - 1, 1);
    return c;
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    S = Math.max(3, Math.round(r.width / 240));
    const oW = W;
    W = Math.ceil(r.width / S); H = Math.ceil(r.height / S); G = Math.round(H * .66); WL = G + 6;
    cv.width = Math.round(r.width); cv.height = Math.round(r.height); ctx.imageSmoothingEnabled = false;
    buf.width = wld.width = W; buf.height = wld.height = H; b.imageSmoothingEnabled = w.imageSmoothingEnabled = false;
    reflC.width = W; reflC.height = WL;
    if (W !== oW) wet = Array.from({length: W}, (_, x) => wet[x] || 0);
    stars = Array.from({length: Math.round(W * G / 260)}, () => ({x: rnd(0, W) | 0, y: rnd(0, G * .7) | 0, big: Math.random() < .15, ph: rnd(0, 6)}));
    paintLayers();
    pals.forEach(p => { p.fx = Math.min(W - 8, Math.max(8, p.fx)); if (p.mode !== "held" && !(p.wait > 0)) p.fy = G; });
    plants = plants.filter(p => p.x < W - 2);
  }

  // ---------- l'ora del giorno: quale cielo, quanta tinta, quanta notte ----------
  function hour() {
    day = (day + dt / DAY) % 1;
    let i = 0; while (KEYS[i + 1][0] <= day) i++;
    const [p0, n0] = KEYS[i], [p1, n1] = KEYS[i + 1], f = (day - p0) / (p1 - p0);
    const A = HOURS[n0], B = HOURS[n1];
    const nightOf = n => n === "notte" ? 1 : 0;
    light = {from: NAMES.indexOf(n0), to: NAMES.indexOf(n1), f, a: A.a + (B.a - A.a) * f, tint: mix(A.tint, B.tint, f),
             night: nightOf(n0) + (nightOf(n1) - nightOf(n0)) * f};
  }
  function drawSky() {
    b.drawImage(skies[light.from], 0, 0);
    if (light.from !== light.to) { b.globalAlpha = light.f; b.drawImage(skies[light.to], 0, 0); b.globalAlpha = 1; }
    if (intro < 1) { b.globalAlpha = 1 - seg(.4, .85); b.fillStyle = pageBg; b.fillRect(0, 0, W, H); b.globalAlpha = 1; }   // il cielo si accende dopo
    // stelle: puntini e qualche crocetta che scintilla
    if (light.night > .05) for (const s of stars) {
      b.globalAlpha = light.night * (.5 + .5 * Math.sin(t * 2 + s.ph));
      b.fillStyle = E.stelle; b.fillRect(s.x, s.y, 1, 1);
      if (s.big) { b.fillRect(s.x - 1, s.y, 3, 1); b.fillRect(s.x, s.y - 1, 1, 3); }
    }
    b.globalAlpha = 1;
    // il sole di giorno e la luna di notte, su un arco
    const arc = (u, c, halo) => {
      const x = Math.round(W * (.08 + u * .84)), y = Math.round(G * .55 - Math.sin(u * Math.PI) * G * .42);
      b.globalAlpha = .18; b.fillStyle = halo; b.fillRect(x - 6, y - 4, 13, 9); b.fillRect(x - 4, y - 6, 9, 13);
      b.globalAlpha = .3; b.fillRect(x - 4, y - 3, 9, 7); b.fillRect(x - 3, y - 4, 7, 9);
      b.globalAlpha = 1; b.fillStyle = c; b.fillRect(x - 2, y - 1, 5, 3); b.fillRect(x - 1, y - 2, 3, 5);
    };
    const sun = (day + .1) % 1;                     // il sole sorge all'alba e tramonta al tramonto
    if (sun < .65) arc(sun / .65, E.sole.core, E.sole.halo);
    if (day > .5 && day < .95) arc((day - .5) / .45, E.luna.core, E.luna.halo);
  }

  // ---------- il mondo (tela a parte, poi tinto dall'ora) ----------
  function drawWorld() {
    w.clearRect(0, 0, W, H);
    for (const c of clouds) {
      c.x += c.v * dt; if (c.x > W + 4) { c.x = -c.img.width - 4; c.y = rnd(4, H * .25) | 0; }
      w.globalAlpha = seg(.5, .9); w.drawImage(c.img, Math.round(c.x - par), c.y); w.globalAlpha = 1;
    }
    // entrando in scena: le colline e i boschi salgono da dietro la riva, uno dopo l'altro
    w.drawImage(farC, Math.round(-8 - par * 2), Math.round((1 - seg(.15, .6)) * H * .55));
    w.drawImage(wood1C, Math.round(-8 - par * 4), Math.round((1 - seg(.25, .7)) * H * .4));
    const sunny = 1 - Math.min(1, light.a * 3 + light.night);   // raggi di luce solo col sole alto
    if (sunny > .05) {
      w.fillStyle = E.raggi;
      for (let i = 0; i < 2; i++) {
        w.globalAlpha = seg(.6, 1) * sunny * (calm ? .1 : .07 + .05 * Math.sin(t * .4 + i * 2));
        const x0 = W * (.25 + i * .35);
        w.beginPath(); w.moveTo(x0, 0); w.lineTo(x0 + 9, 0); w.lineTo(x0 + 9 + H * .55, G); w.lineTo(x0 + H * .55, G); w.fill();
      }
      w.globalAlpha = 1;
    }
    w.drawImage(wood2C, Math.round(-14 - par * 6), Math.round((1 - seg(.35, .78)) * H * .3));
    const tg = seg(.45, .92, true);            // i due alberi crescono dal piede, con un piccolo rimbalzo
    if (tg > .01) { w.save(); w.translate(0, G + 1); w.scale(1, tg); w.translate(0, -G - 1); w.drawImage(treeC, 0, 0); w.restore(); }
    drawPlants(); drawBank(); drawFlies(); drawDrops();
    // la luce dell'ora: una velatura che tocca solo ciò che c'è (il cielo ha già il suo colore)
    if (light.a > .01) { w.globalCompositeOperation = "source-atop"; w.globalAlpha = light.a; w.fillStyle = light.tint; w.fillRect(0, 0, W, H); w.globalAlpha = 1; w.globalCompositeOperation = "source-over"; }
    b.drawImage(wld, 0, 0);
  }
  function drawBank() {
    w.drawImage(bankC, 0, G - 5);
    // la terra bagnata: tre gradini di scuro, a strisce intere
    w.fillStyle = E.terra.wet;
    let x0 = 0, lv0 = 0;
    for (let x = 0; x <= W; x++) {
      let lv = 0;
      if (x < W) { let m = 0; for (let k = -3; k <= 3; k++) m += (wet[x + k] || 0) * (4 - Math.abs(k)); m /= 16; lv = m > .6 ? 3 : m > .3 ? 2 : m > .08 ? 1 : 0; }
      if (lv !== lv0 || x === W) {
        if (lv0) { w.globalAlpha = lv0 * .16; w.fillRect(x0, G + 1, x - x0, WL - G - 1); }
        x0 = x; lv0 = lv;
      }
    }
    w.globalAlpha = 1;
  }
  // lucciole di notte e granelli di polline di giorno: piccole luci che non si tingono
  function drawGlow() {
    const n = Math.round(light.night * 10);
    while (bugs.length < n) bugs.push({x: rnd(20, W - 20), y: rnd(G - 30, G - 4), vx: 0, vy: 0, ph: rnd(0, 6)});
    if (bugs.length > n) bugs.length = n;
    for (const f of bugs) {
      f.vx += (Math.random() - .5) * 40 * dt; f.vy += (Math.random() - .5) * 40 * dt; f.vx *= .97; f.vy *= .97;
      f.x = Math.max(4, Math.min(W - 4, f.x + f.vx * dt)); f.y = Math.max(G * .5, Math.min(G - 2, f.y + f.vy * dt));
      const on = .5 + .5 * Math.sin(t * 2.2 + f.ph), x = Math.round(f.x), y = Math.round(f.y);
      b.fillStyle = E.lucciole.glow;
      b.globalAlpha = .12 * on; b.fillRect(x - 2, y - 1, 5, 3); b.fillRect(x - 1, y - 2, 3, 5);
      b.globalAlpha = .35 * on; b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3);
      b.globalAlpha = .4 + .6 * on; b.fillStyle = E.lucciole.core; b.fillRect(x, y, 1, 1);
    }
    while (motes.length < 6) motes.push({x: rnd(0, W), y: rnd(G * .3, G), v: rnd(1, 3), ph: rnd(0, 6)});
    b.fillStyle = E.pulviscolo;
    for (const m of motes) {
      m.y -= m.v * dt; m.x += Math.sin(t * .8 + m.ph) * dt * 2;
      if (m.y < G * .25) { m.y = G - rnd(0, 6); m.x = rnd(0, W); }
      b.globalAlpha = (1 - light.night) * (.3 + .7 * Math.max(0, Math.sin(t * 1.7 + m.ph))); b.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
    b.globalAlpha = 1;
  }
  // lo stagno: la scena capovolta una volta sola in un'altra tela, poi stesa a strisce increspate
  function drawWater() {
    reflG.setTransform(1, 0, 0, -1, 0, WL); reflG.drawImage(buf, 0, 0, W, WL, 0, 0, W, WL); reflG.setTransform(1, 0, 0, 1, 0, 0);
    const n = H - WL;
    for (let i = 0; i < n; i += 2) {
      const src = Math.min(WL - 2, Math.round(i * 1.15));
      const ox = calm ? 0 : Math.round(Math.sin(t * 1.3 + i * .5) * (.4 + i / n * 1.6));
      b.drawImage(reflC, 0, src, W, 2, ox, WL + i, W, 2);
    }
    b.globalAlpha = .5; b.fillStyle = E.stagno.veil; b.fillRect(0, WL, W, n); b.globalAlpha = 1;
    b.fillStyle = E.stagno.edge; b.fillRect(0, WL, W, 1);
    b.fillStyle = light.night > .5 ? E.stagno.glintNight : E.stagno.glint;
    for (let k = 0; k < W / 24; k++) {
      const y = WL + 3 + (k * 7 % (n - 4)), x = ((k * 53 + t * (3 + k % 3) * (k % 2 ? 1 : -1)) % (W + 10) + W + 10) % (W + 10) - 5;
      b.globalAlpha = (.3 + .25 * Math.sin(t * 2 + k)) * (1 - light.night * .5); b.fillRect(Math.round(x), y, 3, 1);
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
      const hit = pals.find(p => { const ww = unit(p) / S; return p.mode !== "held" && Math.abs(d.x - p.fx) < 7 * ww && d.y > p.fy - 9 * ww && d.y < p.fy; });
      if (hit) { hit.shake = Math.max(hit.shake, .5); drops.splice(i, 1); continue; }
      if (d.y >= G - 1) {
        const x = Math.round(d.x);
        for (let k = -2; k <= 2; k++) if (wet[x + k] !== undefined) wet[x + k] = Math.min(1.4, wet[x + k] + (k ? .006 : .014));
        water(x);
        if (Math.random() < .3) bits.push({x: d.x, y: G - 1, vx: rnd(-14, 14), vy: rnd(-30, -10), life: .3});
        drops.splice(i, 1); continue;
      }
      w.fillStyle = d.big ? E.gocce.big : E.gocce.small; w.fillRect(Math.round(d.x), Math.round(d.y), 1, d.big ? 2 : 1);
    }
    w.fillStyle = E.gocce.small;
    for (let i = bits.length - 1; i >= 0; i--) {
      const s = bits[i];
      s.life -= dt; s.vy += 200 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) { bits.splice(i, 1); continue; }
      w.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
    for (let x = 0; x < W; x++) wet[x] *= 1 - .035 * dt;   // la terra si asciuga piano (metà in circa 20 secondi)
  }

  // ---------- piante: crescono con l'acqua che bevono ----------
  // Ogni goccia che cade vicino a una pianta le dà da bere; quello che beve diventa crescita, a scatti
  // di un pixel che si vedono, e a ogni scatto la pianta fa un piccolo rimbalzo. Nella terra solo
  // umida crescono piano piano; all'asciutto si fermano. Ognuna è un'immagine pronta col suo
  // contorno, ridisegnata solo quando cambia.
  const treeZone = x => x < 26 || x > W - 26;
  function newPlant(x, f) {
    const hmax = Math.round(rnd(f.h[0], f.h[1])), leaves = [];
    for (let y = 3; y < hmax - 4; y += (f.leaf === "broad" ? 5 : 4) + (Math.random() * 3 | 0)) leaves.push({y, side: leaves.length % 2 ? 1 : -1});
    const [c, g] = layer(f.tree ? 30 : 17, hmax + 16);
    return {x, f, hmax, g: 0, drink: 0, pop: 0, leaves, bloom: 0, seed: Math.random() * 1e9 | 0, cv: c, cx: g, key: "", ph: rnd(0, 6)};
  }
  function sprout() {
    if (plants.length > W / 7) return;
    for (let tries = 0; tries < 3; tries++) {
      const x = 3 + (Math.random() * (W - 6) | 0);
      if (wet[x] < .45 || Math.random() > dt * 6 || treeZone(x)) continue;
      const f = Math.random() < .1 ? FLOWERS[6] : pick(FLOWERS.slice(0, 6));
      if (plants.some(p => Math.abs(p.x - x) < (f.tree || p.f.tree ? 16 : 6))) continue;
      const p = newPlant(x, f); p.pop = 1; plants.push(p);
      return;
    }
  }
  // una goccia arriva a terra in x: la beve la pianta lì vicino
  function water(x) {
    for (const p of plants) if (Math.abs(p.x - x) <= (p.f.tree ? 4 : 2)) p.drink = Math.min(1, p.drink + (p.f.tree ? .006 : .012));
  }
  const SPARK = [];
  function renderPlant(p) {
    const g = p.cx, ox = p.cv.width >> 1, base = p.cv.height - 1, SG = ramp(E.erba);
    g.clearRect(0, 0, p.cv.width, p.cv.height);
    if (p.f.tree) { renderTree(p, g, ox, base); outline(p.cv, E.alberoVerde.line); return; }
    const f = p.f, h = Math.max(1, Math.round(p.hmax * Math.min(1, p.g / .85)));
    // il germoglio: due foglioline a V
    if (h < 5) {
      g.fillStyle = SG[1]; g.fillRect(ox, base - h + 1, 1, h);
      px(g, ox - 1, base - h, SG[2]); px(g, ox + 1, base - h, SG[1]); if (h > 2) { px(g, ox - 2, base - h - 1, SG[2]); px(g, ox + 2, base - h - 1, SG[1]); }
      outline(p.cv, INK); return;
    }
    // il gambo, un pixel, con la luce a sinistra nelle piante alte
    g.fillStyle = SG[1]; g.fillRect(ox, base - h + 1, 1, h);
    if (f.leaf === "broad") { g.fillStyle = SG[0]; g.fillRect(ox + 1, base - h + 3, 1, h - 3); }
    // le foglie, in diagonale verso l'alto, più grandi man mano che la pianta cresce
    const big = p.g > .5;
    for (const l of p.leaves) {
      if (l.y > h - 3) continue;
      const s = l.side, y = base - l.y, L = (dx, dy, c) => px(g, ox + s * dx, y + dy, c);
      if (f.leaf === "blade") { L(1, 0, SG[1]); L(1, -1, SG[1]); L(2, -2, SG[2]); if (big) L(2, -3, SG[2]); }
      else if (f.leaf === "broad") { L(1, 0, SG[1]); L(2, 0, SG[1]); L(2, -1, SG[2]); L(3, -1, SG[1]); if (big) { L(3, -2, SG[2]); L(4, -2, SG[2]); L(2, 1, SG[0]); L(3, 0, SG[0]); } }
      else { L(1, 0, SG[1]); L(2, -1, SG[2]); if (big) { L(1, -1, SG[1]); L(3, -2, SG[2]); } }
    }
    const x = ox, y = base - h, c = f.c, o = p.g < 1 ? 0 : p.bloom;
    if (p.g >= .85) {
      if (o < .35) { px(g, x, y, SG[1]); px(g, x, y - 1, c.M); if (o > .15) { px(g, x - 1, y - 1, SG[2]); px(g, x + 1, y - 1, SG[1]); px(g, x, y - 2, c.L); } }   // il bocciolo
      else if (f.spike) { const n = o < .7 ? 4 : 7; for (let k = 0; k < n; k++) { px(g, x - 1, y - k, k % 3 === 0 ? c.D : c.M); px(g, x, y - k, c.L); px(g, x + 1, y - k, c.M); } px(g, x, y - n, c.L); }
      else if (f.bells) {
        px(g, x, y, SG[1]); px(g, x + 1, y - 1, SG[1]); px(g, x + 2, y - 1, SG[1]);
        for (let k = 0; k < (o < .7 ? 2 : 3); k++) { const bx = x + 1 + k * 2 - 2, by = y + k * 2; px(g, bx, by, SG[1]); px(g, bx, by + 1, c.L); px(g, bx - 1, by + 2, c.M); px(g, bx, by + 2, c.M); px(g, bx + 1, by + 2, c.D); }
      } else {
        const s = f.s, half = o < .7, rows = half ? s.slice(1, -1) : s, sw = s[0].length, sx = x - (sw >> 1), sy = y - rows.length + (half ? 0 : 1);
        rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== "." && !(half && (i === 0 || i === sw - 1))) px(g, sx + i, sy + j, c[ch]); }));
      }
    }
    outline(p.cv, INK);
  }
  // l'alberello: prima un germoglio, poi un fusto con rametti e ciuffi di foglie alterni, infine la chioma
  function renderTree(p, g, ox, base) {
    const SG = ramp(E.alberoVerde), gr = p.g, th = Math.max(2, Math.round(p.hmax * .6 * gr));
    if (gr < .15) { g.fillStyle = E.tronco.light; g.fillRect(ox, base - th + 1, 1, th); px(g, ox - 1, base - th, SG[2]); px(g, ox + 1, base - th, SG[1]); px(g, ox + 2, base - th - 1, SG[2]); return; }
    const tw = gr > .55 ? 2 : 1;
    g.fillStyle = E.tronco.light; g.fillRect(ox, base - th + 1, tw, th);
    if (tw > 1) { g.fillStyle = E.tronco.shade; g.fillRect(ox + 1, base - th + 1, 1, th); px(g, ox - 1, base, E.tronco.light); px(g, ox + 2, base, E.tronco.shade); }
    // rametti con un ciuffo di foglie, alterni, lungo il fusto
    for (let y = base - 5, k = 0; y > base - th + 4; y -= 4, k++) {
      const s = k % 2 ? 1 : -1, bx = s > 0 ? ox + tw : ox - 1;
      px(g, bx, y, E.tronco.light); px(g, bx + s, y - 1, E.tronco.light);
      const lx = bx + s * 2;
      g.fillStyle = SG[1]; g.fillRect(Math.min(lx, lx + s * 2), y - 3, 3, 2); g.fillStyle = SG[2]; g.fillRect(Math.min(lx, lx + s * 2), y - 3, 3, 1);
    }
    // la chioma in cima, a blocchi come gli alberi grandi
    const cw = Math.round(6 + 14 * gr), chh = Math.round(5 + 10 * gr), top = base - th;
    for (let i = 0; i < 2; i++) {
      const bw = Math.round(cw * (1 - i * .3)), bh = Math.round(chh * .55), by = Math.round(top - i * chh * .4 - bh / 2), bx = Math.round(ox + tw / 2 - bw / 2);
      const r = Math.min(2, bh >> 1);
      for (let yy = 0; yy < bh; yy++) { const ins = yy < r ? r - yy : yy >= bh - r ? yy - (bh - r - 1) : 0; g.fillStyle = yy < 2 ? SG[2] : yy >= bh - 2 ? SG[0] : SG[1]; g.fillRect(bx + ins, by + yy, bw - ins * 2, 1); }
    }
  }
  function drawPlants() {
    const pg = seg(.55, .95, true);
    if (pg < .01) return;
    w.save(); w.translate(0, G + 2); w.scale(1, pg); w.translate(0, -G - 2);   // in entrata spuntano tutte insieme
    for (const p of plants) {
      // quello che ha bevuto diventa crescita (svelta); la terra umida da sola le fa crescere appena
      const sip = Math.min(p.drink, dt * 1.2); p.drink -= sip;
      const soil = Math.min(1, wet[p.x] * 1.4) * dt * (p.f.tree ? .004 : .01);
      const grow = sip * (p.f.tree ? .55 : 1.1) + soil;
      if (p.g < 1) p.g = Math.min(1, p.g + grow);
      else p.bloom = Math.min(1, p.bloom + grow * 1.4);
      const key = p.f.tree ? Math.round(p.g * 24) : Math.round(p.hmax * Math.min(1, p.g / .85)) + "|" + (p.g > .5) + "|" + (p.g < .85 ? 0 : p.g < 1 ? 1 : p.bloom < .35 ? (p.bloom > .15 ? 2 : 1) : p.bloom < .7 ? 3 : 4);
      if (key !== p.key) {
        if (p.key && grow > 0) { p.pop = 1; if (Math.random() < .5) SPARK.push({x: p.x + rnd(-3, 3), y: G - Math.min(p.hmax, p.hmax * p.g) - rnd(0, 4), life: .5}); }
        p.key = key; renderPlant(p);
      }
      p.pop = Math.max(0, p.pop - dt * 4);
      const X = p.x - (p.cv.width >> 1), Y = G - p.cv.height + 2, ch = p.cv.height, cw = p.cv.width;
      // a ogni scatto un piccolo rimbalzo: si allunga di un pixel o due e torna giù
      const st = p.pop > 0 ? Math.round(Math.sin(p.pop * Math.PI) * Math.min(3, ch * .08)) : 0;
      // la brezza: la metà alta ondeggia di un pixel, a scatti; mentre beve ondeggia un po' di più
      const cut = Math.round(ch * .5), drinking = p.drink > .02;
      const sway = calm || p.f.tree ? 0 : Math.round(Math.sin(t * (drinking ? 5 : 1.1) + p.ph) * (drinking ? 1.6 : 1.2));
      w.drawImage(p.cv, 0, cut, cw, ch - cut, X, Y + cut, cw, ch - cut);
      w.drawImage(p.cv, 0, 0, cw, cut, X + sway, Y - st, cw, cut + st);
    }
    w.restore();
    // scintille di crescita
    w.fillStyle = E.lucciole.core;
    for (let i = SPARK.length - 1; i >= 0; i--) {
      const k = SPARK[i]; k.life -= dt; k.y -= dt * 8;
      if (k.life <= 0) { SPARK.splice(i, 1); continue; }
      const x = Math.round(k.x), y = Math.round(k.y);
      w.globalAlpha = Math.min(1, k.life * 3); w.fillRect(x, y, 1, 1);
      if (k.life > .3) { w.fillRect(x - 1, y, 3, 1); w.fillRect(x, y - 1, 1, 3); }
    }
    w.globalAlpha = 1;
  }

  // ---------- farfalle: arrivano di giorno, quando ci sono fiori aperti ----------
  function drawFlies() {
    const open = plants.filter(p => p.bloom > .6 && !p.f.tree);
    if (light.night < .5 && flies.length < Math.min(3, open.length >> 1) && Math.random() < dt * .3)
      flies.push({x: Math.random() < .5 ? -4 : W + 4, y: rnd(G * .4, G * .8), c: pick(E.farfalle), to: null, wait: 0, ph: rnd(0, 6)});
    if (light.night > .8) flies.length = 0;
    for (const f of flies) {
      if (!f.to || (f.wait -= dt) < -rnd(3, 6)) { f.to = pick(open) || null; f.wait = rnd(1.5, 3); }
      const tx = f.to ? f.to.x : W / 2, ty = f.to ? G - f.to.hmax - 5 : G * .5;
      f.x += (tx - f.x) * dt * .8 + Math.sin(t * 3 + f.ph) * dt * 8;
      f.y += (ty - f.y) * dt * .8 + Math.cos(t * 4 + f.ph) * dt * 10;
      const x = Math.round(f.x), y = Math.round(f.y), up = Math.sin(t * 18 + f.ph) > 0;
      w.fillStyle = INK; w.fillRect(x - 2, y - (up ? 2 : 1), 5, 3);
      w.fillStyle = f.c; w.fillRect(x - 1, y - (up ? 1 : 0), 3, 1); w.fillStyle = INK; w.fillRect(x, y - 1, 1, 2);
    }
  }

  // ---------- gli animaletti: sprite già pronti per colore, taglia e posa ----------
  const sprites = new Map();
  function sprite(color, u, lift, eyes, legs) {
    const key = [color, u, lift, eyes, legs].join("|");
    let s = sprites.get(key);
    if (s) return s;
    const [c, g] = layer(15 * u, 10 * u);
    BODY.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === ".") return;
      if (y === 4 && (x === 8 || x === 12) && eyes !== "open") ch = "B";
      g.fillStyle = ch === "A" ? INK : color; g.fillRect(x * u, (y + 1 - lift) * u, u, u);
    }));
    // stessa regola di luce di tutto il resto: una riga chiara in alto, una d'ombra in basso
    g.fillStyle = near(color, 1); g.fillRect(2 * u, (2 - lift) * u, 11 * u, u);    // la tinta vicina più chiara
    g.fillStyle = near(color, -1); g.fillRect(1 * u, (7 - lift) * u, 13 * u, u);  // e quella più scura
    if (eyes === "closed") { g.fillStyle = INK; g.fillRect(7 * u, (5 - lift) * u, 2 * u, u); g.fillRect(12 * u, (5 - lift) * u, 2 * u, u); }
    if (legs) { g.fillStyle = INK; for (const lx of LEGS) g.fillRect(lx * u, (9 - lift) * u, u, (1 + lift) * u); }
    const [d, dg] = layer(c.width, c.height);   // la copia scura per il riflesso
    dg.drawImage(c, 0, 0); dg.globalCompositeOperation = "source-atop"; dg.globalAlpha = .55; dg.fillStyle = E.stagno.veil; dg.fillRect(0, 0, d.width, d.height);
    s = {img: c, dark: d};
    sprites.set(key, s);
    return s;
  }
  // lo sprite con la luce dell'ora sopra (su una tela d'appoggio, una sola operazione)
  function lit(img) {
    if (light.a < .01) return img;
    if (tmpC.width < img.width || tmpC.height < img.height) { tmpC.width = Math.max(tmpC.width, img.width); tmpC.height = Math.max(tmpC.height, img.height); }
    tmpG.clearRect(0, 0, tmpC.width, tmpC.height); tmpG.globalCompositeOperation = "source-over"; tmpG.drawImage(img, 0, 0);
    tmpG.globalCompositeOperation = "source-atop"; tmpG.globalAlpha = light.a; tmpG.fillStyle = light.tint; tmpG.fillRect(0, 0, img.width, img.height);
    tmpG.globalAlpha = 1; tmpG.globalCompositeOperation = "source-over";
    return tmpC;
  }
  function newPal(color, k) {
    return {color, k, fx: rnd(30, W - 30), fy: G, dir: Math.random() < .5 ? 1 : -1, mode: "idle", timer: rnd(.5, 2),
            tx: 0, step: 0, blink: rnd(2, 5), ang: 0, va: 0, leg: 0, vl: 0, st: 1, vs: 0, sq: 0, vy: 0, vx: 0,
            shake: 0, heart: 0, px: 0, pvx: 0, svx: 0, press: 0, sqz: 0, vz: 0,
            on: null, dx: 0, above: 0, wsq: 0, tilt: 0, ph: rnd(0, 6)};
  }
  const unit = p => Math.max(2, Math.round(S * p.k));

  // ---------- la torre: gli animaletti si possono impilare ----------
  // Lasciato cadere sulla testa di un altro, un animaletto ci resta sopra. Più la torre è alta più
  // dondola (ogni piano oscilla un po' più di quello sotto), e chi sta in basso si schiaccia sotto il
  // peso. Se il piano di sopra finisce troppo fuori dal piano di sotto, la torre crolla da lì in su.
  const standing = q => !(q.wait > 0) && (q.mode === "idle" || q.mode === "walk" || q.mode === "smell" || q.mode === "stack");
  const carries = (p, q) => { for (let b2 = q; b2; b2 = b2.on) if (b2 === p) return true; return false; };   // q sta (anche indirettamente) sopra p?
  const bodySY = q => Math.max(.5, (1 - q.sq * .25 - q.sqz * .38) * (1 - q.wsq));
  const headY = q => q.fy - 9 * unit(q) / S * bodySY(q) + 1 / S;
  function tower() {
    for (const p of pals) p.above = 0;
    for (const p of pals) if (p.mode === "stack") {
      if (!p.on || !standing(p.on) || !pals.includes(p.on)) { p.mode = "fall"; p.on = null; p.vy = -60; p.vx = rnd(-25, 25); p.va = rnd(-3, 3); continue; }
      for (let b2 = p.on; b2; b2 = b2.mode === "stack" ? b2.on : null) b2.above++;
    }
    // il peso: chi ha più piani sopra si schiaccia di più
    for (const p of pals) p.wsq += ((calm ? 0 : Math.min(.32, p.above * .075)) - p.wsq) * Math.min(1, dt * 8);
    const done = new Set();
    const place = p => {
      if (done.has(p)) return; done.add(p);
      if (p.mode !== "stack") { p.tilt += (0 - p.tilt) * Math.min(1, dt * 6); return; }
      place(p.on);
      let root = p.on, level = 1; while (root.mode === "stack") { root = root.on; level++; }
      const n = root.above + 1;                              // quanti piani ha la torre intera
      const sway = calm ? 0 : Math.sin(t * (2.6 - n * .12) + root.ph) * .22 * Math.pow(n - 1, 1.35) * Math.min(level, 3) / 3;
      p.fx = p.on.fx + p.dx + sway; p.fy = headY(p.on);
      p.tilt = (p.fx - p.on.fx) * .045 + p.on.tilt * .6;
      p.dir = p.on.dir;
      // troppo sbilanciato rispetto al piano sotto: si cade (con chi c'è sopra)
      if (Math.abs(p.fx - p.on.fx) > 7.5 * unit(p.on) / S * .78) {
        const side = Math.sign(p.fx - p.on.fx) || 1;
        p.mode = "fall"; p.on = null; p.vy = -rnd(50, 110); p.vx = side * rnd(25, 55); p.va = side * rnd(3, 6); p.heart = 0;
      }
    };
    pals.forEach(place);
  }
  function think(p) {
    if (p.wait > 0) { p.wait -= dt; return; }       // ancora in cielo, aspetta il suo turno per scendere
    p.blink -= dt; if (p.blink < -.12) p.blink = rnd(2.5, 5.5);
    p.sq += -p.sq * 9 * dt; p.shake = Math.max(0, p.shake - dt); p.heart = Math.max(0, p.heart - dt);
    if (p.mode === "held") return heldPhysics(p);
    if (p.mode === "fall") {
      p.vy += 900 * dt; p.fy += p.vy * dt; p.fx = Math.min(W - 8, Math.max(8, p.fx + p.vx * dt));
      p.va += (-p.ang * 30 - p.va * 3) * dt; p.ang += p.va * dt;
      p.st += (1 - p.st) * 8 * dt; p.leg *= 1 - 8 * dt;
      if (p.vy > 0) {   // cadendo su un altro animaletto, ci resta sopra
        const q = pals.find(q => q !== p && standing(q) && !carries(p, q) && !pals.some(o => o.on === q && o.mode === "stack") && Math.abs(p.fx - q.fx) < (7.5 * unit(q) + 4 * unit(p)) / S && p.fy >= headY(q) && p.fy - p.vy * dt <= headY(q) + 1);
        if (q) { p.mode = "stack"; p.on = q; p.dx = p.fx - q.fx; p.fy = headY(q); p.vy = 0; p.vx = 0; p.sq = calm ? 0 : .8; p.ang = 0; p.va = 0; for (let b2 = q; b2; b2 = b2.on) b2.sq = Math.max(b2.sq, .5); return; }
      }
      if (p.vy > 0 && p.fy >= G) { p.fy = G; p.vy = 0; p.sq = calm ? 0 : 1; p.mode = "idle"; p.timer = rnd(.6, 1.4); }
      return;
    }
    if (p.mode === "stack") { p.ang *= 1 - 10 * dt; p.st += (1 - p.st) * 10 * dt; p.leg *= 1 - 10 * dt; return; }   // la posizione la decide la torre
    if (p.above > 0) {   // chi porta qualcuno sulla schiena sta fermo
      p.ang *= 1 - 10 * dt; p.st += (1 - p.st) * 10 * dt; if (p.mode === "walk") p.mode = "idle"; p.timer = Math.max(p.timer, 1);
    }
    p.ang *= 1 - 10 * dt; p.st += (1 - p.st) * 10 * dt; p.leg *= 1 - 10 * dt;
    if (Math.abs(p.ang) < .002) p.ang = 0; if (Math.abs(p.st - 1) < .002) p.st = 1;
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
    // schiacciato contro la terra: una molla che segue quanto lo spingi giù, con un piccolo tremolio
    const target = Math.min(1, p.press / 9);
    p.vz += ((target - p.sqz) * 260 - p.vz * 13) * dt; p.sqz = Math.max(0, p.sqz + p.vz * dt);
    if (p.press > 0) {
      p.ang *= 1 - 14 * dt; p.va = 0; p.leg *= 1 - 14 * dt; p.st += (1 - p.st) * 14 * dt; p.vs = 0;
      p.pvx = p.px; p.svx = 0;
      return;
    }
    const v = (p.px - p.pvx) / dt; p.pvx = p.px;
    const sv = p.svx + (v - p.svx) * Math.min(1, dt * 18), ax = (sv - p.svx) / dt; p.svx = sv;
    let ww = p.va;
    ww += (-85 * Math.sin(p.ang) - 2.6 * ww + (calm ? 0 : ax / 400 * Math.cos(p.ang) + sv / 50)) * dt;
    p.ang = Math.max(-1.2, Math.min(1.2, p.ang + ww * dt)); p.va = ww;
    p.vl += ((p.ang * .7 - p.leg) * 70 - p.vl * 5) * dt; p.leg += p.vl * dt;
    p.vs += ((1.07 - p.st) * 180 - p.vs * 9) * dt; p.st += p.vs * dt;
  }
  function drawPal(p, mirror) {
    const u = unit(p), squashed = p.mode === "held" && p.press > 0, hang = (p.mode === "held" && !squashed) || p.mode === "fall";
    const lift = hang ? 0 : (p.mode === "walk" ? (p.step * 5 | 0) % 2 : ((t * .36 + p.k) % 1 > .55 ? 1 : 0));
    const eyes = p.mode === "held" || p.mode === "smell" ? "closed" : p.blink < 0 ? "shut" : "open";
    const sp = sprite(p.color, u, lift, eyes, !hang);
    const shx = p.shake > 0 ? Math.round(Math.sin(t * 60) * u * .6) : 0;
    ctx.save();
    if (mirror) { ctx.translate(0, 2 * WL * S); ctx.scale(1, -1); ctx.globalAlpha = .8; }   // capovolto attorno al pelo dell'acqua
    ctx.translate(Math.round(p.fx * S - 7.5 * u + shx), Math.round(p.fy * S - 9 * u));
    if (p.tilt && Math.abs(p.tilt) > .002) { ctx.translate(7.5 * u, 9 * u); ctx.rotate(p.tilt); ctx.translate(-7.5 * u, -9 * u); }   // in torre: dondola sui piedi
    if (p.ang || p.st !== 1 || p.sq > .01 || p.sqz > .01 || p.wsq > .01) {
      const pvx = (p.dir > 0 ? 8 : 7) * u;
      ctx.translate(pvx, 0); ctx.rotate(p.ang); ctx.scale(1, p.st); ctx.translate(-pvx, 0);
      const sx = (1 + p.sq * .25 + p.sqz * .4) * (1 + p.wsq * .55), sy = bodySY(p);
      ctx.translate(7.5 * u, 9 * u); ctx.scale(sx, sy); ctx.translate(-7.5 * u, -9 * u);
    }
    if (p.dir < 0) { ctx.translate(15 * u, 0); ctx.scale(-1, 1); }
    ctx.drawImage(mirror ? sp.dark : lit(sp.img), 0, -u);
    if (hang) { // le zampe penzolano, ognuna per conto suo
      ctx.fillStyle = INK;
      for (const lx of LEGS) { ctx.save(); ctx.translate((lx + .5) * u, 8 * u); ctx.rotate(p.leg); ctx.fillRect(-.5 * u, 0, u, 3 * u); ctx.restore(); }
    }
    ctx.restore();
    if (p.heart > 0 && !mirror) { // cuoricino che sale, col suo contorno
      const hy = p.fy * S - 9 * u - (1.2 - p.heart) * 14 * S - 6 * S, hx = p.fx * S - 2.5 * S;
      ctx.globalAlpha = Math.min(1, p.heart * 2);
      const HEART = [".#.#.", "#####", "#####", ".###.", "..#.."];
      ctx.fillStyle = INK;
      HEART.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") ctx.fillRect(hx + (x - 1) * S, hy + (y - 1) * S, S * 3, S * 3); }));
      HEART.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") { ctx.fillStyle = y === 1 && x === 1 ? E.cuore.light : E.cuore.base; ctx.fillRect(hx + x * S, hy + y * S, S, S); } }));
      ctx.globalAlpha = 1;
    }
  }
  // ---------- i pensieri: ogni tanto a un animaletto fermo ne viene uno (la lista è nella pagina) ----------
  let nextThought = 4;
  function drawThoughts() {
    const list = window.PENSIERI || ["zzzz..."];
    if ((nextThought -= dt) < 0) {
      nextThought = rnd(6, 13);
      const free = pals.filter(p => !p.say && !(p.wait > 0) && (p.mode === "idle" || p.mode === "smell" || p.mode === "walk" || p.mode === "stack"));
      if (free.length) { const text = pick(list); pick(free).say = {text, t: 0, life: 1.2 + text.length * .055 + 2.2}; }
    }
    const fs = Math.max(11, Math.round(S * 3));
    ctx.font = `700 ${fs}px ui-monospace,"Cascadia Mono",Consolas,monospace`; ctx.textBaseline = "top";
    const box = (bx, by, w2, h2, line) => { ctx.fillStyle = INK; ctx.fillRect(bx - line, by - line, w2 + line * 2, h2 + line * 2); ctx.fillStyle = E.nuvole.light; ctx.fillRect(bx, by, w2, h2); };
    for (const p of pals) {
      if (!p.say) continue;
      const q = p.say; q.t += dt;
      if (q.t > q.life || p.mode === "held" || p.mode === "fall") { p.say = null; continue; }
      const shown = calm ? q.text : q.text.slice(0, Math.max(0, Math.floor((q.t - .15) / .055)));
      const u = unit(p), padX = Math.round(fs * .6), padY = Math.round(fs * .4);
      const bw = Math.round(ctx.measureText(q.text).width) + padX * 2, bh = fs + padY * 2;
      // la testa, e il fumetto in alto a destra, con un bel po' d'aria in mezzo
      const hx = Math.round(p.fx * S + (p.dir > 0 ? 3 : -3) * u), hy = Math.round(p.fy * S - 9.5 * u);
      const gap = Math.round(fs * 2.4);
      let x = hx + Math.round(fs * .9), y = hy - gap - bh;
      if (x + bw > cv.width - 6) x = hx - Math.round(fs * .9) - bw;       // a destra non c'è posto: si apre a sinistra
      x = Math.max(6, x); y = Math.max(6, y);
      const lift = Math.round((1 - Math.min(1, q.t / .2)) * 4), fade = Math.min(1, q.t / .2, (q.life - q.t) / .25);
      ctx.globalAlpha = fade; y += lift;
      ctx.fillStyle = INK; ctx.globalAlpha = fade * .35; ctx.fillRect(x + 3, y + 3, bw + 2, bh + 2); ctx.globalAlpha = fade;   // l'ombra spostata, come i bottoni della pagina
      box(x, y, bw, bh, 2);
      // due puntini in diagonale verso la testa
      const ex = x < hx ? x + bw - 4 : x + 4, ey = y + bh;
      const d1 = Math.round(fs * .5), d2 = Math.round(fs * .3);
      box(Math.round(ex + (hx - ex) * .35 - d1 / 2), Math.round(ey + (hy - ey) * .35 - d1 / 2), d1, d1, 2);
      box(Math.round(ex + (hx - ex) * .72 - d2 / 2), Math.round(ey + (hy - ey) * .72 - d2 / 2), d2, d2, 1);
      ctx.fillStyle = INK; ctx.fillText(shown, x + padX, y + padY);
      ctx.globalAlpha = 1;
    }
  }
  function palAt(x, y) { // x, y in px dello schermo; in una torre prende quello più in alto sotto il dito
    let best = null;
    for (let i = pals.length - 1; i >= 0; i--) {
      const p = pals[i], u = unit(p);
      if (p.wait > 0) continue;
      if (Math.abs(x - p.fx * S) < 8.5 * u && y < p.fy * S + u && y > p.fy * S - 10.5 * u && (!best || p.fy < best.fy)) best = p;
    }
    return best;
  }


  // ---------- l'annaffiatoio (il cursore), anche lui un'immagine pronta ----------
  const CAN = [
    "....######........", "...#......#.......", "..#........#......", "############....##",
    "#hhhhhhhhhh#...#h#", "#cccccccccc#..#c#.", "#cccccccccd#.#c#..", "#cccccccccd##c#...",
    "#ccccccccccdc#....", "#cccccccccd####...", "#dddddddddd#......", "############......"];
  let canImg = null, canS = 0;
  function drawCan() {
    if (!ptr.in || held) return;
    const hover = !ptr.down && palAt(ptr.x, ptr.y);
    cv.style.cursor = hover ? "grab" : "none";
    if (hover) return;
    const s = Math.max(2, S - 1);
    if (canS !== s) {
      canS = s; const [c, g] = layer(18 * s, 12 * s), col = {"#": E.annaffiatoio.line, h: E.annaffiatoio.light, c: E.annaffiatoio.base, d: E.annaffiatoio.shade};
      CAN.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = col[ch]; g.fillRect(x * s, y * s, s, s); } }));
      canImg = c;
    }
    ctx.save(); ctx.translate(ptr.x, ptr.y); ctx.rotate(-.2 + ptr.pour * .75); ctx.drawImage(canImg, -16.5 * s, -3.5 * s); ctx.restore();
  }

  // ---------- il ciclo ----------
  function frame(now) {
    dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
    if (intro < 1) intro = calm ? 1 : Math.min(1, intro + dt / 2.4);
    const target = ptr.in && !calm ? (ptr.x / (W * S) - .5) * 2 : 0;
    par += (target - par) * Math.min(1, dt * 2.5);           // gli strati lontani seguono piano il mouse
    hour(); pour(); sprout();
    drawSky(); drawWorld(); drawGlow(); drawWater();
    ctx.drawImage(buf, 0, 0, W * S, H * S);
    pals.forEach(think); tower();
    ctx.save(); ctx.beginPath(); ctx.rect(0, WL * S, W * S, (H - WL) * S); ctx.clip();
    pals.forEach(p => { if (p.mode !== "held" && !(p.wait > 0)) drawPal(p, true); });
    ctx.restore();
    [...pals].filter(p => !(p.wait > 0)).sort((a, c) => (a === held) - (c === held)).forEach(p => drawPal(p, false));
    drawThoughts();
    drawCan();
    raf = requestAnimationFrame(frame);
  }

  // ---------- input ----------
  const pos = e => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
  cv.addEventListener("pointerdown", e => {
    pos(e); ptr.in = true; ptr.down = true; cv.setPointerCapture(e.pointerId); e.preventDefault();
    const p = palAt(ptr.x, ptr.y);
    if (p) { held = p; p.on = null; p.tilt = 0; p.mode = "held"; p.va = 0; p.vs = calm ? 0 : 3; p.px = p.pvx = ptr.x; p.svx = 0; follow(p); cv.style.cursor = "grabbing"; }
  });
  cv.addEventListener("pointermove", e => { pos(e); ptr.in = true; if (held) { held.px = ptr.x; follow(held); } });
  const up = () => {
    ptr.down = false;
    if (!held) return;
    const p = held; held = null; p.mode = "fall"; p.vx = p.svx / S * .3;
    if (p.press > 1.2) { // lasciato mentre è schiacciato: salta in aria, tanto più in alto quanto più era premuto
      const k = Math.min(1, p.press / 9), ww = unit(p) / S;
      p.vy = -(120 + k * 230); p.st = 1 + .35 * k; p.vs = 0; p.sqz = 0; p.vz = 0; p.press = 0;
      if (k > .5) p.heart = 1.2;
      for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; bits.push({x: p.fx + side * 6 * ww, y: G - 1, vx: side * rnd(10, 40), vy: rnd(-40, -10), life: .35}); }
    } else { p.vy = 0; p.press = 0; p.sqz = 0; }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !ptr.down) ptr.in = false; });
  function follow(p) { // la collottola sotto il dito
    const u = unit(p), pvx = (p.dir > 0 ? 8 : 7) * u, want = (ptr.y + 9 * u) / S;
    p.fx = (ptr.x - pvx + 7.5 * u) / S; p.fy = Math.min(G, want);
    p.press = Math.max(0, Math.min(10, want - G));   // quanto lo stai spingendo sotto il livello della terra
  }

  // ---------- apri / chiudi ----------
  // gli animaletti della pagina entrano nel prato: stesso posto nella tavolozza, stessa taglia
  const PAGE = ["#ffe37f", "#ffb3c7", "#a8e6c1", "#a9d4ff", "#cdb8ff", "#ffc89a", "#d7f07a"];
  const fromPage = c => COLORS[Math.max(0, PAGE.indexOf(c.color.toLowerCase()))];
  let ready = false, lastW = 0;
  function open({crew = [], bg} = {}) {
    if (bg) pageBg = bg;
    running = true; intro = calm ? 1 : 0;
    resize(); lastW = Math.round(cv.getBoundingClientRect().width);
    if (!ready) {
      ready = true;
      clouds = [3, 17, 29].map((s, i) => ({img: cloudSprite(s), x: W * i / 3 + rnd(-10, 10), y: rnd(4, H * .25) | 0, v: rnd(1, 2.4)}));
      for (let i = 0; i < 4; i++) { const x = rnd(30, W - 30) | 0; for (let k = -3; k <= 3; k++) if (x + k < W) wet[x + k] = .9; }
      for (let i = 0; i < 60; i++) { dt = .1; sprout(); }
      plants.forEach(p => { p.g = Math.random() < .5 ? 1 : rnd(.3, .8); p.bloom = p.g === 1 ? 1 : 0; });
    }
    // chi è nuovo arriva dalla pagina; se sono pochi, se ne aggiunge qualcuno
    crew.slice(pals.length).forEach(c => pals.push(newPal(fromPage(c), Math.max(.6, Math.min(1.35, c.k)))));
    while (pals.length < 4) pals.push(newPal(pick(COLORS), rnd(.67, 1.34)));
    // ogni volta che si apre, scendono tutti dal cielo, uno dopo l'altro, quando il prato è già cresciuto
    if (!calm) pals.forEach((p, i) => { p.mode = "fall"; p.wait = 1.3 + i * .16; p.fy = -14; p.vy = 0; p.vx = 0; p.ang = rnd(-.3, .3); p.press = p.sqz = 0; p.fx = Math.min(W - 10, Math.max(10, p.fx)); });
    held = null;
    last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function close() { running = false; cancelAnimationFrame(raf); raf = 0; held = null; ptr.down = false; ptr.in = false; }
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (running && r.width && Math.round(r.width) !== lastW) { lastW = Math.round(r.width); resize(); } }).observe(cv);
  // in sola lettura, per i test: dove sono gli animaletti, e un modo per vedere un'ora precisa
  window.Prato = {open, close, get pals() { return pals.map(p => ({x: p.fx * S, y: p.fy * S, u: unit(p), mode: p.mode, above: p.above, sqz: +p.sqz.toFixed(2), vy: Math.round(p.vy)})); },
                  set ora(v) { day = v; }};
})();
