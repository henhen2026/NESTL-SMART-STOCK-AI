# 03 — Ruang Lingkup & Katalog Fitur

## 1. Persona

### 1.1 Demand Planner — “Rani”

- **Tujuan**: memastikan forecast mingguan dapat dipercaya dan siap dibawa ke S&OP.
- **Pain**: banyak spreadsheet, revisi promo mendadak, tidak tahu driver perubahan.
- **Kebutuhan**: forecast P50/P90, penjelasan driver, perbandingan model, akurasi historis.
- **Ukuran sukses**: waktu penyusunan forecast turun, wMAPE turun, override beralasan.

### 1.2 Inventory Manager — “Budi”

- **Tujuan**: stok cukup di lokasi yang tepat tanpa menahan modal kerja berlebihan.
- **Pain**: alert terlambat, tidak ada prioritas, rekomendasi order tidak mempertimbangkan
  umur simpan.
- **Kebutuhan**: DOH, ROP, safety stock, rekomendasi order, prioritas alokasi.
- **Ukuran sukses**: fill rate naik, overstock turun, waste turun.

### 1.3 Supply Chain Manager — “Sari”

- **Tujuan**: menyeimbangkan layanan, biaya, dan risiko.
- **Pain**: tidak punya satu pandangan lintas SKU/lokasi; keputusan reaktif.
- **Kebutuhan**: KPI agregat, alert kritis, scenario planner, audit keputusan.
- **Ukuran sukses**: waktu respons terhadap risiko, prediktabilitas, biaya persediaan.

### 1.4 IT / Data Steward — “Dimas”

- **Tujuan**: sistem aman, dapat diaudit, dan mudah diintegrasikan.
- **Pain**: kredensial tersebar, akses tidak jelas, data quality buruk.
- **Kebutuhan**: RLS, environment variables, log, status koneksi, dokumentasi.
- **Ukuran sukses**: tidak ada secret di client, akses sesuai peran, insiden nol.

## 2. Jobs to be done

| JTBD | Saat ini | Dengan Smart Stock AI |
| --- | --- | --- |
| “Saya perlu tahu permintaan 8 minggu ke depan” | Unduh data, olah di spreadsheet | Forecast P50/P90 langsung, filter SKU/lokasi |
| “Saya perlu tahu SKU mana yang berisiko” | Cek manual satu per satu | Daftar alert berprioritas + dampak |
| “Saya perlu memutuskan order minggu ini” | Hitung manual ROP | Rekomendasi jumlah + tanggal order + alasan |
| “Saya perlu menguji dampak promo” | Buat model ad-hoc | Simulator skenario dengan asumsi tersimpan |
| “Saya perlu menjelaskan keputusan” | Ingat-ingat | Log rekomendasi, override, dan alasan |

## 3. Ruang lingkup

### 3.1 MVP (dibangun di repo ini)

| Kode | Fitur | Prioritas | Status |
| --- | --- | --- | --- |
| F01 | Landing page produk & penjelasan solusi | Must | Selesai |
| F02 | Autentikasi Supabase + demo mode | Must | Selesai |
| F03 | Control tower: KPI, grafik demand, kesehatan inventori, aksi | Must | Selesai |
| F04 | Forecast explorer: chart P10/P50/P90, driver, metrik model | Must | Selesai |
| F05 | Inventory table: DOH, status, filter, pencarian | Must | Selesai |
| F06 | Rekomendasi order & alasan | Must | Selesai |
| F07 | Scenario planner (promo, lead time, service level) | Should | Selesai |
| F08 | Pusat alert dengan severity & aksi | Must | Selesai |
| F09 | Halaman data & integrasi (status env, kesiapan) | Should | Selesai |
| F10 | Profil pengguna & logout | Should | Selesai |
| F11 | Health check API | Could | Selesai |

### 3.2 Phase 2 (setelah pilot)

- Integrasi API ERP/POS dan penjadwalan ETL.
- Training model nyata + model registry.
- Multi-echelon allocation (DC → distributor → toko).
- Notifikasi email/WhatsApp dan approval workflow.
- Ekspor Excel/CSV dan laporan S&OP.
- Manajemen pengguna & peran dari dalam aplikasi (invite).
- Audit log lengkap dan jejak persetujuan.

### 3.3 Out of scope (sengaja tidak dibuat)

- ERP lengkap / transaksi penjualan.
- Optimasi harga dan promosi.
- Prediksi sentimen media sosial.
- Mobile app native.
- Integrasi langsung tanpa persetujuan IT dan keamanan.

## 4. Peta halaman

```text
/                         Landing page + penjelasan produk
/login                    Login Supabase / masuk demo
/dashboard                Control tower
/dashboard/forecast       Forecast explorer per SKU
/dashboard/inventory      Inventori & rekomendasi order
/dashboard/planner        Simulator skenario
/dashboard/alerts         Pusat alert
/dashboard/data           Status data source & integrasi
/dashboard/settings       Profil, keamanan, mode aplikasi
```

