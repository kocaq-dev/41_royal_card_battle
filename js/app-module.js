// =========================================================
// app-module.js — Waiting Room Update
// v2.4 - Animasi lempar barang tetap terbang walau 'kurangi animasi' aktif di perangkat (versi tenang)
// v2.3 - Ambil/buang kartu di multiplayer langsung tampil (update optimistik + antrean simpan + sinkron ulang kalau ditolak); matikan lewat OPTIMISTIC_SAVE = false
// v2.2 - Perbaikan timer multiplayer: deadline giliran dihitung dari sisa waktu penulis (bebas selisih jam antar perangkat), host menunggu 4 dtk sebelum mengambil alih giliran pemain lain, deteksi host macet tidak lagi memakai jam perangkat lain
// v2.1 - Menu Emot & Lempar Barang dipindah ke profil sendiri (ketuk avatar/nama), tombol 😀 mengambang dihapus; fitur Lempar Barang (tomat, sandal, telur, bunga, kopi, petasan) terlihat semua pemain
// v2.0 - 3 skill baru: Pemulung (rare, hanya dari As), Tukar Kursi (common), Cermin (common, tombol AKTIF + outline merah). Peluang As dibagi ulang; bot ikut memakai
// v1.9 - Frame efek gacha disembunyikan sampai siap (mencegah kilatan layar hijau polos sesaat)
// v1.8 - Audit jumlah kartu (window.__handLog + peringatan di Console) untuk melacak bug "kartu jadi 3" setelah skill
// v1.7 - Perisai aktif 3 giliran (sebelumnya 2); lama perisai diatur lewat SHIELD_DURATION
// v1.6 - Voice "giliran kamu(normal).MP3" diputar tiap giliran pemain dimulai (sekali per giliran; menunggu voice lain selesai dulu)
// v1.5 - Tombol Waiting Room di scoreboard disamakan gayanya dengan Kembali ke Lobby; tombol hapus bot tetap ada saat kembali ke waiting room (setelah ronde selesai)
// v1.4 - Perisai transparan menutup profil pemain (utuh -> retak di sisa 1 giliran -> pecah saat habis/kena skill)
// v1.3 - Banner giliran/notif di bawah meja disembunyikan (SHOW_TURN_BANNER = false; kode tetap ada, ubah ke true untuk mengembalikan). Notif error tetap tampil sebagai toast biasa
// v1.2 - Hapus label "Kursi N" di daftar waiting room (tampilan lebih bersih)
// v1.1 (Waiting Room)
//  + Tombol "Waiting Room" di scoreboard: pemain kembali ke waiting room sendiri tanpa menyeret pemain lain (waitingIds)
//  + Host bisa kick pemain manusia (waiting room / setelah game selesai); yang di-kick tidak bisa join lagi (kickedIds)
//  + Join saat game berjalan: masuk waiting room sebagai tamu dengan label "INGAME" (lobbyGuests), ikut ronde berikutnya
//  + Kursi penuh: tamu antre; saat Mulai/Rematch tamu naik jadi pemain sesuai kursi kosong
//  + Host bisa tambah/hapus bot saat ronde selesai (bot masuk antrean)
//  + Tamu keluar / host keluar ditangani (host pindah ke pemain lain, room tidak terhapus kalau masih ada tamu)
// =========================================================
// Firebase dimuat dinamis (bukan import statis): kalau CDN gagal / offline / lambat, modul ini tetap jalan dan game masuk mode Solo.
let initializeApp, getAuth, signInAnonymously, getFirestore, doc, setDoc, getDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion, arrayRemove, runTransaction;
let firebaseLoadError = null;
try {
    const FB = 'https://www.gstatic.com/firebasejs/11.6.1/';
    const load = Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Firebase terlalu lama dimuat (8 dtk)')), 8000));
    const [fbApp, fbAuth, fbStore] = await Promise.race([load, timeout]);
    ({ initializeApp } = fbApp);
    ({ getAuth, signInAnonymously } = fbAuth);
    ({ getFirestore, doc, setDoc, getDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion, arrayRemove, runTransaction } = fbStore);
} catch (err) {
    firebaseLoadError = err;
    console.warn('Firebase gagal dimuat, hanya mode Solo yang tersedia:', err);
}

        // =========================================================
        // 1. FIREBASE SETUP
        // =========================================================
        const firebaseConfig = {
            apiKey: "AIzaSyBMq5t7zH5C9f-UweDyispwRcWQy3VkRYc",
            authDomain: "patji-c7f96.firebaseapp.com",
            projectId: "patji-c7f96",
            storageBucket: "patji-c7f96.firebasestorage.app",
            messagingSenderId: "150826207860",
            appId: "1:150826207860:web:300ec1aa7ad42b94d7df21",
            measurementId: "G-34D0D0MXXT"
        };

        let db = null;
        let auth = null;
        let currentUser = null;
        let isFirebaseReady = false;

        async function initFirebase() {
            const statusEl = document.getElementById('connection-status');
            try {
                if (firebaseLoadError) throw firebaseLoadError;
                const app = initializeApp(firebaseConfig);
                auth = getAuth(app);
                db = getFirestore(app);
                await signInAnonymously(auth);
                currentUser = auth.currentUser;
                isFirebaseReady = true;
                statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400"></span><span class="text-emerald-300">Online</span>`;

                const urlParams = new URLSearchParams(window.location.search);
                const roomParam = urlParams.get('room');
                if (roomParam) {
                    const codeUp = roomParam.toUpperCase();
                    document.getElementById('join-code-input').value = codeUp;
                    const qInput = document.getElementById('quick-join-input');
                    if (qInput) qInput.value = codeUp;
                }
            } catch (err) {
                currentUser = { uid: 'local-' + Math.random().toString(36).substring(2, 9) };
                statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-sky-400"></span><span class="text-sky-300">Solo Ready</span>`;
            }
        }

        // =========================================================
        // 2. AUDIO ENGINE (TONE.JS)
        // =========================================================
        // Pengaturan suara (disimpan di perangkat). soundEnabled = Efek Suara; voiceEnabled = Suara Karakter.
        const SETTINGS_KEY = 'card41_settings_v1';
        let soundEnabled = true, sfxVol = 1;
        let voiceEnabled = true, voiceVol = 1;
        let botSpeed = 'normal';   // kecepatan "berpikir" bot: cepat | normal | santai
        let emoteVoiceEnabled = true;   // Suara Emote (terpisah dari Suara Karakter milik skill)
        let musicEnabled = true, musicVol = 0.6;
        try {
            const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
            if (saved) {
                if (typeof saved.sfxOn === 'boolean') soundEnabled = saved.sfxOn;
                if (typeof saved.voiceOn === 'boolean') voiceEnabled = saved.voiceOn;
                if (typeof saved.emoteVoiceOn === 'boolean') emoteVoiceEnabled = saved.emoteVoiceOn;
                if (['cepat', 'normal', 'santai'].includes(saved.botSpeed)) botSpeed = saved.botSpeed;
                if (typeof saved.musicOn === 'boolean') musicEnabled = saved.musicOn;
                if (Number.isFinite(saved.musicVol)) musicVol = Math.min(1, Math.max(0, saved.musicVol));
                if (Number.isFinite(saved.sfxVol)) sfxVol = Math.min(1, Math.max(0, saved.sfxVol));
                if (Number.isFinite(saved.voiceVol)) voiceVol = Math.min(1, Math.max(0, saved.voiceVol));
            }
        } catch (e) {}
        function saveSettings() {
            try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ sfxOn: soundEnabled, sfxVol, voiceOn: voiceEnabled, voiceVol, emoteVoiceOn: emoteVoiceEnabled, botSpeed, musicOn: musicEnabled, musicVol })); } catch (e) {}
        }
        // ---- Musik latar (loop tanpa jeda lewat Web Audio) ----
        const MUSIC_URL = 'assets/sfx/bgm-festival.mp3';
        let musicCtx = null, musicGain = null, musicLoading = false, musicStarted = false;
        function applyMusicVolume() {   // 100% = 0.5 supaya tidak menutupi efek suara
            if (musicGain) musicGain.gain.value = musicVol * 0.5;
        }
        // Musik hanya jalan saat gameplay (view-game tampil), bukan di lobby / ruang tunggu
        function isGameplayView() {
            const g = document.getElementById('view-game');
            return !!g && !g.classList.contains('hidden');
        }
        async function updateMusic() {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!musicEnabled || document.hidden || !isGameplayView()) { if (musicCtx) musicCtx.suspend(); return; }
            if (!musicCtx) {
                musicCtx = new AC();
                musicGain = musicCtx.createGain();
                musicGain.connect(musicCtx.destination);
                applyMusicVolume();
            }
            musicCtx.resume().catch(() => {});
            if (musicStarted || musicLoading) return;
            musicLoading = true;
            try {
                const data = await (await fetch(MUSIC_URL)).arrayBuffer();
                const source = musicCtx.createBufferSource();
                source.buffer = await new Promise((ok, fail) => musicCtx.decodeAudioData(data, ok, fail));
                source.loop = true;
                const duck = musicCtx.createGain();
                source.connect(duck); duck.connect(musicGain);
                if (window.SFX) SFX.onDuck = (level, hold, delay) => {   // musik menunduk saat momen besar
                    const g = duck.gain, t = musicCtx.currentTime + (delay || 0);
                    g.cancelScheduledValues(t); g.setTargetAtTime(level, t, .06); g.setTargetAtTime(1, t + hold, .5);
                };
                source.start();
                musicStarted = true;
            } catch (e) { console.warn('Musik latar gagal dimuat:', e); }
            musicLoading = false;
        }
        // Browser baru mengizinkan suara setelah ada klik / sentuhan pertama
        ['click', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, updateMusic, true));
        document.addEventListener('visibilitychange', () => { if (musicCtx) updateMusic(); });

        // Efek suara ada di js/sfx.js (window.SFX)
        function applySfxVolume() { if (window.SFX) SFX.configure(soundEnabled, sfxVol); }
        applySfxVolume();
        function playSound(type, opts) { if (soundEnabled && window.SFX) SFX.play(type, opts); }

        // Voice karakter diputar lokal sesuai peran pemain pada event; satu voice aktif per perangkat.
        let activeCharacterVoice = null;
        let lastMatchStartVoiceKey = null;
        function playCharacterVoice(fileName, localGain = 1) {
            if (!voiceEnabled || voiceVol <= 0 || document.hidden || !fileName || typeof Audio === 'undefined') return;
            try {
                if (activeCharacterVoice) {
                    activeCharacterVoice.pause();
                    activeCharacterVoice.currentTime = 0;
                }
                const audio = new Audio('assets/voice/' + encodeURIComponent(fileName));
                activeCharacterVoice = audio;
                audio.preload = 'auto';
                audio.volume = Math.max(0, Math.min(1, voiceVol * localGain));
                if (window.SFX && SFX.onDuck) SFX.onDuck(.42, 3, 0);
                audio.addEventListener('loadedmetadata', () => {
                    if (window.SFX && SFX.onDuck && Number.isFinite(audio.duration)) SFX.onDuck(.42, Math.min(6, audio.duration + .2), 0);
                }, { once: true });
                audio.onended = () => { if (activeCharacterVoice === audio) activeCharacterVoice = null; };
                const promise = audio.play();
                if (promise && promise.catch) promise.catch(err => console.warn('Voice gagal diputar:', fileName, err));
            } catch (err) { console.warn('Voice gagal diputar:', fileName, err); }
        }
        function playMatchStartVoice() {
            if (!gameState || gameState.status !== 'playing') return;
            const key = `${roomCode || 'solo'}|${gameState.updatedAt || gameState.turnDeadline || gameState.turnCount || 1}`;
            if (key === lastMatchStartVoiceKey) return;
            lastMatchStartVoiceKey = key;
            playCharacterVoice('satu dek satu tujuan.MP3');
        }

        // Voice "giliran kamu": diputar sekali tiap giliran pemain ini dimulai (fase ambil kartu).
        // File: assets/voice/giliran kamu(normal).MP3
        let lastMyTurnVoiceKey = null;
        function playMyTurnVoice() {
            if (!gameState || gameState.status !== 'playing' || gameState.turnPhase !== 'draw') return;
            const active = gameState.players[gameState.turnIndex];
            if (!active || active.id !== currentUser.uid) return;
            const key = `${roomCode || 'solo'}|${gameState.turnCount || 1}`;
            if (key === lastMyTurnVoiceKey) return;
            lastMyTurnVoiceKey = key;
            const play = () => {
                const now = gameState && gameState.players[gameState.turnIndex];
                if (gameState && gameState.status === 'playing' && gameState.turnPhase === 'draw' && now && now.id === currentUser.uid) {
                    playCharacterVoice('giliran kamu(normal).MP3');
                }
            };
            // Kalau ada voice lain yang sedang jalan (mis. "satu dek satu tujuan" di awal game), tunggu selesai dulu
            if (activeCharacterVoice && !activeCharacterVoice.ended && !activeCharacterVoice.paused) {
                activeCharacterVoice.addEventListener('ended', play, { once: true });
            } else {
                play();
            }
        }

        // =========================================================
        // EMOTE: ekspresi + animasi sementara di avatar, terlihat semua pemain
        // Tambah emote baru cukup di daftar ini (eyes = nomor ekspresi, anim = nomor animasi)
        // =========================================================
        const EMOTES = {
            // text = kalimat quick chat di bubble (sama dengan isi suaranya). voice dipilih dari klip yang TIDAK dipakai skill.
            ngakak: { icon: '😆', name: 'Ngakak', text: 'Hahaha!', eyes: 2, anim: 2, voice: 'hahahaha.MP3' },
            ngejek: { icon: '😒', name: 'Ngejek', text: 'Dih, segitu doang?', eyes: 11, anim: 3, voice: 'dih segitu doang.MP3' },
            licik: { icon: '😏', name: 'Licik', text: 'Hahaha, sukurin!', eyes: 12, anim: 6, voice: 'hahaha sukurin.MP3' },
            marah: { icon: '😡', name: 'Marah', text: 'Saatnya balas dendam!', eyes: 9, anim: 7, voice: 'saatnya balas dendam.MP3' },
            nangis: { icon: '😭', name: 'Nangis', text: 'Balikin ga sih?', eyes: 14, anim: 4, voice: 'balikin ga sih.MP3' },
            senang: { icon: '🤩', name: 'Senang', text: 'Ara ara~', eyes: 20, anim: 5, voice: 'ara ara.MP3' },
            // Quick chat tanpa suara & tanpa ubah wajah
            cepat: { icon: '⏰', name: 'Cepetan', text: 'Cepetan dong!' },
            gg: { icon: '👏', name: 'GG', text: 'GG!' },
            // Dipakai bot saat "berpikir" (tidak muncul di menu pemain)
            mikir: { icon: '🤔', name: 'Mikir', text: 'Hmm…', eyes: 7, anim: 3, hidden: true, life: 4500 }
        };
        const EMOTE_MS = 3000, EMOTE_COOLDOWN = 5000;   // lama ekspresi di avatar & jeda kirim emote
        const EMOTE_VOICE_COOLDOWN = 10000;             // jeda SUARA emote per pengirim (anti-spam)
        const EMOTE_VOICE_GAP_ALL = 3000;               // jeda antar suara emote dari siapa pun
        const EMOTE_SHOW_GAP = 2500;                    // penerima mengabaikan emote pengirim yang sama kalau lebih rapat dari ini
        const activeEmotes = {}, emoteTimers = {};
        const mutedEmoteUids = new Set();               // pemain yang dibisukan (selama room ini)
        const lastEmoteShownAt = {}, lastEmoteVoiceAt = {};
        let lastEmoteVoiceAnyAt = 0, lastEmoteVoiceSent = 0;
        let seenEmotes = null, lastRoomSig = '', lastEmoteSent = 0, emoteMuted = false;
        try { emoteMuted = localStorage.getItem('patji_emote_muted') === '1'; } catch (e) {}

        function emoteAvatar(uid, avatar) {
            const e = EMOTES[activeEmotes[uid]];
            if (!(e && e.eyes != null)) return avatar;
            const base = window.PatjiAvatar.normalize(avatar);
            return { ...base, eyes: e.eyes, anim: e.anim != null ? e.anim : base.anim };
        }
        // ---- Perisai transparan di atas profil ----
        // Lama perisai aktif (jumlah giliran pemiliknya). Ubah angka ini kalau mau lebih lama / lebih singkat.
        const SHIELD_DURATION = 3;
        // Kejujuran: kartu semua pemain terbuka sampai giliran pemain BERIKUTNYA selesai (sisa giliran pemakai + 1 giliran).
        // turnCount naik 1 setiap pergantian giliran, jadi 2 = giliran pemakai (sisa) + giliran pemain setelahnya.
        const HONESTY_TURNS = 2;
        // Sisa >1 giliran = perisai utuh, 1 giliran = retak, hilang (habis / kena skill) = pecah
        const shieldSeen = {};      // playerId -> shieldTurns pada render sebelumnya
        const shieldBreakAt = {};   // playerId -> waktu perisai pecah
        let shieldSeenTurn = 0;
        const SHIELD_SHARDS = [[-34,-30,-80],[32,-34,70],[-40,12,110],[38,18,-100],[-8,40,60],[6,-42,-60]];
        function shieldVeilHTML(p) {
            if (!gameState || !p) return '';
            const tc = gameState.turnCount || 1;
            if (tc < shieldSeenTurn) { Object.keys(shieldSeen).forEach(k => delete shieldSeen[k]); Object.keys(shieldBreakAt).forEach(k => delete shieldBreakAt[k]); }  // game baru / rematch
            shieldSeenTurn = tc;
            const t = p.shieldTurns || 0;
            const prev = shieldSeen[p.id] || 0;
            if (prev > 0 && t === 0 && gameState.status === 'playing') shieldBreakAt[p.id] = Date.now();
            shieldSeen[p.id] = t;
            if (t > 0) return `<span class="shield-veil${t === 1 ? ' cracked' : ''}"></span>`;
            const at = shieldBreakAt[p.id];
            const el = at ? Date.now() - at : 9999;
            if (el < 800) {
                const shards = SHIELD_SHARDS.map(([dx, dy, r]) => `<i style="--dx:${dx}px;--dy:${dy}px;--r:${r}deg"></i>`).join('');
                return `<span class="shield-break" style="--el:-${el}ms"><span class="shield-veil"></span>${shards}</span>`;
            }
            return '';
        }

        function paintEmote(uid) {
            const p = gameState && (gameState.players || []).find(x => x.id === uid);
            if (!p) return;
            const av = p.avatar || (uid === currentUser.uid ? myAvatar : null);
            document.querySelectorAll(`[data-emote-uid="${CSS.escape(uid)}"]`).forEach(el => {
                const veil = el.querySelector(':scope > .shield-veil, :scope > .shield-break');   // perisai jangan hilang saat emote
                el.innerHTML = window.PatjiAvatar.render(emoteAvatar(uid, av), el.dataset.emoteSize);
                if (veil) el.appendChild(veil);
            });
        }
        // ---- Bubble emote: menempel di dekat avatar pengirim, jadi jelas siapa yang bicara ----
        const emoteBubbles = {};   // uid -> { el, timer, timer2 }
        let emoteBubbleRaf = 0;
        function emoteLayer() {
            let l = document.getElementById('emote-layer');
            if (!l) { l = document.createElement('div'); l.id = 'emote-layer'; document.body.appendChild(l); }
            return l;
        }
        function emoteSenderName(uid) {
            if (currentUser && uid === currentUser.uid) return 'Kamu';
            const p = gameState && (gameState.players || []).find(x => x.id === uid);
            return (p && p.name) || 'Pemain';
        }
        function placeEmoteBubble(uid) {
            const b = emoteBubbles[uid]; if (!b) return;
            const anchor = document.querySelector(`[data-emote-uid="${CSS.escape(uid)}"]`);
            const r = anchor && anchor.getBoundingClientRect();
            if (!r || !r.width) { b.el.style.visibility = 'hidden'; return; }
            const el = b.el, vw = window.innerWidth, vh = window.innerHeight;
            el.style.visibility = 'visible';
            const bw = el.offsetWidth, bh = el.offsetHeight;
            const cx = r.left + r.width / 2;
            const left = Math.min(Math.max(cx - bw / 2, 6), Math.max(6, vw - bw - 6));
            const above = r.top - bh - 34 > 4;   // 34px = ruang untuk pil timer yang ada di atas avatar
            const top = above ? r.top - bh - 34 : Math.min(r.bottom + 8, vh - bh - 4);
            el.style.left = left + 'px'; el.style.top = top + 'px';
            el.style.setProperty('--tail-x', Math.min(Math.max(cx - left, 14), Math.max(14, bw - 14)) + 'px');
            el.classList.toggle('is-below', !above);
        }
        function tickEmoteBubbles() {   // ikuti posisi avatar (arena sering digambar ulang)
            emoteBubbleRaf = 0;
            const ids = Object.keys(emoteBubbles);
            ids.forEach(placeEmoteBubble);
            if (ids.length) emoteBubbleRaf = requestAnimationFrame(tickEmoteBubbles);
        }
        function removeEmoteBubble(uid) {
            const b = emoteBubbles[uid]; if (!b) return;
            clearTimeout(b.timer); clearTimeout(b.timer2);
            b.el.remove(); delete emoteBubbles[uid];
        }
        function showEmoteBubble(uid, id, voiced) {
            const e = EMOTES[id]; if (!e) return null;
            removeEmoteBubble(uid);
            const mine = !!(currentUser && uid === currentUser.uid);
            const el = document.createElement('div');
            el.className = 'emote-bubble';
            el.setAttribute('role', 'status');
            el.innerHTML = `<span class="eb-icon">${e.icon}</span><span class="eb-body"><b class="eb-name">${escapeHTML(emoteSenderName(uid))}</b><span class="eb-text">${escapeHTML(e.text)}</span></span>${voiced ? '<span class="eb-spk" aria-hidden="true">🔊</span>' : ''}`;
            if (!mine) {   // bisukan pemain yang menyepam langsung dari bubble-nya
                const mute = document.createElement('button');
                mute.type = 'button'; mute.className = 'eb-mute'; mute.textContent = '🔇';
                mute.title = 'Bisukan emote pemain ini'; mute.setAttribute('aria-label', 'Bisukan emote pemain ini');
                mute.onclick = () => {
                    const nm = emoteSenderName(uid);
                    mutedEmoteUids.add(uid); removeEmoteBubble(uid);
                    clearTimeout(emoteTimers[uid]); delete activeEmotes[uid]; paintEmote(uid);
                    refreshEmoteMenu(); showToast(`Emote ${nm} dibisukan.`, 'info');
                };
                el.append(mute);
            }
            emoteLayer().append(el);
            const b = emoteBubbles[uid] = { el };
            const life = e.life || EMOTE_MS;
            b.timer = setTimeout(() => el.classList.add('is-leaving'), life + 200);
            b.timer2 = setTimeout(() => removeEmoteBubble(uid), life + 550);
            placeEmoteBubble(uid);
            if (!emoteBubbleRaf) emoteBubbleRaf = requestAnimationFrame(tickEmoteBubbles);
            return el;
        }

        // Suara emote hanya diputar kalau: Suara Emote & Suara Karakter aktif, tidak sedang ada voice lain
        // (supaya voice skill tidak terpotong), dan pengirimnya tidak menyepam.
        function canPlayEmoteVoice(uid, quiet) {
            if (quiet || !emoteVoiceEnabled || !voiceEnabled || voiceVol <= 0 || document.hidden) return false;
            if (activeCharacterVoice && !activeCharacterVoice.ended && !activeCharacterVoice.paused) return false;
            const now = Date.now();
            if (now - lastEmoteVoiceAnyAt < EMOTE_VOICE_GAP_ALL) return false;
            if (now - (lastEmoteVoiceAt[uid] || 0) < EMOTE_VOICE_COOLDOWN) return false;
            return true;
        }
        function showEmote(uid, id, quiet) {
            const e = EMOTES[id];
            if (!e || mutedEmoteUids.has(uid)) return;
            clearTimeout(emoteTimers[uid]);
            activeEmotes[uid] = id;
            paintEmote(uid);
            let voiced = false;
            if (e.voice && canPlayEmoteVoice(uid, quiet)) {
                const before = activeCharacterVoice;
                playCharacterVoice(e.voice);
                voiced = !!activeCharacterVoice && activeCharacterVoice !== before;
                if (voiced) lastEmoteVoiceAt[uid] = lastEmoteVoiceAnyAt = Date.now();
            }
            const bubble = showEmoteBubble(uid, id, voiced);
            if (voiced && bubble && activeCharacterVoice) {   // ikon speaker berdenyut selama suaranya jalan
                const a = activeCharacterVoice;
                bubble.classList.add('is-speaking');
                const stop = () => bubble.classList.remove('is-speaking');
                a.addEventListener('ended', stop, { once: true });
                a.addEventListener('pause', stop, { once: true });
            }
            emoteTimers[uid] = setTimeout(() => { delete activeEmotes[uid]; paintEmote(uid); }, e.life || EMOTE_MS);
        }
        function clearEmote(uid) {   // hapus emote/bubble yang sedang tampil (mis. "mikir" milik bot saat ia mulai bergerak)
            clearTimeout(emoteTimers[uid]); delete activeEmotes[uid]; paintEmote(uid); removeEmoteBubble(uid);
        }
        // Emote lama saat baru bergabung hanya dicatat, tidak diputar ulang
        function receiveEmotes(map) {
            let changed = false;
            const first = !seenEmotes;
            if (first) seenEmotes = {};
            Object.entries(map || {}).forEach(([uid, e]) => {
                if (!e || seenEmotes[uid] === e.at) return;
                seenEmotes[uid] = e.at;
                changed = true;
                if (first || uid === currentUser.uid || emoteMuted) return;
                const now = Date.now();
                if (now - (lastEmoteShownAt[uid] || 0) < EMOTE_SHOW_GAP) return;   // pengirim menyepam: abaikan
                lastEmoteShownAt[uid] = now;
                showEmote(uid, e.id, !!e.quiet);
            });
            return changed;
        }
        async function sendEmote(id) {
            if (!gameState || !currentUser || !EMOTES[id]) return;
            const now = Date.now();
            if (now - lastEmoteSent < EMOTE_COOLDOWN) { showToast('Tunggu sebentar sebelum emote lagi.', 'info'); return; }
            lastEmoteSent = now;
            // Suara hanya boleh sekali per 10 detik; di antaranya emote tetap tampil sebagai bubble tanpa suara
            const quiet = !EMOTES[id].voice || now - lastEmoteVoiceSent < EMOTE_VOICE_COOLDOWN;
            if (!quiet) lastEmoteVoiceSent = now;
            showEmote(currentUser.uid, id, quiet);
            if (gameMode === 'mabar') {
                try { await updateDoc(getRoomDocRef(roomCode), { [`emotes.${currentUser.uid}`]: { id, at: lastEmoteSent, quiet } }); }
                catch (err) { console.warn('Emote gagal dikirim:', err); }
            }
        }

        // ---- Menu Emot & Lempar Barang: muncul di atas profil sendiri (ketuk avatar / nama) ----
        const THROW_ITEMS = {   // id dikirim lewat Firestore; ikon & efek dicari dari sini (bukan dari data yang dikirim)
            // speed/arc/spin/wobble/flat/trail = gaya terbang; parts/stain/word/react/dizzy/fuse/blast = efek kena; sfx = suara sintetis (sfx.js)
            tomat:   { icon: '🍅', hit: '💥', name: 'Tomat', speed: 1.05, arc: 1.2, spin: 260, trail: { kind: 'drop', c: '#ef4444' },
                       word: 'SPLAT!', wc: '#fecaca', stain: 'tomat', react: 'squash', sfx: 'splat', ringC: '#ef4444',
                       parts: [{ ch: '🍅', n: 3, d: [40, 70], g: 30 }, { ch: '🔴', n: 5, d: [28, 60], g: 44, s: 13 }] },
            sandal:  { icon: '🩴', hit: '💫', name: 'Sandal', speed: .78, arc: .55, spin: 900, flat: true, trail: { kind: 'dot', c: '#fde68a' },
                       word: 'PLAK!', wc: '#fde68a', react: 'snap', sfx: 'plak', dizzy: true, ringC: '#fde68a',
                       parts: [{ ch: '⭐', n: 3, d: [40, 66], g: 0, s: 16 }] },
            telur:   { icon: '🥚', hit: '🍳', name: 'Telur', speed: 1.1, arc: 1, spin: 180, wobble: 14, trail: { kind: 'drop', c: '#fef08a' },
                       word: 'CRACK!', wc: '#fef9c3', stain: 'telur', react: 'wobble', sfx: 'crack', ringC: '#fde047',
                       parts: [{ ch: '🥚', n: 2, d: [36, 62], g: 36, s: 15 }, { ch: '🟡', n: 5, d: [26, 56], g: 50, s: 12 }] },
            bunga:   { icon: '🌹', hit: '✨', name: 'Bunga', speed: 1.4, arc: 1, spin: 120, wobble: 10, trail: { kind: 'petal' }, soft: true,
                       word: '❤️', react: 'happy', sfx: 'chime', ringC: '#fda4af',
                       parts: [{ ch: '🌸', n: 7, d: [26, 62], g: 70, life: 1100, s: 17 }, { ch: '❤️', n: 3, d: [10, 30], rise: 70, life: 1000, s: 16 }] },
            kopi:    { icon: '☕', hit: '💦', name: 'Kopi', speed: 1, arc: 1.1, spin: 200, trail: { kind: 'drop', c: '#92400e' },
                       word: 'PANAS!', wc: '#fed7aa', stain: 'kopi', react: 'shiver', sfx: 'splash', ringC: '#b45309',
                       parts: [{ ch: '🟤', n: 5, d: [30, 62], g: 46, s: 12 }, { ch: '♨️', n: 3, d: [10, 28], rise: 60, life: 900, s: 18 }] },
            petasan: { icon: '💣', hit: '🔥', name: 'Petasan', speed: .95, arc: .9, spin: 360, trail: { kind: 'spark' }, fuse: 650, blast: true,
                       word: 'BOOM!', wc: '#fed7aa', stain: 'soot', react: 'soot', sfx: 'boom', ringC: '#fb923c',
                       parts: [{ ch: '🔥', n: 4, d: [44, 80], g: 6 }, { ch: '✨', n: 5, d: [40, 90], g: 20, s: 16 }, { ch: '💨', n: 3, d: [20, 46], rise: 50, life: 900, s: 24 }] }
        };
        const THROW_COOLDOWN = 4000;    // jeda kirim lemparan
        const THROW_SHOW_GAP = 1500;    // penerima mengabaikan lemparan pengirim yang sama kalau lebih rapat dari ini
        const THROW_FLIGHT_MS = 640;
        let emoteMenuEl = null, emoteBoxEl = null, emoteBtnHide = null, emoteBtnVoice = null, emoteBtnUnmute = null, throwBtnHide = null;
        let emoteTabs = {}, emotePanels = {}, throwNoteEl = null, throwBannerEl = null, throwBannerIcon = null, throwCoolTimer = 0;
        let pendingThrow = null, lastThrowSent = 0, seenThrows = null, throwMuted = false;
        const lastThrowShownAt = {};
        try { throwMuted = localStorage.getItem('patji_throw_muted') === '1'; } catch (e) {}

        function refreshEmoteMenu() {
            if (!emoteMenuEl) return;
            emoteBtnHide.innerHTML = emoteMuted ? '<span class="em-ico">🔕</span><span class="em-txt">Emote lawan: mati</span>' : '<span class="em-ico">🔔</span><span class="em-txt">Emote lawan: nyala</span>';
            emoteBtnHide.title = emoteMuted ? 'Tampilkan lagi emote pemain lain' : 'Sembunyikan semua emote pemain lain';
            emoteBtnVoice.innerHTML = emoteVoiceEnabled ? '<span class="em-ico">🔊</span><span class="em-txt">Suara emote: nyala</span>' : '<span class="em-ico">🔇</span><span class="em-txt">Suara emote: mati</span>';
            emoteBtnVoice.title = emoteVoiceEnabled ? 'Matikan suara emote (animasi tetap tampil)' : 'Nyalakan suara emote';
            emoteBtnUnmute.hidden = mutedEmoteUids.size === 0;
            emoteBtnUnmute.innerHTML = `<span class="em-ico">🙉</span><span class="em-txt">Aktifkan lagi ${mutedEmoteUids.size} pemain</span>`;
            if (throwBtnHide) {
                throwBtnHide.innerHTML = throwMuted ? '<span class="em-ico">🚫</span><span class="em-txt">Lemparan pemain lain: mati</span>' : '<span class="em-ico">🎯</span><span class="em-txt">Lemparan pemain lain: nyala</span>';
                throwBtnHide.title = throwMuted ? 'Tampilkan lagi lemparan pemain lain' : 'Sembunyikan animasi lemparan pemain lain';
            }
        }

        // Menempatkan elemen fixed tepat di atas profil sendiri (ekor menunjuk ke avatar), dijaga tetap di dalam layar
        function placeAboveProfile(el) {
            const anchor = document.querySelector('#view-game .patji-player-identity') || document.getElementById('my-avatar-badge');
            const r = anchor && anchor.getBoundingClientRect();
            const vw = window.innerWidth, vh = window.innerHeight, w = el.offsetWidth;
            if (!r || !r.width) { el.style.left = '8px'; el.style.bottom = '120px'; el.style.setProperty('--tail-x', '40px'); return 200; }
            const cx = r.left + r.width / 2;
            const left = Math.min(Math.max(cx - w / 2, 8), Math.max(8, vw - w - 8));
            el.style.left = left + 'px';
            el.style.bottom = (vh - r.top + 12) + 'px';
            el.style.setProperty('--tail-x', Math.min(Math.max(cx - left, 18), Math.max(18, w - 18)) + 'px');
            return r.top - 12;   // ruang kosong di atas profil
        }
        function positionEmoteMenu() {
            if (!emoteBoxEl || emoteBoxEl.hidden) return;
            const room = placeAboveProfile(emoteBoxEl);
            emoteMenuEl.style.maxHeight = Math.max(150, room - 14) + 'px';
        }
        function switchEmoteTab(tab) {
            Object.keys(emoteTabs).forEach(k => {
                emoteTabs[k].classList.toggle('is-active', k === tab);
                emoteTabs[k].setAttribute('aria-selected', k === tab ? 'true' : 'false');
                emotePanels[k].hidden = k !== tab;
            });
            refreshThrowCooldown();
            positionEmoteMenu();
        }
        function refreshThrowCooldown() {
            clearTimeout(throwCoolTimer);
            if (!throwNoteEl || !emoteBoxEl || emoteBoxEl.hidden) return;
            const left = THROW_COOLDOWN - (Date.now() - lastThrowSent);
            const cooling = left > 0;
            emotePanels.throw.classList.toggle('is-cooling', cooling);
            emotePanels.throw.querySelectorAll('.em-throw').forEach(b => { b.disabled = cooling; });
            throwNoteEl.textContent = cooling ? `Tunggu ${Math.ceil(left / 1000)} dtk lagi…` : 'Pilih barang, lalu ketuk lawan yang mau dilempar.';
            if (cooling) throwCoolTimer = setTimeout(refreshThrowCooldown, 400);
        }
        function openEmoteMenu(tab) {
            if (!emoteBoxEl) return;
            cancelThrowMode();
            emoteBoxEl.hidden = false;
            switchEmoteTab(tab || (emotePanels.throw && !emotePanels.throw.hidden ? 'throw' : 'emote'));
        }
        function closeEmoteMenu() {
            if (!emoteBoxEl) return;
            emoteBoxEl.hidden = true;
            clearTimeout(throwCoolTimer);
        }
        function toggleEmoteMenu() { if (emoteBoxEl && !emoteBoxEl.hidden) closeEmoteMenu(); else openEmoteMenu(); }

        // ---- Mode pilih target lemparan ----
        function applyThrowTargets() {   // dipanggil tiap arena digambar ulang, supaya sorotan target tidak hilang
            document.querySelectorAll('#view-game .patji-opponent-seat').forEach(seat => {
                seat.classList.toggle('throw-target', !!pendingThrow && !!seat.querySelector('[data-emote-uid]'));
            });
        }
        function selectThrowItem(id) {
            const it = THROW_ITEMS[id];
            if (!it || !gameState || !currentUser) return;
            if (Date.now() - lastThrowSent < THROW_COOLDOWN) { refreshThrowCooldown(); return; }
            if (!(gameState.players || []).some(p => p.id !== currentUser.uid)) return;
            closeEmoteMenu();
            pendingThrow = id;
            throwBannerIcon.textContent = it.icon;
            throwBannerEl.hidden = false;
            placeAboveProfile(throwBannerEl);
            applyThrowTargets();
        }
        function cancelThrowMode() {
            pendingThrow = null;
            if (throwBannerEl) throwBannerEl.hidden = true;
            applyThrowTargets();
        }

        // ---- Kirim & terima lemparan (disinkronkan lewat dokumen room, seperti emote) ----
        async function sendThrow(itemId, targetUid) {
            if (!gameState || !currentUser || !THROW_ITEMS[itemId] || targetUid === currentUser.uid) return;
            if (!(gameState.players || []).some(p => p.id === targetUid)) { cancelThrowMode(); return; }
            const now = Date.now();
            if (now - lastThrowSent < THROW_COOLDOWN) { cancelThrowMode(); return; }
            lastThrowSent = now;
            cancelThrowMode();
            playThrow(currentUser.uid, targetUid, itemId, true);
            if (gameMode === 'mabar') {
                try { await updateDoc(getRoomDocRef(roomCode), { [`throws.${currentUser.uid}`]: { item: itemId, to: targetUid, at: now } }); }
                catch (err) { console.warn('Lemparan gagal dikirim:', err); }
            }
        }
        // Lemparan lama saat baru bergabung hanya dicatat, tidak diputar ulang
        function receiveThrows(map) {
            let changed = false;
            const first = !seenThrows;
            if (first) seenThrows = {};
            Object.entries(map || {}).forEach(([uid, t]) => {
                if (!t || seenThrows[uid] === t.at) return;
                seenThrows[uid] = t.at;
                changed = true;
                if (first || uid === currentUser.uid || throwMuted || mutedEmoteUids.has(uid)) return;
                const now = Date.now();
                if (now - (lastThrowShownAt[uid] || 0) < THROW_SHOW_GAP) return;   // pengirim menyepam: abaikan
                lastThrowShownAt[uid] = now;
                playThrow(uid, t.to, t.item, false);
            });
            return changed;
        }

        // ---- Animasi lemparan: proyektil melengkung dari avatar pelempar ke avatar target ----
        function throwLayer() {
            let l = document.getElementById('throw-layer');
            if (!l) { l = document.createElement('div'); l.id = 'throw-layer'; document.body.appendChild(l); }
            return l;
        }
        function fxEl(cls, text, x, y, life) {
            const d = document.createElement('div');
            d.className = cls;
            if (text != null) d.textContent = text;
            d.style.left = x + 'px'; d.style.top = y + 'px';
            throwLayer().appendChild(d);
            if (life) setTimeout(() => d.remove(), life);
            return d;
        }
        function avatarFxTarget(uid) {
            const a = document.querySelector(`[data-emote-uid="${CSS.escape(uid)}"]`);
            return a && (a.closest('.patji-opponent-avatar') || a);
        }
        // Reaksi avatar yang kena, sesuai barang
        const THROW_REACT = {
            squash: { d: 420, f: [{ transform: 'scale(1)' }, { transform: 'scale(1.12,.82)', offset: .16 }, { transform: 'scale(.9,1.1)', offset: .42 }, { transform: 'scale(1.03,.97)', offset: .7 }, { transform: 'scale(1)' }] },
            snap:   { d: 520, f: [{ transform: 'none' }, { transform: 'rotate(-17deg) translateX(10px)', offset: .16 }, { transform: 'rotate(9deg) translateX(-5px)', offset: .45 }, { transform: 'rotate(-3deg)', offset: .75 }, { transform: 'none' }] },
            wobble: { d: 640, f: [{ transform: 'none' }, { transform: 'rotate(-7deg) scale(1.04)', offset: .2 }, { transform: 'rotate(6deg)', offset: .45 }, { transform: 'rotate(-3deg)', offset: .7 }, { transform: 'none' }] },
            happy:  { d: 620, f: [{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.07)', offset: .3 }, { transform: 'translateY(0) scale(.97,1.03)', offset: .55 }, { transform: 'translateY(-6px)', offset: .75 }, { transform: 'none' }] },
            shiver: { d: 640, f: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i, k, a) => ({ transform: i % 2 ? 'translateX(-5px)' : (i === 8 ? 'none' : 'translateX(5px)'), offset: k / (a.length - 1) })) },
            soot:   { d: 1200, f: [{ transform: 'scale(1)', filter: 'none' }, { transform: 'scale(1.1) translateX(-5px)', filter: 'brightness(.22) sepia(.7)', offset: .12 }, { transform: 'scale(.97) translateX(4px)', filter: 'brightness(.35) sepia(.5)', offset: .3 }, { transform: 'scale(1)', filter: 'brightness(.6)', offset: .65 }, { transform: 'scale(1)', filter: 'none' }] }
        };
        function bumpAvatar(uid, frames, duration) {
            const el = avatarFxTarget(uid);
            if (el && el.animate) el.animate(frames, { duration: duration || 420, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
        function playThrow(fromUid, toUid, itemId, mine) {
            const it = THROW_ITEMS[itemId]; if (!it) return;
            const ps = (gameState && gameState.players) || [];
            if (fromUid === toUid || !ps.some(p => p.id === fromUid) || !ps.some(p => p.id === toUid)) return;
            const a = seatPoint(fromUid), b = seatPoint(toUid);
            if (!a || !b) return;
            const targetMe = !!currentUser && toUid === currentUser.uid;
            const gain = mine || targetMe ? 1 : .55;
            const dur = reduceMotion ? 450 : THROW_FLIGHT_MS * (it.speed || 1);   // reduce-motion: tetap terbang, tapi versi tenang (tanpa putar/zoom/jejak)
            const fuse = reduceMotion ? 0 : (it.fuse || 0);
            const hitAt = (dur + fuse) / 1000;
            if (window.SFX) {
                SFX.play('fly', { gain: it.soft ? gain * .35 : gain });
                if (fuse) SFX.synth('fuse', { delay: dur / 1000, len: fuse / 1000, gain });
                SFX.synth(it.sfx || 'splat', { delay: hitAt, gain });
                if (targetMe) SFX.play('targeted', { delay: hitAt + .08 });
            }
            if (!reduceMotion) bumpAvatar(fromUid, [{ transform: 'scale(1)' }, { transform: 'scale(.96,1.03) translate(-3px,3px)', offset: .3 }, { transform: 'scale(1.03,.98) translate(3px,-3px)', offset: .6 }, { transform: 'scale(1)' }]);
            const hit = () => {
                impactAt(b, toUid, it, targetMe);
                // Bot membalas dengan emote kecil; hanya host (atau mode solo) yang menulisnya supaya tidak dobel
                const tp = ps.find(p => p.id === toUid);
                if (tp && tp.isBot && (gameMode !== 'mabar' || gameState.hostId === currentUser.uid)) {
                    const pick = itemId === 'bunga' ? 'senang' : ['ngejek', 'nangis', 'marah', 'licik'][Math.floor(Math.random() * 4)];
                    setTimeout(() => botSignal(toUid, pick), 450);
                }
            };
            const land = () => fuse ? fuseAt(b, it, fuse, hit) : hit();
            flyProjectile(a, b, it.icon, dur, land, reduceMotion, it);
        }
        // Jejak di belakang proyektil, sesuai jenis barang
        function trailAt(tr, x, y) {
            const k = (tr && tr.kind) || 'dot';
            if (k === 'petal') { const e = fxEl('tf-trail-x tf-petal', '🌸', x, y, 900); e.style.setProperty('--dx', (Math.random() * 40 - 20) + 'px'); return; }
            if (k === 'spark') { const e = fxEl('tf-trail-x tf-spark', Math.random() < .5 ? '✦' : '•', x, y, 420); e.style.setProperty('--dx', (Math.random() * 22 - 11) + 'px'); return; }
            const e = fxEl(k === 'drop' ? 'tf-trail tf-drip' : 'tf-trail', null, x, y, k === 'drop' ? 480 : 350);
            if (tr && tr.c) e.style.background = tr.c;
        }
        function flyProjectile(a, b, icon, dur, done, calm, it) {
            it = it || {};
            const proj = fxEl('tf-proj', icon, a.x, a.y);
            const shadow = fxEl('tf-shadow', null, a.x, a.y);
            const arc = Math.min(200, Math.abs(b.x - a.x) * .36 + 105) * (it.arc || 1);
            const cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - arc;
            const spin = it.spin == null ? 540 : it.spin, wob = it.wobble || 0, gap = (it.trail && it.trail.kind === 'petal') ? 75 : 36;
            const t0 = performance.now();
            let lastTrail = 0, ended = false;
            const end = () => { if (ended) return; ended = true; proj.remove(); shadow.remove(); done(); };
            const step = (now) => {
                if (ended) return;
                const t = Math.min((now - t0) / dur, 1);
                const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;   // cepat di awal, melayang di puncak, menukik ke target
                const u = 1 - e;
                const lift = Math.sin(e * Math.PI);
                const sway = calm ? 0 : Math.sin(e * Math.PI * 4) * wob * lift;   // telur & bunga oleng
                const x = u * u * a.x + 2 * u * e * cx + e * e * b.x + sway;
                const y = u * u * a.y + 2 * u * e * cy + e * e * b.y;
                proj.style.left = x + 'px'; proj.style.top = y + 'px';
                const sc = 1 + lift * (it.flat ? .3 : .52);
                const flat = it.flat ? ` scale(1,${(.35 + .65 * Math.abs(Math.cos(e * Math.PI * 7))).toFixed(2)})` : '';   // sandal berputar datar seperti bumerang
                proj.style.transform = calm ? 'translate(-50%,-50%)' : `translate(-50%,-50%) scale(${sc}) rotate(${e * spin}deg)${flat}`;
                shadow.style.left = x + 'px'; shadow.style.top = (a.y + (b.y - a.y) * e + 26) + 'px';
                shadow.style.transform = `translate(-50%,-50%) scale(${1.15 - lift * .55})`;
                shadow.style.opacity = String(.65 - lift * .35);
                if (!calm && now - lastTrail > gap && t < .92) { lastTrail = now; trailAt(it.trail, x, y); }
                if (t < 1) requestAnimationFrame(step); else end();
            };
            requestAnimationFrame(step);
            setTimeout(end, dur + 400);   // tab di latar belakang: rAF berhenti, tetap selesaikan lemparan
        }
        // Petasan: mendarat, sumbu menyala sebentar, baru meledak
        function fuseAt(pt, it, ms, done) {
            const f = fxEl('tf-fuse', it.icon, pt.x, pt.y);
            let sparks = setInterval(() => trailAt({ kind: 'spark' }, pt.x + (Math.random() * 16 - 8), pt.y - 18), 70);
            let fin = false;
            const end = () => { if (fin) return; fin = true; clearInterval(sparks); f.remove(); done(); };
            setTimeout(end, ms);
        }
        // Partikel sesuai barang: ch = emoji, n = jumlah, d = jarak [min,maks], g = jatuh, rise = naik, life = ms, s = ukuran
        function emitParticles(pt, specs) {
            const lite = innerWidth < 700;
            specs.forEach(sp => {
                const n = lite ? Math.ceil(sp.n / 2) : sp.n, life = sp.life || 580;
                for (let i = 0; i < n; i++) {
                    const p = fxEl('tf-particle', sp.ch, pt.x, pt.y, life + 60);
                    p.style.transition = `transform ${life}ms cubic-bezier(.2,.8,.3,1),opacity ${life}ms ease-in`;
                    if (sp.s) p.style.fontSize = sp.s + 'px';
                    p.style.transform = 'translate(-50%,-50%) scale(.6)';
                    const ang = (Math.PI * 2 * i) / n + (Math.random() * .6 - .3), dist = sp.d[0] + Math.random() * (sp.d[1] - sp.d[0]);
                    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist + (sp.g || 0) - (sp.rise || 0);
                    requestAnimationFrame(() => { p.style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1.1) rotate(${dx * 2}deg)`; p.style.opacity = '0'; });
                }
            });
        }
        function impactAt(pt, uid, it, targetMe) {
            if (!reduceMotion) {
                const r = THROW_REACT[it.react] || THROW_REACT.squash;
                bumpAvatar(uid, r.f, r.d);
                const ring = fxEl('tf-ring', null, pt.x, pt.y, 500);
                if (it.ringC) ring.style.borderColor = it.ringC;
                emitParticles(pt, it.parts || []);
                if (it.dizzy) { const d = fxEl('tf-orbit', null, pt.x, pt.y - 44, 1400); d.innerHTML = '<i>💫</i><i>⭐</i><i>💫</i>'; }
                if (it.blast && targetMe) { try { shake(6, 380); flash('rgba(255,170,60,.4)', .35, 240); } catch (e) {} }   // ringan & singkat; hanya layar penerima
            }
            if (it.stain) fxEl('tf-stain tf-stain-' + it.stain, null, pt.x, pt.y, 2400);
            fxEl('tf-splat', it.hit, pt.x, pt.y, 1350);
            if (it.word) { const w = fxEl('tf-word', it.word, pt.x, pt.y - 34, 1050); if (it.wc) w.style.color = it.wc; }
        }

        function initEmoteUI() {
            const view = document.getElementById('view-game');
            if (!view) return;
            const box = document.createElement('div'); box.id = 'emote-box'; box.hidden = true;
            const menu = document.createElement('div'); menu.id = 'emote-menu';
            emoteBoxEl = box; emoteMenuEl = menu;
            const make = (cls, html, label, fn) => {
                const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html;
                b.title = label; b.setAttribute('aria-label', label); b.onclick = () => fn(b); return b;
            };
            // Tab: Emot | Lempar
            const tabs = document.createElement('div'); tabs.className = 'em-tabs'; tabs.setAttribute('role', 'tablist');
            emoteTabs.emote = make('em-tab is-active', '😄 Emot', 'Emot & quick chat', () => switchEmoteTab('emote'));
            emoteTabs.throw = make('em-tab', '🎯 Lempar Barang', 'Lempar barang ke pemain lain', () => switchEmoteTab('throw'));
            Object.values(emoteTabs).forEach(t => t.setAttribute('role', 'tab'));
            tabs.append(emoteTabs.emote, emoteTabs.throw);
            // Panel Emot (daftar emote lama tidak berubah)
            const pe = document.createElement('div'); pe.className = 'em-panel'; pe.id = 'emote-panel';
            Object.entries(EMOTES).filter(([, e]) => !e.hidden).forEach(([id, e]) => pe.append(make('em-item', `<span class="em-ico">${e.icon}</span><span class="em-txt">${escapeHTML(e.text)}</span>`, e.name, () => { closeEmoteMenu(); sendEmote(id); })));
            emoteBtnHide = make('em-toggle', '', '', () => {
                emoteMuted = !emoteMuted;
                try { localStorage.setItem('patji_emote_muted', emoteMuted ? '1' : '0'); } catch (e) {}
                refreshEmoteMenu();
            });
            emoteBtnVoice = make('em-toggle', '', '', () => { emoteVoiceEnabled = !emoteVoiceEnabled; saveSettings(); refreshEmoteMenu(); });
            emoteBtnUnmute = make('em-toggle em-wide', '', 'Aktifkan lagi emote pemain yang dibisukan', () => { mutedEmoteUids.clear(); refreshEmoteMenu(); });
            pe.append(emoteBtnHide, emoteBtnVoice, emoteBtnUnmute);
            // Panel Lempar Barang
            const pt = document.createElement('div'); pt.className = 'em-panel'; pt.id = 'throw-panel'; pt.hidden = true;
            Object.entries(THROW_ITEMS).forEach(([id, it]) => pt.append(make('em-throw', `<span class="em-ico">${it.icon}</span><span class="em-txt">${it.name}</span>`, `Lempar ${it.name}`, () => selectThrowItem(id))));
            throwNoteEl = document.createElement('p'); throwNoteEl.className = 'em-note';
            throwBtnHide = make('em-toggle em-wide', '', '', () => {
                throwMuted = !throwMuted;
                try { localStorage.setItem('patji_throw_muted', throwMuted ? '1' : '0'); } catch (e) {}
                refreshEmoteMenu();
            });
            pt.append(throwNoteEl, throwBtnHide);
            emotePanels.emote = pe; emotePanels.throw = pt;
            menu.append(tabs, pe, pt);
            box.append(menu);
            // Banner petunjuk saat memilih target
            const banner = document.createElement('div'); banner.id = 'throw-banner'; banner.hidden = true;
            throwBannerEl = banner;
            throwBannerIcon = document.createElement('span'); throwBannerIcon.className = 'tb-ico';
            const bt = document.createElement('span'); bt.className = 'tb-txt'; bt.textContent = 'Ketuk lawan untuk melempar!';
            const bc = make('tb-cancel', 'Batal', 'Batalkan lemparan', cancelThrowMode);
            banner.append(throwBannerIcon, bt, bc);
            view.append(box, banner);
            refreshEmoteMenu();
            // Satu-satunya pintu masuk: ketuk profil sendiri (avatar + nama)
            const ident = document.querySelector('#view-game .patji-player-identity');
            if (ident) {
                ident.classList.add('em-trigger');
                ident.title = 'Ketuk untuk emot & lempar barang';
                ident.setAttribute('role', 'button'); ident.tabIndex = 0;
                ident.addEventListener('click', (ev) => { ev.stopPropagation(); toggleEmoteMenu(); });
                ident.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleEmoteMenu(); } });
            }
            // Ketuk lawan saat mode lempar aktif = lempar ke dia
            document.addEventListener('click', (ev) => {
                if (!pendingThrow) return;
                const seat = ev.target.closest && ev.target.closest('.patji-opponent-seat');
                const av = seat && seat.querySelector('[data-emote-uid]');
                if (!av) return;
                ev.stopPropagation();
                sendThrow(pendingThrow, av.dataset.emoteUid);
            }, true);
            document.addEventListener('click', (ev) => { if (!box.hidden && !box.contains(ev.target)) closeEmoteMenu(); });
            document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { closeEmoteMenu(); cancelThrowMode(); } });
            window.addEventListener('resize', () => { positionEmoteMenu(); if (pendingThrow && throwBannerEl) placeAboveProfile(throwBannerEl); });
        }
        initEmoteUI();

        // =========================================================
        // 3. DEFINISI 7 SKILL BARBAR
        // =========================================================
        const BARBAR_SKILLS = [
            {
                id: 'shield',
                iconId: 'skill-berlindung',
                accent: '#7dd3fc',
                rankOrder: 1,
                name: 'Berlindung',
                rarity: 'common',
                rarityLabel: 'Common • Paling Aman',
                icon: 'shield',
                colorClass: 'skill-common',
                badgeColor: 'text-sky-300',
                shortDesc: 'Kebal serangan skill lawan (pecah saat ditarget, atau hangus setelah 3 putaran).'
            },
            {
                id: 'peek',
                iconId: 'skill-penerawang',
                accent: '#5eead4',
                rankOrder: 2,
                name: 'Penerawang',
                rarity: 'common',
                rarityLabel: 'Common • Aman',
                icon: 'eye',
                colorClass: 'skill-common',
                badgeColor: 'text-emerald-300',
                shortDesc: 'Lihat semua kartu milik 1 pemain terpilih tanpa mengambilnya.'
            },
            {
                id: 'skip',
                iconId: 'skill-skip',
                accent: '#fcd34d',
                rankOrder: 3,
                name: 'Skip',
                rarity: 'common',
                rarityLabel: 'Common • Gangguan',
                icon: 'skip-forward',
                colorClass: 'skill-common',
                badgeColor: 'text-amber-300',
                shortDesc: 'Melewati giliran 1 pemain setelahmu.'
            },
            {
                id: 'reverse',
                iconId: 'skill-reverse',
                accent: '#fdba74',
                rankOrder: 4,
                name: 'Reverse',
                rarity: 'common',
                rarityLabel: 'Common • Gangguan',
                icon: 'repeat',
                colorClass: 'skill-common',
                badgeColor: 'text-orange-300',
                shortDesc: 'Memutar balik arah giliran pemain di meja.'
            },
            {
                id: 'impostor',
                iconId: 'skill-impostor',
                accent: '#86efac',
                rankOrder: 5,
                name: 'Kartu Impostor',
                rarity: 'rare',
                rarityLabel: 'Rare • Jahat',
                icon: 'arrow-left-right',
                colorClass: 'skill-rare',
                badgeColor: 'text-emerald-300',
                shortDesc: 'Selipkan kartu terburukmu ke tangan lawan, ambil kartu terbaiknya yang paling menaikkan nilaimu.'
            },
            {
                id: 'honesty',
                iconId: 'skill-kejujuran',
                accent: '#86efac',
                rankOrder: 5.5,
                name: 'Kejujuran',
                rarity: 'rare',
                rarityLabel: 'Rare • Terbuka',
                icon: 'scale',
                colorClass: 'skill-rare',
                badgeColor: 'text-emerald-300',
                shortDesc: 'Semua pemain bisa melihat kartu di tangan semua pemain sampai giliran pemain berikutnya selesai. Ketahuan siapa yang kartunya ampas!'
            },
            {
                id: 'thief',
                iconId: 'skill-pencuri',
                accent: '#e9d5ff',
                rankOrder: 6,
                name: 'Pencuri',
                rarity: 'epic',
                rarityLabel: 'Epic • Sangat Jahat',
                icon: 'venetian-mask',
                colorClass: 'skill-epic',
                badgeColor: 'text-purple-300',
                shortDesc: 'Lihat semua kartu 1 pemain, ambil 1 kartu terbaiknya & tukar dengan 1 kartumu.'
            },
            {
                id: 'wizard',
                iconId: 'skill-pesulap',
                accent: '#fbcfe8',
                rankOrder: 6.5,
                name: 'Pesulap',
                rarity: 'legendary',
                rarityLabel: 'Legendary • Game Changer',
                icon: 'wand-2',
                colorClass: 'skill-legendary',
                badgeColor: 'text-pink-300',
                shortDesc: 'Ubah semua kartu di tanganmu menjadi 1 jenis pilihanmu. Yang minus bisa berbalik jadi menang!'
            },
            {
                id: 'devil',
                iconId: 'skill-iblis',
                accent: '#fdba74',
                rankOrder: 7,
                name: 'Iblis',
                rarity: 'legendary',
                rarityLabel: 'Legendary • Paling Jahat',
                icon: 'flame',
                colorClass: 'skill-legendary',
                badgeColor: 'text-amber-300',
                shortDesc: 'Mengacak-acak kartu pemain lain di meja (kartumu aman, yang berlindung juga dilewati).'
            },
            {
                id: 'god',
                iconId: 'skill-dewa',
                accent: '#f0abfc',
                rankOrder: 8,
                name: 'Dewa',
                rarity: 'mythic',
                rarityLabel: 'Mythic • Penguasa Meja',
                icon: 'sun',
                colorClass: 'skill-mythic',
                badgeColor: 'text-fuchsia-300',
                shortDesc: 'Lihat semua kartu di meja, pilih 4 kartu terbaik untukmu. Sisanya dibagi acak ke pemain lain. Hanya di fase Ambil Kartu.'
            },
            {
                id: 'scavenger',
                iconId: 'skill-pemulung',
                accent: '#7dd3fc',
                rankOrder: 3,
                name: 'Pemulung',
                rarity: 'rare',
                rarityLabel: 'Rare • Aman',
                icon: 'trash-2',
                colorClass: 'skill-common',
                badgeColor: 'text-sky-300',
                shortDesc: 'Pilih 1 kartu mana saja dari tumpukan buangan, langsung masuk ke tanganmu (pengganti ambil kartu). Hanya di fase Ambil Kartu.'
            },
            {
                id: 'seatswap',
                iconId: 'skill-tukar-kursi',
                accent: '#93c5fd',
                rankOrder: 5,
                name: 'Tukar Kursi',
                rarity: 'common',
                rarityLabel: 'Common • Strategi',
                icon: 'armchair',
                colorClass: 'skill-rare',
                badgeColor: 'text-blue-300',
                shortDesc: 'Tukar posisi kursimu dengan 1 pemain pilihanmu. Urutan giliran berubah mulai giliran berikutnya.'
            },
            {
                id: 'mirror',
                iconId: 'skill-cermin',
                accent: '#d8b4fe',
                rankOrder: 6,
                name: 'Cermin',
                rarity: 'common',
                rarityLabel: 'Common • Pasif',
                icon: 'flip-horizontal-2',
                colorClass: 'skill-epic',
                badgeColor: 'text-purple-300',
                shortDesc: 'Aktifkan & pilih 1 pemain. Saat kamu diserang Pencuri/Impostor/Penerawang, serangannya dipantulkan ke pemain itu. Skip, Reverse, Iblis & Dewa tetap menembus.'
            }
        ];

        function getSkillMeta(id) {
            if (id === 'swap') id = 'impostor';   // kompatibel dengan nama lama
            return BARBAR_SKILLS.find(s => s.id === id) || BARBAR_SKILLS[0];
        }

        // =========================================================
        // 4. AVATAR GENERATOR
        // =========================================================
        // Tampilan & aset avatar ada di js/avatar.js
        const DEFAULT_AVATAR = window.PatjiAvatar.DEFAULT;
        const renderAvatarSVG = window.PatjiAvatar.render;
        function loadSavedAvatar() {
            try {
                const raw = localStorage.getItem('patji_custom_avatar');
                if (raw) return window.PatjiAvatar.normalize(JSON.parse(raw));
            } catch (e) {}
            return window.PatjiAvatar.normalize(DEFAULT_AVATAR);
        }
        function saveAvatarToLocal(av) {
            try { localStorage.setItem('patji_custom_avatar', JSON.stringify(av)); } catch (e) {}
        }
        const BOT_ROSTER = Object.entries(window.PatjiAvatar.BOTS).map(([name, avatar]) => ({ name, avatar }));
        const BOT_PRESET_AVATARS = BOT_ROSTER.map(b => b.avatar);
        // Ambil bot acak dari roster (tidak memakai nama yang sudah dipakai).
        function pickBotsFromRoster(count, usedNames = []) {
            const pool = BOT_ROSTER.filter(b => !usedNames.includes(b.name));
            for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            return pool.slice(0, count);
        }

        let myAvatar = loadSavedAvatar();

        // =========================================================
        // 5. LOGIKA DEK & SKOR PATJI (1 DEK & 2 DEK)
        // =========================================================
        const SUITS = [
            { id: 'S', symbol: '♠', name: 'Sekop', color: 'text-slate-900', hex: '#0f172a' },
            { id: 'H', symbol: '♥', name: 'Hati', color: 'text-rose-600', hex: '#e11d48' },
            { id: 'D', symbol: '♦', name: 'Wajik', color: 'text-rose-600', hex: '#e11d48' },
            { id: 'C', symbol: '♣', name: 'Keriting', color: 'text-slate-900', hex: '#0f172a' }
        ];

        const BARBAR_SUIT_NAMES = { H: 'Banteng', S: 'Gajah', C: 'Beringin', D: 'Garuda' };
        const BARBAR_EMBLEM_SCALE = { H: 0.94, S: 0.83, C: 0.87, D: 0.98 };
        // Tampilan kartu ditentukan setting Tipe Deck (room lama tanpa setting mengikuti mode Barbar)
        function getDeckStyle() {
            if (!gameState) return 'standard';
            // Room lama tanpa setting: Barbar = animal, Casual = tampilan lama (kini bernama Wayang)
            return gameState.deckStyle || (gameState.variant === 'barbar' ? 'animal' : 'wayang');
        }
        function isAnimalDeck() { return getDeckStyle() === 'animal'; }
        const DECK_STYLES = ['standard', 'wayang', 'animal', 'astronomi', 'prasejarah', 'setan', 'futuristik'];
        function isSpriteDeck() { return DECK_STYLES.includes(getDeckStyle()); }
        // Tipe Meja: royal = tampilan bawaan (ikut mode Casual/Barbar); lainnya = latar + sprite meja custom
        const TABLE_STYLES = ['royal', 'hutan', 'setan', 'tongkrongan', 'kantor'];
        function getTableStyle() {
            const t = gameState && gameState.tableStyle;
            return TABLE_STYLES.includes(t) ? t : 'royal';
        }
        function suitDisplayName(id) {
            const s = SUITS.find(x => x.id === id) || SUITS[0];
            return (isAnimalDeck() && BARBAR_SUIT_NAMES[id]) ? BARBAR_SUIT_NAMES[id] : s.name;
        }
        function suitEmblemSVG(id, cls = 'w-6 h-6') {
            return `<svg viewBox="-200 -200 400 400" class="${cls}" aria-hidden="true"><use href="#kartu-E-${id}" transform="scale(${BARBAR_EMBLEM_SCALE[id] || 0.9})"/></svg>`;
        }

        const RANKS = [
            { label: 'A', value: 11 }, { label: '2', value: 2 }, { label: '3', value: 3 },
            { label: '4', value: 4 }, { label: '5', value: 5 }, { label: '6', value: 6 },
            { label: '7', value: 7 }, { label: '8', value: 8 }, { label: '9', value: 9 },
            { label: '10', value: 10 }, { label: 'J', value: 10 }, { label: 'Q', value: 10 }, { label: 'K', value: 10 }
        ];

        function createShuffledDeck(deckCount = 1) {
            const deck = [];
            for (let d = 0; d < deckCount; d++) {
                for (const suit of SUITS) {
                    for (const rank of RANKS) {
                        if (d === 1 && ['2', '3', '4'].includes(rank.label)) continue;
                        deck.push({
                            id: `${rank.label}${suit.id}_d${d}`,
                            suit: suit.id,
                            rank: rank.label,
                            value: rank.value
                        });
                    }
                }
            }
            for (let i = deck.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [deck[i], deck[j]] = [deck[j], deck[i]];
            }
            return deck;
        }

        function calculateRemi41Score(cards) {
            if (!cards || cards.length === 0) return { score: 0, bestSuit: 'S', breakdown: [] };
            let bestResult = { score: -999, bestSuit: 'S', breakdown: [] };

            for (const suitObj of SUITS) {
                const targetSuit = suitObj.id;
                let total = 0;
                const breakdown = [];
                for (const card of cards) {
                    if (card.suit === targetSuit) {
                        total += card.value;
                        breakdown.push({ card, sign: '+', points: card.value });
                    } else {
                        total -= card.value;
                        breakdown.push({ card, sign: '-', points: card.value });
                    }
                }
                if (total > bestResult.score) {
                    bestResult = {
                        score: total,
                        bestSuit: targetSuit,
                        bestSuitName: suitObj.name,
                        bestSuitSymbol: suitObj.symbol,
                        breakdown
                    };
                }
            }
            return bestResult;
        }

        // ---- ATURAN SERI: skor sama -> bandingkan kekuatan kartu (A > K > Q > J > 10 > 9 ... > 2),
        //      masih identik -> siapa yang lebih dulu mencapai 41 (reached41At) ----
        const RANK_STRENGTH = { A: 14, K: 13, Q: 12, J: 11, '10': 10, '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2 };
        function compareHandStrength(handA, handB) {   // > 0 berarti B lebih kuat (A turun peringkat)
            const key = h => (h || []).map(c => RANK_STRENGTH[c.rank] || 0).sort((x, y) => y - x);
            const a = key(handA), b = key(handB);
            for (let i = 0; i < Math.max(a.length, b.length); i++) {
                const d = (b[i] || 0) - (a[i] || 0);
                if (d !== 0) return d;
            }
            return 0;
        }
        // kartu yang jadi nilai PLUS (satu jenis terbaik); pada skor 41 ini sama dengan keempat kartu
        const plusCards = ev => ((ev && ev.breakdown) || []).filter(b => b.sign === '+').map(b => b.card);
        function compareReached41(pa, pb) { return (pa.reached41At || 1e18) - (pb.reached41At || 1e18); }

        function chooseBestCardToDiscardForBot(hand5) {
            let bestDiscardIndex = 0;
            let highestRemainingScore = -999;
            for (let i = 0; i < hand5.length; i++) {
                const remaining4 = hand5.filter((_, idx) => idx !== i);
                const evalResult = calculateRemi41Score(remaining4);
                if (evalResult.score > highestRemainingScore) {
                    highestRemainingScore = evalResult.score;
                    bestDiscardIndex = i;
                }
            }
            return bestDiscardIndex;
        }

        function shouldBotTakePreviousDiscard(botHand4, topDiscardCard) {
            if (!topDiscardCard) return false;
            const currentEval = calculateRemi41Score(botHand4);
            const hypothetical5 = [...botHand4, topDiscardCard];
            const bestDiscardIdx = chooseBestCardToDiscardForBot(hypothetical5);
            const resulting4 = hypothetical5.filter((_, idx) => idx !== bestDiscardIdx);
            const newEval = calculateRemi41Score(resulting4);
            return (newEval.score - currentEval.score >= 3) || (newEval.score >= 35 && newEval.score > currentEval.score);
        }

        // =========================================================
        // 6. LOBBY CONFIGURATION STATE
        // =========================================================
        let selectedVariant = 'casual';
        let selectedDeckCount = 1;
        let selectedDeckStyle = 'standard';   // 'standard' | 'wayang' | 'animal'
        let selectedTableStyle = 'royal';     // 'royal' | 'hutan' | 'setan' | 'tongkrongan' | 'kantor'

        function updateLobbySetupUI() {
            const casualBtn = document.getElementById('select-variant-casual');
            const barbarBtn = document.getElementById('select-variant-barbar');
            const deckOptionsEl = document.getElementById('casual-deck-options');
            const soloSelect = document.getElementById('solo-bot-count');
            const createRoomLabel = document.getElementById('label-create-room');
            const prevBotCount = soloSelect.value;   // pilihan jumlah bot jangan ke-reset tiap UI diperbarui

            if (selectedVariant === 'casual') {
                casualBtn.className = "p-3 rounded-2xl border-2 border-emerald-400 bg-emerald-950/55 text-left transition";
                document.getElementById('dot-variant-casual').className = "w-2.5 h-2.5 rounded-full bg-emerald-400";
                barbarBtn.className = "p-3 rounded-2xl border border-slate-700 bg-slate-800/60 hover:border-rose-400/60 text-left transition";
                document.getElementById('dot-variant-barbar').className = "w-2.5 h-2.5 rounded-full bg-slate-600";
                deckOptionsEl.classList.remove('hidden');
            } else {
                barbarBtn.className = "p-3 rounded-2xl border-2 border-rose-400 bg-rose-950/55 text-left transition";
                document.getElementById('dot-variant-barbar').className = "w-2.5 h-2.5 rounded-full bg-rose-400";
                casualBtn.className = "p-3 rounded-2xl border border-slate-700 bg-slate-800/60 hover:border-emerald-400/60 text-left transition";
                document.getElementById('dot-variant-casual').className = "w-2.5 h-2.5 rounded-full bg-slate-600";
                deckOptionsEl.classList.remove('hidden');
            }

            const btnD1 = document.getElementById('btn-deck-1');
            const btnD2 = document.getElementById('btn-deck-2');
            if (selectedDeckCount === 1) {
                btnD1.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white transition";
                btnD2.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-400 hover:text-white transition";
                soloSelect.innerHTML = `
                    <option value="1">1 Bot (2P)</option>
                    <option value="2">2 Bot (3P)</option>
                    <option value="3" selected>3 Bot (4P)</option>
                `;
                createRoomLabel.textContent = "Create Room";
            } else {
                btnD2.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white transition";
                btnD1.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-400 hover:text-white transition";
                soloSelect.innerHTML = `
                    <option value="1">1 Bot (2P)</option>
                    <option value="2">2 Bot (3P)</option>
                    <option value="3">3 Bot (4P)</option>
                    <option value="4">4 Bot (5P)</option>
                    <option value="5">5 Bot (6P)</option>
                    <option value="6">6 Bot (7P)</option>
                    <option value="7" selected>7 Bot (8P)</option>
                `;
                createRoomLabel.textContent = "Create Room";
            }

            if ([...soloSelect.options].some(o => o.value === prevBotCount)) soloSelect.value = prevBotCount;

            // Sinkronisasi tampilan tombol di Step 4B (Create Room)
            const rCasual = document.getElementById('room-variant-casual');
            const rBarbar = document.getElementById('room-variant-barbar');
            const rDeckWrap = document.getElementById('room-deck-options');
            const rD1 = document.getElementById('room-btn-deck-1');
            const rD2 = document.getElementById('room-btn-deck-2');
            if (rCasual && rBarbar) {
                if (selectedVariant === 'casual') {
                    rCasual.className = "p-3 rounded-2xl border-2 border-emerald-400 bg-emerald-950/55 text-left transition";
                    rBarbar.className = "p-3 rounded-2xl border border-slate-700 bg-slate-800/60 hover:border-rose-400/60 text-left transition";
                    if (rDeckWrap) rDeckWrap.classList.remove('hidden');
                } else {
                    rBarbar.className = "p-3 rounded-2xl border-2 border-rose-400 bg-rose-950/55 text-left transition";
                    rCasual.className = "p-3 rounded-2xl border border-slate-700 bg-slate-800/60 hover:border-emerald-400/60 text-left transition";
                    if (rDeckWrap) rDeckWrap.classList.remove('hidden');
                }
            }
            if (rD1 && rD2) {
                rD1.className = selectedDeckCount === 1
                    ? "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white transition"
                    : "px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-400 hover:text-white transition";
                rD2.className = selectedDeckCount === 2
                    ? "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white transition"
                    : "px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-400 hover:text-white transition";
            }

            // Tipe Deck (Standar / Wayang / Animal) — Step 4A & 4B
            const ON = "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white transition";
            const OFF = "px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-slate-400 hover:text-white transition";
            [['btn-style-standard', 'standard'], ['btn-style-wayang', 'wayang'], ['btn-style-animal', 'animal'], ['room-btn-style-standard', 'standard'], ['room-btn-style-wayang', 'wayang'], ['room-btn-style-animal', 'animal']].forEach(([id, v]) => {
                const el = document.getElementById(id);
                if (el) el.className = selectedDeckStyle === v ? ON : OFF;
            });

            // Sinkronisasi dropdown (Step 4A & 4B) dengan state
            ['select-deck-count', 'room-select-deck-count'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = String(selectedDeckCount);
            });
            ['select-deck-style', 'room-select-deck-style'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = selectedDeckStyle;
            });
            ['select-table-style', 'room-select-table-style'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = selectedTableStyle;
            });
        }

        window.goLobbyStep = function(stepName) {
            ['title', 'home', 'choice', 'bot', 'room', 'join'].forEach(s => {
                const el = document.getElementById('lobby-step-' + s);
                if (el) el.classList.toggle('hidden', s !== stepName);
            });
            if (stepName === 'bot' || stepName === 'room' || stepName === 'join') syncPreProfile();
            if (stepName === 'join') {
                const codeEl = document.getElementById('join-link-code'), codeIn = document.getElementById('join-code-input');
                if (codeEl && codeIn) codeEl.textContent = codeIn.value || '-----';
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
        };

        // Gabung lewat link (?room=KODE): tampilkan panel nama & karakter dulu, tanpa menunggu Firebase
        (function openJoinFromLink() {
            const rp = new URLSearchParams(window.location.search).get('room');
            if (!rp) return;
            const codeUp = rp.toUpperCase();
            const codeIn = document.getElementById('join-code-input'); if (codeIn) codeIn.value = codeUp;
            const qIn = document.getElementById('quick-join-input'); if (qIn) qIn.value = codeUp;
            window.goLobbyStep('join');
        })();

        // Tombol GABUNG di panel link: tunggu koneksi server (maks ~5 dtk), lalu pakai alur join yang sudah ada
        window.joinFromLink = async function() {
            const btn = document.getElementById('btn-join-link');
            if (!isFirebaseReady) {
                if (btn) btn.disabled = true;
                showToast('Menghubungkan ke server...', 'info');
                for (let i = 0; i < 20 && !isFirebaseReady; i++) await new Promise(r => setTimeout(r, 250));
                if (btn) btn.disabled = false;
            }
            document.getElementById('btn-join-room').click();
        };

        // Profil ringkas di panel Quick Play / Buat Room: avatar + nama, tersambung ke profil utama
        function syncPreProfile() {
            try {
                document.querySelectorAll('.pre-avatar-preview').forEach(el => { el.innerHTML = renderAvatarSVG(myAvatar, 'w-12 h-12'); });
                const main = document.getElementById('player-name-input');
                document.querySelectorAll('.pre-name-input').forEach(i => { if (i !== document.activeElement) i.value = main ? main.value : ''; });
            } catch (e) { /* avatar belum siap saat init */ }
        }
        document.querySelectorAll('.pre-name-input').forEach(inp => {
            inp.addEventListener('input', () => {
                const main = document.getElementById('player-name-input');
                if (!main) return;
                main.value = inp.value;
                main.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });

        // =========================================================
        // 7. STATE PERMAINAN & MULTIPLAYER SYNC
        // =========================================================
        let gameMode = 'solo';
        let roomCode = null;
        let unsubscribeRoom = null;
        let gameStateRev = 0;   // versi dokumen room yang terakhir diterima klien ini (dipakai untuk menolak tulisan basi)
        let gameState = null;
        let selectedCardIndex = null;
        let botTimer = null;
        let isPausedForModal = false;
        let hasDeclined41PromptThisHand = false;
        let lastKnownDirection = null;
        let lastKnownPlayerIds = [];
        let isLeavingVoluntarily = false;

        function getPlayerName() {
            const val = document.getElementById('player-name-input').value.trim();
            if (val) return val;
            const randomNames = ['BosKartu', 'RajaPatji', 'Jagoan41', 'SultanMeja', 'PemainHandal'];
            const picked = randomNames[Math.floor(Math.random() * randomNames.length)] + Math.floor(10 + Math.random() * 89);
            document.getElementById('player-name-input').value = picked;
            return picked;
        }

        // ---- NOTIF PERMAINAN: semua pesan di dalam game tampil di banner giliran (satu tempat) ----
        const noticeQueue = []; let noticeCur = null, noticeTimer = null;
        // Banner giliran/notif di bawah meja: true = tampil seperti dulu, false = disembunyikan (kode tetap utuh).
        // Mau dikembalikan? Ubah jadi true.
        const SHOW_TURN_BANNER = false;
        document.body.classList.toggle('turn-banner-off', !SHOW_TURN_BANNER);

        function pushBannerNotice(n) {
            if (!SHOW_TURN_BANNER) return;
            const last = noticeQueue[noticeQueue.length - 1];
            if (last && last.text && last.text === n.text) return;
            noticeQueue.push(n);
            while (noticeQueue.length > 3) noticeQueue.shift();
            if (!noticeCur) nextBannerNotice();
        }
        function nextBannerNotice() {
            clearTimeout(noticeTimer);
            noticeCur = noticeQueue.shift() || null;
            if (!noticeCur) {
                const box = document.getElementById('player-turn-banner');
                if (box) delete box.dataset.notice;
                try { if (gameState) renderGameTable(); } catch (e) {}
                return;
            }
            applyBannerNotice();
            noticeTimer = setTimeout(nextBannerNotice, noticeCur.ms || (noticeCur.type === 'barbar' ? 3200 : 2800));
        }
        function applyBannerNotice() {
            const box = document.getElementById('player-turn-banner'), txt = document.getElementById('center-status-text'), dot = document.getElementById('player-turn-dot');
            if (!noticeCur || !box || !txt) return;
            box.dataset.notice = noticeCur.type || 'info';
            txt.className = 'text-xs sm:text-sm font-bold tracking-wide';
            if (noticeCur.html) txt.innerHTML = noticeCur.html; else txt.textContent = noticeCur.text;
            if (dot) dot.className = 'w-2 h-2 rounded-full bg-white/80 shrink-0';
        }

        function showToast(message, type = 'info') {
            const gv = document.getElementById('view-game');
            if (gv && !gv.classList.contains('hidden') && document.getElementById('player-turn-banner')) {
                if (SHOW_TURN_BANNER) { pushBannerNotice({ text: message, type }); return; }
                // Banner dimatikan: notif info/sukses dibuang, hanya error yang tetap tampil lewat toast biasa
                if (type !== 'error') return;
            }
            const container = document.getElementById('toast-container');
            const toast = document.createElement('div');
            const colors = {
                info: 'bg-slate-900/95 border-amber-400/50 text-white',
                success: 'bg-emerald-900/95 border-emerald-400 text-emerald-100',
                error: 'bg-rose-950/95 border-rose-500 text-rose-100',
                barbar: 'bg-purple-950/95 border-purple-400 text-purple-100'
            };
            toast.className = `px-4 py-3 rounded-xl border shadow-xl text-xs sm:text-sm font-medium text-center backdrop-blur-md transition-all duration-300 ${colors[type] || colors.info}`;
            toast.textContent = message;
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(-10px)';
                setTimeout(() => toast.remove(), 300);
            }, 3400);
        }

        function switchView(viewName) {
            ['view-lobby', 'view-waiting', 'view-game'].forEach(id => {
                document.getElementById(id).classList.add('hidden');
            });
            document.getElementById(`view-${viewName}`).classList.remove('hidden');
            if (viewName === 'lobby' && typeof window.goLobbyStep === 'function') {
                window.goLobbyStep('home');
            }
            lucide.createIcons();
            updateMusic();   // nyalakan musik saat masuk game, hentikan saat balik ke lobby / waiting
        }

        function escapeHTML(str) {
            return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
        }

        // =========================================================
        // 8. ROOM CREATION, JOIN & REAL-TIME SYNC
        // =========================================================
        function generateRoomCode() {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            let code = '';
            for (let i = 0; i < 5; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
            return code;
        }
        function getRoomDocRef(code) { return doc(db, 'remi41_rooms', code); }

        // Ubah dokumen room secara ATOMIK terhadap data terbaru di server (bukan salinan lokal yang bisa basi).
        // fn(dataTerbaru) -> patch (objek field) | null (tidak ada yang ditulis) | throw new RoomReject('pesan') untuk menolak.
        // Patch yang menyentuh `players` otomatis menaikkan `rev`, sehingga aksi giliran yang sedang "di jalan" ditolak.
        class RoomReject extends Error {}
        async function mutateRoom(code, fn) {
            const ref = getRoomDocRef(code);
            try {
                return await runTransaction(db, async (tx) => {
                    const snap = await tx.get(ref);
                    if (!snap.exists()) throw new RoomReject('Room tidak ditemukan.');
                    const data = snap.data();
                    const patch = fn(data);
                    if (!patch) return { ok: true, wrote: false };
                    if (patch.players) patch.rev = (data.rev || 0) + 1;
                    tx.update(ref, { ...patch, updatedAt: Date.now() });
                    return { ok: true, wrote: true };
                });
            } catch (err) {
                if (err instanceof RoomReject) return { ok: false, reason: err.message };
                throw err;
            }
        }

        async function createMabarRoom() {
            if (!isFirebaseReady || !currentUser) {
                showToast("Server mabar offline. Silakan gunakan Main Solo vs Bot AI.", "error");
                return;
            }
            const name = getPlayerName();
            const code = generateRoomCode();
            const maxPlayers = selectedDeckCount === 2 ? 8 : 4;
            roomCode = code;
            gameMode = 'mabar';
            isLeavingVoluntarily = false;

            const initialRoomData = {
                code,
                hostId: currentUser.uid,
                variant: selectedVariant,
                deckStyle: selectedDeckStyle,
                tableStyle: selectedTableStyle,
                deckCount: selectedDeckCount,
                maxPlayers,
                status: 'waiting',
                players: [{
                    id: currentUser.uid, name, avatar: myAvatar, isBot: false,
                    hand: [], discardPile: [], skills: [], shieldTurns: 0, riskBonus: false
                }],
                lobbyGuests: [],   // pemain yang join saat game berjalan (tunggu ronde berikutnya)
                waitingIds: [],    // pemain yang memilih kembali ke waiting room setelah game selesai
                kickedIds: [],     // pemain yang di-kick host (tidak bisa join lagi)
                deck: [],
                turnIndex: 0,
                direction: 1,
                turnCount: 0,
                lastDiscarderIdx: -1,
                centralDiscard: [],
                turnPhase: 'draw',
                turnDeadline: null,
                knockedOutId: null,
                knockPenaltyId: null,
                winnerId: null,
                honestyUntil: null,
                endReason: '',
                lastEventNotice: '',
                updatedAt: Date.now()
            };

            try {
                await setDoc(getRoomDocRef(code), initialRoomData);
                subscribeToRoom(code);
                switchView('waiting');
                showToast(`Room ${code} (${selectedVariant.toUpperCase()}) dibuat!`, "success");
            } catch (err) {
                showToast("Gagal membuat room.", "error");
            }
        }

        async function joinMabarRoom() {
            if (!isFirebaseReady || !currentUser) {
                showToast("Server mabar offline. Gunakan Main Solo.", "error");
                return;
            }
            const code = document.getElementById('join-code-input').value.trim().toUpperCase();
            if (code.length < 4) { showToast("Masukkan kode room yang valid.", "error"); return; }
            const name = getPlayerName();

            try {
                const docRef = getRoomDocRef(code);
                const snap = await getDoc(docRef);
                if (!snap.exists()) { showToast(`Room "${code}" tidak ditemukan!`, "error"); return; }
                const data = snap.data();
                const maxP = data.maxPlayers || 4;

                if ((data.kickedIds || []).includes(currentUser.uid)) { showToast("Kamu dikeluarkan host dari room ini.", "error"); return; }

                const uid = currentUser.uid;
                const existingIdx = data.players.findIndex(p => p.id === uid);   // dipakai di bawah untuk kembali ke meja kalau sudah jadi pemain
                const newPlayer = { id: uid, name, avatar: myAvatar, isBot: false, hand: [], discardPile: [], skills: [], shieldTurns: 0, riskBonus: false };
                let joinedAsGuest = false;
                // Keputusan diambil dari data TERBARU di server di dalam transaksi (2 orang join bersamaan tidak saling menimpa)
                const joined = await mutateRoom(code, d => {
                    const mx = d.maxPlayers || 4, gs = d.lobbyGuests || [];
                    if ((d.kickedIds || []).includes(uid)) throw new RoomReject('Kamu dikeluarkan host dari room ini.');
                    if (d.players.some(p => p.id === uid) || gs.some(p => p.id === uid)) return null;   // sudah terdaftar
                    if (d.status === 'waiting') {
                        if (d.players.length >= mx) throw new RoomReject(`Room penuh (maksimal ${mx} pemain)!`);
                        return { players: [...d.players, newPlayer] };
                    }
                    // Game sedang berjalan / baru selesai: masuk waiting room sebagai tamu (antre ronde berikutnya)
                    if (gs.length >= mx) throw new RoomReject(`Antrean room penuh (maksimal ${mx} orang)!`);
                    joinedAsGuest = true;
                    return { lobbyGuests: [...gs, newPlayer] };
                });
                if (!joined.ok) { showToast(joined.reason, 'error'); return; }
                if (joinedAsGuest) showToast("Permainan sedang berjalan. Kamu masuk waiting room & ikut ronde berikutnya.", "info");

                roomCode = code;
                gameMode = 'mabar';
                isLeavingVoluntarily = false;
                subscribeToRoom(code);
                const backToGame = existingIdx !== -1 && data.status !== 'waiting' && !(data.waitingIds || []).includes(currentUser.uid);
                switchView(backToGame ? 'game' : 'waiting');
            } catch (err) {
                showToast("Gagal bergabung ke room.", "error");
            }
        }

        let reverseFlashTimer = null, reverseFlashAt = 0;
        function triggerReverseFlashEffect() {
            const flashEl = document.getElementById('reverse-overlay-flash');
            if (!flashEl) return;
            const now = Date.now();
            if (now - reverseFlashAt < 700) return;   // cegah terpicu dobel untuk satu kejadian Reverse
            reverseFlashAt = now;
            clearTimeout(reverseFlashTimer);
            flashEl.classList.remove('hidden', 'reverse-banner-anim');
            void flashEl.offsetWidth;
            flashEl.classList.add('reverse-banner-anim');
            reverseFlashTimer = setTimeout(() => {
                flashEl.classList.add('hidden');
            }, 2200);
        }

        function subscribeToRoom(code) {
            if (unsubscribeRoom) unsubscribeRoom();
            startHostWatch();
            lastKnownPlayerIds = [];
            seenEmotes = null; seenThrows = null; lastRoomSig = ''; gameStateRev = 0; optimisticDocs.clear();
            mutedEmoteUids.clear(); cancelThrowMode(); closeEmoteMenu(); refreshEmoteMenu();

            unsubscribeRoom = onSnapshot(getRoomDocRef(code), (snap) => {
                if (isLeavingVoluntarily) return;

                if (!snap.exists()) {
                    showToast("Room telah ditutup.", "info");
                    cleanupLocalStateToLobby();
                    return;
                }

                const prevDir = gameState ? gameState.direction : 1;
                const prevHostId = gameState ? gameState.hostId : null;
                const prevStatus = gameState ? gameState.status : '';
                const prevEventNotice = gameState ? gameState.lastEventNotice : '';
                const { emotes, throws, ...roomRest } = snap.data();
                const roomSig = JSON.stringify(roomRest);
                const gotEmote = receiveEmotes(emotes), gotThrow = receiveThrows(throws);
                const onlyEmote = (gotEmote || gotThrow) && roomSig === lastRoomSig;
                lastRoomSig = roomSig;
                if (onlyEmote) return;
                if (optimisticDocs.size) {   // langkah kita sendiri yang sudah tampil lebih dulu: kalau isinya sama persis, tidak perlu menggambar ulang
                    const d = snap.data(), r = d.rev || 0, mine = optimisticDocs.get(r);
                    if (r < Math.max(...optimisticDocs.keys())) return;   // snapshot lama (mis. tulisan turnDeadline tanpa rev): jangan kembalikan tampilan ke sebelum kartu diambil, itu penyebab animasi masuk 2x
                    if (mine && stableSig(coreDoc(d)) === stableSig(coreDoc(mine))) {
                        [...optimisticDocs.keys()].forEach(k => { if (k <= r) optimisticDocs.delete(k); });
                        if (!optimisticDocs.size) { gameState = d; gameStateRev = r; handleBotAutomationIfHost(); }
                        return;
                    }
                    optimisticDocs.clear();   // server punya keadaan lain: server yang benar
                }
                {   // perubahan murni kosmetik (rev/updatedAt/turnDeadline): jangan bongkar-pasang seluruh arena
                    const nd = snap.data(), vs = o => stableSig((({ rev, updatedAt, turnDeadline, ...r }) => coreDoc(r))(o));
                    const viewVisible = !document.getElementById('view-game').classList.contains('hidden');
                    if (gameState && viewVisible && nd.status === 'playing' && gameState.status === 'playing' && vs(nd) === vs(gameState)) {
                        gameState = nd; gameStateRev = nd.rev || 0;
                        syncTurnCountdown(); handleBotAutomationIfHost();
                        return;
                    }
                }
                gameState = snap.data();
                gameStateRev = gameState.rev || 0;
                if (prevHostId && gameState.hostId !== prevHostId && gameState.hostId === currentUser.uid) {
                    autoTimeoutTriggeredForKey = '';   // host baru harus bisa menjalankan timeout otomatis untuk giliran yang sedang macet
                    showToast('Kamu sekarang menjadi host.', 'info');
                }
                if (gameState.status === 'playing') {   // diagnosis: di luar giliran, tiap pemain harus tepat memegang 4 kartu
                    const act = gameState.turnPhase === 'discard' ? gameState.turnIndex : -1;
                    const odd = (gameState.players || []).filter((p, i) => (p.hand || []).length !== (i === act ? 5 : 4));
                    if (odd.length) console.warn('[sync] Jumlah kartu tidak wajar:', odd.map(p => `${p.name}:${(p.hand || []).length}`).join(' '), '| rev', gameStateRev, '| giliran', gameState.turnCount);
                }
                if ((prevStatus === 'waiting' || prevStatus === 'finished') && gameState.status === 'playing') playMatchStartVoice();

                // Pastikan user sendiri masih ada di daftar pemain room (mencegah ghost state)
                const myUid = currentUser.uid;
                const amPlayer = (gameState.players || []).some(p => p.id === myUid);
                const amGuest = (gameState.lobbyGuests || []).some(p => p.id === myUid);
                if (!amPlayer && !amGuest) {
                    if ((gameState.kickedIds || []).includes(myUid)) showToast("Kamu dikeluarkan oleh host.", "error");
                    cleanupLocalStateToLobby();
                    return;
                }

                // Notifikasi jika ada pemain lain keluar dari room/game
                const currentIds = gameState.players.map(p => p.id);
                if (lastKnownPlayerIds.length > 0 && currentIds.length < lastKnownPlayerIds.length && gameState.lastEventNotice && gameState.lastEventNotice !== prevEventNotice) {
                    showToast(gameState.lastEventNotice, "info");
                }
                lastKnownPlayerIds = currentIds;

                // Rematch dari host: tutup hasil ronde lama di perangkat SEMUA pemain
                if (prevStatus === 'finished' && gameState.status !== 'finished') resetForRematch();

                // Efek visual singkat saat arah Reverse berubah
                if (gameState.status === 'playing' && gameState.direction !== prevDir) {
                    triggerReverseFlashEffect();
                }

                // Tampilkan waiting room: saat status waiting, saat jadi tamu (ingame), atau saat pemain
                // memilih "Waiting Room" setelah game selesai
                const inWaitingView = gameState.status === 'waiting' || amGuest ||
                    (gameState.status === 'finished' && (gameState.waitingIds || []).includes(myUid));
                if (inWaitingView) {
                    const sbModal = document.getElementById('modal-scoreboard');
                    if (sbModal) sbModal.classList.add('hidden');
                    switchView('waiting');
                    renderWaitingRoom();
                } else {
                    if (document.getElementById('view-game').classList.contains('hidden')) switchView('game');
                    renderGameTable();
                    handleBotAutomationIfHost();
                }
            });
        }

        // ---- Host migration: kalau host hilang (tab ditutup / HP tidur), pemain lain mengambil alih ----
        // Host-lah yang menggerakkan bot & timeout otomatis. Tanda host mati: deadline giliran sudah lewat cukup lama tapi
        // tidak ada yang menggerakkan giliran. Penerus = manusia lain sesuai urutan kursi; penerus ke-k menunggu (6 + 4k) detik.
        let hostWatchTimer = null, claimingHost = false;
        function startHostWatch() { stopHostWatch(); hostWatchTimer = setInterval(checkHostStall, 2000); }
        function stopHostWatch() { if (hostWatchTimer) { clearInterval(hostWatchTimer); hostWatchTimer = null; } }
        async function checkHostStall() {
            if (claimingHost || gameMode !== 'mabar' || !gameState || gameState.status !== 'playing' || isLeavingVoluntarily || !currentUser) return;
            if (document.hidden || gameState.hostId === currentUser.uid || !gameState.turnDeadline || !localTurnDeadline) return;   // tab tersembunyi: timer browser ditahan, jangan sok jadi host
            const me = gameState.players.find(p => p.id === currentUser.uid && !p.isBot);
            if (!me) return;
            const observedHost = gameState.hostId;
            const hostIsActive = (gameState.players[gameState.turnIndex] || {}).id === observedHost;
            const baseWait = hostIsActive ? 14000 : 6000;   // host sedang membuka modal skill di gilirannya sendiri? beri waktu lebih
            const rank = gameState.players.filter(p => !p.isBot && p.id !== observedHost).findIndex(p => p.id === currentUser.uid);
            const needed = baseWait + rank * 4000;
            if (rank < 0 || Date.now() - localTurnDeadline < needed) return;   // deadline lokal: aman dari selisih jam antar perangkat
            const observedDeadline = gameState.turnDeadline;
            claimingHost = true;
            try {
                // Putuskan ulang dari data TERBARU: kalau giliran sudah jalan lagi / host sudah diganti orang lain, batalkan.
                await mutateRoom(roomCode, d => {
                    if (d.status !== 'playing' || d.hostId !== observedHost || d.turnDeadline !== observedDeadline) return null;   // giliran sudah jalan lagi: batal
                    return { hostId: currentUser.uid, lastEventNotice: `${me.name} menjadi host (host sebelumnya tidak merespons).` };
                });
            } catch (err) { console.warn('Gagal mengambil alih host:', err); }
            finally { claimingHost = false; }
        }

        function resetForRematch() {
            ['modal-scoreboard', 'modal-choice-41'].forEach(id => { const m = document.getElementById(id); if (m) m.classList.add('hidden'); });
            selectedCardIndex = null;
            hasDeclined41PromptThisHand = false;
            isPausedForModal = false;
            lastKnownDirection = 1;
        }

        function renderWaitingRoom() {
            if (!gameState) return;
            const maxP = gameState.maxPlayers || 4;
            const status = gameState.status;
            const guests = gameState.lobbyGuests || [];
            const waitingIds = gameState.waitingIds || [];
            const amIHost = gameState.hostId === currentUser.uid;
            const canManage = amIHost && status !== 'playing';   // host hanya bisa kelola saat game tidak berjalan
            const variantText = gameState.variant === 'barbar'
                ? `BARBAR • ${gameState.deckCount || 1} DEK (${maxP}P)`
                : `CASUAL • ${gameState.deckCount || 1} DEK (${maxP}P)`;
            document.getElementById('waiting-variant-badge').textContent = variantText;
            document.getElementById('waiting-room-code').textContent = gameState.code;
            document.getElementById('waiting-player-count').textContent = gameState.players.length;
            document.getElementById('waiting-max-players').textContent = maxP;

            const banner = document.getElementById('waiting-ingame-banner');
            if (banner) {
                if (status === 'playing') {
                    banner.textContent = 'INGAME — permainan sedang berlangsung. Kamu ikut di ronde berikutnya.';
                } else if (status === 'finished') {
                    banner.textContent = 'Ronde selesai — menunggu host memulai lagi.';
                }
                banner.classList.toggle('hidden', status === 'waiting');
            }

            const rowHTML = (p, seatLabel, tagHTML, actionHTML) => {
                const isHost = p.id === gameState.hostId;
                const isMe = p.id === currentUser.uid;
                return `
                    <div class="flex items-center justify-between bg-slate-800/80 border border-slate-700/80 px-3 py-2 rounded-xl">
                        <div class="flex items-center gap-2.5">
                            <div class="ring-2 ${p.isBot ? 'ring-sky-400/50' : 'ring-amber-400'} rounded-full">
                                ${renderAvatarSVG(p.avatar, 'w-8 h-8')}
                            </div>
                            <div>
                                <span class="text-xs sm:text-sm font-semibold text-white">${escapeHTML(p.name)}</span>
                                ${p.isBot ? '<span class="wr-ai-badge ml-1 text-[10px] px-1.5 py-0.5 rounded font-extrabold">AI</span>' : ''}
                                ${isMe ? '<span class="ml-1 text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded">Kamu</span>' : ''}
                                ${isHost ? '<span class="ml-1 text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">Host</span>' : ''}
                                ${tagHTML}
                            </div>
                        </div>
                        <div class="flex items-center gap-2">
                            ${actionHTML}
                        </div>
                    </div>
                `;
            };
            const removeBotBtn = (p) => `<button type="button" data-remove-bot="${escapeHTML(p.id)}" title="Hapus bot" aria-label="Hapus ${escapeHTML(p.name)}" class="wr-remove-bot w-7 h-7 flex items-center justify-center rounded-full transition"><i data-lucide="x" class="w-3.5 h-3.5 pointer-events-none"></i></button>`;
            const kickBtn = (p) => `<button type="button" data-kick="${escapeHTML(p.id)}" title="Keluarkan pemain" aria-label="Keluarkan ${escapeHTML(p.name)}" class="wr-remove-bot w-7 h-7 flex items-center justify-center rounded-full transition"><i data-lucide="user-x" class="w-3.5 h-3.5 pointer-events-none"></i></button>`;
            const tagStyle = 'ml-1 text-[10px] px-1.5 py-0.5 rounded font-bold';

            const playersHTML = gameState.players.map((p, idx) => {
                let tag = '';
                if (status === 'playing') tag = `<span class="${tagStyle} bg-rose-500/20 text-rose-300">INGAME</span>`;
                else if (status === 'finished' && !p.isBot && !waitingIds.includes(p.id)) tag = `<span class="${tagStyle} bg-slate-600/40 text-slate-300">Lihat skor</span>`;
                let action = '';
                if (p.isBot && canManage) action = removeBotBtn(p);
                else if (!p.isBot && canManage && p.id !== currentUser.uid) action = kickBtn(p);
                return rowHTML(p, `Kursi ${idx + 1}`, tag, action);
            }).join('');

            let guestsHTML = '';
            if (guests.length) {
                const freeSeats = Math.max(0, maxP - gameState.players.length);
                guestsHTML = `<div class="text-[10px] uppercase tracking-wider text-slate-400 pt-2">Menunggu ronde berikutnya (${guests.length})</div>` +
                    guests.map((p, idx) => {
                        const tag = `<span class="${tagStyle} bg-sky-500/20 text-sky-300">${idx < freeSeats ? 'Ronde berikutnya' : 'Antre'}</span>`;
                        let action = '';
                        if (canManage) action = p.isBot ? removeBotBtn(p) : (p.id !== currentUser.uid ? kickBtn(p) : '');
                        return rowHTML(p, 'Menunggu', tag, action);
                    }).join('');
            }
            document.getElementById('waiting-players-list').innerHTML = playersHTML + guestsHTML;

            document.getElementById('host-controls').classList.toggle('hidden', !canManage);
            const guestMsg = document.getElementById('guest-waiting-msg');
            guestMsg.classList.toggle('hidden', canManage);
            guestMsg.textContent = status === 'playing' ? 'Menunggu ronde selesai...' : 'Menunggu Host...';

            const startLabel = document.querySelector('#btn-start-mabar span');
            if (startLabel) startLabel.textContent = status === 'finished' ? 'Main Lagi' : 'Mulai';

            const full = gameState.players.length + guests.length >= maxP;
            const addBotBtn = document.getElementById('btn-add-bot');
            addBotBtn.disabled = full;
            addBotBtn.classList.toggle('opacity-50', full);
            lucide.createIcons();
        }

        async function addBotToWaitingRoom() {
            if (!gameState || gameState.hostId !== currentUser.uid || gameState.status === 'playing') return;
            const maxP = gameState.maxPlayers || 4;
            const guests = gameState.lobbyGuests || [];
            if (gameState.players.length + guests.length >= maxP) return;
            const usedNames = [...gameState.players, ...guests].map(p => p.name);
            const total = gameState.players.length + guests.length;
            const pickedBot = pickBotsFromRoster(1, usedNames)[0];
            const availableName = pickedBot ? pickedBot.name : `Pemain ${total + 1}`;
            const pickedAvatar = pickedBot ? pickedBot.avatar : BOT_PRESET_AVATARS[total % BOT_PRESET_AVATARS.length];

            const newBot = {
                id: 'bot-' + Math.random().toString(36).substring(2, 8),
                name: availableName,
                avatar: pickedAvatar,
                isBot: true, hand: [], discardPile: [], skills: [], shieldTurns: 0, riskBonus: false
            };
            // Status waiting: bot langsung dapat kursi. Setelah game selesai: bot masuk antrean ronde berikutnya.
            const res = await mutateRoom(roomCode, d => {
                const g = d.lobbyGuests || [];
                if (d.status === 'playing') throw new RoomReject('Game sedang berjalan.');
                if (d.players.length + g.length >= (d.maxPlayers || 4)) throw new RoomReject('Room sudah penuh.');
                return d.status === 'waiting' ? { players: [...d.players, newBot] } : { lobbyGuests: [...g, newBot] };
            });
            if (!res.ok) showToast(res.reason, 'error');
        }

        async function removeBotFromWaitingRoom(botId) {
            if (!gameState || gameState.status === 'playing' || gameState.hostId !== currentUser.uid) return;
            const guests = gameState.lobbyGuests || [];
            const inPlayers = gameState.players.find(p => p.id === botId);
            const inGuests = guests.find(p => p.id === botId);
            const target = inPlayers || inGuests;
            if (!target || !target.isBot) return;   // hanya bot yang boleh dihapus
            try {
                await mutateRoom(roomCode, d => {
                    if (d.status === 'playing') throw new RoomReject('Game sedang berjalan.');
                    return (d.players || []).some(p => p.id === botId)
                        ? { players: d.players.filter(p => p.id !== botId) }
                        : { lobbyGuests: (d.lobbyGuests || []).filter(p => p.id !== botId) };
                });
            } catch (err) {
                showToast("Gagal menghapus bot.", "error");
            }
        }

        // Host mengeluarkan pemain manusia dari room (waiting room atau setelah game selesai)
        async function kickPlayerFromRoom(targetId) {
            if (!gameState || gameMode !== 'mabar' || gameState.status === 'playing') return;
            if (gameState.hostId !== currentUser.uid || targetId === currentUser.uid) return;
            const guests = gameState.lobbyGuests || [];
            const target = gameState.players.find(p => p.id === targetId) || guests.find(p => p.id === targetId);
            if (!target || target.isBot) return;
            try {
                const res = await mutateRoom(roomCode, d => {
                    if (d.status === 'playing') throw new RoomReject('Tidak bisa mengeluarkan pemain saat game berjalan.');
                    return {
                        players: d.players.filter(p => p.id !== targetId),
                        lobbyGuests: (d.lobbyGuests || []).filter(p => p.id !== targetId),
                        waitingIds: arrayRemove(targetId),
                        kickedIds: arrayUnion(targetId),
                        lastEventNotice: `${target.name} dikeluarkan oleh host.`
                    };
                });
                if (!res.ok) showToast(res.reason, 'error');
            } catch (err) {
                showToast("Gagal mengeluarkan pemain.", "error");
            }
        }

        // Dari scoreboard: pindah ke waiting room (hanya untuk pemain ini, game lain tidak terganggu)
        async function goBackToWaitingRoom() {
            if (gameMode !== 'mabar' || !roomCode || !gameState || gameState.status !== 'finished') return;
            const modal = document.getElementById('modal-scoreboard');
            modal.classList.add('hidden');
            try {
                await updateDoc(getRoomDocRef(roomCode), { waitingIds: arrayUnion(currentUser.uid), updatedAt: Date.now() });
            } catch (err) {
                modal.classList.remove('hidden');
                showToast("Gagal kembali ke waiting room.", "error");
            }
        }

        async function startMatch() {
            if (!gameState) return;
            // Tamu waiting room (join saat game berjalan) naik jadi pemain selama kursi masih ada; sisanya tetap antre
            let roster = gameState.players;
            let queue = gameState.lobbyGuests || [];
            if (gameMode === 'mabar' && queue.length) {
                const freeSeats = Math.max(0, (gameState.maxPlayers || 4) - roster.length);
                roster = [...roster, ...queue.slice(0, freeSeats)];
                queue = queue.slice(freeSeats);
            }
            if (roster.length < 2) {
                showToast("Minimal butuh 2 pemain untuk mulai!", "error");
                return;
            }
            const dCount = gameState.deckCount || 1;
            const deck = createShuffledDeck(dCount);
            const players = roster.map(p => ({
                ...p,
                hand: deck.splice(0, 4),
                discardPile: [],
                skills: [],
                shieldTurns: 0,
                mirrorTargetId: null,
                riskBonus: false,
                reached41At: null
            }));

            const turnLimitMs = players.length > 4 ? 20000 : 30000;
            const nextState = {
                ...gameState,
                status: 'playing',
                roundId: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                deck,
                players,
                lobbyGuests: queue,
                waitingIds: [],
                turnIndex: 0,
                direction: 1,
                turnCount: 1,
                lastDiscarderIdx: -1,
                centralDiscard: [],
                turnPhase: 'draw',
                pendingSkip: false,
                turnDeadline: Date.now() + turnLimitMs,
                knockedOutId: null,
                knockPenaltyId: null,
                winnerId: null,
                honestyUntil: null,
                endReason: '',
                lastEventNotice: '',
                updatedAt: Date.now()
            };

            selectedCardIndex = null;
            hasDeclined41PromptThisHand = false;
            isPausedForModal = false;
            lastKnownDirection = 1;
            document.getElementById('modal-scoreboard').classList.add('hidden');

            if (gameMode === 'mabar') {
                // Mulai hanya kalau roster yang dilihat host masih yang terbaru & ronde belum berjalan
                // (mencegah dobel-klik / ada yang join-keluar tepat saat host menekan Mulai).
                const ref = getRoomDocRef(roomCode);
                const started = await runTransaction(db, async (tx) => {
                    const snap = await tx.get(ref);
                    if (!snap.exists()) return false;
                    const d = snap.data();
                    if (d.status === 'playing' || (d.rev || 0) !== gameStateRev) return false;
                    tx.update(ref, { ...nextState, rev: (d.rev || 0) + 1 });
                    return true;
                });
                if (!started) { showToast('Daftar pemain baru saja berubah. Cek lagi lalu tekan Mulai.', 'info'); return; }
            } else {
                gameState = nextState;
                playMatchStartVoice();
                switchView('game');
                renderGameTable();
                handleBotAutomationIfHost();
            }
        }

        function startSoloMode() {
            const name = getPlayerName();
            const botCount = parseInt(document.getElementById('solo-bot-count').value, 10) || 3;
            const pickedBots = pickBotsFromRoster(botCount);
            const maxPlayers = selectedDeckCount === 2 ? 8 : 4;

            const players = [{
                id: currentUser.uid, name, avatar: myAvatar, isBot: false,
                hand: [], discardPile: [], skills: [], shieldTurns: 0, riskBonus: false
            }];
            for (let i = 0; i < botCount; i++) {
                players.push({
                    id: `bot-${i + 1}`,
                    name: pickedBots[i] ? pickedBots[i].name : `Pemain ${i + 2}`,
                    avatar: pickedBots[i] ? pickedBots[i].avatar : BOT_PRESET_AVATARS[i % BOT_PRESET_AVATARS.length],
                    isBot: true, hand: [], discardPile: [], skills: [], shieldTurns: 0, riskBonus: false
                });
            }

            gameMode = 'solo';
            roomCode = null;
            isLeavingVoluntarily = false;
            gameState = {
                code: 'SOLO',
                hostId: currentUser.uid,
                variant: selectedVariant,
                deckStyle: selectedDeckStyle,
                tableStyle: selectedTableStyle,
                deckCount: selectedDeckCount,
                maxPlayers,
                status: 'waiting',
                players
            };
            startMatch();
        }

        // =========================================================
        // 9. PERBAIKAN BUG: KELUAR PERMAINAN SINKRON UNTUK SEMUA PEMAIN
        // =========================================================
        function cleanupLocalStateToLobby() {
            if (window.SFX) SFX.stopAll();
            if (unsubscribeRoom) { unsubscribeRoom(); unsubscribeRoom = null; }
            stopHostWatch();
            cancelBotTimer();
            stopTurnCountdown();
            cancelThrowMode(); closeEmoteMenu();
            gameState = null;
            roomCode = null;
            selectedCardIndex = null;
            isPausedForModal = false;
            lastKnownPlayerIds = [];
            document.getElementById('modal-scoreboard').classList.add('hidden');
            document.getElementById('modal-gacha').classList.add('hidden');
            if (window.VFX) VFX.ambient(false);
            document.getElementById('modal-skill-action').classList.add('hidden');
            document.getElementById('modal-41-choice').classList.add('hidden');
            document.getElementById('modal-knock-confirm').classList.add('hidden');
            switchView('lobby');
        }

        async function leaveRoomToLobby(useKeepalive = false) {
            isLeavingVoluntarily = true;
            const activeCode = roomCode;
            const activeMode = gameMode;
            const uid = currentUser ? currentUser.uid : null;

            if (activeMode === 'mabar' && activeCode && isFirebaseReady && uid) {
                try {
                    const docRef = getRoomDocRef(activeCode);
                    await runTransaction(db, async (tx) => {
                    const snap = await tx.get(docRef);

                    if (snap.exists()) {
                        const data = snap.data();
                        const leavingIdx = (data.players || []).findIndex(p => p.id === uid);

                        const guestList = data.lobbyGuests || [];
                        const leavingGuest = guestList.find(p => p.id === uid);

                        if (leavingIdx === -1 && leavingGuest) {
                            // Tamu waiting room keluar: cukup hapus dari antrean
                            tx.update(docRef, {
                                lobbyGuests: guestList.filter(p => p.id !== uid),
                                updatedAt: Date.now()
                            });
                        } else if (leavingIdx !== -1) {
                            const leavingPlayer = data.players[leavingIdx];
                            const remainingPlayers = data.players.filter(p => p.id !== uid);
                            const humanPlayersLeft = remainingPlayers.filter(p => !p.isBot);
                            const humanGuests = guestList.filter(p => !p.isBot);

                            if (humanPlayersLeft.length === 0 && humanGuests.length === 0) {
                                // Tidak ada manusia tersisa (pemain maupun tamu): hapus room dari database
                                tx.delete(docRef);
                            } else if (humanPlayersLeft.length === 0) {
                                // Pemain habis tapi masih ada tamu: tamu jadi pemain dan room kembali ke waiting
                                tx.update(docRef, {
                                    players: guestList, rev: (data.rev || 0) + 1,
                                    lobbyGuests: [],
                                    waitingIds: [],
                                    hostId: humanGuests[0].id,
                                    status: 'waiting',
                                    deck: [],
                                    turnIndex: 0,
                                    lastEventNotice: `${leavingPlayer.name} keluar dari permainan.`,
                                    updatedAt: Date.now()
                                });
                            } else {
                                // Pindahkan hak Host jika yang keluar adalah Host
                                const nextHostId = (data.hostId === uid) ? humanPlayersLeft[0].id : data.hostId;
                                const noticeText = `${leavingPlayer.name} keluar dari permainan.`;

                                if (data.status === 'waiting') {
                                    tx.update(docRef, {
                                        players: remainingPlayers, rev: (data.rev || 0) + 1,
                                        hostId: nextHostId,
                                        waitingIds: (data.waitingIds || []).filter(id => id !== uid),
                                        lastEventNotice: noticeText,
                                        updatedAt: Date.now()
                                    });
                                } else {
                                    // Kembalikan kartu pemain yang keluar ke bagian bawah stok agar dek tetap utuh
                                    const returnedCards = [...(leavingPlayer.hand || []), ...(leavingPlayer.discardPile || [])];
                                    const updatedDeck = [...returnedCards, ...(data.deck || [])];

                                    // Hitung ulang turnIndex agar tidak nyangkut atau melompat aneh
                                    let nextTurnIdx = data.turnIndex || 0;
                                    let nextTurnPhase = data.turnPhase || 'draw';
                                    if (leavingIdx < nextTurnIdx) {
                                        nextTurnIdx = Math.max(0, nextTurnIdx - 1);
                                    } else if (leavingIdx === nextTurnIdx) {
                                        nextTurnIdx = nextTurnIdx % remainingPlayers.length;
                                        nextTurnPhase = 'draw';
                                    } else {
                                        nextTurnIdx = nextTurnIdx % remainingPlayers.length;
                                    }

                                    // Sesuaikan lastDiscarderIdx
                                    let nextLastDiscarder = data.lastDiscarderIdx ?? -1;
                                    if (nextLastDiscarder === leavingIdx) nextLastDiscarder = -1;
                                    else if (nextLastDiscarder > leavingIdx) nextLastDiscarder -= 1;

                                    // Jika tersisa hanya 1 pemain total di meja, otomatis akhiri game sebagai pemenang
                                    if (remainingPlayers.length < 2) {
                                        tx.update(docRef, {
                                            players: remainingPlayers, rev: (data.rev || 0) + 1,
                                            hostId: nextHostId,
                                        waitingIds: (data.waitingIds || []).filter(id => id !== uid),
                                            deck: updatedDeck,
                                            turnIndex: 0,
                                            lastDiscarderIdx: -1,
                                            status: 'finished',
                                            endReason: `${leavingPlayer.name} keluar. ${remainingPlayers[0].name} menang karena lawan mengundurkan diri!`,
                                            lastEventNotice: noticeText,
                                            updatedAt: Date.now()
                                        });
                                    } else {
                                        const turnLimitMs = remainingPlayers.length > 4 ? 20000 : 30000;
                                        tx.update(docRef, {
                                            players: remainingPlayers, rev: (data.rev || 0) + 1,
                                            hostId: nextHostId,
                                        waitingIds: (data.waitingIds || []).filter(id => id !== uid),
                                            deck: updatedDeck,
                                            turnIndex: nextTurnIdx,
                                            turnPhase: nextTurnPhase,
                                            lastDiscarderIdx: nextLastDiscarder,
                                            turnDeadline: Date.now() + turnLimitMs,
                                            lastEventNotice: noticeText,
                                            updatedAt: Date.now()
                                        });
                                    }
                                }
                            }
                        }
                    }
                    });
                } catch (err) {
                    console.warn("Gagal sinkronisasi keluar room:", err);
                }
            }

            if (!useKeepalive) {
                cleanupLocalStateToLobby();
            }
        }

        // Tangani jika pemain menutup tab/browser langsung saat sedang di dalam room mabar
        window.addEventListener('beforeunload', () => {
            if (gameMode === 'mabar' && roomCode && !isLeavingVoluntarily) {
                leaveRoomToLobby(true);
            }
        });

        // =========================================================
        // 10. ALUR GILIRAN, ARAH REVERSE/SKIP & HELPER STATE
        // =========================================================
        function getNextTurnIndex(fromIdx, step = 1) {
            const total = gameState.players.length;
            const dir = gameState.direction || 1;
            return (fromIdx + (dir * step) + total * 10) % total;
        }

        function getTurnDurationMs() {
            return (gameState && gameState.players.length > 4) ? 20000 : 30000;
        }

        // ---- Simpan langkah biasa secara optimistik (multiplayer) ----
        // Sebelumnya layar baru berubah setelah transaksi Firestore selesai (beberapa kali bolak-balik ke server) -> ambil/buang kartu terasa
        // delay. Sekarang langkah biasa (ambil stok, ambil buangan, buang kartu) langsung tampil, lalu disimpan di belakang layar.
        // Penyimpanan diantre satu per satu (rev harus berurutan). Kalau ditolak/gagal, keadaan meja diambil ulang dari server.
        // Matikan dengan OPTIMISTIC_SAVE = false untuk kembali ke perilaku lama.
        const OPTIMISTIC_SAVE = true;
        let saveChain = Promise.resolve();
        const optimisticDocs = new Map();   // rev -> dokumen yang sudah ditampilkan sebelum server mengonfirmasi
        function stableSig(v) {
            if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
            if (Array.isArray(v)) return '[' + v.map(stableSig).join(',') + ']';
            return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stableSig(v[k])).join(',') + '}';
        }
        function coreDoc(d) { const { emotes, throws, ...rest } = d; return rest; }
        async function resyncFromServer(ref) {
            optimisticDocs.clear();
            try {
                const snap = await getDoc(ref);
                if (!snap.exists() || isLeavingVoluntarily) return;
                const d = snap.data();
                lastRoomSig = JSON.stringify(coreDoc(d));
                gameState = d; gameStateRev = d.rev || 0;
                renderGameTable();
                handleBotAutomationIfHost();
            } catch (err) { console.warn('Gagal sinkron ulang:', err); }
        }
        async function saveOptimistic(ref, newState) {
            const baseRev = gameStateRev;
            const mine = { ...gameState, ...newState, rev: baseRev + 1, updatedAt: Date.now() };
            gameState = mine; gameStateRev = baseRev + 1;
            optimisticDocs.set(baseRev + 1, mine);
            renderGameTable();
            const run = async () => {
                try {
                    return await runTransaction(db, async (tx) => {
                        const snap = await tx.get(ref);
                        if (!snap.exists()) return false;
                        if ((snap.data().rev || 0) !== baseRev) return false;   // ada tulisan lain yang masuk lebih dulu
                        tx.update(ref, { ...newState, rev: baseRev + 1, updatedAt: mine.updatedAt });
                        return true;
                    });
                } catch (err) { console.warn('Gagal menyimpan giliran:', err); return 'error'; }
            };
            const result = saveChain.then(run);
            saveChain = result.catch(() => {});
            const r = await result;
            if (r === true) return true;
            pendingEvt = null;
            await resyncFromServer(ref);
            if (r === 'error') showToast('Gagal menyimpan, periksa koneksi lalu coba lagi.', 'error');
            else { console.warn('[sync] Tulisan basi ditolak (rev klien', baseRev, 'tertinggal dari server).'); showToast('Meja baru saja berubah, aksimu dibatalkan. Coba lagi.', 'info'); }
            return false;
        }

        async function saveGameStateUpdate(newState, opts = {}) {
            if (Object.keys(botPendingExtra).length) { newState = { ...botPendingExtra, ...newState }; botPendingExtra = {}; }
            if (newState.players) {   // stempel waktu "pertama mencapai 41" untuk penentu seri
                newState = { ...newState, players: newState.players.map(p => {
                    if (!p.hand || p.hand.length !== 4) return p;
                    const at = calculateRemi41Score(p.hand).score >= 41 ? (p.reached41At || Date.now()) : null;
                    return (p.reached41At || null) === at ? p : { ...p, reached41At: at };
                }) };
            }
            if (newState.players && gameState && gameState.status === 'playing' && !newState.status) {   // penjaga: tangan tidak boleh <4 / >5, non-giliran harus tepat 4
                const ti = newState.turnIndex !== undefined ? newState.turnIndex : gameState.turnIndex;
                const bad = newState.players.find((pl, i) => { const n = (pl.hand || []).length; return n < 4 || n > 5 || (i !== ti && n !== 4); });
                if (bad) {
                    console.error('[GUARD KARTU] Tulisan ditolak, tangan', bad.name, '=', (bad.hand || []).length, '\n', JSON.stringify((window.__handLog || []).slice(-6), null, 1));
                    pendingEvt = null;
                    showToast('Aksi dibatalkan: jumlah kartu tidak valid. Meja disinkronkan ulang.', 'error');
                    if (gameMode === 'mabar') resyncFromServer(getRoomDocRef(roomCode));
                    return false;
                }
            }
            if (pendingEvt && newState.players && gameState) {
                const a = pendingEvt.actorId, before = ((gameState.players.find(p => p.id === a) || {}).skills || []).length,
                      after = ((newState.players.find(p => p.id === a) || {}).skills || []).length;
                if (pendingEvt.type === 'use' ? after < before : after > before) { newState = { ...newState, lastEvent: pendingEvt }; pendingEvt = null; }
            }
            if (gameMode === 'mabar') {
                const ref = getRoomDocRef(roomCode);
                // Tulisan yang mengubah `players` selama permainan berjalan hanya diterima kalau klien ini memegang versi
                // terbaru dokumen. Tanpa ini, 2 aksi yang berdekatan (mis. timeout otomatis + aksi manual, atau modal skill
                // yang masih terbuka) saling menimpa tangan pemain: kartu hilang / dobel / jumlah kartu tidak 4.
                if (newState.players && gameState && gameState.status === 'playing') {
                    if (OPTIMISTIC_SAVE && opts.optimistic && !newState.status && !isLeavingVoluntarily) return saveOptimistic(ref, newState);
                    const baseRev = gameStateRev;
                    let accepted = false;
                    try {
                        accepted = await runTransaction(db, async (tx) => {
                            const snap = await tx.get(ref);
                            if (!snap.exists()) return false;
                            if ((snap.data().rev || 0) !== baseRev) return false;   // ada tulisan lain yang masuk lebih dulu
                            tx.update(ref, { ...newState, rev: baseRev + 1, updatedAt: Date.now() });
                            return true;
                        });
                    } catch (err) {
                        console.warn('Gagal menyimpan giliran:', err);
                        pendingEvt = null;
                        showToast('Gagal menyimpan, periksa koneksi lalu coba lagi.', 'error');
                        return false;
                    }
                    if (!accepted) {
                        pendingEvt = null;
                        console.warn('[sync] Tulisan basi ditolak (rev klien', baseRev, 'tertinggal dari server).');
                        showToast('Meja baru saja berubah, aksimu dibatalkan. Coba lagi.', 'info');
                        return false;
                    }
                    return true;
                }
                await updateDoc(ref, { ...newState, updatedAt: Date.now() });
                return true;
            } else {
                const prevDir = gameState.direction || 1;
                gameState = { ...gameState, ...newState };
                if (gameState.direction !== prevDir) {
                    triggerReverseFlashEffect();
                }
                renderGameTable();
                handleBotAutomationIfHost();
                return true;
            }
        }

        // =========================================================
        // 11. SISTEM GACHA KARTU SKILL (MODE BARBAR)
        // =========================================================
        function triggerBarbarGachaForCard(drawnCard, onComplete) {
            if (gameState.variant !== 'barbar') {
                onComplete();
                return;
            }
            const isRoyal = ['J', 'Q', 'K'].includes(drawnCard.rank);
            const isAce = drawnCard.rank === 'A';
            if (!isRoyal && !isAce) {
                onComplete();
                return;
            }

            playSound(isAce ? 'gacha_ace' : 'gacha_royal');
            isPausedForModal = true;
            stopTurnCountdown();

            const myPlayer = gameState.players.find(p => p.id === currentUser.uid);
            const currentSkills = myPlayer ? (myPlayer.skills || []) : [];

            const modal = document.getElementById('modal-gacha');
            const triggerLabel = document.getElementById('gacha-trigger-label');
            const titleEl = document.getElementById('gacha-title');
            const subEl = document.getElementById('gacha-subtitle');
            const cardsContainer = document.getElementById('gacha-cards-container');
            const fullWarning = document.getElementById('gacha-full-warning');

            fullWarning.classList.toggle('hidden', currentSkills.length < 2);

            let choices = [];
            if (isRoyal) {
                triggerLabel.textContent = `Kartu ${drawnCard.rank} Ditarik dari Stok!`;
                titleEl.textContent = 'Gacha Skill Common';
                subEl.textContent = 'Pilih 1 dari 3 kartu tertutup. Isinya baru terbuka setelah kamu memilih!';
                const commonPool = BARBAR_SKILLS.filter(s => s.rarity === 'common');
                choices = [...commonPool].sort(() => Math.random() - 0.5).slice(0, 3);
            } else {
                triggerLabel.textContent = `Kartu AS (${drawnCard.rank}) Ditarik dari Stok!`;
                titleEl.textContent = 'Gacha Skill Rare — Mythic!';
                subEl.textContent = 'Kartu As! Pilih 1 dari 3 kartu tertutup. Bisa Rare, Epic, Legendary, bahkan Mythic!';
                const highPool = BARBAR_SKILLS.filter(s => ['rare', 'epic', 'legendary'].includes(s.rarity));
                choices = [0, 1, 2].map(() => getSkillMeta(rollHighSkillId()));
            }

            // Perpanjang deadline agar timer pemain lain tidak habis selama reveal
            saveGameStateUpdate({ turnDeadline: Date.now() + getTurnDurationMs() + 20000 });

            const finishGacha = async (chosenSkillId) => {
                if (window.VFX) VFX.ambient(false);
                isPausedForModal = false;
                const upd = { turnDeadline: Date.now() + getTurnDurationMs() };
                if (chosenSkillId) {
                    let us = [...currentSkills, chosenSkillId];
                    if (us.length > 2) us = us.slice(us.length - 2);
                    upd.players = gameState.players.map(p => p.id === currentUser.uid ? { ...p, skills: us } : p);
                    pendingEvt = makeEvt('got', chosenSkillId, myPlayer);
                }
                await saveGameStateUpdate(upd);
                onComplete();
            };

            // Animasi gacha penuh dari prototype (vfx/gacha-proto.html), tampil transparan di atas meja
            setTimeout(() => {   // tunggu animasi ambil kartu selesai
                const playing = () => gameState && gameState.status === 'playing';
                if (!playing()) return;
                const dock = ['my-skill-slots', 'my-skill-dock-mobile'].map(id => document.getElementById(id)).find(e => e && e.getBoundingClientRect().width > 0);
                const slotEl = dock && (dock.children[Math.min(currentSkills.length, 1)] || dock);
                const frame = document.createElement('iframe');
                frame.id = 'gacha-frame';
                frame.setAttribute('allowtransparency', 'true');
                frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100;background:transparent;visibility:hidden;';   // disembunyikan sampai efek siap: mencegah kilatan layar polos saat halaman efek masih dimuat
                const watch = setInterval(() => { if (!playing()) close(); }, 500);
                const close = () => { clearInterval(watch); frame.remove(); };
                let finished = false;
                frame.onload = () => { try { frame.contentWindow.startGacha({
                    rank: drawnCard.rank, isAce, audio: soundEnabled, owned: currentSkills.length,
                    slot: slotEl && (slotEl.querySelector('.pskill-card') || slotEl.firstElementChild || slotEl).getBoundingClientRect(),
                    skills: choices.map(k => ({ id: k.id, name: k.name, rarity: k.rarity, iconId: k.iconId, desc: k.shortDesc || '', art: `../assets/skills/${k.id}.webp`, label: k.rarityLabel })),
                    symbols: choices.map(k => (document.getElementById(k.iconId) || {}).outerHTML || '').join(''),
                    done: async id => {
                        if (finished) return; finished = true;
                        if (id === null) close(); else setTimeout(close, 1400);   // biarkan efek mendarat selesai
                        if (playing()) await finishGacha(id);
                    }
                }); setTimeout(() => { frame.style.visibility = 'visible'; }, 120); } catch (e) {   // library gagal dimuat (offline): skill tetap diberikan agar game tidak macet
                    console.warn('gacha fx', e); close(); finishGacha(choices[0].id);
                } };
                frame.src = 'vfx/gacha-proto.html';
                document.body.appendChild(frame);
            }, 750);
        }

        // =========================================================
        // 12. AKSI AMBIL STOK, AMBIL BUANGAN, BUANG KARTU & SKOR 41
        // =========================================================
        async function handleDrawFromDeck() {
            if (!gameState || gameState.status !== 'playing' || isPausedForModal) return;
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer || activePlayer.id !== currentUser.uid || gameState.turnPhase !== 'draw') return;
            if (gameState.deck.length === 0) return;

            playSound('draw');
            const newDeck = [...gameState.deck];
            const drawnCard = newDeck.pop();

            const newPlayers = gameState.players.map((p, idx) =>
                idx === gameState.turnIndex ? { ...p, hand: [...p.hand, drawnCard] } : p
            );
            selectedCardIndex = null;

            const saved = await saveGameStateUpdate({
                deck: newDeck,
                players: newPlayers,
                turnPhase: 'discard',
                turnDeadline: Date.now() + getTurnDurationMs()
            }, { optimistic: true });
            if (saved === false) return;   // tulisan ditolak: kartu tidak benar-benar terambil, jangan buka gacha

            triggerBarbarGachaForCard(drawnCard, () => {});
        }

        function getAvailableTakeableDiscard() {
            if (!gameState || gameState.status !== 'playing') return null;
            const cPile = gameState.centralDiscard || [];
            if (cPile.length === 0) return null;
            // Satu tumpukan buangan untuk semua mode; buangan sendiri yang baru dibuang tidak boleh diambil lagi
            if (gameState.lastDiscarderIdx !== undefined && gameState.lastDiscarderIdx === gameState.turnIndex) return null;
            return { source: 'central', card: cPile[cPile.length - 1], count: cPile.length };
        }

        async function handleDrawFromPreviousDiscard() {
            if (!gameState || gameState.status !== 'playing' || isPausedForModal) return;
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer || activePlayer.id !== currentUser.uid || gameState.turnPhase !== 'draw') return;

            const takeable = getAvailableTakeableDiscard();
            if (!takeable) return;

            playSound('take_discard');
            let newPlayers = [...gameState.players];
            let newCentral = [...(gameState.centralDiscard || [])];

            const takenCard = newCentral.pop();
            newPlayers = newPlayers.map((p, idx) =>
                idx === gameState.turnIndex ? { ...p, hand: [...p.hand, takenCard] } : p
            );

            selectedCardIndex = null;
            await saveGameStateUpdate({
                players: newPlayers,
                centralDiscard: newCentral,
                turnPhase: 'discard',
                turnDeadline: Date.now() + getTurnDurationMs()
            }, { optimistic: true });
        }

        async function handleDiscardCard() {
            if (!gameState || gameState.status !== 'playing' || isPausedForModal) return;
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer || activePlayer.id !== currentUser.uid || gameState.turnPhase !== 'discard') return;
            if (activePlayer.hand.length <= 4) return;   // sudah membuang
            if (selectedCardIndex === null || selectedCardIndex < 0 || selectedCardIndex >= activePlayer.hand.length) {
                showToast("Pilih 1 kartu dari tanganmu terlebih dahulu!", "info");
                return;
            }

            playSound('discard');
            const discardedCard = activePlayer.hand[selectedCardIndex];
            const remainingHand = activePlayer.hand.filter((_, idx) => idx !== selectedCardIndex);
            const myUpdatedDiscard = activePlayer.discardPile || [];
            const newCentral = [...(gameState.centralDiscard || []), discardedCard];

            const nextShield = Math.max(0, (activePlayer.shieldTurns || 0) - 1);

            const newPlayers = gameState.players.map((p, idx) => {
                if (idx === gameState.turnIndex) {
                    return {
                        ...p,
                        hand: remainingHand,
                        discardPile: myUpdatedDiscard,
                        shieldTurns: nextShield
                    };
                }
                return p;
            });

            selectedCardIndex = null;
            const eval4 = calculateRemi41Score(remainingHand);

            if (eval4.score >= 41 && !hasDeclined41PromptThisHand) {
                await saveGameStateUpdate({
                    players: newPlayers,
                    centralDiscard: newCentral,
                    lastDiscarderIdx: gameState.turnIndex,
                    turnDeadline: Date.now() + getTurnDurationMs() + 60000
                });
                prompt41FinishOrContinue(remainingHand, newPlayers, newCentral);
                return;
            }

            await advanceTurnAfterDiscard(newPlayers, newCentral, gameState.turnIndex);
        }

        async function advanceTurnAfterDiscard(playersArr, centralArr, discarderIdx) {
            if (gameState.deck.length === 0) {
                await saveGameStateUpdate({
                    players: playersArr,
                    centralDiscard: centralArr,
                    status: 'finished',
                    endReason: 'Stok kartu di tengah telah habis! Semua pemain membuka 4 kartu.'
                });
                return;
            }

            const step = gameState.pendingSkip ? 2 : 1;
            const nextTurnIndex = getNextTurnIndex(discarderIdx, step);
            await saveGameStateUpdate({
                players: playersArr,
                centralDiscard: centralArr,
                lastDiscarderIdx: discarderIdx,
                turnIndex: nextTurnIndex,
                pendingSkip: false,
                turnCount: (gameState.turnCount || 1) + 1,
                turnPhase: 'draw',
                turnDeadline: Date.now() + getTurnDurationMs()
            }, { optimistic: true });
        }

        function prompt41FinishOrContinue(remainingHand, playersArr, centralArr) {
            isPausedForModal = true;
            stopTurnCountdown();
            playSound('reach41');

            const modal = document.getElementById('modal-41-choice');
            const desc = document.getElementById('choice-41-desc');
            const is2Deck = (gameState.deckCount || 1) === 2;
            desc.innerHTML = is2Deck
                ? `Kamu sudah mencapai skor <strong>41</strong>! Selesaikan sekarang untuk menang pasti, atau tetap lanjut mengejar skor maksimal <strong>44 (Super Patji)</strong> + <strong>15 Bonus Nyali</strong>!`
                : `Kamu sudah mencapai skor <strong>41</strong>! Selesaikan permainan sekarang untuk mengunci kemenangan, atau lanjut bermain demi <strong>+15 Bonus Nyali</strong>.`;

            modal.classList.remove('hidden');
            lucide.createIcons();

            document.getElementById('btn-41-finish-now').onclick = async () => {
                modal.classList.add('hidden');
                isPausedForModal = false;
                const me = playersArr.find(p => p.id === currentUser.uid);
                await saveGameStateUpdate({
                    players: playersArr,
                    centralDiscard: centralArr,
                    status: 'finished',
                    winnerId: me.id,
                    endReason: `${me.name} mencapai skor 41 dan memilih menyelesaikan permainan!`
                });
            };

            document.getElementById('btn-41-continue').onclick = async () => {
                modal.classList.add('hidden');
                isPausedForModal = false;
                hasDeclined41PromptThisHand = true;
                const boostedPlayers = playersArr.map(p =>
                    p.id === currentUser.uid ? { ...p, riskBonus: true } : p
                );
                showToast("Mode Tantangan Aktif! Bertahanlah dengan skor 41+ untuk +15 Bonus Nyali!", "barbar");
                await advanceTurnAfterDiscard(boostedPlayers, centralArr, gameState.turnIndex);
            };
        }

        async function handleClaim41() {
            if (!gameState || gameState.status !== 'playing') return;
            const myPlayer = gameState.players.find(p => p.id === currentUser.uid);
            if (!myPlayer || myPlayer.hand.length !== 4) return;
            const evalScore = calculateRemi41Score(myPlayer.hand);
            if (evalScore.score < 41) {
                showToast("Skormu turun di bawah 41! Belum bisa menutup kemenangan.", "error");
                return;
            }
            playSound('knock');
            await saveGameStateUpdate({
                status: 'finished',
                winnerId: myPlayer.id,
                endReason: `${myPlayer.name} mengunci kemenangan dengan skor ${evalScore.score}!`
            });
        }

        // =========================================================
        // 13. FITUR CASUAL: HENTIKAN PERMAINAN
        // =========================================================
        function openKnockConfirmModal() {
            if (!gameState || gameState.status !== 'playing') return;
            if (gameState.players[gameState.turnIndex]?.id !== currentUser.uid) return;
            if ((gameState.turnCount || 1) <= gameState.players.length) {
                showToast("Tutup meja baru bisa digunakan setelah 1 putaran penuh!", "info");
                return;
            }
            const meK = gameState.players.find(p => p.id === currentUser.uid);
            if (meK && meK.hand.length > 4) {
                showToast("Buang 1 kartu dulu! Meja baru bisa ditutup saat kartu di tangan tinggal 4.", "error");
                return;
            }
            document.getElementById('modal-knock-confirm').classList.remove('hidden');
            lucide.createIcons();
        }

        async function executeCasualKnockStop() {
            document.getElementById('modal-knock-confirm').classList.add('hidden');
            if (!gameState || gameState.status !== 'playing') return;
            if (gameState.players[gameState.turnIndex]?.id !== currentUser.uid) return;

            const me = gameState.players.find(p => p.id === currentUser.uid);
            if (me.hand.length > 4) {   // pengaman: tetap 5 kartu -> wajib buang dulu
                showToast("Buang 1 kartu dulu sebelum menutup meja!", "error");
                return;
            }
            const myEval = calculateRemi41Score(me.hand.slice(0, 4));
            const reached41 = myEval.score >= 41;

            if (reached41) {
                playSound('knock');
                await saveGameStateUpdate({
                    status: 'finished',
                    knockedOutId: null,
                    knockPenaltyId: null,
                    winnerId: me.id,   // 41 duluan = pasti menang
                    endReason: `${me.name} menghentikan permainan dengan skor sempurna ${myEval.score}!`
                });
            } else {
                playSound('knock');
                await saveGameStateUpdate({
                    status: 'finished',
                    knockedOutId: null,
                    knockPenaltyId: me.id,
                    winnerId: null,   // tanpa 41: pemenang = skor tertinggi di papan skor
                    endReason: `${me.name} menutup meja di skor ${myEval.score} (belum 41): penalti -10. Pemenang ditentukan dari skor tertinggi!`
                });
            }
        }

        // =========================================================
        // 14. EKSEKUSI 7 SKILL BARBAR
        // =========================================================
        function consumeMySkill(playersList, playerId, skillIndex) {
            return playersList.map(p => {
                if (p.id === playerId) {
                    const nextSkills = [...(p.skills || [])];
                    nextSkills.splice(skillIndex, 1);
                    return { ...p, skills: nextSkills };
                }
                return p;
            });
        }

        // =========================================================
        // 14b. SKILL BARU: IMPOSTOR, PESULAP, DEWA, KEJUJURAN
        // =========================================================
        function bestHandScore(hand) {   // tangan 5 kartu -> skor terbaik setelah membuang 1 kartu
            if (hand.length > 4) return Math.max(...hand.map((_, i) => calculateRemi41Score(hand.filter((__, k) => k !== i)).score));
            return calculateRemi41Score(hand).score;
        }
        // Impostor: pasangan tukar yang paling menaikkan skor pemakai (seri: lawan paling rugi, lalu kartu serahan paling lemah)
        function pickImpostorDeal(myHand, theirHand) {
            let best = null;
            myHand.forEach((give, i) => theirHand.forEach((take, j) => {
                const my = bestHandScore(myHand.map((c, k) => k === i ? take : c));
                const their = bestHandScore(theirHand.map((c, k) => k === j ? give : c));
                const weak = RANK_STRENGTH[give.rank] || 0;
                if (!best || my > best.my || (my === best.my && (their < best.their || (their === best.their && weak < best.weak)))) best = { give, take, my, their, weak };
            }));
            return best;
        }
        function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
        let wizSeq = 0;
        function wizardHand(hand, suit) {   // semua kartu jadi 1 jenis; kartu yang berubah dapat id unik baru
            return hand.map((c, i) => c.suit === suit ? c : { ...c, suit, id: `${c.rank}${suit}_w${Date.now().toString(36)}${wizSeq++}${i}` });
        }
        function godSplit(playersList, actorId) {
            const actor = playersList.find(p => p.id === actorId);
            const others = playersList.filter(p => p.id !== actorId);
            return { actor, targets: others.filter(p => !((p.shieldTurns || 0) > 0)), protectedIds: others.filter(p => (p.shieldTurns || 0) > 0).map(p => p.id) };
        }
        // Dewa: actor memilih 4 kartu dari semua kartu; sisanya dikocok & dibagi ke pemain lain (jumlah kartu tiap pemain tetap)
        function buildGodResult(playersList, actorId, chosenIds, skillIndex) {
            const { actor, targets, protectedIds } = godSplit(playersList, actorId);
            if (!actor || (actor.skills || [])[skillIndex] !== 'god' || !targets.length) return null;
            const pool = [...actor.hand, ...targets.flatMap(p => p.hand)];
            const chosen = chosenIds.map(id => pool.find(c => c.id === id));
            if (chosenIds.length !== 4 || new Set(chosenIds).size !== 4 || chosen.some(c => !c)) return null;
            const left = shuffleArr(pool.filter(c => !chosenIds.includes(c.id)));
            if (left.length !== targets.reduce((a, p) => a + p.hand.length, 0)) return null;
            return consumeMySkill(playersList, actorId, skillIndex).map(p => {
                if (p.id === actorId) return { ...p, hand: chosen };
                if (protectedIds.includes(p.id)) return { ...p, shieldTurns: 0 };   // sama seperti Iblis: perisai terpakai
                return { ...p, hand: left.splice(0, p.hand.length) };
            });
        }
        function bestGodPick(pool) {   // untuk bot: kombinasi 4 kartu dengan skor tertinggi
            let best = null;
            for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) for (let c = b + 1; c < pool.length; c++) for (let d = c + 1; d < pool.length; d++) {
                const sc = calculateRemi41Score([pool[a], pool[b], pool[c], pool[d]]).score;
                if (!best || sc > best.sc) best = { sc, ids: [pool[a].id, pool[b].id, pool[c].id, pool[d].id] };
            }
            return best;
        }
        let botPendingExtra = {};   // field tambahan dari aksi bot (mis. Kejujuran) yang ikut tersimpan di penyimpanan berikutnya

        function skillModalShell(title, desc) {
            isPausedForModal = true; stopTurnCountdown();
            playSound('arm');
            const modal = document.getElementById('modal-skill-action');
            document.getElementById('skill-action-title').textContent = title;
            document.getElementById('skill-action-desc').textContent = desc;
            const bodyEl = document.getElementById('skill-action-body'), footerEl = document.getElementById('skill-action-footer');
            footerEl.innerHTML = '';
            saveGameStateUpdate({ turnDeadline: Date.now() + getTurnDurationMs() + 60000 });
            const closeModal = () => { modal.classList.add('hidden'); isPausedForModal = false; saveGameStateUpdate({ turnDeadline: Date.now() + getTurnDurationMs() }); syncTurnCountdown(); };
            document.getElementById('btn-close-skill-action').onclick = () => { playSound('cancel'); pendingEvt = null; closeModal(); };
            return { modal, bodyEl, footerEl, closeModal };
        }
        function cancelSkillModal(ui, msg) { pendingEvt = null; ui.closeModal(); showToast(msg || 'Giliran/kartu sudah berubah, skill dibatalkan.', 'info'); }

        function openWizardModal(skillIndex) {
            const ui = skillModalShell('Skill: Pesulap', 'Pilih 1 jenis kartu. Semua kartu di tanganmu akan berubah menjadi jenis itu!');
            const me = gameState.players.find(p => p.id === currentUser.uid);
            const sample = wizardHand(me.hand, 'S'), score = bestHandScore(sample.map(c => ({ ...c, suit: 'S' })));
            ui.bodyEl.innerHTML = `
                <div class="flex items-center justify-center gap-2 py-2 bg-slate-950/70 rounded-2xl border border-slate-800">${me.hand.map(c => renderCardHTML(c, { size: 'small' })).join('')}</div>
                <p class="text-center text-xs text-slate-300">Skor terbaikmu setelah berubah: <b class="text-amber-300 text-base">${score}</b>${score >= 41 ? ' <b class="text-emerald-300">— SKOR 41!</b>' : ''}</p>
                <span class="block text-xs font-bold text-slate-300">Pilih jenis kartu:</span>
                <div class="grid grid-cols-4 gap-2">${SUITS.map(su => `
                    <button type="button" data-wiz-suit="${su.id}" class="py-3 rounded-xl bg-slate-800 hover:bg-fuchsia-900/60 border border-slate-600 hover:border-fuchsia-400 transition flex flex-col items-center">
                        <span class="text-3xl leading-none ${su.id === 'H' || su.id === 'D' ? 'text-rose-400' : 'text-slate-100'}">${su.symbol}</span>
                        <span class="text-[10px] font-bold text-slate-300 mt-1">${su.name}</span>
                    </button>`).join('')}</div>`;
            ui.bodyEl.querySelectorAll('[data-wiz-suit]').forEach(btn => btn.onclick = async () => {
                const suit = btn.getAttribute('data-wiz-suit');
                const act = gameState.players[gameState.turnIndex], meNow = gameState.players.find(p => p.id === currentUser.uid);
                if (gameState.status !== 'playing' || !act || act.id !== currentUser.uid || !meNow || (meNow.skills || [])[skillIndex] !== 'wizard') return cancelSkillModal(ui);
                const newHand = wizardHand(meNow.hand, suit);
                const players = consumeMySkill(gameState.players, meNow.id, skillIndex).map(p => p.id === meNow.id ? { ...p, hand: newHand } : p);
                const sc = bestHandScore(newHand), su = SUITS.find(x => x.id === suit);
                ui.modal.classList.add('hidden'); isPausedForModal = false;
                await saveGameStateUpdate({ players, turnDeadline: Date.now() + getTurnDurationMs() });
            });
            ui.modal.classList.remove('hidden');
        }

        function openGodModal(skillIndex) {
            if (gameState.turnPhase !== 'draw') { pendingEvt = null; showToast('Dewa hanya bisa dipakai di fase Ambil Kartu (sebelum menarik kartu).', 'info'); return; }
            const split0 = godSplit(gameState.players, currentUser.uid);
            if (!split0.targets.length) { pendingEvt = null; showToast('Semua lawan sedang Berlindung — Dewa tidak bisa dipakai!', 'info'); return; }
            const ui = skillModalShell('Skill: Dewa', 'Pilih 4 kartu terbaik dari semua kartu di meja. Sisanya dibagi acak ke pemain lain.');
            const picked = [];
            const render = () => {
                const { actor, targets } = godSplit(gameState.players, currentUser.uid);
                ui.bodyEl.innerHTML = [actor, ...targets].map(pl => `
                    <div>
                        <span class="text-[11px] font-bold ${pl.id === currentUser.uid ? 'text-amber-300' : 'text-fuchsia-300'} block mb-1">${pl.id === currentUser.uid ? 'Kartumu' : 'Kartu ' + escapeHTML(pl.name)}</span>
                        <div class="flex items-center justify-center gap-1.5 flex-wrap bg-slate-950/70 p-2 rounded-xl border border-fuchsia-500/25">
                            ${pl.hand.map(c => `<div data-god-card="${escapeHTML(c.id)}" class="cursor-pointer rounded-lg transition ${picked.includes(c.id) ? 'ring-4 ring-fuchsia-400 -translate-y-1.5' : 'opacity-90 hover:opacity-100'}">${renderCardHTML(c, { size: 'small' })}</div>`).join('')}
                        </div>
                    </div>`).join('');
                ui.footerEl.innerHTML = `<button type="button" id="btn-confirm-god" ${picked.length !== 4 ? 'disabled' : ''} class="w-full py-2.5 bg-fuchsia-600 hover:bg-fuchsia-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl text-xs transition">Ambil 4 Kartu Terpilih (${picked.length}/4)</button>`;
                ui.bodyEl.querySelectorAll('[data-god-card]').forEach(el => el.onclick = () => {
                    const id = el.getAttribute('data-god-card'), i = picked.indexOf(id);
                    if (i >= 0) picked.splice(i, 1); else if (picked.length < 4) picked.push(id);
                    render();
                });
                const cb = document.getElementById('btn-confirm-god');
                if (cb) cb.onclick = async () => {
                    const act = gameState.players[gameState.turnIndex];
                    if (gameState.status !== 'playing' || !act || act.id !== currentUser.uid || gameState.turnPhase !== 'draw') return cancelSkillModal(ui);
                    const players = buildGodResult(gameState.players, currentUser.uid, picked, skillIndex);
                    if (!players) return cancelSkillModal(ui);
                    const shielded = godSplit(gameState.players, currentUser.uid).protectedIds;
                    if (pendingEvt && shielded.length) pendingEvt.shieldedIds = shielded;
                    ui.modal.classList.add('hidden'); isPausedForModal = false;
                    await saveGameStateUpdate({ players, turnDeadline: Date.now() + getTurnDurationMs() });
                };
            };
            render(); ui.modal.classList.remove('hidden');
        }

        async function useBarbarSkill(skillIndex) {
            if (!gameState || gameState.variant !== 'barbar' || gameState.status !== 'playing' || isPausedForModal) return;
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer || activePlayer.id !== currentUser.uid) {
                showToast("Skill hanya bisa dipakai saat giliranmu!", "info");
                return;
            }
            const myPlayer = activePlayer;
            const skillId = (myPlayer.skills || [])[skillIndex];
            if (!skillId) return;

            const skillMeta = getSkillMeta(skillId);
            pendingEvt = makeEvt('use', skillId, myPlayer);

            // 1. BERLINDUNG
            if (skillId === 'shield') {
                let updatedPlayers = consumeMySkill(gameState.players, myPlayer.id, skillIndex);
                updatedPlayers = updatedPlayers.map(p =>
                    p.id === myPlayer.id ? { ...p, shieldTurns: SHIELD_DURATION } : p
                );
                await saveGameStateUpdate({ players: updatedPlayers });
                return;
            }

            // 3. SKIP
            if (skillId === 'skip') {
                const skippedIdx = getNextTurnIndex(gameState.turnIndex, 1);
                const skippedPlayer = gameState.players[skippedIdx];
                if (pendingEvt) { pendingEvt.targetName = skippedPlayer.name; pendingEvt.targetId = skippedPlayer.id; }
                const updatedPlayers = consumeMySkill(gameState.players, myPlayer.id, skillIndex);

                // Skip hanya menandai giliran lawan berikutnya dilewati (pendingSkip).
                // Kartu TIDAK dibuang otomatis: pemain tetap memilih sendiri kartu yang dibuang,
                // lalu advanceTurnAfterDiscard melompati 1 pemain karena pendingSkip = true.
                await saveGameStateUpdate({ players: updatedPlayers, pendingSkip: true });
                return;
            }

            // 4. REVERSE
            if (skillId === 'reverse') {
                const newDir = (gameState.direction || 1) * -1;
                const updatedPlayers = consumeMySkill(gameState.players, myPlayer.id, skillIndex);
                await saveGameStateUpdate({ players: updatedPlayers, direction: newDir });
                return;
            }

            // 7. IBLIS
            if (skillId === 'devil') {
                let updatedPlayers = consumeMySkill(gameState.players, myPlayer.id, skillIndex);
                const pool = [];
                const protectedIds = new Set();

                updatedPlayers.forEach(p => {
                    if (p.id === myPlayer.id) return;           // pemakai Iblis tidak ikut diacak
                    if ((p.shieldTurns || 0) > 0) {
                        protectedIds.add(p.id);
                    } else {
                        pool.push(...p.hand);
                    }
                });

                for (let i = pool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }

                updatedPlayers = updatedPlayers.map(p => {
                    if (p.id === myPlayer.id) return p;         // kartu pemakai tetap
                    if (protectedIds.has(p.id)) {
                        return { ...p, shieldTurns: 0 };
                    }
                    const count = p.hand.length;
                    return { ...p, hand: pool.splice(0, count) };
                });

                if (pendingEvt && protectedIds.size) pendingEvt.shieldedIds = [...protectedIds];
                await saveGameStateUpdate({ players: updatedPlayers });
                return;
            }

            // 8. KEJUJURAN
            if (skillId === 'honesty') {
                const updatedPlayers = consumeMySkill(gameState.players, myPlayer.id, skillIndex);
                await saveGameStateUpdate({ players: updatedPlayers, honestyUntil: (gameState.turnCount || 1) + HONESTY_TURNS });
                return;
            }
            // 9. PESULAP
            if (skillId === 'wizard') { openWizardModal(skillIndex); return; }
            // 10. DEWA
            if (skillId === 'god') { openGodModal(skillIndex); return; }

            // 11. PEMULUNG
            if (skillId === 'scavenger') { openScavengerModal(skillIndex); return; }
            // 13. CERMIN sudah aktif: tidak bisa diaktifkan dua kali
            if (skillId === 'mirror' && myPlayer.mirrorTargetId) { pendingEvt = null; return; }

            openTargetSelectionModal(skillMeta, skillIndex);   // Peek, Impostor, Pencuri, Tukar Kursi, Cermin
        }

        // ---- CERMIN: kalau korban punya Cermin aktif, serangan dialihkan ke pemain pilihan pemiliknya ----
        // Mengembalikan null kalau tidak ada pantulan; target pantulan yang sudah keluar = Cermin tidak terpakai.
        function applyMirror(playersList, victimId) {
            const victim = playersList.find(p => p.id === victimId);
            if (!victim || !victim.mirrorTargetId || !(victim.skills || []).includes('mirror')) return null;
            const newTarget = playersList.find(p => p.id === victim.mirrorTargetId);
            if (!newTarget) return null;
            const players = playersList.map(p => {
                if (p.id !== victimId) return p;
                const sk = [...(p.skills || [])];
                sk.splice(sk.indexOf('mirror'), 1);
                return { ...p, skills: sk, mirrorTargetId: null };
            });
            return { players, target: players.find(p => p.id === newTarget.id), victimName: victim.name };
        }

        function showMirrorAnnounce(text) {
            const d = document.createElement('div');
            d.textContent = text;
            d.style.cssText = 'position:fixed;left:50%;top:17%;transform:translate(-50%,-10px) scale(.92);z-index:98;pointer-events:none;padding:9px 16px;border-radius:14px;font:800 13px/1.3 system-ui,sans-serif;color:#fff;text-align:center;max-width:88vw;background:linear-gradient(135deg,rgba(124,58,237,.95),rgba(190,24,93,.95));border:2px solid #fecaca;box-shadow:0 0 22px rgba(239,68,68,.65);opacity:0;transition:all .35s ease;';
            document.body.appendChild(d);
            requestAnimationFrame(() => { d.style.opacity = '1'; d.style.transform = 'translate(-50%,0) scale(1)'; });
            setTimeout(() => { d.style.opacity = '0'; d.style.transform = 'translate(-50%,-8px) scale(.96)'; setTimeout(() => d.remove(), 400); }, 2800);
        }

        // ---- PEMULUNG: ambil 1 kartu mana saja dari tumpukan buangan (pengganti ambil kartu, fase Ambil Kartu) ----
        function openScavengerModal(skillIndex) {
            const cancel = msg => { pendingEvt = null; showToast(msg, 'error'); };
            if (!gameState || gameState.turnPhase !== 'draw') { cancel('Pemulung hanya bisa dipakai di fase Ambil Kartu.'); return; }
            const pile = gameState.centralDiscard || [];
            const ownTop = gameState.lastDiscarderIdx !== undefined && gameState.lastDiscarderIdx === gameState.turnIndex;
            const options = pile.map((c, i) => ({ c, i })).filter(o => !(ownTop && o.i === pile.length - 1));   // buangan sendiri yang paling baru tidak boleh diambil lagi
            if (!options.length) { cancel('Tumpukan buangan masih kosong.'); return; }

            isPausedForModal = true;
            stopTurnCountdown();
            const modal = document.getElementById('modal-skill-action');
            const titleEl = document.getElementById('skill-action-title');
            const descEl = document.getElementById('skill-action-desc');
            const bodyEl = document.getElementById('skill-action-body');
            const footerEl = document.getElementById('skill-action-footer');
            playSound('arm');
            titleEl.textContent = 'Skill: Pemulung';
            descEl.textContent = 'Pilih 1 kartu dari tumpukan buangan. Kartu itu langsung masuk ke tanganmu, tanpa ambil dari stok.';
            const freshDeadline = () => ({ turnDeadline: Date.now() + getTurnDurationMs() });
            saveGameStateUpdate({ turnDeadline: Date.now() + getTurnDurationMs() + 60000 });
            const key = c => c.id || `${c.rank}|${c.suit}|${c.deckIdx ?? c.d ?? ''}`;
            let picked = null;

            const closeModal = () => {
                modal.classList.add('hidden');
                isPausedForModal = false;
                pendingEvt = null;
                saveGameStateUpdate(freshDeadline());
                syncTurnCountdown();
            };
            const confirmScavenge = async () => {
                const fresh = gameState;
                const act = fresh && fresh.players[fresh.turnIndex];
                const curPile = (fresh && fresh.centralDiscard) || [];
                const card = picked !== null ? curPile[picked] : null;
                const chosen = options.find(o => o.i === picked);
                const meNow = fresh && fresh.players.find(p => p.id === currentUser.uid);
                const ok = card && chosen && key(card) === key(chosen.c) && act && act.id === currentUser.uid &&
                    fresh.turnPhase === 'draw' && meNow && (meNow.skills || [])[skillIndex] === 'scavenger';
                if (!ok) {
                    modal.classList.add('hidden'); isPausedForModal = false; pendingEvt = null;
                    showToast('Giliran/kartu sudah berubah, skill dibatalkan.', 'error');
                    saveGameStateUpdate(freshDeadline());
                    return;
                }
                const newPile = curPile.filter((_, i) => i !== picked);
                const updated = consumeMySkill(fresh.players, currentUser.uid, skillIndex)
                    .map(p => p.id === currentUser.uid ? { ...p, hand: [...p.hand, card] } : p);
                modal.classList.add('hidden');
                isPausedForModal = false;
                playSound('take_discard');
                selectedCardIndex = null;
                await saveGameStateUpdate({ players: updated, centralDiscard: newPile, turnPhase: 'discard', turnDeadline: Date.now() + getTurnDurationMs() });
            };
            const render = () => {
                bodyEl.innerHTML = `
                    <span class="block text-xs font-bold text-slate-300">Tumpukan buangan (${options.length} kartu, yang terbaru di kanan):</span>
                    <div class="flex flex-wrap items-center justify-center gap-2 max-h-[46vh] overflow-y-auto p-2 bg-slate-950/70 rounded-xl border border-sky-500/30">
                        ${options.map(o => `
                            <div data-pile-idx="${o.i}" class="cursor-pointer rounded-lg transition ${picked === o.i ? 'ring-4 ring-sky-400 -translate-y-1.5' : 'opacity-90 hover:opacity-100'}">
                                ${renderCardHTML(o.c, { size: 'small' })}
                            </div>`).join('')}
                    </div>`;
                footerEl.innerHTML = `<button type="button" id="btn-confirm-scavenge" ${picked === null ? 'disabled' : ''} class="px-5 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold rounded-xl text-xs">Ambil Kartu Ini</button>`;
                bodyEl.querySelectorAll('[data-pile-idx]').forEach(el => { el.onclick = () => { picked = parseInt(el.getAttribute('data-pile-idx'), 10); render(); }; });
                document.getElementById('btn-confirm-scavenge').onclick = confirmScavenge;
            };
            document.getElementById('btn-close-skill-action').onclick = () => { playSound('cancel'); closeModal(); };
            modal.classList.remove('hidden');
            render();
        }

        // Tukar kartu aman: cari kartu lewat id (bukan indeks lama) & batalkan jika giliran/tangan sudah berubah
        function buildSafeCardSwap(skillId, skillIndex, targetId, myCard, theirCard, plist) {
            if (!gameState || gameState.status !== 'playing') return null;
            const base = plist || gameState.players;
            const act = gameState.players[gameState.turnIndex];
            if (!act || act.id !== currentUser.uid) return null;
            const key = c => c.id || `${c.rank}|${c.suit}|${c.deckIdx ?? c.d ?? ''}`;
            const meNow = base.find(p => p.id === currentUser.uid);
            const tNow = base.find(p => p.id === targetId);
            if (!meNow || !tNow || meNow.id === tNow.id || (meNow.skills || [])[skillIndex] !== skillId) return null;
            const mi = meNow.hand.findIndex(c => key(c) === key(myCard));
            const ti = tNow.hand.findIndex(c => key(c) === key(theirCard));
            if (mi < 0 || ti < 0) return null;
            return consumeMySkill(base, currentUser.uid, skillIndex).map(p => {
                if (p.id === meNow.id) return { ...p, hand: p.hand.map((c, i) => i === mi ? theirCard : c) };
                if (p.id === tNow.id) return { ...p, hand: p.hand.map((c, i) => i === ti ? myCard : c) };
                return p;
            });
        }

        function openTargetSelectionModal(skillMeta, skillIndex) {
            const neutralSkill = skillMeta.id === 'seatswap' || skillMeta.id === 'mirror';   // bukan serangan: Berlindung tidak relevan
            isPausedForModal = true;
            stopTurnCountdown();

            const modal = document.getElementById('modal-skill-action');
            const titleEl = document.getElementById('skill-action-title');
            const descEl = document.getElementById('skill-action-desc');
            const bodyEl = document.getElementById('skill-action-body');
            const footerEl = document.getElementById('skill-action-footer');

            playSound('arm');
            titleEl.textContent = `Skill: ${skillMeta.name}`;
            descEl.textContent = skillMeta.shortDesc;
            const freshDeadline = () => ({ turnDeadline: Date.now() + getTurnDurationMs() });
            saveGameStateUpdate({ turnDeadline: Date.now() + getTurnDurationMs() + 60000 });

            const opponents = gameState.players.filter(p => p.id !== currentUser.uid);

            bodyEl.innerHTML = `
                <span class="block text-xs font-bold text-slate-300">Pilih Pemain Target:</span>
                <div class="grid grid-cols-1 gap-2">
                    ${opponents.map(opp => `
                        <button type="button" data-target-id="${opp.id}"
                            class="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-between transition">
                            <div class="flex items-center gap-2.5">
                                ${renderAvatarSVG(opp.avatar, 'w-9 h-9')}
                                <div class="text-left">
                                    <span class="font-bold text-white text-sm block">${escapeHTML(opp.name)}</span>
                                    <span class="text-[11px] text-slate-400">${opp.hand.length} Kartu di tangan</span>
                                </div>
                            </div>
                            ${((opp.shieldTurns || 0) > 0 && !neutralSkill)
                                ? '<span class="px-2 py-0.5 rounded-full patji-shield-badge text-[10px] font-bold">Berlindung</span>'
                                : '<span class="text-xs font-bold text-rose-300">Pilih &rarr;</span>'}
                        </button>
                    `).join('')}
                </div>
            `;
            footerEl.innerHTML = '';

            const closeModal = () => {
                modal.classList.add('hidden');
                isPausedForModal = false;
                saveGameStateUpdate(freshDeadline());
                syncTurnCountdown();
            };
            document.getElementById('btn-close-skill-action').onclick = () => { playSound('cancel'); closeModal(); };

            bodyEl.querySelectorAll('[data-target-id]').forEach(btn => {
                btn.onclick = async () => {
                    let targetId = btn.getAttribute('data-target-id');
                    let targetPlayer = gameState.players.find(p => p.id === targetId);
                    if (!targetPlayer) return;
                    if (pendingEvt) { pendingEvt.targetName = targetPlayer.name; pendingEvt.targetId = targetPlayer.id; }
                    const abortStale = () => {
                        modal.classList.add('hidden'); isPausedForModal = false; pendingEvt = null;
                        showToast('Giliran/kartu sudah berubah, skill dibatalkan.', 'error');
                        saveGameStateUpdate(freshDeadline());
                    };

                    // --- TUKAR KURSI: tukar posisi kursi dengan pemain pilihan (bukan serangan: tidak kena Berlindung/Cermin) ---
                    if (skillMeta.id === 'seatswap') {
                        const plist = gameState.players;
                        const i = plist.findIndex(p => p.id === currentUser.uid), j = plist.findIndex(p => p.id === targetId);
                        const act = plist[gameState.turnIndex];
                        if (i < 0 || j < 0 || i === j || !act || act.id !== currentUser.uid || (plist[i].skills || [])[skillIndex] !== 'seatswap') { abortStale(); return; }
                        const swapped = consumeMySkill(plist, currentUser.uid, skillIndex);
                        [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
                        const remap = idx => idx === i ? j : idx === j ? i : idx;
                        const patch = { players: swapped, turnIndex: remap(gameState.turnIndex) };   // giliran berjalan lanjut dari kursi baru
                        if (gameState.lastDiscarderIdx !== undefined && gameState.lastDiscarderIdx !== null) patch.lastDiscarderIdx = remap(gameState.lastDiscarderIdx);
                        modal.classList.add('hidden'); isPausedForModal = false;
                        await saveGameStateUpdate({ ...patch, ...freshDeadline() });
                        return;
                    }

                    // --- CERMIN: aktifkan & pilih target pantulan (diam-diam, tanpa popup); skill tetap di slot sampai terpicu ---
                    if (skillMeta.id === 'mirror') {
                        const meP = gameState.players.find(p => p.id === currentUser.uid);
                        const act = gameState.players[gameState.turnIndex];
                        if (!meP || !act || act.id !== currentUser.uid || (meP.skills || [])[skillIndex] !== 'mirror' || meP.mirrorTargetId) { abortStale(); return; }
                        pendingEvt = null;
                        const np = gameState.players.map(p => p.id === currentUser.uid ? { ...p, mirrorTargetId: targetId } : p);
                        modal.classList.add('hidden'); isPausedForModal = false;
                        playSound('arm');
                        showMirrorAnnounce(`🪞 Cermin aktif — serangan akan dipantulkan ke ${targetPlayer.name}`);
                        await saveGameStateUpdate({ players: np, ...freshDeadline() });
                        return;
                    }

                    let basePlayers = gameState.players;   // daftar pemain acuan (sudah tanpa Cermin korban kalau terpantul)

                    if ((targetPlayer.shieldTurns || 0) > 0) {
                        if (pendingEvt) pendingEvt.blocked = true;
                        let updatedPlayers = consumeMySkill(gameState.players, currentUser.uid, skillIndex);
                        updatedPlayers = updatedPlayers.map(p =>
                            p.id === targetId ? { ...p, shieldTurns: 0 } : p
                        );
                        showToast(`${targetPlayer.name} memakai BERLINDUNG! Skillmu terblokir & perisainya pecah!`, "barbar");
                        modal.classList.add('hidden');
                        isPausedForModal = false;
                        await saveGameStateUpdate({ players: updatedPlayers, ...freshDeadline() });
                        return;
                    }

                    // CERMIN milik korban: serangan dipantulkan ke pemain pilihan pemiliknya
                    const refl = applyMirror(gameState.players, targetId);
                    if (refl) {
                        basePlayers = refl.players;
                        const nt = refl.target;
                        if (pendingEvt) { pendingEvt.mirroredFrom = refl.victimName; pendingEvt.targetName = nt.name; pendingEvt.targetId = nt.id; }
                        if (nt.id === currentUser.uid) {   // terpantul balik ke penyerang: skill gagal total
                            if (pendingEvt) pendingEvt.backfire = true;
                            modal.classList.add('hidden'); isPausedForModal = false;
                            await saveGameStateUpdate({ players: consumeMySkill(basePlayers, currentUser.uid, skillIndex), ...freshDeadline() });
                            return;
                        }
                        targetId = nt.id; targetPlayer = nt;
                        if ((nt.shieldTurns || 0) > 0) {   // target pantulan punya Berlindung: terblokir & perisainya pecah
                            if (pendingEvt) pendingEvt.blocked = true;
                            const upd = consumeMySkill(basePlayers, currentUser.uid, skillIndex).map(p => p.id === nt.id ? { ...p, shieldTurns: 0 } : p);
                            modal.classList.add('hidden'); isPausedForModal = false;
                            await saveGameStateUpdate({ players: upd, ...freshDeadline() });
                            return;
                        }
                    }

                    if (skillMeta.id === 'peek') {
                        const updatedPlayers = consumeMySkill(basePlayers, currentUser.uid, skillIndex);
                        await saveGameStateUpdate({ players: updatedPlayers });

                        titleEl.textContent = `Penerawang: Kartu ${targetPlayer.name}`;
                        descEl.textContent = 'Kamu melihat seluruh kartunya (hanya mengintip, tidak dapat diambil).';
                        bodyEl.innerHTML = `
                            <div class="flex items-center justify-center gap-2 py-3 bg-slate-950/70 rounded-2xl border border-slate-800">
                                ${targetPlayer.hand.map(c => renderCardHTML(c, { size: 'normal' })).join('')}
                            </div>
                        `;
                        footerEl.innerHTML = `
                            <button type="button" id="btn-done-peek" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs">
                                Selesai Melihat
                            </button>
                        `;
                        const peekBtn = document.getElementById('btn-done-peek');
                        let peekLeft = 10, peekTimer = null;
                        const showLeft = () => { peekBtn.textContent = `Selesai Melihat (${peekLeft})`; };
                        const closePeek = () => { clearInterval(peekTimer); closeModal(); };
                        showLeft();
                        peekTimer = setInterval(() => {
                            if (modal.classList.contains('hidden')) { clearInterval(peekTimer); return; }
                            if (skpBusy) return;   // hitung mundur mulai setelah popup skill hilang
                            peekLeft--; showLeft();
                            if (peekLeft <= 0) closePeek();
                        }, 1000);
                        peekBtn.onclick = closePeek;
                        document.getElementById('btn-close-skill-action').onclick = closePeek;
                    } else if (skillMeta.id === 'impostor') {
                        const me = gameState.players.find(p => p.id === currentUser.uid);
                        const deal = me && targetPlayer.hand.length ? pickImpostorDeal(me.hand, targetPlayer.hand) : null;
                        const updatedPlayers = deal ? buildSafeCardSwap('impostor', skillIndex, targetId, deal.give, deal.take, basePlayers) : null;
                        if (!updatedPlayers) {
                            modal.classList.add('hidden'); isPausedForModal = false;
                            showToast('Giliran/kartu sudah berubah, skill dibatalkan.', 'info');
                            saveGameStateUpdate(freshDeadline()); return;
                        }
                        await saveGameStateUpdate({ players: updatedPlayers });
                        titleEl.textContent = `Impostor: ${targetPlayer.name} kena tipu!`;
                        descEl.textContent = 'Kartu terburukmu diselipkan ke tangannya, kartu terbaiknya kini milikmu.';
                        bodyEl.innerHTML = `
                            <div class="flex items-center justify-center gap-4 py-3 bg-slate-950/70 rounded-2xl border border-slate-800">
                                <div class="text-center"><span class="text-[11px] font-bold text-rose-300 block mb-1">Kamu serahkan</span>${renderCardHTML(deal.give, { size: 'normal' })}</div>
                                <span class="text-2xl text-slate-400">&#8644;</span>
                                <div class="text-center"><span class="text-[11px] font-bold text-emerald-300 block mb-1">Kamu dapat</span>${renderCardHTML(deal.take, { size: 'normal' })}</div>
                            </div>
                            <p class="text-center text-xs text-slate-300">Skor terbaikmu sekarang: <b class="text-amber-300 text-base">${deal.my}</b></p>`;
                        footerEl.innerHTML = '<button type="button" id="btn-done-impostor" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs">Mantap!</button>';
                        document.getElementById('btn-done-impostor').onclick = closeModal;
                    } else if (skillMeta.id === 'thief') {
                        const me = gameState.players.find(p => p.id === currentUser.uid);
                        let pickedTargetIdx = null;
                        let pickedMyIdx = null;

                        const renderThiefStep = () => {
                            titleEl.textContent = `Pencuri: Intip & Curi Kartu ${targetPlayer.name}`;
                            descEl.textContent = 'Pilih 1 kartu lawan yang ingin dicuri, lalu pilih 1 kartumu untuk ditukarkan:';
                            bodyEl.innerHTML = `
                                <div>
                                    <span class="text-[11px] font-bold text-purple-300 block mb-1.5">1. Kartu ${escapeHTML(targetPlayer.name)} (Pilih 1 untuk dicuri):</span>
                                    <div class="flex items-center justify-center gap-2 bg-slate-950/70 p-2.5 rounded-xl border border-purple-500/30">
                                        ${targetPlayer.hand.map((c, i) => `
                                            <div data-thief-target="${i}" class="cursor-pointer rounded-lg ${pickedTargetIdx === i ? 'ring-4 ring-purple-400 -translate-y-1.5' : 'opacity-90 hover:opacity-100'} transition">
                                                ${renderCardHTML(c, { size: 'small' })}
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                                <div>
                                    <span class="text-[11px] font-bold text-amber-300 block mb-1.5">2. Kartumu (Pilih 1 untuk diberikan ke lawan):</span>
                                    <div class="flex items-center justify-center gap-2 bg-slate-950/70 p-2.5 rounded-xl border border-amber-500/30">
                                        ${me.hand.map((c, i) => `
                                            <div data-thief-me="${i}" class="cursor-pointer rounded-lg ${pickedMyIdx === i ? 'ring-4 ring-amber-400 -translate-y-1.5' : 'opacity-90 hover:opacity-100'} transition">
                                                ${renderCardHTML(c, { size: 'small' })}
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                            footerEl.innerHTML = `
                                <button type="button" id="btn-confirm-thief" ${pickedTargetIdx === null || pickedMyIdx === null ? 'disabled' : ''}
                                    class="w-full py-2.5 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl text-xs transition">
                                    Curi Kartu Terpilih!
                                </button>
                            `;

                            bodyEl.querySelectorAll('[data-thief-target]').forEach(el => {
                                el.onclick = () => { pickedTargetIdx = parseInt(el.getAttribute('data-thief-target'), 10); renderThiefStep(); };
                            });
                            bodyEl.querySelectorAll('[data-thief-me]').forEach(el => {
                                el.onclick = () => { pickedMyIdx = parseInt(el.getAttribute('data-thief-me'), 10); renderThiefStep(); };
                            });

                            const confirmBtn = document.getElementById('btn-confirm-thief');
                            if (confirmBtn) {
                                confirmBtn.onclick = async () => {
                                    const stolenCard = targetPlayer.hand[pickedTargetIdx];
                                    const givenCard = me.hand[pickedMyIdx];
                                    const updatedPlayers = buildSafeCardSwap('thief', skillIndex, targetId, givenCard, stolenCard, basePlayers);
                                    if (!updatedPlayers) {
                                        modal.classList.add('hidden'); isPausedForModal = false;
                                        showToast('Giliran/kartu sudah berubah, skill dibatalkan.', 'info');
                                        saveGameStateUpdate(freshDeadline()); return;
                                    }
                                    modal.classList.add('hidden');
                                    isPausedForModal = false;
                                    await saveGameStateUpdate({ players: updatedPlayers, ...freshDeadline() });
                                };
                            }
                        };
                        renderThiefStep();
                    }
                };
            });

            modal.classList.remove('hidden');
            lucide.createIcons();
        }

        // =========================================================
        // 15. AUTOMASI BOT AI
        // =========================================================
        // Waktu "berpikir" bot (milidetik, acak antara [min, max]) supaya geraknya terasa seperti manusia.
        // draw = memutuskan ambil stok / buangan; discard = memilih kartu yang dibuang.
        // Kalau pemain > 4 jatah giliran lebih singkat (20 dtk), jadi jedanya dipersingkat.
        // Waktu "berpikir" bot (ms, kondisi normal). Bukan angka tetap: condong ke cepat dengan ekor panjang, dikali
        // watak tiap bot, lebih lama kalau pilihan tipis, sesekali ragu, lalu diskalakan pengaturan Kecepatan Bot.
        const BOT_THINK_MS = { draw: [900, 2000], discard: [1200, 2600], skill: [800, 1800] };
        const BOT_SPEED_MULT = { cepat: 0.5, normal: 1, santai: 1.5 };
        function botPace(id) {   // watak tetap per bot: 0.8 (cekatan) .. 1.4 (santai)
            let h = 0; const str = String(id || '');
            for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
            return 0.8 + (h % 100) / 100 * 0.6;
        }
        function botThinkDelay(phase, ctx = {}) {
            const [min, max] = BOT_THINK_MS[phase] || BOT_THINK_MS.draw;
            let ms = min + (max - min) * Math.pow(Math.random(), 1.35);
            ms *= botPace(ctx.botId);
            if (ctx.close) ms *= 1.35;                 // dua pilihan hampir sama bagusnya -> lebih lama menimbang
            if (Math.random() < 0.12) ms *= 1.5;       // sesekali ragu
            if (gameState && gameState.players.length > 4) ms *= 0.65;   // jatah giliran 20 dtk
            ms *= BOT_SPEED_MULT[botSpeed] || 1;
            const cap = Math.max(700, getTurnDurationMs() * 0.45);        // jangan menghabiskan jatah giliran
            return Math.round(Math.min(ms, cap));
        }
        // Pilihan buang dianggap "tipis" kalau dua kartu terbaik hanya beda <= 2 poin
        function botDiscardIsClose(hand5) {
            const scores = hand5.map((_, i) => calculateRemi41Score(hand5.filter((__, j) => j !== i)).score).sort((a, b) => b - a);
            return scores.length > 1 && scores[0] - scores[1] <= 2;
        }
        // Isyarat bot (tanpa suara): di solo langsung ditampilkan, di mabar host menuliskannya supaya semua pemain melihat
        function botSignal(botId, emoteId) {
            if (gameMode === 'mabar') {
                if (!db || !roomCode) return;
                updateDoc(getRoomDocRef(roomCode), { [`emotes.${botId}`]: { id: emoteId, at: Date.now(), quiet: true } }).catch(() => {});
            } else showEmote(botId, emoteId, true);
        }
        let botPlannedKey = '', botSkillPlan = { key: '', use: false, pondered: false };
        function cancelBotTimer() { if (botTimer) clearTimeout(botTimer); botTimer = null; botPlannedKey = ''; }

        function handleBotAutomationIfHost() {
            if (deal) { cancelBotTimer(); return; }   // bot menunggu pembagian kartu selesai
            if (!gameState || gameState.status !== 'playing') { cancelBotTimer(); stopTurnCountdown(); return; }
            if (gameState.hostId !== currentUser.uid) { cancelBotTimer(); return; }

            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer || !activePlayer.isBot) { cancelBotTimer(); return; }

            // Fungsi ini dipanggil tiap render. Kalau bot yang sama sudah dijadwalkan, JANGAN hitung ulang waktu berpikirnya
            // (kalau tidak, tiap render menunda bot lagi dan jeda yang lebih panjang bisa membuatnya tak pernah bergerak).
            const planKey = `${gameState.turnCount || 1}|${gameState.turnIndex}|${gameState.turnPhase}|${activePlayer.id}`;
            if (botTimer && botPlannedKey === planKey) return;
            cancelBotTimer();
            botPlannedKey = planKey;

            const act = async () => {
                botTimer = null; botPlannedKey = '';
                if (!gameState || gameState.status !== 'playing') return;
                const stillActive = gameState.players[gameState.turnIndex];
                if (!stillActive || stillActive.id !== activePlayer.id) return;   // giliran sudah pindah selama bot "berpikir"
                clearEmote(activePlayer.id);   // hapus gelembung "mikir"

                if (gameState.turnPhase === 'draw') {
                    // Putuskan sekali per giliran apakah bot mau pakai skill; kalau ya, ia "memilih skill & target" dulu
                    if (botSkillPlan.key !== planKey) {
                        botSkillPlan = { key: planKey, pondered: false, use: gameState.variant === 'barbar' && (activePlayer.skills || []).length > 0
                            && !(activePlayer.skills[0] === 'mirror' && activePlayer.mirrorTargetId) && Math.random() < 0.65 };
                    }
                    if (botSkillPlan.use && !botSkillPlan.pondered) {
                        botSkillPlan.pondered = true;
                        botSignal(activePlayer.id, 'mikir');
                        botPlannedKey = planKey;
                        botTimer = setTimeout(act, botThinkDelay('skill', { botId: activePlayer.id }));
                        return;
                    }
                    if (botSkillPlan.use) {
                        botSkillPlan = { key: '', use: false, pondered: false };   // skill berikutnya (kalau ada) diundi & dipertimbangkan ulang
                        if (Math.random() < 0.3) botSignal(activePlayer.id, ['licik', 'ngejek', 'ngakak'][Math.floor(Math.random() * 3)]);
                        const skId = activePlayer.skills[0];
                        pendingEvt = makeEvt('use', skId, activePlayer);
                        let botPlayers = consumeMySkill(gameState.players, activePlayer.id, 0);
                        let newDir = gameState.direction || 1;
                        let botSeatPatch = null, botScavenge = null;
                        if (skId === 'devil' || skId === 'god') {
                            const sh = gameState.players.filter(p => p.id !== activePlayer.id && p.shieldTurns > 0).map(p => p.id);
                            if (sh.length) pendingEvt.shieldedIds = sh;
                        }
                        if (skId === 'shield') {
                            botPlayers = botPlayers.map(p => p.id === activePlayer.id ? { ...p, shieldTurns: SHIELD_DURATION } : p);
                        } else if (skId === 'reverse') {
                            newDir *= -1;
                            triggerReverseFlashEffect();   // arah bot langsung ditulis ke gameState, jadi deteksi prevDir tidak akan memicu efek
                        } else if (skId === 'devil') {
                            const pool = [];
                            botPlayers.forEach(p => { if (p.id !== activePlayer.id && !(p.shieldTurns > 0)) pool.push(...p.hand); });   // pemakai tidak ikut diacak
                            for (let i = pool.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [pool[i], pool[k]] = [pool[k], pool[i]]; }
                            botPlayers = botPlayers.map(p => {
                                if (p.id === activePlayer.id) return p;
                                if (p.shieldTurns > 0) return { ...p, shieldTurns: 0 };
                                return { ...p, hand: pool.splice(0, p.hand.length) };
                            });
                        }
                        else if (skId === 'honesty') {
                            botPendingExtra.honestyUntil = (gameState.turnCount || 1) + HONESTY_TURNS;
                            gameState = { ...gameState, honestyUntil: botPendingExtra.honestyUntil };
                        } else if (skId === 'wizard') {
                            const cnt = {}; activePlayer.hand.forEach(c => cnt[c.suit] = (cnt[c.suit] || 0) + 1);
                            const suit = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
                            botPlayers = botPlayers.map(p => p.id === activePlayer.id ? { ...p, hand: wizardHand(p.hand, suit) } : p);
                        } else if (skId === 'impostor') {
                            const foes = botPlayers.filter(p => p.id !== activePlayer.id);
                            let foe = foes[Math.floor(Math.random() * foes.length)];
                            let backfire = false;
                            if (foe) {
                                const refl = applyMirror(botPlayers, foe.id);   // Cermin korban memantulkan serangan
                                if (refl) {
                                    botPlayers = refl.players; foe = refl.target;
                                    pendingEvt.mirroredFrom = refl.victimName;
                                    pendingEvt.targetName = foe.name; pendingEvt.targetId = foe.id;
                                    if (foe.id === activePlayer.id) { backfire = true; pendingEvt.backfire = true; }
                                }
                            }
                            if (foe && !backfire) {
                                pendingEvt.targetName = foe.name; pendingEvt.targetId = foe.id;
                                if ((foe.shieldTurns || 0) > 0) {
                                    pendingEvt.blocked = true;
                                    botPlayers = botPlayers.map(p => p.id === foe.id ? { ...p, shieldTurns: 0 } : p);
                                    showToast(`${foe.name} memakai BERLINDUNG! Impostor ${activePlayer.name} terblokir!`, "barbar");
                                } else {
                                    const me4 = botPlayers.find(p => p.id === activePlayer.id), deal = pickImpostorDeal(me4.hand, foe.hand);
                                    if (deal) {
                                        botPlayers = botPlayers.map(p => {
                                            if (p.id === me4.id) return { ...p, hand: p.hand.map(c => c.id === deal.give.id ? deal.take : c) };
                                            if (p.id === foe.id) return { ...p, hand: p.hand.map(c => c.id === deal.take.id ? deal.give : c) };
                                            return p;
                                        });
                                    }
                                }
                            }
                        } else if (skId === 'god') {
                            const { actor, targets, protectedIds } = godSplit(botPlayers, activePlayer.id);
                            if (targets.length && actor) {
                                const pick = bestGodPick([...actor.hand, ...targets.flatMap(p => p.hand)]);
                                const res = pick && buildGodResult(botPlayers.map(p => p.id === activePlayer.id ? { ...p, skills: ['god', ...(p.skills || [])] } : p), activePlayer.id, pick.ids, 0);
                                if (res) { botPlayers = res.map(p => p.id === activePlayer.id ? { ...p, skills: (activePlayer.skills || []).slice(1) } : p); }
                            }
                        } else if (skId === 'mirror') {
                            // Bot mengaktifkan Cermin diam-diam: skill tidak habis, tanpa popup
                            const foes = gameState.players.filter(p => p.id !== activePlayer.id);
                            const foe = foes[Math.floor(Math.random() * foes.length)];
                            botPlayers = gameState.players.map(p => p.id === activePlayer.id ? { ...p, mirrorTargetId: foe ? foe.id : null } : p);
                            pendingEvt = null;
                        } else if (skId === 'seatswap') {
                            const i = botPlayers.findIndex(p => p.id === activePlayer.id);
                            const others = botPlayers.map((_, idx) => idx).filter(idx => idx !== i);
                            const j = others[Math.floor(Math.random() * others.length)];
                            if (i >= 0 && j !== undefined) {
                                const sw = [...botPlayers];
                                [sw[i], sw[j]] = [sw[j], sw[i]];
                                botPlayers = sw;
                                const remap = idx => idx === i ? j : idx === j ? i : idx;
                                pendingEvt.targetName = sw[i].name; pendingEvt.targetId = sw[i].id;
                                botSeatPatch = { turnIndex: remap(gameState.turnIndex) };
                                if (gameState.lastDiscarderIdx !== undefined && gameState.lastDiscarderIdx !== null) botSeatPatch.lastDiscarderIdx = remap(gameState.lastDiscarderIdx);
                            }
                        } else if (skId === 'scavenger') {
                            // Pilih kartu buangan terbaik; kalau tidak ada yang menguntungkan, skill disimpan
                            const pile = gameState.centralDiscard || [];
                            const ownTop = gameState.lastDiscarderIdx !== undefined && gameState.lastDiscarderIdx === gameState.turnIndex;
                            const hand4 = activePlayer.hand;
                            const curScore = calculateRemi41Score(hand4).score;
                            let best = null;
                            pile.forEach((c, i) => {
                                if (ownTop && i === pile.length - 1) return;
                                const h5 = [...hand4, c];
                                const sc = calculateRemi41Score(h5.filter((_, k) => k !== chooseBestCardToDiscardForBot(h5))).score;
                                if (!best || sc > best.sc) best = { i, c, sc };
                            });
                            if (best && best.sc > curScore) {
                                botPlayers = botPlayers.map(p => p.id === activePlayer.id ? { ...p, hand: [...p.hand, best.c] } : p);
                                botScavenge = { centralDiscard: pile.filter((_, k) => k !== best.i) };
                            } else {
                                botPlayers = gameState.players; pendingEvt = null;
                            }
                        }
                        gameState = { ...gameState, players: botPlayers, direction: newDir, ...(botSeatPatch || {}) };
                        if (botSeatPatch) Object.assign(botPendingExtra, botSeatPatch);
                        // gameState sudah diubah di atas, jadi event popup harus dititipkan langsung (skip/peek/thief bot belum ada efeknya)
                        if (pendingEvt && !['skip', 'peek', 'thief'].includes(skId)) botPendingExtra.lastEvent = pendingEvt;
                        pendingEvt = null;
                        if (botScavenge) {   // Pemulung bot menggantikan ambil kartu: langsung ke fase buang
                            await saveGameStateUpdate({ players: gameState.players, centralDiscard: botScavenge.centralDiscard, turnPhase: 'discard', turnDeadline: Date.now() + getTurnDurationMs() });
                            return;
                        }
                    }

                    const takeable = getAvailableTakeableDiscard();
                    if (takeable && shouldBotTakePreviousDiscard(activePlayer.hand, takeable.card)) {
                        let newPlayers = [...gameState.players];
                        let newCentral = [...(gameState.centralDiscard || [])];
                        const taken = newCentral.pop();
                        newPlayers = newPlayers.map((p, i) => i === gameState.turnIndex ? { ...p, hand: [...p.hand, taken] } : p);
                        await saveGameStateUpdate({ players: newPlayers, centralDiscard: newCentral, turnPhase: 'discard', turnDeadline: Date.now() + getTurnDurationMs() });
                    } else {
                        if (gameState.deck.length === 0) return;
                        const newDeck = [...gameState.deck];
                        const drawnCard = newDeck.pop();
                        let botSkills = [...(activePlayer.skills || [])];
                        if (gameState.variant === 'barbar' && ['A', 'K', 'Q', 'J'].includes(drawnCard.rank) && botSkills.length < 2) {
                            const pool = drawnCard.rank === 'A'
                                ? BARBAR_SKILLS.filter(s => s.rarity !== 'common')
                                : BARBAR_SKILLS.filter(s => s.rarity === 'common');
                            const picked = drawnCard.rank === 'A' ? getSkillMeta(rollHighSkillId()) : pool[Math.floor(Math.random() * pool.length)];
                            if (!botPendingExtra.lastEvent) pendingEvt = makeEvt('got', picked.id, activePlayer);   // jangan menimpa popup pemakaian
                            botSkills.push(picked.id);
                            
                        }
                        const newPlayers = gameState.players.map((p, idx) =>
                            idx === gameState.turnIndex ? { ...p, hand: [...p.hand, drawnCard], skills: botSkills } : p
                        );
                        await saveGameStateUpdate({ deck: newDeck, players: newPlayers, turnPhase: 'discard', turnDeadline: Date.now() + getTurnDurationMs() });
                    }
                } else if (gameState.turnPhase === 'discard') {
                    const liveBot = gameState.players[gameState.turnIndex];
                    if (!liveBot || liveBot.id !== activePlayer.id) return;
                    if (liveBot.hand.length !== 5) {   // tangan bukan 5: jangan buang (cegah kartu jadi 3)
                        if (liveBot.hand.length === 4) await advanceTurnAfterDiscard(gameState.players, gameState.centralDiscard || [], gameState.turnIndex);
                        return;
                    }
                    const discardIdx = chooseBestCardToDiscardForBot(liveBot.hand);
                    const discardedCard = liveBot.hand[discardIdx];
                    const remainingHand = liveBot.hand.filter((_, idx) => idx !== discardIdx);
                    const botUpdatedDiscard = activePlayer.discardPile || [];
                    const newCentral = [...(gameState.centralDiscard || []), discardedCard];

                    const nextShield = Math.max(0, (activePlayer.shieldTurns || 0) - 1);
                    const newPlayers = gameState.players.map((p, idx) =>
                        idx === gameState.turnIndex
                            ? { ...p, hand: remainingHand, discardPile: botUpdatedDiscard, shieldTurns: nextShield }
                            : p
                    );

                    const botScore = calculateRemi41Score(remainingHand).score;
                    if (botScore >= 41) {
                        await saveGameStateUpdate({
                            players: newPlayers,
                            centralDiscard: newCentral,
                            status: 'finished',
                            winnerId: activePlayer.id,
                            endReason: `${activePlayer.name} mencapai skor sempurna ${botScore}!`
                        });
                        return;
                    }

                    await advanceTurnAfterDiscard(newPlayers, newCentral, gameState.turnIndex);
                }
            };
            const delay = botThinkDelay(gameState.turnPhase, { botId: activePlayer.id, close: gameState.turnPhase === 'discard' && botDiscardIsClose(activePlayer.hand) });
            if (gameState.turnPhase === 'draw' && delay >= 1400) botSignal(activePlayer.id, 'mikir');   // tampilkan "🤔" kalau memang butuh waktu
            botTimer = setTimeout(act, delay);
        }

        // =========================================================
        // 16. TIMER 30 DETIK & AUTO-TIMEOUT
        // =========================================================
        let turnCountdownInterval = null;
        let localTurnDeadline = null;
        let lastTurnKey = '';
        let autoTimeoutTriggeredForKey = '';

        // Timer giliran tampil di atas profil pemain yang sedang jalan (kita juga bisa lihat giliran lawan)
        function hideTurnTimers() { document.querySelectorAll('.turn-timer').forEach(e => e.classList.add('hidden')); }
        function paintTurnTimer(uid, sec, remMs) {
            // Porsi waktu yang sudah terpakai (0..1) -> sudut sapuan jam pada kotak pemain (hijau terkikis searah jarum jam)
            const total = getTurnDurationMs();
            const used = (remMs == null || !(total > 0)) ? 0 : Math.min(1, Math.max(0, 1 - remMs / total));
            document.querySelectorAll('.turn-timer').forEach(e => {
                const box = e.closest('.patji-pbox');
                if (e.dataset.timerUid !== uid) {
                    e.classList.add('hidden');
                    if (box) box.style.setProperty('--tp-e', '0deg');   // reset supaya giliran berikutnya mulai hijau penuh
                    return;
                }
                e.classList.remove('hidden');
                e.classList.toggle('danger', sec <= 5);
                e.classList.toggle('warn', sec > 5 && sec <= 10);
                const b = e.querySelector('b'); if (b) b.textContent = sec + 's';
                if (box) box.style.setProperty('--tp-e', (used * 360).toFixed(1) + 'deg');
            });
        }
        function setTurnAlarm(on) {   // kedip merah di tepi layar (CSS: body.timer-alarm)
            let v = document.getElementById('alarm-vignette');
            if (on && !v) { v = document.createElement('div'); v.id = 'alarm-vignette'; v.setAttribute('aria-hidden', 'true'); document.body.appendChild(v); }
            document.body.classList.toggle('timer-alarm', !!on);
        }
        function stopTurnCountdown() {
            if (turnCountdownInterval) { clearInterval(turnCountdownInterval); turnCountdownInterval = null; }
            hideTurnTimers();
            setTurnAlarm(false);
        }

        async function executeAutoTurnTimeout() {
            if (!gameState || gameState.status !== 'playing' || isPausedForModal) return;
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer) return;

            const isMyTurn = !activePlayer.isBot && activePlayer.id === currentUser.uid;
            const canHostFallback = gameState.hostId === currentUser.uid;
            if (!isMyTurn && !canHostFallback) return;

            cancelBotTimer();

            if (gameState.turnPhase === 'draw') {
                if (isMyTurn) showToast("Waktu habis! Otomatis mengambil kartu dari Stok.", "info");
                if (gameState.deck.length === 0) return;
                const newDeck = [...gameState.deck];
                const drawnCard = newDeck.pop();
                const newPlayers = gameState.players.map((p, idx) =>
                    idx === gameState.turnIndex ? { ...p, hand: [...p.hand, drawnCard] } : p
                );
                if (isMyTurn) selectedCardIndex = null;
                await saveGameStateUpdate({ deck: newDeck, players: newPlayers, turnPhase: 'discard', turnDeadline: Date.now() + getTurnDurationMs() });
            } else if (gameState.turnPhase === 'discard') {
                if (activePlayer.hand.length <= 4) {   // sudah membuang (mis. sedang di pilihan 41): jangan buang lagi, itu bug kartu jadi 3
                    await advanceTurnAfterDiscard(gameState.players, gameState.centralDiscard || [], gameState.turnIndex);
                    return;
                }
                if (isMyTurn) showToast("Waktu habis! Otomatis membuang 1 kartu.", "info");
                const discardIdx = (isMyTurn && selectedCardIndex !== null && selectedCardIndex < activePlayer.hand.length)
                    ? selectedCardIndex : chooseBestCardToDiscardForBot(activePlayer.hand);
                const discardedCard = activePlayer.hand[discardIdx];
                const remainingHand = activePlayer.hand.filter((_, idx) => idx !== discardIdx);
                const newCentral = [...(gameState.centralDiscard || []), discardedCard];
                const newPlayers = gameState.players.map((p, idx) =>
                    idx === gameState.turnIndex
                        ? { ...p, hand: remainingHand, shieldTurns: Math.max(0, (p.shieldTurns || 0) - 1) }
                        : p
                );
                if (isMyTurn) selectedCardIndex = null;
                await advanceTurnAfterDiscard(newPlayers, newCentral, gameState.turnIndex);
            }
        }

        // turnDeadline ditulis dengan jam perangkat PENULIS (Date.now()), sedangkan tiap perangkat membacanya dengan jam sendiri.
        // Kalau jam antar perangkat beda beberapa detik, timer salah (mis. sisa 10 dtk di layarmu, tapi bagi host sudah habis -> kartu
        // dibuang otomatis). `updatedAt` ditulis dengan jam yang sama di saat yang sama, jadi (turnDeadline - updatedAt) = sisa waktu
        // menurut penulis, bebas dari selisih jam. Sisa itu dipasang ke jam lokal saat kita menerima giliran tersebut.
        const HOST_FALLBACK_GRACE_MS = 4000;   // host baru mengambil alih giliran pemain manusia lain setelah pemainnya sendiri punya kesempatan 4 dtk lebih
        function deriveLocalDeadline() {
            const dl = gameState.turnDeadline, up = gameState.updatedAt, full = getTurnDurationMs();
            if (!dl) return Date.now() + full;
            if (gameMode !== 'mabar') return dl;   // solo: satu jam saja
            if (!up) return Date.now() + full;
            return Date.now() + Math.min(Math.max(dl - up, 0), full + 120000);
        }

        let lastTickKey = '';
        function syncTurnCountdown() {
            if (deal) { stopTurnCountdown(); return; }
            if (isPausedForModal) return;

            if (!gameState || gameState.status !== 'playing') { stopTurnCountdown(); return; }
            const activePlayer = gameState.players[gameState.turnIndex];
            if (!activePlayer) { stopTurnCountdown(); return; }

            const turnKey = `${gameState.turnIndex}_${gameState.turnPhase}_${gameState.turnDeadline || ''}`;
            if (turnKey !== lastTurnKey) {
                lastTurnKey = turnKey;
                autoTimeoutTriggeredForKey = '';
                localTurnDeadline = deriveLocalDeadline();
            }

            const updateDisplay = () => {
                if (!gameState || gameState.status !== 'playing' || isPausedForModal) { stopTurnCountdown(); return; }
                const remainingMs = Math.max(0, localTurnDeadline - Date.now());
                const remainingSec = Math.ceil(remainingMs / 1000);
                const curP = gameState.players[gameState.turnIndex];
                if (curP) paintTurnTimer(curP.id, remainingSec, remainingMs);
                // Alarm hanya untuk pemain yang sedang giliran: sisa <= 5 detik -> bunyi alarm, getar, tepi layar berkedip merah
                const alarmOn = !!(curP && curP.id === currentUser.uid && remainingSec > 0 && remainingSec <= 5);
                setTurnAlarm(alarmOn);
                if (alarmOn && lastTickKey !== turnKey + remainingSec) {
                    lastTickKey = turnKey + remainingSec;
                    playSound('alarm');
                    try { if (navigator.vibrate) navigator.vibrate(remainingSec <= 2 ? [160, 70, 160] : 110); } catch (e) {}
                }

                const iAmActive = !!(curP && !curP.isBot && curP.id === currentUser.uid);
                const grace = (curP && !curP.isBot && !iAmActive) ? HOST_FALLBACK_GRACE_MS : 0;
                if (localTurnDeadline - Date.now() <= -grace && autoTimeoutTriggeredForKey !== turnKey) {
                    autoTimeoutTriggeredForKey = turnKey;
                    executeAutoTurnTimeout();
                }
            };
            updateDisplay();
            if (turnCountdownInterval) clearInterval(turnCountdownInterval);
            turnCountdownInterval = setInterval(updateDisplay, 250);
        }

        // =========================================================
        // 17. RENDERING MEJA PERMAINAN (KOMPOSISI REVISI)
        // =========================================================

        // Embedded visual assets extracted from the user's supplied references.
        // Royal J currently uses an original ornamental crest because the supplied sheet contains K and Q only.
        const CARD_ARTS = {
            back: "data:image/webp;base64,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",
            aces: {
                S: "data:image/webp;base64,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",
                H: "data:image/webp;base64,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",
                D: "data:image/webp;base64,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",
                C: "data:image/webp;base64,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"
            },
            king: "data:image/webp;base64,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",
            queen: "data:image/webp;base64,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"
        };
        const CHARACTER_DECKS = {
            ruby:    { label: 'Deck Ruby • Heart',    image: 'assets/characters/deck-ruby-heart.webp' },
            violet:  { label: 'Deck Violet • Spade',  image: 'assets/characters/deck-violet-spade.webp' },
            amber:   { label: 'Deck Amber • Diamond', image: 'assets/characters/deck-amber-diamond.webp' },
            emerald: { label: 'Deck Emerald • Club',  image: 'assets/characters/deck-emerald-club.webp' }
        };
        // url() di dalam CSS variable dihitung relatif terhadap main.css (folder css/), bukan index.html -> 404 "css/assets/...".
        // Jadi ubah dulu ke URL absolut.
        const deckCssUrl = (img) => `url("${new URL(img, document.baseURI).href}")`;
        const CARD_BACK = 'assets/ui/card-back-gunungan-v2.webp';
        let selectedCharacterDeck = 'ruby';
        try {
            const savedCharacterDeck = localStorage.getItem('patji_character_deck');
            if (savedCharacterDeck && CHARACTER_DECKS[savedCharacterDeck]) selectedCharacterDeck = savedCharacterDeck;
        } catch (e) {}
        window.setCharacterDeck = function(deckId) {
            if (!CHARACTER_DECKS[deckId]) return;
            selectedCharacterDeck = deckId;
            const deck = CHARACTER_DECKS[deckId];
            document.documentElement.style.setProperty('--patji-card-back-image', deckCssUrl(CARD_BACK));
            const label = document.getElementById('active-character-deck-label');
            if (label) label.textContent = deck.label;
            document.querySelectorAll('[data-character-deck]').forEach(button => {
                const active = button.dataset.characterDeck === deckId;
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            try { localStorage.setItem('patji_character_deck', deckId); } catch (e) {}
        };
        document.documentElement.style.setProperty('--patji-card-back-image', deckCssUrl(CARD_BACK));
        (document.readyState === 'loading' ? (fn => window.addEventListener('DOMContentLoaded', fn, { once: true })) : (fn => fn()))(() => window.setCharacterDeck(selectedCharacterDeck));

        function renderNumberCardSuit(symbol) {
            // Number cards keep rank/suit indices in both corners and show one large suit logo only.
            return `<div class="card-number-art" aria-hidden="true"><span class="card-single-suit">${symbol}</span></div>`;
        }

        function renderRoyalArtwork(rank) {
            if (rank === 'K') return `<div class="royal-art"><img class="royal-portrait" src="${CARD_ARTS.king}" alt="Ilustrasi King Nusantara"><span class="royal-sash"></span></div>`;
            if (rank === 'Q') return `<div class="royal-art"><img class="royal-portrait" src="${CARD_ARTS.queen}" alt="Ilustrasi Queen Nusantara"><span class="royal-sash"></span></div>`;
            return `<div class="royal-jack-crest" aria-label="Emblem Jack kerajaan"><span>PATJI</span><strong>J</strong></div>`;
        }

        const kartuSvgCache = {};
        function renderKartuCardHTML(card, options = {}) {
            const { selectable = false, selected = false, index = -1, size = 'normal' } = options;
            const suitObj = SUITS.find(s => s.id === card.suit) || SUITS[0];
            const compactClass = size === 'small' ? 'card-compact' : (size === 'discard' ? 'card-discard' : '');
            const sizeClasses = size === 'small'
                ? 'w-11 sm:w-12'
                : (size === 'discard' ? 'w-14 sm:w-16 md:w-18' : 'w-16 sm:w-20 md:w-22');
            const key = card.rank + card.suit;
            if (!kartuSvgCache[key]) kartuSvgCache[key] = Kartu.svg(card.rank, card.suit, { shared: true, width: '100%', height: '100%' });
            return `
                <div ${index >= 0 ? `data-card-index="${index}"` : ''}
                    class="playing-card kartu-card ${compactClass} ${sizeClasses} ${selectable ? 'selectable cursor-pointer' : ''} ${selected ? 'selected' : ''}"
                    role="img" aria-label="${card.rank} ${suitDisplayName(card.suit)}">${kartuSvgCache[key]}</div>
            `;
        }

        // Muat semua gambar kartu satu deck sekali di awal, supaya kartu baru ditarik/dibuang langsung tampil dari cache
        const preloadedDecks = {};
        function preloadDeckImages(style) {
            if (preloadedDecks[style]) return;
            preloadedDecks[style] = [];
            for (const suit of SUITS) for (const rank of RANKS) {
                const im = new Image();
                im.src = `assets/cards/${style}/${rank.label}${suit.id}.webp`;
                preloadedDecks[style].push(im);
            }
        }

        // Deck bergambar (standard / wayang / animal): assets/cards/<deck>/<rank><suit>.webp
        function renderSpriteCardHTML(card, options = {}) {
            preloadDeckImages(getDeckStyle());
            const { selectable = false, selected = false, index = -1, size = 'normal' } = options;
            const suitObj = SUITS.find(s => s.id === card.suit) || SUITS[0];
            const compactClass = size === 'small' ? 'card-compact' : (size === 'discard' ? 'card-discard' : '');
            const sizeClasses = size === 'small'
                ? 'w-11 sm:w-12'
                : (size === 'discard' ? 'w-14 sm:w-16 md:w-18' : 'w-16 sm:w-20 md:w-22');
            return `
                <div ${index >= 0 ? `data-card-index="${index}"` : ''}
                    class="playing-card sprite-card ${compactClass} ${sizeClasses} ${selectable ? 'selectable cursor-pointer' : ''} ${selected ? 'selected' : ''}"
                    role="img" aria-label="${card.rank} ${suitObj.name}"><img src="assets/cards/${getDeckStyle()}/${card.rank}${card.suit}.webp" alt="" draggable="false" onerror="if(!this.dataset.retry){this.dataset.retry=1;var u=this.src.split('?')[0];setTimeout(()=>{this.src=u+'?r='+Date.now();},250);}"></div>
            `;
        }

        // Panah arah putaran: dua panah neon biru (gambar) di sisi kiri & kanan meja.
        // dir 1 = searah jarum jam, -1 = berlawanan (kepala panah pindah ke ujung satunya).
        let arrowDir = 1, arrowWatcher = null;
        function drawDirectionArrows(dir) {
            arrowDir = dir;
            const box = document.getElementById('table-direction-arrows');
            if (!box) return;
            if (!arrowWatcher && window.ResizeObserver) {
                arrowWatcher = new ResizeObserver(() => drawDirectionArrows(arrowDir));
                arrowWatcher.observe(box);
            }
            box.setAttribute('aria-label', dir === 1 ? 'Searah jarum jam' : 'Berlawanan jarum jam');
            const w = box.clientWidth, h = box.clientHeight;
            if (!w || !h) return;
            // Pusat & jari-jari felt (persentase kotak meja), diperkecil sedikit ke dalam
            const cx = w * .5, cy = h * .496, rx = w * .456 * ((document.getElementById('view-game')?.dataset.table || 'royal') === 'royal' ? .84 : .91), ry = h * .374 * .74;
            // Panah neon biru (gambar). Kanan: aslinya searah jarum jam; kiri: diputar 180°.
            // Berlawanan jarum jam: dibalik vertikal (kanan) / horizontal (kiri).
            const ih = ry * 1.55, iw = ih * 295 / 360, px = rx * .62;   // jarak panah dari tengah meja (makin kecil = makin ke tengah)
            const one = (x, rot, flip) => `<g transform="translate(${(cx + x).toFixed(1)} ${cy.toFixed(1)}) rotate(${rot}) scale(1 ${flip})">` +
                `<image href="assets/ui/arrow-reverse-neon.webp" x="${(-iw / 2).toFixed(1)}" y="${(-ih / 2).toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/></g>`;
            const f = dir === 1 ? 1 : -1;
            box.firstElementChild.innerHTML = one(px, 0, f) + one(-px, 180, f);
        }

        // Tiap kartu membawa data-cid (id uniknya). Dua kartu kembar (mis. 2 As Sekop di mode 2 dek) tampil identik,
        // jadi tanpa id animasi ambil/buang tertukar & kartu dianggap masuk dua kali.
        function renderCardHTML(card, options = {}) {
            const html = _renderCardHTMLBase(card, options);
            return card && card.id ? html.replace('class="playing-card', `data-cid="${escapeHTML(String(card.id))}" class="playing-card`) : html;
        }
        function _renderCardHTMLBase(card, options = {}) {
            if (isSpriteDeck()) return renderSpriteCardHTML(card, options);
            if (isAnimalDeck() && window.Kartu) return renderKartuCardHTML(card, options);
            const { selectable = false, selected = false, index = -1, size = 'normal' } = options;
            const suitObj = SUITS.find(s => s.id === card.suit) || SUITS[0];
            const isRoyal = ['J', 'Q', 'K'].includes(card.rank);
            const isAce = card.rank === 'A';
            const isRed = card.suit === 'H' || card.suit === 'D';
            const compactClass = size === 'small' ? 'card-compact' : (size === 'discard' ? 'card-discard' : '');
            const sizeClasses = size === 'small'
                ? 'w-11 sm:w-12 text-xs'
                : (size === 'discard' ? 'w-14 sm:w-16 md:w-18 text-xs sm:text-sm' : 'w-16 sm:w-20 md:w-22 text-sm sm:text-base');

            let centerArtwork = '';
            if (isAce) {
                centerArtwork = `<img class="card-ace-art" src="${CARD_ARTS.aces[card.suit] || CARD_ARTS.aces.S}" alt="Ornamen ${suitObj.name}">`;
            } else if (isRoyal) {
                centerArtwork = renderRoyalArtwork(card.rank);
            } else {
                centerArtwork = renderNumberCardSuit(suitObj.symbol);
            }

            return `
                <div ${index >= 0 ? `data-card-index="${index}"` : ''}
                    class="playing-card ${isRoyal ? 'royal-card' : ''} ${isAce ? 'ace-card' : ''} ${(!isRoyal && !isAce) ? 'number-card' : ''} ${isRed ? 'is-red' : 'is-black'} ${compactClass} ${sizeClasses} ${selectable ? 'selectable cursor-pointer' : ''} ${selected ? 'selected' : ''}"
                    role="img" aria-label="${card.rank} ${suitObj.name}">
                    <div class="card-face-inner">
                        <div class="card-corner card-corner--top">
                            <span class="card-corner-rank">${card.rank}</span>
                            <span class="card-corner-suit">${suitObj.symbol}</span>
                        </div>
                        <div class="card-center-stage">
                            ${centerArtwork}
                            <span class="card-ornament-ring"></span>
                        </div>
                        <div class="card-corner card-corner--bottom">
                            <span class="card-corner-rank">${card.rank}</span>
                            <span class="card-corner-suit">${suitObj.symbol}</span>
                        </div>
                    </div>
                </div>
            `;
        }

        // Kursi lawan disusun mengelilingi meja: tidak menyentuh meja & jarak antar kotak sama rata
        function layoutArena() {
            const arena = document.getElementById('table-arena');
            const table = document.getElementById('felt-table-el');
            if (!arena || !table) return;
            const all = [1, 2, 3, 4, 5, 6, 7].map(id => document.getElementById('seat-slot-' + id)).filter(Boolean);
            const seats = all.filter(e => !e.classList.contains('hidden'));
            all.forEach(e => { e.style.left = e.style.top = e.style.right = e.style.bottom = e.style.transform = ''; });
            arena.dataset.dbl = '0';
            if (window.matchMedia('(max-width:639px)').matches || !seats.length) {
                arena.style.setProperty('--topz', '0px'); arena.style.setProperty('--sidew', '0px');
                return;
            }
            const GAP = 18; // jarak minimal kotak ke meja
            const w = Math.max(...seats.map(e => e.offsetWidth)), h = Math.max(...seats.map(e => e.offsetHeight));
            arena.style.setProperty('--topz', (h + GAP + 14) + 'px');
            arena.style.setProperty('--sidew', (w + GAP + 14) + 'px');

            // Garis luar meja (termasuk bingkai & tebal bawah) sebagai superellipse
            const tw = table.offsetWidth, th = table.offsetHeight;
            const cx = table.offsetLeft + tw / 2, cy = table.offsetTop + th / 2;
            const A = tw * .52, Bup = th * .53, Bdown = th * .68, N = 2.8;
            const inTable = (x, y) => Math.abs((x - cx) / A) ** N + Math.abs((y - cy) / (y < cy ? Bup : Bdown)) ** N < 1;
            const touches = (x, y) => {
                const hw = w / 2 + GAP, hh = h / 2 + GAP;
                for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++)
                    if (inTable(x - hw + hw * i / 4, y - hh + hh * j / 4)) return true;
                return false;
            };
            // Titik terdekat dari meja untuk sudut tertentu (180 = kiri, 270 = atas, 360 = kanan)
            const spot = deg => {
                const t = deg * Math.PI / 180, dx = Math.cos(t) * A, dy = Math.sin(t) * Bup;
                let lo = 0, hi = 3;
                for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; touches(cx + dx * m, cy + dy * m) ? lo = m : hi = m; }
                return [
                    Math.min(Math.max(cx + dx * hi, w / 2), arena.clientWidth - w / 2),
                    Math.max(cy + dy * hi, h / 2)
                ];
            };
            const count = seats.length;
            const ext = count >= 6 ? 22 : (count >= 4 ? 8 : 0); // kursi ujung turun sedikit bila ramai
            const from = 180 - ext, to = count === 2 ? 270 : 360 + ext;
            const pts = [];
            for (let i = 0; i <= 240; i++) pts.push(spot(from + (to - from) * i / 240));
            // Cari satu jarak antar-pusat yang sama untuk semua pasangan kursi bersebelahan
            const walk = d => {
                const idx = [0];
                for (let i = 1; i <= 240 && idx.length < count; i++) {
                    const p = pts[idx[idx.length - 1]];
                    if (Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]) >= d) idx.push(i);
                }
                return idx;
            };
            let lo = 0, hi = 3000;
            for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; walk(m).length === count ? lo = m : hi = m; }
            const pick = walk(lo);
            seats.forEach((el, k) => {
                const [x, y] = pts[count === 1 ? 120 : (k === count - 1 ? 240 : pick[k])];
                el.style.left = Math.round(x - el.offsetWidth / 2) + 'px';
                el.style.top = Math.round(y - el.offsetHeight / 2) + 'px';
                el.style.right = el.style.bottom = 'auto';
                el.style.transform = 'none';
            });
        }
        window.addEventListener('resize', () => { try { layoutArena(); } catch (e) {} });

        function getSeatPositionsForPlayerCount(total) {
            if (total === 2) return [4];
            if (total === 3) return [1, 4];
            if (total === 4) return [1, 4, 7];
            if (total === 5) return [1, 3, 5, 7];
            if (total === 6) return [1, 2, 4, 6, 7];
            if (total === 7) return [1, 2, 3, 5, 6, 7];
            return [1, 2, 3, 4, 5, 6, 7];
        }

        function renderSkillSlotsHTML(myPlayer, isMyTurn, isMobile = false) {
            const mySkills = myPlayer.skills || [];
            return [0, 1].map(slotIdx => {
                const skId = mySkills[slotIdx];
                if (!skId) {
                    return `
                        <div class="pskill-slot">
                            <div class="skill-slot-card rounded-xl border border-dashed border-slate-700 bg-slate-950/60 flex flex-col items-center justify-center text-center p-1">
                                <i data-lucide="sparkles" class="w-3 h-3 text-slate-600 mb-0.5"></i>
                                <span class="text-[8px] text-slate-500 leading-tight">Kosong</span>
                            </div>
                            <span class="pskill-btn pskill-btn-ghost" aria-hidden="true">&nbsp;</span>
                        </div>
                    `;
                }
                const meta = getSkillMeta(skId);
                const isMirror = skId === 'mirror';
                const mirrorOn = isMirror && !!myPlayer.mirrorTargetId;   // Cermin sudah aktif: outline merah, tombol terkunci
                const mirrorName = mirrorOn ? escapeHTML((gameState.players.find(q => q.id === myPlayer.mirrorTargetId) || {}).name || '?') : '';
                const btnLabel = isMirror ? ((mirrorOn || isMyTurn) ? 'AKTIF' : 'TUNGGU') : (isMyTurn ? 'PAKAI' : 'TUNGGU');
                return `
                    <div class="pskill-slot" title="${mirrorOn ? `${meta.name} AKTIF: memantulkan serangan ke ${mirrorName}` : `${meta.name}: ${meta.shortDesc}`}">
                        <div class="skill-slot-card pskill-card pskill has-art ${meta.rarity}${mirrorOn ? ' mirror-on' : ''}" style="--accent:${meta.accent}">
                            <img class="skill-art" src="assets/skills/${meta.id}.webp" alt="${meta.name}" draggable="false">
                            <span class="pskill-rar">${meta.rarity}</span>
                        </div>
                        <button type="button" data-use-skill="${slotIdx}" ${(mirrorOn || !isMyTurn) ? 'disabled' : ''} class="pskill-btn${mirrorOn ? ' pskill-btn-on' : ''}">
                            ${btnLabel}
                        </button>
                    </div>
                `;
            }).join('');
        }


        // =========================================================
        // 13B. ENGINE FX: EVENT SIARAN, RARITY, KARTU TERBANG, KEMENANGAN
        // =========================================================
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const RAR = {
            common:    { c: '#7dd3fc', dur: 800,  n: 0,  label: 'Common' },
            rare:      { c: '#3b82f6', dur: 1400, n: 22, label: 'Rare' },
            epic:      { c: '#a855f7', dur: 2200, n: 44, label: 'Epic' },
            legendary: { c: '#fbbf24', dur: 3000, n: 80, label: 'LEGENDARY' },
            mythic:    { c: '#e879f9', dur: 3800, n: 110, label: 'MYTHIC' }
        };
        const SK_EMOJI = { shield: '🛡️', peek: '👁️', skip: '⏭️', reverse: '🔄', swap: '🔀', thief: '🎭', devil: '🔥', impostor: '🕵️', honesty: '⚖️', wizard: '🎩', god: '🌟', scavenger: '🗑️', seatswap: '💺', mirror: '🪞' };
        let pendingEvt = null, lastEvtId = null, winBusy = false;

        function rollHighSkillId() {   // As: Impostor 30 • Pencuri 20 • Kejujuran 14 • Pemulung 14 • Iblis 10 • Pesulap 9 • Dewa 3 (%)
            // Tukar Kursi & Cermin sudah Common (keluar dari J/Q/K), Pemulung Rare (hanya dari As).
            const r = Math.random() * 100;
            return r < 30 ? 'impostor' : r < 50 ? 'thief' : r < 64 ? 'honesty' : r < 78 ? 'scavenger' : r < 88 ? 'devil' : r < 97 ? 'wizard' : 'god';
        }
        function makeEvt(type, skillId, player) {
            return { id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), ts: Date.now(), type, skillId, actorId: player.id, actorName: player.name };
        }

        function fxLayer() {
            let l = document.getElementById('fx-layer');
            if (!l) {
                l = document.createElement('div'); l.id = 'fx-layer';
                l.style.cssText = 'position:fixed;inset:0;z-index:97;pointer-events:none;overflow:hidden';
                document.body.appendChild(l);
            }
            return l;
        }
        function burst(x, y, colors, n, power = 1, ms = 1300) {
            if (window.VFX) return VFX.burst(x, y, colors, n, power, ms);
            const l = fxLayer();
            for (let i = 0; i < n; i++) {
                const p = document.createElement('i'), sz = 5 + Math.random() * 7;
                p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${sz}px;height:${sz * 0.55}px;background:${colors[i % colors.length]};border-radius:1px`;
                l.appendChild(p);
                const a = Math.random() * 6.283, v = (140 + Math.random() * 300) * power;
                const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 90;
                const an = p.animate([
                    { transform: 'translate(0,0) rotate(0)', opacity: 1 },
                    { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 540}deg)`, opacity: 1, offset: 0.55 },
                    { transform: `translate(${dx * 1.1}px,${dy + 300}px) rotate(${Math.random() * 900}deg)`, opacity: 0 }
                ], { duration: ms + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
                an.onfinish = () => p.remove();
            }
        }
        function ring(x, y, color, delay = 0) {
            if (window.VFX) return VFX.ring(x, y, color, delay);
            const e = document.createElement('div');
            e.style.cssText = `position:absolute;left:${x - 60}px;top:${y - 60}px;width:120px;height:120px;border-radius:50%;border:3px solid ${color};box-shadow:0 0 24px ${color}`;
            fxLayer().appendChild(e);
            e.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(5)', opacity: 0 }], { duration: 900, delay, easing: 'cubic-bezier(.05,.7,.1,1)', fill: 'backwards' }).onfinish = () => e.remove();
        }
        function flash(color, peak, ms) {
            if (window.VFX) return VFX.flash(color, peak, ms);
            const e = document.createElement('div');
            e.style.cssText = `position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,${color},transparent 70%)`;
            fxLayer().appendChild(e);
            e.animate([{ opacity: 0 }, { opacity: peak, offset: 0.2 }, { opacity: 0 }], { duration: ms }).onfinish = () => e.remove();
        }
        function shake(amp, ms) {
            return;   // getar layar dimatikan
            if (reduceMotion) return;
            if (window.VFX) return VFX.shake(amp, ms);
            const k = []; for (let i = 0; i < 9; i++) k.push({ transform: `translate(${(Math.random() - .5) * amp * 2}px,${(Math.random() - .5) * amp * 2}px)` });
            k.push({ transform: 'translate(0,0)' });
            document.body.animate(k, { duration: ms, easing: 'ease-out' });
        }
        function rarityFx(rarity, x, y, small = false, local = false) {
            if (reduceMotion) return;
            if (window.VFX) return VFX.rarity(rarity, x, y, small, local);
            const R = RAR[rarity], k = small ? 0.5 : 1, cols = [R.c, '#ffffff', R.c];
            ring(x, y, R.c);
            if (rarity === 'common') return;
            burst(x, y, cols, Math.round(R.n * k), rarity === 'legendary' ? 1.4 : 1);
            if (rarity === 'rare') return;
            ring(x, y, R.c, 150);
            if (!local) flash(rarity === 'epic' ? 'rgba(168,85,247,.55)' : 'rgba(251,191,36,.7)', small ? 0.4 : 0.9, rarity === 'epic' ? 800 : 1400);
            if (!small) shake(rarity === 'epic' ? 5 : 10, rarity === 'epic' ? 400 : 700);
            if (rarity === 'legendary') {
                ring(x, y, '#fff', 300); burst(x, y, ['#fbbf24', '#fde68a', '#fff'], Math.round(40 * k), 1.8, 1800);
                if (!small) setTimeout(() => burst(x, y, ['#fbbf24', '#fff'], 40, 1.2), 450);
            }
        }

        // ---- POP UP BESAR di tengah layar: siapa memakai skill apa (antre kalau beruntun) ----
        const skpQueue = []; let skpBusy = false;
        function skpEl() {
            let o = document.getElementById('skp');
            if (!o) {
                o = document.createElement('div'); o.id = 'skp'; o.setAttribute('role', 'status'); o.setAttribute('aria-live', 'polite');
                o.innerHTML = '<div class="skp-box"><div class="skp-p skp-user"></div><div class="skp-card pskill"><span class="skp-rar"></span><div class="skp-ic"><svg class="skp-ico"><use href="#skill-skip"/></svg></div><b class="skp-nm"></b></div><div class="skp-p skp-target"></div></div>';
                document.body.appendChild(o);
            }
            return o;
        }
        // Profil di samping kartu: USER (pemakai) & TARGET (hanya untuk skill ke 1 pemain)
        function skpProfile(box, label, id, name) {
            box.textContent = '';
            box.style.visibility = id ? '' : 'hidden';   // tetap makan tempat supaya kartu selalu di tengah
            if (!id) return;
            const p = ((gameState && gameState.players) || []).find(x => x.id === id);
            box.innerHTML = renderAvatarSVG(p && p.avatar, 'skp-av') + `<b class="skp-pname">${escapeHTML((p && p.name) || name || '')}</b><span class="skp-tag">${label}</span>`;
        }
        function showSkillPop(e, mine) { skpQueue.push({ e, mine }); if (!skpBusy) skpNext(); }
        function skpNext() {
            const it = skpQueue.shift();
            if (!it) { skpBusy = false; return; }
            skpBusy = true;
            const { e, mine } = it, m = getSkillMeta(e.skillId), o = skpEl(), $ = s => o.querySelector(s);
            const c = $('.skp-card'); c.className = 'skp-card pskill has-art ' + m.rarity; c.style.setProperty('--art', `url("../assets/skills/${m.id}.webp")`); c.style.setProperty('--accent', m.accent);
            $('.skp-rar').textContent = (RAR[m.rarity] || {}).label || m.rarity;
            $('.skp-nm').textContent = m.name;
            c.querySelector('use').setAttribute('href', '#' + m.iconId);
            skpProfile($('.skp-user'), 'USER', e.actorId, e.actorName);
            skpProfile($('.skp-target'), 'TARGET', e.targetId, e.targetName);
            o.classList.remove('on'); void o.offsetWidth; o.classList.add('on');
            setTimeout(() => { o.classList.remove('on'); setTimeout(skpNext, 300); }, (m.rarity === 'legendary' || m.rarity === 'mythic') ? 3300 : 2500);
        }

        // Titik tengah avatar pemain di layar (untuk efek 'dapat skill' tepat di kursi pemain itu)
        // ---- Efek cast Common & Rare langsung dari prototype (vfx/gacha-proto.html, lapisan transparan) ----
        const PROTO_CAST = { shield: 'berlindung', peek: 'penerawang', skip: 'skip', reverse: 'reverse', honesty: 'kejujuran' };
        let castFrame = null, castHide = null;
        function loadCastFrame() {
            if (castFrame || !(window.VFX_CONFIG || {}).protoCast) return;
            castFrame = document.createElement('iframe');
            castFrame.id = 'cast-frame';
            castFrame.setAttribute('allowtransparency', 'true');
            castFrame.setAttribute('aria-hidden', 'true');
            castFrame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99;background:transparent;pointer-events:none;visibility:hidden;';
            castFrame.onload = () => { try { castFrame.contentWindow.initCast(); castFrame.dataset.ready = '1'; } catch (err) { console.warn('cast fx', err); } };
            castFrame.src = 'vfx/gacha-proto.html';
            document.body.appendChild(castFrame);
        }
        function playProtoCast(e, m) {
            const id = (window.VFX_CONFIG || {}).protoCast && PROTO_CAST[e.skillId];
            if (!id || !castFrame || !castFrame.dataset.ready) return false;   // belum siap / Epic ke atas: efek lama
            setTimeout(() => {
                const center = el => { const r = el && el.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
                const pop = document.querySelector('#skp .skp-card'), pr = pop && pop.getBoundingClientRect();
                castFrame.style.visibility = 'visible';
                clearTimeout(castHide);
                castHide = setTimeout(() => { castFrame.style.visibility = 'hidden'; }, 4200);
                try {
                    castFrame.contentWindow.castSkill({
                        id, sound: false, targetName: e.targetName,
                        from: pr && pr.width && pr.top < innerHeight ? { left: pr.left, top: pr.top, width: pr.width, height: pr.height } : null,
                        actor: seatPoint(e.actorId), target: e.targetId ? seatPoint(e.targetId) : null,
                        table: center(document.getElementById('felt-table-el')),
                        enemies: gameState.players.filter(p => p.id !== e.actorId).map(p => seatPoint(p.id)).filter(Boolean)
                    });
                } catch (err) { console.warn('cast fx', err); }
            }, 280);
            return true;
        }

        function seatPoint(uid) {
            let el = null;
            if (currentUser && uid === currentUser.uid) el = document.getElementById('my-avatar-badge');
            else {
                const t = [...document.querySelectorAll('[data-timer-uid]')].find(x => x.dataset.timerUid === uid);
                el = t && (t.closest('.patji-opponent-avatar') || t.parentElement);
            }
            const r = el && el.getBoundingClientRect();
            return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
        }

        // ---- Banner untuk SEMUA pemain: siapa dapat/memakai skill apa ----
        function consumeEvent() {
            const e = gameState && gameState.lastEvent;
            if (!e || e.id === lastEvtId || Date.now() - (e.ts || 0) > 15000) { if (e) lastEvtId = e.id; return; }
            lastEvtId = e.id;
            const m = getSkillMeta(e.skillId), R = RAR[m.rarity], mine = e.actorId === currentUser.uid;
            if (e.type === 'use') {
                if (mine) {
                    const voice = e.blocked ? 'yee pake perisai.MP3' : ({
                        shield: 'perisai aktif.MP3', peek: 'hahaha.MP3', skip: 'yee kocak di skip.MP3',
                        reverse: 'sial di reverse.MP3', thief: 'dasar maling.MP3', wizard: 'simsalabim.MP3',
                        impostor: 'gw tandain lu yeh.MP3', swap: 'gw tandain lu yeh.MP3',
                        devil: 'duduk manis dan tonton aja yaa.MP3', god: 'kemenangan didepan mata.MP3',
                        honesty: 'haha saatnya melihat semuanya.MP3'
                    })[e.skillId];
                    if (voice) playCharacterVoice(voice);
                } else if (e.skillId === 'peek' && e.targetId === currentUser.uid) {
                    playCharacterVoice('haduuh jadi keliatan.MP3');
                }
                showSkillPop(e, mine);   // pakai skill -> pop up besar (dapat skill tetap banner kecil)
                if (e.mirroredFrom) showMirrorAnnounce(e.backfire ? `🪞 Cermin ${e.mirroredFrom} memantul balik ke pengirim — skill gagal!` : `🪞 Cermin ${e.mirroredFrom} memantulkan ${m.name} ke ${e.targetName}!`);
                rarityFx(m.rarity, innerWidth / 2, innerHeight * 0.45, m.rarity !== 'legendary' && m.rarity !== 'mythic');
                const proto = playProtoCast(e, m);
                if (!proto && window.VFX) setTimeout(() => { try { VFX.skill(e.skillId, seatPoint(e.actorId), e.targetId ? seatPoint(e.targetId) : null,
                    { actorId: e.actorId, targetId: e.targetId, actorName: e.actorName, targetName: e.targetName, meId: currentUser.uid, name: m.name, rarity: m.rarity, sound: false }); } catch (err) { console.warn('vfx', err); } }, 280);
                if (window.SFX) {
                    const me = currentUser.uid;
                    const targetMe = !mine && (e.targetId === me || ((e.skillId === 'devil' || e.skillId === 'god') && !(e.shieldedIds || []).includes(me)));
                    SFX.cast({ skill: e.skillId, rarity: m.rarity, mine, targetMe, blocked: !!e.blocked, shatter: !!e.shieldedIds,
                        impact: proto ? .82 : (window.VFX && VFX._ && VFX._.MOBILE) ? .78 : 1.16 });
                }
                return;
            }
            const who = mine ? 'Kamu' : escapeHTML(e.actorName);
            const verb = e.type === 'got' ? (mine ? 'mendapat' : 'MENDAPAT') : 'memakai';
            const html = `<span style="font-size:16px">${SK_EMOJI[m.id] || '✨'}</span> <b>${who}</b> ${verb} <b style="color:${R.c}">${m.name}</b> <span style="color:${R.c};font-size:10px;text-transform:uppercase">(${R.label})</span>${e.type === 'got' && !mine ? ' <span style="color:#fda4af;font-size:11px">⚠ Waspada!</span>' : ''}`;
            pushBannerNotice({ type: 'got', html, ms: (m.rarity === 'legendary' || m.rarity === 'mythic') ? 3600 : 2800 });
            if (!mine || e.type === 'use') { playSound('other_got', { rate: m.rarity === 'common' ? 1 : .8 }); const pt = seatPoint(e.actorId) || { x: innerWidth / 2, y: 100 }; rarityFx(m.rarity, pt.x, pt.y, true, true); }
        }

        // ---- Kartu terbang: bagi, ambil, buang ----
        function capFx() {
            const q = id => document.getElementById(id), r = e => e ? e.getBoundingClientRect() : null;
            const slots = ['central-discard-slot'].map(id => {
                const e = q(id), c = e && e.querySelector('.playing-card');
                return { sig: cardSig(c), rect: r(c || e) };
            });
            const sel = document.querySelector('#my-hand-container .selected');
            const top = q('central-discard-slot').querySelector('.playing-card'), opp = {};
            document.querySelectorAll('.patji-opponent-seat').forEach(seat => {
                const t = seat.querySelector('.turn-timer[data-timer-uid]');
                if (t) opp[t.dataset.timerUid] = seat.querySelectorAll('.patji-opponent-cardbacks > *').length;
            });
            const cards = [...document.querySelectorAll('#my-hand-container .playing-card')].map(e => ({ sig: cardSig(e), rect: r(e) }));
            return { opp, cards, topEl: top && top.cloneNode(true), deckN: Number(q('deck-count').textContent), deck: r(q('draw-pile-top')), hand: r(sel || q('my-hand-container')), n: document.querySelectorAll('#my-hand-container .playing-card').length, slots };
        }
        function flyFrom(el, from, o = {}) {
            if (!el || !from || !from.width || reduceMotion) return;
            const to = el.getBoundingClientRect(); if (!to.width) return;
            const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
            const sc = Math.max(0.35, Math.min(1.4, from.width / to.width)), rot = o.rot ?? (Math.random() * 16 - 8);
            const frames = [
                { transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(${rot}deg) ${o.flip ? 'perspective(700px) rotateY(80deg)' : ''}`, opacity: .85, offset: 0 },
                { transform: `translate(${dx * .4}px,${dy * .4 - 34}px) scale(${(1 + sc) / 2 * 1.06}) rotate(${rot * .4}deg)`, opacity: 1, offset: .55 }
            ];
            const opts = { duration: o.d || 480, delay: o.delay || 0, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' };
            if (o.top) {
                // Terbang lewat salinan di lapisan paling atas (position:fixed), supaya tidak
                // tertutup kursi lawan / panel tangan. Kartu asli disembunyikan sampai mendarat.
                const clone = el.cloneNode(true);
                clone.removeAttribute('id'); clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
                Object.assign(clone.style, { position: 'fixed', left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px', margin: '0', zIndex: '9999', pointerEvents: 'none' });
                document.body.appendChild(clone);
                const prevVis = el.style.visibility; el.style.visibility = 'hidden';
                let fin = false;
                const end = () => { if (fin) return; fin = true; clone.remove(); el.style.visibility = prevVis; };
                const an = clone.animate(frames, opts);
                an.onfinish = an.oncancel = end;
                setTimeout(end, (opts.duration + opts.delay) + 400);
                return;
            }
            el.style.zIndex = 60;
            const a = el.animate(frames, opts);
            a.onfinish = a.oncancel = () => { el.style.zIndex = ''; };
        }
        // Posisi kartu di tangan lawan (asal kartu saat lawan membuang)
        function seatCardsRect(uid) {
            const t = [...document.querySelectorAll('.turn-timer[data-timer-uid]')].find(e => e.dataset.timerUid === uid);
            const seat = t && t.closest('.patji-opponent-seat'); if (!seat) return null;
            const e = seat.querySelector('.patji-opponent-cardbacks') || seat.querySelector('.patji-opponent-avatar');
            const r = e && e.getBoundingClientRect();
            return r && r.width ? r : null;
        }
        // ---- Animasi ambil & buang kartu (sesuai prototype) ----
        const cardSig = el => el ? ((el.dataset && el.dataset.cid) || '') + '#' + el.textContent.replace(/\s+/g, '') + [...el.querySelectorAll('img')].map(i => i.getAttribute('src')).join() : '';
        const recentFlights = new Map();   // id kartu -> waktu terakhir dianimasikan (cegah animasi ganda)
        const movingCards = new Set();   // kartu asli disembunyikan selama salinannya terbang
        let lastCentralLen = 0;

        function hideMovingCards() {
            movingCards.forEach(m => document.querySelectorAll(m.sel).forEach(el => { if (cardSig(el) === m.sig) el.style.visibility = 'hidden'; }));
        }

        // face = elemen kartu yang tampak depan (null = hanya punggung), from = rect asal, to = rect tujuan
        function moveCard({ kind, face, from, to, w, h, rot = 0, flip = false, hide }) {
            if (!from || !from.width || !to || !to.width) return;
            const view = document.getElementById('view-game');
            const box = document.createElement('div');
            box.style.cssText = `position:fixed;left:${to.left + (to.width - w) / 2}px;top:${to.top + (to.height - h) / 2}px;width:${w}px;height:${h}px;z-index:90;pointer-events:none;`;
            const inner = document.createElement('div');
            inner.style.cssText = 'position:relative;width:100%;height:100%;transform-style:preserve-3d;';
            const fill = (el, extra) => {
                el.style.cssText += `;position:absolute;left:0;top:0;width:100%;height:100%;min-width:0;margin:0;transform:${extra};translate:none;scale:1;transition:none;animation:none;visibility:visible;backface-visibility:hidden;-webkit-backface-visibility:hidden;`;
                inner.appendChild(el);
            };
            if (face) { const c = face.cloneNode(true); c.removeAttribute('id'); c.classList.remove('selected'); fill(c, 'none'); }
            if (!face || flip) { const back = document.createElement('div'); back.className = 'card-back'; fill(back, face ? 'rotateY(180deg)' : 'none'); }
            box.appendChild(inner); view.appendChild(box);

            const x = from.left + from.width / 2 - (to.left + to.width / 2), y = from.top + from.height / 2 - (to.top + to.height / 2);
            const sc = Math.max(0.3, Math.min(1.6, from.width / w));
            const dist = Math.hypot(x, y) || 1;
            const at = (tx, ty, r, sx, sy = sx) => `translate(${tx}px,${ty}px) rotate(${r}deg) scale(${sx},${sy})`;
            let frames, duration;
            if (kind === 'discard') {
                const bulge = (x >= 0 ? 1 : -1) * Math.min(34, Math.abs(x) * 0.25 + 14);
                duration = 430;
                frames = [
                    { transform: at(x, y, 0, sc * 1.06), offset: 0 },
                    { transform: at(x * 1.06, y + 12, -bulge * 0.25, sc * 1.09, sc * 0.94), offset: 0.13 },
                    { transform: at(x * 0.32 + bulge, -46, bulge * 0.35, 1.16), offset: 0.45 },
                    { transform: at(bulge * 0.25, -38, bulge * 0.1, 1.14), offset: 0.66 },
                    { transform: at(0, 2, rot, 1.06, 0.94), offset: 0.88 },
                    { transform: at(0, 0, rot, 1), offset: 1 }
                ];
            } else {
                const ax = x * 0.48 + (y / dist) * 32, ay = y * 0.52 - 18;
                duration = 740;
                frames = [
                    { transform: at(x, y, 0, sc), offset: 0 },
                    { transform: at(x, y - 14, -4, sc * 1.04), offset: 0.12 },
                    { transform: at(ax * 0.85, ay - 22, rot * 0.25, 1.06), offset: 0.36 },
                    { transform: at(ax * 1.05, ay - 16, rot * 0.55, 1.07), offset: 0.56 },
                    { transform: at(x * 0.045, -9, rot * 0.94, 1.01), offset: 0.82 },
                    { transform: at(0, 0, rot, 1), offset: 1 }
                ];
            }
            const mark = hide ? { sel: hide.sel, sig: hide.sig } : null;
            if (mark) { movingCards.add(mark); hideMovingCards(); }
            if (flip && face) inner.animate([180, 165, 95, 24, 0].map((d, i) => ({ transform: `rotateY(${d}deg)`, offset: [0, 0.28, 0.48, 0.74, 1][i] })), { duration, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
            const end = () => {
                if (!box.isConnected) return;
                box.remove();
                if (mark) {
                    movingCards.delete(mark);
                    document.querySelectorAll(mark.sel).forEach(el => { if (cardSig(el) === mark.sig) el.style.visibility = ''; });
                }
            };
            box.animate(frames, { duration, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).finished.then(end, end);
            setTimeout(end, duration + 400);
        }

        // Kartu tertutup meluncur dalam satu lengkungan halus dari meja ke profil lawan
        function flyToSeat(from, to) {
            if (!from || !from.width || !to || !to.width) return;
            const el = document.createElement('div');
            el.className = 'card-back';
            el.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;margin:0;z-index:90;pointer-events:none;transition:none;animation:none;will-change:transform,opacity;`;
            document.getElementById('view-game').appendChild(el);
            const x = to.left + to.width / 2 - (from.left + from.width / 2), y = to.top + to.height / 2 - (from.top + from.height / 2);
            const end = Math.min(1, to.height / from.height * 0.9), lift = Math.min(90, Math.hypot(x, y) * 0.18);
            const frames = Array.from({ length: 31 }, (_, i) => {
                const t = i / 30, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // easeInOutCubic
                const bx = 2 * (1 - e) * e * (x * 0.5) + e * e * x, by = 2 * (1 - e) * e * (y * 0.5 - lift) + e * e * y;
                return { transform: `translate3d(${bx}px,${by}px,0) rotate(${180 * e}deg) scale(${1 + (end - 1) * e})`, opacity: t > 0.9 ? (1 - t) * 10 : 1, offset: t };
            });
            const done = () => el.remove();
            el.animate(frames, { duration: 680, easing: 'linear', fill: 'both' }).finished.then(done, done);
        }

        function runFlights(p) {
            const hand = [...document.querySelectorAll('#my-hand-container .playing-card')];
            hand.forEach((el, i, a) => { const t = i - (a.length - 1) / 2; el.style.setProperty('--rot', (t * 2.2) + 'deg'); el.style.setProperty('--ty', (t * t * 1.5) + 'px'); });
            const n = capFx();
            const len = (gameState.centralDiscard || []).length;
            const added = len > lastCentralLen;
            lastCentralLen = len;
            hideMovingCards();
            if (p.n === 0) { if (n.n > 0 && !reduceMotion) hand.forEach((el, i) => flyFrom(el, n.deck, { delay: i * 90, flip: true, d: 520 })); return; }
            const rotOf = el => parseFloat(el.style.getPropertyValue('--rot')) || 0;
            const top = document.querySelector('#central-discard-slot .playing-card');

            // Kartu tersisa di tangan bergeser halus ke posisi barunya
            if (n.n !== p.n) hand.forEach(el => {
                const old = p.cards.find(c => c.sig === cardSig(el)); if (!old) return;
                const dx = old.rect.left - el.getBoundingClientRect().left;
                if (Math.abs(dx) > 1) el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.34,1.3,.64,1)' });
            });

            if (n.n > p.n) {                                   // aku mengambil kartu
                const oldSigs = new Set(p.cards.map(c => c.sig));
                const el = hand.find(h => !oldSigs.has(cardSig(h))) || hand[hand.length - 1];
                const cid = el.dataset.cid, nowT = Date.now();
                if (cid && nowT - (recentFlights.get(cid) || 0) < 1500) return;   // kartu ini baru saja dianimasikan
                if (cid) { recentFlights.set(cid, nowT); if (recentFlights.size > 40) recentFlights.delete(recentFlights.keys().next().value); }
                const fromDeck = n.deckN < p.deckN;
                moveCard({ kind: 'draw', face: el, from: fromDeck ? p.deck : p.slots[0].rect, to: el.getBoundingClientRect(), w: el.offsetWidth, h: el.offsetHeight,
                    rot: rotOf(el), flip: fromDeck, hide: { sel: '#my-hand-container .playing-card', sig: cardSig(el) } });
                return;
            }

            // Lawan mengambil kartu
            Object.keys(n.opp).forEach(uid => {
                if (!(n.opp[uid] > p.opp[uid])) return;
                const to = seatCardsRect(uid);
                // selalu tertutup: isi kartu tangan lawan tidak boleh terlihat
                flyToSeat(n.deckN < p.deckN ? p.deck : p.slots[0].rect, to);
                playSound('draw', { gain: .45 });
            });

            if (added && top) {                                // siapa pun membuang kartu
                const sig = cardSig(top);
                const mine = p.cards.find(c => c.sig === sig);
                const dp = gameState.players[gameState.lastDiscarderIdx];
                const from = mine ? mine.rect : (n.n < p.n ? p.hand : (dp && seatCardsRect(dp.id)) || p.deck);
                if (!mine && n.n === p.n) playSound('discard', { gain: .5, delay: .3 });
                moveCard({ kind: 'discard', face: top, from, to: top.getBoundingClientRect(), w: top.offsetWidth, h: top.offsetHeight,
                    hide: { sel: '#central-discard-slot .playing-card', sig } });
            }
        }

        // ---- Animasi kemenangan sebelum papan skor ----
        function showWinThen(ranked, done) {
            if (winBusy) return; winBusy = true;
            const w = ranked.find(x => !x.isKnockedOutLoser) || ranked[0];
            const me = w.id === currentUser.uid, perfect = w.evalData && w.evalData.score >= 41;
            playSound(me ? (perfect ? 'victory41' : 'victory') : 'defeat');
            if (reduceMotion) { winBusy = false; done(); return; }
            const ov = document.createElement('div');
            ov.style.cssText = 'position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,rgba(251,191,36,.3),rgba(2,6,23,.93) 62%);cursor:pointer';
            ov.innerHTML = `<div id="wf-crown" style="font-size:76px;line-height:1">👑</div>
                <div style="font-family:'Playfair Display',serif;font-weight:800;color:#fbbf24;font-size:clamp(26px,7vw,46px);margin-top:8px;text-align:center;text-shadow:0 0 24px rgba(251,191,36,.7)">${perfect ? 'SKOR 41 SEMPURNA!' : (me ? 'KAMU MENANG!' : 'PEMENANG')}</div>
                <div style="color:#fff;font-size:20px;font-weight:700;margin-top:6px">${escapeHTML(w.name)}</div>
                <div id="wf-score" style="color:#fde68a;font-size:40px;font-weight:800;margin-top:2px">0</div>`;
            document.body.appendChild(ov);
            ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, fill: 'forwards' });
            ov.querySelector('#wf-crown').animate([{ transform: 'translateY(-160px) rotate(-25deg) scale(.6)', opacity: 0 }, { transform: 'translateY(6px) rotate(4deg) scale(1.08)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 800, delay: 250, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
            const sc = ov.querySelector('#wf-score'), target = Math.round(w.finalScore || 0), t0 = performance.now() + 500;
            (function tick(t) { const k = Math.max(0, Math.min(1, (t - t0) / 900)); sc.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))); if (k < 1 && sc.isConnected) requestAnimationFrame(tick); })(performance.now());
            const cols = ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#ffffff'];
            setTimeout(() => { if (window.VFX) VFX.celebrate(perfect, me); burst(innerWidth / 2, innerHeight * .4, cols, perfect || me ? 80 : 36, 1.2, 1800); if (perfect) { flash('rgba(251,191,36,.75)', 0.9, 1200); shake(9, 600); } }, 500);
            if (perfect) setTimeout(() => burst(innerWidth / 2, innerHeight * .4, ['#fbbf24', '#fff'], 60, 1.5, 1800), 1100);
            let closed = false;
            const close = () => { if (closed) return; closed = true; ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => { ov.remove(); winBusy = false; done(); }; };
            ov.onclick = close; setTimeout(close, perfect ? 3300 : 2500);
        }

        // Voice otomatis saat pergantian giliran sengaja dinonaktifkan.

        const _unused = 0;
        // =========================================================
        // ANIMASI AWAL RONDE: KOCOK (RIFFLE) + BAGI 4 KARTU SEARAH JARUM JAM
        // =========================================================
        let deal = null;          // terisi selama animasi berjalan
        let lastDealKey = '';

        function detectNewDeal() {
            const g = gameState;
            if (!g || g.status !== 'playing') { endDeal(deal); return; }
            const fresh = g.turnCount === 1 && g.turnIndex === 0 && g.turnPhase === 'draw'
                && !(g.centralDiscard || []).length && g.players.every(p => p.hand.length === 4);
            if (!fresh) { endDeal(deal); return; }
            const key = `${roomCode}|${g.players.map(p => p.hand.map(c => c.id).join()).join('|')}`;
            if (key === lastDealKey) return;
            lastDealKey = key;
            endDeal(deal);
            deal = { dealt: {}, total: 0, started: false, nodes: [] };
        }

        // Dipanggil setiap selesai render: sembunyikan kartu yang belum "sampai"
        function applyDealVisibility() {
            if (!deal) return;
            const show = (els, n) => els.forEach((el, i) => { el.style.visibility = i < n ? '' : 'hidden'; });
            gameState.players.forEach(p => {
                const n = deal.dealt[p.id] || 0;
                if (p.id === currentUser.uid) { show(document.querySelectorAll('#my-hand-container .playing-card'), n); return; }
                const t = [...document.querySelectorAll('.turn-timer[data-timer-uid]')].find(e => e.dataset.timerUid === p.id);
                const seat = t && t.closest('.patji-opponent-seat');
                if (seat) show(seat.querySelectorAll('.patji-opponent-cardbacks > *'), n);
            });
            document.getElementById('deck-count').textContent = gameState.deck.length + gameState.players.length * 4 - deal.total;
        }

        function endDeal(d) {
            if (!d || deal !== d) return;
            deal = null;
            d.nodes.forEach(n => n.remove());
            document.getElementById('btn-draw-pile').style.visibility = '';
            document.querySelectorAll('#my-hand-container .playing-card, .patji-opponent-cardbacks > *').forEach(el => { el.style.visibility = ''; });
        }

        async function runDealSequence(d) {
            d.started = true;
            const alive = () => deal === d;
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const anim = (el, frames, opts) => el.animate(frames, { fill: 'forwards', ...opts }).finished.catch(() => {});
            const view = document.getElementById('view-game');
            const add = (css, cls = '') => {
                const el = document.createElement('div');
                el.className = cls; el.style.cssText = css;
                view.appendChild(el); d.nodes.push(el);
                return el;
            };
            const cardAt = (r, z) => add(`position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:${z};pointer-events:none;`, 'card-back');
            try {
                add('position:fixed;inset:0;z-index:80;');   // blokir klik selama animasi
                await wait(250);                             // tunggu layout meja siap
                if (!alive()) return;

                // ---------- 1. KOCOK ----------
                const pile = document.getElementById('btn-draw-pile');
                const r = document.getElementById('draw-pile-top').getBoundingClientRect();
                const count = (gameState.deckCount || 1) > 1 ? 22 : 14;
                pile.style.visibility = 'hidden';
                const slices = Array.from({ length: count }, (_, i) => cardAt(r, 90 + i));
                const k = Math.max(0.6, r.width / 72);       // skala sesuai ukuran dek
                const rest = i => `translate(0px,${-i * 0.4}px) rotate(0deg) scale(1,1)`;
                for (let cycle = 0; cycle < 2 && alive(); cycle++) {
                    const side = i => (i % 2 ? 1 : -1);
                    const split = i => `translate(${side(i) * 48 * k}px,${(-10 - i * 0.55) * k}px) rotate(${side(i) * 16}deg) scale(1,1)`;
                    await Promise.all(slices.map((el, i) => anim(el, [{ transform: rest(i) }, { transform: split(i) }],
                        { duration: 210, delay: Math.floor(i / 2) * 10, easing: 'cubic-bezier(.22,1,.36,1)' })));
                    if (!alive()) return;
                    await Promise.all(slices.map((el, i) => {
                        if (i % 4 === 0) setTimeout(() => { if (alive()) playSound('riffle'); }, i * 16);
                        return anim(el, [
                            { transform: split(i) },
                            { transform: `translate(${side(i) * 15 * k}px,${(-28 - i * 0.5) * k}px) rotate(${side(i) * 5}deg) scale(.96,1.05)`, offset: 0.48 },
                            { transform: `translate(0px,${-i * 0.4}px) rotate(0deg) scale(1.06,.94)`, offset: 0.86 },
                            { transform: rest(i) }
                        ], { duration: 185, delay: i * 16 });
                    }));
                    if (!alive()) return;
                    playSound('discard');
                    burst(r.left + r.width / 2, r.top + r.height / 2, ['#fbbf24', '#fde68a'], 8, 0.5, 600);
                    await wait(75);
                }
                // Potong dek
                await Promise.all(slices.slice(count / 2).map((el, j) => anim(el, [
                    { transform: rest(count / 2 + j) },
                    { transform: `translate(${34 * k}px,${(-22 - j * 0.5) * k}px) rotate(12deg) scale(1.04,.96)`, offset: 0.6 },
                    { transform: `translate(0px,${-j * 0.4}px) rotate(0deg) scale(1.08,.92)`, offset: 0.88 },
                    { transform: rest(j) }
                ], { duration: 280, delay: j * 5 })));
                if (!alive()) return;
                playSound('discard');
                slices.forEach(el => el.remove());
                pile.style.visibility = '';

                // ---------- 2. BAGIKAN ----------
                const many = gameState.players.length > 4;
                for (let round = 0; round < 4; round++) {
                    for (const p of [...gameState.players]) {
                        if (!alive()) return;
                        const mine = p.id === currentUser.uid;
                        const target = () => mine
                            ? document.querySelectorAll('#my-hand-container .playing-card')[round]
                            : null;
                        const tr = mine ? target()?.getBoundingClientRect() : seatCardsRect(p.id);
                        const from = document.getElementById('draw-pile-top').getBoundingClientRect();
                        d.total++;
                        applyDealVisibility();
                        playSound('deal');
                        const land = () => {
                            if (!alive()) return;
                            d.dealt[p.id] = round + 1;
                            applyDealVisibility();
                            const el = target();
                            if (!el) return;
                            el.animate([{ scale: '0 1' }, { scale: '1.08 .94', offset: 0.7 }, { scale: '1 1' }], { duration: 200 });
                            const prev = [...el.parentElement.children].slice(0, round);
                            prev.forEach(c => c.animate([{ translate: '0 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 220 }));
                        };
                        if (tr && tr.width) {
                            const fly = cardAt(from, 100);
                            const dx = tr.left + tr.width / 2 - (from.left + from.width / 2);
                            const dy = tr.top + tr.height / 2 - (from.top + from.height / 2);
                            const dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
                            const bulge = Math.min(68, dist * 0.22);
                            const sc = mine ? tr.width / from.width : 0.34;
                            const rot = mine ? 0 : 180;
                            anim(fly, [
                                { transform: 'translate(0px,0px) rotate(0deg) scale(1,1)' },
                                { transform: `translate(${-ux * 12}px,${-uy * 12 - 5}px) rotate(${-ux * 10}deg) scale(.95,1.05)`, offset: 0.14 },
                                { transform: `translate(${dx * 0.52 - uy * bulge}px,${dy * 0.52 + ux * bulge - 24}px) rotate(${rot * 0.55}deg) scale(${(1 + sc) / 2 * 1.08})`, offset: 0.56 },
                                { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg) ${mine ? 'scale(0,' + sc + ')' : 'scale(' + sc + ')'}` }
                            ], { duration: many ? 275 : 320, easing: 'cubic-bezier(.22,1,.36,1)' }).then(() => { fly.remove(); land(); });
                        } else land();
                        await wait((many ? 82 : 112) + (mine ? 28 : 0));
                    }
                }
                await wait(560);
            } catch (e) {
                console.warn('deal fx', e);
            } finally {
                if (alive()) { endDeal(d); resumeAfterDeal(); }
            }
        }

        // Giliran baru benar-benar dimulai setelah kartu selesai dibagikan
        function resumeAfterDeal() {
            if (!gameState || gameState.status !== 'playing') return;
            if (gameState.hostId === currentUser.uid) {
                const upd = { turnDeadline: Date.now() + getTurnDurationMs() };
                if (gameMode === 'mabar') saveGameStateUpdate(upd);
                else Object.assign(gameState, upd);
            }
            renderGameTable();
            syncTurnCountdown();
            handleBotAutomationIfHost();
        }

        // ---- Audit jumlah kartu: alat bantu mencari bug "kartu di tangan jadi 3" ----
        // Tiap perubahan jumlah kartu dicatat di window.__handLog (25 terakhir). Kalau ada pemain yang kartunya
        // tidak normal (normal = 4; pemain yang sedang fase buang boleh 4-5) -> peringatan + log keluar di Console.
        window.__handLog = window.__handLog || [];
        let _auditSig = '', _auditWarnedSig = '';
        function auditHandSizes() {
            if (!gameState || gameState.status !== 'playing' || !gameState.players) return;
            const ev = gameState.lastEvent || {};
            const sizes = gameState.players.map(p => `${p.name}:${(p.hand || []).length}`).join(' ');
            const sig = [gameState.turnCount, gameState.turnIndex, gameState.turnPhase, sizes, ev.id].join('|');
            if (sig === _auditSig) return;
            _auditSig = sig;
            const active = gameState.players[gameState.turnIndex];
            window.__handLog.push({
                jam: new Date().toLocaleTimeString(), giliran: gameState.turnCount, aktif: active ? active.name : '-', fase: gameState.turnPhase,
                kartu: sizes, event: ev.type ? `${ev.type}/${ev.skillId} oleh ${ev.actorName || '?'} ke ${ev.targetName || '-'}${ev.blocked ? ' (terblokir)' : ''}` : '-'
            });
            if (window.__handLog.length > 25) window.__handLog.shift();
            const bad = gameState.players.filter((p, i) => {
                const n = (p.hand || []).length;
                return (i === gameState.turnIndex && gameState.turnPhase === 'discard') ? (n !== 4 && n !== 5) : n !== 4;
            });
            if (bad.length && sig !== _auditWarnedSig) {
                _auditWarnedSig = sig;
                console.warn('[AUDIT KARTU] jumlah kartu tidak normal:', bad.map(p => `${p.name}=${p.hand.length}`).join(', '), '\n', JSON.stringify(window.__handLog, null, 1));
                showToast('Terdeteksi jumlah kartu tidak normal. Log tersimpan di Console (F12).', 'error');
            }
        }

        // ---- Animasi Pindah Kursi ----
        function seatSnapshot() {
            const snap = new Map();
            ((gameState && gameState.players) || []).forEach(pl => {
                const el = currentUser && pl.id === currentUser.uid ? document.getElementById('my-avatar-badge')
                    : document.querySelector(`#view-game .patji-opponent-seat [data-emote-uid="${CSS.escape(pl.id)}"]`);
                const r = el && el.getBoundingClientRect();
                if (r && r.width) snap.set(pl.id, { el, r, html: el.outerHTML.replace(/ (id|data-emote-uid)="[^"]*"/g, '') });
            });
            return snap;
        }
        let seatOld = new Map();   // posisi avatar sebelum digambar ulang
        function animateSeatSwap(e) {
            const now = seatSnapshot(), centre = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
            const fly = (uid, from, to, back) => {
                const item = now.get(uid); if (!item) return;
                const a = centre(from), b = centre(to), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
                const lift = Math.min(90, len * .3), mx = dx / 2 - dy / len * lift, my = dy / 2 + dx / len * lift;   // lintasan melengkung
                const g = document.createElement('div');
                g.innerHTML = item.html;
                g.style.cssText = `position:fixed;left:${a.x - item.r.width / 2}px;top:${a.y - item.r.height / 2}px;width:${item.r.width}px;height:${item.r.height}px;z-index:96;pointer-events:none;filter:drop-shadow(0 0 14px #38bdf8)`;
                document.body.appendChild(g);
                item.el.style.visibility = 'hidden';
                const frames = [{ transform: 'none' }, { transform: `translate(${mx}px,${my}px) scale(1.25)` }, { transform: `translate(${dx}px,${dy}px)` }];
                if (back) frames.push({ transform: `translate(${dx - mx}px,${dy - my}px) scale(1.25)` }, { transform: 'none' });
                const done = () => { g.remove(); item.el.style.visibility = ''; };
                g.animate(frames, { duration: back ? 1800 : 1000, easing: 'ease-in-out', fill: 'forwards' }).onfinish = done;
            };
            const moved = [...now.keys()].filter(uid => {
                const o = seatOld.get(uid); if (!o) return false;
                const a = centre(o.r), b = centre(now.get(uid).r);
                return Math.hypot(a.x - b.x, a.y - b.y) > 4;
            });
            if (moved.length) moved.forEach(uid => fly(uid, seatOld.get(uid).r, now.get(uid).r));
            else {   // mis. 2 pemain: kursi di layar tetap, tampilkan tukar lalu kembali
                const a = now.get(e.actorId), b = now.get(e.targetId);
                if (a && b) { fly(e.actorId, a.r, b.r, true); fly(e.targetId, b.r, a.r, true); }
            }
        }

        function renderGameTable() {
            const p = capFx();
            const ev = gameState && gameState.lastEvent;
            const swapEv = ev && ev.type === 'use' && ev.skillId === 'seatswap' && !ev.blocked && ev.id !== lastEvtId && Date.now() - (ev.ts || 0) < 15000 ? ev : null;
            if (swapEv) seatOld = seatSnapshot();
            try { auditHandSizes(); } catch (err) { console.warn('audit', err); }
            detectNewDeal();
            if (gameState && gameState.variant === 'barbar') loadCastFrame();
            _renderGameTableOrig();
            applyDealVisibility();
            if (noticeCur) applyBannerNotice();
            try { consumeEvent(); if (!deal) runFlights(p); } catch (err) { console.warn('fx', err); }
            if (deal && !deal.started) runDealSequence(deal);
            if (swapEv) requestAnimationFrame(() => animateSeatSwap(swapEv));
        };

        function _renderGameTableOrig() {
            if (!gameState) return;
            const totalPlayers = gameState.players.length;
            const activePlayer = gameState.players[gameState.turnIndex];
            const isMyTurn = activePlayer && activePlayer.id === currentUser.uid && gameState.status === 'playing';
            if (isMyTurn) playMyTurnVoice();
            const isBarbar = gameState.variant === 'barbar';

            // Tema Meja & Header Badges
            document.getElementById('felt-table-el').classList.toggle('barbar-felt', isBarbar);
            const tableStyle = getTableStyle();
            document.getElementById('view-game').dataset.table = tableStyle;
            if (tableStyle !== 'royal') document.getElementById('felt-table-el').classList.remove('barbar-felt');
            const vBadge = document.getElementById('game-variant-badge');
            if (isBarbar) {
                vBadge.textContent = `BARBAR • ${gameState.deckCount || 1} DEK (${totalPlayers}P)`;
                vBadge.className = 'px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-[10px] font-extrabold text-rose-300 uppercase';
            } else {
                vBadge.textContent = `CASUAL • ${gameState.deckCount || 1} DEK (${totalPlayers}P)`;
                vBadge.className = 'px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-300 uppercase';
            }
            document.getElementById('game-room-badge').textContent = gameMode === 'mabar' ? `ROOM: ${gameState.code}` : 'SOLO';

            // Tombol Tutup Meja (Casual & Barbar)
            document.getElementById('btn-knock-casual').classList.toggle('hidden', gameState.status !== 'playing');
            { const left = (gameState.honestyUntil || 0) - (gameState.turnCount || 1), on = left > 0 && gameState.status === 'playing';
              let hp = document.getElementById('honesty-pill');
              if (on) { if (!hp) { hp = document.createElement('div'); hp.id = 'honesty-pill'; (document.getElementById('table-arena') || document.body).appendChild(hp); } hp.textContent = '⚖️ Kejujuran aktif — kartu terbuka 1 giliran'; }
              else if (hp) hp.remove(); }
            { const kb = document.getElementById('btn-knock-casual'), mk = gameState.players.find(p => p.id === currentUser.uid);
              const blocked = !!(mk && mk.hand.length > 4), off = !isMyTurn; kb.disabled = off;
              kb.classList.toggle('opacity-40', off || blocked); kb.classList.toggle('cursor-not-allowed', off); kb.setAttribute('aria-disabled', off || blocked ? 'true' : 'false');
              kb.title = off ? 'Hanya bisa saat giliranmu' : (blocked ? 'Buang 1 kartu dulu sebelum menutup meja' : '');
              if (off) document.getElementById('modal-knock-confirm').classList.add('hidden'); }

            // Arah Putaran
            const dir = gameState.direction || 1;
            document.getElementById('direction-icon').setAttribute('data-lucide', dir === 1 ? 'rotate-cw' : 'rotate-ccw');
            drawDirectionArrows(dir);
            if (lastKnownDirection !== null && lastKnownDirection !== dir) {
                const arrows = document.getElementById('table-direction-arrows');
                arrows.classList.remove('is-direction-changing');
                void arrows.offsetWidth;
                arrows.classList.add('is-direction-changing');
                window.setTimeout(() => arrows.classList.remove('is-direction-changing'), 850);
            }
            lastKnownDirection = dir;

            // Urutkan pemain relatif dari posisi saya di bawah (index 0)
            let myActualIdx = gameState.players.findIndex(p => p.id === currentUser.uid);
            if (myActualIdx === -1) myActualIdx = 0;
            const myPlayer = gameState.players[myActualIdx];

            const orderedOpponents = [];
            for (let offset = 1; offset < totalPlayers; offset++) {
                const idx = (myActualIdx + offset) % totalPlayers;
                orderedOpponents.push({ player: gameState.players[idx], actualIndex: idx });
            }

            // Reset semua 7 slot kursi lawan
            [1, 2, 3, 4, 5, 6, 7].forEach(s => {
                const el = document.getElementById(`seat-slot-${s}`);
                el.innerHTML = '';
                el.classList.add('hidden');
            });

            const activeSeatSlots = getSeatPositionsForPlayerCount(totalPlayers);
            const compactMode = totalPlayers > 4;

            orderedOpponents.forEach((entry, i) => {
                const slotId = activeSeatSlots[i];
                const slotEl = document.getElementById(`seat-slot-${slotId}`);
                if (!slotEl) return;
                slotEl.classList.remove('hidden');

                const opp = entry.player;
                const isOppTurn = activePlayer && activePlayer.id === opp.id && gameState.status === 'playing';
                const hasShield = (opp.shieldTurns || 0) > 0;
                const honestyOn = !!(gameState.honestyUntil && (gameState.turnCount || 1) < gameState.honestyUntil && gameState.status === 'playing');
                const cardBacks = honestyOn
                    ? opp.hand.map(c => `<div class="honesty-card ${compactMode ? '-ml-7' : '-ml-6'} first:ml-0">${renderCardHTML(c, { size: 'small' })}</div>`).join('')
                    : Array(opp.hand.length).fill(0).map(() =>
                    `<div class="card-back ${compactMode ? 'w-4 -ml-2' : 'w-5 sm:w-6 -ml-2.5'} first:ml-0 shadow"></div>`
                ).join('');

                const oppHasRing = !!(opp.avatar && opp.avatar.ring);
                // Kejujuran (tampilan HP): kartu muncul di atas avatar + chip skor di bawah nama
                const honestyOver = honestyOn ? `<div class="honesty-over">${opp.hand.map(c => `<span class="honesty-mini">${renderCardHTML(c, { size: 'small' })}</span>`).join('')}</div>` : '';
                const honestyScore = honestyOn ? (() => { const ev = calculateRemi41Score(opp.hand); const red = ev.bestSuit === 'H' || ev.bestSuit === 'D'; return `<span class="honesty-score">SKOR ${ev.score} <i class="${red ? 'is-red' : ''}">${ev.bestSuitSymbol}</i></span>`; })() : '';
                                slotEl.innerHTML = `
                    <div class="patji-opponent-seat patji-pbox ${isOppTurn ? 'is-turn' : ''} flex flex-col items-center">
                        ${honestyOver}
                        <div class="patji-opponent-avatar relative mb-1.5">
                            <span class="turn-timer hidden" data-timer-uid="${escapeHTML(opp.id)}"><i data-lucide="timer" class="w-3 h-3"></i><b>0s</b></span>
                            ${oppHasRing ? '<div class="patji-ring-spacer top"></div>' : ''}
                            <div data-emote-uid="${escapeHTML(opp.id)}" data-emote-size="${compactMode ? 'w-14 h-14' : 'w-20 h-20'}" class="patji-avatar-ring rounded-full p-1 ${hasShield ? 'bg-sky-400 shielded-aura' : (isOppTurn ? 'bg-amber-400 active-turn-badge' : 'bg-slate-700/90')} shadow-xl transition">
                                ${renderAvatarSVG(emoteAvatar(opp.id, opp.avatar), compactMode ? 'w-14 h-14' : 'w-20 h-20')}${shieldVeilHTML(opp)}
                            </div>
                            ${oppHasRing ? '<div class="patji-ring-spacer"></div>' : ''}
                            ${hasShield ? '<span class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-sky-500 text-slate-950 flex items-center justify-center shadow"><i data-lucide="shield" class="w-3 h-3"></i></span>' : ''}
                            ${opp.isBot ? `<span class="absolute ${oppHasRing ? 'top-1 left-0' : '-bottom-1 left-1/2 -translate-x-1/2'} text-[8px] bg-sky-600 text-white px-1.5 rounded-full font-extrabold">AI</span>` : ''}
                        </div>
                        <div class="patji-opponent-meta flex flex-col items-center ${compactMode ? 'min-w-[86px]' : 'min-w-[108px] sm:min-w-[126px]'} shadow-xl">
                            <span class="patji-opponent-name text-[11px] sm:text-xs font-bold truncate max-w-[104px]">${escapeHTML(opp.name)}</span>
                            ${honestyScore}
                            <div class="patji-opponent-cardbacks flex items-center justify-center pl-2 my-1">${cardBacks}</div>
                        </div>
                    </div>
                `;
            });

            applyThrowTargets();   // sorotan target lemparan ikut digambar ulang

            // Rendering Buangan — satu tumpukan di samping stok untuk semua mode & jumlah pemain
            layoutArena();
            const takeable = getAvailableTakeableDiscard();
            const centralSlot = document.getElementById('central-discard-slot');
            centralSlot.classList.remove('hidden');
            {
                const cPile = gameState.centralDiscard || [];
                const topCard = cPile.length > 0 ? cPile[cPile.length - 1] : null;
                const canTake = isMyTurn && gameState.turnPhase === 'draw' && topCard !== null && !!takeable;
                const lastD = gameState.players[gameState.lastDiscarderIdx];
                const lastName = lastD ? escapeHTML(lastD.name) : '';
                if (topCard) {
                    centralSlot.innerHTML = `
                        <div class="flex flex-col items-center">
                            <div ${canTake ? 'id="btn-take-central-discard"' : ''} class="relative rounded-lg ${canTake ? 'takeable-discard ring-2 ring-emerald-400' : ''}">
                                ${renderCardHTML(topCard, { size: 'discard' })}
                                ${cPile.length > 1 ? `<span class="absolute -top-1.5 -right-1.5 bg-slate-900 border border-white/20 text-white text-[9px] font-bold px-1.5 rounded-full">${cPile.length}</span>` : ''}
                            </div>
                            <span class="mt-1 text-[9px] ${canTake ? 'bg-emerald-500 text-slate-950 font-extrabold px-2 py-0.5 rounded-full' : 'text-emerald-100/80 bg-black/45 px-1.5 rounded truncate max-w-[90px]'}">
                                ${canTake ? 'AMBIL BUANGAN' : (lastName ? 'Buangan ' + lastName : 'Buangan')}
                            </span>
                        </div>
                    `;
                    if (canTake) centralSlot.querySelector('#btn-take-central-discard').onclick = handleDrawFromPreviousDiscard;
                } else {
                    centralSlot.innerHTML = `
                        <div class="w-14 sm:w-16 md:w-18 aspect-[2.5/3.5] rounded-lg border border-dashed border-white/25 bg-black/25 flex items-center justify-center">
                            <span class="text-[9px] text-white/45 text-center px-1">Buangan<br>Kosong</span>
                        </div>
                    `;
                }
            }

            // Stok Tengah
            document.getElementById('deck-count').textContent = gameState.deck.length;
            const drawBtn = document.getElementById('btn-draw-pile');
            const canDrawDeck = isMyTurn && gameState.turnPhase === 'draw' && gameState.deck.length > 0;
            drawBtn.disabled = !canDrawDeck;
            document.getElementById('draw-hint-badge').classList.toggle('hidden', !canDrawDeck);
            document.getElementById('draw-pile-top').classList.toggle('ring-4', canDrawDeck);
            document.getElementById('draw-pile-top').classList.toggle('ring-amber-400', canDrawDeck);
            drawBtn.classList.toggle('pile-ready', canDrawDeck);

            // Banner Status Giliran Tegas di Panel Bawah & Header
            const bannerBox = document.getElementById('player-turn-banner');
            const bannerDot = document.getElementById('player-turn-dot');
            const bannerText = document.getElementById('center-status-text');
            const headerTurnText = document.getElementById('header-turn-text');
            const myTurnPill = document.getElementById('my-turn-pill');

            if (gameState.status === 'finished') {
                bannerBox.className = "w-full max-w-xl px-4 py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-400 text-center flex items-center justify-center gap-2 shadow-lg";
                bannerDot.className = "w-2 h-2 rounded-full bg-emerald-400 shrink-0";
                bannerText.className = "text-xs sm:text-sm font-extrabold text-emerald-300 tracking-wide";
                bannerText.textContent = "Permainan Selesai!";
                headerTurnText.textContent = "Hasil skor akhir";
                myTurnPill.classList.add('hidden');
            } else if (isMyTurn) {
                myTurnPill.classList.remove('hidden');
                bannerBox.className = "w-full max-w-xl px-4 py-1.5 rounded-xl bg-sky-500/20 border-2 border-sky-400 text-center flex items-center justify-center gap-2 my-turn-banner-active";
                bannerDot.className = "w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping shrink-0";
                bannerText.className = "text-xs sm:text-sm font-black text-sky-200 tracking-wide uppercase";

                if (gameState.turnPhase === 'draw') {
                    bannerText.textContent = takeable
                        ? `GILIRAN KAMU — Ambil Stok Tengah atau Buangan ${(gameState.players[gameState.lastDiscarderIdx] || {}).name || 'Meja'}`
                        : "GILIRAN KAMU — Klik Stok Kartu di Tengah";
                    headerTurnText.textContent = isBarbar ? "Ambil Stok (A/K/Q/J = Gacha Skill!)" : "Fase Ambil Kartu";
                } else {
                    bannerText.textContent = "GILIRAN KAMU — Pilih 1 Kartu untuk Dibuang";
                    headerTurnText.textContent = "Fase Buang Kartu";
                }
            } else {
                myTurnPill.classList.add('hidden');
                bannerBox.className = "w-full max-w-xl px-4 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/90 text-center flex items-center justify-center gap-2";
                bannerDot.className = "w-2 h-2 rounded-full bg-slate-500 shrink-0";
                bannerText.className = "text-xs sm:text-sm font-semibold text-slate-300";
                bannerText.textContent = `Giliran ${activePlayer.name} (${gameState.turnPhase === 'draw' ? 'ambil kartu' : 'buang kartu'})...`;
                headerTurnText.textContent = `Giliran: ${activePlayer.name}`;
            }

            // Profil & Perisai Saya (Kiri Bawah)
            document.getElementById('my-display-name').textContent = myPlayer.name;
            const myTm = document.getElementById('my-turn-timer'); if (myTm) myTm.dataset.timerUid = currentUser.uid;
            const myBoxEl = document.querySelector('.patji-profile-panel'); if (myBoxEl) myBoxEl.classList.toggle('is-turn', !!isMyTurn);
            const myBadgeEl = document.getElementById('my-avatar-badge');
            myBadgeEl.className = `patji-avatar-frame rounded-full ring-2 ${(myPlayer.shieldTurns || 0) > 0 ? 'ring-sky-400 shielded-aura' : (isMyTurn ? 'ring-amber-400 active-turn-badge' : 'ring-amber-400')} shadow-lg shrink-0${(myPlayer.avatar || myAvatar || {}).ring ? ' has-ring' : ''}`;
            myBadgeEl.dataset.emoteUid = currentUser.uid; myBadgeEl.dataset.emoteSize = 'w-20 h-20';
            myBadgeEl.innerHTML = renderAvatarSVG(emoteAvatar(currentUser.uid, myPlayer.avatar || myAvatar), 'w-20 h-20') + shieldVeilHTML(myPlayer);
            const myRole = myPlayer.id === gameState.hostId ? 'HOST' : 'PLAYER';
            document.getElementById('my-player-caption').textContent = `${myRole} • ${myPlayer.hand.length} Kartu`;

            const shieldPill = document.getElementById('my-shield-status');
            if ((myPlayer.shieldTurns || 0) > 0) {
                shieldPill.classList.remove('hidden');
                document.getElementById('my-shield-turns').textContent = `Berlindung (${myPlayer.shieldTurns})`;
            } else {
                shieldPill.classList.add('hidden');
            }
            document.getElementById('my-bonus-pill').classList.toggle('hidden', !myPlayer.riskBonus);

            // Kartu di Tangan Saya
            const canSelectToDiscard = isMyTurn && gameState.turnPhase === 'discard';
            const handContainer = document.getElementById('my-hand-container');
            handContainer.innerHTML = myPlayer.hand.map((card, idx) =>
                renderCardHTML(card, {
                    selectable: canSelectToDiscard,
                    selected: canSelectToDiscard && selectedCardIndex === idx,
                    index: idx,
                    size: 'normal'
                })
            ).join('');

            const handEls = [...handContainer.querySelectorAll('.playing-card')];
            handEls.forEach((el, i) => {
                const t = i - (handEls.length - 1) / 2;
                el.style.setProperty('--rot', (t * 2.2) + 'deg');
                el.style.setProperty('--ty', (t * t * 1.3) + 'px');
                if (canSelectToDiscard) {
                    el.onclick = () => {
                        const idx = parseInt(el.getAttribute('data-card-index'), 10);
                        selectedCardIndex = (selectedCardIndex === idx) ? null : idx;
                        playSound('select');
                        handEls.forEach(c => c.classList.toggle('selected', parseInt(c.getAttribute('data-card-index'), 10) === selectedCardIndex));
                        document.getElementById('btn-discard-selected').disabled = selectedCardIndex === null;
                    };
                }
            });

            document.getElementById('btn-discard-selected').disabled = !(canSelectToDiscard && selectedCardIndex !== null);

            // Skor Sementara (Diperbesar)
            const liveEval = calculateRemi41Score(myPlayer.hand);
            const liveScoreEl = document.getElementById('my-live-score');
            const bestSuitLabelEl = document.getElementById('my-best-suit-label');
            liveScoreEl.textContent = liveEval.score;
            const bsRed = liveEval.bestSuit === 'H' || liveEval.bestSuit === 'D';
            bestSuitLabelEl.innerHTML = `<span class="leading-none ${bsRed ? 'text-rose-500' : 'text-slate-100'}" style="font-size:1.6em;line-height:.5;display:inline-block">${liveEval.bestSuitSymbol}</span>`;

            // Tombol Klaim 41 Standby
            const claim41Btn = document.getElementById('btn-claim-41');
            const canStandbyClaim = gameState.status === 'playing' && myPlayer.hand.length === 4 && liveEval.score >= 41 && hasDeclined41PromptThisHand;
            claim41Btn.classList.toggle('hidden', !canStandbyClaim);

            // Dock Kartu Skill (Desktop Kanan & Mobile)
            const skillDock = document.getElementById('my-skill-dock');
            const skillDockMobile = document.getElementById('my-skill-dock-mobile');
            const skillHintFooter = document.getElementById('skill-hint-footer');

            if (isBarbar) {
                skillDock.classList.remove('hidden');
                skillDockMobile.classList.remove('hidden');
                skillHintFooter.classList.remove('hidden');

                const slotsEl = document.getElementById('my-skill-slots');
                slotsEl.innerHTML = renderSkillSlotsHTML(myPlayer, isMyTurn, false);
                skillDockMobile.innerHTML = renderSkillSlotsHTML(myPlayer, isMyTurn, true);

                document.querySelectorAll('[data-use-skill]').forEach(btn => {
                    btn.onclick = () => useBarbarSkill(parseInt(btn.getAttribute('data-use-skill'), 10));
                });
            } else {
                skillDock.classList.add('hidden');
                skillDockMobile.classList.add('hidden');
                skillHintFooter.classList.add('hidden');
            }

            lucide.createIcons();
            syncTurnCountdown();

            if (gameState.status === 'finished') {
                stopTurnCountdown();
                renderScoreboardModal();
            }
        }

        // =========================================================
        // 18. PAPAN SKOR AKHIR (SCOREBOARD)
        // =========================================================
        function renderScoreboardModal() {
            const modal = document.getElementById('modal-scoreboard');
            if (!modal.classList.contains('hidden')) return;

            document.getElementById('scoreboard-reason').textContent = gameState.endReason || "Permainan selesai!";

            const rankedPlayers = gameState.players.map(p => {
                const finalHand = p.hand.slice(0, 4);
                const evalData = calculateRemi41Score(finalHand);
                const isKnockedOutLoser = gameState.knockedOutId === p.id;
                const earnedRiskBonus = !isKnockedOutLoser && p.riskBonus && evalData.score >= 41;
                const knockPenalty = gameState.knockPenaltyId === p.id ? 10 : 0;
                const finalScore = isKnockedOutLoser ? -999 : (evalData.score + (earnedRiskBonus ? 15 : 0) - knockPenalty);

                return { ...p, finalHand, evalData, isKnockedOutLoser, earnedRiskBonus, knockPenalty, finalScore };
            }).sort((a, b) => (b.finalScore - a.finalScore) || compareHandStrength(plusCards(a.evalData), plusCards(b.evalData)) || compareReached41(a, b));

            if (rankedPlayers.length > 1 && rankedPlayers[0].finalScore === rankedPlayers[1].finalScore) {
                const byCards = compareHandStrength(plusCards(rankedPlayers[0].evalData), plusCards(rankedPlayers[1].evalData)) !== 0;
                document.getElementById('scoreboard-reason').textContent += byCards
                    ? ' Skor seri — pemenang dipilih dari kartu tertinggi.'
                    : ' Skor & kartu identik — pemenang yang lebih dulu mencapai 41.';
            }

            const listEl = document.getElementById('scoreboard-list');
            const myPlace = rankedPlayers.findIndex(p => p.id === currentUser.uid && !p.isBot);
            window.PatjiPoints.init(myAvatar);
            const earned = myPlace < 0 ? 0 : window.PatjiPoints.award(gameState.roundId, myPlace, rankedPlayers.length,
                rankedPlayers.filter(p => !p.isBot).length < 2);

            listEl.innerHTML = rankedPlayers.map((item, rankIdx) => {
                const isWinner = rankIdx === 0 && !item.isKnockedOutLoser;
                const cardsHTML = item.finalHand.map(c => renderCardHTML(c, { size: 'small' })).join('');
                const formulaText = item.evalData.breakdown.map(b =>
                    `<span class="${b.sign === '+' ? 'text-emerald-400' : 'text-rose-400'} font-mono font-bold">${b.sign}${b.points}</span>`
                ).join(' ');

                return `
                    <div class="p-3.5 rounded-2xl border ${item.isKnockedOutLoser ? 'bg-rose-950/40 border-rose-500/60' : (isWinner ? 'bg-amber-500/10 border-amber-400/60' : 'bg-slate-800/70 border-slate-700/80')} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-start gap-3">
                            <div class="relative shrink-0 mt-0.5">
                                ${renderAvatarSVG(item.avatar, 'w-11 h-11', isWinner ? 'ring-2 ring-amber-400' : 'ring-1 ring-slate-600')}
                                <span class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full ${isWinner ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-white'} font-extrabold flex items-center justify-center text-[10px]">
                                    #${rankIdx + 1}
                                </span>
                            </div>
                            <div>
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="font-bold text-white text-sm">${escapeHTML(item.name)}</span>
                                    ${isWinner ? '<span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase">Juara</span>' : ''}
                                    ${rankIdx === myPlace && earned ? `<span class="pts-earned">+${earned} poin</span>` : ''}
                                    ${item.knockPenalty ? '<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">Gagal Tutup Meja -10</span>' : ''}
                                    ${item.isKnockedOutLoser ? '<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">Kalah (Tutup < 41)</span>' : ''}
                                    ${item.earnedRiskBonus ? '<span class="px-2 py-0.5 rounded-full bg-purple-500/30 border border-purple-400 text-purple-200 text-[10px] font-bold">+15 Bonus Nyali</span>' : ''}
                                </div>
                                <div class="text-xs mt-1 bg-slate-950/70 px-2.5 py-1 rounded-lg inline-block">
                                    ${formulaText} = <strong class="text-amber-300">${item.evalData.score}</strong>${item.earnedRiskBonus ? ' (+15)' : ''}${item.knockPenalty ? ' <span class="text-rose-400 font-bold">(-10) = ' + item.finalScore + '</span>' : ''}
                                </div>
                            </div>
                        </div>

                        <div class="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-700/60">
                            <div class="flex gap-1">${cardsHTML}</div>
                            <div class="text-right pl-2">
                                <span class="text-[10px] uppercase text-slate-400 block">Total</span>
                                <span class="text-xl font-extrabold ${item.isKnockedOutLoser ? 'text-rose-400' : (isWinner ? 'text-amber-400' : 'text-white')}">
                                    ${item.isKnockedOutLoser ? 'KALAH' : item.finalScore}
                                </span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            const rematchBtn = document.getElementById('btn-rematch');
            const canRematch = gameMode === 'solo' || gameState.hostId === currentUser.uid;
            rematchBtn.classList.toggle('hidden', !canRematch);
            document.getElementById('btn-back-waiting').classList.toggle('hidden', gameMode !== 'mabar');

            showWinThen(rankedPlayers, () => { if (gameState && gameState.status === 'finished') modal.classList.remove('hidden'); });
            lucide.createIcons();
        }

        // =========================================================
        // 19. EVENT LISTENERS & AVATAR BUILDER
        // =========================================================
        function copyToClipboard(text, msg) {
            const inp = document.createElement('input');
            inp.value = text;
            document.body.appendChild(inp);
            inp.select();
            document.execCommand('copy');
            document.body.removeChild(inp);
            showToast(msg, "success");
        }

        function updateLobbyAvatarPreview() {
            const el = document.getElementById('lobby-avatar-preview');
            if (el) el.innerHTML = renderAvatarSVG(myAvatar, 'w-12 h-12');
            syncPreProfile();
        }

        window.openAvatarModal = () => {
            window.PatjiPoints.init(myAvatar);
            window.PatjiAvatar.openStudio(myAvatar, {
                onTap: () => playSound('select'),
                onSave: (av) => {
                    myAvatar = av;
                    saveAvatarToLocal(myAvatar);
                    updateGenderButtonsUI(myAvatar.gender);
                    updateLobbyAvatarPreview();
                    closeAvatarModal();
                    showToast("Avatar disimpan!", "success");
                }
            });
            lucide.createIcons();
        };
        window.closeAvatarModal = () => document.getElementById('modal-avatar').classList.add('hidden');
        window.showRulesPage = (skill) => {
            document.getElementById('rules-main').classList.toggle('hidden', skill);
            document.getElementById('rules-skill').classList.toggle('hidden', !skill);
            document.getElementById('modal-rules').scrollTop = 0;
        };
        window.openRulesModal = () => { window.showRulesPage(false); document.getElementById('modal-rules').classList.remove('hidden'); lucide.createIcons(); };
        window.closeRulesModal = () => document.getElementById('modal-rules').classList.add('hidden');

        function updateGenderButtonsUI(gender) {
            const maleBtn = document.getElementById('btn-gender-male');
            const femaleBtn = document.getElementById('btn-gender-female');
            if (!maleBtn || !femaleBtn) return;
            if (gender === 'female') {
                femaleBtn.className = "py-1 px-2 rounded-lg border border-pink-400 bg-pink-500/20 text-pink-300 text-[11px] font-bold flex items-center justify-center gap-1 transition";
                maleBtn.className = "py-1 px-2 rounded-lg border border-slate-700 bg-slate-900/80 text-slate-400 hover:text-white text-[11px] font-bold flex items-center justify-center gap-1 transition";
            } else {
                maleBtn.className = "py-1 px-2 rounded-lg border border-blue-400 bg-blue-500/20 text-blue-300 text-[11px] font-bold flex items-center justify-center gap-1 transition";
                femaleBtn.className = "py-1 px-2 rounded-lg border border-slate-700 bg-slate-900/80 text-slate-400 hover:text-white text-[11px] font-bold flex items-center justify-center gap-1 transition";
            }
        }

        window.setPlayerGender = function(gender) {
            const g = gender === 'female' ? 'f' : 'm';
            if (g !== myAvatar.g) myAvatar = window.PatjiAvatar.normalize({ ...myAvatar, g, base: 0 });
            saveAvatarToLocal(myAvatar);
            updateGenderButtonsUI(gender);
            updateLobbyAvatarPreview();
            playSound('select');
        };

        // Lobby Controls
        document.getElementById('select-variant-casual').onclick = () => { selectedVariant = 'casual'; updateLobbySetupUI(); };
        document.getElementById('select-variant-barbar').onclick = () => { selectedVariant = 'barbar'; updateLobbySetupUI(); };
        document.getElementById('btn-deck-1').onclick = () => { selectedDeckCount = 1; updateLobbySetupUI(); };
        document.getElementById('btn-deck-2').onclick = () => { selectedDeckCount = 2; updateLobbySetupUI(); };
        document.getElementById('btn-style-standard').onclick = () => { selectedDeckStyle = 'standard'; updateLobbySetupUI(); };
        document.getElementById('btn-style-wayang').onclick = () => { selectedDeckStyle = 'wayang'; updateLobbySetupUI(); };
        document.getElementById('btn-style-animal').onclick = () => { selectedDeckStyle = 'animal'; updateLobbySetupUI(); };

        // UI Patch v0.1 — Dropdown Jumlah Dek & Tipe Deck (Bot + Room)
        // Changelog: v0.1 dropdown menggantikan tombol; tombol lama tetap ada (hidden) agar logika lama tidak rusak;
        //            label tombol Create Room dibuat tetap "Create Room".
        ['select-deck-count', 'room-select-deck-count'].forEach(id => {
            document.getElementById(id).onchange = (e) => { selectedDeckCount = parseInt(e.target.value, 10) === 2 ? 2 : 1; updateLobbySetupUI(); };
        });
        ['select-deck-style', 'room-select-deck-style'].forEach(id => {
            document.getElementById(id).onchange = (e) => { selectedDeckStyle = DECK_STYLES.includes(e.target.value) ? e.target.value : 'standard'; updateLobbySetupUI(); };
        });
        ['select-table-style', 'room-select-table-style'].forEach(id => {
            document.getElementById(id).onchange = (e) => { selectedTableStyle = TABLE_STYLES.includes(e.target.value) ? e.target.value : 'royal'; updateLobbySetupUI(); };
        });

        document.getElementById('btn-create-room').onclick = createMabarRoom;
        document.getElementById('btn-join-room').onclick = joinMabarRoom;
        document.getElementById('btn-start-solo').onclick = startSoloMode;

        document.getElementById('btn-leave-waiting').onclick = () => leaveRoomToLobby(false);
        document.getElementById('btn-exit-game').onclick = () => leaveRoomToLobby(false);
        document.getElementById('btn-scoreboard-home').onclick = () => leaveRoomToLobby(false);

        document.getElementById('btn-add-bot').onclick = addBotToWaitingRoom;
        document.getElementById('waiting-players-list').addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-remove-bot]');
            if (btn) { removeBotFromWaitingRoom(btn.dataset.removeBot); return; }
            const kick = ev.target.closest('[data-kick]');
            if (kick) kickPlayerFromRoom(kick.dataset.kick);
        });
        document.getElementById('btn-start-mabar').onclick = startMatch;
        document.getElementById('btn-rematch').onclick = startMatch;
        document.getElementById('btn-back-waiting').onclick = goBackToWaitingRoom;

        document.getElementById('btn-copy-code').onclick = () => { if (roomCode) copyToClipboard(roomCode, `Kode ${roomCode} disalin!`); };
        // Undang lewat WhatsApp
        const waBtn = document.createElement('button');
        waBtn.type = 'button';
        waBtn.className = 'wa-invite';
        waBtn.textContent = 'WhatsApp';
        waBtn.onclick = () => {
            if (!roomCode) return;
            const link = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
            window.open('https://wa.me/?text=' + encodeURIComponent(`Ayo main 41 bareng! Kode meja ${roomCode}: ${link}`), '_blank', 'noopener');
        };
        document.getElementById('btn-copy-link').after(waBtn);

        // Petunjuk untuk 2 ronde pertama, dan misi harian di lobi
        const hint = document.createElement('div');
        hint.className = 'coach-hint';
        document.body.appendChild(hint);
        setInterval(() => {
            let text = '';
            const home = document.getElementById('lobby-step-home'), lobby = document.getElementById('view-lobby');
            const inLobby = !lobby.classList.contains('hidden') && !home.classList.contains('hidden');
            if (inLobby) {
                const q = window.PatjiPoints.mission();
                text = `Misi hari ini: main ${Math.min(q.played, 3)}/3 (+100) · menang ${Math.min(q.won, 1)}/1 (+100)`;
            } else if (gameState && gameState.status === 'playing' && window.PatjiPoints.rounds() < 2 &&
                currentUser && (gameState.players[gameState.turnIndex] || {}).id === currentUser.uid) {
                if (gameState.turnPhase === 'draw') text = 'Giliranmu: ambil 1 kartu dari Stok atau Buangan.';
                if (gameState.turnPhase === 'discard') text = 'Buang 1 kartu. Kumpulkan satu jenis untuk mendekati 41.';
            }
            hint.classList.toggle('home', inLobby);
            if (hint.textContent !== text) hint.textContent = text;
        }, 500);

        document.getElementById('btn-copy-link').onclick = () => { if (roomCode) copyToClipboard(`${window.location.origin}${window.location.pathname}?room=${roomCode}`, "Link mabar disalin!"); };

        document.getElementById('btn-draw-pile').onclick = handleDrawFromDeck;
        document.getElementById('btn-discard-selected').onclick = handleDiscardCard;
        document.getElementById('btn-claim-41').onclick = handleClaim41;

        document.getElementById('btn-knock-casual').onclick = openKnockConfirmModal;
        document.getElementById('btn-cancel-knock').onclick = () => document.getElementById('modal-knock-confirm').classList.add('hidden');
        document.getElementById('btn-confirm-knock').onclick = executeCasualKnockStop;

        // ---- Jendela Pengaturan (gerigi di lobby & di arena) ----
        (function initSettingsModal() {
            const modal = document.getElementById('modal-settings');
            const sfxOn = document.getElementById('set-sfx-on'), sfxRange = document.getElementById('set-sfx-vol');
            const voiceOn = document.getElementById('set-voice-on'), voiceRange = document.getElementById('set-voice-vol');
            const rowSfx = document.getElementById('row-sfx'), rowVoice = document.getElementById('row-voice');
            const emoteVoiceOn = document.getElementById('set-emote-voice-on'), rowEmoteVoice = document.getElementById('row-emote-voice');
            const botSpeedSel = document.getElementById('set-bot-speed');
            const musicOn = document.getElementById('set-music-on'), musicRange = document.getElementById('set-music-vol');
            const rowMusic = document.getElementById('row-music');
            if (!modal || !sfxOn) return;

            function syncUI() {
                musicOn.checked = musicEnabled;   musicRange.value = Math.round(musicVol * 100);
                rowMusic.classList.toggle('is-off', !musicEnabled);
                sfxOn.checked = soundEnabled;     sfxRange.value = Math.round(sfxVol * 100);
                voiceOn.checked = voiceEnabled;   voiceRange.value = Math.round(voiceVol * 100);
                rowSfx.classList.toggle('is-off', !soundEnabled);
                rowVoice.classList.toggle('is-off', !voiceEnabled);
                if (botSpeedSel) botSpeedSel.value = botSpeed;
                if (emoteVoiceOn) { emoteVoiceOn.checked = emoteVoiceEnabled; rowEmoteVoice.classList.toggle('is-off', !emoteVoiceEnabled); }
            }
            function previewVoice() {   // contoh suara karakter saat slider dilepas
                playCharacterVoice('hahaha.MP3');
            }
            const open = () => { syncUI(); modal.classList.remove('hidden'); lucide.createIcons(); };
            const close = () => modal.classList.add('hidden');

            document.getElementById('btn-settings').onclick = open;
            document.getElementById('btn-settings-lobby').onclick = open;
            musicOn.addEventListener('change', () => { musicEnabled = musicOn.checked; saveSettings(); syncUI(); updateMusic(); });
            musicRange.addEventListener('input', () => { musicVol = musicRange.value / 100; applyMusicVolume(); saveSettings(); });
            document.getElementById('btn-close-settings').onclick = close;
            document.getElementById('btn-done-settings').onclick = close;
            modal.addEventListener('click', (ev) => { if (ev.target === modal) close(); });
            document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !modal.classList.contains('hidden')) close(); });

            sfxOn.addEventListener('change', () => { soundEnabled = sfxOn.checked; applySfxVolume(); saveSettings(); syncUI(); if (soundEnabled) playSound('select'); });
            sfxRange.addEventListener('input', () => { sfxVol = sfxRange.value / 100; applySfxVolume(); saveSettings(); });
            sfxRange.addEventListener('change', () => playSound('select'));
            voiceOn.addEventListener('change', () => {
                voiceEnabled = voiceOn.checked;
                if (!voiceEnabled && activeCharacterVoice) { activeCharacterVoice.pause(); activeCharacterVoice.currentTime = 0; activeCharacterVoice = null; }
                saveSettings(); syncUI(); previewVoice();
            });
            voiceRange.addEventListener('input', () => {
                voiceVol = voiceRange.value / 100;
                if (voiceVol <= 0 && activeCharacterVoice) { activeCharacterVoice.pause(); activeCharacterVoice.currentTime = 0; activeCharacterVoice = null; }
                saveSettings();
            });
            voiceRange.addEventListener('change', previewVoice);
            if (botSpeedSel) botSpeedSel.addEventListener('change', () => { botSpeed = botSpeedSel.value; saveSettings(); });
            if (emoteVoiceOn) emoteVoiceOn.addEventListener('change', () => { emoteVoiceEnabled = emoteVoiceOn.checked; saveSettings(); syncUI(); refreshEmoteMenu(); });
        })();

        function seedAmbient() {
            const el = document.getElementById('view-lobby');
            if (!el) return;
            const syms = ['♠', '♥', '♦', '♣'];
            for (let i = 0; i < 8; i++) {
                const s = document.createElement('span');
                s.className = 'ambient-suit';
                s.textContent = syms[i % 4];
                s.style.left = (5 + i * 12) + '%';
                s.style.fontSize = (32 + (i * 11) % 42) + 'px';
                s.style.animationDuration = (15 + (i * 4) % 12) + 's';
                s.style.animationDelay = (-i * 2.5) + 's';
                el.insertBefore(s, el.firstChild);
            }
        }

        // Modul ini memakai top-level await (impor Firebase dinamis), jadi bisa selesai dievaluasi SETELAH DOMContentLoaded.
        // Pasang pemicu hanya kalau dokumen masih dimuat; kalau tidak, jalankan langsung.
        const bootGame = () => {
            updateGenderButtonsUI(myAvatar.gender || 'male');
            updateLobbyAvatarPreview();
            updateLobbySetupUI();
            lucide.createIcons();
            seedAmbient();
            initFirebase();
        };
        if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', bootGame);
        else bootGame();
