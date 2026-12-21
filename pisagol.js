// pisagol.com: sonuç sayıları. Sayfa üretilirken alınan özet (PISAGOL_OZET) hemen çizilir;
// sonra sunucudaki güncel özet (pisagol_site_ozet, 10 dakikada bir yenilenir) okunur ve sayılar yenilenir.
// Sunucudan gelen her değer metin olarak yazılır (textContent ya da kaçışlı).
(function () {
  'use strict';
  var nf = new Intl.NumberFormat('tr-TR');
  var nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var pct = new Intl.NumberFormat('tr-TR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var TUR = {
    iy05: 'İlk yarı 0,5 Üst', iy15: 'İlk yarı 1,5 Üst', iy25: 'İlk yarı 2,5 Üst',
    ms05: 'Maç sonu 0,5 Üst', ms10: 'Maç sonu 1 Üst', ms15: 'Maç sonu 1,5 Üst',
    ms20: 'Maç sonu 2 Üst', ms25: 'Maç sonu 2,5 Üst', ms30: 'Maç sonu 3 Üst'
  };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { return Number(v) || 0; };
  var signed = function (v) { v = Math.round(num(v)); return (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)); };
  var rate = function (w, l) { w = num(w); l = num(l); return w + l > 0 ? w / (w + l) : 0; };
  var cls = function (v) { return num(v) > 0 ? 'art' : num(v) < 0 ? 'eks' : ''; };
  var sel = 'bu_ay';
  var data = null;

  function kpis(d) {
    var g = d.genel || {};
    var vals = {
      'genel.model_aktif': nf.format(num(g.model_aktif)),
      'genel.tahmin': nf.format(num(g.tahmin)),
      'genel.kazanma': pct.format(rate(g.kazanan, g.kaybeden)),
      'genel.oran': g.oran == null ? '–' : nf2.format(num(g.oran)),
      'genel.net': signed(g.net) + ' ₵'
    };
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (k in vals) el.textContent = vals[k];
    });
    var live = document.getElementById('pisLive');
    if (live && num(g.model_aktif) > 0) live.hidden = false;
  }

  function turlar(d) {
    var box = document.getElementById('turlar');
    if (!box) return;
    var rows = d.turler || [];
    box.innerHTML = rows.map(function (t) {
      var r = rate(t.kazanan, t.kaybeden);
      var ad = TUR[t.tur] || t.tur;
      return '<div class="tur">' +
        '<span class="tur-ad">' + esc(ad) + '</span>' +
        '<span data-l="Tahmin">' + esc(nf.format(num(t.tahmin))) + (num(t.iade) ? '<small>' + esc(nf.format(num(t.iade))) + ' iade</small>' : '') + '</span>' +
        '<span class="bar" data-l="Kazanma oranı"><i style="width:' + (r * 100).toFixed(1) + '%"></i><b>' + esc(pct.format(r)) + '</b></span>' +
        '<span data-l="Ort. oran">' + (t.oran == null ? '–' : esc(nf2.format(num(t.oran)))) + '</span>' +
        '<span data-l="Net" class="' + cls(t.net) + '">' + esc(signed(t.net)) + ' ₵</span>' +
        '</div>';
    }).join('');
  }

  function chart(seri) {
    if (!seri || !seri.length) return '';
    var W = 320, H = 120, P = 6;
    var ys = seri.map(function (p) { return num(p[1]); });
    var min = Math.min(0, Math.min.apply(null, ys)), max = Math.max(0, Math.max.apply(null, ys));
    var span = max - min || 1;
    var x = function (i) { return seri.length === 1 ? W / 2 : P + i * (W - 2 * P) / (seri.length - 1); };
    var y = function (v) { return P + (max - v) * (H - 2 * P) / span; };
    var line = ys.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
    var area = line + ' L' + x(ys.length - 1).toFixed(1) + ' ' + y(0).toFixed(1) + ' L' + x(0).toFixed(1) + ' ' + y(0).toFixed(1) + ' Z';
    return '<svg class="om-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<line class="sifir" x1="0" x2="' + W + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '"/>' +
      '<path class="alan" d="' + area + '"/><path class="cizgi" d="' + line + '"/></svg>';
  }

  var tarih = function (s) { var d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); };

  function ornekler(d) {
    var box = document.getElementById('omGrid');
    if (!box) return;
    box.innerHTML = (d.ornek || []).map(function (m) {
      var seri = m.seri || [];
      var dip = seri.length ? seri.reduce(function (a, p) { return Math.min(a, num(p[1])); }, Infinity) : 0;
      return '<article class="om">' +
        '<header><h3>' + esc(m.ad) + '</h3><span>Başlangıç: ' + esc(tarih(m.baslangic)) + '</span></header>' +
        '<div class="om-net ' + cls(m.net) + '">' + esc(signed(m.net)) + ' ₵</div>' +
        chart(seri) +
        '<dl>' +
        '<div><dt>Tahmin</dt><dd>' + esc(nf.format(num(m.tahmin))) + '</dd></div>' +
        '<div><dt>Kazanan / kaybeden</dt><dd>' + esc(nf.format(num(m.kazanan))) + ' / ' + esc(nf.format(num(m.kaybeden))) + '</dd></div>' +
        '<div><dt>Kazanma oranı</dt><dd>' + esc(pct.format(rate(m.kazanan, m.kaybeden))) + '</dd></div>' +
        '<div><dt>Ortalama oran</dt><dd>' + (m.oran == null ? '–' : esc(nf2.format(num(m.oran)))) + '</dd></div>' +
        '<div><dt>Oynanan coin</dt><dd>' + esc(nf.format(Math.round(num(m.yatan)))) + '</dd></div>' +
        '<div><dt>En düşük birikimli</dt><dd>' + esc(signed(dip)) + '</dd></div>' +
        '</dl></article>';
    }).join('');
  }

  function sira(d) {
    var box = document.getElementById('siraRows');
    if (!box) return;
    var rows = ((d.siralama || {})[sel]) || [];
    box.innerHTML = rows.length ? rows.map(function (r) {
      return '<div class="sira-satir"><span class="no">' + esc(r.sira) + '</span>' +
        '<span data-l="Tahmin">' + esc(nf.format(num(r.tahmin))) + '</span>' +
        '<span data-l="Kazanan / kaybeden">' + esc(nf.format(num(r.kazanan))) + ' / ' + esc(nf.format(num(r.kaybeden))) + '</span>' +
        '<span data-l="Net" class="' + cls(r.net) + '">' + esc(signed(r.net)) + ' ₵</span>' +
        '<span data-l="Puan" class="puan">' + esc(nf2.format(num(r.puan))) + '</span></div>';
    }).join('') : '<p class="bos">Bu dönemde en az 10 tahmini sonuçlanan model henüz yok.</p>';
  }

  function guncel(d) {
    var el = document.getElementById('guncel');
    if (!el || !d.guncel) return;
    var t = new Date(d.guncel);
    var ilk = d.genel && d.genel.ilk ? 'İlk tahmin: ' + new Date(d.genel.ilk).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + '. ' : '';
    el.textContent = ilk + 'Son güncelleme: ' + t.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.';
  }

  function draw(d) {
    if (!d || !d.genel) return;
    data = d;
    kpis(d); turlar(d); ornekler(d); sira(d); guncel(d);
  }

  function tabs() {
    var bu = document.getElementById('tabBu'), ge = document.getElementById('tabGecen');
    if (!bu || !ge) return;
    var set = function (k) {
      sel = k;
      bu.setAttribute('aria-selected', String(k === 'bu_ay'));
      ge.setAttribute('aria-selected', String(k === 'gecen_ay'));
      if (data) sira(data);
    };
    bu.addEventListener('click', function () { set('bu_ay'); });
    ge.addEventListener('click', function () { set('gecen_ay'); });
  }

  function load() {
    var api = window.PISAGOL_API;
    if (!api || !window.fetch || document.hidden) return;
    fetch(api.url + '/rest/v1/rpc/pisagol_site_ozet', { method: 'POST', headers: { apikey: api.key, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) draw(d); })
      .catch(function () {});
  }

  // Pisagol nedir: satır ekranın ortasına gelince harfi yanar
  function akrostis() {
    var list = document.getElementById('akListe'), word = document.getElementById('akKelime');
    if (!list || !word || !window.IntersectionObserver) return;
    var rows = list.querySelectorAll('li'), letters = word.querySelectorAll('span');
    var show = function (n) {
      rows.forEach(function (r, i) { r.classList.toggle('on', i <= n); });
      letters.forEach(function (l, i) { l.classList.toggle('on', i <= n); l.classList.toggle('su', i === n); });
    };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var i = Number(e.target.getAttribute('data-i'));
        if (e.isIntersecting) show(i);
        else if (e.boundingClientRect.top > 0 && i === 0) show(-1);
      });
    }, { rootMargin: '-48% 0px -48% 0px' });
    rows.forEach(function (r) { io.observe(r); });
  }

  function start() {
    akrostis();
    tabs();
    draw(window.PISAGOL_OZET);
    load();
    setInterval(load, 600000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
