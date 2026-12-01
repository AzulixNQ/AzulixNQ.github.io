/* Omegga : le classement des membres sur le site. Lu sur le serveur d'Omegga (public, CORS), affiché sans HTML venu du serveur. */
(function () {
  'use strict';
  var API = 'https://omegga.azulix.workers.dev/v1/classement?periode=';
  var root = document.querySelector('[data-cl]'); if (!root) return;
  var box = root.querySelector('.cl-box'), tabs = root.querySelectorAll('.cl-tabs button'), cache = {}, cur = 'semaine';
  var nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  function sign(v) { return v > 0 ? '+' : v < 0 ? '−' : ''; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function msg(t) { box.textContent = ''; box.appendChild(el('p', 'cl-msg', t)); }
  function render(d) {
    var L = (d && d.liste) || [];
    if (!L.length) { msg('Personne n’est encore classé pour cette période. Il faut au moins ' + ((d && d.minTrades) || 3) + ' trades sur la période.'); return; }
    var t = el('table', 'cl-tbl'), th = el('thead'), hr = el('tr');
    [['#', ''], ['Membre', ''], ['Compte', 'hide-s'], ['Gain', ''], ['P&L', 'hide-s'], ['Winrate', ''], ['Trades', 'hide-s']].forEach(function (h) { var c = el('th', h[1], h[0]); c.scope = 'col'; hr.appendChild(c); });
    th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody');
    L.slice(0, 200).forEach(function (x) {
      var r = el('tr', x.rang <= 3 ? 't' + x.rang : '');
      r.appendChild(el('td', 'rk', String(x.rang)));
      r.appendChild(el('td', 'ps', x.pseudo));
      r.appendChild(el('td', 'hide-s', x.taille));
      r.appendChild(el('td', 'pc ' + (x.pct >= 0 ? 'up' : 'dn'), sign(x.pct) + nf2.format(Math.abs(x.pct)) + ' %'));
      r.appendChild(el('td', 'hide-s ' + (x.pnl >= 0 ? 'up' : 'dn'), sign(x.pnl) + nf0.format(Math.abs(x.pnl)) + ' $'));
      r.appendChild(el('td', '', x.win === null ? '—' : Math.round(x.win * 100) + ' %'));
      r.appendChild(el('td', 'hide-s', String(x.trades)));
      tb.appendChild(r);
    });
    t.appendChild(tb); box.textContent = ''; box.appendChild(t);
  }
  function load(p) {
    cur = p;
    tabs.forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-p') === p ? 'true' : 'false'); });
    var c = cache[p]; if (c && Date.now() - c.at < 60000) { render(c.d); return; }
    if (!c) msg('Chargement du classement…');
    fetch(API + p, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { cache[p] = { at: Date.now(), d: d }; if (cur === p) render(d); })
      .catch(function () { if (cur === p) msg('Le classement est indisponible pour l’instant. Réessaie dans quelques minutes.'); });
  }
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { load(b.getAttribute('data-p')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; var a = Array.prototype.slice.call(tabs), i = a.indexOf(b) + (e.key === 'ArrowRight' ? 1 : -1);
      var n = a[(i + a.length) % a.length]; n.focus(); n.click();
    });
  });
  load('semaine');
  setInterval(function () { if (!document.hidden) { delete cache[cur]; load(cur); } }, 120000);
})();
