const CACHE = 'kusbeoms-v2';
const STATIC_ASSETS = [
    '/style.css',
    '/mobile.js',
    '/audio-player.js',
    '/pjax.js',
    '/images/favicon.svg',
];

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE).then(async cache => {
            await cache.addAll(STATIC_ASSETS);
            // HTML 페이지 사전 캐시 (실패 무시)
            const pages = ['/', '/blog/', '/help/', '/info/', '/search/', '/profile/', '/intro/', '/admin/'];
            await Promise.allSettled(pages.map(url => cache.add(url).catch(() => {})));
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', e => {
    const url = new URL(e.request.url);

    // 다른 오리진 (CDN 등) → 브라우저에 위임
    if (url.origin !== location.origin) return;

    // API / 업로드 파일 → 항상 네트워크
    if (url.pathname.startsWith('/api/')) return;
    if (url.pathname.startsWith('/blog/audio/')) return;
    if (url.pathname.startsWith('/blog/images/')) return;

    const isHTML =
        e.request.headers.get('accept')?.includes('text/html') ||
        url.pathname.endsWith('/') ||
        url.pathname.endsWith('.html');

    if (isHTML) {
        // HTML: stale-while-revalidate — 캐시 즉시 반환, 백그라운드에서 갱신
        e.respondWith(
            caches.open(CACHE).then(cache =>
                cache.match(e.request).then(cached => {
                    const fetchPromise = fetch(e.request)
                        .then(res => { cache.put(e.request, res.clone()); return res; })
                        .catch(() => cached);
                    return cached ?? fetchPromise;
                })
            )
        );
    } else {
        // 정적 자산: stale-while-revalidate — 캐시 즉시 반환, 백그라운드에서 갱신
        e.respondWith(
            caches.open(CACHE).then(cache =>
                cache.match(e.request).then(cached => {
                    const fetchPromise = fetch(e.request)
                        .then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })
                        .catch(() => cached);
                    return cached ?? fetchPromise;
                })
            )
        );
    }
});
