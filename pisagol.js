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
        '<div><dt>Kazanma oranı</dt><dd>' + esc(pct.format(rate(m.kazanan, m.kaybeden))) + '</dd></div>' +
        '<div><dt>Ortalama oran</dt><dd>' + (m.oran == null ? '–' : esc(nf2.format(num(m.oran)))) + '</dd></div>' +
        '<div><dt>En düşük birikimli</dt><dd>' + esc(signed(dip)) + '</dd></div>' +
        '</dl></article>';
    }).join('');
  }

  var secili = { bu_ay: 1, gecen_ay: 1 };
  var DONEM = { bu_ay: 'Bu ay', gecen_ay: 'Geçen ay' };

  function turSatir(t) {
    var r = rate(t.kazanan, t.kaybeden);
    return '<div class="tur">' +
      '<span class="tur-ad">' + esc(TUR[t.tur] || t.tur) + '</span>' +
      '<span data-l="Tahmin">' + esc(nf.format(num(t.tahmin))) + (num(t.iade) ? '<small>' + esc(nf.format(num(t.iade))) + ' iade</small>' : '') + '</span>' +
      '<span class="bar" data-l="Kazanma oranı"><i style="width:' + (r * 100).toFixed(1) + '%"></i><b>' + esc(pct.format(r)) + '</b></span>' +
      '<span data-l="Ort. oran">' + (t.oran == null ? '–' : esc(nf2.format(num(t.oran)))) + '</span>' +
      '<span data-l="Net" class="' + cls(t.net) + '">' + esc(signed(t.net)) + ' ₵</span></div>';
  }

  function detay(m) {
    var box = document.getElementById('modelDetay');
    if (!box) return;
    if (!m) { box.innerHTML = ''; return; }
    var seri = m.seri || [];
    var dip = seri.length ? seri.reduce(function (a, p) { return Math.min(a, num(p[1])); }, Infinity) : 0;
    box.innerHTML =
      '<header><div><span class="i10-no">' + esc(m.sira) + '</span><h3>' + esc(m.sira) + '. model</h3><small>' + esc(DONEM[sel]) + '</small></div>' +
      '<div class="i10-puan"><b>' + esc(nf2.format(num(m.puan))) + '</b><small>puan</small></div></header>' +
      '<div class="i10-kpi">' +
      '<div><b>' + esc(nf.format(num(m.tahmin))) + '</b><span>tahmin' + (num(m.iade) ? ' · ' + esc(nf.format(num(m.iade))) + ' iade' : '') + '</span></div>' +
      '<div><b>' + esc(pct.format(rate(m.kazanan, m.kaybeden))) + '</b><span>kazanma oranı · ' + esc(nf.format(num(m.kazanan))) + ' / ' + esc(nf.format(num(m.kaybeden))) + '</span></div>' +
      '<div><b>' + (m.oran == null ? '–' : esc(nf2.format(num(m.oran)))) + '</b><span>ortalama oran</span></div>' +
      '<div><b class="' + cls(m.net) + '">' + esc(signed(m.net)) + ' ₵</b><span>net coin</span></div>' +
      '</div>' +
      (seri.length > 1 ? '<div class="i10-grafik"><div class="i10-grafik-ust"><span>Birikimli net, gün gün</span><span>En düşük: ' + esc(signed(dip)) + ' ₵</span></div>' + chart(seri) + '</div>' : '') +
      '<div class="turlar i10-tur"><div class="tur-baslik"><span>Tahmin türü</span><span>Tahmin</span><span>Kazanma oranı</span><span>Ort. oran</span><span>Net</span></div>' +
      (m.turler || []).map(turSatir).join('') + '</div>';
  }

  function sira(d) {
    var box = document.getElementById('siraRows');
    if (!box) return;
    var allr = ((d.siralama || {})[sel]) || [];
    if (!allr.length) { box.innerHTML = '<p class="bos">Bu dönemde en az 10 tahmini sonuçlanan model henüz yok.</p>'; detay(null); return; }
    if (!allr.some(function (r) { return num(r.sira) === secili[sel]; })) secili[sel] = num(allr[0].sira);
    box.innerHTML = allr.map(function (r) {
      var on = num(r.sira) === secili[sel];
      return '<button type="button" role="tab" class="i10-satir" data-sira="' + esc(r.sira) + '" aria-selected="' + on + '">' +
        '<span class="no">' + esc(r.sira) + '</span>' +
        '<span class="ad">' + esc(r.sira) + '. model<small>' + esc(nf.format(num(r.tahmin))) + ' tahmin · ' + esc(pct.format(rate(r.kazanan, r.kaybeden))) + '</small></span>' +
        '<span class="sag"><b>' + esc(nf2.format(num(r.puan))) + '</b><small class="' + cls(r.net) + '">' + esc(signed(r.net)) + ' ₵</small></span></button>';
    }).join('');
    detay(allr.filter(function (r) { return num(r.sira) === secili[sel]; })[0]);
    var on = box.querySelector('[aria-selected="true"]');
    if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, on.offsetLeft - 8);
  }

  function siraTik() {
    var box = document.getElementById('siraRows');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.i10-satir');
      if (!b || !data) return;
      secili[sel] = num(b.getAttribute('data-sira'));
      sira(data);
      if (window.matchMedia('(max-width:900px)').matches) {
        var d = document.getElementById('modelDetay');
        if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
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
    kpis(d); ornekler(d); sira(d); guncel(d);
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


  // Örnek maç kartı: birkaç tahmin türünü sırayla oynatır (tüm metinler sabit, kullanıcı verisi yok)
  var ORNEKLER = [
    { ad: 'İY 0,5 Üst', etiket: 'Örnek maç · İlk yarı', son: 45, skor: '0 – 0',
      cip: ['Skor 0-0', 'Oran 1,80–2,50', 'Beklenti ≥ 1,20', '~Dakika serbest'],
      olay: [
        { dk: null, z: 'Maçtan önce', b: 'Analiz hazır', a: 'İlk yarı gol beklentisi 1,34; eşik 1,20 geçildi' },
        { dk: 14, t: 'bek', b: 'Bekliyor', a: 'Skor 0-0 ama oran 1,62, aralığın altında' },
        { dk: 27, t: 'ac', b: 'Tahmin açıldı', a: 'Skor 0-0, oran 1,92: koşullar oluştu' },
        { dk: 38, t: 'kaz', skor: '1 – 0', b: 'Gol', r: 'k', a: 'Sonuç modelin geçmişine yazıldı' }
      ] },
    { ad: 'MS 1,5 Üst', etiket: 'Örnek maç · Maç sonu', son: 90, skor: '0 – 0',
      cip: ['Toplam gol 1', 'Oran 1,70–2,40', 'Beklenti ≥ 2,40', '~Dakika serbest'],
      olay: [
        { dk: null, z: 'Maçtan önce', b: 'Analiz hazır', a: 'Maç sonu gol beklentisi 2,85; eşik 2,40 geçildi' },
        { dk: 22, t: 'gol', skor: '1 – 0', b: 'Gol, bekliyor', a: 'Toplam gol 1 ama oran 1,45, aralığın altında' },
        { dk: 51, t: 'ac', b: 'Tahmin açıldı', a: 'Skor 1-0, oran 1,78: koşullar oluştu' },
        { dk: 67, t: 'kaz', skor: '1 – 1', b: 'Gol', r: 'k', a: 'Sonuç modelin geçmişine yazıldı' }
      ] },
    { ad: 'İY 2,5 Üst', etiket: 'Örnek maç · İlk yarı', son: 45, skor: '0 – 0', pencere: [5, 25],
      cip: ['Toplam gol 2', 'Oran 1,90–2,60', 'Beklenti ≥ 1,40', "Dakika 5'–25'"],
      olay: [
        { dk: null, z: 'Maçtan önce', b: 'Analiz hazır', a: 'İlk yarı gol beklentisi 1,52; eşik 1,40 geçildi' },
        { dk: 9, t: 'gol', skor: '1 – 0', b: 'Gol, bekliyor', a: 'Toplam gol 1; kural 2 gol istiyor' },
        { dk: 18, t: 'ac', skor: '2 – 0', b: 'Gol, tahmin açıldı', a: 'Skor 2-0, oran 2,05, dakika aralıkta: koşullar oluştu' },
        { dk: 31, t: 'kaz', skor: '2 – 1', b: 'Gol', r: 'k', a: 'Sonuç modelin geçmişine yazıldı' }
      ] },
    { ad: 'MS 2,5 Üst', etiket: 'Örnek maç · Maç sonu', son: 90, skor: '0 – 0',
      cip: ['Toplam gol 2', 'Oran 1,60–2,20', 'Beklenti ≥ 2,60', '~Dakika serbest'],
      olay: [
        { dk: null, z: 'Maçtan önce', b: 'Analiz hazır', a: 'Maç sonu gol beklentisi 3,05; eşik 2,60 geçildi' },
        { dk: 33, t: 'gol', skor: '1 – 0', b: 'Gol, bekliyor', a: 'Toplam gol 1; kural 2 gol istiyor' },
        { dk: 58, t: 'ac', skor: '1 – 1', b: 'Gol, tahmin açıldı', a: 'Skor 1-1, oran 1,85: koşullar oluştu' },
        { dk: 74, t: 'kaz', skor: '2 – 1', b: 'Gol', r: 'k', a: 'Sonuç modelin geçmişine yazıldı' }
      ] }
  ];

  function canli() {
    var kok = document.getElementById('canli');
    if (!kok) return;
    var azHareket = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var q = function (sel) { return kok.querySelector(sel); };
    var sekme = q('.cn-sekme'), skor = q('.cn-skor b'), ray = q('.cn-ray'), ilerle = q('.cn-ilerle'), liste = q('.cn-adim');
    var zaman = [], sira = 0, gorunur = false, elle = false, sonraki = null;

    ORNEKLER.forEach(function (o, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = o.ad;
      b.addEventListener('click', function () { elle = true; oynat(i); });
      sekme.appendChild(b);
    });

    function temizle() { zaman.forEach(clearTimeout); zaman = []; clearTimeout(sonraki); }
    function sonra(ms, f) { zaman.push(setTimeout(f, azHareket ? 0 : ms)); }

    function oynat(i) {
      temizle();
      sira = i;
      var o = ORNEKLER[i];
      Array.prototype.forEach.call(sekme.children, function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
      q('.cn-etiket').textContent = o.etiket;
      q('.cn-kural b').textContent = o.ad;
      var cip = q('.cn-kural .ui-cip'); cip.textContent = '';
      o.cip.forEach(function (c) {
        var sp = document.createElement('span');
        if (c.charAt(0) === '~') { sp.className = 'serbest'; c = c.slice(1); }
        sp.textContent = c; cip.appendChild(sp);
      });
      skor.textContent = o.skor; skor.classList.remove('gol');
      q('.cn-eksen span:nth-child(2)').textContent = o.son + "'";
      Array.prototype.slice.call(ray.querySelectorAll('.cn-olay,.cn-pencere')).forEach(function (e) { e.remove(); });
      if (o.pencere) {
        var p = document.createElement('div'); p.className = 'cn-pencere';
        p.style.left = (o.pencere[0] / o.son * 100) + '%';
        p.style.width = ((o.pencere[1] - o.pencere[0]) / o.son * 100) + '%';
        ray.insertBefore(p, ilerle);
      }
      ilerle.style.transition = 'none'; ilerle.style.width = '0';
      void ilerle.offsetWidth;
      liste.textContent = '';
      var SURE = 5200, BAS = 600;
      var sonDk = o.olay[o.olay.length - 1].dk;
      ilerle.style.transition = 'width ' + (SURE / 1000) + 's linear';
      sonra(BAS, function () { ilerle.style.width = (sonDk / o.son * 100) + '%'; });
      o.olay.forEach(function (e, k) {
        var li = document.createElement('li');
        li.className = 't-' + (e.t || 'on');
        var z = document.createElement('span'); z.textContent = e.dk == null ? e.z : e.dk + "'";
        var b = document.createElement('b'); b.textContent = e.b;
        if (e.r) { var r = document.createElement('em'); r.className = 'rozet ' + e.r; r.textContent = e.r === 'k' ? 'Kazandı' : 'Kaybetti'; b.appendChild(r); }
        var a = document.createElement('em'); a.textContent = e.a;
        li.appendChild(z); li.appendChild(b); li.appendChild(a);
        liste.appendChild(li);
        var nokta = null;
        if (e.dk != null) {
          nokta = document.createElement('span');
          nokta.className = 'cn-olay t-' + e.t;
          nokta.style.left = (e.dk / o.son * 100) + '%';
          ray.appendChild(nokta);
        }
        var an = e.dk == null ? 200 : BAS + SURE * e.dk / sonDk;
        sonra(an, function () {
          li.classList.add('on');
          if (nokta) nokta.classList.add('on');
          if (e.skor) { skor.textContent = e.skor; skor.classList.add('gol'); }
        });
      });
      if (!azHareket) sonraki = setTimeout(function () { sonraki = null; if (gorunur && !elle) oynat((sira + 1) % ORNEKLER.length); }, BAS + SURE + 3500);
    }

    oynat(0);
    if ('IntersectionObserver' in window) {
      var ilk = true;
      new IntersectionObserver(function (g) {
        gorunur = g[0].isIntersecting;
        if (gorunur && ilk) { ilk = false; oynat(0); }
        else if (gorunur && !elle && !sonraki) oynat(sira);
      }, { threshold: 0.35 }).observe(kok);
    } else gorunur = true;
  }

  function start() {
    siraTik();
    akrostis();
    canli();
    tabs();
    draw(window.PISAGOL_OZET);
    load();
    setInterval(load, 600000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
