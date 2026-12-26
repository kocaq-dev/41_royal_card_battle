/* Sistem avatar chibi 41 Card Battle.
   Aset ada di js/avatar-data.js (dimuat otomatis, tidak memblokir lobby). */
(function () {
    'use strict';
    const BASE_NAMES = {
        m: ['Default', 'Coma Hair', 'Mullet', 'Mohawk', 'Undercut', 'Buzz Cut', 'Botak', 'Sanggul', 'Ponytail'],
        f: ['Pendek', 'Bob', 'Medium', 'Panjang', 'Twin Bun', 'Kuncir Dua', 'Sanggul', 'Hijab Simple', 'Hijab Layer', "Hijab Syar'i"]
    };
    const EXPR = 'Netral,Senyum,Tertawa,Wink,Senang,Terkejut,Kaget,Bingung,Marah,Sangat Marah,Kesal,Meremehkan,Senyum Licik,Sedih,Menangis,Pilu,Hampa,Malu,Gugup,Deg-degan,Berbinar,Mengantuk,Santai,Pusing,Takut,Nangis Banyak'.split(',');
    const SW = {
        skin: [null, '#f6d3bc', '#eeb98c', '#d69a74'],
        topC: [null, '#a642c4', '#3f6fd6', '#8fae45', '#efe3e0', '#3a3036'],
        hairC: [null, '#c8a8f0', '#f2c94c', '#f48fb1', '#4aa8e8', '#8a5236', '#34343c'],
        eyeC: [null, '#8a4be0', '#2f7be8', '#3cb04a', '#e8a81c', '#8d8d96']
    };
    // Latar mengikuti tema deck karakter
    const BG = [
        ['Ruby', '#f0707e', '#8f1630'], ['Violet', '#a77be8', '#3d1f73'], ['Amber', '#ffd466', '#a85c08'],
        ['Emerald', '#5fd39a', '#0f5e43'], ['Sapphire', '#6cb8f5', '#164a86'], ['Malam', '#5a4a78', '#150d28']
    ];
    // [grup, indeks, nama, x, y, lebar, diBelakang]
    const AC = [['h',0,'Mahkota',80,48,42],['h',1,'Daun Emas',80,58,58],['h',2,'Halo',80,30,48],['h',3,'Tanduk',80,54,58],['h',4,'Sayap Kepala',80,54,60],['h',5,'Topi Sulap',104,48,45],['h',6,'Goggles',80,64,62],['w',0,'Kacamata Bulat',80,104,58],['w',1,'Kacamata Kotak',80,104,58],['w',2,'Monokel',93,108,24],['w',3,'Kacamata Hitam',80,104,60],['w',4,'Topeng Rubah',113,72,42],['t',0,'Anting Rumbai',45,108,26],['t',1,'Kartu As',130,143,26],['t',2,'Pita Merah',108,64,34],['t',3,'Pita Ungu',52,64,34],['t',4,'Bunga Pink',50,75,28],['t',5,'Kupu-kupu',112,74,30],['t',6,'Rosette',114,105,25],['t',7,'Rumbai Berlian',47,108,24],['t',8,'Sayap',128,122,48,1],['t',9,'Rantai Berlian',80,138,46],['t',10,'Bunga Kuning',50,75,28],['t',11,'Bunga Sakura',50,75,28],['t',12,'Bunga Mawar',50,75,28],['t',13,'Bunga Lili',50,75,28],['t',14,'Bunga Ungu',50,75,28],['t',15,'Anting Bulan Bintang',45,108,25],['t',16,'Anting Berlian',45,108,22],['t',17,'Anting Tetes Merah',45,108,22],['t',18,'Anting Kristal Biru',45,108,26],['t',19,'Anting Sayap',45,108,26],['t',20,'Anting Batang Emas',45,108,26],['t',21,'Anting Mutiara',45,108,24],['t',22,'Anting Bintang',45,108,25],['t',23,'Anting Oval Emas',45,108,25]];
    // posisi mata tiap ekspresi (px gambar asli) & koreksi tiap base
    const EXP = [[121.7,52.8],[138.4,73],[116.5,117],[125.6,82],[107.1,71],[121.8,74],[134.3,96],[119.8,109],[115.6,60],[106.7,118],[122.9,60],[136.2,75],[123.4,61],[115.3,72],[110.9,68],[121.9,109],[133.6,61],[124.9,78],[113.6,119],[107.4,91],[134,95],[133.2,119],[112.9,80],[110,71],[108,75],[154,83]];
    // turunkan ekspresi yang mulutnya jauh dari dagu (setengah jarak, px gambar asli)
    const DROP = [0,12,12,15,0,10,0,15,19,0,20,18,12,19,14,17,11,17,19,0,10,22,23,0,10,14];
    const BO = [[0,0],[1,0],[2,-8],[4,-2],[2,-3],[2,5],[13,4],[2,18],[6,18],[-2,15]];
    const BX = [1,1,1,1.12,1,1.14,.90,.88,1,1];
    const BS = [1,1,.95,1,.95,1,1,1,.99,.96];
    // Ring banner: [nama, file, x, y, lebar, tinggi] dalam satuan viewBox avatar (100x100; avatar = lingkaran 0..100)
    const RING = [
        ['Royal', 'assets/rings/royal.webp', -25.35, -29.26, 151.42, 151.06],
        ['Celestial', 'assets/rings/celestial.webp', -31.14, -26.87, 157.3, 153.02],
        ['Sakura', 'assets/rings/sakura.webp', -24.49, -21.28, 148.99, 144.59],
        ['Spirit', 'assets/rings/spirit.webp', -26.87, -24.38, 153.38, 153.38],
        ['Forest', 'assets/rings/forest.webp', -28.25, -17.47, 151.71, 144.86],
        ['Ice Crystal', 'assets/rings/ice_crystal.webp', -24.58, -22.03, 150.17, 145.08],
        ['Steampunk', 'assets/rings/steampunk.webp', -26.61, -25.36, 158.21, 153.21],
        ['Batik', 'assets/rings/batik.webp', -25.71, -29.08, 153.55, 148.94],
        ['Gold Laurel', 'assets/rings/gold_laurel.webp', -18.1, -38.57, 128.67, 165.19],
        ['Blue Crystal', 'assets/rings/blue_crystal.webp', -15.23, -42.87, 129.28, 165.3],
        ['Pink Sakura', 'assets/rings/pink_sakura.webp', -9.2, -44.24, 125.67, 165.27],
        ['Green Vine', 'assets/rings/green_vine.webp', -8.99, -41.45, 124.88, 165.27],
        ['Purple Cosmic', 'assets/rings/purple_cosmic.webp', -10.71, -12.86, 121.47, 166.41],
        ['Frost Crystal', 'assets/rings/frost_crystal.webp', -14.45, -12.83, 128.86, 171.81],
        ['Red Ribbon', 'assets/rings/red_ribbon.webp', -8.46, -10.08, 123.9, 165.21],
        ['Card Suits', 'assets/rings/card_suits.webp', -13.32, -10.19, 125.94, 162.83],
        ['Plain Gold', 'assets/rings/plain_gold.webp', -9.49, -10.77, 119.69, 122.24],
        ['Plain Red', 'assets/rings/plain_red.webp', -10.82, -11.98, 121.74, 123.65],
        ['Plain Pink', 'assets/rings/plain_pink.webp', -9.46, -10.99, 119.85, 122.07],
        ['Plain Purple', 'assets/rings/plain_purple.webp', -10.71, -9.94, 119.0, 119.31],
        ['Plain Blue', 'assets/rings/plain_blue.webp', -9.9, -10.5, 120.14, 121.41],
        ['Plain Cyan', 'assets/rings/plain_cyan.webp', -10.72, -10.76, 121.69, 121.69],
        ['Plain Green', 'assets/rings/plain_green.webp', -11.13, -10.52, 122.31, 121.05],
        ['Plain Silver', 'assets/rings/plain_silver.webp', -10.25, -8.97, 118.75, 117.82]
    ];
    const RING_IMG = RING.map(r => {
        const i = new Image();
        i.onload = () => { const m = document.getElementById('modal-avatar'); if (m && !m.classList.contains('hidden') && ready) build(); };
        i.src = r[1];
        return i;
    });
    const LIMIT = { base: 0, skin: SW.skin.length, hairC: 7, eyes: 26, eyeC: 6, topC: 6, bg: BG.length, ring: RING.length + 1, anim: 8 };

    function make(g, base, skin, hairC, eyes, eyeC, topC, bg, acc, ring) {
        return { v: 2, g, gender: g === 'f' ? 'female' : 'male', base, skin, hairC, eyes, eyeC, topC, bg, acc: acc || [], ring: ring || 0, anim: 0 };
    }
    const DEFAULT = make('m', 0, 0, 0, 1, 0, 0, 0);

    // Selalu mengembalikan objek lengkap (Firebase membuang array kosong; data avatar lama dikonversi)
    function normalize(av) {
        av = av || DEFAULT;
        if (av.v !== 2) {
            const h = [...JSON.stringify(av)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
            const g = av.gender === 'female' ? 'f' : 'm';
            return make(g, h % BASE_NAMES[g].length, (h >>> 4) % SW.skin.length, 0, (h >>> 7) % 5, 0, (h >>> 10) % 6, (h >>> 13) % BG.length);
        }
        const g = av.g === 'f' ? 'f' : 'm';
        const out = make(g, 0, 0, 0, 0, 0, 0, 0);  // ring default 0 (tanpa ring)
        for (const k in LIMIT) {
            const max = k === 'base' ? BASE_NAMES[g].length : LIMIT[k];
            if (Number.isInteger(av[k]) && av[k] >= 0 && av[k] < max) out[k] = av[k];
        }
        if (av.skin === 4) out.skin = SW.skin.length - 1;   // palet kulit ke-4 dihapus
        const groups = new Set();
        Object.values(av.acc || {}).forEach(i => {
            if (AC[i] && !groups.has(AC[i][0])) { groups.add(AC[i][0]); out.acc.push(i); }
        });
        return out;
    }
    const keyOf = a => [a.g, a.base, a.skin, a.hairC, a.eyes, a.eyeC, a.topC, a.bg, a.acc.join('-') || 'x'].join('.');
    function fromKey(k) {
        const p = k.split('.');
        return make(p[0], +p[1], +p[2], +p[3], +p[4], +p[5], +p[6], +p[7], p[8] === 'x' ? [] : p[8].split('-').map(Number));
    }
    function random(g) {
        const r = n => Math.random() * n | 0;
        g = g || (r(2) ? 'f' : 'm');
        return make(g, r(BASE_NAMES[g].length), r(SW.skin.length), r(7), r(26), r(6), r(6), r(BG.length), Math.random() < .6 ? [r(AC.length)] : []);
    }

    /* ---------- aset & komposisi ---------- */
    const IM = {};
    let DATA = null, ready = false;
    const readyCbs = [];
    function onReady(fn) { ready ? fn() : readyCbs.push(fn); }
    // Aksesori berpasangan: dibelah dua lalu direnggangkan ke samping kepala [jarak, naik/turun, skala]
    const SPLIT = { h1: [18, 0, 1], h3: [30, -4, 1.12], h4: [32, 0, 1] };
    const WINK = 3, WINK_ANGLE = -8 * Math.PI / 180; // luruskan ekspresi wink
    function fixAssets() {
        const S = DATA.scale, wink = IM['e' + WINK], pad = 14;
        const c = document.createElement('canvas'); c.width = wink.width + pad * 2; c.height = wink.height + pad * 2;
        const q = c.getContext('2d'), cx = EXP[WINK][0] * S + pad, cy = EXP[WINK][1] * S + pad;
        q.translate(cx, cy); q.rotate(WINK_ANGLE); q.translate(-cx, -cy); q.drawImage(wink, pad, pad);
        IM['e' + WINK] = c; EXP[WINK] = [cx / S, cy / S];
        // topeng rubah dicerminkan: moncong menghadap kanan layar
        const fox = IM.w4, m = document.createElement('canvas'); m.width = fox.width; m.height = fox.height;
        const mq = m.getContext('2d'); mq.translate(m.width, 0); mq.scale(-1, 1); mq.drawImage(fox, 0, 0);
        IM.w4 = m;
    }
    function loadImages() {
        DATA = window.PATJI_AVATAR_DATA;
        const jobs = [];
        const load = (k, src) => jobs.push(new Promise(res => {
            const i = new Image(); i.onload = i.onerror = () => { IM[k] = i; res(); }; i.src = src;
        }));
        for (const g of ['m', 'f']) DATA[g].forEach((o, i) => { load(g + i, o.i); load(g + 'm' + i, o.m); });
        for (const s of ['e', 'h', 'w', 't']) DATA[s].forEach((u, i) => load(s + i, u));
        Promise.all(jobs).then(() => {
            fixAssets();
            ready = true;
            readyCbs.splice(0).forEach(fn => fn());
            document.querySelectorAll('image[data-avk]').forEach(el => el.setAttribute('href', urlFor(fromKey(el.dataset.avk))));
        });
    }
    const self = document.currentScript.src;
    const script = document.createElement('script');
    script.src = self.replace(/avatar\.js(\?.*)?$/, 'avatar-data.js');
    script.onload = loadImages;
    script.onerror = () => console.error('Aset avatar gagal dimuat:', script.src);
    document.head.appendChild(script);

    const cache = new Map();
    function remember(k, v, max) {
        cache.set(k, v);
        if (cache.size > max) cache.delete(cache.keys().next().value);
        return v;
    }
    function copy(img) {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(img, 0, 0);
        return [c, q];
    }
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    // Ganti warna area mask (ch: 0 kulit, 1 baju, 2 rambut) dengan mempertahankan gelap-terang
    function tint(d, m, ch, hex) {
        if (!hex) return;
        const t = rgb(hex), p = d.data, mk = m.data, hist = new Uint32Array(256);
        let n = 0;
        for (let i = 0; i < p.length; i += 4) if (p[i + 3] && mk[i + ch] > 128) { hist[(.3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2]) | 0]++; n++; }
        if (!n) return;
        let mid = 0, acc = 0;
        while (mid < 255 && (acc += hist[mid]) <= n / 2) mid++;
        mid = Math.max(30, mid);
        for (let i = 0; i < p.length; i += 4) {
            const a = mk[i + ch] / 255; if (!a || !p[i + 3]) continue;
            const k = (.3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2]) / mid;
            for (let j = 0; j < 3; j++) {
                const v = k <= 1 ? t[j] * k : t[j] + (255 - t[j]) * Math.min(1, (k - 1) * mid / (256 - mid));
                p[i + j] += (v - p[i + j]) * a;
            }
        }
    }
    function baseCanvas(st, g, idx) {
        const k = ['b', g, idx, st.skin, st.hairC, st.topC].join();
        if (cache.has(k)) return cache.get(k);
        const [c, q] = copy(IM[g + idx]);
        if (st.skin || st.hairC || st.topC) {
            const d = q.getImageData(0, 0, c.width, c.height);
            const m = copy(IM[g + 'm' + idx])[1].getImageData(0, 0, c.width, c.height);
            tint(d, m, 0, SW.skin[st.skin]); tint(d, m, 1, SW.topC[st.topC]); tint(d, m, 2, SW.hairC[st.hairC]);
            q.putImageData(d, 0, 0);
        }
        return remember(k, c, 70);
    }
    function faceCanvas(i, eyeC) {
        const hex = SW.eyeC[eyeC];
        if (!hex) return IM['e' + i];
        const k = 'e' + i + '-' + eyeC;
        if (cache.has(k)) return cache.get(k);
        const [c, q] = copy(IM['e' + i]);
        const d = q.getImageData(0, 0, c.width, c.height), p = d.data, t = rgb(hex);
        for (let n = 0; n < p.length; n += 4) {
            const r = p[n];
            if (i !== 19 && r > 90 && p[n + 1] < r * .5 && p[n + 2] < r * .75) { const l = r / 200; p[n] = t[0] * l; p[n + 1] = t[1] * l; p[n + 2] = t[2] * l; }
        }
        q.putImageData(d, 0, 0);
        return remember(k, c, 70);
    }
    // Menggambar karakter di ruang logis (dagu = 100,150)
    function paint(g, st) {
        const accs = back => st.acc.forEach(n => {
            const [gr, i, , x, y, w, b] = AC[n];
            if (!!b !== back) return;
            const im = IM[gr + i], h = w * im.height / im.width, split = SPLIT[gr + i];
            if (!split) { g.drawImage(im, x + 20 - w / 2, y + 26 - h / 2, w, h); return; }
            const [gap, dy, scale] = split, half = im.width / 2, hw = w * scale / 2, hh = h * scale;
            [-1, 1].forEach(side => {
                const cx = x + 20 + side * (gap + hw / 2);
                g.drawImage(im, side < 0 ? 0 : half, 0, half, im.height, cx - hw / 2, y + 26 + dy - hh / 2, hw, hh);
            });
        });
        accs(true);
        const f = st.g === 'f', bo = f ? BO[st.base] : [0, 0], sx = f ? BX[st.base] : 1;
        g.drawImage(baseCanvas(st, st.g, st.base), (298.5 + (bo[0] - 298.5) * sx) / 3, bo[1] / 3, 200 * sx, 200);
        const e = faceCanvas(st.eyes, st.eyeC), S = DATA.scale;
        const k = (st.eyes === 25 ? .6 : .74) * (f ? BS[st.base] : 1), [mx, my] = EXP[st.eyes];
        g.drawImage(e, (300.5 - mx * k) / 3, (368 + DROP[st.eyes] - my * k) / 3, e.width / S * k / 3, e.height / S * k / 3);
        accs(false);
    }
    // Potongan persegi untuk kursi pemain: logis x20..180, y36..196
    function urlFor(st) {
        const k = 'u' + keyOf(st);
        if (cache.has(k)) return cache.get(k);
        const c = document.createElement('canvas'); c.width = c.height = 320;
        const g = c.getContext('2d');
        g.setTransform(2, 0, 0, 2, -40, -72); g.imageSmoothingQuality = 'high';
        paint(g, st);
        return remember(k, c.toDataURL('image/webp', .9), 70);
    }
    // Animasi avatar: nilai `anim` ikut tersimpan di objek avatar, jadi terlihat oleh semua pemain
    const ANIM = ['Tanpa', 'Bernapas', 'Lompat Ceria', 'Goyang', 'Gemetar', 'Hati', 'Berkilau', 'Aura Api'];
    const PARTICLE = { 5: ['♥', '#ff4d8d'], 6: ['✦', '#fff3a0'], 7: ['●', '#ff8a1f'] };
    const SPOTS = [[16, 76, 15], [82, 66, 12], [24, 40, 10], [76, 34, 14], [50, 90, 9]];
    function animLayer(n, image, id) {
        const P = PARTICLE[n];
        const fx = P ? SPOTS.map(([x, y, size], i) => `<text class="av-fx" x="${x}" y="${y}" font-size="${size}" fill="${P[1]}" text-anchor="middle" style="--i:${i}">${P[0]}</text>`).join('') : '';
        // --d menjaga gerakan tetap berlanjut walau layar permainan digambar ulang
        return `<clipPath id="${id}a"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#${id}a)"><g class="av-anim av-anim-${n}" style="--d:-${Date.now() % 12000}ms"><g class="av-move">${image}</g>${fx}</g></g>`;
    }
    let uid = 0;
    function render(av, sizeClass = 'w-14 h-14', extraClass = '') {
        const st = normalize(av), key = keyOf(st), bg = BG[st.bg], id = 'avbg' + (++uid);
        const href = ready ? ` href="${urlFor(st)}"` : '';
        const grad = `<radialGradient id="${id}" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="${bg[1]}"/><stop offset="1" stop-color="${bg[2]}"/></radialGradient>`;
        const image = `<image data-avk="${key}"${href} width="100" height="100"/>`;
        const body = `<circle cx="50" cy="50" r="50" fill="url(#${id})"/>` + (st.anim ? animLayer(st.anim, image, id) : image);
        const R = st.ring ? RING[st.ring - 1] : null;
        if (!R) return `<svg viewBox="0 0 100 100" class="${sizeClass} rounded-full overflow-hidden shrink-0 select-none ${extraClass}"><defs>${grad}</defs>${body}</svg>`;
        // Dengan ring: avatar dipotong lingkaran lewat clipPath, ring boleh keluar dari kotak svg
        return `<svg viewBox="0 0 100 100" class="${sizeClass} rounded-full overflow-visible shrink-0 select-none ${extraClass}"><defs>${grad}<clipPath id="${id}c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#${id}c)">${body}</g><image href="${R[1]}" x="${R[2]}" y="${R[3]}" width="${R[4]}" height="${R[5]}" pointer-events="none"/></svg>`;
    }

    /* ---------- Studio Avatar ---------- */
    let draft = DEFAULT, tab = 'hair', opts = {};
    const $ = id => document.getElementById(id);
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    function btn(text, on, fn, cls) {
        const b = el('button', (cls || '') + (on ? ' on' : ''), text);
        b.type = 'button'; b.setAttribute('aria-pressed', on);
        b.onclick = () => { fn(); opts.onTap && opts.onTap(); build(); };
        return b;
    }
    function section(title, node) { $('av-body').append(el('h4', 'av-h', title), node); }
    function swatches(key, label, colors) {
        const d = el('div', 'av-sw');
        colors.forEach((c, i) => {
            const b = btn(c ? '' : 'Asli', draft[key] === i, () => draft[key] = i);
            if (c) b.style.background = c;
            b.setAttribute('aria-label', label + ' ' + (i || 'asli'));
            d.append(b);
        });
        return d;
    }
    function thumb(src, w, h, crop) {
        const c = el('canvas'); c.width = w; c.height = h;
        const [x, y, cw, ch] = crop || [0, 0, src.width, src.height], k = Math.min(w / cw, h / ch);
        c.getContext('2d').drawImage(src, x, y, cw, ch, (w - cw * k) / 2, (h - ch * k) / 2, cw * k, ch * k);
        return c;
    }
    function tiles(list, isOn, pick, kind) {
        const d = el('div', 'av-grid');
        list.forEach(([name, canvas, i]) => {
            const b = btn('', isOn(i), () => pick(i), 'av-tile');
            b.append(canvas, el('span', '', name));
            if (kind && !window.PatjiPoints.owns(kind, i)) {
                b.classList.add('locked');
                b.append(el('small', 'av-price', '🔒 ' + window.PatjiPoints.price(kind, i)));
            }
            d.append(b);
        });
        return d;
    }
    // Saldo poin di atas daftar, plus tombol beli jika pilihan yang sedang dicoba masih terkunci
    function shopBar(kind) {
        const P = window.PatjiPoints, n = draft[kind], bar = el('div', 'av-shop');
        bar.append(el('strong', '', 'Poinmu: ' + P.balance()));
        if (!P.owns(kind, n)) {
            const price = P.price(kind, n), short = price - P.balance();
            const b = btn(short > 0 ? `Kurang ${short} poin` : `Beli ${price} poin`, false,
                () => { if (confirm(`Beli item ini seharga ${price} poin?`)) P.buy(kind, n); });
            b.disabled = short > 0;
            bar.append(b);
        }
        $('av-body').prepend(bar);
    }
    // Avatar bulat + ring (sama dengan tampilan di meja permainan). Pusat (cx,cy), diameter avatar D.
    function drawRound(g, cx, cy, D, st, ringIdx) {
        const s = D / 160, b = BG[st.bg];
        g.save(); g.beginPath(); g.arc(cx, cy, D / 2, 0, Math.PI * 2); g.clip();
        const gr = g.createRadialGradient(cx, cy - D * .15, 0, cx, cy - D * .15, D * .75);
        gr.addColorStop(0, b[1]); gr.addColorStop(1, b[2]);
        g.fillStyle = gr; g.fillRect(cx - D / 2, cy - D / 2, D, D);
        g.setTransform(s, 0, 0, s, cx - D / 2 - 20 * s, cy - D / 2 - 36 * s); g.imageSmoothingQuality = 'high';
        paint(g, st);
        g.restore();
        const R = ringIdx ? RING[ringIdx - 1] : null, im = R && RING_IMG[ringIdx - 1];
        if (im && im.complete && im.naturalWidth) g.drawImage(im, cx - D / 2 + R[2] * D / 100, cy - D / 2 + R[3] * D / 100, R[4] * D / 100, R[5] * D / 100);
    }
    function ringThumb(n) {
        const c = el('canvas'); c.width = c.height = 150;
        drawRound(c.getContext('2d'), 75, 76, 84, draft, n);
        return c;
    }
    function drawStage() {
        const g = $('av-cv').getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 480, 504);
        if (tab === 'ring') { drawRound(g, 240, 252, 290, draft, draft.ring); return; }
        // Latar avatar (lingkaran seperti di meja permainan) supaya pilihan warna latar langsung terlihat
        const b = BG[draft.bg], bgr = g.createRadialGradient(240, 186, 0, 240, 186, 360);
        bgr.addColorStop(0, b[1]); bgr.addColorStop(1, b[2]);
        g.fillStyle = bgr; g.beginPath(); g.arc(240, 258, 240, 0, Math.PI * 2); g.fill();
        g.setTransform(3, 0, 0, 3, -60, -90); g.imageSmoothingQuality = 'high';
        paint(g, draft);
    }
    function build() {
        const body = $('av-body'), scroll = body.scrollTop, lastTab = body.dataset.tab;
        $('av-tabs').replaceChildren(...[['hair', 'Karakter'], ['face', 'Wajah'], ['acc', 'Aksesori'], ['ring', 'Banner'], ['anim', 'Animasi']].map(([k, n]) => btn(n, tab === k, () => tab = k)));
        $('av-bar').replaceChildren(
            btn('♂ Pria', draft.g === 'm', () => { draft = normalize({ ...draft, g: 'm', base: 0 }); }, 'gm'),
            btn('♀ Wanita', draft.g === 'f', () => { draft = normalize({ ...draft, g: 'f', base: 0 }); }, 'gf'),
            btn('🎲 Acak', false, () => draft = { ...random(draft.g), ring: draft.ring, anim: draft.anim }),
            btn('↺ Reset', false, () => draft = normalize(DEFAULT)));
        body.replaceChildren();
        body.dataset.tab = tab;
        if (!ready) { body.textContent = 'Memuat aset…'; return; }
        if (tab === 'hair') {
            const S = DATA.scale;
            section('Karakter', tiles(BASE_NAMES[draft.g].map((n, i) => [n, thumb(baseCanvas(draft, draft.g, i), 144, 160, [150, 150, 300, 440].map(v => v * S)), i]), i => draft.base === i, i => draft.base = i));
            section('Warna kulit', swatches('skin', 'Kulit', SW.skin));
            section('Warna baju', swatches('topC', 'Baju', SW.topC));
            if (draft.g === 'f' && draft.base > 6) body.append(el('p', 'av-note', 'Warna hijab diatur lewat warna baju.'));
            else if (!(draft.g === 'm' && draft.base === 6)) section('Warna rambut', swatches('hairC', 'Rambut', SW.hairC));
            const bg = el('div', 'av-sw');
            BG.forEach(([name, a, b], i) => {
                const s = btn('', draft.bg === i, () => draft.bg = i);
                s.style.background = `radial-gradient(circle at 50% 35%,${a},${b})`; s.title = name; s.setAttribute('aria-label', 'Latar ' + name);
                bg.append(s);
            });
            section('Warna latar', bg);
        } else if (tab === 'ring') {
            const list = [['Tanpa ring', 0], ...RING.map((r, i) => [r[0], i + 1])].map(([n, i]) => [n, ringThumb(i), i]);
            section('Ring banner', tiles(list, i => draft.ring === i, i => draft.ring = i, 'ring'));
            shopBar('ring');
            body.append(el('p', 'av-note', 'Ring tampil mengelilingi avatarmu di meja permainan dan lobby.'));
        } else if (tab === 'anim') {
            const live = (i, size) => { const n = el('span'); n.innerHTML = render({ ...draft, anim: i }, size); return n; };
            const big = live(draft.anim, 'w-32 h-32'); big.style.cssText = 'display:flex;justify-content:center';
            section('Pratinjau', big);
            section('Animasi', tiles(ANIM.map((n, i) => [n, live(i, 'w-16 h-16'), i]), i => draft.anim === i, i => draft.anim = i, 'anim'));
            shopBar('anim');
            body.append(el('p', 'av-note', 'Animasi tampil di lobby dan meja permainan, terlihat oleh semua pemain.'));
        } else if (tab === 'face') {
            section('Ekspresi', tiles(EXPR.map((n, i) => [n, thumb(faceCanvas(i, draft.eyeC), 144, 100), i]), i => draft.eyes === i, i => draft.eyes = i));
            section('Warna mata', swatches('eyeC', 'Mata', SW.eyeC));
        } else {
            [['h', 'Aksesori kepala'], ['w', 'Aksesori wajah'], ['t', 'Aksesori samping']].forEach(([gr, title]) => {
                const list = AC.map((a, i) => [a, i]).filter(([a]) => a[0] === gr).map(([a, i]) => [a[2], thumb(IM[gr + a[1]], 120, 90), i]);
                section(title, tiles(list, i => draft.acc.includes(i), i => {
                    draft.acc = draft.acc.includes(i) ? draft.acc.filter(x => x !== i) : [...draft.acc.filter(x => AC[x][0] !== gr), i];
                }));
            });
        }
        body.scrollTop = lastTab === tab ? scroll : 0;
        drawStage();
    }
    function openStudio(current, options) {
        opts = options || {};
        draft = normalize(current); tab = 'hair';
        $('av-cv').getContext('2d').clearRect(0, 0, 480, 504);
        $('modal-avatar').classList.remove('hidden');
        $('btn-save-avatar').onclick = () => {
            const locked = ['ring', 'anim'].find(k => !window.PatjiPoints.owns(k, draft[k]));
            if (locked) { alert('Banner atau animasi ini masih terkunci. Beli dulu atau pilih yang lain.'); tab = locked; build(); return; }
            opts.onSave && opts.onSave(normalize(draft));
        };
        build();
        if (!ready) onReady(build);
    }

    // Bot tetap punya wajah yang konsisten
    const bot = (g, base, hairC, topC, eyes, bg, acc, skin = 0, ring = 0) => make(g, base, skin, hairC, eyes, 0, topC, bg, acc, ring);
    const BOTS = {
        'Pak RT': bot('m', 6, 0, 3, 22, 3, [8], 2, 1), 'Bu Tejo': bot('f', 7, 0, 0, 12, 0, [], 2, 8),
        'Kang Asep': bot('m', 3, 6, 2, 4, 4, [], 3, 5), 'Mbak Sri': bot('f', 1, 0, 1, 3, 1, [16], 0, 3),
        'Mas Bro': bot('m', 4, 2, 5, 11, 2, [10], 2, 7), 'Cak Lontong': bot('m', 5, 6, 0, 7, 5, [7], 3, 4),
        'Neng Geulis': bot('f', 4, 0, 0, 20, 0, [23], 0, 2), 'Tante Saa': bot('f', 6, 0, 0, 1, 0, [], 0, 8),
        'Tante Piru': bot('f', 8, 0, 3, 3, 3, [], 0, 2), 'Tante Blue': bot('f', 3, 4, 2, 22, 4, [10], 0, 6),
        'Tante Tatum': bot('f', 2, 5, 5, 12, 2, [24], 0, 7), 'Tante Aura': bot('f', 0, 0, 1, 20, 1, [2], 0, 3)
    };

    window.PatjiAvatar = { DEFAULT, BOTS, normalize, random, render, openStudio, onReady };
})();
