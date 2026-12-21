# 04 — Arsitektur Teknis

> **Status implementasi.** Dokumen ini semula dirancang dengan Supabase (Auth + RLS).
> Implementasi final memakai **Neon (Lakebase Postgres)** sebagai database dan
> **autentikasi sesi buatan aplikasi** (tabel `app_users` + `user_sessions`, hash scrypt,
> token acak di cookie `HttpOnly`). Acuan teknis yang berlaku: `README.md`,
> `db/migrations/0001_init.sql`, `lib/db.ts`, `lib/auth.ts`, `lib/password.ts`.
> Diagram dan bagian di bawah telah disesuaikan untuk alur Neon; detail lama yang
> menyebut Supabase dianggap sebagai catatan sejarah desain.

## 1. Stack

| Lapisan | Teknologi | Alasan |
| --- | --- | --- |
| Framework | Next.js 16.5 (App Router, Turbopack) + React 19 | Server Components, Server Actions, Proxy, siap Vercel |
| Bahasa | TypeScript strict | Kontrak data dan refactor aman |
| Database | Neon (Lakebase Postgres) via `@neondatabase/serverless` | Relasional, JSONB untuk driver/asumsi, HTTP driver cocok untuk serverless |
| Autentikasi | Sesi aplikasi: scrypt + cookie `HttpOnly` + tabel `user_sessions` | Tidak butuh layanan auth eksternal; aman di Server Components |
| Styling | CSS kustom (design tokens) | Ringan, tanpa dependensi build tambahan |
| Grafik | SVG native komponen React | Tanpa library berat, SSR-friendly, aksesibel |
| Hosting | Vercel + Neon + GitHub | Deploy otomatis dari GitHub, database branchable |

## 2. Diagram komponen

```mermaid
flowchart TB
  subgraph Browser
    U[Planner / Manager]
  end

  subgraph Vercel["Vercel — Next.js 16"]
    P[proxy.ts<br/>refresh session + guard]
    L[Server Components<br/>landing, login, dashboard]
    C[Client Components<br/>charts, filter, simulator]
    A[Server Actions<br/>login/logout]
    H[/api/health/]
    DAL[lib/auth.ts + lib/data/*<br/>Data Access Layer]
  end

  subgraph Neon["Neon (Lakebase Postgres)"]
    AU[(app_users + user_sessions)]
    DB[(Tabel bisnis + view<br/>RLS deny-by-default)]
  end

  U --> P --> L
  L --> DAL
  C --> L
  U --> A --> DAL
  DAL -->|mode live: verify session| AU
  DAL -->|mode live: query data| DB
  DAL -->|mode demo| DEMO[(demo-data.ts<br/>sintetis & deterministik)]
  P -.->|cek cookie sesi| U
  H --> U
```

## 3. Alur autentikasi

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js (proxy + server action)
  participant D as Neon (app_users, user_sessions)
  B->>N: POST login (email, password)
  N->>D: SELECT app_users WHERE email
  D-->>N: password_hash (scrypt)
  N->>N: verifyPassword (constant-time)
  N->>D: INSERT user_sessions (hash token, expires_at)
  N-->>B: Set-Cookie ssai_session (HttpOnly, SameSite=Lax) + redirect /dashboard
  B->>N: GET /dashboard
  N->>N: proxy cek keberadaan cookie sesi (optimistic)
  N->>D: DAL requireViewer(): cocokkan hash token sesi
  alt belum login / sesi kedaluwarsa
    N-->>B: redirect /login
  else login valid
    N-->>B: render dashboard
  end
