-- =============================================================================
-- NESTLÉ SMART STOCK AI — seed.sql (OPSIONAL, Neon / Lakebase Postgres)
-- Data sintetis untuk mode live agar dashboard langsung berisi data contoh.
-- Jalankan SETELAH 0001_init.sql. Aman dijalankan ulang (on conflict do nothing).
-- Password hash dibuat dengan scrypt (lihat lib/password.ts).
-- =============================================================================

-- Produk ----------------------------------------------------------------------
insert into public.products (id, sku, name, brand, category, unit, case_size, shelf_life_days, unit_cost) values
  ('10000000-0000-4000-8000-000000000001', 'MILO-3IN1-20S', 'Milo 3in1 20 Sachet', 'Milo', 'Susu & Minuman', 'case', 12, 270, 185000),
  ('10000000-0000-4000-8000-000000000002', 'DANCOW-FG-800G', 'Dancow Fortigrow 800g', 'Dancow', 'Susu Pertumbuhan', 'case', 6, 540, 315000),
  ('10000000-0000-4000-8000-000000000003', 'NESCAFE-CL-200G', 'Nescafé Classic 200g', 'Nescafé', 'Kopi', 'case', 12, 540, 142000),
  ('10000000-0000-4000-8000-000000000004', 'KITKAT-4F-35G', 'KitKat 4 Finger 35g', 'KitKat', 'Cokelat & Snack', 'case', 24, 300, 98000),
  ('10000000-0000-4000-8000-000000000005', 'CERELAC-BR-120G', 'Cerelac Berries 120g', 'Cerelac', 'Makanan Bayi', 'case', 12, 365, 126000),
  ('10000000-0000-4000-8000-000000000006', 'BEAR-MURNI-189ML', 'Bear Brand Murni 189ml', 'Bear Brand', 'Susu Cair', 'case', 24, 180, 112000),
  ('10000000-0000-4000-8000-000000000007', 'MAGGI-KL-10S', 'Maggi Kaldu Ayam 10 Sachet', 'Maggi', 'Kuliner', 'case', 24, 365, 76000),
  ('10000000-0000-4000-8000-000000000008', 'PURELIFE-600ML', 'Pure Life 600ml', 'Pure Life', 'Air Minum', 'case', 24, 365, 54000)
on conflict (sku) do nothing;

-- Lokasi ----------------------------------------------------------------------
insert into public.locations (id, code, name, type, city, region, lead_time_days) values
  ('20000000-0000-4000-8000-000000000001', 'DC-CIKUPA', 'DC Cikupa', 'dc', 'Tangerang', 'Banten', 3),
  ('20000000-0000-4000-8000-000000000002', 'DC-RUNGKUT', 'DC Rungkut', 'dc', 'Surabaya', 'Jawa Timur', 5),
  ('20000000-0000-4000-8000-000000000003', 'DC-MEDAN', 'DC Medan', 'dc', 'Medan', 'Sumatera Utara', 7),
  ('20000000-0000-4000-8000-000000000004', 'PLANT-KEJAYAN', 'Pabrik Kejayan', 'plant', 'Pasuruan', 'Jawa Timur', 2)
on conflict (code) do nothing;

-- Kanal -----------------------------------------------------------------------
insert into public.channel_partners (id, name, channel_type, region) values
  ('30000000-0000-4000-8000-000000000001', 'Modern Trade', 'modern_trade', 'Nasional'),
  ('30000000-0000-4000-8000-000000000002', 'General Trade', 'general_trade', 'Nasional'),
  ('30000000-0000-4000-8000-000000000003', 'E-Commerce', 'ecommerce', 'Nasional'),
  ('30000000-0000-4000-8000-000000000004', 'Horeca', 'horeca', 'Jabodetabek & Bali')
on conflict (name) do nothing;

-- Inventory snapshot terbaru --------------------------------------------------
insert into public.inventory_snapshots
  (product_id, location_id, snapshot_date, on_hand_qty, in_transit_qty, reserved_qty, avg_daily_demand, safety_stock, reorder_point, lead_time_days)
