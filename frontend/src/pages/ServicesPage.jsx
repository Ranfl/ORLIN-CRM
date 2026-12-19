import React, { useMemo, useState } from 'react';
import { SERVICES_DATA } from '../data/mockData';
import { computeServiceKpis, filterServices, formatRupiah } from '../utils/crmLogic';

export default function ServicesPage({ globalSearch = '', onShowToast }) {
  const [services, setServices] = useState(SERVICES_DATA);
  const [statusTab, setStatusTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit' | 'detail'
  const [selectedService, setSelectedService] = useState(null);
  const [formState, setFormState] = useState({
    name: '',
    category: 'Hair Ritual',
    description: '',
    duration: '60 Menit',
    price: 150000,
    status: 'active',
  });

  const kpis = useMemo(() => computeServiceKpis(services), [services]);
  const effectiveSearch = searchQuery || globalSearch;

  const filtered = useMemo(
    () => filterServices(services, statusTab, effectiveSearch),
    [services, statusTab, effectiveSearch]
  );

  const toggleStatus = (srv) => {
    const nextStatus = srv.status === 'active' ? 'inactive' : 'active';
    setServices((prev) =>
      prev.map((s) => (s.id === srv.id ? { ...s, status: nextStatus } : s))
    );
    onShowToast?.(
      `Layanan "${srv.name}" diubah menjadi ${nextStatus === 'active' ? 'Active' : 'Inactive'}.`
    );
  };

  const openCreate = () => {
    setFormState({
      name: '',
      category: 'Hair Ritual',
      description: '',
      duration: '60 Menit',
      price: 180000,
      status: 'active',
    });
    setSelectedService(null);
    setModalMode('create');
  };

  const openEdit = (srv) => {
    setSelectedService(srv);
    setFormState({
      name: srv.name,
      category: srv.category,
      description: srv.description,
      duration: srv.duration,
      price: srv.price,
      status: srv.status,
    });
    setModalMode('edit');
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formState.name.trim()) return;
    if (modalMode === 'create') {
      const newSrv = {
        id: `SRV${String(services.length + 1).padStart(6, '0')}`,
        name: formState.name.trim(),
        category: formState.category,
        description: formState.description || 'Perawatan atelier signature ORLIN Salon',
        duration: formState.duration,
        price: Number(formState.price) || 150000,
        status: formState.status,
        transactions: 1,
        icon: 'spa',
        iconBg: 'bg-primary text-white',
      };
      setServices((prev) => [newSrv, ...prev]);
      onShowToast?.(`Layanan baru "${newSrv.name}" berhasil ditambahkan.`);
    } else if (modalMode === 'edit' && selectedService) {
      setServices((prev) =>
        prev.map((s) =>
          s.id === selectedService.id
            ? { ...s, ...formState, price: Number(formState.price) || s.price }
            : s
        )
      );
      onShowToast?.(`Layanan "${formState.name}" berhasil diperbarui.`);
    }
    setModalMode(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Katalog Layanan &amp; Treatment
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Atur menu perawatan, harga satuan, estimasi durasi, dan pantau popularitas pesanan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>+ Tambah Layanan Baru</span>
        </button>
      </div>

      {/* 4 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Menu Layanan</div>
          <div id="kpi-total-menu" className="font-serif text-2xl font-bold text-on-surface mt-1">
            {kpis.total} Layanan
          </div>
          <span
            id="kpi-active-badge"
            className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-bold"
          >
            {kpis.activeCount} Aktif · {kpis.inactiveCount} Nonaktif
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Order Layanan</div>
          <div className="font-serif text-2xl font-bold text-primary mt-1">1.284 Order</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Akumulasi kuartal berjalan</div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Layanan Terpopuler</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">Hair Spa</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1">342 transaksi selesai</div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Rata-rata Durasi Sesi</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">65 Menit</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Efisiensi kursi 91%</div>
        </div>
      </div>

      {/* 3 Featured Signature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div
          className="bg-gradient-to-br from-primary to-primary-container text-white p-6 shadow-lg flex flex-col justify-between"
          style={{ borderRadius: '40px 40px 40px 10px' }}
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-3">
              Best Seller #1
            </span>
            <h2 className="font-serif text-2xl font-bold">Hair Spa</h2>
            <p className="text-xs text-white/85 mt-1.5 leading-relaxed">
              Essential botanical oil therapy &amp; deep scalp nutrition untuk relaksasi maksimal.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-white/20 flex items-center justify-between text-xs">
            <span className="font-bold text-base">Rp 150.000</span>
            <span className="px-2.5 py-1 rounded-full bg-white text-primary font-bold">342 Orders</span>
          </div>
        </div>

        <div
          className="bg-[#fffaf5] border border-outline-variant/25 p-6 shadow-xs flex flex-col justify-between"
          style={{ borderRadius: '40px 40px 40px 10px' }}
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[10px] font-bold uppercase tracking-wider mb-3">
              Top Scalp Care
            </span>
            <h2 className="font-serif text-2xl font-bold text-on-surface">Korean Scalp Treatment</h2>
            <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
              Deep herbal steaming, oxygen exfoliation &amp; follicle serum eksklusif Korea.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-outline-variant/20 flex items-center justify-between text-xs">
            <span className="font-bold text-base text-primary">Rp 250.000</span>
            <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface font-bold">
              268 Orders
            </span>
          </div>
        </div>

        <div
          className="bg-[#fffaf5] border border-outline-variant/25 p-6 shadow-xs flex flex-col justify-between"
          style={{ borderRadius: '40px 40px 40px 10px' }}
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[10px] font-bold uppercase tracking-wider mb-3">
              Signature Color
            </span>
            <h2 className="font-serif text-2xl font-bold text-on-surface">Hair Coloring &amp; Gloss</h2>
            <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
              Premium plex glossing with luminous ammonia-free tint untuk kilau sehat alami.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-outline-variant/20 flex items-center justify-between text-xs">
            <span className="font-bold text-base text-primary">Rp 350.000</span>
            <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface font-bold">
              194 Orders
            </span>
          </div>
        </div>
      </div>

      {/* Filter & 6-Column Service Table */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: `All (${kpis.total})` },
              { id: 'active', label: `Active (${kpis.activeCount})` },
              { id: 'inactive', label: `Inactive (${kpis.inactiveCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  statusTab === tab.id
                    ? 'bg-primary text-white'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-2 w-full sm:w-64">
              <span className="material-symbols-outlined text-outline text-[18px]">search</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari layanan atau kategori..."
                className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
                aria-label="Cari layanan"
              />
            </div>
            {(searchQuery || statusTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusTab('all');
                }}
                className="px-3.5 py-2 rounded-full border border-outline-variant/30 text-xs font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4">Nama Layanan &amp; Deskripsi</th>
                <th className="py-3.5 px-4">Kategori</th>
                <th className="py-3.5 px-4">Durasi</th>
                <th className="py-3.5 px-4">Harga Satuan</th>
                <th className="py-3.5 px-4">Performa &amp; Transaksi</th>
                <th className="py-3.5 px-4 text-right">Status &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15 text-xs">
              {filtered.map((srv) => {
                const barPct = Math.round((srv.transactions / kpis.maxTx) * 100);
                return (
                  <tr key={srv.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${srv.iconBg}`}
                        >
                          <span className="material-symbols-outlined text-[20px]">{srv.icon}</span>
                        </div>
                        <div>
                          <div className="font-bold text-on-surface text-[13px]">{srv.name}</div>
                          <div className="text-[11px] text-on-surface-variant max-w-xs truncate">
                            {srv.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-medium">
                        {srv.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-on-surface">{srv.duration}</td>
                    <td className="py-3.5 px-4 font-bold text-primary">
                      {formatRupiah(srv.price)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold text-on-surface">
                            {srv.transactions} order
                          </span>
                          <span className="text-on-surface-variant">{barPct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleStatus(srv)}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                            srv.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-200 text-stone-700'
                          }`}
                        >
                          {srv.status === 'active' ? 'Active' : 'Inactive'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedService(srv);
                            setModalMode('detail');
                          }}
                          aria-label={`Detail ${srv.name}`}
                          className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(srv)}
                          aria-label={`Edit ${srv.name}`}
                          className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail / Create / Edit */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h2 className="font-serif text-xl font-bold text-on-surface">
                {modalMode === 'create'
                  ? 'Tambah Layanan Baru'
                  : modalMode === 'edit'
                  ? 'Edit Layanan'
                  : selectedService?.name}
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

            {modalMode === 'detail' && selectedService ? (
              <div className="space-y-4 text-xs">
                <p className="text-sm text-on-surface-variant">{selectedService.description}</p>
                <div className="grid grid-cols-2 gap-3 bg-surface-container-low rounded-2xl p-4">
                  <div>
                    <span className="text-on-surface-variant block">Kategori</span>
                    <span className="font-bold text-on-surface">{selectedService.category}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Durasi</span>
                    <span className="font-bold text-on-surface">{selectedService.duration}</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Harga Satuan</span>
                    <span className="font-bold text-primary">
                      {formatRupiah(selectedService.price)}
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block">Total Order</span>
                    <span className="font-bold text-on-surface">
                      {selectedService.transactions} Transaksi
                    </span>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => openEdit(selectedService)}
                    className="px-5 py-2 rounded-full bg-primary text-white font-bold cursor-pointer"
                  >
                    Edit Layanan
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Nama Layanan</label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">Kategori</label>
                    <input
                      type="text"
                      value={formState.category}
                      onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-on-surface-variant mb-1">Durasi</label>
                    <input
                      type="text"
                      value={formState.duration}
                      onChange={(e) => setFormState((s) => ({ ...s, duration: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">
                    Harga Satuan (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={formState.price}
                    onChange={(e) => setFormState((s) => ({ ...s, price: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Deskripsi</label>
                  <textarea
                    rows={2}
                    value={formState.description}
                    onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="px-4 py-2 rounded-full border border-outline-variant/30 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-primary text-white font-bold cursor-pointer"
                  >
                    Simpan Layanan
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
