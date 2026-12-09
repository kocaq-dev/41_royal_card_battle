# Folder VFX
Semua efek visual ada di folder ini, terpisah dari logika game.

| File | Isi |
|---|---|
| `vfx.config.js` | Pengaturan: `intensity` (1 normal, 1.35 default, 2 maksimal), shake, ambient, titleSlam, fireworks |
| `core.js` | Mesin partikel canvas (glow, streak, ring, hex, rays, beam, flare, bolt, confetti) |
| `gacha.js` | Charge sebelum kartu dibalik, partikel latar, reveal Common → Legendary |
| `skills.js` | Efek unik tiap skill (shield, peek, skip, reverse, swap, thief, devil) |
| `extras.js` | Confetti, kembang api, teks besar EPIC/LEGENDARY, perayaan menang |
| `vfx.css` | Kartu gacha melayang/berkilau, hologram, aura kartu skill, gaya title slam |

Urutan muat di `index.html`: config → core → gacha → skills → extras (core harus lebih dulu).
Menambah skill baru: tambahkan fungsi baru di objek `fx` pada `skills.js`.
Menonaktifkan semua VFX: hapus 5 baris `vfx/...` di `index.html` (game tetap jalan dengan efek lama).
Titik sambung ke game ada di `js/app-module.js` (cari `window.VFX`).

Skill yang punya efek: shield, peek, skip, reverse, impostor (alias swap), thief, devil, wizard (Pesulap), god (Dewa), honesty (Kejujuran). Tier rarity: common, rare, epic, legendary, mythic.