select p.id, l.id, date '2026-12-14', v.on_hand, v.in_transit, 0, v.avg_daily, v.safety, v.rop, v.lead
from (values
  ('MILO-3IN1-20S', 'DC-CIKUPA', 4200, 1200, 95, 950, 1600, 3),
  ('MILO-3IN1-20S', 'DC-RUNGKUT', 1350, 600, 68, 750, 1150, 5),
  ('MILO-3IN1-20S', 'DC-MEDAN', 450, 0, 40, 520, 800, 7),
  ('MILO-3IN1-20S', 'PLANT-KEJAYAN', 7800, 0, 60, 300, 500, 2),
  ('DANCOW-FG-800G', 'DC-CIKUPA', 2100, 900, 58, 620, 1050, 3),
  ('DANCOW-FG-800G', 'DC-RUNGKUT', 760, 300, 44, 480, 800, 5),
  ('DANCOW-FG-800G', 'DC-MEDAN', 1500, 0, 30, 330, 560, 7),
  ('DANCOW-FG-800G', 'PLANT-KEJAYAN', 1200, 0, 20, 180, 300, 2),
  ('NESCAFE-CL-200G', 'DC-CIKUPA', 3300, 800, 72, 720, 1200, 3),
  ('NESCAFE-CL-200G', 'DC-RUNGKUT', 1900, 500, 55, 560, 950, 5),
  ('NESCAFE-CL-200G', 'DC-MEDAN', 410, 250, 28, 290, 480, 7),
  ('NESCAFE-CL-200G', 'PLANT-KEJAYAN', 5200, 0, 48, 400, 700, 2),
  ('KITKAT-4F-35G', 'DC-CIKUPA', 880, 500, 46, 420, 700, 3),
  ('KITKAT-4F-35G', 'DC-RUNGKUT', 2400, 0, 35, 340, 560, 5),
  ('KITKAT-4F-35G', 'DC-MEDAN', 1400, 300, 26, 250, 420, 7),
  ('KITKAT-4F-35G', 'PLANT-KEJAYAN', 900, 0, 14, 130, 220, 2),
  ('CERELAC-BR-120G', 'DC-CIKUPA', 1150, 300, 24, 230, 380, 3),
  ('CERELAC-BR-120G', 'DC-RUNGKUT', 280, 0, 19, 190, 320, 5),
  ('CERELAC-BR-120G', 'DC-MEDAN', 260, 100, 12, 120, 200, 7),
  ('CERELAC-BR-120G', 'PLANT-KEJAYAN', 1900, 0, 10, 90, 150, 2),
  ('BEAR-MURNI-189ML', 'DC-CIKUPA', 600, 400, 52, 470, 800, 3),
  ('BEAR-MURNI-189ML', 'DC-RUNGKUT', 2200, 600, 48, 450, 780, 5),
  ('BEAR-MURNI-189ML', 'DC-MEDAN', 380, 0, 22, 210, 350, 7),
  ('BEAR-MURNI-189ML', 'PLANT-KEJAYAN', 2500, 0, 18, 160, 260, 2),
  ('MAGGI-KL-10S', 'DC-CIKUPA', 2900, 700, 63, 600, 1000, 3),
  ('MAGGI-KL-10S', 'DC-RUNGKUT', 1600, 400, 50, 480, 800, 5),
  ('MAGGI-KL-10S', 'DC-MEDAN', 170, 180, 21, 210, 350, 7),
  ('MAGGI-KL-10S', 'PLANT-KEJAYAN', 3100, 0, 30, 280, 450, 2),
  ('PURELIFE-600ML', 'DC-CIKUPA', 1700, 300, 40, 360, 600, 3),
  ('PURELIFE-600ML', 'DC-RUNGKUT', 900, 0, 33, 320, 520, 5),
  ('PURELIFE-600ML', 'DC-MEDAN', 240, 120, 18, 170, 280, 7),
  ('PURELIFE-600ML', 'PLANT-KEJAYAN', 4200, 0, 25, 200, 330, 2)
) as v(sku, loc_code, on_hand, in_transit, avg_daily, safety, rop, lead)
join public.products p on p.sku = v.sku
join public.locations l on l.code = v.loc_code
on conflict (product_id, location_id, snapshot_date) do nothing;

-- Demand history mingguan (16 minggu) untuk DC Cikupa × semua kanal ----------
with base as (
  select
    p.id as product_id,
    l.id as location_id,
    c.id as channel_id,
    c.channel_type,
    w::date as week_start,
    row_number() over (partition by p.id, c.id order by w) as rn,
    dense_rank() over (order by p.sku) as pidx
  from public.products p
  cross join public.locations l
  cross join public.channel_partners c
  cross join generate_series(date '2026-08-24', date '2026-12-14', interval '7 days') as w
  where l.code = 'DC-CIKUPA'
)
insert into public.demand_history
  (product_id, location_id, channel_id, week_start, actual_qty, promo_flag, price_index, holiday_flag)
