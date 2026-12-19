import React, { useState } from 'react';
import { INITIAL_CAMPAIGNS, SERVICES_DATA, TRANSACTIONS_DATA } from '../data/mockData';
import { formatRupiah } from '../utils/crmLogic';

const CHART_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const REVENUE_POINTS = [35, 42, 48, 68, 72, 86, 78, 82, 89, 92, 95, 98];
const VISIT_POINTS = [30, 38, 44, 58, 65, 76, 70, 75, 81, 84, 88, 91];

function pointsToSvgPath(pts) {
  const stepX = 520 / (pts.length - 1);
  return pts
    .map((val, idx) => {
      const x = 30 + idx * stepX;
      const y = 165 - (val / 100) * 125;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export default function DashboardPage({ onNavigate, onShowToast }) {
  const [period, setPeriod] = useState('2026');
  const [chartSeries, setChartSeries] = useState('all');

  const isAllTime = period === 'alltime';
  const kpiRevenue = isAllTime ? 'Rp 742.500.000' : 'Rp 280.000.000';
  const kpiCustomers = isAllTime ? '200 Pelanggan' : '200 Pelanggan';
  const kpiTransactions = isAllTime ? '13.840 Transaksi' : '5.007 Transaksi';
  const kpiRetention = isAllTime ? '94.1% Retensi' : '92.4% Retensi';

  const revenuePath = pointsToSvgPath(REVENUE_POINTS);
  const visitPath = pointsToSvgPath(VISIT_POINTS);

  return (
    <div className="space-y-6">
      {/* Live AI Alert Bar */}
      <div className="rounded-2xl bg-gradient-to-r from-[#2B1810] via-[#3A2218] to-primary text-white px-5 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-secondary-container">warning</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-[10px] font-bold uppercase tracking-wider">
                Live AI Alert
              </span>
              <span className="text-xs text-white/75">Pembaruan Klaster K-Means (k=4)</span>
            </div>
            <p className="text-sm font-semibold mt-0.5">
              82 Pelanggan At-Risk terdeteksi belum berkunjung &gt; 45 hari (Potensi Rp 48,5 Jt).
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('rfm-segmentasi')}
            className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
          >
            Tinjau List RFM
          </button>
          <button
            type="button"
            onClick={() => onNavigate('campaign')}
            className="px-4 py-2 rounded-full bg-white text-primary text-xs font-bold hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            Jalankan Campaign
          </button>
        </div>
      </div>

      {/* Page Header & Period Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Executive CRM Dashboard
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Ringkasan performa ORLIN Salon Banjarnegara ·{' '}
            {isAllTime ? 'Akumulasi 3 Tahun (2023–2026)' : 'Periode Tahun Berjalan (2026)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full bg-surface-container-low p-1 border border-outline-variant/25">
            <button
              type="button"
              onClick={() => setPeriod('2026')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                !isAllTime
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Tahun Berjalan (2026)
            </button>
            <button
              type="button"
              onClick={() => setPeriod('alltime')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                isAllTime
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Sepanjang Waktu (3 Thn)
            </button>
          </div>

          <button
            type="button"
            onClick={() => onShowToast?.('Ringkasan Dashboard CSV berhasil diekspor.')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export Laporan</span>
          </button>
        </div>
      </div>

      {/* 4 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/20 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">Total Pendapatan</div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-1">{kpiRevenue}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              +18.2%
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">Pertumbuhan YoY konsisten</span>
            <svg width="86" height="28" viewBox="0 0 86 28" fill="none" aria-hidden="true">
              <path
                d="M2 24 C16 20, 24 14, 38 16 C52 18, 62 6, 84 3"
                stroke="#94451a"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/20 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">Total Basis Pelanggan</div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-1">{kpiCustomers}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-bold">
              192 Aktif
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">+14 tamu baru bulan ini</span>
            <div className="flex items-end gap-1 h-7">
              {[40, 58, 48, 72, 65, 88, 95].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-primary/80"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/20 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">Volume Transaksi</div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-1">{kpiTransactions}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              +8.6%
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">Rata-rata 25 kunjungan/tamu</span>
            <svg width="86" height="28" viewBox="0 0 86 28" fill="none" aria-hidden="true">
              <path
                d="M2 22 L18 18 L34 20 L50 11 L66 13 L84 4"
                stroke="#8c4f1d"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/20 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">Tingkat Retensi</div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-1">{kpiRetention}</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-bold">
              +3.4%
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">Benchmark industri: 78%</span>
            <div className="w-20 h-2 rounded-full bg-surface-container-high overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary to-secondary-container w-[92%]" />
            </div>
          </div>
        </div>
      </div>

      {/* CRM Insight & Rekomendasi Bisnis */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-serif text-lg font-bold text-on-surface">
            CRM Insight &amp; Rekomendasi Bisnis
          </h2>
          <span className="text-xs text-on-surface-variant">Diperbarui real-time oleh LINA Engine</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Dark Reaktivasi Card */}
          <div className="rounded-3xl bg-[#211713] text-white p-5 shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-terracotta text-[10px] font-bold uppercase tracking-wider">
                  Prioritas #1
                </span>
                <span className="material-symbols-outlined text-terracotta-light">bolt</span>
              </div>
              <h3 className="font-serif text-lg font-bold mt-3">Reaktivasi Segmen At-Risk</h3>
              <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
                82 pelanggan berisiko churn. Kirim voucher diskon 15% + Free Handuk Microfiber.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
              <span className="text-[11px] text-secondary-container font-semibold">Est. ROI 4.8x</span>
              <button
                type="button"
                onClick={() => {
                  onShowToast?.('Strategi Reaktivasi At-Risk diaktifkan ke Campaign Studio!');
                  onNavigate('campaign');
                }}
                className="px-3.5 py-1.5 rounded-full bg-white text-espresso text-xs font-bold hover:bg-cream transition-colors cursor-pointer"
              >
                Aktivasi
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="text-left rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between text-primary">
                <span className="text-[11px] font-bold uppercase tracking-wider">Layanan Unggulan</span>
                <span className="material-symbols-outlined">spa</span>
              </div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-2">
                72% Repeat Order
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Hair Spa &amp; Korean Scalp memiliki tingkat kunjungan ulang tertinggi.
              </p>
            </div>
            <div className="mt-4 text-xs font-semibold text-primary flex items-center gap-1">
              <span>Lihat Katalog Layanan</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="text-left rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/25 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between text-tertiary">
                <span className="text-[11px] font-bold uppercase tracking-wider">Kontribusi Top Tier</span>
                <span className="material-symbols-outlined">workspace_premium</span>
              </div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-2">
                9 Tamu VVIP (28%)
              </div>
              <p className="text-xs text-on-surface-variant mt-1">
                Menyumbang 28% total omzet salon dengan rata-rata basket tinggi.
              </p>
            </div>
            <div className="mt-4 text-xs font-semibold text-primary flex items-center gap-1">
              <span>Kelola Tamu VVIP</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </div>
          </button>

          <div className="rounded-3xl bg-surface-container-low p-5 border border-outline-variant/25 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-secondary">
                <span className="text-[11px] font-bold uppercase tracking-wider">Kepuasan Layanan</span>
                <span className="material-symbols-outlined">sentiment_satisfied</span>
              </div>
              <div className="font-serif text-2xl font-bold text-on-surface mt-2">NPS Score 84</div>
              <p className="text-xs text-on-surface-variant mt-1">
                94% ulasan tamu pasca-treatment memberikan rating bintang 5.
              </p>
            </div>
            <div className="mt-4 text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-3 py-1 rounded-full self-start">
              Kategori: Excellent
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Tren Penjualan (8 cols) + Segmentasi RFM (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface">
                Tren Penjualan &amp; Kunjungan Pelanggan
              </h2>
              <p className="text-xs text-on-surface-variant">
                Perbandingan omzet bulanan (Rp) terhadap trafik kunjungan tamu
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'Semua (Gabungan)' },
                { id: 'revenue', label: 'Pendapatan (Rp)' },
                { id: 'visits', label: 'Kunjungan (Tamu)' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setChartSeries(btn.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    chartSeries === btn.id
                      ? 'bg-primary text-white'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 580 205" className="w-full min-w-[460px] h-56" role="img" aria-label="Grafik tren penjualan dan kunjungan">
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94451a" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#94451a" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[40, 80, 120, 160].map((y) => (
                <line
                  key={y}
                  x1="30"
                  y1={y}
                  x2="555"
                  y2={y}
                  stroke="#ede0d2"
                  strokeDasharray="4 4"
                />
              ))}

              {/* Area + Revenue Line */}
              {(chartSeries === 'all' || chartSeries === 'revenue') && (
                <>
                  <path
                    d={`${revenuePath} L 550 165 L 30 165 Z`}
                    fill="url(#revGrad)"
                  />
                  <path
                    d={revenuePath}
                    fill="none"
                    stroke="#94451a"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </>
              )}

              {/* Visits Dashed Line */}
              {(chartSeries === 'all' || chartSeries === 'visits') && (
                <path
                  d={visitPath}
                  fill="none"
                  stroke="#fdac72"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
              )}

              {/* Q2 2026 Callout Pin */}
              <g transform="translate(248, 36)">
                <rect x="-42" y="-14" width="84" height="22" rx="11" fill="#211713" />
                <text x="0" y="1" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700">
                  Q2 2026 +24%
                </text>
              </g>
              <circle cx="266" cy="57.5" r="5" fill="#94451a" stroke="#fff" strokeWidth="2" />

              {CHART_MONTHS.map((m, idx) => {
                const x = 30 + idx * (520 / (CHART_MONTHS.length - 1));
                return (
                  <text
                    key={m}
                    x={x}
                    y="190"
                    textAnchor="middle"
                    fill="#55433b"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {m}
                  </text>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Segmentasi RFM 2x2 */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface">
                Segmentasi RFM (k=4)
              </h2>
              <p className="text-xs text-on-surface-variant">Distribusi 200 tamu terklaster</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rfm-segmentasi')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Detail →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 flex-1">
            <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  VVIP
                </span>
                <span className="text-xs font-bold text-on-surface">4.5%</span>
              </div>
              <div className="font-serif text-xl font-bold text-on-surface my-1">9 Tamu</div>
              <svg width="100%" height="20" viewBox="0 0 100 20" fill="none" aria-hidden="true">
                <path d="M2 16 Q25 4, 50 10 T98 4" stroke="#94451a" strokeWidth="2" />
              </svg>
            </div>

            <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  LOYAL
                </span>
                <span className="text-xs font-bold text-on-surface">50.5%</span>
              </div>
              <div className="font-serif text-xl font-bold text-on-surface my-1">101 Tamu</div>
              <svg width="100%" height="20" viewBox="0 0 100 20" fill="none" aria-hidden="true">
                <path d="M2 14 Q30 6, 55 9 T98 5" stroke="#047857" strokeWidth="2" />
              </svg>
            </div>

            <div className="rounded-2xl bg-[#211713] text-white p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-container">
                  AT RISK
                </span>
                <span className="text-xs font-bold">41.0%</span>
              </div>
              <div className="font-serif text-xl font-bold my-1">82 Tamu</div>
              <svg width="100%" height="20" viewBox="0 0 100 20" fill="none" aria-hidden="true">
                <path d="M2 6 Q30 14, 60 11 T98 16" stroke="#fdac72" strokeWidth="2" />
              </svg>
            </div>

            <div className="rounded-2xl bg-surface-container p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
                  INACTIVE
                </span>
                <span className="text-xs font-bold text-on-surface">4.0%</span>
              </div>
              <div className="font-serif text-xl font-bold text-on-surface my-1">8 Tamu</div>
              <svg width="100%" height="20" viewBox="0 0 100 20" fill="none" aria-hidden="true">
                <path d="M2 12 L35 13 L68 15 L98 16" stroke="#88736a" strokeWidth="2" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 3-column Widget Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Layanan Terlaris */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-serif text-lg font-bold text-on-surface">Layanan Terlaris</h2>
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Semua →
            </button>
          </div>
          <div className="space-y-4">
            {SERVICES_DATA.slice(0, 4).map((srv, idx) => {
              const pct = Math.round((srv.transactions / 342) * 100);
              return (
                <div key={srv.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface">
                      {idx + 1}. {srv.name}
                    </span>
                    <span className="font-bold text-primary">{srv.transactions} tx</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-secondary-container"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Transaksi 7-Day Capsule + Recent */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-lg font-bold text-on-surface">Transaksi</h2>
            <button
              type="button"
              onClick={() => onNavigate('transaksi')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Lihat Buku Kas →
            </button>
          </div>

          <svg viewBox="0 0 280 95" className="w-full h-24 mb-4" aria-label="Aktivitas transaksi mingguan">
            <defs>
              <pattern id="diagStripes" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                <line x1="0" y1="0" x2="0" y2="6" stroke="#fff" strokeWidth="2" strokeOpacity="0.35" />
              </pattern>
            </defs>
            {[
              { d: 'Sen', h: 36 },
              { d: 'Sel', h: 58, active: true },
              { d: 'Rab', h: 42 },
              { d: 'Kam', h: 48 },
              { d: 'Jum', h: 54 },
              { d: 'Sab', h: 64 },
              { d: 'Min', h: 50 },
            ].map((bar, i) => {
              const x = 14 + i * 38;
              const y = 72 - bar.h;
              return (
                <g key={bar.d}>
                  <rect
                    x={x}
                    y={y}
                    width="20"
                    height={bar.h}
                    rx="10"
                    fill={bar.active ? '#94451a' : '#f3e6d8'}
                  />
                  {bar.active && (
                    <>
                      <rect x={x} y={y} width="20" height={bar.h} rx="10" fill="url(#diagStripes)" />
                      <rect x={x - 6} y={y - 16} width="32" height="14" rx="7" fill="#211713" />
                      <text x={x + 10} y={y - 6} textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">
                        74%
                      </text>
                    </>
                  )}
                  <text x={x + 10} y="88" textAnchor="middle" fill="#55433b" fontSize="9.5" fontWeight="600">
                    {bar.d}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="space-y-2.5">
            {TRANSACTIONS_DATA.slice(0, 4).map((trx) => (
              <div
                key={trx.code}
                className="flex items-center justify-between text-xs py-1.5 border-b border-outline-variant/15 last:border-none"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-semibold text-on-surface truncate">{trx.customerName}</div>
                  <div className="text-[11px] text-on-surface-variant truncate">{trx.items[0]}</div>
                </div>
                <span className="font-bold text-primary shrink-0">{formatRupiah(trx.total)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign Active + Recent */}
        <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-lg font-bold text-on-surface">Campaign</h2>
            <button
              type="button"
              onClick={() => onNavigate('campaign')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Studio →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="rounded-2xl bg-gradient-to-br from-primary to-primary-container text-white p-3.5">
              <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">Aktif</div>
              <div className="font-serif text-xl font-bold mt-1">1 Berjalan</div>
              <div className="text-[11px] opacity-90 mt-0.5">82 Audiens</div>
            </div>
            <div className="rounded-2xl bg-surface-container-low p-3.5">
              <div className="text-[10px] uppercase font-bold tracking-wider text-primary">
                Terjadwal
              </div>
              <div className="font-serif text-xl font-bold text-on-surface mt-1">1 Antrean</div>
              <div className="text-[11px] text-on-surface-variant mt-0.5">45 VVIP</div>
            </div>
          </div>

          <div className="space-y-2.5">
            {INITIAL_CAMPAIGNS.slice(0, 3).map((cmp) => (
              <div
                key={cmp.id}
                className="flex items-center justify-between text-xs py-2 px-3 rounded-xl bg-surface-container-low/60"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-semibold text-on-surface truncate">{cmp.title}</div>
                  <div className="text-[10.5px] text-on-surface-variant">{cmp.segmentBadge}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant/25 text-[10px] font-bold text-primary shrink-0">
                  {cmp.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
