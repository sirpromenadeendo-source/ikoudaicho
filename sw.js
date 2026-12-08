// 遺構管理台帳 サービスワーカー
//
// 方針：通信を優先する（土層台帳・写しこみ看板・調査日誌と同じ）。
//   ・オンライン → 毎回サーバから取る＝GitHubに上げた更新が次の起動からすぐ反映される
//   ・圏外       → 手元の控えを返す＝アプリが開く
//   ・電波が弱い → 5秒待っても取れなければ手元の控えで起動し、取れた版は次回に使う
// 入力データ（遺構・写真）は IndexedDB にあり、ここでは扱わない。
const CACHE = 'ikoudaicho-v2.2';
const WAIT_MS = 5000;
const FILES = ['./', './index.html', './common.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ikoudaicho-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const key = (req.mode === 'navigate' && url.pathname.endsWith('/')) ? './index.html' : req;
  const offline = () => new Response('オフラインです', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

  // サーバから取る（取れたら控えも更新）
  const net = fetch(req, { cache: 'no-store' }).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));

  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done) { done = true; resolve(r); } };
    const fromCache = () => caches.match(key, { ignoreSearch: true });
    // 電波が弱くて時間がかかるときは、控えがあればそれで先に起動する
    const timer = setTimeout(() => fromCache().then(hit => { if (hit) finish(hit); }), WAIT_MS);
    net.then(res => { clearTimeout(timer); finish(res); })
       .catch(() => { clearTimeout(timer); fromCache().then(hit => finish(hit || offline())); });
  }));
});
