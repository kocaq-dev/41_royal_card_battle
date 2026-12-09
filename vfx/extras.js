/* VFX EXTRAS — confetti, kembang api, title slam (teks besar), perayaan menang. */
(function () {
    'use strict';
    const { add, R, TAU, RM, MOBILE, sparks, ring, flash, shake, stream } = VFX._;
    let W = innerWidth, H = innerHeight; addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
    const PAL = ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#fff', '#a78bfa', '#fb7185'];

    function confetti(n = 70) {
        for (let i = 0; i < n; i++) add({ type: 'rect', comp: 'source-over', ph: R(0, 6), x: R(0, W), y: -20, vx: R(-70, 70), vy: R(120, 300), ay: 90, rot: R(0, TAU), vr: R(-6, 6), size: R(8, 14), color: PAL[i % PAL.length], life: R(2200, 3600), delay: R(0, 900), fo: .3 });
    }
    function fireworks(n = 4) {
        if (RM || !VFX.config.fireworks) return;
        for (let i = 0; i < n; i++) setTimeout(() => {
            const x = R(W * .15, W * .85), y = R(H * .12, H * .42), c = PAL[Math.floor(R(0, PAL.length))];
            const a = { x, y: H }, b = { x, y }, mid = { x: x + R(-40, 40), y: (H + y) / 2 };
            for (let j = 0; j < 7; j++) add({ type: 'glow', path: { a, b, c: mid }, x, y: H, life: 600, delay: j * 18, size: 7 - j * .6, s1: 1, color: '#fde68a' });
            setTimeout(() => {
                const m = Math.round(64 * VFX.config.intensity);
                for (let j = 0; j < m; j++) { const ang = j / m * TAU + R(-.05, .05), v = R(200, 330); add({ type: 'streak', x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, ay: 170, drag: 1.5, life: R(1000, 1500), size: R(1.6, 3), len: .06, color: j % 4 ? c : '#fff', fo: 1.3 }); }
                add({ x, y, size: 10, s1: 150, color: c, life: 500, a: .7, fo: 1.5 }); ring(x, y, c, 0, 120, 2);
            }, 620);
        }, i * 380 + R(0, 120));
    }
    function titleSlam(text, color = '#fbbf24', ms = 1700) {
        if (RM || !VFX.config.titleSlam) return;
        const e = document.createElement('div'); e.className = 'vfx-title'; e.style.setProperty('--c', color); e.style.setProperty('--ms', ms + 'ms');
        e.textContent = text; document.body.appendChild(e); setTimeout(() => e.remove(), ms + 150);
    }
    function celebrate(perfect, mine) {      // dipanggil di layar kemenangan
        confetti(perfect || mine ? 100 : 45);
        if (perfect) { fireworks(6); setTimeout(() => ring(W / 2, H * .4, '#fbbf24', 0, 420, 5), 200); }
        else if (mine) fireworks(3);
    }
    Object.assign(window.VFX, { confetti, fireworks, titleSlam, celebrate });
})();
