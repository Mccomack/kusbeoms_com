(function () {
    'use strict';

    var MOON = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    var SUN  = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

    // 라이트 모드 → 해 표시 (낮), 다크 모드 → 달 표시 (밤)
    function isDark() {
        return document.documentElement.classList.contains('dark');
    }

    function apply(dark) {
        document.documentElement.classList.toggle('dark', dark);
        if (document.body) document.body.classList.toggle('dark', dark);
        localStorage.setItem('dark', dark ? '1' : '0');
    }

    function animatedToggle(btn) {
        if (btn._animating) return;
        btn._animating = true;

        var icon = btn.querySelector('.dm-icon');
        if (!icon) {
            document.documentElement.classList.add('dark-transition');
            apply(!isDark());
            setTimeout(function () { document.documentElement.classList.remove('dark-transition'); }, 560);
            btn._animating = false;
            return;
        }

        // 현재 아이콘을 나가는 클론으로 복사 (절대 위치, 버튼 위에 겹침)
        var exit = document.createElement('span');
        exit.className = 'dm-exit';
        exit.innerHTML = icon.innerHTML;
        btn.appendChild(exit);

        // 즉시: 모드 전환 + 색상 트랜지션 시작
        document.documentElement.classList.add('dark-transition');
        apply(!isDark());

        // 즉시: 새 아이콘으로 교체
        icon.innerHTML = isDark() ? MOON : SUN;

        var label = isDark() ? '라이트모드 전환' : '다크모드 전환';
        btn.setAttribute('aria-label', label);
        btn.title = label;

        // 나가는 아이콘(서쪽)과 떠오르는 아이콘(동쪽) 동시에 시작
        void exit.offsetWidth; // reflow 강제
        exit.classList.add('dm-setting');
        icon.classList.remove('dm-rising');
        void icon.offsetWidth;
        icon.classList.add('dm-rising');

        setTimeout(function () {
            if (exit.parentNode) exit.parentNode.removeChild(exit);
            icon.classList.remove('dm-rising');
            document.documentElement.classList.remove('dark-transition');
            btn._animating = false;
        }, 320);
    }

    function init() {
        if (document.body && isDark()) {
            document.body.classList.add('dark');
        }

        var btn = document.getElementById('darkModeBtn');
        if (!btn) return;

        // .dm-icon 래퍼 구조 생성
        var icon = btn.querySelector('.dm-icon');
        if (!icon) {
            icon = document.createElement('span');
            icon.className = 'dm-icon';
            btn.innerHTML = '';
            btn.appendChild(icon);
        }
        icon.innerHTML = isDark() ? MOON : SUN;

        var label = isDark() ? '라이트모드 전환' : '다크모드 전환';
        btn.setAttribute('aria-label', label);
        btn.title = label;

        if (!btn._dmBound) {
            btn._dmBound = true;
            btn.addEventListener('click', function () {
                animatedToggle(btn);
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
