/* VFX GACHA — antisipasi (charge), partikel latar, reveal per rarity. */
(function () {
    'use strict';
    const {add, R, TAU, RM, MOBILE, sparks, ring, flash, vig, shake, bolt, stream, q} = VFX._;
    let W = innerWidth, H = innerHeight; addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
    /* ------------------------------- gacha ------------------------------ */
    function charge(x, y, ms = 480) {   // energi tersedot ke kartu sebelum dibalik
        for (let i = 0; i < 40; i++) {
            const a = R(0, TAU), d = R(110, 280), life = ms * R(.7, 1);
            add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), life, size: R(2.5, 6), s1: 1, color: i % 2 ? '#fde68a' : '#ffffff', fo: .6 });
        }
        add({ x, y, size: 8, s1: 90, life: ms, color: '#fff7cc', a: .95, fo: 2 }); ring(x, y, '#fde68a', 0, 90, 3);
    }
    let amb = null;
    function ambient(on) {
        clearInterval(amb); if (!on || RM || !VFX.config.ambient) return;
        amb = setInterval(() => add({ x: R(0, W), y: H + 10, vx: R(-14, 14), vy: -R(60, 140), life: R(2800, 4600), size: R(2, 5), s1: 1, color: Math.random() < .3 ? '#fff' : '#fde68a', a: .65 }), MOBILE ? 260 : 130);
    }
    const COL = { common: '#7dd3fc', rare: '#3b82f6', epic: '#a855f7', legendary: '#fbbf24', mythic: '#e879f9' };
    function rarity(r, x, y, small, local) {
        const c = COL[r] || COL.common, k = small ? .5 : 1, w = ['#fff', c];
        ring(x, y, c, 0, 150 + 110 * k, 4);
        sparks(x, y, w, Math.round({ common: 12, rare: 34, epic: 64, legendary: 110, mythic: 150 }[r] * k), (r === 'legendary' || r === 'mythic') ? 1.5 : 1);
        if (r === 'common') return;
        add({ type: 'beam', x, size: 70 * k, s1: 12, color: c, life: 900, a: .55 });
        if (r === 'rare') { ring(x, y, '#fff', 120, 120, 2); return; }
        ring(x, y, c, 140, 320 * k, 3);
        for (let i = 0; i < 18; i++) add({ type: 'glow', orb: { cx: x, cy: y, r: 30, r1: 140 * k + 20, a: i * TAU / 18, w: r === 'epic' ? 4 : -5 }, life: r === 'epic' ? 1300 : 1800, size: 5, s1: 1, color: i % 2 ? c : '#fff', delay: i * 22, x, y });
        if (!local) { flash(r === 'epic' ? 'rgba(168,85,247,.7)' : (r === 'mythic' ? 'rgba(240,171,252,.95)' : 'rgba(255,230,140,.95)'), small ? .45 : .9, r === 'epic' ? 800 : 1400); vig(r === 'epic' ? 'rgba(46,16,101,.55)' : 'rgba(120,53,15,.5)', r === 'epic' ? 1200 : 1900, small ? .5 : 1); }
        if (!small) shake(r === 'epic' ? 5 : (r === 'mythic' ? 14 : 11), r === 'epic' ? 420 : (r === 'mythic' ? 900 : 760));
        if (r === 'mythic') {
            add({ type: 'rays', x, y, n: 16, size: 80, s1: Math.hypot(W, H) * .6, color: 'rgba(232,121,249,.9)', life: 3000, vr: .5, a: .6, fo: 1.2 });
            add({ type: 'rays', x, y, n: 10, size: 80, s1: Math.hypot(W, H) * .5, color: 'rgba(103,232,249,.8)', life: 3000, vr: -.7, a: .45, fo: 1.2 });
            add({ type: 'flare', x, y, size: 40, s1: Math.min(W, 1000) * .55, lw: 6, color: '#fff', life: 1300, a: 1 });
            ring(x, y, '#67e8f9', 200, 420 * k, 3); ring(x, y, '#fff', 380, 520 * k, 3);
            for (let i = 0; i < (MOBILE ? 24 : 50); i++) add({ type: 'text', text: '♠♥♦♣'[i % 4], x: R(0, W), y: -20, vx: R(-25, 25), vy: R(100, 220), ay: 25, size: R(16, 30), color: ['#e879f9', '#67e8f9', '#fff', '#fbbf24'][i % 4], life: R(2200, 3600), delay: R(200, 1800), a: .85 });
            setTimeout(() => sparks(x, y, ['#e879f9', '#67e8f9', '#fff'], 70, 1.3), 400);
        }
        if (r === 'legendary') {
            add({ type: 'rays', x, y, n: 12, size: 80, s1: Math.hypot(W, H) * .55, color: 'rgba(255,214,102,.9)', life: 2600, vr: .45, a: .6, fo: 1.2 });
            add({ type: 'flare', x, y, size: 40, s1: Math.min(W, 900) * .5, lw: 5, color: '#fff', life: 1100, a: .95 });
            ring(x, y, '#fff', 280, 380 * k, 3);
            for (let i = 0; i < (MOBILE ? 36 : 80); i++) add({ x: R(0, W), y: -10, vx: R(-20, 20), vy: R(120, 260), ay: 30, life: R(1600, 2800), delay: R(300, 1700), size: R(2, 4.5), s1: 1, color: Math.random() < .4 ? '#fff' : '#fbbf24', a: .85, type: 'glow' });
            setTimeout(() => sparks(x, y, ['#fbbf24', '#fff'], 50, 1.2), 450);
        }
    }

    Object.assign(window.VFX, { charge, ambient, rarity, COL });
})();
