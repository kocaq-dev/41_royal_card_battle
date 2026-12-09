/* VFX SKILLS — satu efek unik per skill. Tambah skill baru: tambah fungsi di objek `fx`. */
(function () {
    'use strict';
    const {add, R, TAU, RM, MOBILE, sparks, ring, flash, vig, shake, bolt, stream, q} = VFX._;
    let W = innerWidth, H = innerHeight; addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
    /* ----------------------------- efek skill --------------------------- */
    function skill(id, from, to) {
        if (RM) return;
        const mid = { x: W / 2, y: H * .45 }, A = from || mid, B = to || null;
        const fx = {
            shield() {   // kubah heksagon pelindung
                [0, 140, 280].forEach((d, i) => add({ type: 'hex', x: A.x, y: A.y, size: 20, s1: 120 + i * 26, rot: R(0, 1), vr: .6, lw: 3.5, color: '#7dd3fc', life: 1000, delay: d }));
                flash('rgba(125,211,252,.35)', .5, 700); ring(A.x, A.y, '#e0f2fe', 0, 170, 3);
                for (let i = 0; i < 16; i++) add({ type: 'glow', orb: { cx: A.x, cy: A.y, r: 90, r1: 64, a: i * TAU / 16, w: 3.2 }, x: A.x, y: A.y, life: 1500, size: 4.5, s1: 1, color: i % 3 ? '#7dd3fc' : '#fff', delay: i * 30 });
            },
            peek() {     // pemindaian mata
                const T = B || mid;
                [0, 160, 320].forEach(d => add({ type: 'ring', x: T.x, y: T.y, size: 190, s1: 14, lw: 3, color: '#5eead4', life: 700, delay: d, fo: .5 }));
                add({ type: 'flare', x: T.x, y: T.y - 90, vy: 230, size: 150, s1: 150, lw: 3, color: '#99f6e4', life: 850, a: .95 });
                add({ type: 'glow', x: T.x, y: T.y, size: 6, s1: 60, color: '#5eead4', life: 700, delay: 500, a: .9 });
                for (let i = 0; i < 22; i++) add({ x: T.x + R(-80, 80), y: T.y + R(40, 100), vy: -R(60, 160), life: R(700, 1200), size: R(2, 4), s1: 1, color: '#5eead4', delay: R(0, 400) });
            },
            skip() {     // sabetan chevron melewati layar
                const y = (B || mid).y;
                for (let i = 0; i < 3; i++) add({ type: 'chev', x: -80, y, vx: (W + 240) / .75, size: 48 + i * 6, lw: 11, color: i % 2 ? '#fde68a' : '#fbbf24', life: 750, delay: i * 90, fo: .4 });
                for (let i = 0; i < 20; i++) add({ type: 'streak', x: -20, y: y + R(-70, 70), vx: R(1500, 2400), size: R(1.2, 2.6), len: R(.05, .14), color: '#fde68a', life: 650, delay: R(0, 300), fo: .5 });
                add({ type: 'flare', x: W / 2, y, size: W * .6, lw: 4, color: '#fff', life: 600, delay: 160, a: .8 }); flash('rgba(251,191,36,.3)', .45, 500);
                if (B) ring(B.x, B.y, '#fbbf24', 300, 140, 4);
            },
            reverse() {  // pusaran berbalik arah
                for (let i = 0; i < 44; i++) add({ type: 'glow', orb: { cx: mid.x, cy: mid.y, r: 190, r1: 20, a: i * TAU / 44 * 3, w: -7 }, x: mid.x, y: mid.y, life: 1100, size: R(3, 6), s1: 1, color: i % 3 ? '#fdba74' : '#fff', delay: i * 12 });
                ring(mid.x, mid.y, '#fb923c', 0, 280, 5); ring(mid.x, mid.y, '#fff', 520, 200, 3); flash('rgba(251,146,60,.4)', .5, 800);
            },
            impostor() { // kartu jelek diselip, kartu bagus dicuri
                const a = A, b = B || { x: W * .8, y: H * .3 };
                stream(a, b, ['#fca5a5', '#fecaca'], 26, 650, .3); stream(b, a, ['#86efac', '#fff'], 34, 650, -.3);
                add({ type: 'ring', x: b.x, y: b.y, size: 10, s1: 100, lw: 3, color: '#86efac', life: 600 });
                setTimeout(() => { sparks(a.x, a.y, ['#86efac', '#fff'], 30); ring(a.x, a.y, '#86efac', 0, 150, 4); sparks(b.x, b.y, ['#fca5a5'], 18); }, 650);
                flash('rgba(134,239,172,.25)', .4, 700);
            },
            wizard() {   // hujan simbol kartu & bintang sihir
                const glyphs = '♠♥♦♣', cols = ['#f9a8d4', '#fde68a', '#c4b5fd', '#fff'];
                for (let i = 0; i < 28; i++) add({ type: 'text', text: glyphs[i % 4], x: mid.x, y: mid.y, orb: { cx: mid.x, cy: mid.y, r: 30, r1: 170, a: i * TAU / 28, w: 4 }, size: 26, s1: 12, color: cols[i % 4], life: 1500, delay: i * 25 });
                for (let i = 0; i < 22; i++) add({ type: 'text', text: glyphs[i % 4], x: R(W * .15, W * .85), y: H * .8, vx: R(-25, 25), vy: -R(160, 320), life: R(1200, 1900), size: R(16, 28), color: cols[i % 4], delay: 500 + R(0, 700), a: .9 });
                ring(mid.x, mid.y, '#f9a8d4', 0, 300, 5); ring(mid.x, mid.y, '#fde68a', 200, 400, 3);
                flash('rgba(244,114,182,.5)', .65, 900); sparks(mid.x, mid.y, ['#f9a8d4', '#fde68a', '#fff'], 60, 1.2);
                if (window.VFX.titleSlam) VFX.titleSlam('PESULAP!', '#f9a8d4', 1500);
            },
            god() {      // pilar cahaya turun, kartu berputar
                flash('rgba(255,255,255,.95)', 1, 1300); vig('rgba(74,4,78,.6)', 2400, .9); shake(10, 700);
                add({ type: 'beam', x: mid.x, size: W * .1, s1: 14, color: 'rgba(240,171,252,.9)', life: 1900, a: .8 });
                add({ type: 'rays', x: mid.x, y: mid.y, n: 18, size: 60, s1: Math.hypot(W, H) * .6, color: 'rgba(232,121,249,.9)', life: 2600, vr: .5, a: .6 });
                add({ type: 'rays', x: mid.x, y: mid.y, n: 12, size: 60, s1: Math.hypot(W, H) * .5, color: 'rgba(103,232,249,.8)', life: 2600, vr: -.6, a: .4 });
                for (let i = 0; i < 12; i++) add({ type: 'rect', comp: 'lighter', ph: i, x: mid.x, y: mid.y, orb: { cx: mid.x, cy: mid.y, r: 190, r1: 70, a: i * TAU / 12, w: 3.5 }, size: 24, color: i % 2 ? '#e879f9' : '#67e8f9', life: 1900, delay: i * 40, rot: 0 });
                ring(mid.x, mid.y, '#fff', 0, 420, 6); ring(mid.x, mid.y, '#e879f9', 200, 520, 4); ring(mid.x, mid.y, '#67e8f9', 400, 360, 3);
                for (let i = 0; i < (MOBILE ? 40 : 90); i++) add({ x: R(0, W), y: -10, vx: R(-20, 20), vy: R(150, 330), life: R(1400, 2400), delay: R(0, 1200), size: R(2, 5), s1: 1, color: ['#e879f9', '#67e8f9', '#fff'][i % 3], a: .9 });
                sparks(mid.x, mid.y, ['#e879f9', '#67e8f9', '#fff'], 80, 1.5);
                if (window.VFX.titleSlam) VFX.titleSlam('DEWA!', '#e879f9', 1900);
            },
            honesty() {  // pemindaian cahaya hijau: semua kartu terbuka
                [0, 450].forEach(d => add({ type: 'flare', x: mid.x, y: -10, vy: H * 1.1, size: W * .6, lw: 6, color: '#86efac', life: 1000, delay: d, a: .95 }));
                [0, 200, 400].forEach(d => add({ type: 'ring', x: mid.x, y: mid.y, size: 20, s1: Math.min(W, H) * .5, lw: 4, color: '#4ade80', life: 900, delay: d, fo: .6 }));
                flash('rgba(134,239,172,.4)', .55, 900);
                for (let i = 0; i < 26; i++) add({ x: R(W * .1, W * .9), y: R(H * .2, H * .8), vy: -R(20, 70), life: R(900, 1500), size: R(2, 4.5), s1: 1, color: i % 3 ? '#86efac' : '#fff', delay: R(0, 700) });
                if (window.VFX.titleSlam) VFX.titleSlam('KEJUJURAN', '#4ade80', 1500);
            },
            swap() { fx.impostor(); },
            _oldSwap() {     // dua aliran bersilangan (lama)
                const a = A, b = B || { x: W * .8, y: H * .3 };
                stream(a, b, ['#7dd3fc', '#fff'], 34, 650, .28); stream(b, a, ['#a5f3fc', '#fff'], 34, 650, -.28);
                [a, b].forEach(p => { ring(p.x, p.y, '#7dd3fc', 0, 90, 3); setTimeout(() => { sparks(p.x, p.y, ['#7dd3fc', '#fff'], 28); ring(p.x, p.y, '#fff', 0, 130, 3); }, 650); });
            },
            thief() {    // asap ungu + curian emas
                const t = B || { x: W * .8, y: H * .3 };
                for (let i = 0; i < 14; i++) add({ type: 'glow', comp: 'source-over', x: t.x + R(-30, 30), y: t.y + R(-20, 30), vx: R(-50, 50), vy: -R(20, 90), size: R(26, 46), s1: R(60, 90), color: 'rgba(88,28,135,.85)', a: .75, life: R(900, 1400), delay: R(0, 200), fo: 1.2 });
                add({ type: 'ring', x: t.x, y: t.y, size: 12, s1: 110, lw: 3, color: '#c084fc', life: 600 });
                stream(t, A, ['#fbbf24', '#e9d5ff', '#fff'], 36, 700, .3, 8);
                setTimeout(() => { sparks(A.x, A.y, ['#fbbf24', '#e9d5ff', '#fff'], 36, 1); ring(A.x, A.y, '#fbbf24', 0, 160, 4); }, 720);
                flash('rgba(147,51,234,.4)', .5, 800); vig('rgba(46,16,101,.5)', 1200, .8);
            },
            devil() {    // neraka: retakan, bara, vinyet merah
                vig('rgba(127,29,29,.9)', 2200); flash('rgba(251,146,60,.85)', .9, 1100); shake(13, 800);
                ring(mid.x, mid.y, '#ef4444', 0, 360, 6); ring(mid.x, mid.y, '#f97316', 160, 460, 4); ring(mid.x, mid.y, '#fde68a', 320, 300, 3);
                add({ type: 'rays', x: mid.x, y: mid.y, n: 14, size: 60, s1: Math.hypot(W, H) * .55, color: 'rgba(239,68,68,.9)', life: 1900, vr: -.5, a: .55 });
                for (let i = 0; i < 9; i++) bolt(mid.x, mid.y, i * TAU / 9 + R(-.2, .2), Math.min(W, H) * R(.35, .6), i % 2 ? '#fb923c' : '#fde68a', i * 25, 3.5);
                for (let i = 0; i < (MOBILE ? 50 : 110); i++) add({ x: R(0, W), y: H + 10, vx: R(-25, 25), vy: -R(160, 460), ay: -30, life: R(1500, 2600), delay: R(0, 1300), size: R(2.5, 7), s1: 1, color: ['#f97316', '#fbbf24', '#ef4444'][i % 3], a: .9 });
                sparks(mid.x, mid.y, ['#ef4444', '#f97316', '#fde68a'], 70, 1.5);
            }
        };
        (fx[id] || fx.shield)();
    }

    Object.assign(window.VFX, { skill });
})();
