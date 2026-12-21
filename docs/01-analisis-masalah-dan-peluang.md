# 01 â€” Analisis Masalah & Peluang

> **Batasan penelitian.** Dokumen ini disusun dari riset publik (situs NestlÃ© Indonesia,
> laporan tahunan NestlÃ©, literatur supply chain FMCG) dan pola umum industri. Tidak ada
> data internal NestlÃ© yang digunakan. Angka pada bagian *sizing* adalah **ilustrasi
> berasumsi** dan harus divalidasi dengan data nyata sebelum dijadikan dasar investasi.

## 1. Ringkasan eksekutif

NestlÃ© Indonesia menjual portofolio produk yang sangat beragamâ€”dari susu pertumbuhan,
kopi, dan cokelat hingga makanan bayi, kuliner, dan air minumâ€”melalui kombinasi modern
trade, general trade, e-commerce, dan kanal food service. Keragaman ini adalah kekuatan
komersial sekaligus sumber kompleksitas perencanaan: setiap SKU memiliki pola permintaan,
umur simpan, margin, dan prioritas layanan yang berbeda di setiap lokasi.

Masalah inti bukan â€œtidak punya dataâ€, melainkan **data yang tersebar dan keputusan yang
terlambat**. Forecast sering menjadi artefak spreadsheet yang diperdebatkan, bukan sinyal
yang dapat dieksekusi. Akibatnya planner menghabiskan waktu untuk rekonsiliasi angka,
sementara peluang dan risiko sudah berubah sebelum keputusan diambil.

Peluang terbesarnya bukan sekadar â€œmemakai AIâ€, tetapi membangun **loop keputusan**:
sinyal permintaan â†’ forecast probabilistik â†’ posisi inventori â†’ rekomendasi aksi â†’
keputusan planner â†’ umpan balik akurasi. Loop inilah yang dirancang dalam Smart Stock AI.

## 2. Profil bisnis dan konteks rantai pasok

NestlÃ© beroperasi di Indonesia sejak 1971 dan memiliki kombinasi fasilitas produksi,
gudang, serta jaringan distribusi nasional. Produknya menyentuh hampir seluruh kanal
ritel: hypermarket, minimarket, toko kelontong, apotek, e-commerce, hingga hotel, restoran,
dan kafe. Beberapa merek yang mudah dikenali publik antara lain Milo, Dancow, NescafÃ©,
KitKat, Cerelac, Bear Brand, Maggi, dan Pure Life.

Karakteristik yang relevan untuk perencanaan:

| Karakteristik | Implikasi perencanaan |
| --- | --- |
| Portofolio multi-kategori | Prioritas layanan dan pola musim berbeda per kategori |
| Produk musiman (Lebaran, Natal, back-to-school) | Forecast baseline harus dimusimkan, bukan dirata-rata |
| Produk berumur simpan terbatas | Overstock berubah menjadi waste, bukan hanya biaya simpan |
| Banyak kanal & distributor | Visibilitas stok hilir sering tidak lengkap |
| Promosi dan trade program | Permintaan melonjak lalu â€œmencuriâ€ demand periode berikutnya |
| Lead time bervariasi per wilayah | Buffer harus berbeda per lokasi, bukan satu angka global |
| SKU baru & delisting | Cold start dan lifecycle harus ditangani eksplisit |

## 3. Peta proses demand-to-delivery

```mermaid
flowchart LR
  A[Sinyal pasar<br/>POS, order distributor,<br/>e-commerce, promo plan] --> B[Perencanaan demand<br/>forecast per SKU-lokasi-kanal]
  B --> C[Rencana pasokan<br/>produksi & alokasi]
  C --> D[Distribusi<br/>DC â†’ distributor â†’ toko]
  D --> E[Penjualan & stok kanal]
  E --> A
  B --> F[Kebijakan inventori<br/>safety stock, ROP]
  F --> C
  G[Event eksternal<br/>cuaca, hari libur,<br/>kompetitor] --> B
```

Titik lemah yang paling sering muncul:

