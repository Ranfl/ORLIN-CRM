import React, { useEffect, useMemo, useState } from 'react';
import { CUSTOMERS_DATA } from '../data/mockData';
import { filterCustomers, getInitials, paginateItems } from '../utils/crmLogic';

const FILTER_TABS = [
  { id: 'all', label: 'Semua (200)' },
  { id: 'active', label: 'Aktif (192)' },
  { id: 'inactive', label: 'Nonaktif / Dormant (8)' },
  { id: 'vvip', label: 'VVIP (9)' },
  { id: 'loyal', label: 'Loyal (101)' },
  { id: 'at-risk', label: 'At-Risk (82)' },
];

export default function CustomersPage({
  globalSearch = '',
  onShowToast,
  quickCreateCounter = 0,
}) {
  const [customers, setCustomers] = useState(CUSTOMERS_DATA);
  const [statusFilter, setStatusFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit' | 'detail'
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [formState, setFormState] = useState({
    name: '',
    whatsapp: '',
    email: '',
    segment: 'Loyal',
    membership: 'Gold Member Atelier',
  });

  useEffect(() => {
    if (quickCreateCounter > 0) {
      openCreateModal();
    }
  }, [quickCreateCounter]);

  const effectiveSearch = localSearch || globalSearch;

  const filtered = useMemo(
    () => filterCustomers(customers, statusFilter, effectiveSearch),
    [customers, statusFilter, effectiveSearch]
  );

  const paginated = useMemo(() => paginateItems(filtered, page, 8), [filtered, page]);

  const openCreateModal = () => {
    setFormState({
      name: '',
      whatsapp: '+62 812-',
      email: '',
      segment: 'Baru',
      membership: 'New Member Prospek',
    });
    setSelectedCustomer(null);
    setModalMode('create');
  };

  const openEditModal = (cust) => {
    setSelectedCustomer(cust);
    setFormState({
      name: cust.name,
      whatsapp: cust.whatsapp,
      email: cust.email,
      segment: cust.segment,
      membership: cust.membership,
    });
    setModalMode('edit');
  };

  const handleSaveCustomer = (e) => {
    e.preventDefault();
    if (!formState.name.trim()) return;

    if (modalMode === 'create') {
      const nextNum = customers.length + 1;
      const newCust = {
        id: Date.now(),
        code: `CUS${String(nextNum).padStart(6, '0')}`,
        name: formState.name.trim(),
        membership: formState.membership,
        initials: getInitials(formState.name),
        avatarBg: 'bg-gradient-to-br from-primary to-secondary text-white',
        whatsapp: formState.whatsapp || '+62 812-0000-0000',
        email: formState.email || 'tamu@orlin.id',
        segment: formState.segment,
        rfmScore: 'R5 F1 M2 (New Potential)',
        visits: 1,
        totalSpend: 'Rp 350.000',
        lastVisit: 'Hari ini',
        status: 'active',
      };
      setCustomers((prev) => [newCust, ...prev]);
      setPage(1);
      onShowToast?.(`Pelanggan ${newCust.name} (${newCust.code}) berhasil ditambahkan.`);
    } else if (modalMode === 'edit' && selectedCustomer) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === selectedCustomer.id
            ? {
                ...c,
                ...formState,
                initials: getInitials(formState.name),
              }
            : c
        )
      );
      onShowToast?.(`Profil ${formState.name} berhasil diperbarui.`);
    }
    setModalMode(null);
  };

  const toggleStatus = (cust) => {
    const nextStatus = cust.status === 'active' ? 'inactive' : 'active';
    setCustomers((prev) =>
      prev.map((c) => (c.id === cust.id ? { ...c, status: nextStatus } : c))
    );
    onShowToast?.(
      `Status ${cust.name} diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`
    );
  };

  const segmentBadgeClass = (segment) => {
    const s = segment.toLowerCase();
    if (s === 'vvip') return 'bg-amber-100 text-amber-900 border-amber-300';
    if (s === 'loyal') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (s === 'at-risk') return 'bg-orange-100 text-orange-800 border-orange-200';
    if (s === 'baru') return 'bg-sky-100 text-sky-800 border-sky-200';
    return 'bg-stone-200 text-stone-700 border-stone-300';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Database Pelanggan &amp; CRM
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Kelola direktori tamu salon, riwayat loyalitas RFM, serta status keanggotaan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onShowToast?.('Data Pelanggan Excel/CSV berhasil diekspor.')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export Data (Excel)</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>+ Tambah Customer Baru</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Database Tamu</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">200 Tamu</div>
          <div className="text-[11px] text-primary font-semibold mt-1">Terverifikasi CRM</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Status Aktif</div>
          <div className="font-serif text-2xl font-bold text-emerald-700 mt-1">192 Tamu</div>
          <div className="text-[11px] text-on-surface-variant mt-1">96% tingkat keterlibatan</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Tier VVIP Royal</div>
          <div className="font-serif text-2xl font-bold text-tertiary mt-1">9 VVIP</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Top spender kuartal ini</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Tamu Baru Bulan Ini</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">14 Tamu</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1">+22% dari bulan lalu</div>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-2 w-full sm:w-64">
              <span className="material-symbols-outlined text-outline text-[18px]">search</span>
              <input
                type="text"
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari kode, nama, WA..."
                className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
                aria-label="Cari pelanggan"
              />
            </div>
            {(localSearch || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
                className="px-3.5 py-2 rounded-full border border-outline-variant/30 text-xs font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* 8-Column Customer Table */}
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">Kode</th>
                <th className="py-3.5 px-4">Profil &amp; Nama Pelanggan</th>
                <th className="py-3.5 px-4">Kontak</th>
                <th className="py-3.5 px-4">Segmen RFM &amp; Skor</th>
                <th className="py-3.5 px-4">Total Transaksi &amp; Belanja</th>
                <th className="py-3.5 px-4">Kunjungan Terakhir</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 text-xs">
              {paginated.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-on-surface-variant">
                    <div className="font-semibold text-sm text-on-surface mb-1">
                      Tidak ada data pelanggan yang sesuai filter.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSearch('');
                        setStatusFilter('all');
                      }}
                      className="text-primary font-semibold hover:underline cursor-pointer"
                    >
                      Tampilkan semua pelanggan
                    </button>
                  </td>
                </tr>
              ) : (
                paginated.pageItems.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-primary">{c.code}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${c.avatarBg}`}
                        >
                          {c.initials}
                        </div>
                        <div>
                          <div className="font-bold text-on-surface text-[13px]">{c.name}</div>
                          <div className="text-[11px] text-on-surface-variant">{c.membership}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-on-surface">{c.whatsapp}</div>
                      <div className="text-[11px] text-on-surface-variant">{c.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${segmentBadgeClass(
                          c.segment
                        )}`}
                      >
                        {c.segment}
                      </span>
                      <div className="text-[11px] text-on-surface-variant mt-1">{c.rfmScore}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-on-surface">{c.totalSpend}</div>
                      <div className="text-[11px] text-on-surface-variant">{c.visits} Kunjungan</div>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface-variant">{c.lastVisit}</td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleStatus(c)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                          c.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {c.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setModalMode('detail');
                          }}
                          title="Detail Pelanggan"
                          aria-label={`Detail ${c.name}`}
                          className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit Pelanggan"
                          aria-label={`Edit ${c.name}`}
                          className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-on-surface-variant">
          <div>
            Menampilkan <span className="font-bold text-on-surface">{paginated.showingText}</span> dari{' '}
            <span className="font-bold text-on-surface">{paginated.total}</span> pelanggan
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={paginated.currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-full border border-outline-variant/30 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="font-semibold text-on-surface px-2">
              Halaman {paginated.currentPage} / {paginated.totalPages}
            </span>
            <button
              type="button"
              disabled={paginated.currentPage >= paginated.totalPages}
              onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
              className="px-3 py-1.5 rounded-full border border-outline-variant/30 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Detail / Create / Edit */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-outline-variant/25 space-y-5">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h2 className="font-serif text-xl font-bold text-on-surface">
                {modalMode === 'create'
                  ? 'Tambah Customer Baru'
                  : modalMode === 'edit'
                  ? 'Edit Profil Customer'
                  : 'Detail Profil Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-full hover:bg-surface-container-low cursor-pointer"
                aria-label="Tutup modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {modalMode === 'detail' && selectedCustomer ? (
              <div className="space-y-4 text-sm">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg ${selectedCustomer.avatarBg}`}
                  >
                    {selectedCustomer.initials}
                  </div>
                  <div>
                    <div className="font-serif text-xl font-bold text-on-surface">
                      {selectedCustomer.name}
                    </div>
                    <div className="text-xs text-primary font-mono font-bold">
                      {selectedCustomer.code} · {selectedCustomer.membership}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 bg-surface-container-low rounded-2xl p-4 text-xs">
                  <div>
                    <span className="text-on-surface-variant block">WhatsApp</span>
                    <span className="font-semibold text-on-surface">{selectedCustomer.whatsapp}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Email</span>
                    <span className="font-semibold text-on-surface">{selectedCustomer.email}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Total Belanja</span>
                    <span className="font-bold text-primary">{selectedCustomer.totalSpend}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Skor RFM</span>
                    <span className="font-semibold text-on-surface">{selectedCustomer.rfmScore}</span>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedCustomer)}
                    className="px-5 py-2.5 rounded-full bg-primary text-white text-xs font-bold cursor-pointer"
                  >
                    Edit Data
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveCustomer} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">
                    Nama Lengkap Pelanggan
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    placeholder="Contoh: Larasati Putri"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">
                      Nomor WhatsApp
                    </label>
                    <input
                      type="text"
                      value={formState.whatsapp}
                      onChange={(e) => setFormState((s) => ({ ...s, whatsapp: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">Email</label>
                    <input
                      type="email"
                      value={formState.email}
                      onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                      placeholder="tamu@email.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">
                      Segmen RFM
                    </label>
                    <select
                      value={formState.segment}
                      onChange={(e) => setFormState((s) => ({ ...s, segment: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    >
                      <option value="VVIP">VVIP</option>
                      <option value="Loyal">Loyal</option>
                      <option value="At-Risk">At-Risk</option>
                      <option value="Baru">Baru</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">
                      Membership Tier
                    </label>
                    <input
                      type="text"
                      value={formState.membership}
                      onChange={(e) => setFormState((s) => ({ ...s, membership: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-outline-variant/20">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="px-4 py-2.5 rounded-full border border-outline-variant/30 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-primary text-white font-bold cursor-pointer"
                  >
                    Simpan Pelanggan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
