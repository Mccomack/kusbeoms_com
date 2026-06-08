/**
 * mobile.js — kusbeoms 블로그 모바일 NAV 컨트롤러
 *
 * 핵심 원리:
 *  터치 디바이스 감지 시 <body>에 "mobile" 클래스를 추가 →
 *  style.css의 body.mobile 셀렉터가 활성화되어 모바일 레이아웃 적용
 *  (Safari iOS의 미디어쿼리 오인식 문제를 JS로 우회)
 *
 * 기능:
 *  1. body.mobile 클래스 추가
 *  2. 햄버거 버튼(☰) 헤더 오른쪽에 주입
 *  3. 오버레이(어두운 배경) body에 주입
 *  4. 오른쪽 끝(우측 30%)에서 왼쪽 스와이프 → NAV 열기
 *  5. NAV 열린 상태에서 오른쪽 스와이프 → NAV 닫기
 *  6. 오버레이 클릭 / ESC → NAV 닫기
 */

(function () {
    'use strict';

    /* 이미 실행됨 확인 → 중복 실행 방지 */
    if (window._mobileJsInitialized) return;
    window._mobileJsInitialized = true;

    /* 터치 디바이스가 아니면 종료 */
    if (!('ontouchstart' in window)) return;

    /* ── body에 mobile 클래스 추가 → CSS 활성화 ── */
    document.body.classList.add('mobile');

    /* ── 검색 아이콘 SVG viewBox 보정 (원본이 15x44 tall box라 24px에서 작게 보임) ── */
    document.querySelectorAll('.search-icon svg').forEach(function(svg) {
        svg.setAttribute('viewBox', '0 12 15 18');
    });

    const header = document.querySelector('header');
    const nav    = document.querySelector('nav');
    if (!header || !nav) return;

    /* ── 햄버거 버튼 생성 ── */
    const btn = document.createElement('button');
    btn.className = 'mobile-hamburger';
    btn.setAttribute('aria-label', '메뉴 열기');
    btn.setAttribute('aria-expanded', 'false');
    setIcon(btn, false);
    header.appendChild(btn);

    /* ── 검색/프로필 아이콘을 헤더에 복제 ── */
    var searchA = nav.querySelector('a.search-icon');
    var profileA = nav.querySelector('a.user-icon');
    if (searchA || profileA) {
        var iconWrap = document.createElement('div');
        iconWrap.className = 'mobile-header-icons';
        if (searchA) iconWrap.appendChild(searchA.cloneNode(true));
        if (profileA) iconWrap.appendChild(profileA.cloneNode(true));
        iconWrap.querySelectorAll('.search-icon svg').forEach(function(svg) {
            svg.setAttribute('viewBox', '0 12 15 18');
        });
        header.insertBefore(iconWrap, btn);
    }

    /* ── 다크모드 버튼을 NAV 드로어 하단에 추가 ── */
    /* 중복 방지: 이미 추가되었으면 스킵 */
    if (nav.querySelector('.mobile-dm-wrapper')) return;

    var MOON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    var SUN_SVG  = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

    var dmDiv = document.createElement('div');
    dmDiv.className = 'nav_div mobile-dm-wrapper';
    var dmNavBtn = document.createElement('button');
    dmNavBtn.className = 'mobile-dm-nav-btn';

    function updateDmNavBtn() {
        var dark = document.documentElement.classList.contains('dark');
        dmNavBtn.innerHTML = (dark ? MOON_SVG : SUN_SVG) + '<span>' + (dark ? '라이트모드' : '다크모드') + '</span>';
    }
    updateDmNavBtn();

    dmNavBtn.addEventListener('click', function () {
        var mainBtn = document.getElementById('darkModeBtn');
        if (mainBtn) {
            mainBtn.click();
        } else {
            var dark = document.documentElement.classList.contains('dark');
            document.documentElement.classList.toggle('dark', !dark);
            if (document.body) document.body.classList.toggle('dark', !dark);
            localStorage.setItem('dark', !dark ? '1' : '0');
        }
        setTimeout(updateDmNavBtn, 50);
    });

    dmDiv.appendChild(dmNavBtn);
    nav.appendChild(dmDiv);

    /* ── 오버레이 생성 ── */
    const overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    document.body.appendChild(overlay);

    let isOpen = false;
    let isTransitioning = false;

    function openNav() {
        if (isOpen || isTransitioning) return;
        isTransitioning = true;
        isOpen = true;
        nav.classList.add('nav-open');
        overlay.classList.add('visible');
        btn.setAttribute('aria-expanded', 'true');
        btn.setAttribute('aria-label', '메뉴 닫기');
        setIcon(btn, true);
        document.body.style.overflow = 'hidden';
        setTimeout(() => { isTransitioning = false; }, 280);
    }

    function closeNav() {
        if (!isOpen || isTransitioning) return;
        isTransitioning = true;
        isOpen = false;
        nav.classList.remove('nav-open');
        overlay.classList.remove('visible');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', '메뉴 열기');
        setIcon(btn, false);
        document.body.style.overflow = '';
        setTimeout(() => { isTransitioning = false; }, 280);
    }

    btn.addEventListener('click', function () {
        isOpen ? closeNav() : openNav();
    });

    overlay.addEventListener('click', closeNav);

    nav.addEventListener('click', function (e) {
        if (e.target.closest('a') && isOpen) closeNav();
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen) closeNav();
    });

    /* ── 스와이프 감지 ── */
    var startX = 0, startY = 0, startTime = 0;
    var EDGE_RATIO  = 0.30;  /* 오른쪽 30% 영역 */
    var MIN_DIST    = 60;    /* 최소 이동 거리 (px) */
    var MAX_TIME    = 500;   /* 최대 인식 시간 (ms) */
    var MAX_Y_RATIO = 0.8;   /* 대각선 판별 비율 */

    document.addEventListener('touchstart', function (e) {
        startX    = e.touches[0].clientX;
        startY    = e.touches[0].clientY;
        startTime = Date.now();
    }, { passive: true });

    document.addEventListener('touchend', function (e) {
        if (isTransitioning) return;

        var dx = e.changedTouches[0].clientX - startX;
        var dy = e.changedTouches[0].clientY - startY;
        var dt = Date.now() - startTime;

        if (Math.abs(dy) > Math.abs(dx) * MAX_Y_RATIO) return;
        if (Math.abs(dx) < MIN_DIST || dt > MAX_TIME)   return;

        var fromRightEdge = startX > window.innerWidth * (1 - EDGE_RATIO);

        if (dx < 0 && fromRightEdge && !isOpen) {
            openNav();   /* 오른쪽 끝 → 왼쪽 스와이프: 열기 */
        } else if (dx > 0 && isOpen) {
            closeNav();  /* NAV 열린 상태 → 오른쪽 스와이프: 닫기 */
        }
    }, { passive: true });

    function setIcon(button, isClose) {
        if (isClose) {
            button.innerHTML =
                '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"' +
                ' viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
                ' stroke-width="2.5" stroke-linecap="round">' +
                '<line x1="4" y1="4" x2="20" y2="20"/>' +
                '<line x1="20" y1="4" x2="4" y2="20"/></svg>';
        } else {
            button.innerHTML =
                '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"' +
                ' viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
                ' stroke-width="2.5" stroke-linecap="round">' +
                '<line x1="3" y1="6" x2="21" y2="6"/>' +
                '<line x1="3" y1="12" x2="21" y2="12"/>' +
                '<line x1="3" y1="18" x2="21" y2="18"/></svg>';
        }
    }

})();