select
  product_id,
  location_id,
  channel_id,
  week_start,
  round((
    420
    + pidx * 46
    + rn * pidx * 3
    + 110 * sin(rn * 0.85 + pidx * 0.7)
    + case when rn in (11, 14) then 220 + pidx * 12 else 0 end
    + case when rn = 16 then 160 else 0 end
  ) * case channel_type
        when 'modern_trade' then 1.9
        when 'general_trade' then 1.5
        when 'ecommerce' then 0.9
        else 0.45
      end)::numeric,
  rn in (11, 14, 16),
  case when rn in (11, 14, 16) then 0.900 else 1.000 end,
  rn in (15, 16)
from base
on conflict (product_id, location_id, channel_id, week_start) do nothing;

-- Forecast 6 minggu ke depan (P10/P50/P90) untuk DC Cikupa × semua kanal -----
with recent as (
  select product_id, location_id, channel_id, avg(actual_qty) as avg_qty
  from public.demand_history
  where week_start >= date '2026-11-16'
  group by product_id, location_id, channel_id
),
future as (
  select
    r.product_id,
    r.location_id,
    r.channel_id,
    w::date as forecast_week,
    row_number() over (partition by r.product_id, r.channel_id order by w) as horizon,
    r.avg_qty,
    p.sku
  from recent r
  join public.products p on p.id = r.product_id
  cross join generate_series(date '2026-12-21', date '2027-01-25', interval '7 days') as w
)
insert into public.forecasts
  (product_id, location_id, channel_id, forecast_week, horizon_weeks, p10, p50, p90, model_version, mape, drivers)
select
  product_id,
  location_id,
  channel_id,
  forecast_week,
  horizon,
  round(avg_qty * (1.0 + horizon * 0.012) * 0.84),
  round(avg_qty * (1.0 + horizon * 0.012) * 1.04 + case when horizon = 2 then avg_qty * 0.06 else 0 end),
  round(avg_qty * (1.0 + horizon * 0.012) * 1.26),
  'ensemble-v0.4',
  round((0.095 + (horizon * 0.008))::numeric, 4),
  jsonb_build_array(
    jsonb_build_object('factor', case when horizon = 2 then 'promo' else 'tren_4w' end,
                       'impact', case when horizon = 2 then '+12%' else '+4%' end),
    jsonb_build_object('factor', 'musim_natal_tahun_baru', 'impact', case when horizon <= 3 then '+9%' else '+3%' end),
    jsonb_build_object('factor', 'harga', 'impact', '-2%')
  )
from future
on conflict (product_id, location_id, channel_id, forecast_week, model_version) do nothing;

-- Rekomendasi order -----------------------------------------------------------
insert into public.reorder_recommendations
  (product_id, location_id, recommended_qty, order_by_date, rationale, expected_service_level)
select p.id, l.id, v.qty, v.order_by, v.rationale, v.service_level
from (values
  ('MILO-3IN1-20S', 'DC-MEDAN', 2400, date '2026-12-16', 'Posisi stok di bawah safety stock dan forecast 3 minggu ke depan naik 12% karena promo akhir tahun.', 0.9800),
  ('MAGGI-KL-10S', 'DC-MEDAN', 1500, date '2026-12-16', 'On-hand hanya 8 hari kebutuhan; lead time 7 hari. Order sebelum stockout.', 0.9700),
  ('BEAR-MURNI-189ML', 'DC-CIKUPA', 1600, date '2026-12-17', 'On-hand di bawah reorder point; forecast P90 naik menjelang libur panjang.', 0.9700),
  ('KITKAT-4F-35G', 'DC-CIKUPA', 900, date '2026-12-18', 'DOH di bawah target 21 hari; promo Q1 diperkirakan menaikkan permintaan 15%.', 0.9500)
) as v(sku, loc_code, qty, order_by, rationale, service_level)
join public.products p on p.sku = v.sku
join public.locations l on l.code = v.loc_code
where not exists (
  select 1 from public.reorder_recommendations rr
  where rr.product_id = p.id and rr.location_id = l.id and rr.status = 'open'
);

