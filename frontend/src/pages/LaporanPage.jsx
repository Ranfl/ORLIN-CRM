import React, { useState } from 'react';
import { INITIAL_REPORT_KPI, INITIAL_REPORT_ROWS, REPORT_DATA } from '../data/mockData';

const REPORT_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'transactions', label: 'Transaksi' },
  { id: 'segmentation', label: 'Segmentasi RFM' },
  { id: 'campaigns', label: 'Campaign' },
];

const BAR_MONTHS = [
  { m: 'Mei', rev: 68, tgt: 60 },
  { m: 'Jun', rev: 74, tgt: 66 },
  { m: 'Jul', rev: 70, tgt: 68 },
  { m: 'Ags', rev: 82, tgt: 72 },
  { m: 'Sep', rev: 88, tgt: 78 },
  { m: 'Okt', rev: 96, tgt: 84 },
];

export default function LaporanPage({ onShowToast }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);
  const [dateRange, setDateRange] = useState('30-days');

  const activeData = hasSwitchedTab
    ? REPORT_DATA[activeTab]
    : {
        kpis: INITIAL_REPORT_KPI,
        tableTitle: REPORT_DATA.overview.tableTitle,
        rows: INITIAL_REPORT_ROWS,
      };

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setHasSwitchedTab(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Laporan &amp; Eksekutif Analitik
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Kompilasi pendapatan, performa transaksi, distribusi RFM, serta ROI promosi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Rentang waktu laporan"
            className="px-4 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface outline-none"
          >
            <option value="30-days">30 Hari Terakhir</option>
            <option value="90-days">Kuartal Ini (90 Hari)</option>
            <option value="year">Tahun Berjalan (2026)</option>
          </select>

          <button
            type="button"
            onClick={() => onShowToast?.(`Laporan ${activeTab} CSV berhasil diekspor.`)}
            className="px-4 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 cursor-pointer"
          >
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => onShowToast?.(`Laporan ${activeTab} PDF berhasil dibuat.`)}
            className="px-4 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 cursor-pointer"
          >
            Export PDF
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-white text-xs font-bold shadow-sm hover:bg-primary-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">print</span>
            <span>Cetak Ringkasan</span>
          </button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-full bg-surface-container-low border border-outline-variant/25">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSelectTab(tab.id)}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-primary text-white shadow-xs'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {activeData.kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-on-surface-variant">{kpi.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">
                {kpi.trend}
              </span>
            </div>
            <div className="font-serif text-2xl font-bold text-on-surface mt-2">{kpi.value}</div>
            <div className="text-[11px] text-on-surface-variant mt-1">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* 8/4 Bar Chart + ATELIER INSIGHT 94.2% Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface">
                Realisasi vs Target Bulanan (Mei–Okt 2024)
              </h2>
              <p className="text-xs text-on-surface-variant">
                Perbandingan capaian omzet terhadap proyeksi anggaran
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                Realisasi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-secondary-container" />
                Target
              </span>
            </div>
          </div>

          <svg viewBox="0 0 540 190" className="w-full h-52" aria-label="Grafik batang 6 bulan laporan">
            {[40, 80, 120, 155].map((y) => (
              <line key={y} x1="25" y1={y} x2="520" y2={y} stroke="#ede0d2" strokeDasharray="4 4" />
            ))}
            {BAR_MONTHS.map((item, idx) => {
              const baseX = 50 + idx * 80;
              const hRev = (item.rev / 100) * 115;
              const hTgt = (item.tgt / 100) * 115;
              return (
                <g key={item.m}>
                  <rect
                    x={baseX}
                    y={155 - hRev}
                    width="22"
                    height={hRev}
                    rx="6"
                    fill="#94451a"
                  />
                  <rect
                    x={baseX + 26}
                    y={155 - hTgt}
                    width="22"
                    height={hTgt}
                    rx="6"
                    fill="#fdac72"
                  />
                  <text
                    x={baseX + 24}
                    y="176"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#55433b"
                  >
                    {item.m}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-4 bg-[#211713] text-white rounded-3xl p-6 shadow-md flex flex-col justify-between items-center text-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-secondary-container">
            ATELIER INSIGHT
          </div>

          <svg viewBox="0 0 120 120" className="w-36 h-36 my-3" aria-label="Efisiensi target 94.2%">
            <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke="#fdac72"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray="272 289"
              transform="rotate(-90 60 60)"
            />
            <text x="60" y="58" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="700">
              94.2%
            </text>
            <text x="60" y="73" textAnchor="middle" fill="#fcefe0" fontSize="8.5">
              Target Tercapai
            </text>
          </svg>

          <p className="text-xs text-white/80 leading-relaxed">
            Performa kuartal berjalan melampaui proyeksi baseline terutama dari kontribusi Hair Spa &amp;
            Treatment Keratin.
          </p>
        </div>
      </div>

      {/* Summary Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <h2 className="font-serif text-lg font-bold text-on-surface">{activeData.tableTitle}</h2>
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[700px] text-xs">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">Kategori / Segmen</th>
                <th className="py-3.5 px-4">Periode Ini</th>
                <th className="py-3.5 px-4">Periode Sebelumnya</th>
                <th className="py-3.5 px-4">Pertumbuhan</th>
                <th className="py-3.5 px-4 text-right">Status / Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {activeData.rows.map((row) => (
                <tr key={row[0]} className="hover:bg-surface-container-low/40">
                  <td className="py-3.5 px-4 font-bold text-on-surface">{row[0]}</td>
                  <td className="py-3.5 px-4 font-bold text-primary">{row[1]}</td>
                  <td className="py-3.5 px-4 text-on-surface-variant">{row[2]}</td>
                  <td className="py-3.5 px-4 font-bold text-emerald-700">{row[3]}</td>
                  <td className="py-3.5 px-4 text-right font-semibold text-on-surface">
                    {row[4]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
