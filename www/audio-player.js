(function () {
    'use strict';

    const AK = 'kusbeoms_audio';
    if (/^\/blog(\/|$)/.test(window.location.pathname)) return;

    const _KP_PLAY = '<svg viewBox="0 0 10 12"><polygon points="1,0 10,6 1,12" fill="currentColor"/></svg>';
    const _KP_PAUSE = '<svg viewBox="0 0 11 12"><rect x="0" y="0" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="6.5" y="0" width="3.5" height="12" rx="1" fill="currentColor"/></svg>';
    function kusPlayer(audio, dark) {
        const fmt = s => (!s || isNaN(s)) ? '0:00' : Math.floor(s/60) + ':' + String(Math.floor(s%60)).padStart(2,'0');
        const wrap = document.createElement('div');
        wrap.className = 'kus-player' + (dark ? ' kus-player--dark' : '');
        const btn = document.createElement('button');
        btn.className = 'kus-player__btn'; btn.type = 'button'; btn.innerHTML = audio.paused ? _KP_PLAY : _KP_PAUSE;
        const bar = document.createElement('div'); bar.className = 'kus-player__bar';
        const fill = document.createElement('div'); fill.className = 'kus-player__fill';
        bar.appendChild(fill);
        const timeEl = document.createElement('span'); timeEl.className = 'kus-player__time'; timeEl.textContent = '0:00';
        wrap.appendChild(btn); wrap.appendChild(bar); wrap.appendChild(timeEl);
        audio.style.display = 'none'; wrap.appendChild(audio);
        btn.onclick = () => audio.paused ? audio.play() : audio.pause();
        audio.addEventListener('play', () => btn.innerHTML = _KP_PAUSE);
        audio.addEventListener('pause', () => btn.innerHTML = _KP_PLAY);
        audio.addEventListener('ended', () => { btn.innerHTML = _KP_PLAY; fill.style.width = '0%'; timeEl.textContent = '0:00'; });
        audio.addEventListener('timeupdate', () => { if (!audio.duration) return; fill.style.width = (audio.currentTime/audio.duration*100)+'%'; timeEl.textContent = fmt(audio.currentTime)+' / '+fmt(audio.duration); });
        audio.addEventListener('loadedmetadata', () => { timeEl.textContent = '0:00 / '+fmt(audio.duration); });
        const seekTo = x => { const r = bar.getBoundingClientRect(), p = Math.max(0,Math.min(1,(x-r.left)/r.width)); if (audio.duration) audio.currentTime = p*audio.duration; fill.style.width=(p*100)+'%'; };
        bar.addEventListener('mousedown', e => { seekTo(e.clientX); const mv = e=>seekTo(e.clientX); const up=()=>{window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);}; window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up); });
        bar.addEventListener('touchstart', e => { seekTo(e.touches[0].clientX); const mv=e=>seekTo(e.touches[0].clientX); const end=()=>{bar.removeEventListener('touchmove',mv);bar.removeEventListener('touchend',end);}; bar.addEventListener('touchmove',mv,{passive:true}); bar.addEventListener('touchend',end); },{passive:true});
        return wrap;
    }

    function getState() {
        try { return JSON.parse(localStorage.getItem(AK)); } catch (e) { return null; }
    }

    const saved = getState();
    if (!saved || !saved.audioPath || !saved.postId) return;

    const player = document.getElementById('headerAudioPlayer');
    const titleEl = document.getElementById('headerAudioTitle');
    const slot = document.getElementById('headerAudioSlot');
    const closeBtn = document.getElementById('headerAudioClose');
    if (!player || !titleEl || !slot) return;

    const savedPostId = parseInt(saved.postId, 10);
    const audioEl = document.createElement('audio');
    function closeAudio() {
        audioEl.removeEventListener('pause', saveState);
        window.removeEventListener('beforeunload', saveState);
        audioEl.pause();
        audioEl.src = '';
        player.style.display = 'none';
        document.querySelector('header').classList.remove('has-audio');
        localStorage.removeItem(AK);
    }

    titleEl.textContent = saved.title || '';
    titleEl.onclick = function () {
        window.location.href = '/blog/?post=' + savedPostId;
    };
    if (closeBtn) closeBtn.onclick = closeAudio;

    slot.innerHTML = '';
    slot.appendChild(kusPlayer(audioEl, true));
    player.style.display = 'flex';
    document.querySelector('header').classList.add('has-audio');

    fetch(saved.audioPath)
        .then(r => r.blob())
        .then(blob => { audioEl.src = URL.createObjectURL(blob); })
        .catch(() => { audioEl.src = saved.audioPath; });

    audioEl.addEventListener('loadedmetadata', function () {
        audioEl.currentTime = (saved.currentTime || 0) / 1000;
        if (!saved.paused) audioEl.play().catch(() => {});
    }, { once: true });

    let _t = 0;
    function saveState() {
        const s = getState();
        if (s) {
            s.currentTime = Math.round(audioEl.currentTime * 1000);
            s.paused = audioEl.paused;
            localStorage.setItem(AK, JSON.stringify(s));
        }
    }
    audioEl.addEventListener('timeupdate', function () {
        const n = Date.now(); if (n - _t < 1000) return; _t = n;
        saveState();
    });
    audioEl.addEventListener('pause', saveState);
    audioEl.addEventListener('ended', function () {
        localStorage.removeItem(AK);
        player.style.display = 'none';
        window.removeEventListener('beforeunload', saveState);
    });
    window.addEventListener('beforeunload', saveState);
})();
