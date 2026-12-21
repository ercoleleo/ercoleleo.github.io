// L'animaletto si prende per la collottola come un gattino: penzola mentre lo porti in giro,
// e quando lo lasci cade sulla prima superficie sotto di lui. Se atterra sulla riga del nome,
// torna a casa camminando.
(() => {
  const pal = document.querySelector(".pal"), h1 = pal.parentElement, svg = pal.querySelector("svg");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GX = 7, GY = 1 + 7; // la collottola, in pixel dello sprite (viewBox 0 -7 15 17), dietro la testa

  let mode = "home";       // home | held | fall | free | walk
  let x = 0, y = 0;        // angolo in alto a sinistra, coordinate della pagina
  let vy = 0, ang = 0, va = 0, leg = 0, vl = 0, st = 1, vs = 0, sq = 0;
  let px = 0, pvx = 0, svx = 0, lastT = 0, raf = 0, down = null, ground = null, walkTo = 0;

  // segnaposto invisibile: quando esce dal titolo, il nome e la pagina non si spostano
  const slot = document.createElement("span"); slot.className = "pal-slot"; slot.setAttribute("aria-hidden", "true");
  const unit = () => pal.offsetWidth / 15;               // un pixel dello sprite, in px
  const grab = () => [GX * unit(), GY * unit()];

  // superfici su cui può posarsi: la riga del nome, le righe dei contatti, il bordo della mappa, il fondo della pagina
  function grounds() {
    const s = scrollY, m = document.querySelector("main").getBoundingClientRect(), list = [];
    const name = h1.firstElementChild.getBoundingClientRect(), hr = h1.getBoundingClientRect();
    list.push({y: name.bottom - parseFloat(getComputedStyle(h1).fontSize) * .1 + s, a: hr.left, b: hr.right, home: true});
    document.querySelectorAll("dl, dl div").forEach(el => {
      const r = el.getBoundingClientRect();
      list.push({y: (el.tagName === "DL" ? r.top : r.bottom) + s, a: r.left, b: r.right});
    });
    const map = document.querySelector("figure svg").getBoundingClientRect();
    list.push({y: map.top + s, a: map.left, b: map.right});
    list.push({y: Math.max(document.documentElement.scrollHeight, innerHeight) - 4, a: m.left, b: m.right});
    return list;
  }

  function undock() {
    const r = pal.getBoundingClientRect();
    pal.style.fontSize = getComputedStyle(h1).fontSize;
    x = r.left + scrollX; y = r.top + scrollY;
    slot.style.width = r.width + "px"; slot.style.height = r.height + "px";
    pal.replaceWith(slot);
    document.body.append(pal);
    pal.classList.add("free");
    place();
  }
  function dock() {
    pal.classList.remove("free", "held", "walk", "fall");
    pal.removeAttribute("style"); svg.removeAttribute("style");
    slot.replaceWith(pal); mode = "home";
  }
  function place() {
    const [gx, gy] = grab();
    pal.style.left = x + "px"; pal.style.top = y + "px";
    svg.style.transformOrigin = `${gx}px ${gy}px`;
    const sx = 1 + sq * .25, sy = st * (1 - sq * .25);
    svg.style.transform = `rotate(${ang}deg) scale(${sx},${sy})`;
    pal.style.setProperty("--leg", leg + "deg");
  }

  function tick(t) {
    const dt = Math.min(.033, (t - (lastT || t)) / 1000 || .016); lastT = t;
    if (mode === "held") {
      // pendolo vero appeso alla collottola: la mano che accelera lo fa oscillare,
      // la velocità lo fa restare un po' indietro (come l'aria), poi si smorza da solo
      const v = (px - pvx) / dt; pvx = px;
      const sv = svx + (v - svx) * Math.min(1, dt * 18), ax = (sv - svx) / dt; svx = sv;
      const th = ang * Math.PI / 180;
      let w = va * Math.PI / 180;
      w += (-85 * Math.sin(th) - 2.6 * w + (calm ? 0 : ax / 400 * Math.cos(th) + sv / 50)) * dt;
      ang = Math.max(-70, Math.min(70, (th + w * dt) * 180 / Math.PI)); va = w * 180 / Math.PI;
      // le zampe seguono con ritardo, più morbide
      vl += ((ang * .7 - leg) * 70 - vl * 5) * dt; leg += vl * dt;
      // il corpo si allunga un po', come un gatto sollevato
      vs += ((1.07 - st) * 180 - vs * 9) * dt; st += vs * dt;
    } else if (mode === "fall") {
      vy += 2600 * dt; y += vy * dt;
      va += (-ang * 30 - va * 3) * dt; ang += va * dt;
      vs += ((1 - st) * 200 - vs * 10) * dt; st += vs * dt;
      leg += (-leg) * 10 * dt;
      const feet = y + pal.offsetHeight - unit() * .5;
      if (feet >= ground.y) {
        y = ground.y - pal.offsetHeight + unit() * .5;
        vy = 0; sq = 1; land();
      }
    } else if (mode === "walk") {
      const dx = walkTo - x, sp = 70 * dt;
      x += Math.sign(dx) * Math.min(Math.abs(dx), sp);
      if (Math.abs(dx) < .5) { dock(); return stop(); }
    }
    if (mode !== "held" && mode !== "fall") { // dopo l'atterraggio: schiacciato, poi rimbalza in forma
      ang += (-ang) * 12 * dt; st += (1 - st) * 12 * dt; leg *= .8;
    }
    sq += (-sq) * 9 * dt;
    place();
    if (mode === "free" && Math.abs(sq) < .01 && Math.abs(ang) < .1) return stop();
    raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(tick); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  function land() {
    pal.classList.remove("held", "fall");
    if (calm) sq = 0;
    if (ground.home) { // sulla riga del nome: torna al suo posto a piedi
      walkTo = slot.getBoundingClientRect().left + scrollX;
      mode = "walk"; pal.classList.add("walk");
      pal.style.setProperty("--dir", walkTo < x ? 1 : -1);
    } else mode = "free";
  }

  function pickUp(e) {
    if (mode === "home") undock();
    mode = "held"; pal.classList.add("held"); pal.classList.remove("walk");
    vs = calm ? 0 : 3; st = calm ? 1.07 : st; va = 0; vy = 0;
    px = pvx = e.clientX; svx = 0;
    move(e);
    run();
  }
  function move(e) {
    if (mode !== "held") return;
    const [gx, gy] = grab();
    px = e.clientX;
    x = e.clientX + scrollX - gx; y = e.clientY + scrollY - gy;
  }
  function drop() {
    // resta dentro la colonna centrale, lontano dai pannelli
    const m = document.querySelector("main").getBoundingClientRect(), w = pal.offsetWidth;
    x = Math.max(m.left + scrollX + 8, Math.min(m.right + scrollX - w - 8, x));
    const feet = y + pal.offsetHeight - unit() * .5, cx = x - scrollX + w / 2;
    ground = grounds().filter(g => g.y >= feet - 2 && cx >= g.a && cx <= g.b).sort((a, b) => a.y - b.y)[0]
      || {y: feet, a: 0, b: 1e9};
    mode = "fall"; pal.classList.add("fall"); run();
  }

  pal.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    down = {x: e.clientX, y: e.clientY, t: performance.now(), e};
  });
  addEventListener("pointermove", e => {
    if (down && mode !== "held" && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) pickUp(down.e);
    move(e);
  });
  addEventListener("pointerup", e => {
    if (mode === "held") drop();
    else if (down && e.pointerType !== "mouse") { // un tocco senza trascinare: il salto col cuore
      pal.classList.remove("play"); void pal.offsetWidth; pal.classList.add("play");
      setTimeout(() => pal.classList.remove("play"), 2000);
    }
    down = null;
  });
  addEventListener("pointercancel", () => { down = null; if (mode === "held") drop(); });
  // tenerlo premuto un attimo senza muoversi basta per sollevarlo
  setInterval(() => { if (down && mode !== "held" && performance.now() - down.t > 220) pickUp(down.e); }, 60);
  addEventListener("resize", () => { if (mode !== "home" && mode !== "held") { stop(); dock(); } });
})();
