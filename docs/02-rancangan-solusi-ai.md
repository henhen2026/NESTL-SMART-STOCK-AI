# 02 — Rancangan Solusi AI

> Prinsip utama: **AI menghasilkan sinyal dan rekomendasi, bukan keputusan otonom.**
> Setiap output harus dapat dijelaskan, diukur, dan ditolak oleh planner.

## 1. Tujuan solusi

1. Menurunkan forecast error (wMAPE) dan bias pada SKU–lokasi–kanal prioritas.
2. Menurunkan stockout tanpa menaikkan total persediaan.
3. Memberi planner rekomendasi order/alokasi yang dapat langsung dieksekusi.
4. Menyediakan skenario “what-if” untuk promo, lead time, dan service level.
5. Menjaga jejak audit atas setiap rekomendasi dan override.

## 2. Arsitektur logis

```mermaid
flowchart TB
  subgraph Sumber
    A1[POS / order distributor]
    A2[Stok & in-transit]
    A3[Kalender promo & harga]
    A4[Master SKU & lokasi]
    A5[Event eksternal]
  end

  subgraph Data Platform
    B1[Ingestion & validasi]
    B2[Feature store<br/>lag, rolling, kalender, promo]
    B3[Data quality monitor]
  end

  subgraph AI Layer
    C1[Baseline statistik]
    C2[Gradient boosting]
    C3[Deep learning / global model]
    C4[Ensemble & reconciliation]
    C5[Probabilistic output P10/P50/P90]
  end

  subgraph Optimization
    D1[Safety stock & ROP]
    D2[Order quantity & timing]
    D3[Alokasi & prioritas]
    D4[Scenario engine]
  end

  subgraph Experience
    E1[Control tower]
    E2[Forecast explorer]
    E3[Planner & alerts]
  end

  Sumber --> B1 --> B2 --> AI Layer --> C5 --> Optimization --> Experience
  A3 --> B2
  B3 --> E1
  Experience -. override & feedback .-> B2
```

### 2.1 Lapisan data

- **Grain**: SKU × lokasi × kanal × minggu (hari untuk kanal yang datanya tersedia).
- **Histori minimum**: 104 minggu untuk model per-SKU; model global dapat mulai dari 26–52
  minggu dengan pooling.
- **Feature utama**:
  - lag permintaan (1–8 minggu), rolling mean/std (4, 8, 13 minggu)
  - tren dan musiman (Fourier term, week-of-year)
  - kalender: hari libur nasional, Lebaran, Natal, back-to-school, payday
  - promo: flag, diskon %, durasi, jenis promo, kanal
  - harga: price index terhadap harga acuan
  - posisi inventori: on-hand, in-transit, days of cover
  - eksternal: cuaca (opsional), indeks kompetitor (bila tersedia)
- **Kualitas data**: kelengkapan, duplikasi, outlier, perubahan master data. Data yang gagal
  validasi masuk karantina, bukan langsung dipakai.

### 2.2 Lapisan model

**Model baseline** (wajib ada sebagai pembanding):

- Seasonal naive (minggu yang sama tahun lalu)
- Exponential smoothing (ETS)
- Regresi musiman sederhana

**Model kandidat**:

- Gradient boosting (LightGBM/XGBoost) untuk tabular features.
- Global neural model (DeepAR/Temporal Fusion Transformer) untuk SKU baru dan pola
  lintas SKU.
- Model permintaan intermiten (Croston/SBA) untuk SKU lambat laku.

**Ensemble**: gabungkan model dengan bobot berdasarkan performa rolling-origin terbaru,
bukan bobot tetap. Ensemble biasanya lebih stabil daripada satu model tunggal.

**Probabilistik**: hasil akhir berupa kuantil P10/P50/P90, bukan hanya mean. Kuantil dipakai
untuk safety stock dan skenario layanan.

**Rekonsiliasi hierarki**: forecast level SKU–lokasi–kanal harus konsisten dengan level
agregat (total kanal, total lokasi). Gunakan pendekatan *bottom-up* + penyesuaian agar total
tidak “menciptakan” atau “menghilangkan” volume.

### 2.3 Output per SKU

```json
{
  "sku": "MILO-3IN1-20S",
  "location": "DC-CIKUPA",
  "channel": "MODERN_TRADE",
  "week": "2026-W04",
  "p10": 1240,
  "p50": 1580,
  "p90": 2010,
  "model_version": "ensemble-v0.4",
  "drivers": [
    { "factor": "promo", "impact": "+18%" },
    { "factor": "tren_4w", "impact": "+6%" },
    { "factor": "hari_libur", "impact": "+2%" }
  ],
  "confidence": "high"
}
```

## 3. Inventory optimization

### 3.1 Kebijakan berbasis risiko

Untuk setiap SKU–lokasi–kanal:

```
Safety stock = z(service level) × σ_demand_lead_time
Reorder point (ROP) = demand selama lead time + safety stock
```

- `σ_demand_lead_time` dihitung dari variabilitas demand dan lead time.
- `z` mengikuti target service level per segmen (mis. produk prioritas 98%, slow-moving 90%).
- Untuk produk berumur simpan pendek, tambahkan kendala *shelf-life coverage*: jangan
  memesan lebih dari yang dapat terjual sebelum tanggal kedaluwarsa.
- Untuk promo, gunakan forecast P90 sebagai basis order dan P10 untuk estimasi sisa stok.

### 3.2 Rekomendasi jumlah order

```
Net requirement = forecast selama review period + safety stock − posisi tersedia
Order quantity = clamp(net requirement, MOQ, kapasitas)
```

