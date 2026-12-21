# 04 — Arsitektur Teknis

## 1. Stack

| Lapisan | Teknologi | Alasan |
| --- | --- | --- |
| Framework | Next.js 16.5 (App Router, Turbopack) + React 19 | Server Components, Server Actions, Proxy, siap Vercel |
| Bahasa | TypeScript strict | Kontrak data dan refactor aman |
| Database | Supabase Postgres | Relasional, JSONB untuk driver/asumsi, RLS |
| Autentikasi | Supabase Auth (`@supabase/ssr`) | Cookie-based session, aman di Server Components |
| Styling | CSS kustom (design tokens) | Ringan, tanpa dependensi build tambahan |
| Grafik | SVG native komponen React | Tanpa library berat, SSR-friendly, aksesibel |
| Hosting | Vercel + Supabase Cloud | Deploy otomatis dari GitHub |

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

  subgraph Supabase
    AU[Auth]
    DB[(Postgres + RLS)]
  end

  U --> P --> L
  L --> DAL
  C --> L
  U --> A --> AU
  DAL -->|mode live| DB
  DAL -->|mode demo| DEMO[(demo-data.ts<br/>sintetis & deterministik)]
  P -.->|getUser refresh| AU
  H --> U
```

## 3. Alur autentikasi

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js (proxy + server action)
  participant S as Supabase Auth
  B->>N: POST login (email, password)
  N->>S: signInWithPassword
  S-->>N: session tokens
  N-->>B: Set-Cookie (HttpOnly, SameSite=Lax) + redirect /dashboard
  B->>N: GET /dashboard
  N->>N: proxy refresh session (getUser)
  N->>N: DAL requireViewer()
  alt belum login
    N-->>B: redirect /login
  else login valid
    N-->>B: render dashboard
  end
```

- `proxy.ts` (pengganti `middleware.ts` di Next.js 16) hanya melakukan **optimistic
  check** dan menyegarkan cookie sesi. Otorisasi tetap dilakukan di Data Access Layer
  (`requireViewer()`) dan di setiap Server Action.
- `proxy.ts` memakai runtime Node.js bawaan Next.js 16—tidak ada konfigurasi edge.

## 4. Mode demo dan mode live

| Aspek | Demo mode | Live mode |
| --- | --- | --- |
| Pemicu | `NEXT_PUBLIC_SUPABASE_URL` atau anon key kosong/tidak valid | Kedua env terisi valid |
| Login | Tombol “Masuk Mode Demo” (cookie `ssai_demo`, HttpOnly) | Supabase Auth email/password |
| Data | Dataset sintetis deterministik di `lib/demo-data.ts` | Query Supabase dengan RLS |
| Label UI | Banner “Demo dataset” di dashboard | Sumber data: Supabase |
| Keamanan | Tidak ada data nyata yang bisa diakses | Sesi tervalidasi server |

