# 41 Card Battle — Reimagined

## Menjalankan game di Windows
1. Ekstrak seluruh ZIP ke sebuah folder.
2. Klik dua kali **`Start Game.bat`**.
3. Browser akan membuka `http://127.0.0.1:8765/`.
4. Biarkan jendela server tetap terbuka selama game dimainkan.
5. Untuk menghentikan server, tekan `Ctrl+C` pada jendela server.

Launcher menggunakan PowerShell bawaan Windows; Python tidak diperlukan.

## Koneksi dan fitur online
Game memuat beberapa library dari CDN dan menggunakan Firebase untuk fitur online/multiplayer. Koneksi internet diperlukan untuk layanan tersebut. Jika Firebase tidak tersedia, kode game memiliki jalur fallback lokal/solo. Alur gameplay dan multiplayer tetap perlu diuji langsung.

## Struktur
- `index.html` — markup game dan lobby
- `css/main.css` — stylesheet dan lapisan desain UI baru
- `js/app.js` — JavaScript non-module
- `js/app-module.js` — JavaScript module dan integrasi Firebase
- `server.ps1` — server lokal PowerShell untuk preview localhost
- `Start Game.bat` — launcher Windows
- `assets/characters/` — artwork empat gadis chibi lobby dan empat deck karakter (Ruby/Heart, Violet/Spade, Amber/Diamond, Emerald/Club)
- `assets/` — folder aset lainnya

## Status build
Redesign saat ini berfokus pada lobby awal. Empat deck karakter dapat dipilih dari panel koleksi; pilihan disimpan di browser dan dipakai sebagai punggung kartu pada meja permainan. Logic permainan yang ada dipertahankan; perubahan tampilan tidak dimaksudkan mengubah aturan, skor, skill, atau alur multiplayer. Build ini sudah diperiksa secara sintaks untuk kedua file JavaScript, tetapi gameplay penuh dan tampilan di Windows pengguna belum tervalidasi.

## GitHub Pages
Untuk publikasi web, upload isi folder ini ke repository dan publish dari root yang berisi `index.html`. `Start Game.bat` dan `server.ps1` hanya untuk preview lokal Windows.


## Tampilan awal
Saat game dibuka, pemain langsung masuk ke lobby utama (Beranda). Layar judul/perantara dilewati; menu Bermain dan Buat Room tetap tersedia dari lobby.


## Lobby art (update terbaru)
Layar awal memakai gambar logo + 3 tombol dari `assets/lobby/` (hero, tagline, btn-quick, btn-room, btn-join; semua webp transparan hasil potongan gambar asli). Quick Play membuka pengaturan VS Bot, Buat Room membuka pengaturan room, Gabung Room membuka kolom kode. CSS-nya ada di bagian paling bawah `css/main.css` ("LOBBY ART"). Mau ganti gambar? Timpa file di `assets/lobby/` dengan nama yang sama.

## Efek suara (SFX)
- Mesin pemutar: `js/sfx.js`. File suara: `assets/sfx/fx/` (boleh ditimpa rekaman sendiri dengan nama sama).
- Membuat ulang suara: `python3 tools/make_sfx.py` (butuh numpy, scipy, ffmpeg). Nada mengikuti BGM (G mayor).
- Jika memakai Git di Windows: `git mv -f assets/sfx/oke-giliranku.MP3 assets/sfx/oke-giliranku.mp3`
