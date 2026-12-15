# WIP Packaging Control — PT. Kyoraku Blowmolding Indonesia (PT. KBI)

Aplikasi **WIP Packaging Control** berarsitektur **Hybrid (Google Sheets + GitHub/Vercel)** dengan dukungan penuh **PWA (Progressive Web App)** untuk memantau sirkulasi packaging WIP lintas pabrik (**KBI Plant-1** & **KBI Plant-2**), abnormality ke customer, serta **Stock Opname** detail per station (`Empty Area`, `Blowmolding`, `Storage`, `Finishing`).

---

## 1. Alur Bisnis & Fitur Utama

1. **Live Monitor Packaging (Halaman Utama):**
   - Ringkasan stok packaging secara real-time di **KBI Plant-1**, **KBI Plant-2**, **Abnormality Customer** (dengan indikator SLA), dan **Rusak / Hilang**.
   - Breakdown posisi detail berdasarkan hasil **Stock Opname terakhir** per station (`Empty Area`, `Blowmolding`, `Storage`, `Finishing`) di Plant-1 dan Plant-2.
2. **Scan Packaging (Transaksi Harian):**
   - Hanya mencatat pergerakan makro/eksternal:
     - **Transfer Plant-1 ➔ Plant-2** & **Transfer Plant-2 ➔ Plant-1**
     - **Abnormality Customer** & **Kembali dari Customer**
     - **Laporkan Rusak** & **Laporkan Hilang**
   - Mendukung **Live Kamera HP**, **Barcode Scanner / Input Manual**, mode **1x Scan (Auto-Tutup)** atau **Mode Batch**, serta umpan balik suara **Text-to-Speech (TTS)**.
3. **Stock Opname (Inventory Detail per Station):**
   - Memilih Plant (`Plant-1` / `Plant-2`) dan Station (`Empty Area`, `Blowmolding`, `Storage`, `Finishing`).
   - Rekonsiliasi otomatis antara fisik yang di-scan vs catatan sistem, termasuk peringatan jika ditemukan rak yang tercatat di plant lain atau berstatus abnormality di customer.
4. **Master Data & Label QR (Admin):**
   - Registrasi unit packaging baru dengan auto-numbering ID.
   - Cetak label QR siap print ukuran **A6** dan **A5**.
   - Kelola daftar station opname dan akun pengguna.
5. **Audit Log Packaging:**
   - Riwayat lengkap setiap transfer antar-plant, abnormality customer, dan sesi Stock Opname.

---

## 2. Persiapan Backend Google Sheets & Apps Script (`Code.gs`)

1. Buat **Google Sheets** baru di Google Drive Anda (beri nama misalnya `DB_WIP_Packaging_KBI`).
2. Buka menu **Ekstensi > Apps Script**.
3. Hapus seluruh isi editor `Code.gs`, lalu salin & tempel seluruh isi file `Code.gs` dari proyek ini.
4. Simpan (`Ctrl + S`), lalu pilih fungsi **`setupDatabase`** pada dropdown fungsi di toolbar atas dan klik **Jalankan (Run)**.
   - Setujui izin akses Google Sheets.
   - Skrip akan otomatis membuat 4 sheet: `Master_Packaging`, `Master_Station`, `Master_User`, dan `Log_Packaging` beserta akun awal:
     - **Admin:** Username `admin` | PIN awal `1234` *(segera ganti PIN admin melalui menu Master User atau ubah hash di sheet setelah login pertama)*.
     - **Operator:** Username `operator` *(login tanpa password)*.
5. Klik **Terapkan (Deploy) > Deployment baru (New deployment)**:
   - Jenis: **Aplikasi web (Web app)**
   - Jalankan sebagai (Execute as): **Saya (Me)**
   - Yang memiliki akses (Who has access): **Siapa saja (Anyone)**
6. Salin **URL Aplikasi Web (`/exec`)** yang muncul.

---

## 3. Cara Beralih dari Mode Preview ke Mode Live

Buka file `js/config.js`:

```js
export const APP_CONFIG = {
  APP_MODE: "live", // Ganti dari "preview" menjadi "live"
  GAS_WEB_APP_URL: "https://script.google.com/macros/s/URL_EXEC_ANDA/exec",
  SLA_CUSTOMER_DAYS: 7,
  AUTO_REFRESH_SECONDS: 60
};
```

---

## 4. Deploy Frontend ke GitHub & Vercel (PWA)

1. Push seluruh isi folder `wip-packaging-control/` ke repository GitHub Anda.
2. Masuk ke [Vercel](https://vercel.com), klik **Add New Project**, pilih repository GitHub tersebut, dan klik **Deploy** (tanpa perlu konfigurasi build tambahan karena menggunakan Vanilla ES Modules + Tailwind CDN).
3. Setelah link Vercel aktif (`https://nama-proyek.vercel.app`):
   - **Android (Chrome):** Buka URL Vercel &rarr; ketuk menu titik tiga (`⋮`) &rarr; pilih **Install App**.
   - **iPhone (Safari):** Buka URL Vercel &rarr; ketuk **Share** &rarr; pilih **Add to Home Screen**.

---

## 5. Catatan Batas Keamanan Arsitektur

- Aplikasi ini menggunakan Google Sheets sebagai database operasional dan Google Apps Script Web App (`Anyone`) sebagai REST API.
- PIN Admin disimpan menggunakan hash **SHA-256 + salt** dan sesi API divalidasi dengan token sementara di `CacheService` (8 jam).
- Karena Google Sheets dapat diakses oleh pemilik file Google Drive, pastikan akses file Spreadsheet hanya dibagikan kepada personel internal Admin/Logistik PT. KBI yang berwenang.