```

- `proxy.ts` (pengganti `middleware.ts` di Next.js 16) hanya melakukan **optimistic
  check** berdasarkan keberadaan cookie sesi. Otorisasi tetap dilakukan di Data Access Layer
  (`requireViewer()`) dan di setiap Server Action.
- `proxy.ts` memakai runtime Node.js bawaan Next.js 16—tidak ada konfigurasi edge.

## 4. Mode demo dan mode live

| Aspek | Demo mode | Live mode |
| --- | --- | --- |
| Pemicu | `DATABASE_URL` kosong/tidak valid, atau cookie `ssai_demo=1` | `DATABASE_URL` valid dan login email/password berhasil |
| Login | Tombol “Masuk Mode Demo” (cookie `ssai_demo`, HttpOnly) | Tabel `app_users` + `user_sessions` (scrypt, cookie `ssai_session`) |
| Data | Dataset sintetis deterministik di `lib/demo-data.ts` | Query Neon dari server (`lib/data/dashboard.ts`) |
| Label UI | Banner “Mode demo” di dashboard | Sumber data: Live · Neon |
| Keamanan | Tidak ada data nyata yang bisa diakses | Sesi tervalidasi server pada setiap request |

Demo mode **tidak** dinonaktifkan otomatis saat Neon dikonfigurasi: pengguna yang
memasang cookie demo tetap hanya melihat data demo karena data layer memilih dataset
berdasarkan `viewer.mode`, bukan berdasarkan ketersediaan kredensial.

## 5. Struktur folder

```text
nestle-smart-stock-ai/
├─ app/
│  ├─ layout.tsx                 root layout, metadata
│  ├─ globals.css                design tokens & komponen CSS
│  ├─ page.tsx                   landing page
│  ├─ login/                     halaman login + server actions
│  ├─ dashboard/
│  │  ├─ layout.tsx              shell: sidebar, topbar, guard
│  │  ├─ page.tsx                control tower
│  │  ├─ forecast/               forecast explorer
│  │  ├─ inventory/              tabel inventori
│  │  ├─ planner/                simulator skenario
│  │  ├─ alerts/                 pusat alert
│  │  ├─ data/                   kesiapan data & integrasi
│  │  └─ settings/               profil & keamanan
│  ├─ api/health/route.ts        health check
│  ├─ error.tsx, not-found.tsx
├─ components/                   brand, ikon, chart, shell, komponen UI
├─ lib/
│  ├─ env.ts                     validasi env (server & client)
│  ├─ db.ts                      klien SQL Neon (server-only)
│  ├─ auth.ts                    DAL: authenticateUser(), createSession(), getViewer(), requireViewer()
│  ├─ password.ts                hash & verifikasi scrypt
│  ├─ i18n/                      kamus ID/EN, provider, server locale, action
│  ├─ demo-data.ts               generator dataset sintetis
│  ├─ simulation.ts              formula inventory & skenario
│  ├─ data/                      tipe & query Neon
│  └─ format.ts                  format angka/rupiah/tanggal Indonesia
├─ db/
│  ├─ migrations/0001_init.sql   skema, index, trigger, view, RLS
│  └─ seed.sql                   data demo + pengguna awal
├─ scripts/
│  ├─ db.mjs                     migrate / seed
│  └─ create-user.mjs            buat pengguna login
├─ docs/                         analisis & perencanaan (dokumen 01–06)
├─ proxy.ts                      optimistic route guard (cookie sesi)
├─ next.config.ts                security headers
├─ vercel.json                   konfigurasi framework
└─ .env.example / .env.local     konfigurasi rahasia (tidak di-commit)
```

## 6. Integrasi Neon

### 6.1 Klien database

| File | Konteks | Catatan |
| --- | --- | --- |
| `lib/db.ts` | Server Component, Server Action, Route Handler, script CLI | `neon(databaseUrl)` dari `@neondatabase/serverless`; tidak pernah diimpor client component |

`DATABASE_URL` (pooled) hanya ada di environment server dan tidak memakai prefix
`NEXT_PUBLIC_`.

### 6.2 Row Level Security & otorisasi

Prinsip: **deny by default**. Tabel bisnis dan tabel pengguna diakses dari server memakai
koneksi owner (`DATABASE_URL`); otorisasi ditegakkan di Data Access Layer. RLS diaktifkan
tanpa policy pada semua tabel sehingga role non-owner tidak dapat membaca data secara
default. Detail skema ada di `db/migrations/0001_init.sql`.

### 6.3 Data Access Layer

`lib/auth.ts`:

- `authenticateUser(email, password)` — membaca `app_users`, verifikasi scrypt constant-time.
- `createSession(userId)` / `destroySession()` — token acak 32 byte di cookie `ssai_session`
  (HttpOnly, 8 jam); hanya hash SHA-256 token yang disimpan di `user_sessions`.
- `getViewer()` — membaca cookie demo atau memverifikasi sesi ke database; mengembalikan
  `{ mode: 'demo' | 'live', id, email, name, role }` atau `null`.
- `requireViewer()` — memanggil `getViewer()` dan `redirect('/login')` bila null.
  Dipakai di layout dashboard dan setiap halaman.

`lib/data/dashboard.ts`:

- Menerima `viewer` dan `locale`. Mode demo → `demo-data`. Mode live → query Neon lalu
  mapping ke tipe domain yang sama.
- Halaman tidak pernah memanggil database langsung, sehingga aturan akses terpusat.

## 7. Environment variables

| Variabel | Wajib | Terlihat di browser | Keterangan |
| --- | --- | --- | --- |
| `DATABASE_URL` | untuk live | **tidak** | Connection string pooled Neon; hanya server |
| `NEXT_PUBLIC_APP_NAME` | tidak | ya | Nama aplikasi |
| `NEXT_PUBLIC_APP_URL` | tidak | ya | URL kanonis |

Aturan:

1. `.env.local` masuk `.gitignore`; hanya `.env.example` yang di-commit.
2. Validasi `DATABASE_URL` harus berupa URL `postgresql://` / `postgres://` dengan host.
3. Variabel tanpa prefix `NEXT_PUBLIC_` tidak pernah diimpor ke Client Component.
4. Nilai env dibaca di runtime server sedapat mungkin—tidak di-hardcode.
5. Di Vercel, env diatur per environment (Production/Preview/Development).

