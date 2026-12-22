# Catatan perubahan

## v2.5 - Animasi lempar emot per barang
- Tiap barang punya profil sendiri di `THROW_ITEMS`: gaya terbang (kecepatan, tinggi lengkung, putaran, oleng, jejak), efek kena (partikel, noda, teks komik, bintang pusing, ledakan), reaksi avatar, dan suara.
- Tomat: SPLAT + noda merah menetes. Sandal: terbang datar cepat, PLAK + bintang berputar. Telur: oleng, CRACK + kuning telur. Bunga: pelan, kelopak & hati, avatar loncat senang. Kopi: cipratan + uap, avatar gemetar. Petasan: sumbu menyala 0,65 dtk lalu BOOM, avatar menghitam, guncang/kilat ringan hanya di layar penerima.
- Suara disintesis lewat WebAudio (`SFX.synth`) tanpa file baru. Mode kurangi-animasi tetap terbang versi tenang; layar kecil memakai setengah partikel. Format data Firestore tidak berubah.

## v2.4 - Fix bug 3 kartu, animasi masuk ganda, render lebih ringan
- **Kartu jadi 3**: (1) timeout otomatis host membuang kartu lagi saat pemain masih di dialog "Menang 41 / Lanjut" (tangan sudah 4, fase masih `discard`); sekarang timeout hanya memajukan giliran, dan deadline diperpanjang selama dialog. (2) Bot buang kini memakai tangan TERBARU dan wajib 5 kartu. (3) Buang manual ditolak jika tangan sudah 4. (4) Penjaga di `saveGameStateUpdate`: tulisan dengan tangan <4 / >5 (atau non-giliran bukan 4) ditolak + log `[GUARD KARTU]` di Console + sinkron ulang.
- **Animasi masuk 2x**: snapshot server lama (mis. tulisan `turnDeadline` tanpa `rev`) tadinya mengembalikan tampilan ke sebelum kartu diambil, lalu snapshot berikutnya menganimasikan kartu itu lagi. Snapshot yang lebih lama dari langkah optimistik kini diabaikan. Kartu juga membawa `data-cid` (id unik) sehingga dua kartu kembar (mis. 2 As Sekop di mode 2 dek) tidak tertukar/ter-hide bersamaan, plus anti-animasi ganda per kartu (1,5 dtk).
- **Optimasi**: snapshot yang hanya mengubah `rev/updatedAt/turnDeadline` tidak lagi membongkar ulang seluruh arena (avatar, kursi lawan, tangan, ikon).


- **Animasi lempar tidak hilang saat "kurangi animasi" aktif**: sebelumnya proyektil dilewati sama sekali; sekarang tetap terbang (450 ms, tanpa putar/zoom/jejak/partikel).

- **Ambil/buang kartu multiplayer tanpa delay**: langkah biasa (ambil stok, ambil buangan, buang kartu) langsung tampil di layar, lalu disimpan ke
  Firestore di belakang layar (antrean berurutan supaya `rev` tidak bentrok). Kalau server menolak/gagal, meja diambil ulang dari server.
  Snapshot yang isinya sama persis dengan yang sudah tampil tidak menggambar ulang arena. Flag `OPTIMISTIC_SAVE` di `app-module.js`
  (ubah ke `false` untuk kembali ke perilaku lama). Akhir permainan, skill, dan 41 tetap lewat jalur transaksi lama.

- **Fix timer multiplayer (kartu terbuang sendiri saat sisa waktu masih ada)**: `turnDeadline` ditulis dengan jam perangkat penulis tetapi dibaca
  dengan jam perangkat lain, jadi selisih jam beberapa detik membuat host menganggap waktu pemain sudah habis. Sekarang sisa waktu dihitung dari
  `turnDeadline - updatedAt` (jam penulis yang sama) lalu dipasang ke jam lokal. Host juga menunggu 4 dtk sebelum mengambil alih giliran pemain
  manusia lain, dan deteksi host macet memakai deadline lokal.

- **Menu Emot & Lempar Barang di profil sendiri**: tombol 😀 mengambang dihapus. Ketuk avatar/nama sendiri (lencana 💬) untuk membuka menu
  di atas profil, dengan 2 tab: **Emot** (quick chat lama, tidak berubah) dan **Lempar Barang**.
- **Lempar Barang**: pilih barang (🍅 🩴 🥚 🌹 ☕ 💣), semua lawan menyala merah "🎯 LEMPAR", ketuk lawan, proyektil melengkung terbang dan
  meledak di avatar target. Terlihat oleh **semua pemain** (disinkronkan lewat field `throws.{uid}` di dokumen room, sama seperti `emotes`).
  Cooldown 4 dtk, bisa dimatikan (tab Lempar Barang > "Lemparan pemain lain"), dibisukan bersama pemain yang dibisukan, menghormati
  `prefers-reduced-motion`. Bot membalas dengan emote kecil (hanya host yang menulisnya). Murni visual, tidak mempengaruhi permainan.
  Aturan Firestore tidak perlu diubah (aturan yang disarankan hanya memeriksa bentuk dokumen).

- **Kejujuran**: kartu terbuka sampai giliran pemain berikutnya selesai (`HONESTY_TURNS = 2`).
- **Emote / quick chat**: bubble di dekat avatar pengirim (nama + emoji + kalimat), suara emote terpisah (Pengaturan > Suara Emote),
  cooldown suara 10 dtk, bisa bisukan per pemain, voice emote tidak lagi memakai klip skill.
- **Alarm timer**: sisa <= 5 dtk, hanya untuk pemain yang giliran: bunyi `alarm.mp3`, getar, ikon jam, tepi layar merah.
- **Sinkronisasi**: `rev` + transaksi untuk semua tulisan penting; tulisan basi ditolak.
- **Solo offline**: Firebase dimuat dinamis (batas 8 dtk); kalau gagal, game masuk mode Solo.
- **Host migration**: host macet -> pemain lain mengambil alih (urutan kursi, 6 dtk + 4 dtk per urutan).
- **Bot mikir**: jeda berpikir bervariasi (watak bot, pilihan tipis, ragu), bubble "Hmm…", pengaturan Kecepatan Bot (Cepat/Normal/Santai).
- **Tailwind statis** (`css/tailwind.css`) dan **lucide lokal** (v0.468.0); tanpa CDN runtime. Cara build: `tools/build-tailwind.md`.
- **Gambar punggung kartu**: URL absolut (tidak lagi 404 `css/assets/...`).
- **Keseimbangan skill**: Tukar Kursi -> Common, Cermin -> Common (keduanya kini jatuh dari J/Q/K), Pemulung -> Rare (hanya dari As).
  Bobot As: Impostor 30, Pencuri 20, Kejujuran 14, Pemulung 14, Iblis 10, Pesulap 9, Dewa 3.
