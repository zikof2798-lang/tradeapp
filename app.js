(function () {
  var REST = 'https://data-api.binance.vision', WS = 'wss://stream.binance.com:9443';
  var DEFAULTS = [
    { s: 'BTCUSDT', l: 'BTC/USDT', n: 'Bitcoin' },
    { s: 'ETHUSDT', l: 'ETH/USDT', n: 'Ethereum' },
    { s: 'PAXGUSDT', l: 'الذهب (PAXG)', n: 'Gold token' },
    { s: 'SOLUSDT', l: 'SOL/USDT', n: 'Solana' },
    { s: 'BNBUSDT', l: 'BNB/USDT', n: 'BNB' },
    { s: 'XRPUSDT', l: 'XRP/USDT', n: 'XRP' }
  ];
  var TFS = ['1m', '5m', '15m', '1h', '4h', '1d'];
  var KEY = 'watchlist.web.v1';
  var $ = function (id) { return document.getElementById(id); };
  var list = load();
  var ticks = {};

  function load() { try { var v = JSON.parse(localStorage.getItem(KEY)); if (v && v.length) return v; } catch (e) {} return DEFAULTS.slice(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function fmt(p) {
    if (!isFinite(p)) return '--';
    if (p >= 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p >= 1) return p.toFixed(4);
    return Number(p.toPrecision(5)).toString();
  }

  // ---------- watchlist ----------
  function render() {
    var el = $('list'); el.innerHTML = '';
    list.forEach(function (m) {
      var t = ticks[m.s], up = !t || t.c >= 0;
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div><div class="sym num"></div><div class="nm num"></div></div>' +
        '<div><div class="pr num"></div><div class="ch num"></div></div>';
      row.querySelector('.sym').textContent = m.l;
      row.querySelector('.nm').textContent = m.n;
      row.querySelector('.pr').textContent = t ? fmt(t.p) : '...';
      var ch = row.querySelector('.ch'); ch.className = 'ch num ' + (up ? 'up' : 'dn');
      ch.textContent = t ? (t.c >= 0 ? '+' : '') + t.c.toFixed(2) + '%' : '';
      var timer = null, long = false;
      row.addEventListener('touchstart', function () { long = false; timer = setTimeout(function () { long = true; if (confirm('نحيد ' + m.l + ' ؟')) remove(m.s); }, 600); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) { row.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true }); });
      row.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      row.addEventListener('click', function () { if (!long) location.hash = 'c-' + m.s; });
      el.appendChild(row);
    });
  }
  function remove(s) { list = list.filter(function (m) { return m.s !== s; }); save(); render(); connectTickers(); }

  $('addbtn').onclick = addSym;
  $('newsym').addEventListener('keydown', function (e) { if (e.key === 'Enter') addSym(); });
  function addSym() {
    var s = $('newsym').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    var err = $('err'); err.textContent = '';
    if (!s) return;
    if (list.some(function (m) { return m.s === s; })) { err.textContent = 'السوق كاين ديجا'; return; }
    fetch(REST + '/api/v3/ticker/price?symbol=' + s).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.price) { err.textContent = 'ما لقيتش هاد الرمز (مثال: ADAUSDT)'; return; }
      var base = s.replace(/(USDT|USDC|BUSD|FDUSD)$/, '');
      list.push({ s: s, l: base + '/' + (s.slice(base.length) || ''), n: s });
      save(); $('newsym').value = ''; render(); connectTickers();
    }).catch(function () { err.textContent = 'مشكل فالاتصال'; });
  }

  var tws = null, tretry = 0, tclosed = false;
  function connectTickers() {
    tclosed = true; if (tws) { try { tws.close(); } catch (e) {} }
    if (!list.length) return;
    tclosed = false;
    var streams = list.map(function (m) { return m.s.toLowerCase() + '@miniTicker'; }).join('/');
    var ws = tws = new WebSocket(WS + '/stream?streams=' + streams);
    ws.onopen = function () { tretry = 0; var l = $('live'); l.textContent = '● live'; l.style.color = 'var(--up)'; };
    ws.onmessage = function (m) {
      try {
        var d = JSON.parse(m.data).data, c = +d.c, o = +d.o;
        ticks[d.s] = { p: c, c: o ? (c - o) / o * 100 : 0 };
        if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; render(); }); }
      } catch (e) {}
    };
    ws.onclose = function () {
      var l = $('live'); l.textContent = '● ...'; l.style.color = 'var(--dn)';
      if (!tclosed && tws === ws) setTimeout(connectTickers, Math.min(10000, 1000 * ++tretry));
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }
  var pending = false;

  // ---------- chart ----------
  var chart = null, series = null, vol = null, cws = null, cur = { s: null, tf: '1h' }, cretry = 0;
  function buildTfs() {
    var box = $('tfs'); box.innerHTML = '';
    TFS.forEach(function (t) {
      var b = document.createElement('button'); b.textContent = t; if (t === cur.tf) b.className = 'on';
      b.onclick = function () { cur.tf = t; buildTfs(); loadChart(); };
      box.appendChild(b);
    });
  }
  function ensureChart() {
    if (chart) return;
    var box = $('c');
    chart = LightweightCharts.createChart(box, {
      layout: { background: { color: '#0b0e14' }, textColor: '#aab2c5' },
      grid: { vertLines: { color: '#151a24' }, horzLines: { color: '#151a24' } },
      rightPriceScale: { borderColor: '#222a38' },
      timeScale: { borderColor: '#222a38', timeVisible: true, secondsVisible: false },
      width: box.clientWidth, height: box.clientHeight
    });
    series = chart.addCandlestickSeries({ upColor: '#26a69a', downColor: '#ef5350', borderVisible: false, wickUpColor: '#26a69a', wickDownColor: '#ef5350' });
    vol = chart.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'vol' });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    window.addEventListener('resize', fit);
  }
  function fit() { if (chart) { var b = $('c'); chart.applyOptions({ width: b.clientWidth, height: b.clientHeight }); } }
  function bar(k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4] }; }
  function vbar(t, o, c, v) { return { time: t, value: +v, color: (+c >= +o) ? '#26a69a55' : '#ef535055' }; }

  function loadChart() {
    stopChartWs();
    var s = cur.s, tf = cur.tf, st = $('st');
    st.textContent = '...'; $('big').textContent = '...';
    fetch(REST + '/api/v3/klines?symbol=' + s + '&interval=' + tf + '&limit=500').then(function (r) { return r.json(); }).then(function (d) {
      if (cur.s !== s || cur.tf !== tf) return;
      series.setData(d.map(bar));
      vol.setData(d.map(function (k) { return vbar(Math.floor(k[0] / 1000), k[1], k[4], k[5]); }));
      chart.timeScale().fitContent();
      $('big').textContent = fmt(+d[d.length - 1][4]);
      connectChartWs(s, tf);
    }).catch(function () { st.textContent = 'خطأ فتحميل البيانات'; });
  }
  function stopChartWs() { if (cws) { cws._stop = true; try { cws.close(); } catch (e) {} cws = null; } }
  function connectChartWs(s, tf) {
    var ws = cws = new WebSocket(WS + '/ws/' + s.toLowerCase() + '@kline_' + tf), st = $('st');
    ws.onopen = function () { cretry = 0; st.textContent = '● live'; st.style.color = 'var(--up)'; };
    ws.onmessage = function (m) {
      var k = JSON.parse(m.data).k, t = Math.floor(k.t / 1000);
      series.update({ time: t, open: +k.o, high: +k.h, low: +k.l, close: +k.c });
      vol.update(vbar(t, k.o, k.c, k.v));
      $('big').textContent = fmt(+k.c);
    };
    ws.onclose = function () {
      if (ws._stop) return;
      st.textContent = 'انقطع الاتصال... كنعاود'; st.style.color = 'var(--dn)';
      setTimeout(function () { if (cws === ws && cur.s === s && cur.tf === tf) connectChartWs(s, tf); }, Math.min(10000, 1000 * ++cretry));
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }

  // ---------- routing (#c-SYMBOL = chart) ----------
  function route() {
    var h = location.hash.replace('#', ''), m = /^c-([A-Z0-9]+)$/.exec(h);
    if (m) {
      var item = list.filter(function (x) { return x.s === m[1]; })[0] || { s: m[1], l: m[1], n: m[1] };
      $('listv').style.display = 'none'; $('chartv').style.display = 'flex';
      $('ttl').textContent = item.l;
      ensureChart(); cur.s = item.s; buildTfs(); fit(); loadChart();
    } else {
      stopChartWs(); cur.s = null;
      $('chartv').style.display = 'none'; $('listv').style.display = 'flex';
      render();
    }
  }
  $('back').onclick = function () { if (history.length > 1) history.back(); else location.hash = ''; };
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !cur.s) connectTickers(); });

  render(); connectTickers(); route();
})();
