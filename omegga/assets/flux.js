/* Omegga : le fond du site. Un « flux » : des centaines de traits de lumière qui suivent un champ de courants, aux couleurs du Ω
   (violet à gauche, menthe à droite), et qui s'enroulent autour de la souris. Purement décoratif.
   Mouvement réduit demandé : une image fixe. Onglet caché : rien ne tourne. */
(function () {
  'use strict';
  var cv = document.querySelector('[data-flux]'); if (!cv) return;
  var ctx = cv.getContext('2d'), still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, dpr = 1, P = [], raf = 0, last = 0, T = 0, mx = -1e5, my = -1e5, COL = [];
  // la palette : le dégradé du logo, en 64 pas
  (function () {
    var S = [[156, 136, 214], [190, 165, 232], [244, 166, 200], [251, 230, 240]], at = [0, .35, .65, 1];
    for (var i = 0; i < 64; i++) {
      var u = i / 63, k = 0; while (k < 2 && u > at[k + 1]) k++;
      var f = (u - at[k]) / (at[k + 1] - at[k]), a = S[k], b = S[k + 1];
      COL.push('rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')');
    }
  })();
  function spawn(p, anywhere) {
    p.x = anywhere ? Math.random() * W : -10 - Math.random() * 40; p.y = Math.random() * H; p.px = p.x; p.py = p.y;
    p.v = .9 + Math.random() * 1.6; p.w = Math.random() < .12 ? 1.8 : 1; p.age = 0; p.max = 260 + Math.random() * 520; return p;
  }
  function size() {
    W = window.innerWidth; H = window.innerHeight; dpr = Math.min(W < 700 ? 1 : 1.5, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var n = Math.round(Math.max(220, Math.min(950, W * H / (W < 700 ? 2600 : 1700))));
    P = []; for (var i = 0; i < n; i++) P.push(spawn({}, true));
  }
  function frame(now) {
    raf = 0; if (document.hidden) return;
    var dt = last ? Math.min(40, now - last) : 16; last = now; T += dt; var k = dt / 16;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,' + (still ? 0 : .055) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (var i = 0; i < P.length; i++) {
      var p = P[i], x = p.x, y = p.y;
      // le champ de courants : trois ondes lentes ; le flux va vers la droite
      var a = Math.sin(x * .0017 + T * .00013) * 1.1 + Math.cos(y * .0024 - T * .00017) * .9 + Math.sin((x * .6 + y) * .0012 + T * .0001) * .7;
      var ang = a * .3, vx = Math.cos(ang) * p.v, vy = Math.sin(ang) * p.v;
      var dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
      if (d2 < 52900) { var d = Math.sqrt(d2) || 1, f = 1 - d / 230; vx += -dy / d * f * 2.2; vy += dx / d * f * 2.2; }   // la souris : un tourbillon
      p.px = x; p.py = y; p.x = x + vx * k; p.y = y + vy * k; p.age += k;
      var life = p.age / p.max, al = life < .12 ? life / .12 : life > .8 ? (1 - life) / .2 : 1;
      ctx.globalAlpha = .42 * Math.max(0, al); ctx.strokeStyle = COL[Math.max(0, Math.min(63, Math.round(p.x / W * 63)))]; ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
      if (p.x > W + 12 || p.y < -30 || p.y > H + 30 || p.age > p.max) spawn(p, Math.random() < .3);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (!still) raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && !still) { last = 0; raf = requestAnimationFrame(frame); } }
  size();
  if (still) { for (var s = 0; s < 90; s++) { last = 0; frame(16); } return; }      // une image fixe : 90 pas dessinés d'un coup
  var rt = 0; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (Math.abs(window.innerWidth - W) > 2 || Math.abs(window.innerHeight - H) > 120) size(); }, 200); });
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', function () { mx = my = -1e5; });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });
  // plus discret quand on descend dans la page
  var soft = +cv.getAttribute('data-flux') || 0, tick = false;
  function dim() { tick = false; var y = window.scrollY / Math.max(1, window.innerHeight); cv.style.opacity = soft ? soft : Math.max(.42, 1 - y * .55).toFixed(3); }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(dim); } }, { passive: true }); dim();
  go();
})();
