import React, { useEffect, useMemo, useState } from 'react';
import { TRANSACTIONS_DATA } from '../data/mockData';
import { filterTransactions, formatRupiah } from '../utils/crmLogic';

const REVENUE_BREAKDOWN = [
  { label: 'Hair Care & Spa', pct: '38%', value: 'Rp 106,4 Jt', color: '#2a9d8f' },
  { label: 'Scalp & Detox', pct: '26%', value: 'Rp 72,8 Jt', color: '#e9c46a' },
  { label: 'Coloring & Gloss', pct: '21%', value: 'Rp 58,8 Jt', color: '#f4a261' },
  { label: 'Facial & Estetika', pct: '10%', value: 'Rp 28,0 Jt', color: '#e76f51' },
  { label: 'Retail & Homecare', pct: '5%', value: 'Rp 14,0 Jt', color: '#264653' },
];

export default function TransaksiPage({
  globalSearch = '',
  onShowToast,
  quickCreateCounter = 0,
}) {
  const [transactions, setTransactions] = useState(TRANSACTIONS_DATA);
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-11-30');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [detailTrx, setDetailTrx] = useState(null);
  const [newTrx, setNewTrx] = useState({
    customerName: '',
    serviceItem: 'Hair Spa & Keratin',
    total: 350000,
    source: 'POS',
  });

  useEffect(() => {
    if (quickCreateCounter > 0) {
      setCreateModalOpen(true);
    }
  }, [quickCreateCounter]);

  const effectiveSearch = searchQuery || globalSearch;

  const filtered = useMemo(
    () =>
      filterTransactions(transactions, {
        searchQuery: effectiveSearch,
        startDate,
        endDate,
      }),
    [transactions, effectiveSearch, startDate, endDate]
  );

  const handleCreateTransaction = (e) => {
    e.preventDefault();
    if (!newTrx.customerName.trim()) return;
    const todayStr = '2026-11-09';
    const created = {
      code: `TRX20261109${String(transactions.length + 10).padStart(4, '0')}`,
      date: todayStr,
      time: 'Baru saja',
      customerCode: `CUS${String(transactions.length + 15).padStart(6, '0')}`,
      customerName: newTrx.customerName.trim(),
      items: [newTrx.serviceItem],
      total: Number(newTrx.total) || 250000,
      source: newTrx.source,
      cashier: 'Owner ORLIN',
    };
    setTransactions((prev) => [created, ...prev]);
    setCreateModalOpen(false);
    setNewTrx({
      customerName: '',
      serviceItem: 'Hair Spa & Keratin',
      total: 350000,
      source: 'POS',
    });
    onShowToast?.(`Transaksi ${created.code} berhasil dicatat.`);
  };

  const handleDelete = (code) => {
    setTransactions((prev) => prev.filter((t) => t.code !== code));
    onShowToast?.(`Transaksi ${code} telah dihapus dari daftar aktif.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Buku Kas &amp; Riwayat Transaksi
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Monitor pendapatan harian POS salon, pencatatan manual, serta kontribusi layanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onShowToast?.('Data transaksi CSV berhasil diekspor.')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>+ Catat Transaksi Baru</span>
          </button>
        </div>
      </div>

      {/* Top Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Volume Card */}
        <div className="xl:col-span-5 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">Total Volume Kas</div>
              <div className="font-serif text-3xl font-bold text-on-surface mt-1">
                5.007 Transaksi
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-xs font-bold">
              Hari Ini: 184 tx
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-6">
            {[
              { d: 'Sen', h: 52 },
              { d: 'Sel', h: 68 },
              { d: 'Rab', h: 60 },
              { d: 'Kam', h: 74 },
              { d: 'Jum', h: 82 },
              { d: 'Sab', h: 96, peak: true },
              { d: 'Min', h: 78 },
            ].map((b) => (
              <div key={b.d} className="flex flex-col items-center gap-2 h-full justify-end">
                <div
                  className={`w-full max-w-[28px] rounded-t-xl transition-all ${
                    b.peak ? 'bg-primary shadow-sm' : 'bg-surface-container-high'
                  }`}
                  style={{ height: `${b.h}%` }}
                />
                <span className="text-[11px] font-semibold text-on-surface-variant">{b.d}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Revenue & SVG Donut Breakdown */}
        <div className="xl:col-span-7 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <div className="text-xs font-semibold text-on-surface-variant">
                Total Omzet Terverifikasi
              </div>
              <div className="font-serif text-3xl font-bold text-on-surface mt-0.5">
                Rp 280.000.000
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full self-start sm:self-auto">
              +18.2% vs Periode Sebelumnya
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <svg viewBox="0 0 120 120" className="w-36 h-36 shrink-0" aria-label="Proporsi pendapatan per kategori">
              <circle cx="60" cy="60" r="42" fill="none" stroke="#f3e6d8" strokeWidth="16" />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#2a9d8f"
                strokeWidth="16"
                strokeDasharray="100 164"
                transform="rotate(-90 60 60)"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#e9c46a"
                strokeWidth="16"
                strokeDasharray="68 196"
                strokeDashoffset="-100"
                transform="rotate(-90 60 60)"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#f4a261"
                strokeWidth="16"
                strokeDasharray="55 209"
                strokeDashoffset="-168"
                transform="rotate(-90 60 60)"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#e76f51"
                strokeWidth="16"
                strokeDasharray="26 238"
                strokeDashoffset="-223"
                transform="rotate(-90 60 60)"
              />
              <circle
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke="#264653"
                strokeWidth="16"
                strokeDasharray="15 249"
                strokeDashoffset="-249"
                transform="rotate(-90 60 60)"
              />
              <text x="60" y="57" textAnchor="middle" fontSize="11" fontWeight="700" fill="#211b12">
                5 Kategori
              </text>
              <text x="60" y="70" textAnchor="middle" fontSize="8.5" fill="#55433b">
                100% Sah
              </text>
            </svg>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full">
              {REVENUE_BREAKDOWN.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-surface-container-low/70 p-3 border border-outline-variant/15"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="font-bold text-xs text-on-surface mt-1">{item.value}</div>
                  <div className="text-[10.5px] text-primary font-semibold">{item.pct}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & 7-Column Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-2 w-full sm:w-64">
              <span className="material-symbols-outlined text-outline text-[18px]">search</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode TRX, tamu, item..."
                className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
                aria-label="Cari transaksi"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Tanggal mulai"
                className="px-3 py-2 rounded-full bg-surface-container-low border border-outline-variant/25 text-on-surface outline-none"
              />
              <span className="text-on-surface-variant">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="Tanggal akhir"
                className="px-3 py-2 rounded-full bg-surface-container-low border border-outline-variant/25 text-on-surface outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStartDate('2026-11-01');
                setEndDate('2026-11-30');
              }}
              className="px-3.5 py-2 rounded-full border border-outline-variant/30 text-xs font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="text-xs text-on-surface-variant font-medium">
            Menampilkan <span className="font-bold text-on-surface">{filtered.length}</span> transaksi
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">Kode Transaksi</th>
                <th className="py-3.5 px-4">Tanggal &amp; Jam</th>
                <th className="py-3.5 px-4">Pelanggan</th>
                <th className="py-3.5 px-4">Layanan / Item</th>
                <th className="py-3.5 px-4">Total Tagihan</th>
                <th className="py-3.5 px-4">Kanal &amp; Kasir</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 text-xs">
              {filtered.map((trx) => (
                <tr key={trx.code} className="hover:bg-surface-container-low/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">{trx.code}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-on-surface">{trx.date}</div>
                    <div className="text-[11px] text-on-surface-variant">{trx.time}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-on-surface">{trx.customerName}</div>
                    <div className="text-[11px] text-on-surface-variant">{trx.customerCode}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {trx.items.map((item) => (
                        <span
                          key={item}
                          className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-on-surface">
                    {formatRupiah(trx.total)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mr-1.5 ${
                        trx.source === 'POS'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {trx.source}
                    </span>
                    <span className="text-on-surface-variant">{trx.cashier}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailTrx(trx)}
                        aria-label={`Detail ${trx.code}`}
                        className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(trx.code)}
                        aria-label={`Hapus ${trx.code}`}
                        className="p-1.5 rounded-lg hover:bg-error-container text-on-surface-variant hover:text-error cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Transaction Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-md w-full p-6 shadow-2xl border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h2 className="font-serif text-xl font-bold text-on-surface">Catat Transaksi Baru</h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-surface-container-low cursor-pointer"
                aria-label="Tutup modal transaksi"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleCreateTransaction} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Nama Pelanggan</label>
                <input
                  type="text"
                  required
                  value={newTrx.customerName}
                  onChange={(e) => setNewTrx((s) => ({ ...s, customerName: e.target.value }))}
                  placeholder="Contoh: Ayu Lestari"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Layanan Utama</label>
                <input
                  type="text"
                  required
                  value={newTrx.serviceItem}
                  onChange={(e) => setNewTrx((s) => ({ ...s, serviceItem: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Total (Rp)</label>
                  <input
                    type="number"
                    required
                    value={newTrx.total}
                    onChange={(e) => setNewTrx((s) => ({ ...s, total: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Sumber</label>
                  <select
                    value={newTrx.source}
                    onChange={(e) => setNewTrx((s) => ({ ...s, source: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  >
                    <option value="POS">POS</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-outline-variant/30 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-primary text-white font-bold cursor-pointer"
                >
                  Simpan Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Transaction Modal */}
      {detailTrx && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-md w-full p-6 shadow-2xl border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-on-surface">Struk Transaksi</h2>
                <p className="text-xs font-mono text-primary font-bold">{detailTrx.code}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTrx(null)}
                className="p-1.5 rounded-full hover:bg-surface-container-low cursor-pointer"
                aria-label="Tutup detail struk"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Pelanggan</span>
                <span className="font-bold text-on-surface">
                  {detailTrx.customerName} ({detailTrx.customerCode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Waktu</span>
                <span className="font-semibold text-on-surface">
                  {detailTrx.date} · {detailTrx.time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Kasir / Sumber</span>
                <span className="font-semibold text-on-surface">
                  {detailTrx.cashier} ({detailTrx.source})
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low space-y-1.5">
                <div className="font-bold text-on-surface-variant">Rincian Item:</div>
                {detailTrx.items.map((item) => (
                  <div key={item} className="font-semibold text-on-surface">
                    • {item}
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-outline-variant/20 text-sm">
                <span className="font-bold text-on-surface">Total Pembayaran</span>
                <span className="font-serif text-lg font-bold text-primary">
                  {formatRupiah(detailTrx.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