## 8. Keamanan aplikasi

| Kontrol | Implementasi |
| --- | --- |
| Security headers | `next.config.ts`: HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP |
| Tanpa `X-Powered-By` | `poweredByHeader: false` |
| Cookie sesi | `ssai_session`: HttpOnly + Secure (produksi) + SameSite=Lax, 8 jam; demo cookie `ssai_demo` HttpOnly |
| Password | scrypt (N=16384, r=8, p=1, salt 16 byte), perbandingan constant-time |
| Proteksi rute | `proxy.ts` + `requireViewer()` di DAL |
| Otorisasi mutasi | Cek viewer di setiap Server Action; akses database hanya dari server |
| Input validation | Validasi email/password di server action; skenario di-clamp di kedua sisi |
| Secret management | Environment variables; `.env.local` di-ignore |
| Ketergantungan | Versi di-pin di `package-lock.json` |

Catatan: konten landing page bersifat statis. Untuk produksi sebaiknya tambahkan CSP nonce
ketika konten dinamis/embed pihak ketiga mulai digunakan.

## 9. Deploy: GitHub → Vercel + Neon

1. **GitHub**: repositori mandiri `nestle-smart-stock-ai` (lihat README). Jangan commit `.env.local`.
2. **Neon**: buat proyek, salin pooled connection string, lalu jalankan `npm run db:migrate` dan
   (opsional) `npm run db:seed`.
3. **Vercel**: Import repository → framework terdeteksi Next.js → root directory `.` →
   tambahkan `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, (opsional) `NEXT_PUBLIC_APP_NAME` untuk
   Production & Preview → Deploy.
4. Build tidak membutuhkan `DATABASE_URL` (mode demo), sehingga preview selalu hidup.
5. Buat pengguna produksi dengan `node scripts/create-user.mjs ...` memakai `DATABASE_URL` produksi.

## 10. Kinerja dan observabilitas

- Server Components untuk data yang tidak interaktif; Client Components hanya untuk chart,
  filter, dan simulator.
- Dataset demo dibangkitkan sekali per proses (cached) dan deterministik—tidak ada
  perbedaan render server/klien.
- `/api/health` mengembalikan `{ status, app, mode, database, time }` tanpa membocorkan kredensial.
- Rekomendasi produksi: Vercel Analytics/Speed Insights, log error terstruktur, dan
  monitoring query lambat di Neon.

## 11. Keputusan arsitektur (ADR ringkas)

| ID | Keputusan | Alternatif | Alasan |
| --- | --- | --- | --- |
| ADR-01 | Next.js 16 App Router + Server Actions | SPA + API terpisah | Lebih sedikit kode glue, aman di server, optimal di Vercel |
| ADR-02 | Neon + autentikasi sesi aplikasi (scrypt, cookie HttpOnly) | Supabase Auth + RLS | Satu backend Postgres (Neon) untuk data & sesi; tanpa ketergantungan layanan auth eksternal |
| ADR-03 | Demo mode dengan dataset sintetis | Wajib Supabase sejak awal | Bisa dinilai/dilihat tanpa kredensial; memisahkan data demo & live |
| ADR-04 | SVG chart kustom | Recharts/Chart.js | Bundle kecil, kontrol penuh, tanpa masalah SSR |
| ADR-05 | CSS kustom + tokens | Tailwind | Desain khas tanpa langkah build tambahan |
| ADR-06 | `proxy.ts` (bukan `middleware.ts`) | middleware | Mengikuti Next.js 16; middleware deprecated |
