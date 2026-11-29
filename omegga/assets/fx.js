/* Omegga : les animations du site (titres, apparitions, écran qui se redresse, défilement « cinéma », lueurs).
   Tout s'arrête si le visiteur a demandé moins d'animations (prefers-reduced-motion). */
(function () {
  'use strict';
  window.OMG_FX = true;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, ease = function (x) { return 1 - Math.pow(1 - x, 3); };

  /* les titres : chaque ligne monte derrière un cache */
  $$('[data-split]').forEach(function (h) {
    h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map(function (p, i) { return '<span class="ln"><span style="--i:' + i + '">' + p + '</span></span>'; }).join(' ');
  });

  /* les apparitions au défilement */
  var els = $$('.rv, .draw, [data-split]');
  if (still || !('IntersectionObserver' in window)) els.forEach(function (e) { e.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: .06 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* le défilement : la barre de progression, l'écran et la vidéo qui se redressent, le tour « cinéma » */
  var top = $('.top'), bar = $('.progress i'), screen = $('.screen'), film = $('[data-film]'), cine = $('[data-cine]');
  var arts = cine ? $$('.cine-texts article', cine) : [], imgs = cine ? $$('.cine-stage img', cine) : [], rail = cine ? $$('.cine-rail button', cine) : [], cur = -1, mxp = 0, myp = 0;
  function tilt(el, from, span, deg, sc) {
    var r = el.getBoundingClientRect(), vh = window.innerHeight, p = ease(clamp((from * vh - r.top) / (span * vh), 0, 1));
    return 'perspective(1800px) rotateX(' + ((1 - p) * deg).toFixed(2) + 'deg) scale(' + (sc + (1 - sc) * p).toFixed(4) + ')';
  }
  function setStep(i) {
    if (i === cur) return; cur = i;
    arts.forEach(function (a, k) { a.classList.toggle('on', k === i); a.classList.toggle('past', k < i); });
    imgs.forEach(function (m, k) { m.classList.toggle('shown', k <= i); m.classList.toggle('on', k === i); });
    rail.forEach(function (b, k) { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
  }
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    if (top) top.classList.toggle('scrolled', y > 10);
    if (bar) bar.style.transform = 'scaleX(' + clamp(y / Math.max(1, document.documentElement.scrollHeight - vh), 0, 1).toFixed(4) + ')';
    if (!still) {
      if (screen) screen.style.transform = tilt(screen, .98, .62, 15, .93) + ' rotateY(' + (mxp * 3).toFixed(2) + 'deg)';
      if (film) film.style.transform = tilt(film, 1, .7, 18, .86);
    }
    if (cine) {
      var r = cine.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - vh), 0, .9999), n = arts.length, i = Math.floor(p * n), sub = p * n - i;
      setStep(i);
      cine.style.setProperty('--sub', sub.toFixed(3)); cine.style.setProperty('--all', p.toFixed(4));
    }
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', ask);
  if (cine) { cine.classList.add('live'); rail.forEach(function (b, k) { b.addEventListener('click', function () { var r = cine.getBoundingClientRect(), topY = window.scrollY + r.top, span = r.height - window.innerHeight; window.scrollTo({ top: topY + span * (k + .35) / arts.length, behavior: still ? 'auto' : 'smooth' }); }); }); }
  onScroll();

  /* la lueur qui suit la souris sur les cartes en verre */
  $$('.glow').forEach(function (g) { g.addEventListener('pointermove', function (e) { var r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); });

  /* la souris : l'écran penche un peu, les boutons l'attirent */
  if (fine && !still) {
    var hero = $('.hero');
    if (hero) { hero.addEventListener('pointermove', function (e) { mxp = e.clientX / window.innerWidth - .5; myp = e.clientY / window.innerHeight - .5; ask(); }); hero.addEventListener('pointerleave', function () { mxp = myp = 0; ask(); }); }
    $$('[data-magnet]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * .16).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * .26).toFixed(1) + 'px'; });
      b.addEventListener('pointerleave', function () { b.style.translate = '0 0'; });
    });
  }

  /* la vidéo de présentation : le bouton lance la lecture, avec les contrôles */
  if (film) { var v = $('video', film), pb = $('.film-play', film); pb.addEventListener('click', function () { film.classList.add('on'); v.controls = true; v.preload = 'auto'; var pr = v.play(); if (pr && pr.catch) pr.catch(function () { }); }); }

  /* la vidéo d'installation : aller à un chapitre, et montrer le chapitre en cours */
  var tv = $('[data-tuto]'), list = $('[data-chap]');
  if (tv && list) {
    var bs = $$('button', list), ts = bs.map(function (b) { return +b.getAttribute('data-t'); });
    bs.forEach(function (b, i) { b.addEventListener('click', function () { tv.preload = 'auto'; var go = function () { tv.currentTime = ts[i]; tv.play(); }; if (tv.readyState >= 1) go(); else { tv.addEventListener('loadedmetadata', go, { once: true }); tv.load(); } }); });
    tv.addEventListener('timeupdate', function () { var k = 0; for (var i = 0; i < ts.length; i++) if (tv.currentTime >= ts[i] - .3) k = i; bs.forEach(function (b, i) { b.classList.toggle('on', i === k); }); });
  }
})();
