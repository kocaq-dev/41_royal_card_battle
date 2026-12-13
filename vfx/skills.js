/* VFX SKILLS — animasi cast skill ke lawan.
   Urutan: banner → proyektil melesat dari kartu pop-up ke target → dampak → efek khas skill → callout / kartu mini terbang.
   Dipanggil dari js/app-module.js: VFX.skill(skillId, titikPemakai, titikTarget, ctx)
   ctx = { actorId, targetId, actorName, targetName, meId, name, rarity, sound }. Tambah skill baru: tambah satu `case` di `go()` dan satu entri di DEF. */
(function () {
    'use strict';
    const { add, R, TAU, RM, MOBILE, sparks, stars, ring, flash } = VFX._;
    let W = innerWidth, H = innerHeight; addEventListener('resize', () => { W = innerWidth; H = innerHeight; });

    /* warna + ikon tiap skill (mengikuti prototipe) */
    const DEF = {
        shield: { c: '#38bdf8', i: '🛡️' }, peek: { c: '#c084fc', i: '👁️' }, skip: { c: '#f87171', i: '⏭️' }, reverse: { c: '#34d399', i: '🔄' },
        honesty: { c: '#fbbf24', i: '⚖️' }, impostor: { c: '#e879f9', i: '🎭' }, thief: { c: '#a855f7', i: '🥷' }, wizard: { c: '#d946ef', i: '🪄' },
        devil: { c: '#ef4444', i: '😈' }, god: { c: '#fde047', i: '👑' }
    };

    /* ------------------------------ posisi di layar ------------------------------ */
    const $ = id => document.getElementById(id);
    function seatEl(uid, ctx) {        // avatar pemain: milik sendiri atau kursi lawan
        if (!uid) return null;
        if (uid === ctx.meId) return $('my-avatar-badge');
        const t = [...document.querySelectorAll('[data-timer-uid]')].find(x => x.dataset.timerUid === uid);
        return t && (t.closest('.patji-opponent-avatar') || t.parentElement);
    }
    function pt(el, fb) {              // titik tengah + sisi atas elemen (fallback: titik yang diberikan game)
        const r = el && el.getBoundingClientRect();
        if (r && r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom };
        return fb ? { x: fb.x, y: fb.y, top: fb.y - 40, bottom: fb.y + 40 } : null;
    }
    function seats(ctx, exceptUid) {   // semua kursi pemain (opsional tanpa pemakai skill)
        const ids = new Set([...document.querySelectorAll('[data-timer-uid]')].map(x => x.dataset.timerUid));
        if (ctx.meId) ids.add(ctx.meId);
        return [...ids].filter(u => u !== exceptUid).map(u => pt(seatEl(u, ctx))).filter(Boolean);
    }

    /* ------------------------------- elemen DOM -------------------------------- */
    function spawn(cls, x, y, text, ms) {
        const e = document.createElement('div'); e.className = cls; e.style.left = x + 'px'; e.style.top = y + 'px';
        if (text) e.textContent = text; document.body.appendChild(e); setTimeout(() => e.remove(), ms); return e;
    }
    function callout(p, text, c) {
        if (!p) return;
        const b = document.createElement('div'); b.className = 'skill-callout-tag'; b.textContent = text;
        b.style.left = Math.min(W - 130, Math.max(130, p.x)) + 'px';
        b.style.top = (p.top < 130 ? p.bottom + 12 : Math.max(24, p.top - 10)) + 'px';   // dekat tepi atas: tampil di bawah avatar
        b.style.borderColor = c; b.style.boxShadow = `0 6px 18px rgba(0,0,0,.75), 0 0 12px ${c}`;
        document.body.appendChild(b); setTimeout(() => b.remove(), 1500);
    }
    function banner(icon, name, rar, sub, c, top) {
        const b = document.createElement('div'); b.className = 'attack-announce-banner'; b.style.borderColor = c; if (top != null) b.style.top = top + 'px';
        b.style.boxShadow = `0 12px 35px rgba(0,0,0,.85), 0 0 28px ${c}`;
        const t = document.createElement('div'); t.className = 'aab-t';
        const i = document.createElement('i'); i.textContent = icon;
        const n = document.createElement('span'); n.textContent = name;
        const r = document.createElement('span'); r.className = 'aab-r'; r.textContent = rar;
        t.append(i, n, r);
        const s = document.createElement('div'); s.className = 'aab-s'; s.textContent = sub;
        b.append(t, s); document.body.appendChild(b); setTimeout(() => b.remove(), 1850);
    }
    function miniCard(a, b, label, red, arc = 0) {   // kartu mini terbang (tukar / curi / dewa)
        const e = document.createElement('div'); e.className = 'vfx-flying-mini-card';
        if (red) { e.style.background = 'linear-gradient(160deg, #87171f 0%, #4d080c 100%)'; e.style.color = '#fde68a'; }
        e.style.left = (a.x - 17) + 'px'; e.style.top = (a.y - 24 + arc) + 'px'; e.textContent = label; document.body.appendChild(e);
        e.style.transition = 'opacity .25s';
        e.animate([{ transform: 'none' }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y - arc}px) rotate(360deg) scale(1.15)` }], { duration: 550, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
        setTimeout(() => { e.style.opacity = '0'; setTimeout(() => e.remove(), 260); }, 560);
    }

    /* --------------------------------- suara ----------------------------------- */
    let AC = null;
    function unlockAudio() {   // iOS hanya mengizinkan AudioContext dibuka di dalam sentuhan
        try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (e) { }
    }
    function whoosh(rar, on) {   // desis proyektil (mengikuti pengaturan suara game)
        if (!on) return;
        try {
            AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
            const hi = rar === 'legendary' || rar === 'mythic', mid = rar === 'epic', t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(), d = .38;
            o.type = hi || mid ? 'sawtooth' : 'triangle';
            o.frequency.setValueAtTime(hi ? 620 : mid ? 480 : 360, t); o.frequency.exponentialRampToValueAtTime(hi ? 140 : 110, t + d);
            g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.22, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + d);
            o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
        } catch (e) { }
    }

    /* --------------------- dampak (pengganti objek 3D di prototipe) --------------------- */
    function impact(x, y, c, grand, ms) {
        const k = grand ? 1.6 : 1;
        add({ x, y, size: 20 * k, s1: 120 * k, color: c, life: ms * .6, a: .85, fo: 1.4 });
        add({ type: 'ring', x, y, size: 16, s1: 90 * k, lw: 4, color: c, life: ms * .7 });
        VFX.org.smoke(x, y, [c], 18 * k, { s: 36 * k, v: 190, life: ms * .9 });
        VFX.org.swirl(x, y, [c, '#fff'], 78 * k, 10, ms * .8);
        if (grand) add({ type: 'rays', x, y, n: 14, size: 40, s1: 230, color: c, life: ms, vr: .6, a: .55, fo: 1.2 });
    }

    /* ------------------------------ proyektil skill ------------------------------ */
    function launch(from, to, c, icon, rar, onImpact) {
        const hi = rar === 'legendary' || rar === 'mythic';
        ring(from.x, from.y, c, 0, 150, 4); stars(from.x, from.y, [c, '#fff'], 26, .9);
        const p = document.createElement('div'); p.className = 'skill-projectile'; p.style.left = from.x + 'px'; p.style.top = from.y + 'px';
        p.style.background = `radial-gradient(circle, #ffffff 18%, ${c} 72%, transparent 100%)`; p.style.boxShadow = `0 0 32px ${c}, 0 0 60px #ffffff`; p.textContent = icon;
        document.body.appendChild(p);
        for (let s = 0; s <= 14; s++) { const u = s / 14, v = u * u * (3 - 2 * u); VFX.org.smoke(from.x + (to.x - from.x) * v, from.y + (to.y - from.y) * v, [c], 3, { s: 30, v: 35, up: 10, life: 550, delay: u * 440 }); }
        for (let s = 1; s <= 10; s++) setTimeout(() => {   // jejak berkilau sepanjang lintasan
            const u = s / 10; sparks(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u, [c], 7, .42, 500);
            sparks(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u, ['#fff'], 3, .3, 400);
        }, s / 10 * 480);
        p.style.transition = 'none';
        p.animate([{ transform: 'translate(-50%, -50%)' }, { transform: `translate(-50%, -50%) translate(${to.x - from.x}px, ${to.y - from.y}px) scale(1.42) rotate(360deg)` }], { duration: 520, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
        setTimeout(() => {
            p.remove(); flash('rgba(255,255,255,1)', hi ? .35 : .18, 240);
            ring(to.x, to.y, c, 0, 210, 5); ring(to.x, to.y, '#fff', 75, 145, 3.5);
            sparks(to.x, to.y, [c], 44, 1.25); stars(to.x, to.y, ['#fff'], 24, 1);
            onImpact();
        }, 540);
    }

    /* --------------------------------- skill ---------------------------------- */
    function skill(id, from, to, ctx) {
        if (RM) return;
        ctx = ctx || {}; if (id === 'swap') id = 'impostor';
        const d = DEF[id] || DEF.shield, c = d.c, icon = d.i, rar = String(ctx.rarity || 'common').toLowerCase();
        const mid = { x: W / 2, y: H * .45, top: H * .45 - 60, bottom: H * .45 + 60 };
        const A = pt(seatEl(ctx.actorId, ctx), from) || mid;                       // pemakai skill
        const B = pt(seatEl(ctx.targetId, ctx), to);                               // target (jika ada)
        const T = pt($('felt-table-el')) || mid;                                   // tengah meja
        const tn = ctx.targetName || 'Lawan', TN = String(tn).toUpperCase(), nm = ctx.name || String(id).toUpperCase(), RL = rar.toUpperCase();

        function go() {
            const pop = pt(document.querySelector('#skp .skp-card')), S = pop && pop.top < H ? pop : mid;   // proyektil keluar dari kartu pop-up
            const Bt = B || T;
            const hot = [A, B, ...(id === 'honesty' || id === 'devil' ? seats(ctx) : [])].some(s => s && s.y < 150);   // avatar dekat tepi atas: banner turun ke bawah kartu pop-up
            const bt = hot ? Math.min(H - 110, (pop ? pop.bottom : H * .62) + 14) : null;
            const say = sub => banner(icon, nm, RL, sub, c, bt);
            const at = (dest, grand, ms, fn) => launch(S, dest, c, icon, rar, () => { impact(dest.x, dest.y, c, grand, ms); fn(); });
            whoosh(rar, !!ctx.sound);
            switch (id) {
                case 'shield':
                    say('Mengaktifkan Perisai Berlian Pelindung!');
                    at(A, false, 1150, () => { VFX.org.aura(A, ['#38bdf8', '#1d4ed8'], '🛡️'); callout(A, '🛡️ PERISAI AKTIF (2 PUTARAN)', c); });
                    break;
                case 'peek':
                    say(`Memindai Seluruh Kartu ${tn}!`);
                    at(Bt, false, 1200, () => { VFX.org.aura(Bt, ['#a855f7', '#6b21a8'], '👁️'); callout(Bt, `👁️ KARTU ${TN} TERLIHAT!`, c); });
                    break;
                case 'skip':
                    say(`Menyegel Giliran ${tn}!`);
                    at(Bt, false, 1100, () => { VFX.org.aura(Bt, ['#ef4444', '#7f1d1d'], '🚫'); callout(Bt, `⏭️ GILIRAN ${TN} DILEWATI!`, c); });
                    break;
                case 'reverse':
                    say('Membalikkan Arah Putaran Meja!');
                    at(T, false, 1300, () => { VFX.org.swirl(T.x, T.y, ['#34d399', '#a7f3d0'], 210, 34, 1400, -1, .6); VFX.org.smoke(T.x, T.y, ['#059669'], 24, { s: 60 }); VFX.org.emoji(T.x, T.y, '🔄', 90, 1300); ring(T.x, T.y, '#34d399', 0, 520, 6); callout(T, '🔄 ARAH GILIRAN DIBALIK!', c); });
                    break;
                case 'impostor':
                    say(`Menukar Kartu Terburuk dengan ${tn}!`);
                    at(Bt, false, 1250, () => {
                        ring(Bt.x, Bt.y, '#e879f9', 0, 180, 4); ring(A.x, A.y, '#fde047', 0, 180, 4);
                        miniCard(A, Bt, '2♣', true, -18); setTimeout(() => miniCard(Bt, A, 'A♥', false, 18), 120);
                        callout(Bt, `🎭 TUKAR KARTU DENGAN ${TN}!`, c); callout(A, '✨ DAPAT KARTU TERBAIK!', '#fde047');
                    });
                    break;
                case 'thief':
                    say(`Menyambar Kartu Terbaik Milik ${tn}!`);
                    at(Bt, false, 1250, () => {
                        miniCard(Bt, A, 'A♠', false, -16); setTimeout(() => miniCard(A, Bt, '3♦', true, 16), 120);
                        callout(Bt, `🥷 KARTU TERBAIK ${TN} DICURI!`, c);
                    });
                    break;
                case 'wizard':
                    say('Mentransformasi Seluruh Kartu di Tangan!');
                    at(A, false, 1250, () => { stars(A.x, A.y, ['#d946ef'], 48, 1.2); stars(A.x, A.y, ['#fde047'], 32, 1); callout(A, '🪄 SEMUA KARTU BERUBAH JENIS!', c); });
                    break;
                case 'honesty':
                    say('Membuka Kartu Seluruh Pemain di Meja!');
                    at(T, false, 1300, () => {
                        ring(T.x, T.y, '#fbbf24', 0, 420, 5.5);
                        seats(ctx).forEach((s, i) => setTimeout(() => { ring(s.x, s.y, '#fbbf24', 0, 120, 3); VFX.org.aura(s, ['#fbbf24', '#b45309'], '⚖️', 1050); }, i * 80));
                        callout(T, '⚖️ SEMUA KARTU TERBUKA 1 PUTARAN!', c);
                    });
                    break;
                case 'devil':
                    say('Mengacak Ulang Seluruh Kartu Lawan!');
                    at(T, true, 1500, () => {
                        VFX.org.devil(T, seats(ctx, ctx.actorId));
                        callout(T, '😈 KARTU SEMUA LAWAN DIACAK ULANG!', c);
                    });
                    break;
                case 'god':
                    say('Menurunkan 4 Kartu Terbaik dari Langit!');
                    at(T, true, 1600, () => {
                        VFX.org.god(T);
                        ['A♠', 'A♥', 'K♠', 'K♦'].forEach((l, i) => setTimeout(() => miniCard(T, A, l, false), 1500 + i * 160));
                        callout(T, '👑 4 KARTU TERBAIK DIPILIH!', c);
                    });
                    break;
                default:   // skill baru tanpa efek khusus: tetap ada proyektil ke target
                    say(B ? `Menyerang ${tn}!` : 'Skill dipakai!');
                    at(Bt, false, 1200, () => callout(Bt, `${icon} ${nm}`, c));
            }
        }
        setTimeout(go, MOBILE ? 240 : 620);   // beri waktu kartu pop-up tampil dulu
    }

    Object.assign(window.VFX, { skill, unlockAudio });
})();
