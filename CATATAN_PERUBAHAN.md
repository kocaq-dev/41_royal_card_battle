# Catatan perubahan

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
