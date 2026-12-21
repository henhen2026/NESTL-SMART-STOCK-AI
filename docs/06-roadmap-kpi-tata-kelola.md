# 06 — Roadmap, KPI & Tata Kelola

## 1. Roadmap 24 minggu (pilot)

```mermaid
gantt
  title Roadmap pilot Smart Stock AI
  dateFormat  YYYY-MM-DD
  axisFormat  %b %Y
  section Fase 0 — Fondasi
  Discovery & baseline data        :a1, 2026-01-05, 21d
  Desain & persetujuan keamanan    :a2, after a1, 14d
  section Fase 1 — MVP
  Platform web + auth + dashboard  :b1, after a2, 28d
  Integrasi data pilot (ERP/POS)   :b2, after a2, 35d
  section Fase 2 — Model
  Feature engineering & baseline   :c1, after a1, 28d
  Training, backtest, ensemble     :c2, after c1, 28d
  section Fase 3 — Pilot
  UAT & pelatihan planner          :d1, after c2, 14d
  Operasi paralel 8 minggu         :d2, after d1, 56d
  section Fase 4 — Evaluasi
  Evaluasi dampak & keputusan scale:e1, after d2, 21d
```

**Gate keputusan**

| Gate | Kriteria lanjut |
| --- | --- |
| G0 — Setelah discovery | Data ≥ 3 sumber tersedia, sponsor sepakat, baseline terukur |
| G1 — Setelah MVP | Tidak ada temuan keamanan kritis, UAT lulus, adoption > 70% pengguna pilot |
| G2 — Setelah paralel | wMAPE turun ≥ 10% relatif; tidak ada kenaikan stockout signifikan |
| G3 — Setelah evaluasi | Manfaat terverifikasi ≥ biaya; rencana scale disetujui |

## 2. KPI tree

```
Dampak bisnis
├─ Pertumbuhan penjualan yang terlindungi
│  ├─ Fill rate (%)                      → naik
│  ├─ Stockout rate SKU prioritas (%)    → turun
│  └─ Revenue at risk (Rp)               → turun
├─ Efisiensi modal kerja
│  ├─ Inventory days of cover            → turun ke target
│  ├─ Nilai persediaan (Rp)              → stabil/turun
│  └─ Waste & write-off (%)              → turun
├─ Produktivitas planner
│  ├─ Waktu siklus forecast (jam)        → turun
│  └─ % rekomendasi diterima             → naik
└─ Kualitas AI
   ├─ wMAPE (%)                          → turun
   ├─ Forecast bias (%)                  → mendekati 0
   ├─ Pinball loss P10/P90               → turun
   └─ Override rate beralasan            → terpantau
```

## 3. Target pilot (hipotesis yang diuji)

| KPI | Baseline (ukur dulu) | Target pilot | Cara ukur |
| --- | --- | --- | --- |
| wMAPE SKU prioritas | dicatat | −10% relatif | Backtest + aktual mingguan |
| Forecast bias | dicatat | dalam ±5% | Σ(forecast−aktual)/Σaktual |
| Fill rate | dicatat | +1–2 poin | Order terpenuhi / total order |
| Stockout SKU A | dicatat | −20% | Hari stok kosong |
| Inventory days | dicatat | −5% | Rata-rata on-hand / COGS harian |
| Waste produk pendek umur | dicatat | −10% | Write-off / penjualan |
| Waktu siklus forecast | dicatat | −30% | Log waktu kerja planner |
| Adopsi rekomendasi | — | ≥ 60% | Diterima+disetujui / total |

Angka target adalah hipotesis untuk diuji, bukan janji hasil.

## 4. Desain pilot

- **Cakupan**: 2 kategori, 150–300 SKU, 6–10 lokasi, 2 kanal utama.
- **Durasi**: 8 minggu operasi paralel (rekomendasi AI vs proses saat ini).
- **Desain**: sebelum–sesudah dengan kontrol SKU yang tidak memakai rekomendasi bila
  memungkinkan.
- **Peserta**: 3–5 demand planner, 2 inventory manager, 1 supply chain manager.
- **Ritual**: stand-up mingguan 30 menit untuk meninjau alert kritis dan override.

## 5. Peran & tanggung jawab (RACI ringkas)

| Aktivitas | Sponsor | Supply Chain | Demand Planning | IT/Data | Vendor/Tim AI |
| --- | --- | --- | --- | --- | --- |
| Persetujuan kasus bisnis | A | R | C | C | I |
| Akses & kualitas data | I | C | C | R/A | C |
| Pengembangan model | I | C | C | C | R/A |
| Keamanan & kepatuhan | A | I | I | R | C |
| UAT & pelatihan | I | A | R | C | C |
| Evaluasi dampak | A | R | C | C | C |

R = Responsible, A = Accountable, C = Consulted, I = Informed.

## 6. Risiko & mitigasi

| ID | Risiko | Dampak | Probabilitas | Mitigasi |
| --- | --- | --- | --- | --- |
| R1 | Data historis tidak lengkap | Model lemah | Tinggi | Model global, fallback baseline, perbaiki ingestion |
| R2 | Kualitas data POS buruk | Forecast bias | Tinggi | Validasi, karantina, monitoring kualitas |
| R3 | Planner tidak mempercayai AI | Adopsi rendah | Sedang | Explainability, human-in-the-loop, pelatihan |
| R4 | Kebocoran data/kredensial | Sangat tinggi | Rendah | RLS, env vars, rotasi kunci, audit akses |
| R5 | Perubahan promo mendadak | Forecast meleset | Sedang | Input promo cepat, skenario, buffer P90 |
| R6 | Overfitting backtest | Generalisasi buruk | Sedang | Rolling origin, holdout, monitoring drift |
| R7 | Ketergantungan vendor | Biaya jangka panjang | Rendah | Arsitektur terbuka, data milik perusahaan |
| R8 | Ekspektasi penghematan berlebihan | Kekecewaan | Sedang | Baseline transparan, target konservatif |

## 7. Perubahan proses & manajemen

- **Sebelum**: planner bekerja dari spreadsheet, keputusan didokumentasikan lemah.
- **Sesudah**: planner memulai dari daftar prioritas, meninjau penjelasan, lalu
  memutuskan; alasan override tercatat.
- **Pelatihan**: 2 sesi (control tower + scenario planner) dan panduan 1 halaman.
- **Komunikasi**: dashboard KPI mingguan ke sponsor; retrospektif tiap 2 minggu.

## 8. Rencana scale (setelah pilot berhasil)

1. Perluas cakupan SKU/lokasi secara bertahap (gelombang per kategori).
2. Hubungkan data real-time dari ERP/POS dan jadwalkan scoring otomatis.
3. Aktifkan workflow persetujuan dan notifikasi.
4. Tambahkan multi-echelon allocation dan optimasi kapasitas.
5. Bangun pusat keunggulan (CoE) untuk model, data quality, dan tata kelola.

## 9. Status implementasi prototipe

| Item | Status |
| --- | --- |
| Dokumen analisis & perencanaan | Selesai (dokumen 01–06) |
| Skema database + RLS | Selesai (`supabase/migrations/0001_init.sql`) |
| Integrasi Supabase Auth | Selesai, siap diisi kredensial |
| Demo mode tanpa kredensial | Selesai |
| Dashboard & fitur MVP | Selesai |
| Model ML nyata & integrasi ERP | Belum — di luar cakupan prototipe |
| Pilot & pengukuran dampak | Belum — membutuhkan data dan persetujuan perusahaan |
