/* VFX CORE — mesin partikel canvas (additive blending). Jangan diubah kecuali menambah tipe partikel. */
/* =====================================================================
   VFX ENGINE — 41 Card Battle
   Canvas 2D + additive blending. Hanya visual: tidak menyentuh logika game.
   API (window.VFX): sparks, ring, flash, shake, rarity, charge, ambient,
                     skill, confetti, burst (kompatibel dengan versi lama)
   ===================================================================== */
(function () {
    'use strict';
    const RM = false;   // efek skill tetap tampil walau "kurangi animasi" aktif
    const MOBILE = Math.min(innerWidth, innerHeight) < 640 || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const CFG = Object.assign({ intensity: 1, shake: true, ambient: true, titleSlam: true, fireworks: true }, window.VFX_CONFIG || {});
    const q = n => Math.max(1, Math.round(n * CFG.intensity));
    const CAP = Math.round((MOBILE ? 260 : 900) * Math.max(1, CFG.intensity));
    const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a);
    let cv, cx, W = innerWidth, H = innerHeight, dpr = 1, P = [], run = false, last = 0, avg = 16, Q = 1;   // Q: kualitas adaptif (turun bila frame melambat)

    function setup() {
        if (cv) return;
        cv = document.createElement('canvas'); cv.id = 'vfx-canvas';
        cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:98;pointer-events:none';
        document.body.appendChild(cv); cx = cv.getContext('2d'); size();
        if (MOBILE) Object.defineProperty(cx, 'shadowBlur', { get: () => 0, set: () => { } });   // shadowBlur sangat berat di HP
        addEventListener('resize', size);
    }
    function size() { dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.25 : 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }

    const spr = {};
    function sprite(c) {
        if (spr[c]) return spr[c];
        const s = document.createElement('canvas'); s.width = s.height = 64;
        const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, '#fff'); r.addColorStop(.28, c); r.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64); return spr[c] = s;
    }

    function add(o) {
        if (Q < 1 && o.type !== 'fn' && o.type !== 'flash' && o.type !== 'vig' && o.type !== 'text' && Math.random() > Q) return;
        if (RM || (P.length > CAP && o.type !== 'fn' && P.length > CAP * 2.2)) return; setup();
        P.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 900, delay: 0, age: 0, size: 8, s1: null, color: '#fff', type: 'glow', rot: 0, vr: 0, a: 1, fo: 1 }, o));
        if (!run) { run = true; last = performance.now(); requestAnimationFrame(loop); }
    }

    function loop(t) {
        const dt = Math.min(.05, (t - last) / 1000); avg += (Math.min(100, t - last) - avg) * .1; last = t;
        Q = avg > 26 ? Math.max(.4, Q - .03) : avg < 19 ? Math.min(1, Q + .01) : Q;
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
        for (let i = P.length - 1; i >= 0; i--) {
            const p = P[i];
            if (p.delay > 0) { p.delay -= dt * 1000; continue; }
            p.age += dt * 1000; const k = p.age / p.life;
            if (k >= 1) { P.splice(i, 1); continue; }
            if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; }
            p.vx += p.ax * dt; p.vy += p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
            if (p.orb) { const o = p.orb; o.a += o.w * dt; const rr = o.r + (o.r1 - o.r) * k; p.x = o.cx + Math.cos(o.a) * rr; p.y = o.cy + Math.sin(o.a) * rr; }
            if (p.path) { const o = p.path, u = k * k * (3 - 2 * k), m = 1 - u; p.x = m * m * o.a.x + 2 * m * u * o.c.x + u * u * o.b.x; p.y = m * m * o.a.y + 2 * m * u * o.c.y + u * u * o.b.y; }
            draw(p, k);
        }
        if (P.length) requestAnimationFrame(loop); else { run = false; cx.clearRect(0, 0, W, H); }
    }

    function draw(p, k) {
        const s = p.s1 == null ? p.size : p.size + (p.s1 - p.size) * k;
        const al = p.a * Math.pow(1 - k, p.fo) * Math.min(1, k / .06);
        if (al <= .002) return;
        cx.globalCompositeOperation = p.comp || 'lighter'; cx.globalAlpha = Math.min(1, al);
        switch (p.type) {
            case 'glow': cx.drawImage(sprite(p.color), p.x - s, p.y - s, s * 2, s * 2); break;
            case 'streak': {
                const l = p.len || .05; cx.strokeStyle = p.color; cx.lineWidth = s; cx.lineCap = 'round';
                cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * l, p.y - p.vy * l); cx.stroke();
                cx.drawImage(sprite(p.color), p.x - s * 2.2, p.y - s * 2.2, s * 4.4, s * 4.4); break;
            }
            case 'ring': case 'hex': {   // gelombang kejut sobek: busur tak rata, bukan lingkaran/heksagon sempurna
                const sd = p.sd || (p.sd = R(1, 99));
                cx.strokeStyle = p.color; cx.lineCap = 'round';
                for (let j = 0; j < 11; j++) {
                    const a0 = sd + j * TAU / 11 + p.rot + k * (j % 2 ? .7 : -.4), span = .25 + .4 * Math.abs(Math.sin(sd * j + 1));
                    cx.lineWidth = Math.max(.5, (p.lw || 4) * (1 - k) * (.4 + 1.5 * Math.abs(Math.sin(sd + j * 2.3))));
                    cx.beginPath();
                    for (let m = 0; m <= 6; m++) { const a = a0 + span * m / 6, r = Math.max(1, s) * (1 + .09 * Math.sin(a * 5 + sd) + .06 * Math.sin(a * 11 - k * 9)); m ? cx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r) : cx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
                    cx.stroke();
                }
                break;
            }
            case 'rays': {   // sinar lembut dengan panjang & lebar acak
                cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
                const g = cx.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g;
                for (let i = 0; i < p.n; i++) {
                    const a = i * TAU / p.n + Math.sin(i * 7.3) * .2, len = s * (.55 + .45 * Math.abs(Math.sin(i * 3.7 + k * 3)));
                    for (const w of [.2, .1, .04]) { cx.globalAlpha = Math.min(1, al) * .45; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len); cx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len); cx.fill(); }
                }
                cx.restore(); break;
            }
            case 'img': cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.drawImage(p.img, -s * (p.sx || 1), -s * (p.sy || 1), s * 2 * (p.sx || 1), s * 2 * (p.sy || 1)); cx.restore(); break;
            case 'fn': cx.save(); p.fn(cx, k, p); cx.restore(); break;
            case 'beam': {   // pilar cahaya vertikal
                const g = cx.createLinearGradient(p.x - s, 0, p.x + s, 0);
                g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
                cx.fillStyle = g; cx.fillRect(p.x - s, 0, s * 2, H); break;
            }
            case 'flare': {  // garis lensa anamorfik horizontal
                const g = cx.createLinearGradient(p.x - s, 0, p.x + s, 0);
                g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
                cx.fillStyle = g; cx.fillRect(p.x - s, p.y - (p.lw || 3) / 2, s * 2, p.lw || 3); break;
            }
            case 'chev': cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.strokeStyle = p.color; cx.lineWidth = p.lw || 10; cx.lineCap = 'round'; cx.lineJoin = 'round';
                cx.shadowColor = p.color; cx.shadowBlur = 22; cx.beginPath(); cx.moveTo(-s * .5, -s); cx.lineTo(s * .5, 0); cx.lineTo(-s * .5, s); cx.stroke(); cx.restore(); break;
            case 'bolt': {   // retakan / petir bergerigi
                cx.strokeStyle = p.color; cx.lineWidth = (p.lw || 3) * (1 - k * .5); cx.shadowColor = p.color; cx.shadowBlur = 16; cx.lineJoin = 'round';
                const n = Math.max(2, Math.ceil(p.pts.length * Math.min(1, k * 5 + .15)));
                cx.beginPath(); cx.moveTo(p.x + p.pts[0][0], p.y + p.pts[0][1]); for (let i = 1; i < n; i++) cx.lineTo(p.x + p.pts[i][0], p.y + p.pts[i][1]);
                cx.stroke(); cx.shadowBlur = 0; break;
            }
            case 'text': cx.font = `700 ${s}px serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = p.color; cx.shadowColor = p.color; cx.shadowBlur = 14; cx.fillText(p.text, p.x, p.y); cx.shadowBlur = 0; break;
            case 'rect': cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.cos(p.age / 90 + p.ph)); cx.fillStyle = p.color; cx.fillRect(-s / 2, -s * .3, s, s * .6); cx.restore(); break;
            case 'flash': { const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s); g.addColorStop(0, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H); break; }
            case 'vig': { const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.hypot(W, H) * .6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, p.color); cx.fillStyle = g; cx.fillRect(0, 0, W, H); break; }
        }
        cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    }

    /* ----------------------------- primitif ----------------------------- */
    function sparks(x, y, cols, n, pw = 1, life = 1000) {
        n = q(n);
        for (let i = 0; i < n; i++) {
            const a = R(0, TAU), v = R(140, 560) * pw;
            add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, ay: 420, drag: 1.7, life: life * R(.6, 1.25), size: R(1.4, 3.2), color: cols[i % cols.length], type: 'streak', len: R(.03, .07), fo: 1.4 });
            if (i % 3 === 0) add({ x, y, vx: Math.cos(a) * v * .35, vy: Math.sin(a) * v * .35 - 40, ay: 120, drag: 1.2, life: life * 1.3, size: R(4, 9), s1: 1, color: cols[i % cols.length], a: .8 });
        }
    }
    const ring = (x, y, c, delay = 0, max = 260, lw = 4) => add({ x, y, type: 'ring', size: 8, s1: max, lw, color: c, life: 750, delay, fo: .8 });
    const flash = (c, peak, ms) => add({ type: 'flash', x: W / 2, y: H * .45, size: Math.max(W, H), color: c, a: peak, life: ms, fo: 1.6 });
    const vig = (c, ms, a = 1) => add({ type: 'vig', color: c, life: ms, a, comp: 'source-over', fo: .9 });
    function shake(amp, ms) {
        return;   // getar layar dimatikan: background tidak boleh ikut bergerak
        const f = [];
        for (let i = 0; i < 12; i++) { const d = 1 - i / 12; f.push({ transform: `translate(${R(-1, 1) * amp * d}px,${R(-1, 1) * amp * d}px) rotate(${R(-1, 1) * amp * d * .06}deg)` }); }
        f.push({ transform: 'none' }); document.body.animate(f, { duration: ms, easing: 'linear' });
    }
    function bolt(x, y, ang, len, c, delay = 0, lw = 3) {
        const pts = [[0, 0]]; let d = 0, a = ang;
        while (d < len) { const st = R(18, 40); a += R(-.5, .5); d += st; pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
        add({ x, y, type: 'bolt', pts, color: c, lw, life: 520, delay, fo: .7 });
    }
    function stream(a, b, cols, n = 30, ms = 600, arc = .25, size = 7) {   // komet partikel menyusuri kurva
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, c = { x: mx - dy * arc, y: my + dx * arc };
        for (let i = 0; i < n; i++) add({ type: 'glow', path: { a, b, c }, x: a.x, y: a.y, life: 520, delay: i / n * ms, size: size * R(.7, 1.3), s1: 1.5, color: cols[i % cols.length], fo: 1.1 });
    }

    /* kompatibel dengan fungsi lama: burst(x,y,colors,n,power,ms) */
    const burst = (x, y, cols, n, pw = 1, ms = 1300) => sparks(x, y, cols, Math.round(n * 1.15), pw, ms * .8);
    window.VFX = Object.assign(window.VFX || {}, { config: CFG, sparks, ring, flash, shake, vig, burst, _: { add, R, TAU, RM, MOBILE, sparks, stars: (x, y, c, n, pw = 1) => sparks(x, y, c, n, pw), ring, flash, vig, shake, bolt, stream, q } });
})();
