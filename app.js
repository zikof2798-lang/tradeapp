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
    { src: 'f', s: 'XAUUSD', l: 'XAU/USD', n: 'Gold' },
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
    if (src === 'f') return { src: 'f', s: s, l: tdSym(s), n: s.indexOf('XAU') === 0 ? 'Gold' : s.indexOf('XAG') === 0 ? 'Silver' : 'Forex' };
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
  var view = 'watch';

  // ---------- i18n ----------
  var LANGS = [['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'], ['de', 'Deutsch'], ['pt', 'Português'], ['it', 'Italiano'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['zh', '中文'], ['hi', 'हिन्दी'], ['id', 'Bahasa Indonesia']];
  var T = {
    ar: { title: 'الأسواق', hint: 'اضغط مطولاً على سوق باش تحيدو', bannerA: 'باش تبان أسعار الفوريكس والذهب خاصك مفتاح Twelve Data مجاني.', bannerB: 'زيدو دابا', rm: 'نحيد {n} ؟', back: '‹ رجوع', tl: '╱ خط', hl: '― أفقي', rect: '▭ مستطيل', fib: 'Fib فيبو', undo: '↶ رجوع', clr: '🗑 مسح', indb: 'ƒx مؤشرات', clrQ: 'نمسح كاع الرسومات ديال هاد الشارت؟', hintH: 'كليكي فالبلاصة اللي بغيتي فيها الخط', hintD: 'جر بصبعك من نقطة لنقطة باش ترسم', indT: 'المؤشرات', vol: 'الحجم Volume', addT: 'زيد سوق', addPh: 'ADAUSDT  أو  EUR/USD', addB: 'زيد', crypto: 'كريبتو', fxT: 'فوريكس ومعادن (كيحتاج مفتاح Twelve Data)', exists: 'السوق كاين ديجا', needKey: 'خاصك أولاً تزيد مفتاح Twelve Data فالإعدادات ⚙', added: 'تزاد ✓', failed: 'ما نفعش: ', setT: 'الإعدادات', keyD: 'مفتاح Twelve Data (للفوريكس والذهب). كيتخزن غير فتيليفونك ومكيتصيفطش لحتى بلاصة غير لـ Twelve Data.', save: 'حفظ', test: 'جرب', del: 'مسح', saved: 'تحفظ ✓', deleted: 'تمسح', enterKey: 'دخل المفتاح', keyOk: 'المفتاح خدام ✓', keyBad: 'المفتاح ما خداماش', connErr: 'مشكل فالاتصال', keyHow: 'باش تجيب مفتاح مجاني: سجل فـ twelvedata.com/register ثم Dashboard ثم API Keys. الخطة المجانية فيها حد 8 طلبات فالدقيقة و800 فالنهار.', upd: '● يتحدث كل 15 ثانية', needKeyChart: 'خاصك مفتاح Twelve Data (⚙ فالصفحة الرئيسية)', recon: 'انقطع الاتصال... كنعاود', loadErr: 'خطأ فتحميل البيانات', langT: 'اللغة', gold: 'الذهب (Gold)', silver: 'الفضة (Silver)' },
    en: { title: 'Markets', hint: 'Long-press a market to remove it', bannerA: 'To see forex and gold prices you need a free Twelve Data key.', bannerB: 'Add it now', rm: 'Remove {n}?', back: '‹ Back', tl: '╱ Line', hl: '― Horizontal', rect: '▭ Box', fib: 'Fib', undo: '↶ Undo', clr: '🗑 Clear', indb: 'ƒx Indicators', clrQ: 'Delete all drawings on this chart?', hintH: 'Tap where you want the line', hintD: 'Drag your finger from one point to another to draw', indT: 'Indicators', vol: 'Volume', addT: 'Add market', addPh: 'ADAUSDT  or  EUR/USD', addB: 'Add', crypto: 'Crypto', fxT: 'Forex & metals (needs a Twelve Data key)', exists: 'Already in the list', needKey: 'First add your Twelve Data key in settings ⚙', added: 'Added ✓', failed: 'Failed: ', setT: 'Settings', keyD: 'Twelve Data key (for forex and gold). It is stored only on your phone and sent only to Twelve Data.', save: 'Save', test: 'Test', del: 'Clear', saved: 'Saved ✓', deleted: 'Cleared', enterKey: 'Enter the key', keyOk: 'Key works ✓', keyBad: 'Key does not work', connErr: 'Connection problem', keyHow: 'To get a free key: sign up at twelvedata.com/register, then Dashboard → API Keys. The free plan allows 8 requests per minute and 800 per day.', upd: '● updates every 15 s', needKeyChart: 'A Twelve Data key is required (⚙ on the home screen)', recon: 'Disconnected... reconnecting', loadErr: 'Failed to load data', langT: 'Language', gold: 'Gold', silver: 'Silver' },
    fr: { title: 'Marchés', hint: 'Appuyez longuement sur un marché pour le retirer', bannerA: 'Pour voir les prix du forex et de l’or, il faut une clé Twelve Data gratuite.', bannerB: 'L’ajouter', rm: 'Retirer {n} ?', back: '‹ Retour', tl: '╱ Ligne', hl: '― Horizontale', rect: '▭ Rectangle', fib: 'Fib', undo: '↶ Annuler', clr: '🗑 Effacer', indb: 'ƒx Indicateurs', clrQ: 'Supprimer tous les dessins de ce graphique ?', hintH: 'Touchez où vous voulez la ligne', hintD: 'Faites glisser le doigt d’un point à un autre pour dessiner', indT: 'Indicateurs', vol: 'Volume', addT: 'Ajouter un marché', addPh: 'ADAUSDT  ou  EUR/USD', addB: 'Ajouter', crypto: 'Crypto', fxT: 'Forex et métaux (clé Twelve Data requise)', exists: 'Déjà dans la liste', needKey: 'Ajoutez d’abord votre clé Twelve Data dans les réglages ⚙', added: 'Ajouté ✓', failed: 'Échec : ', setT: 'Réglages', keyD: 'Clé Twelve Data (forex et or). Elle est stockée uniquement sur votre téléphone et envoyée uniquement à Twelve Data.', save: 'Enregistrer', test: 'Tester', del: 'Effacer', saved: 'Enregistré ✓', deleted: 'Effacé', enterKey: 'Saisissez la clé', keyOk: 'La clé fonctionne ✓', keyBad: 'La clé ne fonctionne pas', connErr: 'Problème de connexion', keyHow: 'Pour obtenir une clé gratuite : inscrivez-vous sur twelvedata.com/register, puis Dashboard → API Keys. Le plan gratuit permet 8 requêtes par minute et 800 par jour.', upd: '● mise à jour toutes les 15 s', needKeyChart: 'Une clé Twelve Data est requise (⚙ sur l’accueil)', recon: 'Déconnecté... reconnexion', loadErr: 'Échec du chargement des données', langT: 'Langue', gold: 'Or', silver: 'Argent' },
    es: { title: 'Mercados', hint: 'Mantén pulsado un mercado para quitarlo', bannerA: 'Para ver los precios de forex y oro necesitas una clave gratuita de Twelve Data.', bannerB: 'Añadirla ahora', rm: '¿Quitar {n}?', back: '‹ Atrás', tl: '╱ Línea', hl: '― Horizontal', rect: '▭ Rectángulo', fib: 'Fib', undo: '↶ Deshacer', clr: '🗑 Borrar', indb: 'ƒx Indicadores', clrQ: '¿Borrar todos los dibujos de este gráfico?', hintH: 'Toca donde quieras la línea', hintD: 'Arrastra el dedo de un punto a otro para dibujar', indT: 'Indicadores', vol: 'Volumen', addT: 'Añadir mercado', addPh: 'ADAUSDT  o  EUR/USD', addB: 'Añadir', crypto: 'Cripto', fxT: 'Forex y metales (requiere clave de Twelve Data)', exists: 'Ya está en la lista', needKey: 'Primero añade tu clave de Twelve Data en ajustes ⚙', added: 'Añadido ✓', failed: 'Error: ', setT: 'Ajustes', keyD: 'Clave de Twelve Data (forex y oro). Se guarda solo en tu teléfono y se envía solo a Twelve Data.', save: 'Guardar', test: 'Probar', del: 'Borrar', saved: 'Guardado ✓', deleted: 'Borrado', enterKey: 'Introduce la clave', keyOk: 'La clave funciona ✓', keyBad: 'La clave no funciona', connErr: 'Problema de conexión', keyHow: 'Para obtener una clave gratis: regístrate en twelvedata.com/register y ve a Dashboard → API Keys. El plan gratuito permite 8 solicitudes por minuto y 800 por día.', upd: '● se actualiza cada 15 s', needKeyChart: 'Se requiere una clave de Twelve Data (⚙ en la pantalla principal)', recon: 'Desconectado... reconectando', loadErr: 'Error al cargar los datos', langT: 'Idioma', gold: 'Oro', silver: 'Plata' },
    de: { title: 'Märkte', hint: 'Markt lange drücken zum Entfernen', bannerA: 'Für Forex- und Goldpreise brauchst du einen kostenlosen Twelve-Data-Schlüssel.', bannerB: 'Jetzt hinzufügen', rm: '{n} entfernen?', back: '‹ Zurück', tl: '╱ Linie', hl: '― Horizontal', rect: '▭ Rechteck', fib: 'Fib', undo: '↶ Zurück', clr: '🗑 Löschen', indb: 'ƒx Indikatoren', clrQ: 'Alle Zeichnungen in diesem Chart löschen?', hintH: 'Tippe dorthin, wo die Linie hin soll', hintD: 'Ziehe den Finger von einem Punkt zum anderen, um zu zeichnen', indT: 'Indikatoren', vol: 'Volumen', addT: 'Markt hinzufügen', addPh: 'ADAUSDT  oder  EUR/USD', addB: 'Hinzufügen', crypto: 'Krypto', fxT: 'Forex & Metalle (Twelve-Data-Schlüssel nötig)', exists: 'Bereits in der Liste', needKey: 'Füge zuerst deinen Twelve-Data-Schlüssel in den Einstellungen hinzu ⚙', added: 'Hinzugefügt ✓', failed: 'Fehlgeschlagen: ', setT: 'Einstellungen', keyD: 'Twelve-Data-Schlüssel (für Forex und Gold). Er wird nur auf deinem Handy gespeichert und nur an Twelve Data gesendet.', save: 'Speichern', test: 'Testen', del: 'Löschen', saved: 'Gespeichert ✓', deleted: 'Gelöscht', enterKey: 'Schlüssel eingeben', keyOk: 'Schlüssel funktioniert ✓', keyBad: 'Schlüssel funktioniert nicht', connErr: 'Verbindungsproblem', keyHow: 'Kostenlosen Schlüssel holen: auf twelvedata.com/register registrieren, dann Dashboard → API Keys. Der kostenlose Tarif erlaubt 8 Anfragen pro Minute und 800 pro Tag.', upd: '● Aktualisierung alle 15 s', needKeyChart: 'Ein Twelve-Data-Schlüssel ist nötig (⚙ auf dem Startbildschirm)', recon: 'Getrennt... verbinde neu', loadErr: 'Daten konnten nicht geladen werden', langT: 'Sprache', gold: 'Gold', silver: 'Silber' },
    pt: { title: 'Mercados', hint: 'Pressione e segure um mercado para removê-lo', bannerA: 'Para ver os preços de forex e ouro, você precisa de uma chave gratuita da Twelve Data.', bannerB: 'Adicionar agora', rm: 'Remover {n}?', back: '‹ Voltar', tl: '╱ Linha', hl: '― Horizontal', rect: '▭ Retângulo', fib: 'Fib', undo: '↶ Desfazer', clr: '🗑 Limpar', indb: 'ƒx Indicadores', clrQ: 'Apagar todos os desenhos deste gráfico?', hintH: 'Toque onde quer a linha', hintD: 'Arraste o dedo de um ponto a outro para desenhar', indT: 'Indicadores', vol: 'Volume', addT: 'Adicionar mercado', addPh: 'ADAUSDT  ou  EUR/USD', addB: 'Adicionar', crypto: 'Cripto', fxT: 'Forex e metais (requer chave Twelve Data)', exists: 'Já está na lista', needKey: 'Primeiro adicione sua chave Twelve Data nos ajustes ⚙', added: 'Adicionado ✓', failed: 'Falhou: ', setT: 'Ajustes', keyD: 'Chave Twelve Data (forex e ouro). Fica salva apenas no seu celular e é enviada somente à Twelve Data.', save: 'Salvar', test: 'Testar', del: 'Limpar', saved: 'Salvo ✓', deleted: 'Removido', enterKey: 'Digite a chave', keyOk: 'A chave funciona ✓', keyBad: 'A chave não funciona', connErr: 'Problema de conexão', keyHow: 'Para obter uma chave grátis: cadastre-se em twelvedata.com/register e vá em Dashboard → API Keys. O plano gratuito permite 8 requisições por minuto e 800 por dia.', upd: '● atualiza a cada 15 s', needKeyChart: 'É necessária uma chave Twelve Data (⚙ na tela inicial)', recon: 'Desconectado... reconectando', loadErr: 'Falha ao carregar os dados', langT: 'Idioma', gold: 'Ouro', silver: 'Prata' },
    it: { title: 'Mercati', hint: 'Tieni premuto un mercato per rimuoverlo', bannerA: 'Per vedere i prezzi di forex e oro serve una chiave Twelve Data gratuita.', bannerB: 'Aggiungila ora', rm: 'Rimuovere {n}?', back: '‹ Indietro', tl: '╱ Linea', hl: '― Orizzontale', rect: '▭ Rettangolo', fib: 'Fib', undo: '↶ Annulla', clr: '🗑 Cancella', indb: 'ƒx Indicatori', clrQ: 'Eliminare tutti i disegni di questo grafico?', hintH: 'Tocca dove vuoi la linea', hintD: 'Trascina il dito da un punto all’altro per disegnare', indT: 'Indicatori', vol: 'Volume', addT: 'Aggiungi mercato', addPh: 'ADAUSDT  o  EUR/USD', addB: 'Aggiungi', crypto: 'Cripto', fxT: 'Forex e metalli (serve la chiave Twelve Data)', exists: 'Già presente nell’elenco', needKey: 'Prima aggiungi la chiave Twelve Data nelle impostazioni ⚙', added: 'Aggiunto ✓', failed: 'Errore: ', setT: 'Impostazioni', keyD: 'Chiave Twelve Data (forex e oro). Viene salvata solo sul telefono e inviata solo a Twelve Data.', save: 'Salva', test: 'Prova', del: 'Cancella', saved: 'Salvato ✓', deleted: 'Cancellato', enterKey: 'Inserisci la chiave', keyOk: 'La chiave funziona ✓', keyBad: 'La chiave non funziona', connErr: 'Problema di connessione', keyHow: 'Per una chiave gratuita: registrati su twelvedata.com/register, poi Dashboard → API Keys. Il piano gratuito consente 8 richieste al minuto e 800 al giorno.', upd: '● aggiornamento ogni 15 s', needKeyChart: 'Serve una chiave Twelve Data (⚙ nella schermata iniziale)', recon: 'Disconnesso... riconnessione', loadErr: 'Impossibile caricare i dati', langT: 'Lingua', gold: 'Oro', silver: 'Argento' },
    tr: { title: 'Piyasalar', hint: 'Kaldırmak için bir piyasaya uzun basın', bannerA: 'Forex ve altın fiyatlarını görmek için ücretsiz bir Twelve Data anahtarı gerekir.', bannerB: 'Şimdi ekle', rm: '{n} kaldırılsın mı?', back: '‹ Geri', tl: '╱ Çizgi', hl: '― Yatay', rect: '▭ Dikdörtgen', fib: 'Fib', undo: '↶ Geri al', clr: '🗑 Temizle', indb: 'ƒx Göstergeler', clrQ: 'Bu grafikteki tüm çizimler silinsin mi?', hintH: 'Çizginin olmasını istediğiniz yere dokunun', hintD: 'Çizmek için parmağınızı bir noktadan diğerine sürükleyin', indT: 'Göstergeler', vol: 'Hacim', addT: 'Piyasa ekle', addPh: 'ADAUSDT  veya  EUR/USD', addB: 'Ekle', crypto: 'Kripto', fxT: 'Forex ve metaller (Twelve Data anahtarı gerekir)', exists: 'Zaten listede', needKey: 'Önce ayarlardan Twelve Data anahtarınızı ekleyin ⚙', added: 'Eklendi ✓', failed: 'Başarısız: ', setT: 'Ayarlar', keyD: 'Twelve Data anahtarı (forex ve altın için). Yalnızca telefonunuzda saklanır ve sadece Twelve Data’ya gönderilir.', save: 'Kaydet', test: 'Dene', del: 'Sil', saved: 'Kaydedildi ✓', deleted: 'Silindi', enterKey: 'Anahtarı girin', keyOk: 'Anahtar çalışıyor ✓', keyBad: 'Anahtar çalışmıyor', connErr: 'Bağlantı sorunu', keyHow: 'Ücretsiz anahtar için: twelvedata.com/register adresinden kaydolun, sonra Dashboard → API Keys. Ücretsiz plan dakikada 8, günde 800 istek verir.', upd: '● her 15 sn’de güncellenir', needKeyChart: 'Twelve Data anahtarı gerekli (ana ekranda ⚙)', recon: 'Bağlantı koptu... yeniden bağlanılıyor', loadErr: 'Veriler yüklenemedi', langT: 'Dil', gold: 'Altın', silver: 'Gümüş' },
    ru: { title: 'Рынки', hint: 'Удерживайте рынок, чтобы удалить', bannerA: 'Чтобы видеть цены форекса и золота, нужен бесплатный ключ Twelve Data.', bannerB: 'Добавить сейчас', rm: 'Удалить {n}?', back: '‹ Назад', tl: '╱ Линия', hl: '― Горизонт.', rect: '▭ Прямоугольник', fib: 'Фибо', undo: '↶ Отмена', clr: '🗑 Очистить', indb: 'ƒx Индикаторы', clrQ: 'Удалить все рисунки на этом графике?', hintH: 'Коснитесь места, где нужна линия', hintD: 'Проведите пальцем от одной точки к другой, чтобы рисовать', indT: 'Индикаторы', vol: 'Объём', addT: 'Добавить рынок', addPh: 'ADAUSDT  или  EUR/USD', addB: 'Добавить', crypto: 'Крипто', fxT: 'Форекс и металлы (нужен ключ Twelve Data)', exists: 'Уже в списке', needKey: 'Сначала добавьте ключ Twelve Data в настройках ⚙', added: 'Добавлено ✓', failed: 'Ошибка: ', setT: 'Настройки', keyD: 'Ключ Twelve Data (для форекса и золота). Хранится только на вашем телефоне и отправляется только в Twelve Data.', save: 'Сохранить', test: 'Проверить', del: 'Удалить', saved: 'Сохранено ✓', deleted: 'Удалено', enterKey: 'Введите ключ', keyOk: 'Ключ работает ✓', keyBad: 'Ключ не работает', connErr: 'Проблема с соединением', keyHow: 'Бесплатный ключ: зарегистрируйтесь на twelvedata.com/register, затем Dashboard → API Keys. Бесплатный план: 8 запросов в минуту и 800 в день.', upd: '● обновление каждые 15 с', needKeyChart: 'Нужен ключ Twelve Data (⚙ на главном экране)', recon: 'Нет соединения... переподключение', loadErr: 'Не удалось загрузить данные', langT: 'Язык', gold: 'Золото', silver: 'Серебро' },
    zh: { title: '市场', hint: '长按市场即可移除', bannerA: '要查看外汇和黄金价格，需要一个免费的 Twelve Data 密钥。', bannerB: '立即添加', rm: '移除 {n}？', back: '‹ 返回', tl: '╱ 趋势线', hl: '― 水平线', rect: '▭ 矩形', fib: '斐波那契', undo: '↶ 撤销', clr: '🗑 清除', indb: 'ƒx 指标', clrQ: '删除此图表上的所有绘图？', hintH: '点按想放置水平线的位置', hintD: '用手指从一点拖到另一点进行绘制', indT: '指标', vol: '成交量', addT: '添加市场', addPh: 'ADAUSDT 或 EUR/USD', addB: '添加', crypto: '加密货币', fxT: '外汇与贵金属（需要 Twelve Data 密钥）', exists: '已在列表中', needKey: '请先在设置 ⚙ 中添加 Twelve Data 密钥', added: '已添加 ✓', failed: '失败：', setT: '设置', keyD: 'Twelve Data 密钥（用于外汇和黄金）。仅保存在你的手机上，仅发送给 Twelve Data。', save: '保存', test: '测试', del: '清除', saved: '已保存 ✓', deleted: '已清除', enterKey: '请输入密钥', keyOk: '密钥有效 ✓', keyBad: '密钥无效', connErr: '连接问题', keyHow: '获取免费密钥：在 twelvedata.com/register 注册，然后进入 Dashboard → API Keys。免费方案每分钟 8 次、每天 800 次请求。', upd: '● 每 15 秒更新', needKeyChart: '需要 Twelve Data 密钥（主页面的 ⚙）', recon: '已断开... 正在重连', loadErr: '数据加载失败', langT: '语言', gold: '黄金', silver: '白银' },
    hi: { title: 'बाज़ार', hint: 'हटाने के लिए किसी बाज़ार को देर तक दबाएँ', bannerA: 'फॉरेक्स और सोने की कीमतें देखने के लिए मुफ़्त Twelve Data कुंजी चाहिए।', bannerB: 'अभी जोड़ें', rm: '{n} हटाएँ?', back: '‹ वापस', tl: '╱ रेखा', hl: '― क्षैतिज', rect: '▭ आयत', fib: 'फिबो', undo: '↶ पूर्ववत', clr: '🗑 साफ़ करें', indb: 'ƒx इंडिकेटर', clrQ: 'इस चार्ट के सभी चित्र हटाएँ?', hintH: 'जहाँ रेखा चाहिए वहाँ टैप करें', hintD: 'बनाने के लिए उँगली को एक बिंदु से दूसरे तक खींचें', indT: 'इंडिकेटर', vol: 'वॉल्यूम', addT: 'बाज़ार जोड़ें', addPh: 'ADAUSDT या EUR/USD', addB: 'जोड़ें', crypto: 'क्रिप्टो', fxT: 'फॉरेक्स और धातु (Twelve Data कुंजी ज़रूरी)', exists: 'पहले से सूची में है', needKey: 'पहले सेटिंग्स ⚙ में अपनी Twelve Data कुंजी जोड़ें', added: 'जोड़ा गया ✓', failed: 'विफल: ', setT: 'सेटिंग्स', keyD: 'Twelve Data कुंजी (फॉरेक्स और सोने के लिए)। यह केवल आपके फ़ोन में सहेजी जाती है और सिर्फ़ Twelve Data को भेजी जाती है।', save: 'सहेजें', test: 'जाँचें', del: 'हटाएँ', saved: 'सहेजा गया ✓', deleted: 'हटाया गया', enterKey: 'कुंजी दर्ज करें', keyOk: 'कुंजी काम कर रही है ✓', keyBad: 'कुंजी काम नहीं कर रही', connErr: 'कनेक्शन की समस्या', keyHow: 'मुफ़्त कुंजी के लिए: twelvedata.com/register पर साइन अप करें, फिर Dashboard → API Keys। मुफ़्त प्लान में प्रति मिनट 8 और प्रति दिन 800 अनुरोध मिलते हैं।', upd: '● हर 15 सेकंड में अपडेट', needKeyChart: 'Twelve Data कुंजी ज़रूरी है (होम स्क्रीन पर ⚙)', recon: 'कनेक्शन टूटा... दोबारा जुड़ रहा है', loadErr: 'डेटा लोड नहीं हो सका', langT: 'भाषा', gold: 'सोना', silver: 'चाँदी' },
    id: { title: 'Pasar', hint: 'Tekan lama sebuah pasar untuk menghapusnya', bannerA: 'Untuk melihat harga forex dan emas, Anda perlu kunci Twelve Data gratis.', bannerB: 'Tambahkan sekarang', rm: 'Hapus {n}?', back: '‹ Kembali', tl: '╱ Garis', hl: '― Horizontal', rect: '▭ Kotak', fib: 'Fib', undo: '↶ Urungkan', clr: '🗑 Bersihkan', indb: 'ƒx Indikator', clrQ: 'Hapus semua gambar di grafik ini?', hintH: 'Ketuk di tempat garis yang diinginkan', hintD: 'Seret jari dari satu titik ke titik lain untuk menggambar', indT: 'Indikator', vol: 'Volume', addT: 'Tambah pasar', addPh: 'ADAUSDT  atau  EUR/USD', addB: 'Tambah', crypto: 'Kripto', fxT: 'Forex & logam (perlu kunci Twelve Data)', exists: 'Sudah ada di daftar', needKey: 'Tambahkan dulu kunci Twelve Data di pengaturan ⚙', added: 'Ditambahkan ✓', failed: 'Gagal: ', setT: 'Pengaturan', keyD: 'Kunci Twelve Data (untuk forex dan emas). Hanya disimpan di ponsel Anda dan hanya dikirim ke Twelve Data.', save: 'Simpan', test: 'Uji', del: 'Hapus', saved: 'Tersimpan ✓', deleted: 'Dihapus', enterKey: 'Masukkan kunci', keyOk: 'Kunci berfungsi ✓', keyBad: 'Kunci tidak berfungsi', connErr: 'Masalah koneksi', keyHow: 'Untuk kunci gratis: daftar di twelvedata.com/register, lalu Dashboard → API Keys. Paket gratis mengizinkan 8 permintaan per menit dan 800 per hari.', upd: '● diperbarui tiap 15 dtk', needKeyChart: 'Kunci Twelve Data diperlukan (⚙ di layar utama)', recon: 'Terputus... menyambung ulang', loadErr: 'Gagal memuat data', langT: 'Bahasa', gold: 'Emas', silver: 'Perak' }
  };
  var T2 = {
    ar: { tabWatch: 'اللائحة', tabChart: 'الشارت', tabExplore: 'استكشف', tabComm: 'المجتمع', tabMenu: 'القائمة', gain: 'الأكثر ارتفاعاً', lose: 'الأكثر انخفاضاً', soon: 'قريباً', commD: 'بلاصة باش تشارك أفكار التداول مع المتداولين. كتحتاج سيرفر، ولهذا غادي تجي فنسخة جاية.', about: 'حول التطبيق', disc: 'هادشي ماشي نصيحة مالية. الأسعار ممكن تتأخر أو تكون غير دقيقة.', tfT: 'الإطار الزمني', moreT: 'المزيد', resetV: 'إعادة ضبط العرض', addL: 'زيدو للائحة' },
    en: { tabWatch: 'Watchlist', tabChart: 'Chart', tabExplore: 'Explore', tabComm: 'Community', tabMenu: 'Menu', gain: 'Gainers', lose: 'Losers', soon: 'Coming soon', commD: 'A place to share trading ideas with other traders. It needs a server, so it will come in a later version.', about: 'About', disc: 'Not financial advice. Prices may be delayed or inaccurate.', tfT: 'Timeframe', moreT: 'More', resetV: 'Reset view', addL: 'Add to watchlist' },
    fr: { tabWatch: 'Liste', tabChart: 'Graphique', tabExplore: 'Explorer', tabComm: 'Communauté', tabMenu: 'Menu', gain: 'Hausses', lose: 'Baisses', soon: 'Bientôt', commD: 'Un espace pour partager des idées de trading avec d’autres traders. Il nécessite un serveur ; il arrivera dans une prochaine version.', about: 'À propos', disc: 'Ceci n’est pas un conseil financier. Les prix peuvent être retardés ou inexacts.', tfT: 'Période', moreT: 'Plus', resetV: 'Réinitialiser la vue', addL: 'Ajouter à la liste' },
    es: { tabWatch: 'Lista', tabChart: 'Gráfico', tabExplore: 'Explorar', tabComm: 'Comunidad', tabMenu: 'Menú', gain: 'Mayores subidas', lose: 'Mayores bajadas', soon: 'Próximamente', commD: 'Un espacio para compartir ideas de trading con otros traders. Requiere un servidor, así que llegará en una versión futura.', about: 'Acerca de', disc: 'No es asesoramiento financiero. Los precios pueden tener retraso o ser inexactos.', tfT: 'Temporalidad', moreT: 'Más', resetV: 'Restablecer vista', addL: 'Añadir a la lista' },
    de: { tabWatch: 'Liste', tabChart: 'Chart', tabExplore: 'Entdecken', tabComm: 'Community', tabMenu: 'Menü', gain: 'Gewinner', lose: 'Verlierer', soon: 'Demnächst', commD: 'Ein Ort, um Trading-Ideen mit anderen Tradern zu teilen. Dafür ist ein Server nötig, daher kommt es in einer späteren Version.', about: 'Über', disc: 'Keine Finanzberatung. Kurse können verzögert oder ungenau sein.', tfT: 'Zeitrahmen', moreT: 'Mehr', resetV: 'Ansicht zurücksetzen', addL: 'Zur Liste hinzufügen' },
    pt: { tabWatch: 'Lista', tabChart: 'Gráfico', tabExplore: 'Explorar', tabComm: 'Comunidade', tabMenu: 'Menu', gain: 'Maiores altas', lose: 'Maiores quedas', soon: 'Em breve', commD: 'Um espaço para compartilhar ideias de trading com outros traders. Precisa de um servidor, então chegará em uma versão futura.', about: 'Sobre', disc: 'Não é aconselhamento financeiro. Os preços podem estar atrasados ou imprecisos.', tfT: 'Período', moreT: 'Mais', resetV: 'Redefinir visualização', addL: 'Adicionar à lista' },
    it: { tabWatch: 'Lista', tabChart: 'Grafico', tabExplore: 'Esplora', tabComm: 'Community', tabMenu: 'Menu', gain: 'Maggiori rialzi', lose: 'Maggiori ribassi', soon: 'Presto disponibile', commD: 'Uno spazio per condividere idee di trading con altri trader. Richiede un server, quindi arriverà in una versione futura.', about: 'Info', disc: 'Non è consulenza finanziaria. I prezzi possono essere in ritardo o imprecisi.', tfT: 'Intervallo', moreT: 'Altro', resetV: 'Ripristina vista', addL: 'Aggiungi all’elenco' },
    tr: { tabWatch: 'Liste', tabChart: 'Grafik', tabExplore: 'Keşfet', tabComm: 'Topluluk', tabMenu: 'Menü', gain: 'Yükselenler', lose: 'Düşenler', soon: 'Çok yakında', commD: 'Diğer yatırımcılarla işlem fikirlerini paylaşabileceğiniz bir alan. Sunucu gerektirdiği için sonraki bir sürümde gelecek.', about: 'Hakkında', disc: 'Yatırım tavsiyesi değildir. Fiyatlar gecikmeli veya hatalı olabilir.', tfT: 'Zaman dilimi', moreT: 'Daha fazla', resetV: 'Görünümü sıfırla', addL: 'Listeye ekle' },
    ru: { tabWatch: 'Список', tabChart: 'График', tabExplore: 'Обзор', tabComm: 'Сообщество', tabMenu: 'Меню', gain: 'Растут', lose: 'Падают', soon: 'Скоро', commD: 'Место, где можно делиться торговыми идеями с другими трейдерами. Нужен сервер, поэтому появится в одной из следующих версий.', about: 'О приложении', disc: 'Не является финансовой рекомендацией. Цены могут быть с задержкой или неточными.', tfT: 'Таймфрейм', moreT: 'Ещё', resetV: 'Сбросить вид', addL: 'Добавить в список' },
    zh: { tabWatch: '自选', tabChart: '图表', tabExplore: '发现', tabComm: '社区', tabMenu: '菜单', gain: '涨幅榜', lose: '跌幅榜', soon: '即将推出', commD: '与其他交易者分享交易想法的地方。需要服务器，将在后续版本推出。', about: '关于', disc: '不构成投资建议。价格可能有延迟或不准确。', tfT: '周期', moreT: '更多', resetV: '重置视图', addL: '加入自选' },
    hi: { tabWatch: 'वॉचलिस्ट', tabChart: 'चार्ट', tabExplore: 'एक्सप्लोर', tabComm: 'कम्युनिटी', tabMenu: 'मेन्यू', gain: 'सबसे ज़्यादा बढ़े', lose: 'सबसे ज़्यादा गिरे', soon: 'जल्द आ रहा है', commD: 'दूसरे ट्रेडर्स के साथ ट्रेडिंग आइडिया साझा करने की जगह। इसके लिए सर्वर चाहिए, इसलिए यह आगे के संस्करण में आएगा।', about: 'ऐप के बारे में', disc: 'यह वित्तीय सलाह नहीं है। कीमतें देरी से या गलत हो सकती हैं।', tfT: 'टाइमफ्रेम', moreT: 'और', resetV: 'व्यू रीसेट करें', addL: 'वॉचलिस्ट में जोड़ें' },
    id: { tabWatch: 'Daftar', tabChart: 'Grafik', tabExplore: 'Jelajah', tabComm: 'Komunitas', tabMenu: 'Menu', gain: 'Naik terbesar', lose: 'Turun terbesar', soon: 'Segera hadir', commD: 'Tempat berbagi ide trading dengan trader lain. Butuh server, jadi akan hadir di versi mendatang.', about: 'Tentang', disc: 'Bukan saran keuangan. Harga bisa terlambat atau tidak akurat.', tfT: 'Kerangka waktu', moreT: 'Lainnya', resetV: 'Atur ulang tampilan', addL: 'Tambah ke daftar' }
  };
  Object.keys(T2).forEach(function (k) { for (var j in T2[k]) T[k][j] = T2[k][j]; });
  var T3 = {
    ar: { srch: 'قلب: BTC، EUR/USD، ذهب...', all: 'الكل', fx: 'فوريكس ومعادن', noRes: 'ما لقيت والو', addCustom: 'زيد {s}', bt: 'الباك تيست', strat: 'الاستراتيجية', s_ma: 'تقاطع المتوسطات', s_rsi: 'RSI (تشبع)', s_macd: 'تقاطع MACD', s_bb: 'Bollinger (ارتداد)', s_brk: 'اختراق القمة/القاع', pFast: 'المتوسط السريع', pSlow: 'المتوسط البطيء', pType: 'النوع', pLen: 'الفترة', pBuy: 'شري تحت', pSell: 'بيع فوق', pDev: 'الانحراف', dir: 'الاتجاه', lo: 'شراء فقط', ls: 'شراء وبيع', cap: 'الرأسمال ($)', size: 'حجم الصفقة (% من الرأسمال)', comm: 'العمولة (% فكل عملية)', sl: 'وقف الخسارة %', tp: 'جني الأرباح %', zero: '0 = بلا', nb: 'عدد الشموع', run: '▶ شغل الباك تيست', net: 'صافي الربح', trades: 'الصفقات', win: 'نسبة الربح', pf: 'عامل الربح', dd: 'أقصى تراجع', avg: 'متوسط الصفقة', bh: 'شري واحتفظ', sum: 'الملخص', tLong: 'شراء', tShort: 'بيع', noTr: 'ما كانت حتى صفقة فهاد الفترة. بدل الإعدادات ولا زيد عدد الشموع.', btNote: 'الدخول والخروج كيكونو فافتتاح الشمعة اللي من بعد الإشارة. النتائج القديمة ما كتضمنش النتائج فالمستقبل.', cd: 'عداد إغلاق الشمعة', eq: 'منحنى الرأسمال', fees: 'العمولات المدفوعة' },
    en: { srch: 'Search: BTC, EUR/USD, gold...', all: 'All', fx: 'Forex & metals', noRes: 'No results', addCustom: 'Add {s}', bt: 'Backtest', strat: 'Strategy', s_ma: 'MA crossover', s_rsi: 'RSI (overbought/oversold)', s_macd: 'MACD crossover', s_bb: 'Bollinger (reversal)', s_brk: 'High/low breakout', pFast: 'Fast MA', pSlow: 'Slow MA', pType: 'Type', pLen: 'Length', pBuy: 'Buy below', pSell: 'Sell above', pDev: 'Std dev', dir: 'Direction', lo: 'Long only', ls: 'Long & short', cap: 'Capital ($)', size: 'Position size (% of capital)', comm: 'Commission (% per order)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = off', nb: 'Bars of history', run: '▶ Run backtest', net: 'Net profit', trades: 'Trades', win: 'Win rate', pf: 'Profit factor', dd: 'Max drawdown', avg: 'Avg trade', bh: 'Buy & hold', sum: 'Summary', tLong: 'Long', tShort: 'Short', noTr: 'No trades in this period. Change the settings or use more bars.', btNote: 'Entries and exits fill at the open of the bar after the signal. Past results do not guarantee future results.', cd: 'Candle countdown', eq: 'Equity curve', fees: 'Commission paid' },
    fr: { srch: 'Rechercher : BTC, EUR/USD, or...', all: 'Tous', fx: 'Forex et métaux', noRes: 'Aucun résultat', addCustom: 'Ajouter {s}', bt: 'Backtest', strat: 'Stratégie', s_ma: 'Croisement de moyennes', s_rsi: 'RSI (surachat/survente)', s_macd: 'Croisement MACD', s_bb: 'Bollinger (rebond)', s_brk: 'Cassure plus haut/bas', pFast: 'MM rapide', pSlow: 'MM lente', pType: 'Type', pLen: 'Période', pBuy: 'Acheter sous', pSell: 'Vendre au-dessus', pDev: 'Écart-type', dir: 'Direction', lo: 'Achat seul', ls: 'Achat et vente', cap: 'Capital ($)', size: 'Taille de position (% du capital)', comm: 'Commission (% par ordre)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = désactivé', nb: 'Nombre de bougies', run: '▶ Lancer le backtest', net: 'Profit net', trades: 'Trades', win: 'Taux de réussite', pf: 'Facteur de profit', dd: 'Drawdown max', avg: 'Trade moyen', bh: 'Achat-conservation', sum: 'Résumé', tLong: 'Achat', tShort: 'Vente', noTr: 'Aucun trade sur cette période. Changez les réglages ou utilisez plus de bougies.', btNote: 'Les entrées et sorties s’exécutent à l’ouverture de la bougie suivant le signal. Les résultats passés ne garantissent pas les résultats futurs.', cd: 'Compte à rebours de la bougie', eq: 'Courbe du capital', fees: 'Commissions payées' },
    es: { srch: 'Buscar: BTC, EUR/USD, oro...', all: 'Todos', fx: 'Forex y metales', noRes: 'Sin resultados', addCustom: 'Añadir {s}', bt: 'Backtest', strat: 'Estrategia', s_ma: 'Cruce de medias', s_rsi: 'RSI (sobrecompra/sobreventa)', s_macd: 'Cruce MACD', s_bb: 'Bollinger (rebote)', s_brk: 'Ruptura de máximos/mínimos', pFast: 'Media rápida', pSlow: 'Media lenta', pType: 'Tipo', pLen: 'Periodo', pBuy: 'Comprar bajo', pSell: 'Vender sobre', pDev: 'Desv. estándar', dir: 'Dirección', lo: 'Solo compras', ls: 'Compras y ventas', cap: 'Capital ($)', size: 'Tamaño de posición (% del capital)', comm: 'Comisión (% por orden)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = desactivado', nb: 'Velas de historial', run: '▶ Ejecutar backtest', net: 'Beneficio neto', trades: 'Operaciones', win: 'Tasa de acierto', pf: 'Factor de beneficio', dd: 'Drawdown máx.', avg: 'Operación media', bh: 'Comprar y mantener', sum: 'Resumen', tLong: 'Compra', tShort: 'Venta', noTr: 'No hubo operaciones en este periodo. Cambia los ajustes o usa más velas.', btNote: 'Las entradas y salidas se ejecutan en la apertura de la vela siguiente a la señal. Los resultados pasados no garantizan resultados futuros.', cd: 'Cuenta atrás de la vela', eq: 'Curva de capital', fees: 'Comisiones pagadas' },
    de: { srch: 'Suchen: BTC, EUR/USD, Gold...', all: 'Alle', fx: 'Forex & Metalle', noRes: 'Keine Ergebnisse', addCustom: '{s} hinzufügen', bt: 'Backtest', strat: 'Strategie', s_ma: 'MA-Kreuzung', s_rsi: 'RSI (überkauft/überverkauft)', s_macd: 'MACD-Kreuzung', s_bb: 'Bollinger (Umkehr)', s_brk: 'Hoch/Tief-Ausbruch', pFast: 'Schneller MA', pSlow: 'Langsamer MA', pType: 'Typ', pLen: 'Länge', pBuy: 'Kaufen unter', pSell: 'Verkaufen über', pDev: 'Std.-Abw.', dir: 'Richtung', lo: 'Nur Long', ls: 'Long & Short', cap: 'Kapital ($)', size: 'Positionsgröße (% des Kapitals)', comm: 'Gebühr (% pro Order)', sl: 'Stop-Loss %', tp: 'Take-Profit %', zero: '0 = aus', nb: 'Kerzen Historie', run: '▶ Backtest starten', net: 'Nettogewinn', trades: 'Trades', win: 'Trefferquote', pf: 'Profitfaktor', dd: 'Max. Drawdown', avg: 'Ø Trade', bh: 'Kaufen & halten', sum: 'Übersicht', tLong: 'Long', tShort: 'Short', noTr: 'Keine Trades in diesem Zeitraum. Ändere die Einstellungen oder nimm mehr Kerzen.', btNote: 'Ein- und Ausstiege werden zur Eröffnung der Kerze nach dem Signal ausgeführt. Vergangene Ergebnisse garantieren keine zukünftigen.', cd: 'Kerzen-Countdown', eq: 'Kapitalkurve', fees: 'Gezahlte Gebühren' },
    pt: { srch: 'Buscar: BTC, EUR/USD, ouro...', all: 'Todos', fx: 'Forex e metais', noRes: 'Nenhum resultado', addCustom: 'Adicionar {s}', bt: 'Backtest', strat: 'Estratégia', s_ma: 'Cruzamento de médias', s_rsi: 'RSI (sobrecompra/sobrevenda)', s_macd: 'Cruzamento MACD', s_bb: 'Bollinger (reversão)', s_brk: 'Rompimento de máxima/mínima', pFast: 'Média rápida', pSlow: 'Média lenta', pType: 'Tipo', pLen: 'Período', pBuy: 'Comprar abaixo', pSell: 'Vender acima', pDev: 'Desvio padrão', dir: 'Direção', lo: 'Só compra', ls: 'Compra e venda', cap: 'Capital ($)', size: 'Tamanho da posição (% do capital)', comm: 'Comissão (% por ordem)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = desligado', nb: 'Velas de histórico', run: '▶ Rodar backtest', net: 'Lucro líquido', trades: 'Operações', win: 'Taxa de acerto', pf: 'Fator de lucro', dd: 'Drawdown máx.', avg: 'Operação média', bh: 'Comprar e segurar', sum: 'Resumo', tLong: 'Compra', tShort: 'Venda', noTr: 'Nenhuma operação neste período. Mude os ajustes ou use mais velas.', btNote: 'Entradas e saídas são executadas na abertura da vela após o sinal. Resultados passados não garantem resultados futuros.', cd: 'Contagem regressiva da vela', eq: 'Curva de capital', fees: 'Comissões pagas' },
    it: { srch: 'Cerca: BTC, EUR/USD, oro...', all: 'Tutti', fx: 'Forex e metalli', noRes: 'Nessun risultato', addCustom: 'Aggiungi {s}', bt: 'Backtest', strat: 'Strategia', s_ma: 'Incrocio medie', s_rsi: 'RSI (ipercomprato/ipervenduto)', s_macd: 'Incrocio MACD', s_bb: 'Bollinger (inversione)', s_brk: 'Rottura massimi/minimi', pFast: 'Media veloce', pSlow: 'Media lenta', pType: 'Tipo', pLen: 'Periodo', pBuy: 'Compra sotto', pSell: 'Vendi sopra', pDev: 'Dev. standard', dir: 'Direzione', lo: 'Solo long', ls: 'Long e short', cap: 'Capitale ($)', size: 'Dimensione posizione (% del capitale)', comm: 'Commissione (% per ordine)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = disattivo', nb: 'Candele di storico', run: '▶ Avvia backtest', net: 'Profitto netto', trades: 'Operazioni', win: 'Percentuale vincente', pf: 'Fattore di profitto', dd: 'Drawdown max', avg: 'Operazione media', bh: 'Compra e tieni', sum: 'Riepilogo', tLong: 'Long', tShort: 'Short', noTr: 'Nessuna operazione in questo periodo. Cambia le impostazioni o usa più candele.', btNote: 'Ingressi e uscite avvengono all’apertura della candela dopo il segnale. I risultati passati non garantiscono quelli futuri.', cd: 'Conto alla rovescia candela', eq: 'Curva del capitale', fees: 'Commissioni pagate' },
    tr: { srch: 'Ara: BTC, EUR/USD, altın...', all: 'Tümü', fx: 'Forex ve metaller', noRes: 'Sonuç yok', addCustom: '{s} ekle', bt: 'Geriye dönük test', strat: 'Strateji', s_ma: 'Ortalama kesişimi', s_rsi: 'RSI (aşırı alım/satım)', s_macd: 'MACD kesişimi', s_bb: 'Bollinger (dönüş)', s_brk: 'Zirve/dip kırılımı', pFast: 'Hızlı ort.', pSlow: 'Yavaş ort.', pType: 'Tür', pLen: 'Periyot', pBuy: 'Altında al', pSell: 'Üstünde sat', pDev: 'Std. sapma', dir: 'Yön', lo: 'Sadece alış', ls: 'Alış ve satış', cap: 'Sermaye ($)', size: 'Pozisyon büyüklüğü (sermayenin %)', comm: 'Komisyon (emir başına %)', sl: 'Zarar durdur %', tp: 'Kâr al %', zero: '0 = kapalı', nb: 'Geçmiş mum sayısı', run: '▶ Testi çalıştır', net: 'Net kâr', trades: 'İşlemler', win: 'Kazanma oranı', pf: 'Kâr faktörü', dd: 'Maks. düşüş', avg: 'Ort. işlem', bh: 'Al ve tut', sum: 'Özet', tLong: 'Alış', tShort: 'Satış', noTr: 'Bu dönemde işlem yok. Ayarları değiştirin veya daha fazla mum kullanın.', btNote: 'Giriş ve çıkışlar sinyalden sonraki mumun açılışında gerçekleşir. Geçmiş sonuçlar geleceği garanti etmez.', cd: 'Mum geri sayımı', eq: 'Sermaye eğrisi', fees: 'Ödenen komisyon' },
    ru: { srch: 'Поиск: BTC, EUR/USD, золото...', all: 'Все', fx: 'Форекс и металлы', noRes: 'Ничего не найдено', addCustom: 'Добавить {s}', bt: 'Бэктест', strat: 'Стратегия', s_ma: 'Пересечение средних', s_rsi: 'RSI (перекупленность)', s_macd: 'Пересечение MACD', s_bb: 'Боллинджер (разворот)', s_brk: 'Пробой максимума/минимума', pFast: 'Быстрая MA', pSlow: 'Медленная MA', pType: 'Тип', pLen: 'Период', pBuy: 'Покупать ниже', pSell: 'Продавать выше', pDev: 'Ст. откл.', dir: 'Направление', lo: 'Только лонг', ls: 'Лонг и шорт', cap: 'Капитал ($)', size: 'Размер позиции (% капитала)', comm: 'Комиссия (% за ордер)', sl: 'Стоп-лосс %', tp: 'Тейк-профит %', zero: '0 = выкл.', nb: 'Свечей истории', run: '▶ Запустить бэктест', net: 'Чистая прибыль', trades: 'Сделки', win: 'Доля прибыльных', pf: 'Профит-фактор', dd: 'Макс. просадка', avg: 'Средняя сделка', bh: 'Купить и держать', sum: 'Итоги', tLong: 'Лонг', tShort: 'Шорт', noTr: 'За этот период сделок нет. Измените настройки или возьмите больше свечей.', btNote: 'Входы и выходы исполняются по открытию свечи после сигнала. Прошлые результаты не гарантируют будущих.', cd: 'Отсчёт до закрытия свечи', eq: 'Кривая капитала', fees: 'Уплачено комиссий' },
    zh: { srch: '搜索：BTC、EUR/USD、黄金…', all: '全部', fx: '外汇与贵金属', noRes: '无结果', addCustom: '添加 {s}', bt: '回测', strat: '策略', s_ma: '均线交叉', s_rsi: 'RSI（超买/超卖）', s_macd: 'MACD 交叉', s_bb: '布林带（反转）', s_brk: '高低点突破', pFast: '快线', pSlow: '慢线', pType: '类型', pLen: '周期', pBuy: '低于买入', pSell: '高于卖出', pDev: '标准差', dir: '方向', lo: '只做多', ls: '多空双向', cap: '本金 ($)', size: '仓位（本金的 %）', comm: '手续费（每笔 %）', sl: '止损 %', tp: '止盈 %', zero: '0 = 关闭', nb: 'K线数量', run: '▶ 开始回测', net: '净利润', trades: '交易次数', win: '胜率', pf: '盈利因子', dd: '最大回撤', avg: '平均每笔', bh: '买入持有', sum: '概览', tLong: '多', tShort: '空', noTr: '此期间没有交易。请调整设置或使用更多K线。', btNote: '开仓和平仓在信号后下一根K线的开盘价成交。过去的结果不代表未来。', cd: 'K线收盘倒计时', eq: '资金曲线', fees: '已付手续费' },
    hi: { srch: 'खोजें: BTC, EUR/USD, सोना...', all: 'सभी', fx: 'फॉरेक्स और धातु', noRes: 'कोई परिणाम नहीं', addCustom: '{s} जोड़ें', bt: 'बैकटेस्ट', strat: 'रणनीति', s_ma: 'मूविंग एवरेज क्रॉस', s_rsi: 'RSI (ओवरबॉट/ओवरसोल्ड)', s_macd: 'MACD क्रॉस', s_bb: 'बोलिंजर (रिवर्सल)', s_brk: 'हाई/लो ब्रेकआउट', pFast: 'तेज़ MA', pSlow: 'धीमा MA', pType: 'प्रकार', pLen: 'अवधि', pBuy: 'नीचे खरीदें', pSell: 'ऊपर बेचें', pDev: 'मानक विचलन', dir: 'दिशा', lo: 'सिर्फ़ खरीद', ls: 'खरीद और बिक्री', cap: 'पूँजी ($)', size: 'पोज़िशन (पूँजी का %)', comm: 'कमीशन (प्रति ऑर्डर %)', sl: 'स्टॉप लॉस %', tp: 'टेक प्रॉफ़िट %', zero: '0 = बंद', nb: 'कैंडल की संख्या', run: '▶ बैकटेस्ट चलाएँ', net: 'शुद्ध लाभ', trades: 'ट्रेड', win: 'जीत दर', pf: 'प्रॉफ़िट फ़ैक्टर', dd: 'अधिकतम गिरावट', avg: 'औसत ट्रेड', bh: 'खरीदें और रखें', sum: 'सारांश', tLong: 'खरीद', tShort: 'बिक्री', noTr: 'इस अवधि में कोई ट्रेड नहीं। सेटिंग बदलें या ज़्यादा कैंडल लें।', btNote: 'एंट्री और एग्ज़िट सिग्नल के बाद वाली कैंडल के ओपन पर होते हैं। पिछले नतीजे भविष्य की गारंटी नहीं हैं।', cd: 'कैंडल काउंटडाउन', eq: 'पूँजी वक्र', fees: 'चुकाया कमीशन' },
    id: { srch: 'Cari: BTC, EUR/USD, emas...', all: 'Semua', fx: 'Forex & logam', noRes: 'Tidak ada hasil', addCustom: 'Tambah {s}', bt: 'Backtest', strat: 'Strategi', s_ma: 'Persilangan MA', s_rsi: 'RSI (jenuh beli/jual)', s_macd: 'Persilangan MACD', s_bb: 'Bollinger (pembalikan)', s_brk: 'Breakout tertinggi/terendah', pFast: 'MA cepat', pSlow: 'MA lambat', pType: 'Jenis', pLen: 'Periode', pBuy: 'Beli di bawah', pSell: 'Jual di atas', pDev: 'Std dev', dir: 'Arah', lo: 'Hanya beli', ls: 'Beli & jual', cap: 'Modal ($)', size: 'Ukuran posisi (% modal)', comm: 'Komisi (% per order)', sl: 'Stop loss %', tp: 'Take profit %', zero: '0 = mati', nb: 'Jumlah candle', run: '▶ Jalankan backtest', net: 'Laba bersih', trades: 'Transaksi', win: 'Rasio menang', pf: 'Profit factor', dd: 'Drawdown maks', avg: 'Rata-rata transaksi', bh: 'Beli & tahan', sum: 'Ringkasan', tLong: 'Beli', tShort: 'Jual', noTr: 'Tidak ada transaksi di periode ini. Ubah pengaturan atau gunakan lebih banyak candle.', btNote: 'Masuk dan keluar dieksekusi di pembukaan candle setelah sinyal. Hasil masa lalu tidak menjamin hasil di masa depan.', cd: 'Hitung mundur candle', eq: 'Kurva modal', fees: 'Komisi dibayar' }
  };
  Object.keys(T3).forEach(function (k) { for (var j in T3[k]) T[k][j] = T3[k][j]; });
  var T4 = {
    ar: { bt: 'اختبار استراتيجية أوتوماتيكي', circ: 'دائرة', lng: 'صفقة شراء', sht: 'صفقة بيع', hintC: 'حرك صبعك فأي بلاصة باش يتحرك السهم، وضغطة خفيفة باش تحط النقطة', hintPt2: 'حط النقطة التانية', hintP2: 'حط هدف الربح (TP)', hintP3: 'حط وقف الخسارة (SL)', rpT: 'باك تيست يدوي (Replay)', rpD: 'اختار النهار اللي بغيتي ترجع ليه. الشارت غيتقطع تما، ومن بعد كتزيد الشموع وحدة بوحدة وكتجرب الاستراتيجية ديالك.', yest: 'البارح', d3: 'قبل 3 أيام', w1: 'قبل سيمانة', m1: 'قبل شهر', m3: 'قبل 3 شهور', start: 'ابدا', pickC: 'اختار الشمعة من الشارت', hintRp: 'اضغط على الشمعة اللي بغيتي تبدا منها', rpEnd: 'وصلتي لآخر شمعة', rpNo: 'ما لقيتش بيانات فهاد التاريخ', buy: 'شري', sell: 'بيع', closeP: 'سد', tot: 'المجموع' },
    en: { bt: 'Strategy tester (automatic)', circ: 'Circle', lng: 'Long position', sht: 'Short position', hintC: 'Drag anywhere to move the cursor, tap lightly to place the point', hintPt2: 'Place the second point', hintP2: 'Place the take profit (TP)', hintP3: 'Place the stop loss (SL)', rpT: 'Manual backtest (Replay)', rpD: 'Pick the day you want to go back to. The chart is cut there, then you add candles one by one and test your strategy.', yest: 'Yesterday', d3: '3 days ago', w1: '1 week ago', m1: '1 month ago', m3: '3 months ago', start: 'Start', pickC: 'Pick the candle on the chart', hintRp: 'Tap the candle you want to start from', rpEnd: 'Reached the last candle', rpNo: 'No data found for this date', buy: 'Buy', sell: 'Sell', closeP: 'Close', tot: 'Total' },
    fr: { bt: 'Testeur de stratégie (automatique)', circ: 'Cercle', lng: 'Position acheteuse', sht: 'Position vendeuse', hintC: 'Glissez n’importe où pour déplacer le curseur, touchez pour placer le point', hintPt2: 'Placez le deuxième point', hintP2: 'Placez le take profit (TP)', hintP3: 'Placez le stop loss (SL)', rpT: 'Backtest manuel (Replay)', rpD: 'Choisissez le jour où revenir. Le graphique est coupé là, puis vous ajoutez les bougies une par une pour tester votre stratégie.', yest: 'Hier', d3: 'Il y a 3 jours', w1: 'Il y a 1 semaine', m1: 'Il y a 1 mois', m3: 'Il y a 3 mois', start: 'Démarrer', pickC: 'Choisir la bougie sur le graphique', hintRp: 'Touchez la bougie de départ', rpEnd: 'Dernière bougie atteinte', rpNo: 'Aucune donnée pour cette date', buy: 'Acheter', sell: 'Vendre', closeP: 'Clôturer', tot: 'Total' },
    es: { bt: 'Probador de estrategias (automático)', circ: 'Círculo', lng: 'Posición larga', sht: 'Posición corta', hintC: 'Arrastra en cualquier parte para mover el cursor, toca para colocar el punto', hintPt2: 'Coloca el segundo punto', hintP2: 'Coloca el take profit (TP)', hintP3: 'Coloca el stop loss (SL)', rpT: 'Backtest manual (Replay)', rpD: 'Elige el día al que quieres volver. El gráfico se corta ahí y luego añades velas una a una para probar tu estrategia.', yest: 'Ayer', d3: 'Hace 3 días', w1: 'Hace 1 semana', m1: 'Hace 1 mes', m3: 'Hace 3 meses', start: 'Empezar', pickC: 'Elegir la vela en el gráfico', hintRp: 'Toca la vela desde la que quieres empezar', rpEnd: 'Llegaste a la última vela', rpNo: 'No hay datos para esta fecha', buy: 'Comprar', sell: 'Vender', closeP: 'Cerrar', tot: 'Total' },
    de: { bt: 'Strategietester (automatisch)', circ: 'Kreis', lng: 'Long-Position', sht: 'Short-Position', hintC: 'Irgendwo ziehen, um den Cursor zu bewegen, kurz tippen, um den Punkt zu setzen', hintPt2: 'Zweiten Punkt setzen', hintP2: 'Take-Profit (TP) setzen', hintP3: 'Stop-Loss (SL) setzen', rpT: 'Manueller Backtest (Replay)', rpD: 'Wähle den Tag, zu dem du zurück willst. Der Chart wird dort abgeschnitten, dann fügst du Kerze für Kerze hinzu und testest deine Strategie.', yest: 'Gestern', d3: 'Vor 3 Tagen', w1: 'Vor 1 Woche', m1: 'Vor 1 Monat', m3: 'Vor 3 Monaten', start: 'Start', pickC: 'Kerze im Chart wählen', hintRp: 'Tippe auf die Startkerze', rpEnd: 'Letzte Kerze erreicht', rpNo: 'Keine Daten für dieses Datum', buy: 'Kaufen', sell: 'Verkaufen', closeP: 'Schließen', tot: 'Gesamt' },
    pt: { bt: 'Testador de estratégias (automático)', circ: 'Círculo', lng: 'Posição comprada', sht: 'Posição vendida', hintC: 'Arraste em qualquer lugar para mover o cursor, toque para colocar o ponto', hintPt2: 'Coloque o segundo ponto', hintP2: 'Coloque o take profit (TP)', hintP3: 'Coloque o stop loss (SL)', rpT: 'Backtest manual (Replay)', rpD: 'Escolha o dia para voltar. O gráfico é cortado ali e depois você adiciona velas uma a uma para testar sua estratégia.', yest: 'Ontem', d3: 'Há 3 dias', w1: 'Há 1 semana', m1: 'Há 1 mês', m3: 'Há 3 meses', start: 'Começar', pickC: 'Escolher a vela no gráfico', hintRp: 'Toque na vela inicial', rpEnd: 'Chegou à última vela', rpNo: 'Sem dados para esta data', buy: 'Comprar', sell: 'Vender', closeP: 'Fechar', tot: 'Total' },
    it: { bt: 'Tester di strategie (automatico)', circ: 'Cerchio', lng: 'Posizione long', sht: 'Posizione short', hintC: 'Trascina ovunque per muovere il cursore, tocca per piazzare il punto', hintPt2: 'Piazza il secondo punto', hintP2: 'Piazza il take profit (TP)', hintP3: 'Piazza lo stop loss (SL)', rpT: 'Backtest manuale (Replay)', rpD: 'Scegli il giorno a cui tornare. Il grafico si interrompe lì, poi aggiungi le candele una alla volta per testare la tua strategia.', yest: 'Ieri', d3: '3 giorni fa', w1: '1 settimana fa', m1: '1 mese fa', m3: '3 mesi fa', start: 'Avvia', pickC: 'Scegli la candela sul grafico', hintRp: 'Tocca la candela di partenza', rpEnd: 'Ultima candela raggiunta', rpNo: 'Nessun dato per questa data', buy: 'Compra', sell: 'Vendi', closeP: 'Chiudi', tot: 'Totale' },
    tr: { bt: 'Strateji test aracı (otomatik)', circ: 'Daire', lng: 'Alış pozisyonu', sht: 'Satış pozisyonu', hintC: 'İmleci taşımak için herhangi bir yerde sürükleyin, noktayı koymak için hafifçe dokunun', hintPt2: 'İkinci noktayı koyun', hintP2: 'Kâr al (TP) seviyesini koyun', hintP3: 'Zarar durdur (SL) seviyesini koyun', rpT: 'Manuel test (Replay)', rpD: 'Geri dönmek istediğiniz günü seçin. Grafik orada kesilir, sonra mumları tek tek ekleyip stratejinizi denersiniz.', yest: 'Dün', d3: '3 gün önce', w1: '1 hafta önce', m1: '1 ay önce', m3: '3 ay önce', start: 'Başlat', pickC: 'Mumu grafikte seç', hintRp: 'Başlamak istediğiniz muma dokunun', rpEnd: 'Son muma ulaşıldı', rpNo: 'Bu tarih için veri yok', buy: 'Al', sell: 'Sat', closeP: 'Kapat', tot: 'Toplam' },
    ru: { bt: 'Тестер стратегий (авто)', circ: 'Круг', lng: 'Длинная позиция', sht: 'Короткая позиция', hintC: 'Ведите пальцем в любом месте, чтобы двигать курсор, коснитесь, чтобы поставить точку', hintPt2: 'Поставьте вторую точку', hintP2: 'Поставьте тейк-профит (TP)', hintP3: 'Поставьте стоп-лосс (SL)', rpT: 'Ручной бэктест (Replay)', rpD: 'Выберите день, к которому вернуться. График обрежется там, а затем вы добавляете свечи по одной и проверяете свою стратегию.', yest: 'Вчера', d3: '3 дня назад', w1: 'Неделю назад', m1: 'Месяц назад', m3: '3 месяца назад', start: 'Начать', pickC: 'Выбрать свечу на графике', hintRp: 'Коснитесь свечи, с которой начать', rpEnd: 'Достигнута последняя свеча', rpNo: 'Нет данных за эту дату', buy: 'Купить', sell: 'Продать', closeP: 'Закрыть', tot: 'Итого' },
    zh: { bt: '策略测试（自动）', circ: '圆形', lng: '多头仓位', sht: '空头仓位', hintC: '在任意位置拖动来移动光标，轻点放置点', hintPt2: '放置第二个点', hintP2: '放置止盈 (TP)', hintP3: '放置止损 (SL)', rpT: '手动回测（回放）', rpD: '选择要回到的日期。图表会在那里截断，然后逐根添加K线来测试你的策略。', yest: '昨天', d3: '3天前', w1: '1周前', m1: '1个月前', m3: '3个月前', start: '开始', pickC: '在图表上选择K线', hintRp: '点按要开始的K线', rpEnd: '已到最后一根K线', rpNo: '该日期没有数据', buy: '买入', sell: '卖出', closeP: '平仓', tot: '合计' },
    hi: { bt: 'स्ट्रैटेजी टेस्टर (ऑटो)', circ: 'वृत्त', lng: 'लॉन्ग पोज़िशन', sht: 'शॉर्ट पोज़िशन', hintC: 'कर्सर हिलाने के लिए कहीं भी उँगली खींचें, बिंदु रखने के लिए हल्का टैप करें', hintPt2: 'दूसरा बिंदु रखें', hintP2: 'टेक प्रॉफ़िट (TP) रखें', hintP3: 'स्टॉप लॉस (SL) रखें', rpT: 'मैनुअल बैकटेस्ट (रीप्ले)', rpD: 'जिस दिन पर लौटना है वह चुनें। चार्ट वहीं कट जाएगा, फिर आप एक-एक कैंडल जोड़कर अपनी रणनीति जाँचें।', yest: 'कल', d3: '3 दिन पहले', w1: '1 हफ़्ता पहले', m1: '1 महीना पहले', m3: '3 महीने पहले', start: 'शुरू करें', pickC: 'चार्ट पर कैंडल चुनें', hintRp: 'जिस कैंडल से शुरू करना है उस पर टैप करें', rpEnd: 'आख़िरी कैंडल आ गई', rpNo: 'इस तारीख़ का डेटा नहीं मिला', buy: 'खरीदें', sell: 'बेचें', closeP: 'बंद करें', tot: 'कुल' },
    id: { bt: 'Penguji strategi (otomatis)', circ: 'Lingkaran', lng: 'Posisi beli', sht: 'Posisi jual', hintC: 'Geser di mana saja untuk memindahkan kursor, ketuk untuk menaruh titik', hintPt2: 'Taruh titik kedua', hintP2: 'Taruh take profit (TP)', hintP3: 'Taruh stop loss (SL)', rpT: 'Backtest manual (Replay)', rpD: 'Pilih hari yang ingin dituju. Grafik dipotong di sana, lalu tambahkan candle satu per satu untuk menguji strategi Anda.', yest: 'Kemarin', d3: '3 hari lalu', w1: '1 minggu lalu', m1: '1 bulan lalu', m3: '3 bulan lalu', start: 'Mulai', pickC: 'Pilih candle di grafik', hintRp: 'Ketuk candle awal', rpEnd: 'Sudah di candle terakhir', rpNo: 'Tidak ada data untuk tanggal ini', buy: 'Beli', sell: 'Jual', closeP: 'Tutup', tot: 'Total' }
  };
  Object.keys(T4).forEach(function (k) { for (var j in T4[k]) T[k][j] = T4[k][j]; });
  var LANG = lsGet('lang', 'ar'); if (!T[LANG]) LANG = 'ar';
  function tx(k) { return (T[LANG] && T[LANG][k]) || T.en[k] || k; }
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  // ---------- market logos (bundled in /logos: circle-flags MIT, cryptocurrency-icons CC0) ----------
  var CC = { USD: 'us', EUR: 'european_union', GBP: 'gb', JPY: 'jp', CHF: 'ch', CAD: 'ca', AUD: 'au', NZD: 'nz', MAD: 'ma', CNY: 'cn', CNH: 'cn', HKD: 'hk', SGD: 'sg', SEK: 'se', NOK: 'no', DKK: 'dk', PLN: 'pl', TRY: 'tr', ZAR: 'za', MXN: 'mx', BRL: 'br', INR: 'in', KRW: 'kr', RUB: 'ru', SAR: 'sa', AED: 'ae', EGP: 'eg', HUF: 'hu', CZK: 'cz', ILS: 'il', THB: 'th', IDR: 'id', MYR: 'my', PHP: 'ph', TWD: 'tw', KWD: 'kw', QAR: 'qa', TND: 'tn', DZD: 'dz', NGN: 'ng', KES: 'ke', PKR: 'pk', CLP: 'cl', COP: 'co', ARS: 'ar', BHD: 'bh', OMR: 'om', JOD: 'jo' };
  function letterBadge(t, cls) {
    var d = document.createElement('span'); d.className = 'lgt' + (cls ? ' ' + cls : '');
    var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360;
    d.style.background = 'hsl(' + h + ',55%,42%)'; d.textContent = t.charAt(0); return d;
  }
  function logoImg(src, txt, cls) {
    var i = document.createElement('img'); i.src = src; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; if (cls) i.className = cls;
    i.onerror = function () { if (i.parentNode) i.parentNode.replaceChild(letterBadge(txt, cls), i); };
    return i;
  }
  function marketLogo(src, s) {
    var box = document.createElement('span'); box.className = 'lg';
    if (src === 'f') {
      var b = s.slice(0, 3), q = s.slice(3, 6);
      if (/^X(AU|AG|PT|PD)$/.test(b)) { box.appendChild(logoImg('logos/coins/' + b.toLowerCase() + '.svg', b.slice(1))); return box; }
      box.className = 'lg pair';
      box.appendChild(CC[q] ? logoImg('logos/flags/' + CC[q] + '.svg', q, 'q') : letterBadge(q, 'q'));
      box.appendChild(CC[b] ? logoImg('logos/flags/' + CC[b] + '.svg', b, 'b') : letterBadge(b, 'b'));
      return box;
    }
    var base = s.replace(/(USDT|USDC|FDUSD|BUSD|TUSD|BTC|ETH|BNB)$/, '') || s;
    box.appendChild(logoImg('logos/coins/' + base.toLowerCase() + '.svg', base));
    return box;
  }
  function withLogo(row, src, s) {
    var left = row.firstElementChild, wrap = document.createElement('div'); wrap.className = 'lft';
    row.insertBefore(wrap, left); wrap.appendChild(marketLogo(src, s)); wrap.appendChild(left);
  }
  function mname(m) { return m.s.indexOf('XAU') === 0 ? tx('gold') : m.s.indexOf('XAG') === 0 ? tx('silver') : m.n; }
  function applyStatic() {
    document.title = 'TradeApp';
    $('h1').textContent = tx('title'); $('hint').textContent = tx('hint');
    $('banner').innerHTML = tx('bannerA') + ' <button id="bannerb">' + tx('bannerB') + '</button>';
    $('bannerb').onclick = openSettings;
    $('t-watch').textContent = tx('tabWatch'); $('t-chart').textContent = tx('tabChart'); $('t-explore').textContent = tx('tabExplore');
    $('t-community').textContent = tx('tabComm'); $('t-menu').textContent = tx('tabMenu');
    $('exh').textContent = tx('tabExplore'); $('cmh').textContent = tx('tabComm'); $('mh').textContent = tx('tabMenu');
    $('rpbuy').textContent = tx('buy'); $('rpsell').textContent = tx('sell'); $('rpcl').textContent = tx('closeP');
    $('soon').textContent = tx('soon'); $('commd').textContent = tx('commD'); $('disc').textContent = tx('disc');
  }
  function openLang() {
    var h = '<h2>🌐 ' + tx('langT') + '</h2>';
    LANGS.forEach(function (l) { h += '<div class="tg lg" data-l="' + l[0] + '"><span>' + l[1] + '</span><span>' + (l[0] === LANG ? '✓' : '') + '</span></div>'; });
    openSheet(h, function (sh) {
      sh.querySelectorAll('.lg').forEach(function (r) { r.style.cursor = 'pointer'; r.onclick = function () { lsSet('lang', r.dataset.l); location.reload(); }; });
    });
  }

  // ---------- bottom sheet ----------
  function openSheet(html, onOpen) {
    $('sheet').className = 'sheet'; $('sheet').innerHTML = html; $('bg').style.display = 'flex';
    if (onOpen) onOpen($('sheet'));
  }
  function closeSheet() { $('bg').style.display = 'none'; $('sheet').innerHTML = ''; $('sheet').className = 'sheet'; }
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
      row.querySelector('.nm').textContent = mname(m);
      withLogo(row, m.src, m.s);
      row.querySelector('.pr').textContent = t ? fmt(t.p) : '...';
      var ch = row.querySelector('.ch'); ch.className = 'ch num ' + (up ? 'up' : 'dn');
      ch.textContent = t ? (t.c >= 0 ? '+' : '') + t.c.toFixed(2) + '%' : '';
      var timer = null, long = false;
      row.addEventListener('touchstart', function () {
        long = false; timer = setTimeout(function () { long = true; if (confirm(tx('rm').replace('{n}', m.l))) removeMarket(m); }, 600);
      }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(function (ev) { row.addEventListener(ev, function () { clearTimeout(timer); }, { passive: true }); });
      row.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      row.addEventListener('click', function () { if (!long) location.hash = 'c-' + m.src + '-' + m.s; });
      el.appendChild(row);
    });
  }
  var pending = false;
  function scheduleRender() { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; if (view === 'watch') render(); }); } }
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
  // Twelve Data free plan = 8 credits/minute: keep a shared budget (also across page reloads)
  function tdAllow(cost) {
    var now = Date.now(), log = lsGet('td.log', []).filter(function (x) { return now - x.t < 60000; });
    var used = log.reduce(function (a, x) { return a + x.c; }, 0);
    if (used + cost > 7) { lsSet('td.log', log); return false; }
    log.push({ t: now, c: cost }); lsSet('td.log', log); return true;
  }
  function tdWait(cost, tries) {
    return new Promise(function (res) {
      (function go(n) { if (tdAllow(cost) || n <= 0) res(); else setTimeout(function () { go(n - 1); }, 4000); })(tries || 15);
    });
  }
  function pollForex() {
    clearTimeout(fxTimer);
    var fs = list.filter(function (m) { return m.src === 'f'; });
    var key = getKey();
    if (!fs.length || !key || view !== 'watch' || document.hidden) { fxTimer = setTimeout(pollForex, 5000); return; }
    var last = lsGet('td.lastq', 0);
    if (Date.now() - last < 60000) { fxTimer = setTimeout(pollForex, Math.max(2000, 60000 - (Date.now() - last) + 500)); return; }
    if (!tdAllow(fs.length)) { fxTimer = setTimeout(pollForex, 10000); return; }
    lsSet('td.lastq', Date.now());
    var url = TD + '/quote?symbol=' + fs.map(function (m) { return tdSym(m.s); }).join(',') + '&apikey=' + encodeURIComponent(key);
    fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.status === 'error' && d.code) {
        // rate limit: stay silent and retry later; show other errors as they are
        $('err').textContent = d.code === 429 ? '' : 'Twelve Data: ' + (d.message || d.code);
        return;
      }
      $('err').textContent = '';
      var map = (d && d.symbol) ? (function () { var o = {}; o[d.symbol] = d; return o; })() : d;
      fs.forEach(function (m) {
        var q = map[tdSym(m.s)];
        if (q && q.close) ticks['f:' + m.s] = { p: +q.close, c: +q.percent_change || 0 };
        else if (q && q.status === 'error' && q.code !== 429) $('err').textContent = tdSym(m.s) + ': ' + (q.message || 'error');
      });
      scheduleRender();
    }).catch(function () {}).then(function () { fxTimer = setTimeout(pollForex, 30000); });
  }

  // ---------- add market / settings sheets ----------
  $('addb').onclick = function () { openSearch('add'); };

  function chipsHtml(arr, src) {
    return arr.map(function (s) {
      var has = list.some(function (m) { return m.src === src && m.s === s; });
      return '<button class="chip' + (has ? ' has' : '') + '" data-src="' + src + '" data-s="' + s + '">' + (src === 'f' ? tdSym(s) : s) + '</button>';
    }).join('');
  }
  function openAdd() {
    openSheet('<h2>' + tx('addT') + '</h2>' +
      '<div class="line"><input type="text" id="ns" placeholder="' + tx('addPh') + '" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="btn" id="nsb">' + tx('addB') + '</button></div>' +
      '<div class="msg" id="nsm"></div>' +
      '<p>' + tx('crypto') + '</p><div class="chips">' + chipsHtml(EXTRA_CRYPTO, 'b') + '</div>' +
      '<p>' + tx('fxT') + '</p><div class="chips">' + chipsHtml(EXTRA_FOREX, 'f') + '</div>',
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
    if (list.some(function (x) { return mk(x) === mk(m); })) { msg.style.color = 'var(--dn)'; msg.textContent = tx('exists'); return; }
    msg.style.color = 'var(--sub)'; msg.textContent = '...';
    var p;
    if (m.src === 'f') {
      var key = getKey();
      if (!key) { msg.style.color = 'var(--dn)'; msg.textContent = tx('needKey'); return; }
      p = fetch(TD + '/price?symbol=' + tdSym(m.s) + '&apikey=' + encodeURIComponent(key)).then(function (r) { return r.json(); })
        .then(function (d) { if (!d.price) throw new Error(d.message || 'not found'); });
    } else {
      p = fetch(REST + '/api/v3/ticker/price?symbol=' + m.s).then(function (r) { return r.json(); })
        .then(function (d) { if (!d.price) throw new Error('not found'); });
    }
    p.then(function () {
      list.push(m); saveList(); render(); connectTickers(); pollForex();
      msg.style.color = 'var(--up)'; msg.textContent = tx('added') + ' ' + m.l;
      if (chip) chip.classList.add('has');
    }).catch(function (e) { msg.style.color = 'var(--dn)'; msg.textContent = tx('failed') + (e && e.message ? e.message : 'error'); });
  }

  function openSettings() {
    openSheet('<h2>' + tx('setT') + '</h2>' +
      '<p>' + tx('keyD') + '</p>' +
      '<input type="password" id="kk" placeholder="API key" autocomplete="off" spellcheck="false">' +
      '<div class="line"><button class="btn" id="ks">' + tx('save') + '</button><button class="btn g" id="kt">' + tx('test') + '</button><button class="btn g" id="kd">' + tx('del') + '</button></div>' +
      '<div class="msg" id="km"></div>' +
      '<p>' + tx('keyHow') + '</p>',
      function (sh) {
        var inp = sh.querySelector('#kk'), msg = sh.querySelector('#km'); inp.value = getKey();
        sh.querySelector('#ks').onclick = function () { setKey(inp.value.trim()); msg.style.color = 'var(--up)'; msg.textContent = tx('saved'); render(); pollForex(); };
        sh.querySelector('#kd').onclick = function () { setKey(''); inp.value = ''; msg.style.color = 'var(--sub)'; msg.textContent = tx('deleted'); render(); };
        sh.querySelector('#kt').onclick = function () {
          var k = inp.value.trim(); if (!k) { msg.style.color = 'var(--dn)'; msg.textContent = tx('enterKey'); return; }
          msg.style.color = 'var(--sub)'; msg.textContent = '...';
          fetch(TD + '/price?symbol=EUR/USD&apikey=' + encodeURIComponent(k)).then(function (r) { return r.json(); }).then(function (d) {
            if (d.price) { msg.style.color = 'var(--up)'; msg.textContent = tx('keyOk') + '  EUR/USD = ' + d.price; }
            else { msg.style.color = 'var(--dn)'; msg.textContent = d.message || tx('keyBad'); }
          }).catch(function () { msg.style.color = 'var(--dn)'; msg.textContent = tx('connErr'); });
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
  var INDS = [['vol', tx('vol')], ['sma', 'MA 20'], ['ema', 'EMA 50'], ['bb', 'Bollinger Bands'], ['rsi', 'RSI (14)'], ['macd', 'MACD']];

  var palette = false;
  function updateHeader() { if (cur.m) { $('symb').textContent = cur.m.l + ' \u25BE'; $('tfb').textContent = cur.tf + ' \u25BE'; } }
  function openTf() {
    var h = '<h2>' + tx('tfT') + '</h2>';
    TFS.forEach(function (t) { h += '<div class="tg tfr" data-t="' + t + '" style="cursor:pointer"><span class="num">' + t + '</span><span>' + (t === cur.tf ? '\u2713' : '') + '</span></div>'; });
    openSheet(h, function (sh) {
      sh.querySelectorAll('.tfr').forEach(function (r) { r.onclick = function () { cur.tf = r.dataset.t; closeSheet(); updateHeader(); loadChart(); }; });
    });
  }
  function openPick() {
    var h = '<h2>' + tx('title') + '</h2>';
    list.forEach(function (m, i) { h += '<div class="tg pk" data-i="' + i + '" style="cursor:pointer"><span class="num">' + m.l + '</span><span>' + (cur.m && mk(cur.m) === mk(m) ? '\u2713' : '') + '</span></div>'; });
    openSheet(h, function (sh) {
      sh.querySelectorAll('.pk').forEach(function (r) { r.onclick = function () { var m = list[+r.dataset.i]; location.hash = 'c-' + m.src + '-' + m.s; }; });
    });
  }
  function openMore() {
    var inList = cur.m && list.some(function (x) { return mk(x) === mk(cur.m); });
    var rows = [['bt', '🧪 ' + tx('bt')], ['cd', '⏱ ' + tx('cd') + (cdOn ? '  ✓' : '')], ['reset', tx('resetV')], ['clear', tx('clr')]]; if (!inList) rows.push(['add', tx('addL')]);
    var h = '<h2>' + tx('moreT') + '</h2>';
    rows.forEach(function (r) { h += '<div class="tg mr" data-a="' + r[0] + '" style="cursor:pointer"><span>' + r[1] + '</span></div>'; });
    openSheet(h, function (sh) {
      sh.querySelectorAll('.mr').forEach(function (r) {
        r.onclick = function () {
          var a = r.dataset.a; closeSheet();
          if (a === 'reset') { var n = bars.length; chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 110), to: n + 6 }); }
          else if (a === 'clear') clearDraw();
          else if (a === 'add') { list.push(cur.m); saveList(); }
          else if (a === 'bt') openBT();
          else if (a === 'cd') { cdOn = !cdOn; lsSet('cd.on', cdOn); }
        };
      });
    });
  }
  function togglePalette(on) {
    palette = on; $('tools').style.display = on ? 'flex' : 'none'; $('ibd').classList.toggle('on', on);
    if (!on && tool) setTool(null);
    buildTools(); fit();
  }
  var tool = null, TOOLS = [['tl', tx('tl')], ['hl', tx('hl')], ['rect', tx('rect')], ['circ', '◯ ' + tx('circ')], ['fib', tx('fib')], ['long', '▲ ' + tx('lng')], ['short', '▼ ' + tx('sht')]];
  var NPTS = { hl: 1, tl: 2, rect: 2, circ: 2, fib: 2, long: 3, short: 3 };
  var cursor = null, pts = [], drag = null;
  function buildTools() {
    var box = $('tools'); box.innerHTML = '';
    TOOLS.forEach(function (t) {
      var b = document.createElement('button'); b.className = 'tb' + (tool === t[0] ? ' on' : ''); b.textContent = t[1];
      b.onclick = function () { setTool(tool === t[0] ? null : t[0]); };
      box.appendChild(b);
    });
  }
  function toolHint() {
    if (!tool) return '';
    if (tool === 'rpsel') return tx('hintRp');
    if (!pts.length) return tx('hintC');
    if (tool === 'long' || tool === 'short') return pts.length === 1 ? tx('hintP2') : tx('hintP3');
    return tx('hintPt2');
  }
  function setTool(t) {
    tool = t; draft = null; pts = []; drag = null; dirty = true;
    $('ov').style.pointerEvents = t ? 'auto' : 'none';
    if (t && t !== 'rpsel' && chart) {
      // start the cursor near the last price, a bit left of the last candle
      var W = chart.timeScale().width(), H = paneH(), y = bars.length ? candle.priceToCoordinate(bars[bars.length - 1].close) : null;
      cursor = { x: W * 0.6, y: y == null ? H / 2 : Math.max(20, Math.min(H - 20, y)) };
    }
    var hb = $('hintbar');
    hb.style.display = t ? 'block' : 'none';
    hb.textContent = toolHint();
    buildTools(); fit();
  }
  function cursorPt() {
    if (!cursor) return null;
    var lg = chart.timeScale().coordinateToLogical(cursor.x), p = candle.coordinateToPrice(cursor.y);
    if (lg == null || p == null) return null;
    return { t: idxToTime(lg), p: p };
  }
  function finishShape(P) {
    if (tool === 'hl') return { type: 'hl', p: P[0].p };
    if (NPTS[tool] === 2) return { type: tool, a: P[0], b: P[1] };
    var endT = P[1] ? P[1].t : P[0].t;
    if (endT <= P[0].t + step()) endT = P[0].t + 20 * step();
    var tp = P[1].p, sl = P[2] ? P[2].p : P[0].p - (tp - P[0].p);
    return { type: tool, a: P[0], b: { t: endT }, tp: tp, sl: sl };
  }
  function buildDraft() {
    if (!tool || tool === 'rpsel') return null;
    var c = cursorPt(); if (!c) return null;
    var P = pts.concat([c]);
    if (tool === 'hl') return finishShape(P);
    if (P.length < 2) return null;
    return finishShape(P);
  }
  function placePoint() {
    var c = cursorPt(); if (!c) return;
    pts.push(c);
    if (pts.length >= NPTS[tool]) { drawings.push(finishShape(pts)); saveDraw(); setTool(null); return; }
    $('hintbar').textContent = toolHint(); dirty = true;
  }
  function openInd() {
    var h = '<h2>' + tx('indT') + '</h2>';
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
      layout: { background: { type: 'solid', color: '#0b0e14' }, textColor: '#aab2c5', attributionLogo: false, panes: { separatorColor: '#222a38' } },
      grid: { vertLines: { color: '#151a24' }, horzLines: { color: '#151a24' } },
      rightPriceScale: { borderColor: '#222a38' },
      timeScale: { borderColor: '#222a38', timeVisible: true, secondsVisible: false, rightOffset: 6 }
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
    status('...'); $('big').textContent = '...'; if (btRes) closeBT();
    drawings = lsGet(dkey(), []); draft = null; dirty = true;
    if (rp) { startReplay(rp.all[rp.i].time + TFSEC[rp.tf] - 1, null, rp.m === mk(m)); return; }
    if (m.src === 'b') {
      fetch(REST + '/api/v3/klines?symbol=' + m.s + '&interval=' + tf + '&limit=500').then(function (r) { return r.json(); }).then(function (d) {
        if (my !== token) return;
        setBars(d.map(function (k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; }));
        connectKline(m, tf, my);
      }).catch(function () { status(tx('loadErr'), 'var(--dn)'); });
    } else {
      var key = getKey();
      if (!key) { status(tx('needKeyChart'), 'var(--dn)'); setBars([]); return; }
      tdWait(1).then(function () { return my === token ? tdSeries(m, tf, 500, key) : []; }).then(function (arr) {
        if (my !== token) return;
        setBars(arr); status(tx('upd'), 'var(--up)');
        (function loop() {
          pollT = setTimeout(function () {
            if (my !== token) return;
            (tdAllow(1) ? tdSeries(m, tf, 2, key) : Promise.resolve([])).then(function (a) { if (my === token) { a.forEach(applyBar); status(tx('upd'), 'var(--up)'); } })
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
      var dd = JSON.parse(e.data), k = dd.k; if (dd.E) srvOff = dd.E - Date.now();
      applyBar({ time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v });
    };
    ws.onclose = function () {
      if (ws._stop) return;
      status(tx('recon'), 'var(--dn)');
      setTimeout(function () { if (my === token) connectKline(m, tf, my); }, Math.min(10000, 1000 * ++cretry));
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }

  // ---------- drawings ----------
  var drawings = [], draft = null, dirty = true, lastSig = '', raf = 0;
  function dkey() { return 'draw.v1.' + mk(cur.m) + '.' + cur.tf; }
  function saveDraw() { lsSet(dkey(), drawings); }
  function undoDraw() { drawings.pop(); saveDraw(); dirty = true; }
  function clearDraw() { if (drawings.length && confirm(tx('clrQ'))) { drawings = []; saveDraw(); dirty = true; } }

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
    try { ctx.direction = 'ltr'; } catch (e) {} ctx.textAlign = 'left';
    var W = chart.timeScale().width(), H = paneH();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    var dr = buildDraft(), all = drawings.concat(dr ? [dr] : []);
    all.forEach(function (d) { drawOne(ctx, d, W); });
    pts.forEach(function (p) { var q = toXY(p); if (q) dot(ctx, q, '#ffffff'); });
    if (tool && tool !== 'rpsel' && cursor) drawCursor(ctx, W, H);
    ctx.restore();
  }
  function drawCursor(ctx, W, H) {
    var x = cursor.x, y = cursor.y;
    ctx.strokeStyle = 'rgba(230,233,240,.55)'; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.setLineDash([]);
    // price label on the right edge
    var p = candle.coordinateToPrice(y);
    if (p != null) {
      var s = fmt(p); ctx.font = 'bold 11px sans-serif'; var tw = ctx.measureText(s).width + 10;
      ctx.fillStyle = '#2962ff'; ctx.fillRect(W - tw, y - 9, tw, 18); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(s, W - tw + 5, y);
    }
    // mouse-pointer arrow with its tip on the point
    ctx.save(); ctx.translate(x, y); ctx.scale(1.25, 1.25);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.2, 13); ctx.lineTo(7.2, 19.6); ctx.lineTo(10, 18.4); ctx.lineTo(7.1, 11.9); ctx.lineTo(12.6, 11.9); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  function dot(ctx, p, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.2832); ctx.fill(); }
  function tX(t) { return chart.timeScale().logicalToCoordinate(timeToIdx(t)); }
  function drawOne(ctx, d, W) {
    ctx.lineWidth = 2; ctx.font = '11px sans-serif'; ctx.textBaseline = 'bottom';
    if (d.type === 'hl') {
      var y = candle.priceToCoordinate(d.p); if (y == null) return;
      ctx.strokeStyle = '#ffb300'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.fillStyle = '#ffb300'; ctx.fillText(fmt(d.p), 6, y - 3); return;
    }
    if (d.type === 'long' || d.type === 'short') { drawPos(ctx, d); return; }
    var a = toXY(d.a), b = toXY(d.b); if (!a || !b) return;
    if (d.type === 'tl') {
      ctx.strokeStyle = '#2962ff'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      dot(ctx, a, '#2962ff'); dot(ctx, b, '#2962ff');
    } else if (d.type === 'rect') {
      ctx.fillStyle = 'rgba(41,98,255,.15)'; ctx.strokeStyle = '#2962ff';
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    } else if (d.type === 'circ') {
      var r = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.fillStyle = 'rgba(224,64,251,.12)'; ctx.strokeStyle = '#e040fb';
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, 6.2832); ctx.fill(); ctx.stroke();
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
  // long / short position: entry, take profit, stop loss, risk:reward
  function drawPos(ctx, d) {
    var x1 = tX(d.a.t), x2 = tX(d.b.t), ye = candle.priceToCoordinate(d.a.p), yt = candle.priceToCoordinate(d.tp), ys = candle.priceToCoordinate(d.sl);
    if (x1 == null || x2 == null || ye == null || yt == null || ys == null) return;
    var L = Math.min(x1, x2), w = Math.max(16, Math.abs(x2 - x1)), dir = d.type === 'long' ? 1 : -1, e = d.a.p;
    ctx.fillStyle = 'rgba(38,166,154,.28)'; ctx.fillRect(L, Math.min(ye, yt), w, Math.abs(yt - ye));
    ctx.fillStyle = 'rgba(239,83,80,.28)'; ctx.fillRect(L, Math.min(ye, ys), w, Math.abs(ys - ye));
    ctx.strokeStyle = '#8b93a7'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(L, ye); ctx.lineTo(L + w, ye); ctx.stroke();
    var tpP = dir * (d.tp - e) / e * 100, slP = dir * (d.sl - e) / e * 100, rr = Math.abs(d.sl - e) > 0 ? Math.abs(d.tp - e) / Math.abs(d.sl - e) : 0;
    ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#fff';
    function lab(txt, y, above) { ctx.textBaseline = above ? 'bottom' : 'top'; ctx.fillText(txt, L + 4, above ? y - 3 : y + 3); }
    lab('TP ' + fmt(d.tp) + '  ' + (tpP >= 0 ? '+' : '') + tpP.toFixed(2) + '%', yt, yt < ye);
    lab('SL ' + fmt(d.sl) + '  ' + (slP >= 0 ? '+' : '') + slP.toFixed(2) + '%', ys, ys < ye);
    ctx.textBaseline = 'bottom'; ctx.fillStyle = '#e6e9f0';
    ctx.fillText((dir === 1 ? '▲ ' : '▼ ') + fmt(e) + '   R:R ' + rr.toFixed(2), L + 4, (yt < ye) === (ys < ye) ? ye - 3 : (yt < ye ? ye + 15 : ye - 3));
  }
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!chart || view !== 'chart' || !cur.m) return;
    var r = chart.timeScale().getVisibleLogicalRange(), ref = bars.length ? bars[bars.length - 1].close : 1;
    var sig = [r ? r.from.toFixed(2) : 0, r ? r.to.toFixed(2) : 0, candle.priceToCoordinate(ref), candle.priceToCoordinate(ref * 1.01), $('c').clientWidth, $('c').clientHeight, drawings.length, paneH()].join('|');
    if (sig !== lastSig || dirty) { lastSig = sig; dirty = false; redraw(); }
    updateCountdown();
  }
  function evPt(e) {
    var rc = $('ov').getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
    var lg = chart.timeScale().coordinateToLogical(x), p = candle.coordinateToPrice(y);
    if (lg == null || p == null || y > paneH()) return null;
    return { t: idxToTime(lg), p: p, x: x, y: y, lg: lg };
  }
  (function bindOverlay() {
    var ov = $('ov');
    ov.addEventListener('pointerdown', function (e) {
      if (!tool || !bars.length) return; e.preventDefault();
      if (tool === 'rpsel') {
        var p = evPt(e); if (!p) return;
        var i = Math.max(0, Math.min(bars.length - 2, Math.round(p.lg)));
        setTool(null); startReplay(bars[i].time, null, false); return;
      }
      if (!cursor) return;
      drag = { fx: e.clientX, fy: e.clientY, cx: cursor.x, cy: cursor.y, moved: false };
      try { ov.setPointerCapture(e.pointerId); } catch (x) {}
    });
    ov.addEventListener('pointermove', function (e) {
      if (!drag) return; e.preventDefault();
      var dx = e.clientX - drag.fx, dy = e.clientY - drag.fy;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      var W = chart.timeScale().width(), H = paneH();
      cursor.x = Math.max(0, Math.min(W - 1, drag.cx + dx)); cursor.y = Math.max(0, Math.min(H - 1, drag.cy + dy));
      dirty = true;
    });
    function end() { if (!drag) return; var tap = !drag.moved; drag = null; if (tap) placePoint(); dirty = true; }
    ov.addEventListener('pointerup', end);
    ov.addEventListener('pointercancel', function () { drag = null; });
  })();

  // ---------- explore ----------
  var exTab = 'gain', exData = null, exAt = 0;
  function buildSeg() {
    var box = $('exseg'); box.innerHTML = '';
    [['gain', tx('gain')], ['lose', tx('lose')], ['vol', tx('vol')]].forEach(function (x) {
      var b = document.createElement('button'); b.className = 'tb' + (exTab === x[0] ? ' on' : ''); b.textContent = x[1];
      b.onclick = function () { exTab = x[0]; buildSeg(); renderExplore(); };
      box.appendChild(b);
    });
  }
  function loadExplore() {
    buildSeg();
    if (exData && Date.now() - exAt < 60000) { renderExplore(); return; }
    $('exl').innerHTML = '<div class="hint">...</div>';
    fetch(REST + '/api/v3/ticker/24hr').then(function (r) { return r.json(); }).then(function (a) {
      exData = a.filter(function (x) { return /USDT$/.test(x.symbol) && !/^(USDC|FDUSD|TUSD|BUSD|USDP|EUR|AEUR|DAI|USDE|XUSD|USD1)/.test(x.symbol) && +x.quoteVolume > 2e6; })
        .map(function (x) { return { s: x.symbol, p: +x.lastPrice, c: +x.priceChangePercent, v: +x.quoteVolume }; });
      exAt = Date.now(); if (view === 'explore') renderExplore();
    }).catch(function () { $('exl').innerHTML = '<div class="hint">' + tx('connErr') + '</div>'; });
  }
  function renderExplore() {
    var box = $('exl'); box.innerHTML = ''; if (!exData) return;
    var arr = exData.slice().sort(function (a, b) { return exTab === 'gain' ? b.c - a.c : exTab === 'lose' ? a.c - b.c : b.v - a.v; }).slice(0, 30);
    arr.forEach(function (x) {
      var m = makeMarket('b', x.s), up = x.c >= 0, row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div><div class="sym num"></div><div class="nm num"></div></div><div><div class="pr num"></div><div class="ch num"></div></div>';
      withLogo(row, 'b', x.s);
      row.querySelector('.sym').textContent = m.l;
      row.querySelector('.nm').textContent = tx('vol') + ' ' + (x.v >= 1e9 ? (x.v / 1e9).toFixed(2) + 'B' : (x.v / 1e6).toFixed(1) + 'M');
      row.querySelector('.pr').textContent = fmt(x.p);
      var ch = row.querySelector('.ch'); ch.className = 'ch num ' + (up ? 'up' : 'dn'); ch.textContent = (up ? '+' : '') + x.c.toFixed(2) + '%';
      row.onclick = function () { location.hash = 'c-b-' + x.s; };
      box.appendChild(row);
    });
  }

  // ---------- menu / about ----------
  function buildMenu() {
    var box = $('menul'); box.innerHTML = '';
    var cl = LANGS.filter(function (l) { return l[0] === LANG; })[0][1];
    [['🌐', tx('langT'), cl, openLang], ['🔑', tx('setT'), 'Twelve Data', openSettings], ['ℹ️', tx('about'), '', openAbout]].forEach(function (x) {
      var row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<div class="sym"></div><div class="nm"></div>';
      row.querySelector('.sym').textContent = x[0] + '  ' + x[1]; row.querySelector('.nm').textContent = x[2];
      row.onclick = x[3]; box.appendChild(row);
    });
  }
  function openAbout() {
    openSheet('<h2>' + tx('about') + '</h2><p style="display:flex;align-items:center;gap:12px"><img src="icon.svg" width="48" height="48" alt=""><b>TradeApp</b></p>' +
      '<p>Charts: <a href="https://www.tradingview.com/" target="_blank" rel="noopener" style="color:var(--ac)">TradingView Lightweight Charts™</a><br>Crypto: Binance<br>Forex: Twelve Data<br>Icons: circle-flags (MIT), cryptocurrency-icons (CC0)</p>' +
      '<p>' + tx('disc') + '</p>');
  }

  // ---------- candle countdown (time left until the current candle closes) ----------
  var srvOff = 0, cdOn = lsGet('cd.on', true), cdLast = '', cdPos = '';
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function cdText() {
    if (!bars.length) return '';
    var end = (bars[bars.length - 1].time + step()) * 1000, left = Math.floor((end - (Date.now() + srvOff)) / 1000);
    if (left < 0) left = 0;
    var h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s = left % 60;
    return (h ? pad2(h) + ':' : '') + pad2(m) + ':' + pad2(s);
  }
  function updateCountdown() {
    var el = $('cd');
    if (!cdOn || rp || !bars.length || !chart) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    var last = bars[bars.length - 1], y = candle.priceToCoordinate(last.close);
    if (y == null) { el.style.display = 'none'; return; }
    var t = cdText(); if (t !== cdLast) { el.textContent = t; cdLast = t; }
    var w = 0; try { w = chart.priceScale('right').width(); } catch (e) {}
    var H = paneH(), top = Math.max(0, Math.min(H - 18, y + 10));
    var pos = [chart.timeScale().width(), w, Math.round(top), last.close >= last.open].join('|');
    if (pos !== cdPos) {
      cdPos = pos;
      el.style.left = chart.timeScale().width() + 'px'; el.style.width = w + 'px'; el.style.top = Math.round(top) + 'px';
      el.style.background = last.close >= last.open ? '#26a69a' : '#ef5350';
    }
    el.style.display = 'block';
  }

  // ---------- symbol search (all crypto pairs + forex & metals) ----------
  var CUR = { USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen', CHF: 'Swiss Franc', CAD: 'Canadian Dollar', AUD: 'Australian Dollar', NZD: 'New Zealand Dollar', MAD: 'Moroccan Dirham', TRY: 'Turkish Lira', ZAR: 'South African Rand', MXN: 'Mexican Peso', SGD: 'Singapore Dollar', HKD: 'Hong Kong Dollar', NOK: 'Norwegian Krone', SEK: 'Swedish Krona', DKK: 'Danish Krone', PLN: 'Polish Zloty', CNH: 'Chinese Yuan', INR: 'Indian Rupee', SAR: 'Saudi Riyal', AED: 'UAE Dirham', EGP: 'Egyptian Pound', XAU: 'Gold', XAG: 'Silver', XPT: 'Platinum', XPD: 'Palladium' };
  var FX_ALL = ['XAUUSD', 'XAGUSD', 'XPTUSD', 'XPDUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'AUDUSD', 'NZDUSD',
    'EURGBP', 'EURJPY', 'EURCHF', 'EURCAD', 'EURAUD', 'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPCAD', 'GBPAUD', 'GBPNZD',
    'AUDJPY', 'AUDCAD', 'AUDCHF', 'AUDNZD', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY',
    'USDMAD', 'EURMAD', 'USDTRY', 'EURTRY', 'USDZAR', 'USDMXN', 'USDSGD', 'USDHKD', 'USDNOK', 'USDSEK', 'USDDKK', 'USDPLN', 'USDCNH', 'USDINR', 'USDSAR', 'USDAED', 'USDEGP', 'XAUEUR'];
  var t24 = null, t24At = 0, t24P = null;
  function get24() {
    if (t24 && Date.now() - t24At < 60000) return Promise.resolve(t24);
    if (t24P) return t24P;
    t24P = fetch(REST + '/api/v3/ticker/24hr').then(function (r) { return r.json(); }).then(function (a) {
      t24 = a; t24At = Date.now(); t24P = null; return a;
    }, function (e) { t24P = null; throw e; });
    return t24P;
  }
  function cryptoUniverse(a) {
    return a.filter(function (x) { return /USDT$/.test(x.symbol) && +x.quoteVolume > 0 && +x.count > 0 && !/^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|USDE|XUSD|USD1|EUR|AEUR)USDT$/.test(x.symbol); })
      .map(function (x) { return { src: 'b', s: x.symbol, p: +x.lastPrice, c: +x.priceChangePercent, v: +x.quoteVolume }; })
      .sort(function (a, b) { return b.v - a.v; });
  }
  function fxName(s) {
    var a = CUR[s.slice(0, 3)] || s.slice(0, 3), b = CUR[s.slice(3)] || s.slice(3), q = s.slice(3) === 'USD' ? '' : ' · ' + s.slice(3);
    return s.indexOf('XAU') === 0 ? tx('gold') + q : s.indexOf('XAG') === 0 ? tx('silver') + q : a + ' / ' + b;
  }
  var ALIAS = { 'ذهب': 'XAU', 'الذهب': 'XAU', 'دهب': 'XAU', 'فضة': 'XAG', 'الفضة': 'XAG', 'or': 'XAU', 'oro': 'XAU', 'ouro': 'XAU', 'gold': 'XAU', 'silver': 'XAG', 'درهم': 'MAD', 'دولار': 'USD', 'يورو': 'EUR', 'بيتكوين': 'BTC', 'اوقية': 'XAU' };
  function inList(src, s) { return list.some(function (x) { return x.src === src && x.s === s; }); }
  function toggleList(src, s) {
    if (inList(src, s)) list = list.filter(function (x) { return !(x.src === src && x.s === s); });
    else list.push(makeMarket(src, s));
    saveList(); if (view === 'watch') { render(); connectTickers(); pollForex(); }
  }
  function openSearch(mode) {
    var tab = 'all', crypto = [], q = '';
    openSheet('<h2>' + (mode === 'add' ? tx('addT') : tx('title')) + '</h2>' +
      '<input type="search" id="sq" placeholder="' + tx('srch') + '" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
      '<div class="row2" id="sseg" style="padding:10px 0 8px"></div><div class="msg" id="sm" style="padding:0 2px"></div><div id="sres"></div>', function (sh) {
      sh.classList.add('tall');
      var inp = sh.querySelector('#sq'), res = sh.querySelector('#sres'), msg = sh.querySelector('#sm');
      function seg() {
        var box = sh.querySelector('#sseg'); box.innerHTML = '';
        [['all', tx('all')], ['b', tx('crypto')], ['f', tx('fx')]].forEach(function (x) {
          var b = document.createElement('button'); b.className = 'tb' + (tab === x[0] ? ' on' : ''); b.textContent = x[1];
          b.onclick = function () { tab = x[0]; seg(); draw(); }; box.appendChild(b);
        });
      }
      function row(it) {
        var r = document.createElement('div'); r.className = 'srow';
        var nm = it.src === 'f' ? fxName(it.s) : makeMarket('b', it.s).n;
        r.innerHTML = '<div class="l"><div class="sym"><span class="num"></span></div><div class="nm"></div></div><div class="r"><div class="pr num"></div><div class="ch num"></div></div><button class="addx"></button>';
        r.querySelector('.sym .num').textContent = it.src === 'f' ? tdSym(it.s) : makeMarket('b', it.s).l;
        r.querySelector('.sym').insertAdjacentHTML('beforeend', '<span class="badge">' + (it.src === 'f' ? (/^X(AU|AG|PT|PD)/.test(it.s) ? 'METAL' : 'FX') : 'CRYPTO') + '</span>');
        r.querySelector('.nm').textContent = nm;
        r.insertBefore(marketLogo(it.src, it.s), r.firstChild);
        if (it.p != null) {
          r.querySelector('.pr').textContent = fmt(it.p);
          var ch = r.querySelector('.ch'); ch.className = 'ch num ' + (it.c >= 0 ? 'up' : 'dn'); ch.textContent = (it.c >= 0 ? '+' : '') + it.c.toFixed(2) + '%';
        }
        var bt = r.querySelector('.addx');
        function paint() { var on = inList(it.src, it.s); bt.className = 'addx' + (on ? ' in' : ''); bt.textContent = on ? '✓' : '+'; }
        paint();
        bt.onclick = function (e) { e.stopPropagation(); toggleList(it.src, it.s); paint(); };
        r.onclick = function () {
          if (mode === 'add') { toggleList(it.src, it.s); paint(); }
          else location.hash = 'c-' + it.src + '-' + it.s;
        };
        return r;
      }
      function sec(t) { var d = document.createElement('div'); d.className = 'sec'; d.textContent = t; res.appendChild(d); }
      function draw() {
        res.innerHTML = ''; msg.textContent = '';
        var raw = q.trim(), lw = raw.toLowerCase(), key = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
        Object.keys(ALIAS).forEach(function (a) { if (lw === a || (lw.length >= 3 && a.indexOf(lw) === 0)) key = ALIAS[a]; });
        if (!raw && mode === 'pick' && list.length) {
          sec(tx('tabWatch'));
          list.forEach(function (m) { var t = ticks[mk(m)]; res.appendChild(row({ src: m.src, s: m.s, p: t ? t.p : null, c: t ? t.c : 0 })); });
        }
        var fx = FX_ALL.map(function (s) { return { src: 'f', s: s }; }), out = [];
        function hit(it) {
          if (!key && !lw) return true;
          var nm = (it.src === 'f' ? fxName(it.s) : '').toLowerCase();
          return (key && it.s.indexOf(key) > -1) || (lw.length >= 2 && nm.indexOf(lw) > -1);
        }
        function rank(it) { return it.s.indexOf(key) === 0 ? 0 : 1; }
        var cs = tab === 'f' ? [] : crypto.filter(hit), fs = tab === 'b' ? [] : fx.filter(hit);
        if (key) { cs.sort(function (a, b) { return rank(a) - rank(b) || b.v - a.v; }); fs.sort(function (a, b) { return rank(a) - rank(b); }); }
        if (tab === 'all' && !key) out = fs.slice(0, 7).concat(cs.slice(0, 60)).concat(fs.slice(7));
        else if (tab === 'all') out = fs.concat(cs);
        else out = tab === 'f' ? fs : cs;
        if (raw || mode === 'add' || !list.length) { } else sec(tx('all'));
        var frag = document.createDocumentFragment();
        out.slice(0, 120).forEach(function (it) { frag.appendChild(row(it)); });
        res.appendChild(frag);
        if (!crypto.length && tab !== 'f') { var w = document.createElement('div'); w.className = 'hint'; w.textContent = '...'; res.appendChild(w); }
        if (!out.length && crypto.length) {
          var e = document.createElement('div'); e.className = 'hint'; e.textContent = tx('noRes'); res.appendChild(e);
        }
        // custom symbol not in the lists (e.g. ETHBTC, or a rare forex pair)
        if (key.length >= 5 && !out.some(function (it) { return it.s === key; })) {
          var b = document.createElement('button'); b.className = 'btn g'; b.style.margin = '12px 16px'; b.textContent = tx('addCustom').replace('{s}', key);
          b.onclick = function () {
            var src = (raw.indexOf('/') > -1 && key.length === 6) || (key.length === 6 && !/(USDT|USDC|BTC|ETH|BNB)$/.test(key)) ? 'f' : 'b';
            addMarket(makeMarket(src, key), msg, null);
          };
          res.appendChild(b);
        }
      }
      inp.addEventListener('input', function () { q = inp.value; draw(); });
      seg(); draw();
      get24().then(function (a) { crypto = cryptoUniverse(a); if ($('sres') === res) draw(); }).catch(function () { msg.style.color = 'var(--dn)'; msg.textContent = tx('connErr'); });
      if (mode === 'add') setTimeout(function () { try { inp.focus(); } catch (e) {} }, 50);
    });
  }

  // ---------- backtest ----------
  var STRATS = ['ma', 'rsi', 'macd', 'bb', 'brk'];
  var BT_DEF = { st: 'ma', fast: 9, slow: 21, maT: 'ema', rsiLen: 14, rsiBuy: 30, rsiSell: 70, bbLen: 20, bbDev: 2, brkLen: 20, dir: 'lo', cap: 1000, size: 100, comm: 0.1, sl: 0, tp: 0, nb: 1000 };
  var btCfg = (function () { var c = lsGet('bt.cfg.v1', {}), o = {}; for (var k in BT_DEF) o[k] = c[k] != null ? c[k] : BT_DEF[k]; return o; })();
  var btRes = null, btTab = 'sum', btMk = null;
  function crossUp(a, b, i) { return a[i] != null && b[i] != null && a[i - 1] != null && b[i - 1] != null && a[i - 1] <= b[i - 1] && a[i] > b[i]; }
  function btSignals(B, c) {
    var n = B.length, cl = B.map(function (b) { return b.close; }), sig = new Array(n).fill(0), i;
    function lvl(v) { return cl.map(function () { return v; }); }
    if (c.st === 'ma') {
      var f = c.maT === 'sma' ? sma(cl, c.fast) : ema(cl, c.fast), s = c.maT === 'sma' ? sma(cl, c.slow) : ema(cl, c.slow);
      for (i = 1; i < n; i++) sig[i] = crossUp(f, s, i) ? 1 : crossUp(s, f, i) ? -1 : 0;
    } else if (c.st === 'rsi') {
      var r = rsi(cl, c.rsiLen), lb = lvl(c.rsiBuy), ls = lvl(c.rsiSell);
      for (i = 1; i < n; i++) sig[i] = crossUp(r, lb, i) ? 1 : crossUp(ls, r, i) ? -1 : 0;
    } else if (c.st === 'macd') {
      var m = macd(cl);
      for (i = 1; i < n; i++) sig[i] = crossUp(m.line, m.sig, i) ? 1 : crossUp(m.sig, m.line, i) ? -1 : 0;
    } else if (c.st === 'bb') {
      var bb = boll(cl, c.bbLen, c.bbDev);
      for (i = 1; i < n; i++) sig[i] = crossUp(bb.lo, cl, i) ? 1 : crossUp(cl, bb.up, i) ? -1 : 0;
    } else if (c.st === 'brk') {
      var L = c.brkLen;
      for (i = L; i < n; i++) {
        var hh = -Infinity, ll = Infinity;
        for (var j = i - L; j < i; j++) { if (B[j].high > hh) hh = B[j].high; if (B[j].low < ll) ll = B[j].low; }
        sig[i] = cl[i] > hh ? 1 : cl[i] < ll ? -1 : 0;
      }
    }
    return sig;
  }
  function runBacktest(B, c) {
    var sig = btSignals(B, c), n = B.length, comm = c.comm / 100, eqv = c.cap, pos = null, trades = [], curve = [], peak = c.cap, maxDD = 0, fees = 0;
    function open(dir, px, i) {
      var notional = eqv * c.size / 100, fee = notional * comm;
      eqv -= fee; fees += fee;
      pos = { dir: dir, px: px, qty: notional / px, i: i, fee: fee,
        sl: c.sl > 0 ? px * (1 - dir * c.sl / 100) : null, tp: c.tp > 0 ? px * (1 + dir * c.tp / 100) : null };
    }
    function close(px, i, why) {
      var gross = pos.dir * (px - pos.px) * pos.qty, fee = px * pos.qty * comm;
      eqv += gross - fee; fees += fee;
      var pnl = gross - fee - pos.fee;
      trades.push({ dir: pos.dir, ei: pos.i, xi: i, ep: pos.px, xp: px, pnl: pnl, pct: pnl / (pos.px * pos.qty) * 100, why: why });
      pos = null;
    }
    for (var i = 1; i < n; i++) {
      var b = B[i], s = sig[i - 1];
      if (s) {
        var want = s === 1 ? 1 : (c.dir === 'ls' ? -1 : 0);
        if (pos && pos.dir !== want) close(b.open, i, 'sig');
        if (!pos && want !== 0 && i < n - 1) open(want, b.open, i);
      }
      if (pos) {
        var d = pos.dir, slHit = pos.sl != null && (d === 1 ? b.low <= pos.sl : b.high >= pos.sl), tpHit = pos.tp != null && (d === 1 ? b.high >= pos.tp : b.low <= pos.tp);
        if (slHit) close(d === 1 ? Math.min(b.open, pos.sl) : Math.max(b.open, pos.sl), i, 'SL');
        else if (tpHit) close(d === 1 ? Math.max(b.open, pos.tp) : Math.min(b.open, pos.tp), i, 'TP');
      }
      var mtm = eqv + (pos ? pos.dir * (b.close - pos.px) * pos.qty : 0);
      if (mtm > peak) peak = mtm;
      if (peak > 0) maxDD = Math.max(maxDD, (peak - mtm) / peak * 100);
      curve.push({ time: b.time, value: mtm });
    }
    if (pos) close(B[n - 1].close, n - 1, 'end');
    var wins = trades.filter(function (t) { return t.pnl > 0; }), gp = 0, gl = 0;
    trades.forEach(function (t) { if (t.pnl > 0) gp += t.pnl; else gl -= t.pnl; });
    return {
      trades: trades, curve: curve, net: eqv - c.cap, ret: (eqv - c.cap) / c.cap * 100, n: trades.length,
      win: trades.length ? wins.length / trades.length * 100 : 0, pf: gl > 0 ? gp / gl : (gp > 0 ? Infinity : 0),
      dd: maxDD, avg: trades.length ? (eqv - c.cap) / trades.length : 0, fees: fees,
      bh: n > 1 ? (B[n - 1].close / B[1].open - 1) * 100 : 0, from: B[1] ? B[1].time : 0, to: B[n - 1] ? B[n - 1].time : 0
    };
  }
  function stName(st) { return tx('s_' + st); }
  function stParams(c) {
    return c.st === 'ma' ? c.maT.toUpperCase() + ' ' + c.fast + '/' + c.slow : c.st === 'rsi' ? 'RSI ' + c.rsiLen + ' (' + c.rsiBuy + '/' + c.rsiSell + ')' :
      c.st === 'macd' ? 'MACD 12/26/9' : c.st === 'bb' ? 'BB ' + c.bbLen + ' / ' + c.bbDev : 'Donchian ' + c.brkLen;
  }
  function openBT() {
    var c = JSON.parse(JSON.stringify(btCfg));
    function num(k, label, step) { return '<div class="fld"><span>' + label + '</span><input type="number" inputmode="decimal" data-k="' + k + '" value="' + c[k] + '" step="' + (step || 1) + '"></div>'; }
    function body() {
      var h = '<h2>🧪 ' + tx('bt') + ' <span class="nm num" style="font-size:13px">' + (cur.m ? cur.m.l + ' · ' + cur.tf : '') + '</span></h2>';
      h += '<div class="lbl">' + tx('strat') + '</div><div class="chips" style="direction:inherit">';
      STRATS.forEach(function (s) { h += '<button class="chip stc2" data-s="' + s + '" style="' + (c.st === s ? 'background:var(--ac);border-color:var(--ac)' : '') + '">' + stName(s) + '</button>'; });
      h += '</div>';
      if (c.st === 'ma') h += '<div class="fld"><span>' + tx('pType') + '</span><span class="chips" style="margin:0">' + ['ema', 'sma'].map(function (t) { return '<button class="chip mat" data-t="' + t + '" style="' + (c.maT === t ? 'background:var(--ac);border-color:var(--ac)' : '') + '">' + t.toUpperCase() + '</button>'; }).join('') + '</span></div>' + num('fast', tx('pFast')) + num('slow', tx('pSlow'));
      if (c.st === 'rsi') h += num('rsiLen', tx('pLen')) + num('rsiBuy', tx('pBuy')) + num('rsiSell', tx('pSell'));
      if (c.st === 'bb') h += num('bbLen', tx('pLen')) + num('bbDev', tx('pDev'), 0.1);
      if (c.st === 'brk') h += num('brkLen', tx('pLen'));
      h += '<div class="lbl">' + tx('dir') + '</div><div class="chips" style="direction:inherit">' + [['lo', tx('lo')], ['ls', tx('ls')]].map(function (d) { return '<button class="chip drc" data-d="' + d[0] + '" style="' + (c.dir === d[0] ? 'background:var(--ac);border-color:var(--ac)' : '') + '">' + d[1] + '</button>'; }).join('') + '</div>';
      h += num('cap', tx('cap')) + num('size', tx('size')) + num('comm', tx('comm'), 0.01) + num('sl', tx('sl') + ' <span class="nm">(' + tx('zero') + ')</span>', 0.1) + num('tp', tx('tp') + ' <span class="nm">(' + tx('zero') + ')</span>', 0.1);
      h += '<div class="lbl">' + tx('nb') + '</div><div class="chips">' + [500, 1000, 2000, 5000].map(function (v) { return '<button class="chip nbc" data-n="' + v + '" style="' + (c.nb === v ? 'background:var(--ac);border-color:var(--ac)' : '') + '">' + v + '</button>'; }).join('') + '</div>';
      h += '<div class="msg" id="btm"></div><button class="btn" id="btrun" style="width:100%">' + tx('run') + '</button><p>' + tx('btNote') + '</p>';
      return h;
    }
    function bind(sh) {
      sh.innerHTML = body();
      sh.querySelectorAll('input[data-k]').forEach(function (inp) { inp.oninput = function () { var v = parseFloat(inp.value); if (isFinite(v)) c[inp.dataset.k] = v; }; });
      function pick(sel, attr, key, cast) { sh.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { c[key] = cast ? cast(b.dataset[attr]) : b.dataset[attr]; bind(sh); }; }); }
      pick('.stc2', 's', 'st'); pick('.mat', 't', 'maT'); pick('.drc', 'd', 'dir'); pick('.nbc', 'n', 'nb', Number);
      sh.querySelector('#btrun').onclick = function () {
        var m = sh.querySelector('#btm');
        // sanity limits
        c.fast = Math.max(1, Math.round(c.fast)); c.slow = Math.max(2, Math.round(c.slow)); c.rsiLen = Math.max(2, Math.round(c.rsiLen));
        c.bbLen = Math.max(2, Math.round(c.bbLen)); c.brkLen = Math.max(2, Math.round(c.brkLen));
        c.size = Math.min(100, Math.max(1, c.size)); c.cap = Math.max(1, c.cap); c.comm = Math.max(0, c.comm); c.sl = Math.max(0, c.sl); c.tp = Math.max(0, c.tp);
        btCfg = c; lsSet('bt.cfg.v1', c);
        m.style.color = 'var(--sub)'; m.textContent = '...'; this.disabled = true;
        var btn = this;
        btData(c.nb).then(function (B) {
          if (B.length < 30) throw new Error(tx('loadErr'));
          btRes = runBacktest(B, c); btTab = 'sum';
          closeSheet(); showBT();
        }).catch(function (e) { m.style.color = 'var(--dn)'; m.textContent = String(e && e.message || e); btn.disabled = false; });
      };
    }
    openSheet('', function (sh) { bind(sh); });
  }
  // get N bars of history; if more than the chart has, load them into the chart too
  function btData(N) {
    var m = cur.m, tf = cur.tf, my = token;
    if (!m) return Promise.reject(new Error('-'));
    if (rp) return Promise.resolve(bars.slice(-N));
    if (bars.length >= N || (bars.length && N <= 500)) return Promise.resolve(bars.slice(-N));
    var p;
    if (m.src === 'b') {
      p = (function more(acc) {
        var end = acc.length ? acc[0].time * 1000 - 1 : null, lim = Math.min(1000, N - acc.length);
        return fetch(REST + '/api/v3/klines?symbol=' + m.s + '&interval=' + tf + '&limit=' + lim + (end ? '&endTime=' + end : ''))
          .then(function (r) { return r.json(); }).then(function (d) {
            if (!Array.isArray(d)) throw new Error(tx('loadErr'));
            var arr = d.map(function (k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; });
            acc = arr.concat(acc);
            return (arr.length < lim || acc.length >= N) ? acc : more(acc);
          });
      })([]);
    } else {
      var key = getKey(); if (!key) return Promise.reject(new Error(tx('needKeyChart')));
      p = tdWait(1).then(function () { return tdSeries(m, tf, Math.min(5000, N), key); });
    }
    return p.then(function (arr) {
      if (my !== token) throw new Error('-');
      // keep any newer live bar the chart already has
      var lastT = arr.length ? arr[arr.length - 1].time : 0;
      bars.forEach(function (b) { if (b.time > lastT) arr.push(b); });
      if (bars.length) { var lb = bars[bars.length - 1]; if (arr.length && arr[arr.length - 1].time === lb.time) arr[arr.length - 1] = lb; }
      setBars(arr); dirty = true;
      return arr.slice(-N);
    });
  }
  function fdt(t) { var d = new Date(t * 1000); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function money(v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + '$' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })); }
  function pctS(v) { return (v >= 0 ? '+' : '') + v.toFixed(2) + '%'; }
  function showBT() {
    var r = btRes; if (!r) return;
    $('btp').style.display = 'flex';
    $('btt').textContent = '🧪 ' + stName(btCfg.st) + ' · ' + stParams(btCfg);
    var seg = $('btseg'); seg.innerHTML = '';
    [['sum', tx('sum')], ['tr', tx('trades') + ' (' + r.n + ')']].forEach(function (x) {
      var b = document.createElement('button'); b.className = 'tb' + (btTab === x[0] ? ' on' : ''); b.textContent = x[1];
      b.onclick = function () { btTab = x[0]; showBT(); }; seg.appendChild(b);
    });
    var box = $('btb'), h = '';
    if (btTab === 'sum') {
      var cls = function (v) { return v >= 0 ? 'up' : 'dn'; };
      var st = [
        [tx('net'), money(r.net) + '<div class="' + cls(r.ret) + '" style="font-size:11px">' + pctS(r.ret) + '</div>', cls(r.net)],
        [tx('trades'), String(r.n), ''],
        [tx('win'), r.win.toFixed(1) + '%', ''],
        [tx('pf'), r.pf === Infinity ? '∞' : r.pf.toFixed(2), r.pf >= 1 ? 'up' : 'dn'],
        [tx('dd'), '-' + r.dd.toFixed(2) + '%', 'dn'],
        [tx('avg'), money(r.avg), cls(r.avg)],
        [tx('bh'), pctS(r.bh), cls(r.bh)],
        [tx('fees'), money(r.fees), ''],
        [tx('nb'), String(r.curve.length + 1), '']
      ];
      h += '<div class="stg">' + st.map(function (x) { return '<div class="stc"><span class="k">' + x[0] + '</span><div class="v num ' + x[2] + '">' + x[1] + '</div></div>'; }).join('') + '</div>';
      h += '<div class="lbl" style="margin-top:8px">' + tx('eq') + ' <span class="num" style="font-weight:400">' + fdt(r.from).slice(0, 10) + ' → ' + fdt(r.to).slice(0, 10) + '</span></div><canvas id="eqc"></canvas>';
      if (!r.n) h += '<p class="hint">' + tx('noTr') + '</p>';
    } else {
      if (!r.n) h += '<p class="hint">' + tx('noTr') + '</p>';
      var B = r.trades.slice().reverse();
      B.forEach(function (t, k) {
        var B0 = r.curve; // times from curve index (curve[i-1] is bar i)
        var et = B0[t.ei - 1] ? B0[t.ei - 1].time : 0, xt = B0[t.xi - 1] ? B0[t.xi - 1].time : 0;
        h += '<div class="trw"><div class="s">#' + (r.n - k) + '</div>' +
          '<div><span class="' + (t.dir === 1 ? 'up' : 'dn') + '">' + (t.dir === 1 ? tx('tLong') : tx('tShort')) + '</span> ' + fmt(t.ep) + '<div class="s">' + fdt(et) + '</div></div>' +
          '<div>' + fmt(t.xp) + (t.why !== 'sig' ? ' <span class="badge">' + t.why + '</span>' : '') + '<div class="s">' + fdt(xt) + '</div></div>' +
          '<div style="text-align:right" class="' + (t.pnl >= 0 ? 'up' : 'dn') + '">' + pctS(t.pct) + '<div class="s">' + money(t.pnl) + '</div></div></div>';
      });
    }
    box.innerHTML = h; box.scrollTop = 0;
    if (btTab === 'sum') drawEquity(r);
    setBTMarkers(r);
    fit();
  }
  function drawEquity(r) {
    var cv = $('eqc'); if (!cv) return;
    var w = cv.clientWidth, hh = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = hh * dpr;
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); try { ctx.direction = 'ltr'; } catch (e) {} ctx.textAlign = 'left';
    var v = r.curve.map(function (p) { return p.value; }); if (v.length < 2) return;
    var cap = btCfg.cap, mn = Math.min.apply(null, v.concat([cap])), mx = Math.max.apply(null, v.concat([cap])), pd = (mx - mn) * 0.08 || 1;
    mn -= pd; mx += pd;
    var X = function (i) { return 4 + i / (v.length - 1) * (w - 8); }, Y = function (y) { return 6 + (1 - (y - mn) / (mx - mn)) * (hh - 12); };
    ctx.strokeStyle = '#555d70'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, Y(cap)); ctx.lineTo(w, Y(cap)); ctx.stroke(); ctx.setLineDash([]);
    var col = v[v.length - 1] >= cap ? '#26a69a' : '#ef5350';
    ctx.beginPath(); v.forEach(function (y, i) { if (i) ctx.lineTo(X(i), Y(y)); else ctx.moveTo(X(i), Y(y)); });
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.lineTo(X(v.length - 1), hh); ctx.lineTo(X(0), hh); ctx.closePath();
    ctx.fillStyle = col === '#26a69a' ? 'rgba(38,166,154,.15)' : 'rgba(239,83,80,.15)'; ctx.fill();
    ctx.fillStyle = '#8b93a7'; ctx.font = '10px sans-serif'; ctx.fillText(money(mx - pd), 6, 14); ctx.fillText(money(mn + pd), 6, hh - 6);
  }
  function setBTMarkers(r) {
    if (!LW.createSeriesMarkers) return;
    var mks = [];
    if (r) {
      var tm = function (i) { return r.curve[i - 1] ? r.curve[i - 1].time : null; };
      r.trades.forEach(function (t) {
        var et = tm(t.ei), xt = tm(t.xi);
        if (et != null) mks.push({ time: et, position: t.dir === 1 ? 'belowBar' : 'aboveBar', color: t.dir === 1 ? '#26a69a' : '#ef5350', shape: t.dir === 1 ? 'arrowUp' : 'arrowDown', text: t.dir === 1 ? tx('tLong') : tx('tShort') });
        if (xt != null && t.why !== 'end') mks.push({ time: xt, position: t.dir === 1 ? 'aboveBar' : 'belowBar', color: t.pnl >= 0 ? '#4fc3f7' : '#ff9800', shape: 'circle', text: pctS(t.pct) });
      });
      mks.sort(function (a, b) { return a.time - b.time; });
    }
    setMarks(mks);
  }
  function setMarks(mks) { if (!LW.createSeriesMarkers) return; try { if (!btMk) btMk = LW.createSeriesMarkers(candle, mks); else btMk.setMarkers(mks); } catch (e) {} }
  function closeBT() { btRes = null; $('btp').style.display = 'none'; setBTMarkers(null); fit(); }
  $('btx').onclick = closeBT; $('bte').onclick = openBT;

  // ---------- bar replay (manual backtest) ----------
  var rp = null, SPEEDS = [1, 2, 5, 10];
  function localInput(t) { var d = new Date(t * 1000); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function openReplay() {
    var now = Math.floor(Date.now() / 1000);
    var h = '<h2>⏪ ' + tx('rpT') + ' <span class="nm num" style="font-size:13px">' + (cur.m ? cur.m.l + ' · ' + cur.tf : '') + '</span></h2><p>' + tx('rpD') + '</p><div class="chips" style="direction:inherit">';
    [['yest', 1], ['d3', 3], ['w1', 7], ['m1', 30], ['m3', 90]].forEach(function (x) { h += '<button class="chip rpc" data-d="' + x[1] + '">' + tx(x[0]) + '</button>'; });
    h += '</div><div class="line"><input type="datetime-local" id="rpd" value="' + localInput(now - 86400) + '"><button class="btn" id="rpgo">' + tx('start') + '</button></div>' +
      '<div class="msg" id="rpm"></div><button class="btn g" id="rppk" style="width:100%">👆 ' + tx('pickC') + '</button>';
    openSheet(h, function (sh) {
      var msg = sh.querySelector('#rpm');
      function go(t) { msg.style.color = 'var(--sub)'; msg.textContent = '...'; startReplay(t, msg, false); }
      sh.querySelectorAll('.rpc').forEach(function (b) { b.onclick = function () { go(now - +b.dataset.d * 86400); }; });
      sh.querySelector('#rpgo').onclick = function () { var v = sh.querySelector('#rpd').value; var t = Math.floor(new Date(v).getTime() / 1000); if (isFinite(t)) go(t); };
      sh.querySelector('#rppk').onclick = function () { closeSheet(); if (rp) rpPause(); setTool('rpsel'); };
    });
  }
  function kl(m, tf, q) {
    return fetch(REST + '/api/v3/klines?symbol=' + m.s + '&interval=' + tf + q).then(function (r) { return r.json(); }).then(function (d) {
      if (!Array.isArray(d)) throw new Error(tx('loadErr'));
      return d.map(function (k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; });
    });
  }
  function utcStr(t) { return new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' '); }
  // 300 bars before the start point + up to 3000 bars after it
  function fetchRange(m, tf, t) {
    var st = TFSEC[tf];
    if (m.src === 'b') {
      return kl(m, tf, '&limit=300&endTime=' + (t * 1000)).then(function (before) {
        return (function more(acc, from, n) {
          if (n >= 3 || from * 1000 > Date.now()) return acc;
          return kl(m, tf, '&limit=1000&startTime=' + (from * 1000)).then(function (a) {
            acc = acc.concat(a); return a.length < 1000 ? acc : more(acc, a[a.length - 1].time + 1, n + 1);
          });
        })([], t + 1, 0).then(function (after) {
          var seen = {}, out = [];
          before.concat(after).forEach(function (b) { if (!seen[b.time]) { seen[b.time] = 1; out.push(b); } });
          return out.sort(function (a, b) { return a.time - b.time; });
        });
      });
    }
    var key = getKey(); if (!key) return Promise.reject(new Error(tx('needKeyChart')));
    var url = TD + '/time_series?symbol=' + tdSym(m.s) + '&interval=' + TDTF[tf] + '&outputsize=5000&order=asc&timezone=UTC' +
      '&start_date=' + encodeURIComponent(utcStr(t - 300 * st)) + '&end_date=' + encodeURIComponent(utcStr(Math.min(Date.now() / 1000, t + 3000 * st))) + '&apikey=' + encodeURIComponent(key);
    return tdWait(1).then(function () { return fetch(url); }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.values) throw new Error(d.message || tx('rpNo'));
      return d.values.map(function (v) {
        var dt = v.datetime.length === 10 ? v.datetime + 'T00:00:00Z' : v.datetime.replace(' ', 'T') + 'Z';
        return { time: Math.floor(Date.parse(dt) / 1000), open: +v.open, high: +v.high, low: +v.low, close: +v.close, volume: +(v.volume || 0) };
      });
    });
  }
  function startReplay(t, msgEl, keep) {
    var m = cur.m, tf = cur.tf; if (!m) return;
    stopLive(); var my = token; if (btRes) closeBT();
    if (rp) { clearInterval(rp.timer); rp.play = false; }
    status('⏪ ...', '#f0c75e');
    fetchRange(m, tf, t).then(function (all) {
      if (my !== token) return;
      var i = -1; for (var k = 0; k < all.length; k++) if (all[k].time <= t) i = k;
      if (i < 1 || i >= all.length - 1) throw new Error(tx('rpNo'));
      var old = rp;
      rp = { all: all, i: i, tf: tf, m: mk(m), play: false, timer: null, sp: old ? old.sp : 0,
        pos: keep && old ? old.pos : null, closed: keep && old ? old.closed : [] };
      closeSheet(); setBars(all.slice(0, i + 1));
      $('rpb').style.display = 'flex'; status('⏪ Replay', '#f0c75e'); rpUI(); fit();
    }).catch(function (e) {
      if (my !== token) return;
      var s = String(e && e.message || e);
      if (msgEl) { msgEl.style.color = 'var(--dn)'; msgEl.textContent = s; }
      status(s, 'var(--dn)');
      if (!rp && !msgEl) loadChart();
    });
  }
  function rpStep() {
    if (!rp) return false;
    if (rp.i >= rp.all.length - 1) { rpPause(); status(tx('rpEnd'), '#f0c75e'); return false; }
    rp.i++; applyBar(rp.all[rp.i]); rpUI(); return true;
  }
  function rpPause() { if (!rp) return; rp.play = false; clearInterval(rp.timer); rpUI(); }
  function rpRun() { clearInterval(rp.timer); rp.timer = setInterval(rpStep, 1000 / SPEEDS[rp.sp]); }
  function rpToggle() { if (!rp) return; rp.play = !rp.play; if (rp.play) rpRun(); else clearInterval(rp.timer); rpUI(); }
  function rpSpeed() { if (!rp) return; rp.sp = (rp.sp + 1) % SPEEDS.length; if (rp.play) rpRun(); rpUI(); }
  function rpLast() { return rp.all[rp.i]; }
  function rpPnl(p, px) { return p.dir * (px - p.ep) / p.ep * 100; }
  function rpTrade(dir) {
    if (!rp) return; var b = rpLast();
    if (rp.pos && rp.pos.dir === dir) return;
    if (rp.pos) rpClose();
    rp.pos = { dir: dir, ep: b.close, et: b.time }; rpUI();
  }
  function rpClose() {
    if (!rp || !rp.pos) return; var b = rpLast(), p = rp.pos;
    rp.closed.push({ dir: p.dir, ep: p.ep, et: p.et, xp: b.close, xt: b.time, pct: rpPnl(p, b.close) });
    rp.pos = null; rpUI();
  }
  function rpUI() {
    if (!rp) return;
    var b = rpLast();
    $('rpdt').textContent = '⏪ ' + fdt(b.time);
    $('rppy').textContent = rp.play ? '⏸' : '▶';
    $('rpsp').textContent = SPEEDS[rp.sp] + 'x';
    var tot = rp.closed.reduce(function (a, x) { return a + x.pct; }, 0), wins = rp.closed.filter(function (x) { return x.pct > 0; }).length, h = '';
    if (rp.pos) { var pl = rpPnl(rp.pos, b.close); h += '<span><span class="' + (rp.pos.dir === 1 ? 'up' : 'dn') + '">' + (rp.pos.dir === 1 ? tx('buy') : tx('sell')) + '</span> <span class="num">' + fmt(rp.pos.ep) + '</span> <b class="num ' + (pl >= 0 ? 'up' : 'dn') + '">' + pctS(pl) + '</b></span><span>·</span>'; }
    h += '<span>' + tx('tot') + ' <b class="num ' + (tot >= 0 ? 'up' : 'dn') + '">' + pctS(tot) + '</b> <span class="num">(' + wins + '/' + rp.closed.length + ')</span></span>';
    $('rppl').innerHTML = h;
    $('rpcl').disabled = !rp.pos; $('rpcl').style.opacity = rp.pos ? 1 : 0.4;
    // trade markers
    var mks = [];
    rp.closed.concat(rp.pos ? [rp.pos] : []).forEach(function (x) {
      mks.push({ time: x.et, position: x.dir === 1 ? 'belowBar' : 'aboveBar', color: x.dir === 1 ? '#26a69a' : '#ef5350', shape: x.dir === 1 ? 'arrowUp' : 'arrowDown', text: x.dir === 1 ? tx('buy') : tx('sell') });
      if (x.xt) mks.push({ time: x.xt, position: x.dir === 1 ? 'aboveBar' : 'belowBar', color: x.pct >= 0 ? '#4fc3f7' : '#ff9800', shape: 'circle', text: pctS(x.pct) });
    });
    mks.sort(function (a, c) { return a.time - c.time; });
    setMarks(mks);
  }
  function rpExit() { if (!rp) return; clearInterval(rp.timer); rp = null; $('rpb').style.display = 'none'; setMarks([]); fit(); loadChart(); }
  $('ibr').onclick = openReplay; $('rpx').onclick = rpExit; $('rppy').onclick = rpToggle; $('rpst').onclick = function () { rpPause(); rpStep(); };
  $('rpsp').onclick = rpSpeed; $('rpbk').onclick = function () { rpPause(); openReplay(); };
  $('rpbuy').onclick = function () { rpTrade(1); }; $('rpsell').onclick = function () { rpTrade(-1); }; $('rpcl').onclick = rpClose;

  // ---------- routing (#watch #chart #c-b-BTCUSDT #explore #community #menu) ----------
  var VIEWS = { watch: 'listv', chart: 'chartv', explore: 'explorev', community: 'commv', menu: 'menuv' };
  function show(v) {
    if (view === 'chart' && v !== 'chart') { stopLive(); cancelAnimationFrame(raf); if (rp) rpPause(); }
    view = v;
    Object.keys(VIEWS).forEach(function (k) { $(VIEWS[k]).style.display = k === v ? 'flex' : 'none'; });
    document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.t === v); });
  }
  function route() {
    var h = location.hash.replace('#', ''), m = /^c-([bf])-([A-Z0-9]+)$/.exec(h);
    closeSheet();
    if (m || h === 'chart') {
      var src, sy;
      if (m) { src = m[1]; sy = m[2]; lsSet('last.m', { src: src, s: sy }); }
      else { var lm = lsGet('last.m', null) || (list[0] ? { src: list[0].src, s: list[0].s } : { src: 'b', s: 'BTCUSDT' }); src = lm.src; sy = lm.s; }
      var item = list.filter(function (x) { return x.src === src && x.s === sy; })[0] || makeMarket(src, sy);
      show('chart'); ensureChart(); cur.m = item; setTool(null); togglePalette(false); updateHeader(); fit();
      cancelAnimationFrame(raf); frame(); loadChart();
    } else if (h === 'explore') { show('explore'); loadExplore(); }
    else if (h === 'community') { show('community'); }
    else if (h === 'menu') { show('menu'); buildMenu(); }
    else { show('watch'); render(); connectTickers(); pollForex(); }
  }
  document.querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { var t = b.dataset.t; if (location.hash.replace('#', '') === t || (t === 'watch' && !location.hash)) route(); else location.hash = t; }; });
  $('symb').onclick = function () { openSearch('pick'); }; $('tfb').onclick = openTf; $('ibi').onclick = openInd; $('ibm').onclick = openMore;
  $('ibd').onclick = function () { togglePalette(!palette); }; $('ibu').onclick = undoDraw;
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && view === 'watch') { connectTickers(); pollForex(); } });

  applyStatic(); route();
})();
