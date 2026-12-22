/* Mesin efek suara. File suara: assets/sfx/fx/*.mp3 (dibuat oleh tools/make_sfx.py, boleh ditimpa dengan rekaman sendiri). */
(function () {
    'use strict';
    const DIR = 'assets/sfx/fx/';
    const VARIANTS = { select: 3, draw: 3, discard: 3, deal: 3, riffle: 3 };
    const DUCK = {   // [sisa volume musik, lama detik] saat momen besar
        gacha_ace: [.35, 2.2], reveal_rare: [.6, 1], reveal_epic: [.4, 1.8], reveal_legendary: [.2, 3], reveal_mythic: [.12, 4],
        cast_epic: [.45, 1.8], cast_legendary: [.3, 2.8], cast_mythic: [.12, 2.8], reach41: [.3, 2], victory: [.2, 3], victory41: [.12, 4], defeat: [.3, 2.5]
    };
    const NAMES = ('take_discard ui arm cancel tick tick_last alarm gacha_royal gacha_ace gacha_tear gacha_tear_ace gacha_deal gacha_select gacha_charge ' +
        'reveal_common reveal_rare reveal_epic reveal_legendary reveal_mythic gacha_glide gacha_equip other_got cast_common cast_rare cast_epic cast_legendary cast_mythic fly ' +
        'hit_shield hit_peek hit_skip hit_reverse hit_impostor hit_thief hit_wizard hit_devil hit_god hit_honesty blocked shatter targeted knock reach41 victory victory41 defeat').split(' ')
        .concat(...Object.entries(VARIANTS).map(([k, n]) => Array.from({ length: n }, (_, i) => k + (i + 1))));
    let ctx = null, bus = null, enabled = true, volume = 1;
    const buffers = {}, live = new Set(), last = {};

    function ensure() {
        if (ctx) return ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        const limiter = ctx.createDynamicsCompressor();   // cegah pecah saat banyak suara menumpuk
        limiter.threshold.value = -8; limiter.ratio.value = 12; limiter.attack.value = .003; limiter.release.value = .2;
        bus = ctx.createGain(); bus.gain.value = volume * .8;
        bus.connect(limiter); limiter.connect(ctx.destination);
        NAMES.forEach(load);
        return ctx;
    }
    function load(n) {
        if (!buffers[n]) buffers[n] = fetch(DIR + n + '.mp3')
            .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then(d => new Promise((ok, no) => ctx.decodeAudioData(d, ok, no)))
            .catch(e => { console.warn('SFX gagal dimuat:', n, e); delete buffers[n]; return null; });
        return buffers[n];
    }
    function play(name, o = {}) {
        if (!enabled || volume <= 0 || document.hidden || !ensure()) return;
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        const delay = o.delay || 0, key = name + '@' + delay, now = performance.now();
        if (now - (last[key] || 0) < 45) return;
        last[key] = now;
        const file = VARIANTS[name] ? name + (1 + Math.floor(Math.random() * VARIANTS[name])) : name;
        const at = ctx.currentTime + delay, asked = now;
        const ticket = { src: null, dead: false }; live.add(ticket);
        load(file).then(buf => {
            if (!buf || ticket.dead || performance.now() - asked > delay * 1000 + 600) { live.delete(ticket); return; }   // terlambat: jangan bunyi
            const src = ctx.createBufferSource(), g = ctx.createGain();
            src.buffer = buf;
            src.playbackRate.value = (o.rate || 1) * (VARIANTS[name] ? .97 + Math.random() * .06 : 1);
            g.gain.value = o.gain == null ? 1 : o.gain;
            src.connect(g); g.connect(bus);
            src.onended = () => live.delete(ticket);
            ticket.src = src; src.start(Math.max(at, ctx.currentTime));
        });
        const d = DUCK[name];
        if (d && api.onDuck) api.onDuck(d[0], d[1], delay);
    }

    /* Suara lemparan disintesis langsung (tanpa file): splat, plak, crack, chime, splash, fuse, boom. */
    let noiseBuf = null;
    function noiseBuffer() {
        if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
        return noiseBuf;
    }
    function shape(g, t, a, peak, dec) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); }
    function nz(t, o) {   // dengusan noise berfilter
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.a || .003, dec = o.dec || .15;
        src.buffer = noiseBuffer(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 1;
        f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + dec);
        shape(g, t, a, o.peak || .5, dec); src.connect(f); f.connect(g); g.connect(bus); src.start(t); src.stop(t + a + dec + .05);
    }
    function tone(t, o) {   // nada dengan luncuran frekuensi
        const x = ctx.createOscillator(), g = ctx.createGain(), a = o.a || .004, dec = o.dec || .15;
        x.type = o.type || 'sine'; x.frequency.setValueAtTime(o.f, t); if (o.f2) x.frequency.exponentialRampToValueAtTime(o.f2, t + a + dec);
        shape(g, t, a, o.peak || .4, dec); x.connect(g); g.connect(bus); x.start(t); x.stop(t + a + dec + .05);
    }
    function synth(kind, o = {}) {
        if (!enabled || volume <= 0 || document.hidden || !ensure()) return;
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        const t = ctx.currentTime + (o.delay || 0), G = o.gain == null ? 1 : o.gain;
        try {
            switch (kind) {
                case 'splat':  nz(t, { f: 1100, f2: 300, dec: .2, peak: .55 * G }); tone(t, { f: 230, f2: 65, dec: .17, peak: .5 * G }); nz(t + .05, { type: 'bandpass', f: 700, q: 2, dec: .12, peak: .22 * G }); break;
                case 'plak':   nz(t, { type: 'bandpass', f: 2000, q: 1.4, dec: .05, peak: .6 * G }); tone(t, { type: 'triangle', f: 650, f2: 180, dec: .09, peak: .45 * G }); tone(t + .07, { f: 420, f2: 260, dec: .2, peak: .22 * G }); break;
                case 'crack':  nz(t, { type: 'highpass', f: 2600, dec: .035, peak: .5 * G }); nz(t + .04, { type: 'highpass', f: 2000, dec: .04, peak: .4 * G }); tone(t + .02, { f: 170, f2: 80, dec: .14, peak: .35 * G }); nz(t + .09, { type: 'bandpass', f: 900, q: 2, dec: .14, peak: .18 * G }); break;
                case 'chime':  tone(t, { f: 880, dec: .35, peak: .22 * G }); tone(t + .09, { f: 1320, dec: .45, peak: .2 * G }); tone(t + .19, { f: 1760, dec: .5, peak: .12 * G }); break;
                case 'splash': nz(t, { type: 'bandpass', f: 1500, f2: 450, q: 1.2, a: .01, dec: .34, peak: .5 * G }); nz(t + .1, { type: 'highpass', f: 3000, dec: .1, peak: .12 * G }); break;
                case 'fuse': { const n = Math.max(3, Math.round((o.len || .6) / .045)); for (let i = 0; i < n; i++) nz(t + i * .045 + Math.random() * .02, { type: 'highpass', f: 5000, dec: .02, peak: (.1 + Math.random() * .08) * G }); break; }
                case 'boom':   nz(t, { f: 900, f2: 80, dec: .55, peak: .9 * G }); tone(t, { f: 95, f2: 32, dec: .5, peak: .85 * G }); nz(t + .02, { type: 'highpass', f: 2500, dec: .12, peak: .3 * G }); break;
                default: break;
            }
        } catch (e) { console.warn('synth', kind, e); }
    }
    function stopAll() { live.forEach(t => { t.dead = true; try { if (t.src) t.src.stop(); } catch (e) {} }); live.clear(); }

    /* Satu kartu skill dilepas. impact = detik sampai proyektil mengenai sasaran (mengikuti animasi). */
    function cast({ skill, rarity, mine, targetMe, blocked, shatter, impact }) {
        const gain = mine || targetMe ? 1 : .65;   // penonton mendengar lebih pelan
        const tier = rarity === 'mythic' ? 'mythic' : rarity;
        const id = skill === 'swap' ? 'impostor' : skill;
        play('cast_' + tier, { gain });
        if (targetMe) play('targeted', { delay: .12 });
        play('fly', { delay: Math.max(0, impact - .54), gain });
        play(blocked ? 'blocked' : 'hit_' + id, { delay: impact, gain });
        if (shatter && !blocked) play('shatter', { delay: impact + .25, gain });
    }
    const api = {
        play, cast, synth, stopAll, onDuck: null,
        unlock() { if (ensure() && ctx.state !== 'running') ctx.resume().catch(() => {}); },
        configure(on, vol) { enabled = !!on; volume = vol; if (bus) bus.gain.value = vol * .8; if (!on) stopAll(); }
    };
    window.SFX = api;
    ['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, api.unlock, true));
    document.addEventListener('click', e => {   // klik tombol di lobby / menu (di meja sudah punya suara sendiri)
        const b = e.target.closest && e.target.closest('button');
        if (b && !b.closest('#view-game')) play('ui');
    }, true);
})();
