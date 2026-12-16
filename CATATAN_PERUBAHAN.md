# Catatan perubahan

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
