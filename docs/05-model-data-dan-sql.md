# 05 — Model Data & SQL

Skema lengkap ada di [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql).
Dokumen ini menjelaskan alasan desain dan cara pakainya.

## 1. ERD

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "memiliki"
  PROFILES ||--o{ SCENARIOS : "membuat"
  PROFILES ||--o{ AUDIT_LOGS : "melakukan"
  PRODUCTS ||--o{ DEMAND_HISTORY : "dicatat"
  PRODUCTS ||--o{ FORECASTS : "diprakirakan"
  PRODUCTS ||--o{ INVENTORY_SNAPSHOTS : "disimpan"
  PRODUCTS ||--o{ REORDER_RECOMMENDATIONS : "direkomendasikan"
  PRODUCTS ||--o{ ALERTS : "memicu"
  LOCATIONS ||--o{ DEMAND_HISTORY : "lokasi"
  LOCATIONS ||--o{ FORECASTS : "lokasi"
  LOCATIONS ||--o{ INVENTORY_SNAPSHOTS : "gudang"
  LOCATIONS ||--o{ REORDER_RECOMMENDATIONS : "tujuan"
  LOCATIONS ||--o{ ALERTS : "terkait"
  CHANNEL_PARTNERS ||--o{ DEMAND_HISTORY : "kanal"
  CHANNEL_PARTNERS ||--o{ FORECASTS : "kanal"
```

## 2. Tabel

### 2.1 `profiles`

Menyimpan profil aplikasi yang terhubung 1:1 dengan `auth.users`.

| Kolom | Tipe | Catatan |
| --- | --- | --- |
| `id` | uuid PK | FK ke `auth.users(id)` on delete cascade |
| `full_name` | text | Nama tampilan |
| `role` | `user_role` | `planner` (default), `manager`, `admin`, `viewer` |
| `region` | text | Opsional, untuk scoping masa depan |
| `created_at`, `updated_at` | timestamptz | Otomatis |

Trigger `on_auth_user_created` membuat profil otomatis saat user mendaftar.

### 2.2 `products`

Master SKU. `id` UUID, `sku` unik, `name`, `brand`, `category`, `unit`, `case_size`,
`shelf_life_days`, `unit_cost`, `is_active`.

### 2.3 `locations`

Gudang/DC/pabrik/distributor. `code` unik, `name`, `type` (`dc`, `plant`, `distributor`),
`city`, `region`, `lead_time_days`, `is_active`.

### 2.4 `channel_partners`

Mitra/kanal penjualan: `name`, `channel_type` (`modern_trade`, `general_trade`,
`ecommerce`, `horeca`), `region`, `is_active`.

### 2.5 `demand_history`

Fakta permintaan mingguan. Grain: produk × lokasi × kanal × `week_start` (unik).

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `actual_qty` | numeric(14,2) | Permintaan aktual (unit penjualan) |
| `promo_flag` | boolean | Apakah ada aktivitas promo |
| `price_index` | numeric(6,3) | Indeks harga (1.000 = harga normal) |
| `holiday_flag` | boolean | Pekan libur/event besar |

### 2.6 `forecasts`

Output model. Grain: produk × lokasi × kanal × `forecast_week` × `model_version`.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `p10`, `p50`, `p90` | numeric(14,2) | Kuantil forecast |
| `horizon_weeks` | int | Jarak dari tanggal forecast dibuat |
| `model_version` | text | Mis. `ensemble-v0.4` |
| `mape` | numeric(6,4) | Akurasi historis model pada segmen |
| `drivers` | jsonb | Array `{factor, impact}` untuk explainability |

### 2.7 `inventory_snapshots`

Snapshot harian posisi stok per produk–lokasi. `on_hand_qty`, `in_transit_qty`,
`reserved_qty`, `avg_daily_demand`, `safety_stock`, `reorder_point`, `lead_time_days`.
Unik per produk × lokasi × tanggal.

View `v_inventory_position` mengambil snapshot terbaru per produk–lokasi
(`distinct on ... order by snapshot_date desc`).

### 2.8 `reorder_recommendations`

Rekomendasi order: `recommended_qty`, `order_by_date`, `rationale`,
`expected_service_level`, `status` (`open`, `accepted`, `adjusted`, `rejected`).

### 2.9 `alerts`

`type` (`stockout_risk`, `overstock`, `forecast_bias`, `expiry_risk`, `data_quality`),
`severity` (`critical`, `high`, `medium`, `low`), `status` (`open`, `acknowledged`,
`resolved`, `dismissed`), `title`, `description`, `recommended_action`.

### 2.10 `scenarios`

Menyimpan asumsi what-if: `name`, `product_id`, `location_id`, `assumptions jsonb`,
`result jsonb`, `created_by`.

Contoh `assumptions`:

```json
{
  "promo_uplift_pct": 15,
  "lead_time_delta_days": 3,
  "service_level_pct": 97,
  "demand_change_pct": 5
}
```

### 2.11 `audit_logs`

Jejak audit generik: `user_id`, `action`, `entity`, `entity_id`, `metadata jsonb`,
`created_at`.

### 2.12 `data_sources`

Status integrasi: `name`, `kind`, `status` (`connected`, `pending`, `degraded`),
`last_synced_at`, `freshness_sla`, `notes`.

## 3. Index

| Tabel | Index | Alasan |
| --- | --- | --- |
| `demand_history` | `(product_id, location_id, week_start desc)` | Query deret waktu |
| `forecasts` | `(product_id, location_id, forecast_week)` | Explorer forecast |
| `inventory_snapshots` | `(product_id, distinct snapshot_date desc)` | Snapshot terbaru |
| `alerts` | `(status, severity)` | Daftar alert |
| `alerts` | `(product_id, created_at desc)` | Alert per SKU |
| `reorder_recommendations` | `(status, order_by_date)` | Antrean rekomendasi |

## 4. Row Level Security

Semua tabel bisnis mengaktifkan RLS. Helper `security definer` dengan `search_path = public`:

- `public.current_user_role()` → role user dari `profiles`.
- `public.is_staff()` → role ∈ {planner, manager, admin}.
- `public.is_manager()` → role ∈ {manager, admin}.

| Tabel | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `profiles` | pemilik atau manager/admin | via trigger | pemilik (nama) atau admin | admin |
| `products`, `locations`, `channel_partners` | staf | manager/admin | manager/admin | manager/admin |
| `demand_history`, `forecasts`, `inventory_snapshots`, `data_sources` | staf | manager/admin | manager/admin | manager/admin |
| `reorder_recommendations`, `alerts` | staf | staf | staf | manager/admin |
| `scenarios` | staf | staf (dengan `created_by = auth.uid()`) | pembuat atau manager/admin | pembuat atau manager/admin |
| `audit_logs` | manager/admin | staf (dengan `user_id = auth.uid()`) | — | — |

Catatan: `service_role` melewati RLS, tetapi tidak dipakai oleh runtime aplikasi.

## 5. Seed dan onboarding

1. Buat project Supabase.
2. Jalankan `supabase/migrations/0001_init.sql` di SQL Editor.
3. (Opsional) Jalankan `supabase/seed.sql` untuk data demo di database.
4. Buat user di Authentication → Users (atau undang via email), lalu pastikan profilnya
   memiliki role yang sesuai:
   ```sql
   update public.profiles set role = 'manager' where id = '<user-uuid>';
   ```
5. Isi `.env.local` dengan URL dan anon key.
6. Aplikasi otomatis masuk mode live; data demo TS tidak lagi dipakai untuk sesi live.

## 6. Kontrak data untuk integrasi model

Agar model ML eksternal dapat menulis output tanpa mengubah aplikasi:

- **Input training**: tabel `demand_history` (minimal 104 baris per seri).
- **Output forecast**: insert ke `forecasts` dengan `model_version`, `p10 ≤ p50 ≤ p90`,
  dan `drivers` berupa array JSON.
- **Rekomendasi**: insert ke `reorder_recommendations` dengan `rationale` tekstual.
- **Alert**: insert ke `alerts`; aplikasi membaca status terbaru.
- **Idempotensi**: gunakan `on conflict ... do update` pada unique key yang tersedia.

Contoh upsert forecast:

```sql
insert into public.forecasts
  (product_id, location_id, channel_id, forecast_week, horizon_weeks, p10, p50, p90, model_version, mape, drivers)
values
  ('<product>', '<location>', '<channel>', '2026-01-05', 2, 1240, 1580, 2010, 'ensemble-v0.4', 0.118, '[{"factor":"promo","impact":"+18%"}]')
on conflict (product_id, location_id, channel_id, forecast_week, model_version)
do update set p10 = excluded.p10, p50 = excluded.p50, p90 = excluded.p90, drivers = excluded.drivers, mape = excluded.mape;
```

## 7. Retensi & arsitektur data jangka panjang

- `demand_history` dan `forecasts` dapat dipartisi per tahun bila volume besar.
- Snapshot inventori > 2 tahun dapat dipindahkan ke cold storage.
- Audit log disimpan minimal 1 tahun sesuai kebijakan perusahaan.
- Backup otomatis Supabase + uji restore berkala.
