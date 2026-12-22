// Gioco della vita di Conway nei due pannelli laterali.
// Ogni pannello è un mondo a sé, chiuso su se stesso (toroidale). Si parte da organismi
// noti piazzati a caso più qualche zuppa casuale; quando la popolazione cala o si ferma,
// ne nasce uno nuovo, così l'animazione non muore mai.
(() => {
  const CELL = 8, SPEED = 9; // pixel per cella, generazioni al secondo
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // organismi in notazione a righe: "#" = viva
  const ORG = [
    [".#.", "..#", "###"],                                        // aliante
    [".#..#", "#....", "#...#", "####."],                         // astronave leggera
    [".##", "##.", ".#."],                                        // R-pentomino
    [".#.....", "...#...", "##..###"],                            // ghianda
    ["......#.", "##......", ".#...###"],                         // diehard
    ["###.#", "#....", "...##", ".##.#", "#.#.#"],                // seme infinito 5x5
    ["..###...###..", ".............", "#....#.#....#", "#....#.#....#", "#....#.#....#", "..###...###.."], // mezza pulsar
    ["###", "#.#", "#.#", "...", "#.#", "#.#", "###"],            // pentadecathlon in germe
    ["##.....", "##.....", ".......", "..###..", "..#.#..", "..###.."], // ibrido instabile
    ["#.#", ".##", ".#."]                                         // aliante storto
  ];

  const shape = (rows) => {
    let pts = [];
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === "#" && pts.push([x, y])));
    const rot = Math.random() * 4 | 0, fx = Math.random() < .5;
    for (let i = 0; i < rot; i++) pts = pts.map(([x, y]) => [-y, x]);
    if (fx) pts = pts.map(([x, y]) => [-x, y]);
    return pts;
  };

  function World(cv) {
    const ctx = cv.getContext("2d");
    let W, H, a, b, fade, ink, gen = 0, quiet = 0, last = [];

    const put = (x, y) => { a[((y % H + H) % H) * W + ((x % W + W) % W)] = 1; };
    const organism = () => {
      const x = Math.random() * W | 0, y = Math.random() * H | 0;
      if (Math.random() < .25) { // zuppa casuale
        const s = 5 + (Math.random() * 4 | 0);
        for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) if (Math.random() < .42) put(x + i, y + j);
      } else shape(ORG[Math.random() * ORG.length | 0]).forEach(([dx, dy]) => put(x + dx, y + dy));
    };

    // il pannello si stringe o si allarga (quando si apre il prato): le cellule restano dove sono,
    // attaccate al bordo esterno dello schermo; quelle che finiscono fuori spariscono, come spinte via
    const outer = cv.classList.contains("r");
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
      const nw = Math.max(4, Math.floor(r.width / CELL)), nh = Math.max(4, Math.floor(r.height / CELL));
      if (a && nw === W && nh === H) return;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const first = !a, na = new Uint8Array(nw * nh), nf = new Float32Array(nw * nh);
      if (a) {
        const ox = outer ? nw - W : 0, oy = outer ? nh - H : 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const X = x + ox, Y = y + oy;
          if (X < 0 || Y < 0 || X >= nw || Y >= nh) continue;
          na[Y * nw + X] = a[y * W + x]; nf[Y * nw + X] = fade[y * W + x];
        }
      }
      const grew = a ? Math.max(0, nw * nh - W * H) : nw * nh;
      W = nw; H = nh; a = na; b = new Uint8Array(W * H); fade = nf;
      const n = first ? Math.max(3, Math.round(grew / 260)) : Math.round(grew / 260);              // nello spazio nuovo nasce qualcosa
      for (let i = 0; i < n; i++) organism();
      if (!n && a.every(v => !v)) organism();
      ink = getComputedStyle(cv).color;
    };

    const step = () => {
      let pop = 0, hash = 0;
      for (let y = 0; y < H; y++) {
        const up = ((y + H - 1) % H) * W, me = y * W, dn = ((y + 1) % H) * W;
        for (let x = 0; x < W; x++) {
          const l = (x + W - 1) % W, r = (x + 1) % W;
          const n = a[up + l] + a[up + x] + a[up + r] + a[me + l] + a[me + r] + a[dn + l] + a[dn + x] + a[dn + r];
          const v = n === 3 || (n === 2 && a[me + x]) ? 1 : 0;
          b[me + x] = v;
          if (v) { pop++; hash = (hash * 31 + me + x) | 0; }
        }
      }
      [a, b] = [b, a]; gen++;
      // ferma o in loop corto (periodo 1 o 2): conta come quiete
      quiet = last.includes(hash) ? quiet + 1 : 0;
      last = [hash, last[0]];
      if (pop < W * H * .04 || quiet > 30 || gen % 90 === 0) { organism(); quiet = 0; }
    };

    const draw = () => {
      ctx.clearRect(0, 0, W * CELL + CELL, H * CELL + CELL);
      ctx.fillStyle = ink;
      for (let i = 0; i < W * H; i++) {
        fade[i] = a[i] ? 1 : fade[i] * .55; // le cellule morte svaniscono in pochi passi
        if (fade[i] < .04) continue;
        ctx.globalAlpha = a[i] ? 1 : fade[i] * .35;
        ctx.fillRect((i % W) * CELL, (i / W | 0) * CELL, CELL - 1, CELL - 1);
      }
      ctx.globalAlpha = 1;
    };

    size();
    return {size, step, draw, recolor: () => { ink = getComputedStyle(cv).color; draw(); }};
  }

  const worlds = [...document.querySelectorAll("canvas.life")].map(World);

  if (still) { // movimento ridotto: un fotogramma fermo, già evoluto
    worlds.forEach(w => { for (let i = 0; i < 40; i++) w.step(); w.draw(); });
  } else {
    let t0 = 0;
    const loop = (t) => {
      if (t - t0 > 1000 / SPEED) { t0 = t; worlds.forEach(w => { w.step(); w.draw(); }); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ogni cambio di misura, anche fotogramma per fotogramma mentre i pannelli si stringono
  const ro = new ResizeObserver(() => worlds.forEach(w => { w.size(); w.draw(); }));
  document.querySelectorAll("canvas.life").forEach(c => ro.observe(c));
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => worlds.forEach(w => w.recolor()));
})();
