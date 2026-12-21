// Gli animaletti a pixel. Si prendono per la collottola come un gattino: penzolano mentre li porti
// in giro e quando li lasci cadono sulla prima superficie sotto di loro. Se uno atterra sulla riga
// del nome e il posto accanto al nome è libero, ci torna a piedi.
// Chi è posato sul fondo della pagina, con un doppio clic (o doppio tocco) si divide in due figli
// di colore e taglia a caso, che a loro volta possono essere presi, lasciati e dividersi.
(() => {
  const first = document.querySelector(".pal"), h1 = first.parentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GX = 7, GY = 1 + 7; // la collottola, in pixel dello sprite (viewBox 0 -7 15 17), dietro la testa
  const COLORS = ["#ffe37f", "#ffb3c7", "#a8e6c1", "#a9d4ff", "#cdb8ff", "#ffc89a", "#d7f07a"];
  const MAX = 40;
  const all = [];
  let held = null, pressed = null;

  // segnaposto invisibile accanto al nome: quando l'animaletto esce, la pagina non si sposta
  const slot = document.createElement("span"); slot.className = "pal-slot"; slot.setAttribute("aria-hidden", "true");
  const slotFree = () => slot.isConnected;
  const main = () => document.querySelector("main").getBoundingClientRect();

  // il fondo: la pagina, oppure (sul telefono) il bordo della fascia in basso del gioco della vita
  function floorY() {
    // misurato sul contenuto, non sull'altezza del documento: gli animaletti stessi non devono allungare la pagina
    let y = Math.max(innerHeight, main().bottom + scrollY) - 4;
    const band = document.querySelector("canvas.life.r");
    if (band && getComputedStyle(band).position === "static") y = Math.min(y, band.getBoundingClientRect().top + scrollY);
    return y;
  }
  // superfici su cui può posarsi: la riga del nome, le righe dei contatti, il bordo della mappa, il fondo
  function grounds() {
    const s = scrollY, m = main(), list = [];
    const name = h1.firstElementChild.getBoundingClientRect(), hr = h1.getBoundingClientRect();
    list.push({y: name.bottom - parseFloat(getComputedStyle(h1).fontSize) * .1 + s, a: hr.left, b: hr.right, home: true});
    document.querySelectorAll("dl, dl div").forEach(el => {
      const r = el.getBoundingClientRect();
      list.push({y: (el.tagName === "DL" ? r.top : r.bottom) + s, a: r.left, b: r.right});
    });
    const map = document.querySelector("figure svg").getBoundingClientRect();
    list.push({y: map.top + s, a: map.left, b: map.right});
    list.push({y: floorY(), a: m.left, b: m.right, floor: true});
    return list;
  }

  function Pal(el) {
    const svg = el.querySelector("svg");
    const c = {el, mode: el.parentElement === h1 ? "home" : "free"};
    let x = 0, y = 0, vx = 0, vy = 0, ang = 0, va = 0, leg = 0, vl = 0, st = 1, vs = 0, sq = 0;
    let px = 0, pvx = 0, svx = 0, lastT = 0, raf = 0, ground = null, walkTo = 0, lastTap = 0;

    const unit = () => el.offsetWidth / 15;
    const grab = () => [GX * unit(), GY * unit()];

    function place() {
      const [gx, gy] = grab();
      el.style.left = x + "px"; el.style.top = y + "px";
      svg.style.transformOrigin = `${gx}px ${gy}px`;
      svg.style.transform = `rotate(${ang}deg) scale(${1 + sq * .25},${st * (1 - sq * .25)})`;
      el.style.setProperty("--leg", leg + "deg");
    }
    function undock() {
      const r = el.getBoundingClientRect();
      el.style.fontSize = getComputedStyle(h1).fontSize;
      x = r.left + scrollX; y = r.top + scrollY;
      if (c.mode === "home") {
        slot.style.width = r.width + "px"; slot.style.height = r.height + "px";
        el.replaceWith(slot);
      }
      document.body.append(el);
      el.classList.add("free");
      place();
    }
    function dock() {
      el.classList.remove("free", "held", "walk", "fall");
      el.style.left = el.style.top = el.style.fontSize = ""; el.style.removeProperty("--leg");
      svg.removeAttribute("style");
      slot.replaceWith(el); c.mode = "home";
    }

    function tick(t) {
      const dt = Math.min(.033, (t - (lastT || t)) / 1000 || .016); lastT = t;
      if (c.mode === "held") {
        // pendolo appeso alla collottola: la mano che accelera lo fa oscillare,
        // la velocità lo fa restare un po' indietro (come l'aria), poi si smorza da solo
        const v = (px - pvx) / dt; pvx = px;
        const sv = svx + (v - svx) * Math.min(1, dt * 18), ax = (sv - svx) / dt; svx = sv;
        const th = ang * Math.PI / 180;
        let w = va * Math.PI / 180;
        w += (-85 * Math.sin(th) - 2.6 * w + (calm ? 0 : ax / 400 * Math.cos(th) + sv / 50)) * dt;
        ang = Math.max(-70, Math.min(70, (th + w * dt) * 180 / Math.PI)); va = w * 180 / Math.PI;
        vl += ((ang * .7 - leg) * 70 - vl * 5) * dt; leg += vl * dt;   // le zampe seguono in ritardo
        vs += ((1.07 - st) * 180 - vs * 9) * dt; st += vs * dt;        // il corpo si allunga un po'
      } else if (c.mode === "fall") {
        vy += 2600 * dt; y += vy * dt; x += vx * dt;
        const m = main(), w = el.offsetWidth;   // resta nella colonna centrale: rimbalza sui lati
        if (x < m.left + scrollX + 8) { x = m.left + scrollX + 8; vx = Math.abs(vx) * .5; }
        if (x > m.right + scrollX - w - 8) { x = m.right + scrollX - w - 8; vx = -Math.abs(vx) * .5; }
        va += (-ang * 30 - va * 3) * dt; ang += va * dt;
        vs += ((1 - st) * 200 - vs * 10) * dt; st += vs * dt;
        leg += (-leg) * 10 * dt;
        if (vy > 0 && y + el.offsetHeight - unit() * .5 >= ground.y) {
          y = ground.y - el.offsetHeight + unit() * .5; vy = vx = 0; sq = calm ? 0 : 1; land();
        }
      } else if (c.mode === "walk") {
        const dx = walkTo - x;
        x += Math.sign(dx) * Math.min(Math.abs(dx), 70 * dt);
        if (!slotFree()) { c.mode = "free"; el.classList.remove("walk"); }   // qualcun altro è arrivato prima
        else if (Math.abs(dx) < .5) { dock(); return stop(); }
      }
      if (c.mode !== "held" && c.mode !== "fall") { // dopo l'atterraggio: schiacciato, poi torna in forma
        ang += (-ang) * 12 * dt; st += (1 - st) * 12 * dt; leg *= .8;
      }
      sq += (-sq) * 9 * dt;
      place();
      if (c.mode === "free" && Math.abs(sq) < .01 && Math.abs(ang) < .1) return stop();
      raf = requestAnimationFrame(tick);
    }
    const run = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };

    function land() {
      el.classList.remove("held", "fall");
      if (ground.home && slotFree()) { // sulla riga del nome, col posto libero: ci torna a piedi
        walkTo = slot.getBoundingClientRect().left + scrollX;
        c.mode = "walk"; el.classList.add("walk");
        el.style.setProperty("--dir", walkTo < x ? 1 : -1);
      } else c.mode = "free";
    }
    function fallFrom(keepFloor) {
      const m = main(), w = el.offsetWidth;
      x = Math.max(m.left + scrollX + 8, Math.min(m.right + scrollX - w - 8, x));
      const feet = y + el.offsetHeight - unit() * .5, cx = x - scrollX + w / 2, gs = grounds();
      ground = (keepFloor && gs.find(g => g.floor))
        || gs.filter(g => g.y >= feet - 2 && cx >= g.a && cx <= g.b).sort((a, b) => a.y - b.y)[0]
        || gs.find(g => g.floor);   // lasciato più in basso del fondo: risale e si posa sul fondo
      c.mode = "fall"; el.classList.add("fall"); run();
    }

    c.pickUp = (e) => {
      if (c.mode === "home") undock();
      c.mode = "held"; held = c; el.classList.add("held"); el.classList.remove("walk", "fall");
      vs = calm ? 0 : 3; va = vx = vy = 0; px = pvx = e.clientX; svx = 0;
      c.move(e); run();
    };
    c.move = (e) => {
      const [gx, gy] = grab();
      px = e.clientX; x = e.clientX + scrollX - gx; y = e.clientY + scrollY - gy;
    };
    c.drop = () => { held = null; fallFrom(false); };
    c.onFloor = () => c.mode === "free" && ground && ground.floor;
    c.tap = () => { // due tocchi ravvicinati: se è sul fondo si divide
      const now = performance.now(), dbl = now - lastTap < 380;
      lastTap = dbl ? 0 : now;
      if (dbl && c.onFloor()) burst(c);
      return dbl;
    };
    c.launch = (x0, y0, vx0, vy0) => { // nato da una divisione: salta fuori in un arco e cade sul fondo
      x = x0; y = y0; vx = vx0; vy = vy0; st = 1.15; sq = 0; ang = vx0 > 0 ? 10 : -10; va = vx0 / 4;
      place(); fallFrom(true);
    };
    c.resettle = () => { // la finestra cambia misura: chi è in giro ritrova un appoggio
      if (c.mode === "walk" && slotFree()) { stop(); dock(); }
      else if (c.mode === "free" || c.mode === "walk") fallFrom(ground && ground.floor);
    };
    c.kill = () => { stop(); el.remove(); all.splice(all.indexOf(c), 1); };

    el.addEventListener("pointerdown", e => {
      if (e.button !== 0 || held) return;
      e.preventDefault();
      pressed = {c, x: e.clientX, y: e.clientY, t: performance.now(), e};
    });
    all.push(c);
    return c;
  }

  // la divisione: uno sbuffo di pixel, il genitore sparisce, due figli saltano fuori
  function burst(parent) {
    const el = parent.el, r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (all.length >= MAX) { // troppi: si limita a tremare
      el.animate([{translate: "0"}, {translate: "-2px"}, {translate: "2px"}, {translate: "0"}], {duration: 240, iterations: 2});
      return;
    }
    const body = cs.getPropertyValue("--body").trim() || COLORS[0], k = parseFloat(cs.getPropertyValue("--k")) || 1;
    const cx = r.left + scrollX + r.width / 2, by = r.bottom + scrollY;
    if (!calm) for (let i = 0; i < 14; i++) {
      const b = document.createElement("i"); b.className = "bit";
      const s = Math.max(3, Math.round(r.width / 15 * (Math.random() < .5 ? 1 : 2)));
      b.style.cssText = `left:${cx - s / 2}px;top:${by - r.height * .35}px;width:${s}px;height:${s}px;background:${i % 3 ? body : "var(--ink)"}`;
      document.body.append(b);
      const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 50 * k;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 20;
      b.animate([{transform: "translate(0,0)", opacity: 1},
                 {transform: `translate(${dx}px,${dy}px)`, opacity: 1, offset: .55},
                 {transform: `translate(${dx * 1.2}px,${dy + 40}px)`, opacity: 0}],
                {duration: 650 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.3,1)"}).onfinish = () => b.remove();
    }
    // due colori diversi tra loro e dal genitore, due taglie a caso
    const pool = COLORS.filter(c => c !== body).sort(() => Math.random() - .5);
    for (let i = 0; i < 2; i++) {
      const kid = first.cloneNode(true);
      kid.classList.remove("held", "fall", "walk", "play");
      kid.removeAttribute("style"); kid.querySelector("svg").removeAttribute("style");
      kid.style.setProperty("--body", pool[i]);
      kid.style.setProperty("--k", (.5 + Math.random() * .6).toFixed(2));
      kid.style.fontSize = getComputedStyle(h1).fontSize;
      kid.classList.add("free");
      kid.setAttribute("aria-label", "Un figlio del mio animaletto a pixel");
      document.body.append(kid);
      const p = Pal(kid), w = kid.offsetWidth, h = kid.offsetHeight, dir = i ? 1 : -1;
      p.launch(cx - w / 2 + dir * w * .3, by - h, dir * (120 + Math.random() * 160), -(520 + Math.random() * 260));
    }
    parent.kill();
  }

  addEventListener("pointermove", e => {
    if (pressed && !held && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 4) pressed.c.pickUp(pressed.e);
    if (held) held.move(e);
  });
  addEventListener("pointerup", e => {
    if (held) held.drop();
    else if (pressed) {
      const c = pressed.c, dbl = c.tap();
      // un tocco singolo sul telefono: il salto col cuore
      if (!dbl && e.pointerType !== "mouse" && c.el.isConnected) {
        c.el.classList.remove("play"); void c.el.offsetWidth; c.el.classList.add("play");
        setTimeout(() => c.el.classList.remove("play"), 2000);
      }
    }
    pressed = null;
  });
  addEventListener("pointercancel", () => { pressed = null; if (held) held.drop(); });
  // tenerlo premuto un attimo senza muoversi basta per sollevarlo
  setInterval(() => { if (pressed && !held && performance.now() - pressed.t > 220) pressed.c.pickUp(pressed.e); }, 60);
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => all.forEach(c => c.resettle()), 150); });

  Pal(first);
})();
