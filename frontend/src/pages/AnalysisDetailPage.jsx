import React, { useMemo, useState } from 'react';
import { ANALYSIS_DETAIL_CUSTOMERS } from '../data/mockData';
import { filterAnalysisCustomers } from '../utils/crmLogic';

const SEGMENT_TABS = [
  { id: 'ALL', label: 'Semua (200)' },
  { id: 'VVIP', label: 'VVIP (9)' },
  { id: 'LOYAL', label: 'LOYAL (101)' },
  { id: 'AT_RISK', label: 'AT_RISK (82)' },
  { id: 'INACTIVE', label: 'INACTIVE (8)' },
];

export default function AnalysisDetailPage({ globalSearch = '', onNavigate, onShowToast }) {
  const [segment, setSegment] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerCustomer, setDrawerCustomer] = useState(null);

  const effectiveSearch = searchQuery || globalSearch;

  const filtered = useMemo(
    () => filterAnalysisCustomers(ANALYSIS_DETAIL_CUSTOMERS, segment, effectiveSearch),
    [segment, effectiveSearch]
  );

  const segmentChipClass = (seg) => {
    if (seg === 'VVIP') return 'bg-primary text-white';
    if (seg === 'LOYAL') return 'bg-emerald-100 text-emerald-800';
    if (seg === 'AT_RISK') return 'bg-orange-100 text-orange-800';
    return 'bg-stone-200 text-stone-700';
  };

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
            #ANL-2025-041 · Baseline Klasterisasi
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Baseline RFM ORLIN 2023–2026
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Inspeksi skor RFM per individu, jarak centroid, dan rekomendasi aksi CRM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onShowToast?.('Dataset Analysis Detail CSV berhasil diekspor.')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onShowToast?.('Sinkronisasi klaster RFM dengan transaksi terbaru berhasil.')
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">sync</span>
            <span>Jalankan / Sinkronisasi Klaster</span>
          </button>
        </div>
      </div>

      {/* 4/8 Summary Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-gradient-to-br from-espresso to-primary text-white rounded-3xl p-6 shadow-md flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-white/75">Populasi Analisis Aktif</div>
            <div className="font-serif text-3xl font-bold mt-1">200 Tamu Terdaftar</div>
          </div>
          <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-3 gap-2 text-xs">
            <div>
              <div className="text-white/70">Silhouette</div>
              <div className="font-bold text-sm mt-0.5">0.4825</div>
            </div>
            <div>
              <div className="text-white/70">DB Index</div>
              <div className="font-bold text-sm mt-0.5">0.5721</div>
            </div>
            <div>
              <div className="text-white/70">CH Index</div>
              <div className="font-bold text-sm mt-0.5">430.41</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 border-l-4 border-l-emerald-600 shadow-xs">
            <div className="text-[11px] font-bold uppercase text-emerald-700">LOYAL</div>
            <div className="font-serif text-2xl font-bold text-on-surface mt-1">101 Tamu</div>
            <div className="text-[11px] text-on-surface-variant mt-1">50.5% · Avg R 24 hr</div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 border-l-4 border-l-orange-500 shadow-xs">
            <div className="text-[11px] font-bold uppercase text-orange-700">AT_RISK</div>
            <div className="font-serif text-2xl font-bold text-on-surface mt-1">82 Tamu</div>
            <div className="text-[11px] text-on-surface-variant mt-1">41.0% · Avg R 118 hr</div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 border-l-4 border-l-primary shadow-xs">
            <div className="text-[11px] font-bold uppercase text-primary">VVIP</div>
            <div className="font-serif text-2xl font-bold text-on-surface mt-1">9 Tamu</div>
            <div className="text-[11px] text-on-surface-variant mt-1">4.5% · Avg F 16.5x</div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 border-l-4 border-l-stone-500 shadow-xs">
            <div className="text-[11px] font-bold uppercase text-stone-600">INACTIVE</div>
            <div className="font-serif text-2xl font-bold text-on-surface mt-1">8 Tamu</div>
            <div className="text-[11px] text-on-surface-variant mt-1">4.0% · Avg R 262 hr</div>
          </div>
        </div>
      </div>

      {/* Tabs + Search + 9-Col Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {SEGMENT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSegment(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  segment === tab.id
                    ? 'bg-primary text-white'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-2 w-full sm:w-64">
            <span className="material-symbols-outlined text-outline text-[18px]">search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, ID, telepon..."
              className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
              aria-label="Cari anggota klaster"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[980px] text-xs">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">ID Tamu</th>
                <th className="py-3.5 px-4">Nama Pelanggan</th>
                <th className="py-3.5 px-4">Transaksi Terakhir</th>
                <th className="py-3.5 px-4">Recency</th>
                <th className="py-3.5 px-4">Frequency</th>
                <th className="py-3.5 px-4">Monetary</th>
                <th className="py-3.5 px-4">Klaster</th>
                <th className="py-3.5 px-4">Segmen</th>
                <th className="py-3.5 px-4 text-right">Inspeksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {filtered.map((cust) => (
                <tr
                  key={cust.id}
                  onClick={() => setDrawerCustomer(cust)}
                  className="hover:bg-surface-container-low/50 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">{cust.id}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-on-surface">{cust.name}</div>
                    <div className="text-[11px] text-on-surface-variant">{cust.phone}</div>
                  </td>
                  <td className="py-3.5 px-4 text-on-surface-variant">{cust.lastTx}</td>
                  <td className="py-3.5 px-4 font-semibold">{cust.recency} hr</td>
                  <td className="py-3.5 px-4 font-semibold">{cust.frequency}x</td>
                  <td className="py-3.5 px-4 font-bold text-on-surface">{cust.monetary}</td>
                  <td className="py-3.5 px-4">
                    <span className="font-medium text-on-surface">{cust.cluster}</span>
                    <span className="text-[10.5px] text-on-surface-variant block">
                      Sil: {cust.silhouette}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${segmentChipClass(
                        cust.segment
                      )}`}
                    >
                      {cust.segment}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDrawerCustomer(cust);
                      }}
                      aria-label={`Buka detail ${cust.name}`}
                      className="p-1.5 rounded-lg hover:bg-surface-container text-primary cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Slide-Over Drawer */}
      {drawerCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-on-surface/40 backdrop-blur-xs">
          <div
            id="detailDrawer"
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-surface-container-lowest h-full p-6 shadow-2xl border-l border-outline-variant/25 flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
                <div>
                  <span className="text-[11px] font-mono font-bold text-primary">
                    {drawerCustomer.id} · {drawerCustomer.cluster}
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-on-surface mt-0.5">
                    {drawerCustomer.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerCustomer(null)}
                  className="p-2 rounded-full hover:bg-surface-container-low cursor-pointer"
                  aria-label="Tutup panel inspeksi"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="flex items-center justify-between bg-surface-container-low rounded-2xl p-4">
                <div>
                  <div className="text-xs text-on-surface-variant">Segmen Aktif</div>
                  <span
                    className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold ${segmentChipClass(
                      drawerCustomer.segment
                    )}`}
                  >
                    {drawerCustomer.segment}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-xs text-on-surface-variant">Tujuan CRM</div>
                  <div className="font-bold text-sm text-on-surface mt-1">
                    {drawerCustomer.objective}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-surface-container-low">
                  <div className="text-[11px] text-on-surface-variant">Recency</div>
                  <div className="font-serif text-lg font-bold text-on-surface">
                    {drawerCustomer.recency} hr
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-surface-container-low">
                  <div className="text-[11px] text-on-surface-variant">Frequency</div>
                  <div className="font-serif text-lg font-bold text-on-surface">
                    {drawerCustomer.frequency}x
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-surface-container-low">
                  <div className="text-[11px] text-on-surface-variant">Silhouette</div>
                  <div className="font-serif text-lg font-bold text-primary">
                    {drawerCustomer.silhouette}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-primary/25 bg-primary-fixed/25 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-primary">
                  <span className="material-symbols-outlined text-base">auto_awesome</span>
                  <span>Rekomendasi Aksi Personal</span>
                </div>
                <p className="text-xs text-on-surface leading-relaxed">{drawerCustomer.advice}</p>
              </div>

              <div className="text-xs space-y-1.5 text-on-surface-variant">
                <div>
                  <strong className="text-on-surface">Kontak:</strong> {drawerCustomer.phone}
                </div>
                <div>
                  <strong className="text-on-surface">Email:</strong> {drawerCustomer.email}
                </div>
                <div>
                  <strong className="text-on-surface">Total Belanja:</strong>{' '}
                  {drawerCustomer.monetary}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-outline-variant/20 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onShowToast?.(
                    `Draft campaign personal untuk ${drawerCustomer.name} disiapkan di Studio.`
                  );
                  setDrawerCustomer(null);
                  onNavigate('campaign');
                }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md hover:opacity-95 cursor-pointer"
              >
                Buat Campaign Personal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