Pertimbangkan: MOQ, kelipatan case, kapasitas truk/gudang, lead time, dan tanggal promo.
Rekomendasi harus menyertakan **tanggal paling lambat order** dan **dampak bila diabaikan**.

### 3.3 Segmentasi kebijakan

| Segmen | Contoh | Target layanan | Prioritas |
| --- | --- | --- | --- |
| A — high volume, high margin | Susu pertumbuhan, kopi sachet | 97–98% | Lindungi stok |
| B — seasonal/promo | Cokelat musiman, hadiah | 95% | Fleksibel, pantau sisa |
| C — long tail | SKU niche | 90% | Efisiensi biaya |
| D — short shelf life | Produk dingin/susu cair | 98% + FEFO | Cegah waste |

### 3.4 Multi-echelon

Jika data memungkinkan, optimasi tidak berhenti di DC: pertimbangkan alokasi ke distributor
dan toko kunci. Namun MVP membatasi lingkup pada **DC → kanal** agar tidak bergantung pada
data POS yang belum tentu lengkap.

## 4. Prescriptive layer

Sistem tidak berhenti pada grafik. Setiap halaman harus menjawab:

1. **Apa yang berubah?** (forecast vs actual, posisi stok vs target)
2. **Mengapa?** (driver utama, data quality)
3. **Apa yang harus dilakukan?** (order, alokasi, eskalasi)
4. **Apa risikonya bila diabaikan?** (estimasi stockout/overstock)
5. **Siapa yang harus memutuskan?** (planner/manager, tenggat)

## 5. Scenario planner

Skenario MVP:

- uplift promo (% atau mingguan),
- perubahan lead time (hari),
- target service level (%), dan
- perubahan demand baseline (%).

Keluaran: projected ending inventory, stockout risk, overstock risk, rekomendasi order.
Semua asumsi disimpan agar hasil dapat direproduksi.

## 6. Explainability & human-in-the-loop

- **Driver card** menampilkan kontribusi fitur utama dalam bahasa bisnis.
- **Model card** berisi versi, tanggal training, metrik per segmen, dan batasan.
- **Override log** mencatat alasan planner; setelah 4–8 minggu, analisis apakah override
  meningkatkan atau menurunkan akurasi.
- **Confidence badge** mencegah pengguna terlalu percaya pada SKU dengan histori tipis.

## 7. MLOps dan siklus hidup

```mermaid
flowchart LR
  A[Data mingguan] --> B[Validasi]
  B --> C[Training & backtest]
  C --> D[Registri model]
  D --> E[Shadow scoring]
  E --> F[Approval]
  F --> G[Produksi]
  G --> H[Monitoring drift & akurasi]
  H --> A
```

- **Retraining**: mingguan untuk model global; bulanan untuk evaluasi kebijakan.
- **Backtesting**: rolling origin, minimal 12 titik evaluasi.
- **Monitoring**: wMAPE per segmen, bias, PSI feature drift, tingkat override, latency.
- **Rollback**: versi model sebelumnya tetap tersedia; keputusan dapat dikembalikan.
- **Model registry**: metadata versi, dataset hash, hyperparameter, metrik.

## 8. Evaluasi

| Level | Metrik | Kenapa penting |
| --- | --- | --- |
| Forecast | wMAPE, MAE, bias, pinball loss (P50/P90) | Akurasi dan kalibrasi probabilistik |
| Inventory | fill rate, stockout rate, days of cover, inventory value | Layanan vs modal kerja |
| Business | revenue at risk, waste, overtime planner | Dampak nyata |
| Adoption | % rekomendasi diterima, waktu keputusan | Apakah AI benar-benar dipakai |
| Trust | override rate, alasan override | Kualitas dan kepercayaan |

**Baseline wajib diukur** sebelum pilot. Tanpa baseline, perbaikan tidak dapat dibuktikan.

## 9. Guardrails, etika, dan tata kelola

1. **Data minimization** — hanya data yang diperlukan untuk perencanaan.
2. **Akses berbasis peran** — RLS dan pemeriksaan role di server action.
3. **Tidak ada PII di fitur model** — data pelanggan tidak diperlukan.
4. **Bias operasional** — pastikan SKU kecil/wilayah terpencil tidak selalu kalah alokasi.
5. **Transparansi** — label jelas untuk data demo vs produksi.
6. **Audit** — log perubahan rekomendasi, order, dan konfigurasi.
7. **Fail safe** — jika model gagal, sistem menampilkan baseline dan status, bukan angka palsu.
8. **Kepatuhan** — ikuti kebijakan data dan keamanan informasi perusahaan saat implementasi nyata.

## 10. Build vs buy

| Komponen | Rekomendasi | Alasan |
| --- | --- | --- |
| Forecasting platform | Build di atas model open-source / managed ML | Kontrol fitur promo & hierarki |
| Auth & database | Supabase | Cepat, aman, RLS, cocok untuk MVP |
| Optimization engine | Build (formula transparan) | Kebijakan harus dapat diaudit |
| BI | Aplikasi sendiri dulu | Fokus pada alur keputusan, bukan dashboard umum |
| Data integration | Bertahap (file → API → CDC) | Realitas data FMCG bertingkat |

## 11. Batasan yang diakui

- Aplikasi ini adalah **prototipe** dan memakai data sintetis; belum terhubung ke ERP/POS
  nyata.
- Model ML belum dilatih di dalam aplikasi; halaman forecast menampilkan output simulasi
  yang konsisten dengan kontrak data untuk integrasi model nyata.
- Optimasi inventori memakai formula yang disederhanakan; implementasi produksi perlu
  mempertimbangkan MOQ, kapasitas, dan kebijakan perusahaan.
- Tidak ada klaim penghematan nyata sampai pilot terukur dijalankan.
