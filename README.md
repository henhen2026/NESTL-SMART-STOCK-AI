# NESTLÉ SMART STOCK AI

> **Studi kasus independen “AI in Business”** — platform konsep untuk perencanaan permintaan (*demand forecasting*) dan persediaan (*inventory intelligence*) rantai pasok FMCG Indonesia.
>
> ⚠️ **Disclaimer:** Proyek ini tidak terafiliasi dengan, disponsori oleh, atau mewakili PT Nestlé Indonesia. Nama merek dan produk digunakan semata sebagai konteks pasar untuk studi kasus. **Seluruh angka pada mode demo bersifat sintetis** dan tidak berasal dari data internal perusahaan mana pun.

Aplikasi ini menunjukkan bagaimana satu *loop* AI yang tertutup — **sinyal → prediksi probabilistik → rekomendasi keputusan → evaluasi** — dapat dijalankan dalam satu *control tower* web: **Next.js 16** (App Router) di **Vercel**, dengan **Neon (Lakebase Postgres)** sebagai database.

| Layanan | Lokasi |
| --- | --- |
| Repository GitHub | <https://github.com/henhen2026/NESTL-SMART-STOCK-AI> |
| Aplikasi (Vercel) | <https://nestle-smart-stock-ai.vercel.app> |
| Database Neon | Proyek `nestle-smart-stock-ai`, region `aws-ap-southeast-1` (Singapore) |

---

## Daftar isi

