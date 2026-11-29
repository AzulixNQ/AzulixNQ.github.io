/* Omegga : les animations du site (titres, apparitions, écran qui se redresse, tour à onglets, lueurs).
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

  /* le défilement : la barre de progression, l'écran et la vidéo qui se redressent */
  var top = $('.top'), bar = $('.progress i'), screen = $('.screen'), film = $('[data-film]'), mxp = 0, myp = 0;
  function tilt(el, from, span, deg, sc) {
    var r = el.getBoundingClientRect(), vh = window.innerHeight, p = ease(clamp((from * vh - r.top) / (span * vh), 0, 1));
    return 'perspective(1800px) rotateX(' + ((1 - p) * deg).toFixed(2) + 'deg) scale(' + (sc + (1 - sc) * p).toFixed(4) + ')';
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
  }
  function ask() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', ask, { passive: true }); window.addEventListener('resize', ask);
  onScroll();

  /* le tour : cinq onglets. Il avance tout seul tant qu'on le regarde sans y toucher ; un clic, et c'est le visiteur qui choisit. */
  var tour = $('[data-tour]');
  if (tour) {
    var tabs = $$('.tour-tabs button', tour), arts = $$('.tour-texts article', tour), imgs = $$('.tour-stage img', tour), cur = 0;
    var show = function (i) {
      if (i === cur) return;
      imgs.forEach(function (m, k) { m.classList.toggle('was', k === cur); m.classList.toggle('on', k === i); });
      arts.forEach(function (a, k) { a.classList.toggle('on', k === i); });
      tabs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      cur = i;
      var b = tabs[i], box = b.parentNode; if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
    };
    tabs.forEach(function (b, k) {
      b.addEventListener('click', function () { tour.classList.add('manual'); show(k); });
      b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); var n = (k + d + tabs.length) % tabs.length; tour.classList.add('manual'); show(n); tabs[n].focus(); });
      $('i', b).addEventListener('animationend', function () { if (k === cur && !tour.classList.contains('manual')) show((k + 1) % tabs.length); });
    });
    var body = $('.tour-body', tour);
    body.addEventListener('pointerenter', function () { tour.classList.add('hold'); }); body.addEventListener('pointerleave', function () { tour.classList.remove('hold'); });
    tour.classList.add('live', 'away');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { tour.classList.toggle('away', !es[0].isIntersecting); }, { threshold: .4 }).observe(body);
    else tour.classList.remove('away');
  }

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