1. **Sinyal hilir terlambat** â€” order distributor adalah lagging indicator; POS lebih cepat
   tetapi tidak selalu tersedia dan formatnya berbeda-beda.
2. **Rekonsiliasi manual** â€” angka forecast, budget, dan kapasitas hidup di file berbeda.
3. **Satu angka untuk semua risiko** â€” safety stock global tidak mencerminkan variasi
   lead time dan service level per kanal.
4. **Tidak ada memori keputusan** â€” alasan override planner tidak tercatat, sehingga model
   tidak pernah belajar dari koreksi manusia.

## 4. Identifikasi masalah

### 4.1 Masalah strategis

| ID | Masalah | Akar penyebab | Dampak bisnis |
| --- | --- | --- | --- |
| P1 | Forecast tidak akurat pada periode promo & musim | Model baseline tidak memisahkan efek promo, harga, dan kalender | Stockout saat puncak, sisa stok setelah promo |
| P2 | Distribusi stok tidak selaras dengan permintaan | Alokasi berbasis historis dan kebiasaan, bukan risiko | Kehilangan penjualan di lokasi A, overstock di lokasi B |
| P3 | Biaya persediaan dan waste tinggi | Buffer tidak dibedakan per SKU/lokasi; produk pendek umur disimpan terlalu lama | Write-off, biaya simpan, modal kerja tertahan |
| P4 | Planner kekurangan waktu untuk analisis | Rekonsiliasi manual, banyak spreadsheet, approval berlapis | Keputusan terlambat, lembur, knowledge terpusat pada sedikit orang |

### 4.2 Masalah operasional

| ID | Masalah | Gejala yang dapat diamati | Metrik |
| --- | --- | --- | --- |
| P5 | Stockout pada SKU prioritas | Order tidak terpenuhi, substitusi, keluhan kanal | Fill rate, stockout rate |
| P6 | Overstock dan slow-moving | Days of cover jauh di atas target, stok menua | Inventory days, % slow-moving |
| P7 | Sinyal promo terlambat masuk | Lonjakan tidak terlihat sampai order masuk | Forecast bias periode promo |
| P8 | Data tidak dapat dipercaya | Master SKU ganda, satuan berbeda, snapshot tidak konsisten | Data quality score |
| P9 | Kurangnya explainability | Planner tidak tahu mengapa angka berubah | Tingkat adopsi rekomendasi |

### 4.3 Problem statement

> **Planner demand dan inventory NestlÃ© Indonesia perlu memutuskan berapa banyak stok
> dialokasikan per SKUâ€“lokasiâ€“kanal setiap minggu, tetapi mereka bekerja dengan forecast
> yang tidak probabilistik, data yang tersebar, dan rekomendasi yang tidak menjelaskan
> trade-off. Akibatnya keputusan memakan waktu dan menghasilkan stockout sekaligus
> overstock.**

**How might we** membuat keputusan alokasi mingguan menjadi lebih cepat, lebih terukur,
dan lebih dapat dipertanggungjawabkanâ€”tanpa menghilangkan kendali manusia atas keputusan?

## 5. Peluang pengembangan

### 5.1 Peluang operasional

1. **Forecast probabilistik** â†’ planner dapat memilih service level secara sadar.
2. **Otomasi perhitungan buffer** â†’ safety stock berbeda per SKU/lokasi/kanal.
3. **Prioritas aksi** â†’ daftar â€œapa yang harus dilakukan minggu iniâ€ menggantikan ratusan
   baris spreadsheet.
4. **Scenario planning** â†’ uji dampak promo atau keterlambatan sebelum komitmen order.
5. **Feedback loop** â†’ override planner menjadi label untuk perbaikan model.

### 5.2 Peluang pengalaman pengguna

- Satu layar control tower dengan KPI yang dapat ditelusuri sampai SKU.
- Penjelasan sederhana: â€œforecast naik karena promo + payday + tren 4 mingguâ€.
- Rekomendasi yang menyertakan jumlah, tanggal order, dan konsekuensi bila diabaikan.
- Mode gelap/terang tidak diprioritaskan; **kejelasan angka** lebih penting.