1. [Fitur utama](#fitur-utama)
2. [Stack teknologi](#stack-teknologi)
3. [Menjalankan secara lokal](#menjalankan-secara-lokal)
4. [Mode demo vs mode live](#mode-demo-vs-mode-live)
5. [Environment variables](#environment-variables)
6. [Menghubungkan Neon](#menghubungkan-neon)
7. [Model & logika bisnis](#model--logika-bisnis)
8. [Struktur proyek](#struktur-proyek)
9. [Rute aplikasi](#rute-aplikasi)
10. [Keamanan](#keamanan)
11. [Deploy ke GitHub & Vercel](#deploy-ke-github--vercel)
12. [Dokumentasi analisis & perencanaan](#dokumentasi-analisis--perencanaan)
13. [Keterbatasan & langkah berikutnya](#keterbatasan--langkah-berikutnya)

---

## Fitur utama

| Modul | Rute | Yang bisa dilakukan |
| --- | --- | --- |
| **Control Tower** | `/dashboard` | KPI (akurasi forecast, projected fill rate, nilai persediaan, posisi berisiko), grafik forecast portofolio (aktual + P50 + pita P10–P90 + penanda promo), komposisi status stok, faktor pendorong, antrean rekomendasi, perbandingan model, dan peringatan terbuka. |
| **Forecast Explorer** | `/dashboard/forecast` | Pilih SKU untuk melihat aktual historis, median forecast, rentang ketidakpastian, faktor pendorong fitur, tabel horizon 8 pekan (P10/P50/P90), dan metrik backtest. |
| **Posisi Inventori** | `/dashboard/inventory` | Tabel semua posisi SKU × lokasi: on-hand, in-transit, demand harian, days of cover (DOH), safety stock, lead time, saran order. Cari, filter status/lokasi, dan buka “Rincian” untuk alasan rekomendasi. |
| **Scenario Planner** | `/dashboard/planner` | Simulator *what-if*: uplift promo, perubahan demand, selisih lead time, dan service level. Membandingkan baseline vs skenario (usulan order, nilai order, safety stock, reorder point, proyeksi DOH, risiko stockout). |
| **Alert Center** | `/dashboard/alerts` | Peringatan risiko stockout, overstock, kedaluwarsa, bias forecast, dan kualitas data — dengan filter keparahan/jenis serta tindakan yang disarankan. |
| **Data & Integrasi** | `/dashboard/data` | Status mode & koneksi Neon, checklist langkah menghubungkan database live, status sumber data, dan catatan batas/etika data. |
| **Pengaturan** | `/dashboard/settings` | Profil pengguna, ringkasan keamanan sesi, dan tombol keluar. |
| **Admin Console** | `/admin` | **Khusus peran `admin` (live)**. Ringkasan pengguna & sesi aktif, katalog data, alert terbuka, aktivitas terbaru, status sistem, dan sumber data. |
| **Manajemen Pengguna** | `/admin/users` | Tambah pengguna, ubah nama/peran, aktif/nonaktifkan akun, reset password, dan hapus pengguna (perlindungan: tidak bisa menonaktifkan/menurunkan akun sendiri atau menghapus administrator aktif terakhir). |
| **Audit Log** | `/admin/audit` | Riwayat perubahan data & pengguna (aktor, aksi, entitas, metadata) dengan filter per entitas. |

Halaman publik:

- **Landing page** (`/`) — ringkasan masalah, solusi AI, modul, arsitektur teknis, roadmap, dan CTA ke dashboard.
- **Login** (`/login`) — login email + password (mode live), **akun siap pakai Admin & User** (kartu `admin@smartstock.local`, `manager@smartstock.local`, `planner@smartstock.local` dengan tombol **Masuk cepat**), atau **Masuk dengan Mode Demo** (tanpa kredensial, hanya-baca). Setelah login, peran `admin` diarahkan ke `/admin`, peran lain ke `/dashboard`; mode demo selalu ke `/dashboard`.
- **Health check** (`/api/health`) — status aplikasi dan mode aktif tanpa membocorkan nilai env.

Fitur non-fungsional:

- UI **dwibahasa Indonesia / English** — tombol pengalih bahasa (ID/EN) tersedia di landing page, halaman login, dan topbar dashboard. Pilihan disimpan di cookie `ssai_lang` (default `id`); format angka, tanggal, dan mata uang mengikuti locale (`id-ID` / `en-US`).
- Logo Nestlé dipakai sebagai logo aplikasi dan favicon (`app/icon.png`). Teks disclaimer di footer landing page dan halaman Tentang Kami sudah dihapus; disclaimer studi kasus independen tetap tercantum di halaman login, halaman Data & Integrasi, dan README ini.
- Desain responsif (desktop, tablet, ponsel) dengan *design system* CSS kustom — tanpa Tailwind dan tanpa library chart (grafik SVG buatan sendiri, aman dirender di Server Component).
- `proxy.ts` (pengganti `middleware.ts` di Next.js 16) melakukan *optimistic redirect* berdasarkan cookie sesi; verifikasi sesungguhnya ada di Data Access Layer.
- Header keamanan (nosniff, frame deny, referrer policy, HSTS, permissions policy) diatur di `next.config.ts`.
- Mode demo **deterministik** (tanpa `Math.random`/`Date.now` saat render) sehingga tidak ada *hydration mismatch*.

---

## Stack teknologi

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js **16.5.3** (App Router, Turbopack, Server Components, Server Actions) |
| UI | React **19.3.1**, TypeScript strict, CSS kustom (`app/globals.css`) |
| Database | **Neon (Lakebase Postgres)** — Postgres 17 serverless, region `aws-ap-southeast-1` |
| Driver database | `@neondatabase/serverless` (HTTP, tanpa koneksi TCP persisten — cocok untuk Vercel) |
| Autentikasi | Login email + password buatan aplikasi: hash **scrypt** (Node.js `crypto`), sesi token acak di cookie `HttpOnly`, hash token di tabel `user_sessions` |
| Hosting | **Vercel** (aplikasi) + **GitHub** (repositori & CI) |
| Node.js | ≥ 20.9.0 |

Tidak ada dependensi UI eksternal (tanpa Tailwind, tanpa library ikon/chart, tanpa Google Fonts).

---

## Menjalankan secara lokal

Prasyarat: **Node.js ≥ 20.9.0** dan npm.

```bash
cd nestle-smart-stock-ai
npm install
cp .env.example .env.local   # isi DATABASE_URL (Neon) bila ingin mode live
npm run db:migrate           # buat tabel, view, trigger (butuh DATABASE_URL)
npm run db:seed              # opsional: isi 8 SKU pilot, forecast, alert, pengguna awal
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000), lalu:

1. Klik **Coba demo** / **Masuk**.
2. Di halaman login, klik **Masuk dengan Mode Demo** — dataset sintetis, tanpa perlu database.

Atau login **mode live** memakai akun contoh dari seed:

| Email | Password | Peran |
| --- | --- | --- |
| `planner@smartstock.local` | `SmartStock#2026` | planner |
| `manager@smartstock.local` | `SmartStock#2026` | manager |

> Akun administrator untuk **Admin Console** dapat dibuat/diperbarui lewat CLI dan kredensialnya ditampilkan pada kartu **Akun siap pakai: Admin & User** di halaman `/login`:
> `npm run user:create -- admin@smartstock.local "PasswordAdminKuat" "Administrator" admin`.

> Ganti password akun contoh sebelum dipakai di lingkungan nyata: `npm run user:create -- email@domain.com "PasswordKuat" "Nama" manager`.

> Di Windows dengan PowerShell yang memblokir `npm.ps1` (kebijakan eksekusi), jalankan perintah lewat `cmd /c "npm run dev"`.

### Script npm

| Script | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan (Turbopack). |
| `npm run build` | Build produksi. |
| `npm run start` | Menjalankan hasil build produksi. |
| `npm run typecheck` | Pemeriksaan TypeScript strict (`tsc --noEmit`). |
| `npm run db:migrate` | Menjalankan semua `db/migrations/*.sql` ke database Neon (`DATABASE_URL`). |
| `npm run db:seed` | Menjalankan `db/seed.sql` (data contoh + pengguna awal). |
| `npm run user:create -- <email> <password> [nama] [role]` | Membuat/memperbarui pengguna login live (role: `planner`, `manager`, `admin`, `viewer`). |

> Catatan: proyek ini belum menyertakan ESLint, sehingga tidak ada script `lint`. Quality gate saat ini adalah `typecheck` dan `build` (dijalankan otomatis di CI GitHub Actions).

---

## Mode demo vs mode live

| Aspek | Mode demo | Mode live |
| --- | --- | --- |
| Kapan aktif | `DATABASE_URL` kosong atau tidak valid, **atau** Anda masuk lewat tombol Mode Demo (cookie `ssai_demo=1`). | `DATABASE_URL` valid **dan** Anda login dengan email + password di tabel `app_users`. |
| Sumber data | `lib/demo-data.ts` — 8 SKU, 4 lokasi, 32 posisi stok, forecast 12 pekan aktual + 8 pekan ke depan, alert, 4 sumber data. | Tabel & view Neon (`v_inventory_position`, `products`, `locations`, `forecasts`, `demand_history`, `alerts`, `data_sources`, `reorder_recommendations`). |
| Identitas | Tamu demo “Rani Pratama”, peran *Demand Planner* (sintetis). | Pengguna di tabel `app_users`; sesi di `user_sessions` (token acak, disimpan hash-nya). |
| Menyentuh database? | Tidak pernah. | Ya, dari server memakai `DATABASE_URL`. |
| Cocok untuk | Menjelajahi UI, demo presentasi, pengembangan tanpa backend. | Evaluasi dengan data organisasi sendiri. |

Sesi demo selalu menghasilkan data sintetis meskipun database Neon sudah dikonfigurasi. Keluar dari akun akan menghapus cookie demo, cookie sesi, dan baris sesi di database.

---

## Environment variables

Salin `.env.example` menjadi `.env.local` (file ini **gitignored**), lalu isi:

| Variabel | Wajib? | Sisi | Keterangan |
| --- | --- | --- | --- |
| `DATABASE_URL` | Untuk live | **Server saja** | Connection string Neon (disarankan **Pooled connection**), mis. `postgresql://user:pass@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`. Jangan pernah memberi prefix `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_APP_NAME` | Opsional | Klien + server | Nama aplikasi di metadata. Default: `Nestlé Smart Stock AI`. |
| `NEXT_PUBLIC_APP_URL` | Opsional | Klien + server | URL kanonis aplikasi (metadata/Open Graph). Default: `http://localhost:3000`. Di Vercel isi dengan URL produksi. |

**Aturan emas:**

- Kredensial database hanya boleh ada di environment server. Jangan pernah commit `.env.local`, `.env.production`, atau connection string asli — `.gitignore` sudah mengecualikannya; hanya `.env.example` yang di-commit.
- Jika env diubah saat server berjalan, **jalankan ulang** `npm run dev` / `npm run build`.
- Di Vercel, tambahkan `DATABASE_URL` untuk *Production*, *Preview*, dan *Development*.

---

## Menghubungkan Neon

Database proyek ini sudah dibuat di Neon:

- **Project**: `nestle-smart-stock-ai` (id `sparkling-silence-51422743`)
- **Region**: `aws-ap-southeast-1` (Singapore), Postgres 17
- **Database**: `neondb`, branch `production`

Untuk proyek baru atau lingkungan lain:

1. **Buat proyek** di [console.neon.tech](https://console.neon.tech) (region terdekat, misalnya `aws-ap-southeast-1`).
2. **Salin connection string** dari *Connect* → pilih **Pooled connection** → isi ke `DATABASE_URL` di `.env.local` dan di Vercel Environment Variables.
3. **Jalankan migrasi skema**: `npm run db:migrate` (menjalankan [`db/migrations/0001_init.sql`](db/migrations/0001_init.sql): enum, tabel `app_users`, `user_sessions`, master data, `demand_history`, `forecasts`, `inventory_snapshots`, `reorder_recommendations`, `alerts`, `scenarios`, `audit_logs`, `data_sources`, indeks, trigger, view `v_inventory_position`, serta RLS deny-by-default).
4. **(Opsional) Isi data contoh**: `npm run db:seed` (8 SKU pilot, 4 lokasi, 32 posisi stok, 544 baris demand historis, 192 baris forecast, rekomendasi, alert, sumber data, dan dua pengguna awal).
5. **Buat pengguna**: `npm run user:create -- nama@perusahaan.com "PasswordKuat" "Nama Lengkap" manager` (peran: `planner`, `manager`, `admin`, `viewer`).
6. **Masuk** lewat `/login` dengan email + password tersebut.

Semua script database membaca `DATABASE_URL` dari environment atau `.env.local` dan hanya berjalan di server/CLI.

---

## Model & logika bisnis

Semua angka demo dihasilkan oleh fungsi deterministik di `lib/demo-data.ts`, sedangkan mode live menurunkan metrik dari data Neon di `lib/data/dashboard.ts`. Simulator memakai fungsi murni di `lib/simulation.ts`.

- **Forecast probabilistik:** setiap SKU memiliki aktual historis 12 pekan dan forecast 8 pekan berupa median (P50) serta rentang P10–P90 yang melebar seiring horizon. Data demo menandai pekan promo dan musim Natal/back-to-school.
- **Backtest:** perbandingan *seasonal naive*, ETS, gradient boosting, dan ensemble memakai wMAPE, bias, dan pinball loss. Model ensemble dipilih karena wMAPE terendah pada data sintetis (±10,6% vs 16,4% baseline).
- **Usulan order (simulator):**
  - demand efektif = demand harian × (1 + perubahan demand) × (1 + 0,35 × uplift promo)
  - safety stock = z(service level) × σ harian × √lead time, dengan σ harian = 32% × demand efektif
  - reorder point = demand efektif × lead time + safety stock
  - usulan order = (demand efektif × (lead time + 14 hari review) + safety stock − stok tersedia), dibulatkan ke atas dalam kelipatan karton
  - risiko stockout = P(demand siklus > stok tersedia), didekati distribusi normal
- **Klasifikasi stok (DAL & demo):** `kritis` bila on-hand < safety stock atau DOH < lead time; `rendah` bila on-hand < reorder point; `overstock` bila DOH > 60 hari; selain itu `sehat`.
- **KPI:** akurasi = 1 − rata-rata MAPE; projected fill rate 28 hari = rasio tertimbang nilai ketersediaan terhadap kebutuhan; nilai persediaan = Σ on-hand × harga pokok; posisi berisiko = jumlah posisi kritis + rendah.

Rumus dan asumsi lengkap dijelaskan di [`docs/02-rancangan-solusi-ai.md`](docs/02-rancangan-solusi-ai.md).

---

## Struktur proyek

```text
nestle-smart-stock-ai/
├─ app/
│  ├─ layout.tsx, globals.css, icon.png, error.tsx, not-found.tsx
│  ├─ page.tsx                      # Landing page
│  ├─ api/health/route.ts           # Health check
│  ├─ login/                        # Halaman login, form klien, server actions
│  ├─ admin/                        # Admin Console (khusus admin live)
│  │  ├─ layout.tsx                 # Guard requireAdmin + shell admin
│  │  ├─ page.tsx                   # Ringkasan admin
│  │  ├─ users/                     # Manajemen pengguna + server actions
│  │  └─ audit/                     # Audit Log dengan filter entitas
│  └─ dashboard/
│     ├─ layout.tsx                 # Guard sesi + shell (sidebar/topbar)
│     ├─ page.tsx                   # Control Tower
│     ├─ forecast/                  # Forecast Explorer (server + klien)
│     ├─ inventory/                 # Posisi Inventori (server + klien)
│     ├─ planner/                   # Scenario Planner (server + klien)
│     ├─ alerts/                    # Alert Center (server + klien)
│     ├─ data/                      # Data & Integrasi
│     └─ settings/                  # Pengaturan
├─ components/
│  ├─ brand.tsx, language-switcher.tsx, icons.tsx, ui.tsx, charts.tsx
│  ├─ dashboard/shell.tsx
│  └─ admin/shell.tsx
├─ db/
│  ├─ migrations/0001_init.sql      # Skema Neon: tabel, view, trigger, RLS
│  └─ seed.sql                      # Data contoh + pengguna awal
├─ lib/
│  ├─ env.ts, db.ts, auth.ts, password.ts
│  ├─ constants.ts, format.ts, types.ts, simulation.ts, demo-data.ts
│  ├─ data/dashboard.ts             # Data Access Layer (demo / Neon)
│  ├─ data/master.ts, data/admin.ts # Query master data & Admin Console
│  └─ i18n/                         # config, server, dictionaries (id/en), actions, provider
├─ scripts/
│  ├─ db.mjs                        # Migrasi & seed (node scripts/db.mjs migrate|seed)
│  └─ create-user.mjs               # Membuat pengguna login
├─ public/                          # nestle-logo.png, nestle-birds.png
├─ docs/                            # Analisis masalah, solusi AI, fitur, arsitektur, model data, roadmap
├─ proxy.ts                         # Guard rute + optimistic redirect (Next.js 16)
├─ next.config.ts                   # Header keamanan, turbopack.root
├─ .env.example, .env.local (gitignored)
└─ vercel.json, .github/workflows/ci.yml
```

---

## Rute aplikasi

| Rute | Akses | Keterangan |
| --- | --- | --- |
| `/` | Publik | Landing page. |
| `/login` | Publik (redirect sesuai peran bila sudah masuk) | Login email (live) atau Mode Demo. Parameter `?next=/dashboard/...` atau `?next=/admin...` diizinkan hanya untuk tujuan internal. Admin diarahkan ke `/admin`, peran lain ke `/dashboard`. |
| `/dashboard` | Wajib sesi | Control Tower. Tanpa sesi → redirect ke `/login?next=/dashboard`. |
| `/dashboard/forecast` | Wajib sesi | Forecast Explorer. |
| `/dashboard/inventory` | Wajib sesi | Posisi Inventori (`?q=` untuk pencarian awal). |
| `/dashboard/planner` | Wajib sesi | Scenario Planner. |
| `/dashboard/alerts` | Wajib sesi | Alert Center. |
| `/dashboard/data` | Wajib sesi | Data & Integrasi. |
| `/dashboard/settings` | Wajib sesi | Pengaturan profil. |
| `/admin` | Wajib sesi, peran `admin`, live | Admin Console — ringkasan pengguna, sesi, katalog, audit, dan status sistem. Non-admin diarahkan ke `/dashboard`. |
| `/admin/users` | Wajib sesi, peran `admin`, live | Manajemen pengguna live (buat/ubah/hapus/reset password). |
| `/admin/audit` | Wajib sesi, peran `admin`, live | Audit Log (`?entity=user|product|location|inventory|alert|scenario|project`). |
| `/api/health` | Publik | `{ status, app, mode, database, time }` — tanpa rahasia. |

Penjaga rute ada di `proxy.ts` (redirect optimistis berdasarkan cookie). Verifikasi sesungguhnya dilakukan ulang di server oleh `requireViewer()` (`lib/auth.ts`) pada layout dan setiap halaman dashboard, serta `requireAdmin()` pada layout dan setiap halaman `/admin`. Mode demo hanya-baca dan selalu diarahkan ke dashboard user.

---

## Keamanan

- **Kredensial database tidak pernah ke browser.** `DATABASE_URL` tidak memakai prefix `NEXT_PUBLIC_`; koneksi hanya dibuka dari Server Component, Server Action, dan Route Handler.
- **Otorisasi berlapis.** `proxy.ts` melakukan redirect optimistis; Data Access Layer (`lib/auth.ts`, `lib/data/dashboard.ts`) memverifikasi token sesi dan peran di server pada setiap request; RLS deny-by-default di Neon melindungi tabel dari role non-owner.
- **Password di-hash dengan scrypt** (garam acak 16 byte, `N=16384`, `r=8`, `p=1`) dan dibandingkan constant-time. Hash tidak pernah dikirim ke klien.
- **Cookie sesi** (`ssai_session`) bersifat `HttpOnly`, `SameSite=Lax`, `Secure` di produksi, berlaku 8 jam; hanya hash SHA-256 token yang disimpan di `user_sessions`.
- **Cookie sesi demo** (`ssai_demo`) juga `HttpOnly`, `SameSite=Lax`, `Secure` di produksi, berlaku 8 jam, dan diatur hanya oleh server action.
- **Open redirect dicegah** dengan memvalidasi parameter `next` agar selalu diawali `/dashboard` atau `/admin`, tanpa `//` atau `\`.
- **Pesan error login tidak membocorkan detail** (email tidak ditemukan vs password salah → pesan generik; verifikasi tiruan tetap dijalankan agar waktu respons serupa).
- **Admin Console** hanya dapat diakses akun live dengan peran `admin`; seluruh server action manajemen pengguna memeriksa ulang `getViewer()` + peran + mode live di server. Reset password pengguna lain otomatis menghapus sesi aktif pengguna tersebut.
- **Header keamanan** diatur global di `next.config.ts`; `poweredByHeader: false`.
- **Health check** hanya mengembalikan status konfigurasi, bukan nilai env.
- **Audit log** (`audit_logs`) mencatat perubahan dari Manajemen Data (produk, proyek, lokasi, stok, alert, skenario) dan Admin Console (buat/ubah/hapus pengguna), lalu ditampilkan di `/admin/audit`.

---

## Deploy ke GitHub & Vercel

Folder ini adalah **repositori mandiri** (`git init` di dalam `nestle-smart-stock-ai/`, bukan di folder induk).

### GitHub

Repositori: <https://github.com/henhen2026/NESTL-SMART-STOCK-AI>

```bash
git add .
git commit -m "feat: Nestlé Smart Stock AI — Next.js 16 + Neon, dwibahasa ID/EN"
git push -u origin main
```

Workflow CI tersedia di `.github/workflows/ci.yml` dan menjalankan `npm ci`, `npm run typecheck`, serta `npm run build` pada setiap push/PR ke `main` tanpa membutuhkan `DATABASE_URL` (mode demo). Workflow ini perlu di-commit dengan token GitHub yang memiliki scope `workflow` (mis. `gh auth refresh -s workflow`).

### Vercel

Aplikasi di-deploy dari repositori GitHub di atas dengan pengaturan:

1. Framework Preset: **Next.js** (Build Command `next build`, Output `.next`, Install Command `npm install`).
2. Environment Variables (*Production*, *Preview*, *Development*):
   - `DATABASE_URL` = connection string pooled Neon (rahasia, server-only)
   - `NEXT_PUBLIC_APP_URL` = `https://nestle-smart-stock-ai.vercel.app`
   - (opsional) `NEXT_PUBLIC_APP_NAME`
3. Setiap push ke `main` otomatis memicu deploy produksi; pull request mendapat preview deployment.

Deploy manual lewat CLI:

```bash
npm i -g vercel
vercel link
vercel env add DATABASE_URL production
vercel --prod
```

### Checklist pasca-deploy

- [ ] `https://<domain>/api/health` → `"status":"ok"`, `"mode":"live"`, `"database":"configured"`.
- [ ] `/login` → **Masuk dengan Mode Demo** bekerja (data sintetis, hanya-baca), dan tombol **Masuk cepat** pada kartu akun siap pakai (`admin` → `/admin`, `manager`/`planner` → `/dashboard`) berhasil masuk dengan akses sesuai peran.
- [ ] `/login` → login `planner@smartstock.local` bekerja dan halaman menampilkan badge **Live · Neon**.
- [ ] Ganti password akun contoh di produksi: `npm run user:create -- email "PasswordKuat" "Nama" manager` (dengan `DATABASE_URL` produksi).
- [ ] `NEXT_PUBLIC_APP_URL` sudah berisi domain produksi, lalu redeploy bila diubah.

---

## Dokumentasi analisis & perencanaan

Dokumen perencanaan ditulis lebih dulu sebelum implementasi dan tersedia di folder [`docs/`](docs/README.md):

| Dokumen | Isi |
| --- | --- |
| [`docs/01-analisis-masalah-dan-peluang.md`](docs/01-analisis-masalah-dan-peluang.md) | Analisis Masalah & Peluang — konteks bisnis, peta proses, akar masalah, sizing peluang, stakeholder. |
| [`docs/02-rancangan-solusi-ai.md`](docs/02-rancangan-solusi-ai.md) | Rancangan Solusi AI — arsitektur AI, model forecasting, optimasi inventori, MLOps, guardrails. |
| [`docs/03-ruang-lingkup-fitur.md`](docs/03-ruang-lingkup-fitur.md) | Ruang Lingkup & Katalog Fitur — rincian modul, peran pengguna, prioritas, di luar ruang lingkup. |
| [`docs/04-arsitektur-teknis.md`](docs/04-arsitektur-teknis.md) | Arsitektur Teknis — Next.js 16, backend, alur autentikasi, keamanan, deployment. |
| [`docs/05-model-data-dan-sql.md`](docs/05-model-data-dan-sql.md) | Model Data & SQL — ERD, tabel, enum, view, dan contoh query. |
| [`docs/06-roadmap-kpi-tata-kelola.md`](docs/06-roadmap-kpi-tata-kelola.md) | Roadmap, KPI & Tata Kelola — roadmap implementasi, KPI, tata kelola model & data, risiko. |

> **Catatan implementasi:** dokumen perencanaan semula menuliskan Supabase sebagai backend. Implementasi final memakai **Neon (Lakebase Postgres)** untuk database dan autentikasi sesi server-side (`app_users` + `user_sessions`, scrypt); lihat README ini dan `db/migrations/0001_init.sql` sebagai acuan teknis yang berlaku.

---

## Keterbatasan & langkah berikutnya

- **Data demo sepenuhnya sintetis.** Angka tidak boleh dikutip sebagai data aktual Nestlé atau pasar nyata.
- **Pipeline model belum disertakan.** Forecast pada mode live diharapkan ditulis ke tabel `forecasts` oleh proses eksternal (misalnya notebook/ETL). Aplikasi fokus pada konsumsi, penjelasan, dan simulasi hasil forecast.
- **Aksi alert & persetujuan order bersifat tampilan.** Tabel `reorder_recommendations` dan `alerts` sudah mendukung status (`open`, `accepted`, `adjusted`, dst.), tetapi alur approve/reject di UI belum diimplementasikan.
- **ESLint belum dikonfigurasi**; quality gate saat ini adalah TypeScript strict dan build produksi.
- **Pengujian otomatis (unit/E2E) belum ada.** Kandidat pertama: unit test untuk `lib/simulation.ts`, `lib/format.ts`, dan sanitasi parameter `next`.
- **Integrasi nyata** (ERP, WMS, POS, kalender promo) membutuhkan konektor dan kesepakatan tata kelola data tersendiri; halaman Data & Integrasi sudah menyiapkan tempat untuk statusnya.

---

Dibuat sebagai studi kasus **AI in Business** — dari analisis masalah, rancangan solusi, hingga aplikasi yang dapat dijalankan dan di-deploy.
