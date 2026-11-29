/* Omegga : le footprint vivant du haut de page. Un exemple illustratif : les prix et les trades sont simulés ici, dans la page
   (marche aléatoire avec de la liquidité à chaque prix), rien ne vient du marché. Dessiné comme dans l'app : vendeurs à gauche,
   acheteurs à droite, déséquilibres en diagonale, POC de chaque bougie, gros trades en bulles, delta et volume en bas.
   Mouvement réduit demandé : une seule image, sans animation. Hors de l'écran ou onglet caché : rien ne tourne. */
(function () {
  'use strict';
  var box = document.querySelector('[data-fp]'); if (!box) return;
  var cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), readEl = document.querySelector('[data-fp-read]');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = { ink: '#ECE9FB', dim: '#A29DC0', faint: '#6E6992', buy: '#15F5BA', sell: '#9D7CFF', line: 'rgba(157,124,255,.08)', line2: 'rgba(157,124,255,.18)' };
  var TICK = .25, ROW = 4, BAR_MS = 9000, NBARS = 7;            // une ligne du footprint = 1 point (4 ticks), comme « ligne 1 pt » dans l'app
  var W = 0, H = 0, dpr = 1, rowH = 18, baseRow = 19, first = true, colW = 96, axisW = 78, footH = 46;
  // l'état du marché simulé
  var price = 104833, anchor = 104833, liq = 40, regime = 0, regimeLeft = 0, rnd = mulberry(7);
  var bars = [], bubbles = [], view = price, shift = 0, lastT = 0, simT = 0, nextTrade = 0, lastRead = '';
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function newBar(t) { if (bars.length) anchor += (bars[bars.length - 1].c - anchor) * .35; var b = { o: price, h: price, l: price, c: price, cells: {}, delta: 0, vol: 0, t0: t }; bars.push(b); if (bars.length > NBARS) bars.shift(); shift = 1; return b; }
  function size() {
    var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(280, r.width); H = Math.max(240, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    colW = W < 520 ? 84 : 108; baseRow = W < 520 ? 21 : 25; first = true; axisW = W < 520 ? 66 : 78;
  }
  function pickSize() { var u = rnd(); return u < .62 ? 1 + Math.floor(rnd() * 4) : u < .9 ? 5 + Math.floor(rnd() * 9) : u < .985 ? 14 + Math.floor(rnd() * 20) : 36 + Math.floor(rnd() * 90); }
  // un trade : il prend la liquidité du prix ; quand elle est mangée, le prix bouge d'un tick
  function trade(t) {
    var b = bars[bars.length - 1];
    if (regimeLeft <= 0) {                               // le marché change d'humeur ; trop loin de sa moyenne, il revient
      var u = rnd(), d = price - anchor; regime = u < .38 ? 1 : u < .76 ? -1 : 0;
      if (d > 22 && u < .7) regime = -1; else if (d < -22 && u < .7) regime = 1;
      regimeLeft = 90 + Math.floor(rnd() * 160);
    }
    regimeLeft--;
    var pBuy = .5 + regime * .2, side = rnd() < pBuy ? 1 : -1, q = pickSize();
    var key = Math.floor(price / ROW), cell = b.cells[key] || (b.cells[key] = { b: 0, s: 0 });
    if (side > 0) cell.b += q; else cell.s += q;
    b.delta += side * q; b.vol += q;
    if (q >= 48 && !bubbles.some(function (x) { return x.bar === b && x.p === key; })) bubbles.push({ bar: b, p: key, q: q, side: side, born: t });
    liq -= q;
    if (liq <= 0) {                                      // le niveau cède
      price += side; liq = regime === 0 ? 30 + rnd() * 60 : 9 + rnd() * 24;
      if (price > b.h) b.h = price; if (price < b.l) b.l = price;
    }
    b.c = price;
  }
  function step(t) {
    if (!bars.length || t - bars[bars.length - 1].t0 >= BAR_MS) newBar(t);
    while (nextTrade <= t) { trade(nextTrade); nextTrade += 18 + rnd() * 70; }
  }
  // avant la première image : quelques bougies déjà faites
  function warm() {
    var end = BAR_MS * (NBARS - 1) + BAR_MS * .45; nextTrade = 0;
    for (var t = 0; t <= end; t += 50) step(t);
    simT = end; view = price; shift = 0;
  }
  var nf = function (p) { var v = (p * TICK).toFixed(2).split('.'); return v[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + v[1]; };
  function read() {
    var b = bars[bars.length - 1], a = bars[bars.length - 2]; if (!b || !a) return;
    var up = b.c - a.c, d = b.delta + a.delta, txt;
    if (d > 60 && up > 2) txt = ['Les acheteurs montent', 'Ils prennent les ventes, niveau après niveau.'];
    else if (d < -60 && up < -2) txt = ['Les vendeurs poussent', 'Ils frappent les acheteurs et le prix descend.'];
    else if (d > 60 && up <= 0) txt = ['Absorption', 'Les acheteurs frappent, mais le prix ne monte pas : quelqu\'un vend en face.'];
    else if (d < -60 && up >= 0) txt = ['Absorption', 'Les vendeurs frappent, mais le prix tient : quelqu\'un achète en face.'];
    else txt = ['Équilibre', 'Acheteurs et vendeurs s\'échangent le prix, sans vainqueur pour l\'instant.'];
    var s = txt.join('|'); if (s === lastRead || !readEl) return; lastRead = s;
    readEl.querySelector('b').textContent = txt[0]; readEl.querySelector('b').style.color = /acheteurs montent/.test(txt[0]) ? '#15F5BA' : /vendeurs/.test(txt[0]) ? '#B9A3FF' : /Absorption/.test(txt[0]) ? '#7FD8FF' : '#ECE9FB'; readEl.querySelector('span').textContent = txt[1];
  }
  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var plotH = H - footH, x1 = W - axisW, nVis = Math.ceil((x1 - 14) / colW) + 1, hi = Math.floor(price / ROW), lo = hi;
    for (var q = Math.max(0, bars.length - nVis); q < bars.length; q++) { var bh = Math.floor(bars[q].h / ROW), bl = Math.floor(bars[q].l / ROW); if (bh > hi) hi = bh; if (bl < lo) lo = bl; }
    // l'échelle suit les bougies visibles, sans à-coups
    var want = Math.max(12, Math.min(baseRow, plotH / (hi - lo + 5)));
    rowH = first ? want : rowH + (want - rowH) * .06;
    var mid = (hi + lo) / 2; view = first ? mid : view + (mid - view) * .06; first = false;
    var rows = Math.floor(plotH / rowH), fs = Math.max(9, Math.min(12.5, rowH * .56)).toFixed(1) + 'px Inter, system-ui, sans-serif';
    var top = view + rows / 2, Y = function (p) { return (top - p) * rowH; };
    ctx.font = '500 11.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    // la grille des prix
    for (var p = Math.ceil(top - rows); p <= Math.floor(top); p++) {
      var y = Math.round(Y(p)) + .5;
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y + rowH / 2); ctx.lineTo(x1, y + rowH / 2); ctx.stroke();
      if (p % (rowH < 15 ? 4 : 2) === 0) { ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.fillText(nf(p * ROW), x1 + 10, y); }
    }
    ctx.strokeStyle = C.line2; ctx.beginPath(); ctx.moveTo(x1 + .5, 0); ctx.lineTo(x1 + .5, plotH); ctx.stroke();
    // les bougies, de la plus récente (à droite) à la plus vieille
    shift = Math.max(0, shift - .045);
    var sh = shift * colW;
    for (var i = bars.length - 1, k = 0; i >= 0; i--, k++) {
      var b = bars[i], cx = x1 - 14 - colW * (k + .5) + sh, left = cx - colW / 2;
      if (left > x1 || left + colW < -colW) continue;
      var max = 1, poc = null, pk;
      for (pk in b.cells) { var c0 = b.cells[pk], v = c0.b + c0.s; if (v > max) { max = v; poc = +pk; } }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x1, plotH); ctx.clip();
      // la bougie : un trait fin à gauche de la colonne
      var bull = b.c >= b.o, col = bull ? C.buy : C.sell;
      ctx.fillStyle = col; ctx.globalAlpha = .9;
      var rh = Math.floor(b.h / ROW), rl = Math.floor(b.l / ROW), ro = Math.floor(b.o / ROW), rc = Math.floor(b.c / ROW);
      ctx.fillRect(left + 4, Y(rh) - rowH / 2 + 2, 2, (rh - rl + 1) * rowH - 4);
      ctx.fillRect(left + 2, Y(Math.max(ro, rc)) - rowH / 2 + 2, 6, (Math.abs(rc - ro) + 1) * rowH - 4);
      ctx.globalAlpha = 1;
      for (pk in b.cells) {
        var pp = +pk, c = b.cells[pk], yy = Y(pp); if (yy < -rowH || yy > plotH + rowH) continue;
        var tot = c.b + c.s, below = b.cells[pp - 1], above = b.cells[pp + 1];
        var buyImb = c.b >= 8 && c.b >= 3 * ((below && below.s) || 0) + 1, sellImb = c.s >= 8 && c.s >= 3 * ((above && above.b) || 0) + 1;
        var a = .06 + .22 * tot / max;
        ctx.fillStyle = (c.b >= c.s ? 'rgba(21,245,186,' : 'rgba(157,124,255,') + a.toFixed(3) + ')';
        ctx.fillRect(left + 12, yy - rowH / 2 + 1, colW - 16, rowH - 2);
        if (buyImb) { ctx.fillStyle = 'rgba(21,245,186,.30)'; ctx.fillRect(cx + 2, yy - rowH / 2 + 1, colW / 2 - 6, rowH - 2); }
        if (sellImb) { ctx.fillStyle = 'rgba(157,124,255,.34)'; ctx.fillRect(left + 12, yy - rowH / 2 + 1, colW / 2 - 14, rowH - 2); }
        ctx.textAlign = 'right'; ctx.fillStyle = sellImb ? '#D9CCFF' : C.dim; ctx.font = (sellImb ? '700 ' : '500 ') + fs; ctx.fillText(String(c.s), cx - 5, yy);
        ctx.textAlign = 'left'; ctx.fillStyle = buyImb ? '#B9FFEA' : C.ink; ctx.font = (buyImb ? '700 ' : '500 ') + fs; ctx.fillText(String(c.b), cx + 5, yy);
        if (pp === poc) { ctx.strokeStyle = 'rgba(236,233,251,.55)'; ctx.lineWidth = 1; ctx.strokeRect(left + 12.5, yy - rowH / 2 + 1.5, colW - 17, rowH - 3); }
      }
      ctx.restore();
      // le delta et le volume de la bougie
      if (cx > x1 - colW * .3) continue;
      ctx.textAlign = 'center'; ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.fillStyle = b.delta >= 0 ? C.buy : C.sell; ctx.fillText((b.delta > 0 ? '+' : b.delta < 0 ? '−' : '') + Math.abs(b.delta), cx, plotH + 15);
      ctx.fillStyle = C.faint; ctx.font = '500 11px Inter, system-ui, sans-serif'; ctx.fillText(String(b.vol), cx, plotH + 32);
    }
    // les gros trades en bulles
    for (var j = bubbles.length - 1; j >= 0; j--) {
      var u = bubbles[j], bi = bars.indexOf(u.bar); if (bi < 0) { bubbles.splice(j, 1); continue; }
      var kk = bars.length - 1 - bi, bx = x1 - 14 - colW * (kk + .5) + sh, by = Y(u.p); if (by < 0 || by > plotH) continue;
      var age = (simT - u.born) / 700, grow = still ? 1 : Math.min(1, age), r = (4 + Math.sqrt(u.q) * 1.25) * (.6 + .4 * grow);
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = u.side > 0 ? 'rgba(21,245,186,.14)' : 'rgba(157,124,255,.16)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = u.side > 0 ? C.buy : C.sell; ctx.stroke();
      if (age < 1.6 && !still) { ctx.beginPath(); ctx.arc(bx, by, r + 10 * age, 0, Math.PI * 2); ctx.strokeStyle = (u.side > 0 ? 'rgba(21,245,186,' : 'rgba(157,124,255,') + (.5 * (1 - age / 1.6)).toFixed(3) + ')'; ctx.stroke(); }
      if (false) { ctx.fillStyle = C.ink; ctx.font = '700 10.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(u.q), bx, by); }
    }
    // le prix en cours
    var py = Math.round(Y(Math.floor(price / ROW))) + .5;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(236,233,251,.45)'; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(x1, py); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ink; var lw = axisW - 8; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x1 + 4, py - 10, lw, 20, 4); else ctx.rect(x1 + 4, py - 10, lw, 20); ctx.fill();
    ctx.fillStyle = '#05040B'; ctx.font = '700 11.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(nf(price), x1 + 10, py);
    ctx.fillStyle = C.faint; ctx.font = '500 10.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Delta', x1 + 10, plotH + 15); ctx.fillText('Volume', x1 + 10, plotH + 32);
  }
  var visible = true, raf = 0;
  function loop(now) {
    raf = 0; if (!visible || document.hidden) return;
    var dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now; simT += dt;
    step(simT); draw(now); read();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && !still) { lastT = 0; raf = requestAnimationFrame(loop); } }
  size(); warm(); draw(0); read();
  if (window.ResizeObserver) new ResizeObserver(function () { size(); draw(0); }).observe(cv);
  if (still) return;
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(box);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(0); });
  start();
})();
