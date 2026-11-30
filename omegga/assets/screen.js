/* Omegga : l'écran vivant du haut de page, à trois onglets (Footprint, DOM, Gros trades).
   Un exemple illustratif : le marché est simulé ici, dans la page (une marche aléatoire qui mange la liquidité de chaque prix) ;
   rien ne vient d'un vrai marché. Les trois vues lisent la même simulation, comme les panneaux d'Omegga lisent le même flux.
   Mouvement réduit demandé : une image fixe par onglet. Hors de l'écran ou onglet caché : rien ne tourne. */
(function () {
  'use strict';
  var box = document.querySelector('[data-screen]'); if (!box) return;
  var cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), readEl = box.querySelector('[data-read]');
  var tabs = [].slice.call(box.querySelectorAll('[data-view]'));
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = { ink: '#F2ECF5', dim: '#B1A6BC', faint: '#786E83', buy: '#F4A6C8', sell: '#8E7BC4', line: 'rgba(122,112,135,.09)', line2: 'rgba(122,112,135,.22)' };
  var F = 'Inter, system-ui, sans-serif', BUY = 'rgba(244,166,200,', SELL = 'rgba(142,123,196,';
  var TICK = .25, ROW = 4, BAR_MS = 9000, NB = 11;          // une ligne du footprint = 1 point (4 ticks)
  var W = 0, H = 0, dpr = 1;
  // ---------- le marché simulé ----------
  var price = 104833, anchor = price, liq = 40, regime = 0, regimeLeft = 0, rnd = mulberry(11);
  var bars = [], fpBub = [], tape = [], hist = [], vap = {}, recent = [], flash = {}, simT = 0, nextTrade = 0, nextHist = 0, clock0 = Date.now();
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(p, k) { var x = Math.sin(p * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }
  function newBar(t) { if (bars.length) anchor += (bars[bars.length - 1].c - anchor) * .35; bars.push({ o: price, h: price, l: price, c: price, cells: {}, delta: 0, vol: 0, t0: t }); if (bars.length > NB) bars.shift(); shift = 1; }
  function pick() { var u = rnd(); return u < .62 ? 1 + Math.floor(rnd() * 4) : u < .9 ? 5 + Math.floor(rnd() * 9) : u < .985 ? 14 + Math.floor(rnd() * 20) : 36 + Math.floor(rnd() * 90); }
  function trade(t) {
    var b = bars[bars.length - 1];
    if (regimeLeft <= 0) {                               // le marché change d'humeur ; trop loin de sa moyenne, il revient
      var u = rnd(), d = price - anchor; regime = u < .38 ? 1 : u < .76 ? -1 : 0;
      if (d > 22 && u < .7) regime = -1; else if (d < -22 && u < .7) regime = 1;
      regimeLeft = 90 + Math.floor(rnd() * 160);
    }
    regimeLeft--;
    var side = rnd() < .5 + regime * .2 ? 1 : -1, q = pick(), key = Math.floor(price / ROW);
    var c = b.cells[key] || (b.cells[key] = { b: 0, s: 0 }), v = vap[price] || (vap[price] = { b: 0, s: 0 });
    if (side > 0) { c.b += q; v.b += q; } else { c.s += q; v.s += q; }
    b.delta += side * q; b.vol += q; flash[price] = { t: t, side: side };
    recent.push({ t: t, p: price, q: side * q });
    if (q >= 50) { tape.unshift({ t: t, p: price, q: q, side: side }); if (tape.length > 60) tape.pop(); }
    if (q >= 48 && !fpBub.some(function (x) { return x.bar === b && x.p === key; })) fpBub.push({ bar: b, p: key, q: q, side: side, born: t });
    liq -= q;
    if (liq <= 0) { price += side; liq = regime === 0 ? 30 + rnd() * 60 : 9 + rnd() * 24; if (price > b.h) b.h = price; if (price < b.l) b.l = price; }
    b.c = price;
  }
  function step(t) {
    if (!bars.length || t - bars[bars.length - 1].t0 >= BAR_MS) newBar(t);
    while (nextTrade <= t) { trade(nextTrade); nextTrade += 18 + rnd() * 70; }
    while (nextHist <= t) { hist.push({ t: nextHist, p: price }); nextHist += 250; }
    if (hist.length > 520) hist.splice(0, hist.length - 520);
    while (recent.length && recent[0].t < t - 30000) recent.shift();
  }
  var shift = 0;
  function warm() { var end = BAR_MS * (NB - 1) + BAR_MS * .45; for (var t = 0; t <= end; t += 50) step(t); simT = end; clock0 = Date.now() - end; shift = 0; }
  // la taille en attente à un prix : stable, avec de temps en temps un gros niveau
  function book(p) { var s = 18 + hash(p, 1) * 90; if (hash(p, 2) > .9) s += 240 + hash(p, 3) * 380; return Math.round(s * (.82 + .18 * Math.sin(simT / 900 + p * 1.7))); }
  var nf = function (p) { var v = (p * TICK).toFixed(2).split('.'); return v[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + v[1]; };
  var hms = function (t) { var d = new Date(clock0 + t), z = function (n) { return (n < 10 ? '0' : '') + n; }; return z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); };
  function pill(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
  function size() { var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(280, r.width); H = Math.max(240, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); fp.first = true; }

  // ---------- vue 1 : le footprint ----------
  var fp = { rowH: 22, view: 0, first: true };
  function drawFP() {
    var small = W < 560, colW = small ? 84 : 110, baseRow = small ? 21 : 25, axisW = small ? 66 : 80, footH = 46;
    var plotH = H - footH, x1 = W - axisW, nVis = Math.ceil((x1 - 14) / colW) + 1, hi = Math.floor(price / ROW), lo = hi;
    for (var q = Math.max(0, bars.length - nVis); q < bars.length; q++) { var bh = Math.floor(bars[q].h / ROW), bl = Math.floor(bars[q].l / ROW); if (bh > hi) hi = bh; if (bl < lo) lo = bl; }
    var want = Math.max(12, Math.min(baseRow, plotH / (hi - lo + 5)));
    fp.rowH = fp.first ? want : fp.rowH + (want - fp.rowH) * .06;
    var mid = (hi + lo) / 2; fp.view = fp.first ? mid : fp.view + (mid - fp.view) * .06; fp.first = false;
    var rowH = fp.rowH, rows = Math.floor(plotH / rowH), top = fp.view + rows / 2, Y = function (p) { return (top - p) * rowH; };
    var fs = Math.max(9, Math.min(12.5, rowH * .56)).toFixed(1) + 'px ' + F;
    ctx.textBaseline = 'middle'; ctx.font = '500 11.5px ' + F;
    for (var p = Math.ceil(top - rows); p <= Math.floor(top); p++) {
      var y = Math.round(Y(p)) + .5; ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y + rowH / 2); ctx.lineTo(x1, y + rowH / 2); ctx.stroke();
      if (p % (rowH < 15 ? 4 : 2) === 0) { ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.fillText(nf(p * ROW), x1 + 10, y); }
    }
    ctx.strokeStyle = C.line2; ctx.beginPath(); ctx.moveTo(x1 + .5, 0); ctx.lineTo(x1 + .5, plotH); ctx.stroke();
    shift = Math.max(0, shift - .045); var sh = shift * colW;
    for (var i = bars.length - 1, k = 0; i >= 0; i--, k++) {
      var b = bars[i], cx = x1 - 14 - colW * (k + .5) + sh, left = cx - colW / 2; if (left > x1 || left + colW < -colW) continue;
      var max = 1, poc = null, pk; for (pk in b.cells) { var c0 = b.cells[pk], v = c0.b + c0.s; if (v > max) { max = v; poc = +pk; } }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x1, plotH); ctx.clip();
      var rh = Math.floor(b.h / ROW), rl = Math.floor(b.l / ROW), ro = Math.floor(b.o / ROW), rc = Math.floor(b.c / ROW);
      ctx.fillStyle = b.c >= b.o ? C.buy : C.sell; ctx.globalAlpha = .9;
      ctx.fillRect(left + 4, Y(rh) - rowH / 2 + 2, 2, (rh - rl + 1) * rowH - 4); ctx.fillRect(left + 2, Y(Math.max(ro, rc)) - rowH / 2 + 2, 6, (Math.abs(rc - ro) + 1) * rowH - 4);
      ctx.globalAlpha = 1;
      for (pk in b.cells) {
        var pp = +pk, c = b.cells[pk], yy = Y(pp); if (yy < -rowH || yy > plotH + rowH) continue;
        var tot = c.b + c.s, below = b.cells[pp - 1], above = b.cells[pp + 1];
        var buyImb = c.b >= 8 && c.b >= 3 * ((below && below.s) || 0) + 1, sellImb = c.s >= 8 && c.s >= 3 * ((above && above.b) || 0) + 1;
        ctx.fillStyle = (c.b >= c.s ? BUY : SELL) + (.06 + .22 * tot / max).toFixed(3) + ')'; ctx.fillRect(left + 12, yy - rowH / 2 + 1, colW - 16, rowH - 2);
        if (buyImb) { ctx.fillStyle = BUY + '.30)'; ctx.fillRect(cx + 2, yy - rowH / 2 + 1, colW / 2 - 6, rowH - 2); }
        if (sellImb) { ctx.fillStyle = SELL + '.34)'; ctx.fillRect(left + 12, yy - rowH / 2 + 1, colW / 2 - 14, rowH - 2); }
        ctx.textAlign = 'right'; ctx.fillStyle = sellImb ? '#C9B6EC' : C.dim; ctx.font = (sellImb ? '700 ' : '500 ') + fs; ctx.fillText(String(c.s), cx - 5, yy);
        ctx.textAlign = 'left'; ctx.fillStyle = buyImb ? '#FBD3E4' : C.ink; ctx.font = (buyImb ? '700 ' : '500 ') + fs; ctx.fillText(String(c.b), cx + 5, yy);
        if (pp === poc) { ctx.strokeStyle = 'rgba(242,236,245,.55)'; ctx.lineWidth = 1; ctx.strokeRect(left + 12.5, yy - rowH / 2 + 1.5, colW - 17, rowH - 3); }
      }
      ctx.restore();
      if (cx > x1 - colW * .3) continue;
      ctx.textAlign = 'center'; ctx.font = '600 11.5px ' + F; ctx.fillStyle = b.delta >= 0 ? C.buy : C.sell; ctx.fillText((b.delta > 0 ? '+' : b.delta < 0 ? '−' : '') + Math.abs(b.delta), cx, plotH + 15);
      ctx.fillStyle = C.faint; ctx.font = '500 11px ' + F; ctx.fillText(String(b.vol), cx, plotH + 32);
    }
    for (var j = fpBub.length - 1; j >= 0; j--) {
      var u = fpBub[j], bi = bars.indexOf(u.bar); if (bi < 0) { fpBub.splice(j, 1); continue; }
      var bx = x1 - 14 - colW * (bars.length - 1 - bi + .5) + sh, by = Y(u.p); if (by < 0 || by > plotH || bx > x1) continue;
      var age = (simT - u.born) / 700, r = (4 + Math.sqrt(u.q) * 1.25) * (.6 + .4 * Math.min(1, still ? 1 : age));
      ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fillStyle = (u.side > 0 ? BUY : SELL) + '.15)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = u.side > 0 ? C.buy : C.sell; ctx.stroke();
      if (age < 1.6 && !still) { ctx.beginPath(); ctx.arc(bx, by, r + 10 * age, 0, 6.283); ctx.strokeStyle = (u.side > 0 ? BUY : SELL) + (.5 * (1 - age / 1.6)).toFixed(3) + ')'; ctx.stroke(); }
    }
    var py = Math.round(Y(Math.floor(price / ROW))) + .5;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(242,236,245,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(x1, py); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ink; pill(x1 + 4, py - 10, axisW - 8, 20, 4); ctx.fill();
    ctx.fillStyle = '#000000'; ctx.font = '700 11.5px ' + F; ctx.textAlign = 'left'; ctx.fillText(nf(price), x1 + 10, py);
    ctx.fillStyle = C.faint; ctx.font = '500 10.5px ' + F; ctx.fillText('Delta', x1 + 10, plotH + 15); ctx.fillText('Volume', x1 + 10, plotH + 32);
  }

  // ---------- vue 2 : le DOM ----------
  var dom = { view: null };
  function drawDOM() {
    var small = W < 560, rowH = small ? 22 : 24, headH = 32, cols = small ? [0, .3, .56, .86, 1] : [0, .23, .41, .64, .88, 1], hasVol = !small;
    var X = function (i) { return Math.round(cols[i] * W); }, mid = headH + (H - headH) / 2;
    dom.view = dom.view === null ? price : dom.view + (price - dom.view) * .12;
    var half = Math.ceil((H - headH) / rowH / 2) + 1, p0 = Math.round(dom.view), p, y;
    ctx.textBaseline = 'middle'; ctx.font = '600 11.5px ' + F; ctx.fillStyle = C.faint;
    var heads = hasVol ? ['Bid', 'Prix', 'Ask', 'Volume', '30 s'] : ['Bid', 'Prix', 'Ask', '30 s'];
    for (var h = 0; h < heads.length; h++) { ctx.textAlign = 'center'; ctx.fillText(heads[h], (X(h) + X(h + 1)) / 2, headH / 2); }
    ctx.strokeStyle = C.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, headH + .5); ctx.lineTo(W, headH + .5); ctx.stroke();
    for (var g = 1; g < cols.length - 1; g++) { ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(X(g) + .5, headH); ctx.lineTo(X(g) + .5, H); ctx.stroke(); }
    var maxB = 1, maxV = 1, rec = {};
    for (p = p0 - half; p <= p0 + half; p++) { if (p !== price) maxB = Math.max(maxB, book(p)); var vv = vap[p]; if (vv) maxV = Math.max(maxV, vv.b + vv.s); }
    for (var r = 0; r < recent.length; r++) rec[recent[r].p] = (rec[recent[r].p] || 0) + recent[r].q;
    ctx.save(); ctx.beginPath(); ctx.rect(0, headH + 1, W, H - headH - 1); ctx.clip();
    for (p = p0 - half; p <= p0 + half; p++) {
      y = mid - (p - dom.view) * rowH; var yt = y - rowH / 2;
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(0, Math.round(yt) + .5); ctx.lineTo(W, Math.round(yt) + .5); ctx.stroke();
      var fl = flash[p]; if (fl && simT - fl.t < 420 && !still) { ctx.fillStyle = (fl.side > 0 ? BUY : SELL) + (.22 * (1 - (simT - fl.t) / 420)).toFixed(3) + ')'; ctx.fillRect(0, yt, W, rowH); }
      var s = book(p), big = s >= 240, bw;
      if (p < price) {                                    // les acheteurs en attente
        bw = (X(1) - X(0) - 8) * Math.min(1, s / maxB); ctx.fillStyle = BUY + (big ? '.42)' : '.16)'); ctx.fillRect(X(1) - 3 - bw, yt + 2, bw, rowH - 4);
        ctx.textAlign = 'right'; ctx.fillStyle = big ? '#FBD3E4' : C.ink; ctx.font = (big ? '700 ' : '500 ') + '12px ' + F; ctx.fillText(String(s), X(1) - 9, y);
      } else if (p > price) {                             // les vendeurs en attente
        bw = (X(3) - X(2) - 8) * Math.min(1, s / maxB); ctx.fillStyle = SELL + (big ? '.46)' : '.18)'); ctx.fillRect(X(2) + 3, yt + 2, bw, rowH - 4);
        ctx.textAlign = 'left'; ctx.fillStyle = big ? '#C9B6EC' : C.ink; ctx.font = (big ? '700 ' : '500 ') + '12px ' + F; ctx.fillText(String(s), X(2) + 9, y);
      }
      ctx.textAlign = 'center';
      if (p === price) { ctx.fillStyle = C.ink; pill(X(1) + 5, yt + 2, X(2) - X(1) - 10, rowH - 4, 5); ctx.fill(); ctx.fillStyle = '#000000'; ctx.font = '700 12px ' + F; }
      else { ctx.fillStyle = p % 4 === 0 ? C.ink : C.dim; ctx.font = (p % 4 === 0 ? '600 ' : '500 ') + '12px ' + F; }
      ctx.fillText(nf(p), (X(1) + X(2)) / 2, y);
      var v = vap[p], ci = 3;
      if (hasVol) { if (v) { var full = (X(4) - X(3) - 12) * (v.b + v.s) / maxV, ws = full * v.s / (v.b + v.s); ctx.fillStyle = SELL + '.7)'; ctx.fillRect(X(3) + 6, yt + 5, ws, rowH - 10); ctx.fillStyle = BUY + '.7)'; ctx.fillRect(X(3) + 6 + ws, yt + 5, full - ws, rowH - 10); } ci = 4; }
      var rr = rec[p]; if (rr) { ctx.fillStyle = rr > 0 ? C.buy : C.sell; ctx.font = '600 11.5px ' + F; ctx.fillText((rr > 0 ? '+' : '−') + Math.abs(rr), (X(ci) + X(ci + 1)) / 2, y); }
    }
    ctx.restore();
  }

  // ---------- vue 3 : les gros trades ----------
  var bg = { lo: null, hi: null };
  function drawBig() {
    var tapeW = W >= 620 ? Math.min(310, W * .32) : 0, axisW = 78, cw = W - tapeW - axisW, WIN = 75000, padT = 22, padB = 30, ph = H - padT - padB;
    var t0 = simT - WIN, lo = 1e9, hi = -1e9, i;
    for (i = 0; i < hist.length; i++) if (hist[i].t >= t0) { if (hist[i].p < lo) lo = hist[i].p; if (hist[i].p > hi) hi = hist[i].p; }
    lo -= 5; hi += 5; bg.lo = bg.lo === null ? lo : bg.lo + (lo - bg.lo) * .08; bg.hi = bg.hi === null ? hi : bg.hi + (hi - bg.hi) * .08;
    var X = function (t) { return (t - t0) / WIN * cw; }, Y = function (p) { return padT + (bg.hi - p) / (bg.hi - bg.lo) * ph; };
    ctx.textBaseline = 'middle'; ctx.font = '500 11.5px ' + F; ctx.lineWidth = 1;
    var stepP = (bg.hi - bg.lo) > 60 ? 16 : (bg.hi - bg.lo) > 28 ? 8 : 4;
    for (var p = Math.ceil(bg.lo / stepP) * stepP; p <= bg.hi; p += stepP) { var y = Math.round(Y(p)) + .5; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.fillText(nf(p), cw + 10, y); }
    ctx.strokeStyle = C.line2; ctx.beginPath(); ctx.moveTo(cw + .5, 0); ctx.lineTo(cw + .5, H); ctx.stroke();
    // le prix
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cw, H); ctx.clip();
    ctx.beginPath(); var started = false, lx = 0;
    for (i = 0; i < hist.length; i++) { if (hist[i].t < t0 - 500) continue; var x = X(hist[i].t), yy = Y(hist[i].p); if (!started) { ctx.moveTo(x, yy); started = true; } else ctx.lineTo(x, yy); lx = x; }
    ctx.lineTo(cw, Y(price));
    var gl = ctx.createLinearGradient(0, 0, cw, 0); gl.addColorStop(0, 'rgba(156,136,214,.5)'); gl.addColorStop(.6, '#F4A6C8'); gl.addColorStop(1, '#FBE6F0');
    ctx.strokeStyle = gl; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineTo(cw, H); ctx.lineTo(0, H); ctx.closePath(); var ga = ctx.createLinearGradient(0, padT, 0, H); ga.addColorStop(0, 'rgba(244,166,200,.13)'); ga.addColorStop(1, 'rgba(244,166,200,0)'); ctx.fillStyle = ga; ctx.fill();
    // les bulles : un gros ordre au marché, à son prix
    for (i = tape.length - 1; i >= 0; i--) {
      var u = tape[i]; if (u.t < t0) continue;
      var bx = X(u.t), by = Y(u.p), age = (simT - u.t) / 700, r = (4 + Math.sqrt(u.q) * 1.7) * (.55 + .45 * Math.min(1, still ? 1 : age));
      ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fillStyle = (u.side > 0 ? BUY : SELL) + '.2)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = u.side > 0 ? C.buy : C.sell; ctx.stroke();
      if (age < 1.8 && !still) { ctx.beginPath(); ctx.arc(bx, by, r + 16 * age, 0, 6.283); ctx.strokeStyle = (u.side > 0 ? BUY : SELL) + (.55 * (1 - age / 1.8)).toFixed(3) + ')'; ctx.stroke(); }
      if (r >= 13) { ctx.fillStyle = C.ink; ctx.font = '700 11px ' + F; ctx.textAlign = 'center'; ctx.fillText(String(u.q), bx, by + .5); }
    }
    ctx.restore();
    var py = Y(price); ctx.fillStyle = C.ink; pill(cw + 4, py - 10, axisW - 8, 20, 4); ctx.fill(); ctx.fillStyle = '#000000'; ctx.font = '700 11.5px ' + F; ctx.textAlign = 'left'; ctx.fillText(nf(price), cw + 10, py);
    ctx.beginPath(); ctx.arc(cw, py, 4, 0, 6.283); ctx.fillStyle = C.buy; ctx.fill();
    // la liste
    if (!tapeW) return;
    var x0 = W - tapeW, rowH = 26, hy = 16;
    ctx.strokeStyle = C.line2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + .5, 0); ctx.lineTo(x0 + .5, H); ctx.stroke();
    ctx.fillStyle = C.faint; ctx.font = '600 11.5px ' + F; ctx.textAlign = 'left'; ctx.fillText('Gros trades', x0 + 14, hy); ctx.textAlign = 'right'; ctx.fillText('≥ 50 contrats', W - 14, hy);
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 1, 32, tapeW, H - 32); ctx.clip();
    var slide = tape.length && !still ? Math.max(0, 1 - (simT - tape[0].t) / 220) : 0;
    for (i = 0; i < tape.length; i++) {
      var e = tape[i], ry = 32 + i * rowH - slide * rowH; if (ry > H) break;
      ctx.fillStyle = (e.side > 0 ? BUY : SELL) + (i === 0 && !still ? (.1 + .25 * Math.max(0, 1 - (simT - e.t) / 900)).toFixed(3) : '.09') + ')'; ctx.fillRect(x0 + 6, ry + 2, tapeW - 12, rowH - 4);
      var cy = ry + rowH / 2; ctx.font = '500 11.5px ' + F; ctx.textAlign = 'left'; ctx.fillStyle = C.faint; ctx.fillText(hms(e.t), x0 + 14, cy);
      ctx.fillStyle = e.side > 0 ? C.buy : C.sell; ctx.font = '600 11.5px ' + F; ctx.fillText(e.side > 0 ? 'Achat' : 'Vente', x0 + 78, cy);
      ctx.fillStyle = C.ink; ctx.font = '700 12px ' + F; ctx.textAlign = 'right'; ctx.fillText(String(e.q), x0 + 168, cy);
      ctx.fillStyle = C.dim; ctx.font = '500 11.5px ' + F; ctx.fillText(nf(e.p), W - 14, cy);
    }
    ctx.restore();
  }

  // ---------- « Ce qu'on y voit » ----------
  var lastRead = '';
  function read() {
    if (!readEl) return; var txt, col = C.ink;
    if (view === 0) {
      var b = bars[bars.length - 1], a = bars[bars.length - 2]; if (!b || !a) return; var up = b.c - a.c, d = b.delta + a.delta;
      if (d > 60 && up > 2) { txt = ['Les acheteurs montent', 'Ils prennent les ventes, niveau après niveau.']; col = C.buy; }
      else if (d < -60 && up < -2) { txt = ['Les vendeurs poussent', 'Ils frappent les acheteurs et le prix descend.']; col = '#B9A8E8'; }
      else if (d > 60 && up <= 0) { txt = ['Absorption', 'Les acheteurs frappent, mais le prix ne monte pas : quelqu\'un vend en face.']; col = '#F5E6EF'; }
      else if (d < -60 && up >= 0) { txt = ['Absorption', 'Les vendeurs frappent, mais le prix tient : quelqu\'un achète en face.']; col = '#F5E6EF'; }
      else txt = ['Équilibre', 'Acheteurs et vendeurs s\'échangent le prix, sans vainqueur pour l\'instant.'];
    } else if (view === 1) {
      var best = null; for (var k = 1; k <= 9; k++) { for (var s = -1; s <= 1; s += 2) { var p = price + s * k, z = book(p); if (z >= 240 && !best) best = { p: p, z: z, s: s }; } if (best) break; }
      if (best) { txt = [best.z + ' contrats à ' + nf(best.p), best.s > 0 ? 'Un gros vendeur attend juste au-dessus : pour monter, il faudra le manger.' : 'Un gros acheteur attend juste en dessous : pour descendre, il faudra le manger.']; col = best.s > 0 ? '#B9A8E8' : C.buy; }
      else txt = ['Carnet sans gros niveau', 'Rien d\'épais autour du prix : il peut bouger vite.'];
    } else {
      var e = tape[0]; if (!e) return;
      txt = [(e.side > 0 ? 'Achat' : 'Vente') + ' de ' + e.q + ' contrats', 'Un gros ordre au marché à ' + nf(e.p) + '. Chaque bulle en est un, à son prix.']; col = e.side > 0 ? C.buy : '#B9A8E8';
    }
    var key = txt.join('|'); if (key === lastRead) return; lastRead = key;
    var bb = readEl.querySelector('b'); bb.textContent = txt[0]; bb.style.color = col; readEl.querySelector('span').textContent = txt[1];
  }

  // ---------- les onglets, la boucle ----------
  var view = 0, viewT0 = 0, userT = -1e9, CYC = 9000, lastT = 0, visible = true, raf = 0, readT = -1e9;
  var VIEWS = [drawFP, drawDOM, drawBig];
  function setView(i, byUser) {
    view = i; viewT0 = simT; if (byUser) userT = simT; lastRead = ''; readT = -1e9; fp.first = true; dom.view = null; bg.lo = bg.hi = null;
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.style.setProperty('--p', 0); });
    if (still) paint();
  }
  function paint() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = still ? 1 : Math.min(1, (simT - viewT0) / 320 + .02); VIEWS[view](); ctx.globalAlpha = 1;
    if (simT - readT > 700) { readT = simT; read(); }
  }
  function loop(now) {
    raf = 0; if (!visible || document.hidden) return;
    var dt = lastT ? Math.min(100, now - lastT) : 16; lastT = now; simT += dt; step(simT);
    var dur = simT - userT < 26000 ? 26000 : CYC, el = simT - viewT0;
    if (el > dur) setView((view + 1) % VIEWS.length); else tabs[view].style.setProperty('--p', (el / dur).toFixed(3));
    paint(); raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && !still) { lastT = 0; raf = requestAnimationFrame(loop); } }
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { setView(i, true); }); });
  size(); warm(); setView(0); paint();
  if (window.ResizeObserver) new ResizeObserver(function () { size(); paint(); }).observe(cv);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  if (still) return;
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '120px' }).observe(box);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  start();
})();
