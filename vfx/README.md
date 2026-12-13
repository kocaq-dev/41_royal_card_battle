# Folder VFX
Semua efek visual ada di folder ini, terpisah dari logika game.

| File | Isi |
|---|---|
| `vfx.config.js` | Pengaturan: `intensity` (1 normal, 1.35 default, 2 maksimal), shake, ambient, titleSlam, fireworks |
| `core.js` | Mesin partikel canvas (glow, streak, ring, hex, rays, beam, flare, bolt, star, confetti) |
| `organic.js` | Asap, api, pita cahaya, bulu, serta sinematik Iblis & Dewa |
| `gacha.js` | Charge sebelum kartu dibalik, partikel latar, reveal Common → Legendary |
| `skills.js` | Animasi cast skill ke lawan: banner → proyektil dari kartu pop-up ke target → dampak → efek khas skill → callout / kartu mini terbang |
| `gacha-proto.html` | Animasi gacha penuh, dimuat sebagai iframe oleh `js/app-module.js`. Kode prototipe tidak diubah; adaptasi game ada di blok "Jembatan ke game" di akhir berkas |
| `extras.js` | Confetti, kembang api, teks besar EPIC/LEGENDARY, perayaan menang |
| `vfx.css` | Kartu gacha melayang/berkilau, hologram, aura kartu skill, gaya title slam, gaya animasi cast skill (proyektil, banner, kubah, segel, pusaran, dll.) |

Urutan muat di `index.html`: config → core → gacha → skills → extras (core harus lebih dulu).
Menambah skill baru: tambahkan entri warna/ikon di `DEF` dan satu `case` di fungsi `go()` pada `skills.js`.
Memperbarui gacha: ganti isi prototipe di `gacha-proto.html`, lalu pertahankan blok "Jembatan ke game" di akhir berkas.
Menonaktifkan semua VFX: hapus 5 baris `vfx/...` di `index.html` (game tetap jalan dengan efek lama).
Titik sambung ke game ada di `js/app-module.js` (cari `window.VFX`).

Skill yang punya efek: shield, peek, skip, reverse, impostor (alias swap), thief, devil, wizard (Pesulap), god (Dewa), honesty (Kejujuran). Tier rarity: common, rare, epic, legendary, mythic.
