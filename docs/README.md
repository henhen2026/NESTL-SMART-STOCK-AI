# NESTLÉ SMART STOCK AI — Dokumentasi Proyek

> **Studi kasus independen.** Proyek ini adalah prototipe untuk tujuan pembelajaran dan
> portofolio. Bukan produk resmi, tidak terafiliasi, dan tidak disponsori oleh Nestlé.
> Seluruh angka operasional di aplikasi adalah **data sintetis** yang diberi label demo.

> **Catatan implementasi.** Dokumen 01–06 ditulis pada tahap perencanaan dan semula
> memakai Supabase sebagai backend. Implementasi final yang berjalan di GitHub/Vercel
> memakai **Neon (Lakebase Postgres)** untuk database dan **autentikasi sesi aplikasi**
> (`app_users` + `user_sessions`, scrypt, cookie HttpOnly). Acuan teknis yang berlaku:
> [`README.md`](../README.md), [`db/migrations/0001_init.sql`](../db/migrations/0001_init.sql),
> dan [`docs/04-arsitektur-teknis.md`](04-arsitektur-teknis.md).

## Daftar dokumen

| No | Dokumen | Isi |
| --- | --- | --- |
| 01 | [Analisis Masalah & Peluang](01-analisis-masalah-dan-peluang.md) | Konteks bisnis, peta proses, akar masalah, sizing peluang, stakeholder |
| 02 | [Rancangan Solusi AI](02-rancangan-solusi-ai.md) | Arsitektur AI, model forecasting, optimasi inventori, MLOps, guardrails |
| 03 | [Ruang Lingkup & Fitur](03-ruang-lingkup-fitur.md) | Persona, user journey, katalog fitur, acceptance criteria, NFR |
| 04 | [Arsitektur Teknis](04-arsitektur-teknis.md) | Next.js 16, Neon, auth sesi, RLS, environment, deployment |
| 05 | [Model Data & SQL](05-model-data-dan-sql.md) | ERD, kamus tabel, kebijakan akses, kontrak data |
| 06 | [Roadmap, KPI & Tata Kelola](06-roadmap-kpi-tata-kelola.md) | Roadmap 24 minggu, pilot, KPI tree, risiko, RACI |

## Ringkasan satu halaman

**Masalah.** Perencanaan permintaan dan persediaan Nestlé Indonesia bergerak di lingkungan
yang kompleks: ribuan SKU × puluhan lokasi × banyak kanal, promosi yang mengubah pola beli,
musim Lebaran/Natal, umur simpan produk, dan lead time distribusi yang bervariasi. Ketika
forecast dibuat manual atau hanya dengan rata-rata historis, muncul dua kegagalan yang
mahal secara bersamaan: **stockout** di kanal yang permintaannya melonjak, dan **overstock**
di SKU/lokasi yang forecast-nya terlalu tinggi.

**Solusi.** *Nestlé Smart Stock AI* adalah control tower berbasis web yang menyatukan
(a) **probabilistic demand forecasting** per SKU–lokasi–kanal, (b) **inventory optimization**
(safety stock, reorder point, reorder quantity, days of cover), (c) **prescriptive action**
berupa rekomendasi order dan prioritas alokasi, serta (d) **scenario planner** untuk menguji
dampak promosi, perubahan lead time, dan target service level sebelum keputusan diambil.

**MVP yang dibangun.** Landing page, autentikasi email + sesi (login demo & live), dashboard
control tower, explorer forecast, tabel inventori dengan filter, simulator skenario, pusat
alert, halaman kesiapan data, serta pengalih bahasa Indonesia/English. Aplikasi berjalan
dalam **demo mode** tanpa kredensial sehingga bisa langsung dilihat; setelah Neon
dihubungkan (`DATABASE_URL`), data dan sesi login memakai **Neon (Lakebase Postgres)**
dengan autentikasi sesi server-side dan RLS deny-by-default.

**Cara menilai keberhasilan.** Forecast accuracy (wMAPE), forecast bias, fill rate, stockout
rate, inventory days of cover, waste/expiry, dan waktu yang dihabiskan planner. Target pilot
ditetapkan eksplisit di dokumen 06 dan diukur sebelum–sesudah, bukan diklaim di muka.

## Prinsip perancangan

1. **Keputusan dulu, model kemudian.** Setiap output AI harus berujung pada aksi yang jelas:
   order, alokasi, eskalasi, atau tidak ada tindakan.
2. **Probabilistik, bukan satu angka.** Planner melihat P50, P10, dan P90 agar dapat memilih
   trade-off antara risiko stockout dan biaya persediaan.
3. **Manusia tetap pemutus.** AI memberi rekomendasi dan alasan; planner dapat menerima,
   mengubah, atau menolak—dan keputusan itu menjadi data umpan balik.
4. **Transparan dan dapat diaudit.** Versi model, fitur utama, dan asumsi skenario disimpan.
5. **Aman secara default.** RLS aktif, service-role key tidak pernah menyentuh browser,
   rahasia hanya di environment variables.

## Cara membaca proyek ini

- Ingin memahami **mengapa** fitur ini ada? Baca dokumen 01–03.
- Ingin memahami **bagaimana** sistem dibangun? Baca dokumen 04–05.
- Ingin menjalankan aplikasi? Lihat [README](../README.md) dan folder
  [`db/`](../db/migrations/0001_init.sql).