Demo mode **tidak** dinonaktifkan otomatis saat Supabase dikonfigurasi: pengguna yang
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
│  ├─ supabase/                  client.ts, server.ts, proxy.ts
│  ├─ auth.ts                    DAL: requireViewer(), getViewer()
│  ├─ demo-data.ts               generator dataset sintetis
│  ├─ simulation.ts              formula inventory & skenario
│  ├─ data/                      tipe & query Supabase
│  └─ format.ts                  format angka/rupiah/tanggal Indonesia
├─ supabase/
│  ├─ migrations/0001_init.sql   skema, index, RLS, view
│  ├─ seed.sql                   data demo SQL (opsional)
│  └─ README.md
├─ docs/                         analisis & perencanaan (dokumen 01–06)
├─ proxy.ts                      session refresh + route guard
├─ next.config.ts                security headers
├─ vercel.json                   konfigurasi framework
└─ .env.example / .env.local     konfigurasi rahasia (tidak di-commit)
```

## 6. Integrasi Supabase

### 6.1 Klien

| File | Konteks | Cookie handling |
| --- | --- | --- |
| `lib/supabase/client.ts` | Client Component | `createBrowserClient` (document.cookie) |
| `lib/supabase/server.ts` | Server Component, Server Action, Route Handler | `createServerClient` + `cookies()` async |
| `lib/supabase/proxy.ts` | `proxy.ts` | request/response cookies, refresh token |

Semua klien memakai **anon key** (atau publishable key) yang memang dirancang publik.
`SUPABASE_SERVICE_ROLE_KEY` tidak dipakai aplikasi dan tidak boleh diekspos.

### 6.2 Row Level Security

Prinsip: **deny by default**. Tabel bisnis hanya dapat dibaca staf (`planner`, `manager`,
`admin`) yang sudah login; penulisan dibatasi role. Detail kebijakan ada di dokumen 05
dan `supabase/migrations/0001_init.sql`.

### 6.3 Data Access Layer

`lib/auth.ts`:

- `getViewer()` — membaca cookie demo atau memverifikasi user Supabase; mengembalikan
  `{ mode: 'demo' | 'live', id, email, name, role }` atau `null`.
- `requireViewer()` — memanggil `getViewer()` dan `redirect('/login')` bila null.
  Dipakai di layout dashboard dan setiap halaman.

`lib/data/*`:

- Menerima `viewer`. Mode demo → `demo-data`. Mode live → query Supabase lalu mapping ke
  tipe domain yang sama.
- Halaman tidak pernah memanggil Supabase langsung, sehingga aturan akses terpusat.

## 7. Environment variables

| Variabel | Wajib | Terlihat di browser | Keterangan |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | untuk live | ya | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | untuk live | ya | Anon/publishable key; aman dengan RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | tidak | **tidak** | Hanya tooling server; tidak dipakai runtime aplikasi |
| `NEXT_PUBLIC_APP_NAME` | tidak | ya | Nama aplikasi |
| `NEXT_PUBLIC_APP_URL` | tidak | ya | URL kanonis |

Aturan:

1. `.env.local` masuk `.gitignore`; hanya `.env.example` yang di-commit.
2. Validasi URL harus `https://*.supabase.co` (kecuali localhost untuk Supabase CLI).
3. Variabel tanpa prefix `NEXT_PUBLIC_` tidak pernah diimpor ke Client Component.
4. Nilai env dibaca di runtime server sedapat mungkin—tidak di-hardcode.
5. Di Vercel, env diatur per environment (Production/Preview/Development).

## 8. Keamanan aplikasi

| Kontrol | Implementasi |
| --- | --- |
| Security headers | `next.config.ts`: HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP |
| Tanpa `X-Powered-By` | `poweredByHeader: false` |
| Cookie sesi | HttpOnly + Secure + SameSite=Lax (diatur `@supabase/ssr`); demo cookie HttpOnly |
| Proteksi rute | `proxy.ts` + `requireViewer()` di DAL |
| Otorisasi mutasi | Cek viewer di setiap Server Action; RLS di database |
| Input validation | Validasi email/password di server action; skenario di-clamp di kedua sisi |
| Secret management | Environment variables; `.env.local` di-ignore |
| Ketergantungan | Versi di-pin di `package-lock.json` |

Catatan: konten landing page bersifat statis. Untuk produksi sebaiknya tambahkan CSP nonce
ketika konten dinamis/embed pihak ketiga mulai digunakan.

## 9. Deploy: GitHub → Vercel

1. **GitHub**: jadikan folder `nestle-smart-stock-ai` sebagai root repository baru
   (lihat README bagian “Menghubungkan ke GitHub”). Jangan commit `.env.local`.
2. **Vercel**: Import repository → framework terdeteksi Next.js → root directory `.`
   (atau `nestle-smart-stock-ai` bila memakai monorepo).
3. Tambahkan environment variables `NEXT_PUBLIC_SUPABASE_URL` dan
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` untuk Production & Preview.
4. Deploy. Build tidak membutuhkan Supabase (demo mode), sehingga preview selalu hidup.
5. Di Supabase Auth → URL Configuration, tambahkan domain Vercel ke Site URL dan Redirect
   URLs agar cookie/redirect bekerja di produksi.
6. Jalankan migrasi SQL di Supabase sebelum mengaktifkan mode live.

## 10. Kinerja dan observabilitas

- Server Components untuk data yang tidak interaktif; Client Components hanya untuk chart,
  filter, dan simulator.
- Dataset demo dibangkitkan sekali per proses (cached) dan deterministik—tidak ada
  perbedaan render server/klien.
- `/api/health` mengembalikan `{ status, supabase: 'configured' | 'demo', timestamp }`
  tanpa membocorkan kredensial.
- Rekomendasi produksi: Vercel Analytics/Speed Insights, log error terstruktur, dan
  monitoring query lambat di Supabase.

## 11. Keputusan arsitektur (ADR ringkas)

| ID | Keputusan | Alternatif | Alasan |
| --- | --- | --- | --- |
| ADR-01 | Next.js 16 App Router + Server Actions | SPA + API terpisah | Lebih sedikit kode glue, aman di server, optimal di Vercel |
| ADR-02 | Supabase Auth + RLS | Auth kustom + JWT | Mengurangi risiko keamanan, standar industri |
| ADR-03 | Demo mode dengan dataset sintetis | Wajib Supabase sejak awal | Bisa dinilai/dilihat tanpa kredensial; memisahkan data demo & live |
| ADR-04 | SVG chart kustom | Recharts/Chart.js | Bundle kecil, kontrol penuh, tanpa masalah SSR |
| ADR-05 | CSS kustom + tokens | Tailwind | Desain khas tanpa langkah build tambahan |
| ADR-06 | `proxy.ts` (bukan `middleware.ts`) | middleware | Mengikuti Next.js 16; middleware deprecated |