### 5.3 Ilustrasi sizing (asumsi, bukan klaim)

Kerangka berikut dapat dipakai saat data nyata tersedia:

```
Nilai peluang tahunan =
  (Pengurangan stockout Ã— margin harian Ã— hari)
+ (Pengurangan overstock Ã— biaya simpan/write-off)
+ (Pengurangan jam kerja planner Ã— biaya jam)
- (Biaya platform + model + perubahan proses)
```

Contoh **ilustratif** untuk satu unit pilot dengan 300 SKU, 8 lokasi:

| Asumsi | Nilai ilustrasi | Catatan |
| --- | --- | --- |
| Nilai penjualan pilot/tahun | Rp 1,2 triliun | Angka fiktif untuk latihan |
| Stockout rate saat ini | 4,0% | Harus diukur baseline |
| Potensi penurunan stockout | 25% relatif | Target konservatif |
| Margin kotor | 30% | Asumsi |
| Nilai penjualan yang diselamatkan | Rp 3,6 miliar | 1,2 T Ã— 4% Ã— 25% Ã— 30% |
| Overstock pilot | Rp 90 miliar | Asumsi |
| Penurunan overstock | 8% | Target |
| Penghematan biaya simpan 12%/tahun | Rp 864 juta | 90 M Ã— 8% Ã— 12% |
| Penghematan planner | 6 FTE Ã— 30% Ã— Rp 180 juta | Rp 324 juta |
| **Manfaat kasar** | **Â± Rp 4,8 miliar/tahun** | Sebelum biaya |

Angka di atas **tidak boleh** dikutip sebagai hasil nyata. Fungsinya menunjukkan bahwa
case bisnis dapat dibangun secara transparan dan dapat diuji dengan data pilot.

## 6. Stakeholder dan kebutuhan

| Stakeholder | Tujuan utama | Kebutuhan informasi | Risiko bila gagal |
| --- | --- | --- | --- |
| Demand planner | Forecast akurat & cepat | P50/P90, driver, akurasi historis | Override berlebihan, kelelahan |
| Inventory manager | Stok cukup, modal kerja efisien | DOH, ROP, rekomendasi order | Stockout atau overstock |
| Supply chain manager | Layanan & biaya seimbang | KPI agregat, alert, skenario | Keputusan reaktif |
| Sales & marketing | Produk tersedia saat promo | Forecast promo, alokasi | Promo tidak terpenuhi |
| Finance | Prediktabilitas | Nilai persediaan, proyeksi | Modal kerja membengkak |
| IT / data | Sistem aman & terpelihara | Audit, akses, integrasi | Risiko kebocoran data |

## 7. Asumsi dan hal yang harus divalidasi

1. Ketersediaan data historis minimal 104 minggu per SKUâ€“lokasiâ€“kanal.
2. Kalender promo dan event dapat diekstrak dari sistem trade marketing.
3. Data stok dan in-transit cukup segar (idealnya harian).
4. Planner bersedia memakai rekomendasi bila alasannya jelas.
5. Tidak ada perubahan struktur master data selama pilot.
6. Kanal e-commerce dan distributor dapat menyediakan data pada granularitas yang sama.

Jika salah satu asumsi tidak terpenuhi, ruang lingkup pilot harus dipersempitâ€”bukan
dipaksakan.

## 8. Referensi

- NestlÃ© Indonesia â€” https://www.nestle.co.id/ (profil perusahaan, merek, dan kanal)
- NestlÃ© Annual Report â€” kerangka *demand forecasting* dan *end-to-end supply chain*
- Literatur akademik: *Forecasting: Principles and Practice* (Hyndman & Athanasopoulos);
  *Inventory Management and Production Planning and Scheduling* (Silver, Pyke, Peterson)
- Praktik industri FMCG: CPFR, S&OP, probabilistic forecasting, multi-echelon inventory

> Semua nama merek adalah milik pemegang hak masing-masing. Penggunaan nama bertujuan
> deskriptif untuk studi kasus.