-- Alerts ----------------------------------------------------------------------
insert into public.alerts (product_id, location_id, type, severity, title, description, recommended_action)
select p.id, l.id, v.type::public.alert_type, v.severity::public.alert_severity, v.title, v.description, v.action
from (values
  ('MILO-3IN1-20S', 'DC-MEDAN', 'stockout_risk', 'critical',
   'Risiko stockout Milo 3in1 di DC Medan dalam 5 hari',
   'On-hand 450 case vs safety stock 520 case. Lead time 7 hari dan forecast naik menjelang libur.',
   'Setujui order 2.400 case sebelum 16 Des; pertimbangkan transfer 600 case dari DC Cikupa.'),
  ('MAGGI-KL-10S', 'DC-MEDAN', 'stockout_risk', 'critical',
   'Maggi Kaldu Ayam di bawah safety stock',
   'DOH 8 hari dengan lead time 7 hari; in-transit 180 case belum cukup menutup demand 3 minggu.',
   'Percepat order 1.500 case dan alokasikan dari Pabrik Kejayan.'),
  ('KITKAT-4F-35G', 'DC-RUNGKUT', 'overstock', 'high',
   'Overstock KitKat 4F di DC Rungkut (DOH 69 hari)',
   'Persediaan 2.400 case sementara rata-rata demand 35 case/hari; umur simpan 300 hari.',
   'Tahan order berikutnya dan geser 500 case ke DC Medan yang DOH-nya lebih sehat.'),
  ('BEAR-MURNI-189ML', 'DC-CIKUPA', 'expiry_risk', 'high',
   'Potensi risiko umur simpan Bear Brand Murni',
   'Batch dengan sisa umur simpan < 60 hari perlu diprioritaskan keluar (FEFO).',
   'Prioritaskan pengiriman FEFO ke Modern Trade dan evaluasi diskon clearance.'),
  ('NESCAFE-CL-200G', 'DC-RUNGKUT', 'forecast_bias', 'medium',
   'Forecast Nescafé Classic bias +9% dalam 4 minggu terakhir',
   'Aktual lebih rendah dari P50; overstock ringan mulai terbentuk.',
   'Tinjau ulang asumsi promo dan pertimbangkan P50 yang lebih konservatif.')
) as v(sku, loc_code, type, severity, title, description, action)
join public.products p on p.sku = v.sku
join public.locations l on l.code = v.loc_code
where not exists (
  select 1 from public.alerts a
  where a.product_id = p.id and a.location_id = l.id and a.title = v.title and a.status = 'open'
);

-- Sumber data -----------------------------------------------------------------
insert into public.data_sources (name, kind, status, last_synced_at, freshness_sla, notes) values
  ('ERP — Demand & Order', 'ERP', 'connected', timestamptz '2026-12-15 06:00:00+07', 'Harian, 06:00 WIB', 'Order distributor & pengiriman'),
  ('WMS — Inventory Snapshot', 'WMS', 'connected', timestamptz '2026-12-15 05:30:00+07', 'Harian', 'On-hand & in-transit per gudang'),
  ('Trade Promotion Calendar', 'File / API', 'pending', timestamptz '2026-12-10 09:00:00+07', 'Mingguan', 'Menunggu integrasi API trade marketing'),
  ('POS Modern Trade', 'POS', 'degraded', timestamptz '2026-12-12 23:00:00+07', 'Harian', '2 retailer belum mengirim data 3 hari terakhir')
on conflict (name) do nothing;

-- Pengguna awal (ganti password sebelum dipakai di produksi) ------------------
-- planner@smartstock.local / SmartStock#2026  (role: planner)
-- manager@smartstock.local / SmartStock#2026  (role: manager)
insert into public.app_users (email, password_hash, full_name, role) values
  ('planner@smartstock.local', 'scrypt$16384$8$1$85A6-7Uchzj8-qTLpG50Kw$Zc0sxptQ2GKl7WiaPGyxJXmythAUpuaxH2jaiOcOPkGpntM3__4R-5eb-KH4XrjvRpQoznrv1kCPDSeSwui-rA', 'Rani Pratama', 'planner'),
  ('manager@smartstock.local', 'scrypt$16384$8$1$85A6-7Uchzj8-qTLpG50Kw$Zc0sxptQ2GKl7WiaPGyxJXmythAUpuaxH2jaiOcOPkGpntM3__4R-5eb-KH4XrjvRpQoznrv1kCPDSeSwui-rA', 'Budi Santoso', 'manager')
on conflict (email) do nothing;
