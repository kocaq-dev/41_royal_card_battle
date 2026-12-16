# Build ulang css/tailwind.css

Game memakai Tailwind v3 yang dikompilasi statis (bukan CDN runtime). Jalankan ulang kalau menambah kelas Tailwind baru
di `index.html` atau file JS:

```bash
mkdir tw && cd tw && npm init -y && npm i tailwindcss@3.4.17
cat > tailwind.config.js <<'CFG'
module.exports = {
  content: ["../index.html", "../js/app-module.js", "../js/app.js", "../js/avatar.js", "../js/sfx.js", "../vfx/*.js"],
  theme: { extend: {} }, plugins: []
};
CFG
printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > in.css
npx tailwindcss -c tailwind.config.js -i in.css -o ../css/tailwind.css --minify
```

Catatan: jangan menyusun nama kelas secara dinamis (mis. `'bg-' + warna`); tulis nama kelas utuh supaya terdeteksi saat build.

`js/lucide.min.js` adalah lucide v0.468.0 (`npm i lucide@0.468.0`, ambil `dist/umd/lucide.min.js`).
