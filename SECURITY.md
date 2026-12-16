# Catatan keamanan (multiplayer online)

## Yang perlu kamu tahu
1. **Semua kartu semua pemain ada di satu dokumen room** (`players[].hand`). Setiap klien menerima dokumen itu utuh, jadi
   siapa pun yang membuka DevTools bisa melihat tangan lawan. Skill Penerawang / Kejujuran dan "rahasia tangan" tidak
   benar-benar rahasia untuk pemain yang mau curang. Aturan Firestore **tidak bisa** memperbaikinya selama tangan masih di dokumen yang sama.
2. **Logika permainan berjalan di klien.** Klien yang dimodifikasi bisa menulis state apa pun (mis. menang langsung).
3. `apiKey` Firebase di `app-module.js` itu memang publik by design. Perlindungan sebenarnya adalah **Firestore Rules**.
   Repo ini tidak berisi rules; `firestore.rules.suggested` hanya usulan awal (belum diuji).

## Yang sudah diperbaiki sesi ini
- Tulisan yang mengubah `players` memakai **versi dokumen (`rev`) + transaksi**; tulisan basi ditolak (bukan menimpa).
- Join / tambah-hapus bot / kick / mulai ronde / keluar room juga atomik terhadap data terbaru di server.

## Perbaikan penuh (pekerjaan besar, perlu keputusan kamu)
- Simpan tangan tiap pemain di `remi41_rooms/{code}/private/{uid}` (hanya terbaca oleh pemilik) dan jalankan aksi lewat
  **Cloud Functions** (`applyAction`) yang memvalidasi giliran, kartu, dan skill. Penerawang/Pencuri/Impostor jadi aksi server.
- Membutuhkan paket Blaze (Cloud Functions) dan menulis ulang sebagian besar logika skill.
