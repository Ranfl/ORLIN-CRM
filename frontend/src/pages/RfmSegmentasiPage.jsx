import React, { useState } from 'react';
import { ANALYSIS_RUNS } from '../data/mockData';

const SEGMENT_DISTRIBUTION = [
  { name: 'LOYAL', count: '101 Tamu', pct: '50.5%', stroke: '#2a9d8f', dash: '133 131', offset: '0', desc: 'Kunjungan stabil 30–45 hari sekali' },
  { name: 'AT_RISK', count: '82 Tamu', pct: '41.0%', stroke: '#e76f51', dash: '108 156', offset: '-133', desc: 'Belum kembali > 45 hari, butuh comeback promo' },
  { name: 'VVIP', count: '9 Tamu', pct: '4.5%', stroke: '#94451a', dash: '12 252', offset: '-241', desc: 'Top spender & frekuensi tertinggi' },
  { name: 'INACTIVE', count: '8 Tamu', pct: '4.0%', stroke: '#88736a', dash: '11 253', offset: '-253', desc: 'Dormant > 120 hari' },
];

export default function RfmSegmentasiPage({ onNavigate }) {
  const [runs, setRuns] = useState(ANALYSIS_RUNS);
  const [activeRun, setActiveRun] = useState(ANALYSIS_RUNS[0]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [analysisToast, setAnalysisToast] = useState(null);

  const handleRunAnalysis = () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setTimeout(() => {
      const created = {
        id: `#ANL-2025-0${42 + runs.length - 4}`,
        time: 'Baru saja · Eksekusi Manual',
        customers: 200,
        k: 4,
        silhouette: '0.4892',
        db: '0.5610',
        ch: '436.18',
        status: 'Aktif',
      };
      setRuns((prev) => [
        created,
        ...prev.map((r) => ({ ...r, status: 'Arsip' })),
      ]);
      setActiveRun(created);
      setIsProcessing(false);
      setAnalysisToast(
        `Analisis RFM + K-Means (k=4) selesai! Silhouette Score meningkat ke ${created.silhouette}.`
      );
    }, 1200);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            RFM &amp; K-Means Segmentasi
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Evaluasi klaster pelanggan berbasis Recency, Frequency, dan Monetary (k=4).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('analysis-detail')}
            className="px-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary cursor-pointer"
          >
            Buka Analysis Detail →
          </button>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={isProcessing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-75 cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                isProcessing ? 'animate-spin' : ''
              }`}
            >
              {isProcessing ? 'progress_activity' : 'analytics'}
            </span>
            <span>
              {isProcessing ? 'Memproses K-Means (K=4)...' : 'Jalankan RFM + K-Means Analysis'}
            </span>
          </button>
        </div>
      </div>

      {/* Analysis Toast */}
      {analysisToast && (
        <div
          id="analysisToast"
          role="status"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-3.5 flex items-center justify-between gap-4 text-xs text-emerald-900 shadow-xs"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-700">check_circle</span>
            <span className="font-semibold">{analysisToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setAnalysisToast(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
            aria-label="Tutup pemberitahuan analisis"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 4 Evaluation Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Pelanggan Terklaster</div>
          <div className="font-serif text-3xl font-bold text-on-surface mt-1">
            {activeRun.customers}
          </div>
          <div className="text-[11px] text-primary font-semibold mt-1">Run {activeRun.id}</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Silhouette Score</div>
          <div className="font-serif text-3xl font-bold text-emerald-700 mt-1">
            {activeRun.silhouette}
          </div>
          <div className="text-[11px] text-on-surface-variant mt-1">Kohesi klaster optimal</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Davies-Bouldin Index</div>
          <div className="font-serif text-3xl font-bold text-on-surface mt-1">{activeRun.db}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Separasi antar klaster baik</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Calinski-Harabasz Index</div>
          <div className="font-serif text-3xl font-bold text-primary mt-1">{activeRun.ch}</div>
          <div className="text-[11px] text-on-surface-variant mt-1">K = {activeRun.k} Klaster Aktif</div>
        </div>
      </div>

      {/* 5/7 Donut + 4 Segment Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs flex flex-col items-center justify-center">
          <div className="w-full mb-4">
            <h2 className="font-serif text-lg font-bold text-on-surface">Proporsi Klaster RFM</h2>
            <p className="text-xs text-on-surface-variant">
              Komposisi 200 tamu berdasarkan centroid jarak terdekat
            </p>
          </div>
          <svg viewBox="0 0 120 120" className="w-48 h-48" aria-label="Donut distribusi RFM">
            <circle cx="60" cy="60" r="42" fill="none" stroke="#ede0d2" strokeWidth="18" />
            {SEGMENT_DISTRIBUTION.map((seg) => (
              <circle
                key={seg.name}
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke={seg.stroke}
                strokeWidth="18"
                strokeDasharray={seg.dash}
                strokeDashoffset={seg.offset}
                transform="rotate(-90 60 60)"
              />
            ))}
            <text x="60" y="57" textAnchor="middle" fontSize="14" fontWeight="700" fill="#211b12">
              k = 4
            </text>
            <text x="60" y="71" textAnchor="middle" fontSize="8" fill="#55433b">
              200 Tamu
            </text>
          </svg>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SEGMENT_DISTRIBUTION.map((seg) => (
            <div
              key={seg.name}
              className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: seg.stroke }}
                  >
                    {seg.name}
                  </span>
                  <span className="font-serif text-xl font-bold text-on-surface">{seg.pct}</span>
                </div>
                <div className="font-serif text-2xl font-bold text-on-surface mt-3">
                  {seg.count}
                </div>
                <p className="text-xs text-on-surface-variant mt-1">{seg.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analysis-detail')}
                className="mt-4 text-left text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Inspeksi Anggota Klaster →
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Recency / Frequency / Monetary Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            title: 'Recency (Hari Sejak Kunjungan)',
            min: '1 hr',
            max: '285 hr',
            avg: '42.4 hr',
            median: '28.0 hr',
          },
          {
            title: 'Frequency (Jumlah Transaksi)',
            min: '1x',
            max: '39x',
            avg: '11.8x',
            median: '9.0x',
          },
          {
            title: 'Monetary (Total Belanja)',
            min: 'Rp 150 Rb',
            max: 'Rp 42,1 Jt',
            avg: 'Rp 6,4 Jt',
            median: 'Rp 4,8 Jt',
          },
        ].map((stat) => (
          <div
            key={stat.title}
            className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs"
          >
            <h3 className="font-serif text-base font-bold text-on-surface mb-4">{stat.title}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-surface-container-low">
                <div className="text-on-surface-variant">Minimum</div>
                <div className="font-bold text-on-surface mt-0.5">{stat.min}</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low">
                <div className="text-on-surface-variant">Maksimum</div>
                <div className="font-bold text-on-surface mt-0.5">{stat.max}</div>
              </div>
              <div className="p-3 rounded-2xl bg-primary-fixed/40">
                <div className="text-on-primary-fixed-variant">Rata-rata (Mean)</div>
                <div className="font-bold text-primary mt-0.5">{stat.avg}</div>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low">
                <div className="text-on-surface-variant">Median</div>
                <div className="font-bold text-on-surface mt-0.5">{stat.median}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Riwayat Analysis Run Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <h2 className="font-serif text-lg font-bold text-on-surface">Riwayat Analysis Run</h2>
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[740px] text-xs">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">ID Run</th>
                <th className="py-3.5 px-4">Waktu Eksekusi</th>
                <th className="py-3.5 px-4">Pelanggan</th>
                <th className="py-3.5 px-4">Klaster (k)</th>
                <th className="py-3.5 px-4">Silhouette</th>
                <th className="py-3.5 px-4">DB Index</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {runs.map((run) => (
                <tr key={run.id} className="hover:bg-surface-container-low/40">
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">{run.id}</td>
                  <td className="py-3.5 px-4 text-on-surface">{run.time}</td>
                  <td className="py-3.5 px-4 font-semibold">{run.customers}</td>
                  <td className="py-3.5 px-4">{run.k}</td>
                  <td className="py-3.5 px-4 font-bold text-emerald-700">{run.silhouette}</td>
                  <td className="py-3.5 px-4">{run.db}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                        run.status === 'Aktif'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRun(run);
                        setAnalysisToast(
                          `Menampilkan metrik historis ${run.id} (Silhouette: ${run.silhouette}).`
                        );
                      }}
                      className="px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-primary hover:text-white font-semibold transition-colors cursor-pointer"
                    >
                      Detail
                    </button>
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
