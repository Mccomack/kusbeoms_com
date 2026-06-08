(function () {
    'use strict';

    // ── 이미 로드된 외부 스크립트 src 추적 (재실행 방지) ──────────────────
    const loadedSrcs = new Set(
        Array.from(document.querySelectorAll('script[src]')).map(s => s.src)
    );

    // ── document / window 이벤트 리스너 추적 (페이지 이탈 시 자동 정리) ──
    const _dAdd = Document.prototype.addEventListener;
    const _dRem = Document.prototype.removeEventListener;
    const _wAdd = Window.prototype.addEventListener;
    const _wRem = Window.prototype.removeEventListener;

    let _tracked = [];
    let _tracking = false;

    Document.prototype.addEventListener = function (type, fn, opts) {
        if (_tracking) _tracked.push([this, type, fn, opts]);
        return _dAdd.call(this, type, fn, opts);
    };
    Document.prototype.removeEventListener = function (type, fn, opts) {
        _tracked = _tracked.filter(([t, tp, f]) => !(t === this && tp === type && f === fn));
        return _dRem.call(this, type, fn, opts);
    };
    Window.prototype.addEventListener = function (type, fn, opts) {
        if (_tracking) _tracked.push([this, type, fn, opts]);
        return _wAdd.call(this, type, fn, opts);
    };
    Window.prototype.removeEventListener = function (type, fn, opts) {
        _tracked = _tracked.filter(([t, tp, f]) => !(t === this && tp === type && f === fn));
        return _wRem.call(this, type, fn, opts);
    };

    function cleanupPage() {
        for (const [target, type, fn, opts] of _tracked) {
            try {
                if (target instanceof Document) _dRem.call(target, type, fn, opts);
                else _wRem.call(target, type, fn, opts);
            } catch (_) {}
        }
        _tracked = [];
        window.__pjaxLeave?.();
        window.__pjaxLeave = null;
    }

    // ── <head> 인라인 스타일 교체 (페이지별 CSS) ──────────────────────────
    function swapHeadStyles(doc) {
        document.querySelectorAll('style[data-pjax]').forEach(s => s.remove());
        doc.querySelectorAll('head > style').forEach(style => {
            const s = document.createElement('style');
            s.textContent = style.textContent;
            s.setAttribute('data-pjax', '1');
            document.head.appendChild(s);
        });
    }

    // ── 상대경로 → 절대경로 변환 ─────────────────────────────────────────
    // DOMParser 는 about:blank 기반으로 파싱하므로,
    // 삽입 전에 fetched URL 기준으로 모든 href/src/action 을 절대경로로 바꾼다.
    const _SKIP_PROTO = /^(#|javascript:|mailto:|tel:|data:)/i;
    function absolutify(root, base) {
        root.querySelectorAll('[href]').forEach(el => {
            const v = el.getAttribute('href');
            if (!v || _SKIP_PROTO.test(v)) return;
            try { el.setAttribute('href', new URL(v, base).href); } catch (_) {}
        });
        root.querySelectorAll('[src]').forEach(el => {
            const v = el.getAttribute('src');
            if (!v || v.startsWith('data:')) return;
            try { el.setAttribute('src', new URL(v, base).href); } catch (_) {}
        });
        root.querySelectorAll('[action]').forEach(el => {
            const v = el.getAttribute('action');
            if (!v) return;
            try { el.setAttribute('action', new URL(v, base).href); } catch (_) {}
        });
    }

    // ── </nav> ~ <footer> 사이 콘텐츠 교체 ───────────────────────────────
    // section 만 교체하면 blog 처럼 section 밖에 있는 모달 등이 누락된다.
    // nav 다음부터 footer 직전까지 전체를 fetched doc 으로 교체한다.
    // (script 는 execPageScripts 가 따로 처리하므로 제외)
    function swapPageContent(doc, target) {
        const footer  = document.querySelector('footer');
        const nav     = document.querySelector('nav');
        if (!footer || !nav) return;

        // 현재 페이지의 nav~footer 사이 노드 제거
        let node = nav.nextSibling;
        while (node && node !== footer) {
            const next = node.nextSibling;
            node.remove();
            node = next;
        }

        // fetched doc 의 nav~footer 사이 노드 삽입 (script 제외)
        const fNav    = doc.querySelector('nav');
        const fFooter = doc.querySelector('footer');
        if (!fNav || !fFooter) return;
        node = fNav.nextSibling;
        while (node && node !== fFooter) {
            const next = node.nextSibling;
            if (node.nodeType === Node.ELEMENT_NODE && node.nodeName !== 'SCRIPT') {
                absolutify(node, target);
                footer.before(node); // doc 은 임시 문서이므로 clone 불필요
            }
            node = next;
        }
    }

    // ── 외부 스크립트 동적 로드 ──────────────────────────────────────────
    function loadScript(src) {
        return new Promise(resolve => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = s.onerror = resolve;
            document.head.appendChild(s);
        });
    }

    // ── 페이지별 스크립트 실행 ───────────────────────────────────────────
    async function execPageScripts(doc, base) {
        _tracking = true;
        for (const script of Array.from(doc.querySelectorAll('script'))) {
            if (script.src) {
                const abs = new URL(script.src, base).href;
                if (!loadedSrcs.has(abs)) {
                    await loadScript(abs);
                    loadedSrcs.add(abs);
                }
            } else if (script.textContent.trim()) {
                const s = document.createElement('script');
                s.textContent = script.textContent;
                document.body.appendChild(s);
                document.body.removeChild(s);
            }
        }
        _tracking = false;
    }

    // ── 상단 진행 바 ──────────────────────────────────────────────────────
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;top:0;left:0;height:2px;width:0;background:#e67e22;z-index:9999;transition:width 0.2s,opacity 0.3s;pointer-events:none;';
    document.body.appendChild(bar);

    function barStart() {
        bar.style.opacity = '1';
        bar.style.width = '30%';
        setTimeout(() => { bar.style.width = '70%'; }, 200);
    }
    function barDone() {
        bar.style.width = '100%';
        setTimeout(() => {
            bar.style.opacity = '0';
            setTimeout(() => { bar.style.width = '0'; bar.style.opacity = '1'; }, 300);
        }, 200);
    }

    // ── 핵심 내비게이션 ──────────────────────────────────────────────────
    let navigating = false;

    async function navigate(url, { pushState = true } = {}) {
        if (navigating) return;

        let target;
        try {
            target = new URL(url, location.href).href;
        } catch (_) {
            return; // 파싱 불가 URL은 무시
        }

        if (target === location.href && pushState) return;

        // 같은 오리진인지 최종 확인
        if (new URL(target).origin !== location.origin) return;

        navigating = true;
        barStart();

        try {
            const res = await fetch(target, { credentials: 'same-origin' });

            // 비-HTML 응답(예: 파일 다운로드)은 전체 이동
            const ct = res.headers.get('content-type') || '';
            if (!res.ok || !ct.includes('text/html')) {
                location.href = target;
                return;
            }

            const html = await res.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            cleanupPage();
            swapHeadStyles(doc);
            swapPageContent(doc, target);

            document.title = doc.title;
            if (pushState) history.pushState(null, '', target);

            navigating = false;

            const pathname = new URL(target).pathname;
            const pageHandler = window.__pjaxPageInit?.[pathname];
            if (pageHandler) {
                // 등록된 핸들러 직접 호출 → 스크립트 재실행 불필요
                // pjax:navigated 는 별도 발행하지 않아 중복 호출 방지
                pageHandler();
            } else {
                await execPageScripts(doc, target);
                // execPageScripts 경로에서만 pjax:navigated 발행
                // (스크립트 실행 후 listener가 등록된 시점에 발행해야 함)
                document.dispatchEvent(new CustomEvent('pjax:navigated', { detail: { url: target } }));
            }

            window.scrollTo(0, 0);
            barDone();

        } catch (_) {
            // 네트워크 오류 등 → 전체 이동으로 안전하게 폴백
            location.href = target;
            navigating = false;
        }
    }

    // ── 링크 클릭 가로채기 ───────────────────────────────────────────────
    _dAdd.call(document, 'click', function (e) {
        // 수정 키 조합 (새 탭 열기 등)은 브라우저에 위임
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;

        const a = e.target.closest('a[href]');
        if (!a) return;

        let url;
        try {
            url = new URL(a.href, location.href);
        } catch (_) {
            return; // 파싱 불가 href는 브라우저에 위임
        }

        if (url.origin !== location.origin) return;        // 외부 링크
        if (a.target && a.target !== '_self') return;      // _blank 등
        if (a.download) return;                            // 다운로드 링크
        if (/^(mailto:|tel:|javascript:)/i.test(a.getAttribute('href') || '')) return; // 비-HTTP 프로토콜
        if (url.pathname === location.pathname && url.hash) return; // 같은 페이지 앵커

        e.preventDefault();
        navigate(url.href);
    });

    // ── 브라우저 뒤로/앞으로 ────────────────────────────────────────────
    _wAdd.call(window, 'popstate', () => navigate(location.href, { pushState: false }));

    // ── Service Worker 등록 ──────────────────────────────────────────────
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    history.replaceState(null, '', location.href);
    window.__pjaxNavigate = navigate;

    // 최초 로드 시에도 pjax:navigated 발행 → 각 페이지 초기화 함수가 동일 경로로 실행
    document.dispatchEvent(new CustomEvent('pjax:navigated', { detail: { url: location.href } }));
})();
