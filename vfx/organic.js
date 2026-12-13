/* VFX ORGANIC — asap, api, bulu, petir bertekstur + sinematik kartu Iblis & Dewa. */
(function () {
    'use strict';
    const { add, R, TAU, MOBILE, sparks, flash, vig, bolt } = VFX._;
    const N = n => Math.max(1, Math.round(n * (MOBILE ? .4 : 1)));
    const S = () => Math.max(.65, Math.min(1, innerWidth / 650, innerHeight / 650));   // skala untuk layar kecil
    const pick = a => a[Math.random() * a.length | 0];
    const tex = {};
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    function puff(color) {          // gumpalan asap/api tak beraturan
        const key = color + (Math.random() * 3 | 0);
        if (tex[key]) return tex[key];
        const s = canvas(128, 128), g = s.getContext('2d');
        for (let i = 0; i < 38; i++) {
            const a = R(0, TAU), d = R(0, 38), r = R(8, 28) * (1 - d / 80), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
            g.globalAlpha = R(.15, .4); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        return tex[key] = s;
    }
    function feather() {
        if (tex.f) return tex.f;
        const s = canvas(40, 128), g = s.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, '#fff'); gr.addColorStop(.55, '#fff3c4'); gr.addColorStop(1, 'rgba(245,180,40,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(20, 2); g.bezierCurveTo(40, 25, 36, 85, 20, 126); g.bezierCurveTo(4, 85, 0, 30, 20, 2); g.fill();
        g.strokeStyle = '#d99a1b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, 8); g.quadraticCurveTo(23, 65, 20, 125); g.stroke();
        g.globalCompositeOperation = 'destination-out'; g.lineWidth = 1;
        for (let y = 24; y < 100; y += 9) { g.beginPath(); g.moveTo(20, y + 12); g.lineTo(y % 2 ? 40 : 0, y); g.stroke(); }
        return tex.f = s;
    }
    const fx = (fn, life, o) => add(Object.assign({ type: 'fn', fn, life, comp: 'lighter', fo: .8 }, o));
    function smoke(x, y, cols, n, o = {}) {
        for (let i = 0; i < N(n); i++) {
            const a = R(0, TAU), v = R(20, o.v || 150), s = R(.6, 1.3) * (o.s || 50) * S();
            add({ type: 'img', img: puff(pick(cols)), x: x + R(-12, 12), y: y + R(-12, 12), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 30), drag: 1.4,
                size: s * .4, s1: s * 1.7, rot: R(0, TAU), vr: R(-1.6, 1.6), life: R(.7, 1.2) * (o.life || 1100), delay: (o.delay || 0) + R(0, 150), a: o.a || .8, comp: o.comp || 'lighter', fo: 1.1 });
        }
    }
    function flames(x, y, cols, n, w, h, delay = 0, dur = 700) {   // lidah api naik meliuk
        for (let i = 0; i < N(n); i++) add({ type: 'img', img: puff(pick(cols)), x: x + R(-w, w), y: y + R(-10, 10), vx: R(-45, 45), vy: -R(.4, 1) * h, ax: R(-90, 90),
            size: R(26, 52) * S() * (MOBILE ? 1.2 : 1), s1: 6, sy: R(1.5, 2.4), rot: R(-.25, .25), life: R(600, 1100), delay: delay + R(0, dur), a: .9, fo: 1 });
    }
    function swirl(x, y, cols, r, n, ms, dir = 1, squash = 1, delay = 0) {   // pusaran pita cahaya meruncing
        for (let i = 0; i < n; i++) {
            const a0 = R(0, TAU), rr = R(.45, 1.1) * r, c = pick(cols), sp = R(3, 7) * dir, w = R(2, 9), len = R(.7, 1.9);
            fx((g, k) => {
                g.strokeStyle = c; g.lineCap = 'round';
                const rad = rr * (.35 + .65 * Math.sin(k * 2.4 + .3)), head = a0 + sp * k;
                for (let j = 0; j < 10; j++) {
                    const u = j / 10, a = head - dir * len * u, b = head - dir * len * (u + .12), q = rad * (1 + u * .18), q2 = rad * (1 + (u + .12) * .18);
                    g.lineWidth = w * (1 - u); g.beginPath(); g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * squash); g.lineTo(x + Math.cos(b) * q2, y + Math.sin(b) * q2 * squash); g.stroke();
                }
            }, ms * R(.75, 1), { delay: delay + R(0, ms * .25) });
        }
    }
    function emoji(x, y, t, s, ms, delay = 0) { add({ type: 'text', text: t, x, y, size: s * 1.7, s1: s, color: '#fff', life: ms, delay, comp: 'source-over', fo: .5 }); }

    /* ---------- pengganti kubah / segel / mata / pusaran ---------- */
    const aura = (p, cols, icon, ms = 1200) => {
        smoke(p.x, p.y, cols, 22, { s: 38, v: 90, up: 25 }); swirl(p.x, p.y, [...cols, '#fff'], 74, 14, ms);
        flames(p.x, p.y + 35, cols, 14, 35, 130); emoji(p.x, p.y, icon, 40, ms);
    };

    function claw(x, y, delay, dir) {
        for (let i = -1; i <= 1; i++) fx((g, k) => {
            const t = Math.min(1, k * 4), L = 190 * S(), ox = x + i * 34, oy = y - L * .6 + i * 8;
            const px = u => ox + dir * (u - .5) * L * .9, py = u => oy + u * L * 1.2;
            g.fillStyle = i ? '#ef4444' : '#ffd0c0'; g.beginPath(); g.moveTo(px(0), py(0));
            g.quadraticCurveTo(px(t * .5) + 17, py(t * .5) - 8, px(t), py(t)); g.quadraticCurveTo(px(t * .5) - 3, py(t * .5) + 3, px(0), py(0)); g.fill();
        }, 620, { delay: delay + (i + 1) * 45, fo: 1.3 });
    }
    function bats(x, y, n, delay) {
        for (let i = 0; i < N(n); i++) {
            const a = R(0, TAU), v = R(160, 420), s = R(9, 20), ph = R(0, 6);
            add({ type: 'fn', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - 110, drag: .7, life: R(1400, 2200), delay: delay + R(0, 350), fo: .4, comp: 'source-over',
                fn: (g, k, p) => {
                    const f = Math.sin(p.age / 55 + ph);
                    g.save(); g.translate(p.x, p.y); g.fillStyle = '#160308'; g.strokeStyle = '#ef4444'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * .3);
                    for (const d of [1, -1]) { g.moveTo(0, -s * .3); g.quadraticCurveTo(d * s, -s * (1 + f * .6), d * s * 2, -s * f); g.quadraticCurveTo(d * s * 1.4, s * .1, d * s, s * .2); g.quadraticCurveTo(d * s * .5, 0, 0, s * .5); }
                    g.fill(); g.stroke(); g.restore();
                } });
        }
    }
    function demonEyes(x, y, delay) {
        fx((g, k) => {
            const open = Math.min(1, k * 4) * (k > .85 ? (1 - k) / .15 : 1), s = Math.min(innerWidth, 560) / 560;
            for (const d of [-1, 1]) {
                const ex = x + d * 85 * s;
                g.drawImage(puff('#ef4444'), ex - 90 * s, y - 60 * s, 180 * s, 120 * s);
                g.fillStyle = '#ffdd55'; g.beginPath(); g.moveTo(ex - d * 48 * s, y + 14 * s);
                g.quadraticCurveTo(ex, y - 30 * s * open, ex + d * 55 * s, y - 28 * s * open); g.quadraticCurveTo(ex + d * 20 * s, y + 24 * s * open, ex - d * 48 * s, y + 14 * s); g.fill();
                g.fillStyle = 'rgba(90,0,0,.9)'; g.beginPath(); g.ellipse(ex, y, 4 * s, 15 * s * open, 0, 0, TAU); g.fill();
            }
        }, 1900, { delay, comp: 'source-over', fo: .5 });
    }

    function devil(T, targets) {
        const W = innerWidth, H = innerHeight, fire = ['#ff2a00', '#ff7a00', '#b91c1c', '#7e22ce'];
        vig('rgba(25,0,8,.95)', 3600, 1); flash('#dc2626', .5, 450);
        smoke(T.x, T.y - 30, ['#1a0010', '#3b0764'], 30, { s: 110, v: 170, life: 2600, comp: 'source-over' });
        demonEyes(T.x, T.y - 105, 250);
        const col = MOBILE ? 5 : 9;
        for (let i = 0; i < col; i++) flames(W * (i + .5) / col, H + 15, fire, 16, W / (col * 2), R(280, 520), R(0, 350), 1900);
        swirl(T.x, T.y, fire, Math.min(220, W * .46), N(40), 2000, -1, .55, 200);
        bats(T.x, T.y, 26, 450);
        for (let i = 0; i < 7; i++) { const x = R(W * .08, W * .92); bolt(x, -10, Math.PI / 2 + R(-.3, .3), H * R(.35, .65), i % 2 ? '#ff3b3b' : '#d8b4fe', 200 + i * 260, 5); }
        targets.forEach((s, i) => {
            const d = 800 + i * 220;
            claw(s.x, s.y, d, i % 2 ? 1 : -1); smoke(s.x, s.y, fire, 18, { delay: d + 80, s: 42, v: 190 }); flames(s.x, s.y + 30, fire, 14, 30, 210, d + 100, 500);
        });
        setTimeout(() => { flash('#ff5a00', .55, 350); sparks(T.x, T.y, ['#ff7a00', '#ff2a00', '#ffd166'], 130, 1.6, 1600); smoke(T.x, T.y, fire, 40, { s: 80, v: 380 }); }, 800);
        for (let i = 0; i < N(90); i++) add({ x: R(0, W), y: H + 10, vx: R(-50, 50), vy: -R(120, 360), size: R(2, 6), s1: 0, color: pick(fire), life: R(1500, 2800), delay: R(0, 1400) });
        VFX.titleSlam && VFX.titleSlam('AMUKAN IBLIS', '#ef4444', 2000);
    }

    function wings(x, y) {          // sayap dari ratusan lapis bulu yang mengembang
        const s = Math.min(1.1, innerWidth / 620, innerHeight / 600), img = feather();
        for (const d of [-1, 1]) for (let row = 0; row < (MOBILE ? 2 : 3); row++) for (let i = 0; i < (MOBILE ? 10 : 13); i++) {
            const u = i / (MOBILE ? 9 : 12), len = (55 + u * 115 - row * 22) * s;
            fx((g, k) => {
                const open = 1 - Math.pow(1 - Math.min(1, k * 2.6), 3), flap = Math.sin(k * 11) * .09;
                g.save(); g.translate(x + d * (28 + u * 190 * open) * s, y + (-Math.sin(u * 2.4) * 85 * open + row * 24 + flap * u * 260) * s);
                g.rotate(-d * (.15 + u * 1.25) * open); g.drawImage(img, -len * .16, -8, len * .32, len); g.restore();
            }, 2800, { delay: 250 + i * 28 + row * 60, a: .85, comp: 'source-over' });
        }
    }
    function shafts(x, H) {         // berkas cahaya surgawi lembut, lebar tak seragam
        for (let i = 0; i < (MOBILE ? 6 : 11); i++) {
            const dx = R(-260, 260) * S(), w = R(14, 70), ph = R(0, 6);
            fx((g, k) => {
                const bx = x + dx + Math.sin(k * 5 + ph) * 22, gr = g.createLinearGradient(0, 0, 0, H);
                gr.addColorStop(0, 'rgba(255,250,215,.55)'); gr.addColorStop(1, 'rgba(255,190,40,0)');
                g.fillStyle = gr;
                for (const m of [1, .6, .3]) { g.globalAlpha *= .75; g.beginPath(); g.moveTo(x + dx * .15 - w * m * .2, -20); g.lineTo(x + dx * .15 + w * m * .2, -20); g.lineTo(bx + w * m, H); g.lineTo(bx - w * m, H); g.fill(); }
            }, 3000, { delay: R(0, 300), fo: 1 });
        }
    }

    function god(T) {
        const W = innerWidth, H = innerHeight, gold = ['#ffd54a', '#fff3b0', '#ffaa00', '#ffffff'], cy = T.y - 40;
        vig('rgba(70,40,0,.9)', 3700, .9); flash('#fff7c2', .65, 600); shafts(T.x, H);
        for (let i = 0; i < 12; i++) smoke(i * W / 11, R(0, 50), ['#fff1c1', '#f5b942'], 4, { s: 95, v: 40, up: 0, life: 2800, a: .55 });
        smoke(T.x, cy, ['#ffd54a', '#fff3b0'], 26, { s: 100, v: 110, life: 2000, delay: 200 });
        wings(T.x, cy);
        emoji(T.x, cy - 20, '👑', 76, 2600, 500);
        swirl(T.x, cy, gold, Math.min(210, W * .45), N(36), 2200, 1, .42, 400);
        for (let i = 0; i < 6; i++) bolt(T.x + R(-160, 160), -10, Math.PI / 2 + R(-.25, .25), cy * R(.6, 1), i % 2 ? '#fff' : '#ffd54a', 350 + i * 210, 4);
        for (let i = 0; i < N(55); i++) add({ type: 'img', img: feather(), comp: 'source-over', x: R(0, W), y: R(-90, -20), vx: R(-35, 35), vy: R(120, 260), ax: R(-25, 25), size: R(14, 28), sx: .32, rot: R(0, TAU), vr: R(-2, 2), life: R(2600, 3800), delay: R(300, 1600), fo: .5 });
        for (let i = 0; i < N(140); i++) add({ x: R(0, W), y: R(-30, H * .7), vy: R(30, 110), size: R(1.5, 6), s1: 0, color: pick(gold), life: R(900, 2200), delay: R(0, 2200) });
        setTimeout(() => { flash('#ffffff', .5, 400); sparks(T.x, cy, gold, 160, 1.6, 1700); swirl(T.x, cy, gold, 280, N(24), 1200, -1, .7); }, 900);
        VFX.fireworks && setTimeout(() => VFX.fireworks(6), 1000);
        VFX.titleSlam && VFX.titleSlam('BERKAH DEWA', '#fde047', 2000);
    }
    setTimeout(() => { feather(); ['#ff2a00', '#ff7a00', '#b91c1c', '#7e22ce', '#ffd54a', '#fff3b0'].forEach(c => { for (let i = 0; i < 12; i++) puff(c); }); }, 1500);
    VFX.org = { puff, smoke, flames, swirl, aura, emoji, devil, god };
})();
