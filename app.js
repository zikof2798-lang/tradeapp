(function () {
  'use strict';
  var REST = 'https://data-api.binance.vision', WS = 'wss://stream.binance.com:9443', TD = 'https://api.twelvedata.com';
  var TFS = ['1m', '5m', '15m', '1h', '4h', '1d'];
  var TFSEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  var TDTF = { '1m': '1min', '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h', '1d': '1day' };
  var $ = function (id) { return document.getElementById(id); };
  var LW = window.LightweightCharts;

  var DEFAULTS = [
    { src: 'b', s: 'BTCUSDT', l: 'BTC/USDT', n: 'Bitcoin' },
    { src: 'b', s: 'ETHUSDT', l: 'ETH/USDT', n: 'Ethereum' },
    { src: 'b', s: 'PAXGUSDT', l: 'PAXG/USDT', n: 'Gold token' },
    { src: 'f', s: 'XAUUSD', l: 'XAU/USD', n: 'الذهب (Gold)' },
    { src: 'f', s: 'EURUSD', l: 'EUR/USD', n: 'Euro / US Dollar' },
    { src: 'f', s: 'GBPUSD', l: 'GBP/USD', n: 'Pound / US Dollar' },
    { src: 'f', s: 'USDJPY', l: 'USD/JPY', n: 'US Dollar / Yen' },
    { src: 'b', s: 'SOLUSDT', l: 'SOL/USDT', n: 'Solana' }
  ];
  var EXTRA_CRYPTO = ['BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'LINKUSDT', 'TRXUSDT', 'DOTUSDT', 'LTCUSDT', 'SHIBUSDT', 'TONUSDT', 'POLUSDT'];
  var EXTRA_FOREX = ['USDCAD', 'AUDUSD', 'USDCHF', 'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY', 'XAGUSD', 'USDMAD', 'EURMAD'];

  // ---------- helpers ----------
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function getKey() { try { return localStorage.getItem('td.key') || ''; } catch (e) { return ''; } }
  function setKey(k) { try { localStorage.setItem('td.key', k); } catch (e) {} }
  function tdSym(s) { return s.slice(0, 3) + '/' + s.slice(3); }
  function mk(m) { return m.src + ':' + m.s; }
  function fmt(p) {
    if (!isFinite(p)) return '--';
    var a = Math.abs(p);
    if (a >= 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (a >= 100) return p.toFixed(3);
    if (a >= 1) return p.toFixed(5);
    return Number(p.toPrecision(5)).toString();
  }
  function makeMarket(src, s) {
    if (src === 'f') return { src: 'f', s: s, l: tdSym(s), n: s.indexOf('XAU') === 0 ? 'الذهب (Gold)' : s.indexOf('XAG') === 0 ? 'الفضة (Silver)' : 'Forex' };
    var base = s.replace(/(USDT|USDC|FDUSD|BUSD)$/, '');
    return { src: 'b', s: s, l: base + '/' + s.slice(base.length), n: base };
  }

  var list = (function () {
    var v = lsGet('watchlist.web.v2', null);
    if (v && v.length) return v;
    var old = lsGet('watchlist.web.v1', null);
    if (old && old.length) {
      var m = old.map(function (x) { return { src: 'b', s: x.s, l: x.l, n: x.n }; });
      DEFAULTS.forEach(function (d) { if (d.src === 'f') m.push(d); });
      return m;
    }
    return DEFAULTS.slice();
  })();
  function saveList() { lsSet('watchlist.web.v2', list); }
  var ticks = {};

  // ---------- bottom sheet ----------
  function openSheet(html, onOpen) {
    $('sheet').innerHTML = html; $('bg').style.display = 'flex';
    if (onOpen) onOpen($('sheet'));
  }
  function closeSheet() { $('bg').style.display = 'none'; $('sheet').innerHTML = ''; }
  $('bg').addEventListener('click', function (e) { if (e.target === $('bg')) closeSheet(); });

  // ---------- watchlist ----------
  function render() {
    var el = $('list'); el.innerHTML = '';
    var hasF = list.some(function (m) { return m.src === 'f'; });
    $('banner').style.display = (hasF && !getKey()) ? 'block' : 'none';
    list.forEach(function (m) {
      var t = ticks[mk(m)], up = !t || t.c >= 0;
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div><div class="sym num"></div><div class="nm"></div></div><div><div class="pr num"></div><div class="ch num"></div></div>';
      row.querySelector('.sym').textContent = m.l;
      row.querySelector('.nm').textContent = m.n;
      row.querySelector('.pr').textContent = t ? fmt(t.p) : '...';
      var ch = row.querySelector('.ch'); ch.className = 'ch num ' + (up ? 'up' : 'dn');
      ch.textContent = t ? (t.c >= 0 ? '+' : '') + t.c.toFixed(2) + '%' : '';
      var timer = null, long = false;
      row.addEventListener('touchstart', function () {
        long = false; timer = setTimeout(function () { long = true; if (confirm('نحيد ' + m.l + ' ؟')) removeMarket(m); }, 600);
      }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) { row.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true }); });
      row.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      row.addEventListener('click', function () { if (!long) location.hash = 'c-' + m.src + '-' + m.s; });
      el.appendChild(row);
    });
  }
  var pending = false;
  function scheduleRender() { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; if (!cur.m) render(); }); } }
  function removeMarket(m) { list = list.filter(function (x) { return mk(x) !== mk(m); }); saveList(); render(); connectTickers(); pollForex(); }

  var tws = null, tretry = 0, tclosed = false;
  function connectTickers() {
    tclosed = true; if (tws) { try { tws.close(); } catch (e) {} tws = null; }
    var cs = list.filter(function (m) { return m.src === 'b'; });
    if (!cs.length) return;
    tclosed = false;
    var streams = cs.map(function (m) { return m.s.toLowerCase() + '@miniTicker'; }).join('/');
    var ws = tws = new WebSocket(WS + '/stream?streams=' + streams);
    ws.onopen = function () { tretry = 0; var l = $('live'); l.textContent = '● live'; l.style.color = 'var(--up)'; };
    ws.onmessage = function (m) {
      try {
        var d = JSON.parse(m.data).data, c = +d.c, o = +d.o;
        ticks['b:' + d.s] = { p: c, c: o ? (c - o) / o * 100 : 0 };
        scheduleRender();
      } catch (e) {}
    };
    ws.onclose = function () {
      var l = $('live'); l.textContent = '● ...'; l.style.color = 'var(--dn)';
      if (!tclosed && tws === ws) setTimeout(connectTickers, Math.min(10000, 1000 * ++tretry));
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }

  // forex prices by polling (Twelve Data)
  var fxTimer = null, fxMsg = '';
  function pollForex() {
    clearTimeout(fxTimer);
    var fs = list.filter(function (m) { return m.src === 'f'; });
    var key = getKey();
    if (!fs.length || !key || cur.m || document.hidden) { fxTimer = setTimeout(pollForex, 5000); return; }
    var url = TD + '/quote?symbol=' + fs.map(function (m) { return tdSym(m.s); }).join(',') + '&apikey=' + encodeURIComponent(key);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.status === 'error' && d.code) { fxMsg = 'Twelve Data: ' + (d.message || d.code); $('err').textContent = fxMsg; return; }
      $('err').textContent = '';
      var map = (d && d.symbol) ? (function () { var o = {}; o[d.symbol] = d; return o; })() : d;
      fs.forEach(function (m) {
        var q = map[tdSym(m.s)];
        if (q && q.close) ticks['f:' + m.s] = { p: +q.close, c: +q.percent_change || 0 };
        else if (q && q.status === 'error') $('err').textContent = tdSym(m.s) + ': ' + (q.message || 'error');
      });
      scheduleRender();
    }).catch(function () {}).then(function () { fxTimer = setTimeout(pollForex, 60000); });
  }

  // ---------- add market / settings sheets ----------
  $('addb').onclick = openAdd;
  $('setb').onclick = openSettings;
  $('bannerb').onclick = openSettings;

  function chipsHtml(arr, src) {
    return arr.map(function (s) {
      var has = list.some(function (m) { return m.src === src && m.s === s; });
      return '<button class="chip' + (has ? ' has' : '') + '" data-src="' + src + '" data-s="' + s + '">' + (src === 'f' ? tdSym(s) : s) + '</button>';
    }).join('');
  }
  function openAdd() {
    openSheet('<h2>زيد سوق</h2>' +
      '<div class="line"><input type="text" id="ns" placeholder="ADAUSDT  أو  EUR/USD" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="btn" id="nsb">زيد</button></div>' +
      '<div class="msg" id="nsm"></div>' +
      '<p>كريبتو</p><div class="chips">' + chipsHtml(EXTRA_CRYPTO, 'b') + '</div>' +
      '<p>فوريكس ومعادن (كيحتاج مفتاح Twelve Data)</p><div class="chips">' + chipsHtml(EXTRA_FOREX, 'f') + '</div>',
      function (sh) {
        var msg = sh.querySelector('#nsm');
        sh.querySelectorAll('.chip').forEach(function (c) {
          c.onclick = function () { if (!c.classList.contains('has')) { addMarket(makeMarket(c.dataset.src, c.dataset.s), msg, c); } };
        });
        function go() {
          var raw = sh.querySelector('#ns').value.toUpperCase().replace(/\s+/g, '');
          var s = raw.replace(/[^A-Z0-9]/g, ''); if (!s) return;
          var src = (raw.indexOf('/') > -1 && s.length === 6) || (s.length === 6 && !/(USDT|USDC|BTC|ETH|BNB)$/.test(s)) ? 'f' : 'b';
          addMarket(makeMarket(src, s), msg, null);
        }
        sh.querySelector('#nsb').onclick = go;
        sh.querySelector('#ns').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      });
  }
  function addMarket(m, msg, chip) {
    if (list.some(function (x) { return mk(x) === mk(m); })) { msg.style.color = 'var(--dn)'; msg.textContent = 'السوق كاين ديجا'; return; }
    msg.style.color = 'var(--sub)'; msg.textContent = '...';
    var p;
    if (m.src === 'f') {
      var key = getKey();
      if (!key) { msg.style.color = 'var(--dn)'; msg.textContent = 'خاصك أولاً تزيد مفتاح Twelve Data فالإعدادات ⚙'; return; }
      p = fetch(TD + '/price?symbol=' + tdSym(m.s) + '&apikey=' + encodeURIComponent(key)).then(function (r) { return r.json(); })
        .then(function (d) { if (!d.price) throw new Error(d.message || 'not found'); });
    } else {
      p = fetch(REST + '/api/v3/ticker/price?symbol=' + m.s).then(function (r) { return r.json(); })
        .then(function (d) { if (!d.price) throw new Error('not found'); });
    }
    p.then(function () {
      list.push(m); saveList(); render(); connectTickers(); pollForex();
      msg.style.color = 'var(--up)'; msg.textContent = 'تزاد ✓ ' + m.l;
      if (chip) chip.classList.add('has');
    }).catch(function (e) { msg.style.color = 'var(--dn)'; msg.textContent = 'ما نفعش: ' + (e && e.message ? e.message : 'error'); });
  }

  function openSettings() {
    openSheet('<h2>الإعدادات</h2>' +
      '<p>مفتاح Twelve Data (للفوريكس والذهب). كيتخزن غير فتيليفونك ومكيتصيفطش لحتى بلاصة غير لـ Twelve Data.</p>' +
      '<input type="password" id="kk" placeholder="API key" autocomplete="off" spellcheck="false">' +
      '<div class="line"><button class="btn" id="ks">حفظ</button><button class="btn g" id="kt">جرب</button><button class="btn g" id="kd">مسح</button></div>' +
      '<div class="msg" id="km"></div>' +
      '<p>باش تجيب مفتاح مجاني: سجل فـ twelvedata.com/register ثم Dashboard ثم API Keys. الخطة المجانية فيها حد 8 طلبات فالدقيقة و800 فالنهار.</p>',
      function (sh) {
        var inp = sh.querySelector('#kk'), msg = sh.querySelector('#km'); inp.value = getKey();
        sh.querySelector('#ks').onclick = function () { setKey(inp.value.trim()); msg.style.color = 'var(--up)'; msg.textContent = 'تحفظ ✓'; render(); pollForex(); };
        sh.querySelector('#kd').onclick = function () { setKey(''); inp.value = ''; msg.style.color = 'var(--sub)'; msg.textContent = 'تمسح'; render(); };
        sh.querySelector('#kt').onclick = function () {
          var k = inp.value.trim(); if (!k) { msg.style.color = 'var(--dn)'; msg.textContent = 'دخل المفتاح'; return; }
          msg.style.color = 'var(--sub)'; msg.textContent = '...';
          fetch(TD + '/price?symbol=EUR/USD&apikey=' + encodeURIComponent(k)).then(function (r) { return r.json(); }).then(function (d) {
            if (d.price) { msg.style.color = 'var(--up)'; msg.textContent = 'المفتاح خدام ✓ EUR/USD = ' + d.price; }
            else { msg.style.color = 'var(--dn)'; msg.textContent = d.message || 'المفتاح ما خداماش'; }
          }).catch(function () { msg.style.color = 'var(--dn)'; msg.textContent = 'مشكل فالاتصال'; });
        };
      });
  }

  // ---------- indicator math ----------
  function sma(vals, n) {
    var out = [], sum = 0;
    for (var i = 0; i < vals.length; i++) {
      sum += vals[i]; if (i >= n) sum -= vals[i - n];
      out.push(i >= n - 1 ? sum / n : null);
    }
    return out;
  }
  function ema(vals, n) {
    var out = [], k = 2 / (n + 1), prev = null, cnt = 0, acc = 0;
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i];
      if (v == null) { out.push(null); continue; }
      if (prev == null) {
        acc += v; cnt++;
        if (cnt === n) { prev = acc / n; out.push(prev); } else out.push(null);
      } else { prev = v * k + prev * (1 - k); out.push(prev); }
    }
    return out;
  }
  function rsi(closes, n) {
    var out = [null], g = 0, l = 0;
    for (var i = 1; i < closes.length; i++) {
      var d = closes[i] - closes[i - 1], up = d > 0 ? d : 0, dn = d < 0 ? -d : 0;
      if (i <= n) {
        g += up; l += dn;
        if (i === n) { g /= n; l /= n; out.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } else out.push(null);
      } else {
        g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n;
        out.push(l === 0 ? 100 : 100 - 100 / (1 + g / l));
      }
    }
    return out;
  }
  function macd(closes) {
    var e12 = ema(closes, 12), e26 = ema(closes, 26), line = [];
    for (var i = 0; i < closes.length; i++) line.push(e12[i] != null && e26[i] != null ? e12[i] - e26[i] : null);
    var sig = ema(line, 9), hist = [];
    for (i = 0; i < closes.length; i++) hist.push(line[i] != null && sig[i] != null ? line[i] - sig[i] : null);
    return { line: line, sig: sig, hist: hist };
  }
  function boll(closes, n, mult) {
    var m = sma(closes, n), up = [], lo = [];
    for (var i = 0; i < closes.length; i++) {
      if (m[i] == null) { up.push(null); lo.push(null); continue; }
      var s = 0; for (var j = i - n + 1; j <= i; j++) { var d = closes[j] - m[i]; s += d * d; }
      var sd = Math.sqrt(s / n); up.push(m[i] + mult * sd); lo.push(m[i] - mult * sd);
    }
    return { mid: m, up: up, lo: lo };
  }

  // ---------- chart state ----------
  var chart = null, candle = null, volS = null, ind = [], indFns = [];
  var cur = { m: null, tf: '1h' }, bars = [], hasVol = false, token = 0;
  var cfg = lsGet('ind.cfg.v1', { vol: true, sma: false, ema: false, bb: false, rsi: false, macd: false });
  var INDS = [['vol', 'الحجم Volume'], ['sma', 'MA 20'], ['ema', 'EMA 50'], ['bb', 'Bollinger Bands'], ['rsi', 'RSI (14)'], ['macd', 'MACD']];

  function buildTfs() {
    var box = $('tfs'); box.innerHTML = '';
    TFS.forEach(function (t) {
      var b = document.createElement('button'); b.className = 'tb' + (t === cur.tf ? ' on' : ''); b.textContent = t;
      b.onclick = function () { cur.tf = t; buildTfs(); loadChart(); };
      box.appendChild(b);
    });
  }
  var tool = null, TOOLS = [['tl', '╱ خط'], ['hl', '― أفقي'], ['rect', '▭ مستطيل'], ['fib', 'Fib فيبو']];
  function buildTools() {
    var box = $('tools'); box.innerHTML = '';
    TOOLS.forEach(function (t) {
      var b = document.createElement('button'); b.className = 'tb' + (tool === t[0] ? ' on' : ''); b.textContent = t[1];
      b.onclick = function () { setTool(tool === t[0] ? null : t[0]); };
      box.appendChild(b);
    });
    var sp = document.createElement('span'); sp.className = 'tb sep'; sp.textContent = '|'; box.appendChild(sp);
    [['↶ رجوع', undoDraw], ['🗑 مسح', clearDraw], ['ƒx مؤشرات', openInd]].forEach(function (x) {
      var b = document.createElement('button'); b.className = 'tb'; b.textContent = x[0]; b.onclick = x[1]; box.appendChild(b);
    });
  }
  function setTool(t) {
    tool = t; draft = null; dirty = true;
    $('ov').style.pointerEvents = t ? 'auto' : 'none';
    var hb = $('hintbar');
    hb.style.display = t ? 'block' : 'none';
    hb.textContent = t === 'hl' ? 'كليكي فالبلاصة اللي بغيتي فيها الخط' : t ? 'جر بصبعك من نقطة لنقطة باش ترسم' : '';
    buildTools(); fit();
  }
  function openInd() {
    var h = '<h2>المؤشرات</h2>';
    INDS.forEach(function (x) { h += '<div class="tg"><span>' + x[1] + '</span><button class="sw' + (cfg[x[0]] ? ' on' : '') + '" data-k="' + x[0] + '"></button></div>'; });
    openSheet(h, function (sh) {
      sh.querySelectorAll('.sw').forEach(function (b) {
        b.onclick = function () { var k = b.dataset.k; cfg[k] = !cfg[k]; lsSet('ind.cfg.v1', cfg); b.classList.toggle('on', cfg[k]); applyIndicators(); };
      });
    });
  }

  function ensureChart() {
    if (chart) return;
    var box = $('c');
    chart = LW.createChart(box, {
      layout: { background: { type: 'solid', color: '#0b0e14' }, textColor: '#aab2c5', panes: { separatorColor: '#222a38' } },
      grid: { vertLines: { color: '#151a24' }, horzLines: { color: '#151a24' } },
      rightPriceScale: { borderColor: '#222a38' },
      timeScale: { borderColor: '#222a38', timeVisible: true, secondsVisible: false, rightOffset: 6 },
      attributionLogo: false
    });
    candle = chart.addSeries(LW.CandlestickSeries, { upColor: '#26a69a', downColor: '#ef5350', borderVisible: false, wickUpColor: '#26a69a', wickDownColor: '#ef5350' }, 0);
    volS = chart.addSeries(LW.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false }, 0);
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    window.addEventListener('resize', fit);
  }
  function fit() {
    if (!chart) return;
    var b = $('c'), w = b.clientWidth, h = b.clientHeight;
    chart.applyOptions({ width: w, height: h });
    var ov = $('ov'), dpr = window.devicePixelRatio || 1;
    ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr);
    ov.style.width = w + 'px'; ov.style.height = h + 'px';
    dirty = true;
  }

  // ---------- indicators on chart ----------
  function clearInd() { ind.forEach(function (s) { try { chart.removeSeries(s); } catch (e) {} }); ind = []; indFns = []; }
  function addLine(color, pane, getter, extra) {
    var o = { color: color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    if (extra) for (var k in extra) o[k] = extra[k];
    var s = chart.addSeries(LW.LineSeries, o, pane); ind.push(s); indFns.push({ s: s, g: getter }); return s;
  }
  function toPts(vals, getter) {
    var out = [];
    for (var i = 0; i < bars.length; i++) { var v = getter(vals)[i]; if (v != null) out.push({ time: bars[i].time, value: v }); }
    return out;
  }
  function applyIndicators() {
    if (!chart) return;
    clearInd();
    volS.applyOptions({ visible: !!cfg.vol && hasVol });
    var pane = 1;
    if (cfg.sma) addLine('#f5a623', 0, function (c) { return sma(c.closes, 20); });
    if (cfg.ema) addLine('#e040fb', 0, function (c) { return ema(c.closes, 50); });
    if (cfg.bb) {
      addLine('#4fc3f7', 0, function (c) { return c.bb().up; }, { lineWidth: 1 });
      addLine('#4fc3f7', 0, function (c) { return c.bb().mid; }, { lineWidth: 1, lineStyle: 2 });
      addLine('#4fc3f7', 0, function (c) { return c.bb().lo; }, { lineWidth: 1 });
    }
    if (cfg.rsi) {
      var p = pane++;
      var rs = addLine('#b388ff', p, function (c) { return rsi(c.closes, 14); }, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
      rs.createPriceLine({ price: 70, color: '#555d70', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
      rs.createPriceLine({ price: 30, color: '#555d70', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
    }
    if (cfg.macd) {
      var q = pane++;
      var hs = chart.addSeries(LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, q);
      ind.push(hs); indFns.push({ s: hs, g: function (c) { return c.mc().hist; }, hist: true });
      addLine('#2962ff', q, function (c) { return c.mc().line; });
      addLine('#ff9800', q, function (c) { return c.mc().sig; });
    }
    try {
      var ps = chart.panes();
      if (ps.length > 1) { ps[0].setStretchFactor(3); for (var i = 1; i < ps.length; i++) ps[i].setStretchFactor(1); }
    } catch (e) {}
    refreshInd(true); dirty = true;
  }
  function refreshInd(full) {
    if (!indFns.length || !bars.length) return;
    var closes = bars.map(function (b) { return b.close; }), cache = {};
    var c = { closes: closes, bb: function () { return cache.bb || (cache.bb = boll(closes, 20, 2)); }, mc: function () { return cache.mc || (cache.mc = macd(closes)); } };
    indFns.forEach(function (f) {
      var vals = f.g(c), pts = [];
      var from = full ? 0 : Math.max(0, bars.length - 2);
      for (var i = from; i < bars.length; i++) {
        var v = vals[i]; if (v == null) continue;
        var pt = { time: bars[i].time, value: v };
        if (f.hist) pt.color = v >= 0 ? '#26a69a99' : '#ef535099';
        pts.push(pt);
      }
      if (full) f.s.setData(pts); else pts.forEach(function (p) { f.s.update(p); });
    });
  }

  // ---------- data ----------
  function setBars(arr) {
    bars = arr; hasVol = arr.some(function (b) { return b.volume > 0; });
    candle.setData(arr.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }));
    volS.setData(hasVol ? arr.map(volPt) : []);
    applyIndicators();
    var n = arr.length;
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 110), to: n + 6 });
    if (n) {
      var lp = arr[n - 1].close, pr = lp >= 1000 ? 2 : lp >= 100 ? 3 : lp >= 1 ? 5 : lp >= 0.01 ? 6 : 8;
      candle.applyOptions({ priceFormat: { type: 'price', precision: pr, minMove: Math.pow(10, -pr) } });
      $('big').textContent = fmt(lp);
    }
  }
  function volPt(b) { return { time: b.time, value: b.volume, color: b.close >= b.open ? '#26a69a55' : '#ef535055' }; }
  function applyBar(b) {
    var last = bars.length ? bars[bars.length - 1] : null;
    if (last && b.time === last.time) bars[bars.length - 1] = b;
    else if (!last || b.time > last.time) bars.push(b);
    else return;
    candle.update({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
    if (hasVol) volS.update(volPt(b));
    refreshInd(false);
    $('big').textContent = fmt(b.close); dirty = true;
  }

  var cws = null, cretry = 0, pollT = null;
  function stopLive() {
    token++; clearTimeout(pollT);
    if (cws) { cws._stop = true; try { cws.close(); } catch (e) {} cws = null; }
  }
  function status(t, c) { var s = $('st'); s.textContent = t; s.style.color = c || 'var(--sub)'; }

  function loadChart() {
    stopLive();
    var m = cur.m, tf = cur.tf, my = token; if (!m) return;
    status('...'); $('big').textContent = '...';
    drawings = lsGet(dkey(), []); draft = null; dirty = true;
    if (m.src === 'b') {
      fetch(REST + '/api/v3/klines?symbol=' + m.s + '&interval=' + tf + '&limit=500').then(function (r) { return r.json(); }).then(function (d) {
        if (my !== token) return;
        setBars(d.map(function (k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; }));
        connectKline(m, tf, my);
      }).catch(function () { status('خطأ فتحميل البيانات', 'var(--dn)'); });
    } else {
      var key = getKey();
      if (!key) { status('خاصك مفتاح Twelve Data (⚙ فالصفحة الرئيسية)', 'var(--dn)'); setBars([]); return; }
      tdSeries(m, tf, 500, key).then(function (arr) {
        if (my !== token) return;
        setBars(arr); status('● يتحدث كل 15 ثانية', 'var(--up)');
        (function loop() {
          pollT = setTimeout(function () {
            if (my !== token) return;
            tdSeries(m, tf, 2, key).then(function (a) { if (my === token) { a.forEach(applyBar); status('● يتحدث كل 15 ثانية', 'var(--up)'); } })
              .catch(function (e) { if (my === token) status(String(e.message || e), 'var(--dn)'); }).then(loop);
          }, 15000);
        })();
      }).catch(function (e) { if (my === token) status(String(e.message || e), 'var(--dn)'); });
    }
  }
  function tdSeries(m, tf, n, key) {
    var url = TD + '/time_series?symbol=' + tdSym(m.s) + '&interval=' + TDTF[tf] + '&outputsize=' + n + '&order=asc&timezone=UTC&apikey=' + encodeURIComponent(key);
    return fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.values) throw new Error(d.message || 'Twelve Data error');
      return d.values.map(function (v) {
        var dt = v.datetime.length === 10 ? v.datetime + 'T00:00:00Z' : v.datetime.replace(' ', 'T') + 'Z';
        return { time: Math.floor(Date.parse(dt) / 1000), open: +v.open, high: +v.high, low: +v.low, close: +v.close, volume: +(v.volume || 0) };
      });
    });
  }
  function connectKline(m, tf, my) {
    var ws = cws = new WebSocket(WS + '/ws/' + m.s.toLowerCase() + '@kline_' + tf);
    ws.onopen = function () { cretry = 0; status('● live', 'var(--up)'); };
    ws.onmessage = function (e) {
      var k = JSON.parse(e.data).k;
      applyBar({ time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v });
    };
    ws.onclose = function () {
      if (ws._stop) return;
      status('انقطع الاتصال... كنعاود', 'var(--dn)');
      setTimeout(function () { if (my === token) connectKline(m, tf, my); }, Math.min(10000, 1000 * ++cretry));
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }

  // ---------- drawings ----------
  var drawings = [], draft = null, dirty = true, lastSig = '', raf = 0;
  function dkey() { return 'draw.v1.' + mk(cur.m) + '.' + cur.tf; }
  function saveDraw() { lsSet(dkey(), drawings); }
  function undoDraw() { drawings.pop(); saveDraw(); dirty = true; }
  function clearDraw() { if (drawings.length && confirm('نمسح كاع الرسومات ديال هاد الشارت؟')) { drawings = []; saveDraw(); dirty = true; } }

  function step() { return TFSEC[cur.tf] || 3600; }
  function timeToIdx(t) {
    var n = bars.length; if (!n) return 0;
    if (t <= bars[0].time) return (t - bars[0].time) / step();
    if (t >= bars[n - 1].time) return n - 1 + (t - bars[n - 1].time) / step();
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (bars[mid].time <= t) lo = mid; else hi = mid; }
    return lo + (t - bars[lo].time) / (bars[lo + 1].time - bars[lo].time);
  }
  function idxToTime(i) {
    var n = bars.length; if (!n) return 0;
    if (i <= 0) return bars[0].time + i * step();
    if (i >= n - 1) return bars[n - 1].time + (i - (n - 1)) * step();
    var f = Math.floor(i);
    return bars[f].time + (i - f) * (bars[f + 1].time - bars[f].time);
  }
  function toXY(pt) {
    var x = chart.timeScale().logicalToCoordinate(timeToIdx(pt.t)), y = candle.priceToCoordinate(pt.p);
    return (x == null || y == null) ? null : { x: x, y: y };
  }
  function paneH() { try { return chart.panes()[0].getHeight(); } catch (e) { return $('c').clientHeight; } }

  function redraw() {
    var cv = $('ov'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    var W = chart.timeScale().width(), H = paneH();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    var all = drawings.concat(draft ? [draft] : []);
    all.forEach(function (d) { drawOne(ctx, d, W); });
    ctx.restore();
  }
  function dot(ctx, p, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.2832); ctx.fill(); }
  function drawOne(ctx, d, W) {
    ctx.lineWidth = 2; ctx.font = '11px sans-serif'; ctx.textBaseline = 'bottom';
    if (d.type === 'hl') {
      var y = candle.priceToCoordinate(d.p); if (y == null) return;
      ctx.strokeStyle = '#ffb300'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.fillStyle = '#ffb300'; ctx.fillText(fmt(d.p), 6, y - 3); return;
    }
    var a = toXY(d.a), b = toXY(d.b); if (!a || !b) return;
    if (d.type === 'tl') {
      ctx.strokeStyle = '#2962ff'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      dot(ctx, a, '#2962ff'); dot(ctx, b, '#2962ff');
    } else if (d.type === 'rect') {
      ctx.fillStyle = 'rgba(41,98,255,.15)'; ctx.strokeStyle = '#2962ff';
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    } else if (d.type === 'fib') {
      var L = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1], C = ['#8b93a7', '#f44336', '#ff9800', '#4caf50', '#26a69a', '#2196f3', '#8b93a7'];
      var x1 = Math.min(a.x, b.x);
      L.forEach(function (l, i) {
        var price = d.b.p - (d.b.p - d.a.p) * l, yy = candle.priceToCoordinate(price); if (yy == null) return;
        ctx.strokeStyle = C[i]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(W, yy); ctx.stroke();
        ctx.fillStyle = C[i]; ctx.fillText(l + '  ' + fmt(price), x1 + 6, yy - 3);
      });
      ctx.strokeStyle = 'rgba(139,147,167,.6)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      dot(ctx, a, '#8b93a7'); dot(ctx, b, '#8b93a7');
    }
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!chart || !cur.m) return;
    var r = chart.timeScale().getVisibleLogicalRange(), ref = bars.length ? bars[bars.length - 1].close : 1;
    var sig = [r ? r.from.toFixed(2) : 0, r ? r.to.toFixed(2) : 0, candle.priceToCoordinate(ref), candle.priceToCoordinate(ref * 1.01), $('c').clientWidth, $('c').clientHeight, drawings.length, paneH()].join('|');
    if (sig !== lastSig || dirty) { lastSig = sig; dirty = false; redraw(); }
  }
  function evPt(e) {
    var rc = $('ov').getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    var lg = chart.timeScale().coordinateToLogical(x), p = candle.coordinateToPrice(y);
    if (lg == null || p == null || y > paneH()) return null;
    return { t: idxToTime(lg), p: p, x: x, y: y };
  }
  (function bindOverlay() {
    var ov = $('ov');
    ov.addEventListener('pointerdown', function (e) {
      if (!tool || !bars.length) return; e.preventDefault();
      var p = evPt(e); if (!p) return;
      if (tool === 'hl') { drawings.push({ type: 'hl', p: p.p }); saveDraw(); setTool(null); return; }
      draft = { type: tool, a: { t: p.t, p: p.p }, b: { t: p.t, p: p.p }, sx: p.x, sy: p.y };
      try { ov.setPointerCapture(e.pointerId); } catch (x) {}
      dirty = true;
    });
    ov.addEventListener('pointermove', function (e) {
      if (!draft) return; e.preventDefault();
      var p = evPt(e); if (!p) return; draft.b = { t: p.t, p: p.p }; draft.ex = p.x; draft.ey = p.y; dirty = true;
    });
    function end() {
      if (!draft) return;
      var moved = Math.hypot((draft.ex || draft.sx) - draft.sx, (draft.ey || draft.sy) - draft.sy) > 8;
      if (moved) { drawings.push({ type: draft.type, a: draft.a, b: draft.b }); saveDraw(); }
      draft = null; setTool(null);
    }
    ov.addEventListener('pointerup', end);
    ov.addEventListener('pointercancel', end);
  })();

  // ---------- routing (#c-b-BTCUSDT / #c-f-EURUSD) ----------
  function route() {
    var h = location.hash.replace('#', ''), m = /^c-([bf])-([A-Z0-9]+)$/.exec(h);
    closeSheet();
    if (m) {
      var item = list.filter(function (x) { return x.src === m[1] && x.s === m[2]; })[0] || makeMarket(m[1], m[2]);
      $('listv').style.display = 'none'; $('chartv').style.display = 'flex';
      $('ttl').textContent = item.l;
      ensureChart(); cur.m = item; setTool(null); buildTfs(); buildTools(); fit();
      cancelAnimationFrame(raf); frame(); loadChart();
    } else {
      stopLive(); cur.m = null; cancelAnimationFrame(raf);
      $('chartv').style.display = 'none'; $('listv').style.display = 'flex';
      render(); connectTickers(); pollForex();
    }
  }
  $('back').onclick = function () { if (history.length > 1) history.back(); else location.hash = ''; };
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !cur.m) { connectTickers(); pollForex(); } });

  route();
})();