## 5. User flow utama

### 5.1 Planner membuka control tower

1. Login (Supabase) atau masuk demo.
2. Melihat KPI: akurasi, service level, nilai persediaan, SKU berisiko.
3. Melihat grafik demand aktual vs forecast dengan pita P10–P90.
4. Membuka alert kritis → melihat SKU dan rekomendasi.
5. Menerima/menyesuaikan rekomendasi (di MVP: melihat detail dan menandai sudah ditinjau).

### 5.2 Inventory manager menguji skenario

1. Buka `/dashboard/planner`.
2. Pilih SKU dan lokasi.
3. Ubah uplift promo, lead time, dan target service level.
4. Melihat projected ending inventory, risiko stockout, dan order yang disarankan.
5. Menyimpan/menyalin asumsi untuk dibawa ke rapat.

## 6. Acceptance criteria (MVP)

### F03 Control tower

- Menampilkan minimal 4 KPI dengan nilai, satuan, dan arah perubahan.
- Grafik memuat minimal 12 minggu aktual + 6 minggu forecast P50/P90.
- Kesehatan inventori menampilkan distribusi status dan jumlah SKU.
- Setiap aksi memiliki tautan ke halaman terkait.
- Data demo diberi label “Demo dataset” secara jelas.

### F04 Forecast explorer

- Pengguna dapat memilih SKU dari daftar.
- Chart berubah sesuai pilihan tanpa reload penuh.
- Menampilkan driver, metrik model, dan confidence.
- Chart memiliki label aksesibel dan tooltip/legenda.
- Jika data kosong, tampil empty state—bukan error.

### F05 Inventory

- Pencarian berdasarkan nama/SKU dan filter status.
- Kolom: SKU, lokasi, on-hand, in-transit, DOH, safety stock, status, rekomendasi.
- Status menggunakan warna + teks (tidak hanya warna).
- Tabel responsif (scroll horizontal di layar kecil).

### F06 Rekomendasi order

- Jumlah order dan tanggal paling lambat dihitung dari forecast, lead time, dan buffer.
- Alasan ditampilkan dalam bahasa manusia.
- Angka konsisten saat parameter skenario berubah.

### F07 Scenario planner

- Slider/input untuk uplift promo, lead time, service level.
- Hasil dihitung ulang segera (client-side) dengan formula transparan.
- Menampilkan perbandingan baseline vs skenario.
- Asumsi ditampilkan di ringkasan.

### F08 Alerts

- Dapat difilter berdasarkan severity/status.
- Alert memiliki judul, deskripsi, SKU/lokasi, dan tindakan yang disarankan.
- Alert kritis tampil lebih dulu.

### F02 Auth

- Tanpa kredensial Supabase, aplikasi berjalan demo dan tidak error.
- Dengan kredensial, halaman dashboard hanya dapat diakses setelah login.
- Logout menghapus sesi dan kembali ke halaman login.
- Tidak ada kredensial hardcoded di source code.

## 7. Requirement non-fungsional

| Kategori | Target |
| --- | --- |
| Performa | First load dashboard < 3 dtk pada koneksi 4G; chart render < 500 ms |
| Aksesibilitas | Kontras WCAG AA, navigasi keyboard, label form, focus visible |
| Responsif | Desktop 1280+, tablet 768+, mobile 360+ |
| Keamanan | RLS aktif, security headers, cookie HttpOnly, tanpa secret di client |
| Reliabilitas | Demo mode tetap berfungsi bila Supabase tidak tersedia |
| Observabilitas | `/api/health` menampilkan status konfigurasi (tanpa secret) |
| Maintainability | TypeScript strict, komponen terpisah, data layer terpusat |
| Kompatibilitas | Chrome/Edge/Firefox/Safari versi modern, Node 20.9+ |

## 8. Prinsip UX

1. **Angka dulu, hiasan kemudian** — hierarki tipografi jelas, satuan selalu terlihat.
2. **Satu layar, satu keputusan** — setiap halaman punya aksi utama.
3. **Jangan sembunyikan ketidakpastian** — pita P10/P90 dan badge confidence.
4. **Konsisten** — format angka Indonesia, istilah SKU/lokasi/kanal seragam.
5. **Hemat kognitif** — maksimal 5 KPI utama; detail di halaman khusus.
6. **Aksesibel** — status memakai teks + ikon, bukan warna saja.

## 9. Definisi selesai (Definition of Done)

- Kode lolos `npm run typecheck` dan `npm run build`.
- Tidak ada secret di repository.
- RLS dan kebijakan akses terdokumentasi.
- README memuat langkah lokal, Supabase, GitHub, dan Vercel.
- Data demo diberi label dan tidak menyamar sebagai data nyata.
- Empty state, error state, dan loading state tersedia.
- Halaman dapat diakses dengan keyboard dan kontras memadai.
