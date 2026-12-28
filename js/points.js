/* Poin & toko. Sementara disimpan di perangkat (localStorage); saat login sudah ada, cukup ganti load() dan save(). */
(() => {
    const KEY = 'patji_wallet_v1';
    const TABLE = { 2: [150, 20], 3: [200, 80, 20], 4: [300, 150, 70, 20], 5: [300, 180, 110, 60, 20],
        6: [300, 200, 130, 80, 40, 20], 7: [300, 210, 145, 100, 65, 40, 20], 8: [300, 220, 160, 120, 90, 60, 40, 20] };
    const BOT_RATE = 0.25, BOT_DAILY_CAP = 200;
    // Nomor ring 1-8: motif 1500, 9-16: motif 3000, 17-24: polos 500 (17 dan 18 gratis)
    const PRICE = {
        ring: n => !n || n === 17 || n === 18 ? 0 : n <= 8 ? 1500 : n <= 16 ? 3000 : 500,
        anim: n => [0, 800, 800, 1500, 1500, 1500, 2500, 2500, 5000, 5000, 5000][n] || 0
    };
    let memory = null;
    function load() {
        let w = memory;
        try { w = JSON.parse(localStorage.getItem(KEY)) || w; } catch (e) { /* pakai cadangan di memori */ }
        return w || { balance: 0, owned: [], claimed: {}, day: '', botToday: 0 };
    }
    function save(w) {
        memory = w;
        try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) { /* penyimpanan diblokir */ }
    }
    // Pemain lama tetap memiliki banner & animasi yang sedang dipakai (hanya sekali, saat dompet dibuat)
    function init(avatar) {
        const w = load();
        if (w.ready) return;
        ['ring', 'anim'].forEach(k => { if (avatar && avatar[k]) w.owned.push(k + ':' + avatar[k]); });
        w.ready = true;
        save(w);
    }
    const owns = (kind, n) => !PRICE[kind](n) || load().owned.includes(kind + ':' + n);
    function buy(kind, n) {
        const w = load(), price = PRICE[kind](n);
        if (owns(kind, n)) return true;
        if (w.balance < price) return false;
        w.balance -= price;
        w.owned.push(kind + ':' + n);
        save(w);
        return true;
    }
    // Satu ronde hanya dihitung sekali; pemanggilan ulang mengembalikan angka yang sama
    function award(roundId, place, tableSize, vsBotsOnly) {
        const w = load();
        if (!roundId || !TABLE[tableSize]) return 0;
        if (roundId in w.claimed) return w.claimed[roundId];
        let pts = TABLE[tableSize][place] || 0;
        if (vsBotsOnly) {
            const today = new Date().toDateString();
            if (w.day !== today) { w.day = today; w.botToday = 0; }
            pts = Math.min(Math.round(pts * BOT_RATE), BOT_DAILY_CAP - w.botToday);
            w.botToday += pts;
        }
        const m = today(w);
        m.played++;
        if (place === 0) m.won++;
        if (m.played === 3) w.balance += 100;
        if (place === 0 && m.won === 1) w.balance += 100;
        w.rounds = (w.rounds || 0) + 1;
        w.balance += pts;
        w.claimed[roundId] = pts;
        Object.keys(w.claimed).slice(0, -50).forEach(id => delete w.claimed[id]);
        save(w);
        return pts;
    }
    // Misi harian: main 3 ronde (+100) dan menang 1 ronde (+100)
    function today(w) {
        const d = new Date().toDateString();
        if (!w.mission || w.mission.day !== d) w.mission = { day: d, played: 0, won: 0 };
        return w.mission;
    }
    const mission = () => today(load());
    const rounds = () => load().rounds || 0;
    window.PatjiPoints = { mission, rounds, init, owns, buy, award, price: (kind, n) => PRICE[kind](n), balance: () => load().balance };
})();
