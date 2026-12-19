import React, { useMemo, useState } from 'react';
import { IMAGES, INITIAL_CAMPAIGNS } from '../data/mockData';
import { filterCampaigns } from '../utils/crmLogic';

const STATUS_TABS = ['ALL', 'Active', 'Scheduled', 'Draft', 'Completed'];

export default function CampaignPage({ globalSearch = '', onShowToast }) {
  const [campaigns, setCampaigns] = useState(INITIAL_CAMPAIGNS);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(INITIAL_CAMPAIGNS[0].id);
  const [previewChannel, setPreviewChannel] = useState('whatsapp'); // 'whatsapp' | 'email'
  const [createOpen, setCreateOpen] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    title: '',
    segment: 'AT_RISK',
    headlineOffer: 'Diskon 15% Treatment',
    promoCode: 'ORLINVIP15',
  });

  const effectiveSearch = searchQuery || globalSearch;

  const filtered = useMemo(
    () => filterCampaigns(campaigns, statusFilter, effectiveSearch),
    [campaigns, statusFilter, effectiveSearch]
  );

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedId) || filtered[0] || campaigns[0],
    [campaigns, selectedId, filtered]
  );

  const updateCampaignStatus = (id, nextStatus, toastMsg) => {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: nextStatus,
              footerStatus:
                nextStatus === 'Scheduled'
                  ? 'Target Frozen'
                  : nextStatus === 'Completed'
                  ? 'Eksekusi Selesai'
                  : c.footerStatus,
            }
          : c
      )
    );
    onShowToast?.(toastMsg);
  };

  const handleCreateDraft = (e) => {
    e.preventDefault();
    if (!newCampaign.title.trim()) return;
    const created = {
      id: `CMP2026${Math.floor(1000000 + Math.random() * 8999999)}`,
      title: newCampaign.title.trim(),
      status: 'Draft',
      schedule: 'Belum dijadwalkan · Draft Baru',
      headlineOffer: newCampaign.headlineOffer,
      subOffer: '+ Bonus Konsultasi Stylist',
      mode: 'Mode: Simulation',
      segment: newCampaign.segment,
      segmentBadge: `Segmen: ${newCampaign.segment}`,
      targetText: '50 Target Estimasi',
      targetCount: 50,
      footerStatus: 'Target Belum Freeze',
      footerStatusType: 'warning',
      inspectorDesc: newCampaign.headlineOffer,
      inspectorStrategy: 'Custom Campaign Studio',
      waMessage: `Halo! Nikmati penawaran ${newCampaign.headlineOffer} khusus untuk tamu ${newCampaign.segment} ORLIN Salon Banjarnegara.`,
      promoCode: newCampaign.promoCode || 'ORLIN2026',
      promoMeta: 'Berlaku 14 hari sejak diterbitkan',
      emailSubject: `Penawaran Eksklusif ORLIN: ${newCampaign.title}`,
      emailBody: `Kepada Yth. {{nama_tamu}}, gunakan kode ${newCampaign.promoCode} untuk klaim ${newCampaign.headlineOffer}.`,
      waSent: 0,
      waTotal: 50,
      emailSent: 0,
      emailTotal: 50,
    };
    setCampaigns((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setStatusFilter('ALL');
    setCreateOpen(false);
    setNewCampaign({
      title: '',
      segment: 'AT_RISK',
      headlineOffer: 'Diskon 15% Treatment',
      promoCode: 'ORLINVIP15',
    });
    onShowToast?.(`Draft campaign "${created.title}" berhasil dibuat.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Campaign &amp; Broadcast Studio
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Kelola kampanye WhatsApp &amp; Email berbasis segmen RFM secara terukur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onShowToast?.(`Simulasi delivery "${selectedCampaign.title}" selesai (0 kredit terpakai).`)
            }
            className="px-3.5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 cursor-pointer"
          >
            Simulasi Delivery
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast?.(`Pesan uji terkirim ke nomor WhatsApp Owner (+62 815-6653-476).`)
            }
            className="px-3.5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 cursor-pointer"
          >
            Test Delivery Kontak
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>+ Buat Campaign Baru</span>
          </button>
        </div>
      </div>

      {/* 4 Bento KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Campaign</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">
            {campaigns.length} Campaign
          </div>
          <div className="text-[11px] text-primary font-semibold mt-1">Aktif, Terjadwal &amp; Arsip</div>
        </div>
        <div className="bg-gradient-to-br from-primary to-primary-container text-white rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-white/80">Total Jangkauan Audiens</div>
          <div className="font-serif text-2xl font-bold mt-1">309 Audiens</div>
          <div className="text-[11px] text-white/85 mt-1">Multi-kanal WA &amp; Email</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Delivery Rate</div>
          <div className="font-serif text-2xl font-bold text-emerald-700 mt-1">98.2%</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Tanpa bounce rate kritis</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Konversi Booking</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">24.8%</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1">+4.1% dibanding Q3</div>
        </div>
      </div>

      {/* 7/5 Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left List + Segment Performance */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {STATUS_TABS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-primary text-white'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-full px-3.5 py-1.5 w-full sm:w-52">
                <span className="material-symbols-outlined text-outline text-[17px]">search</span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari campaign..."
                  className="bg-transparent border-none outline-none text-xs text-on-surface w-full"
                  aria-label="Cari campaign"
                />
              </div>
            </div>

            <div className="space-y-3">
              {filtered.map((c) => {
                const isSelected = selectedCampaign?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-surface-container-low border-primary shadow-sm'
                        : 'bg-surface-container-lowest border-outline-variant/20 hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-primary">
                            {c.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-surface-container text-[10px] font-bold text-on-surface">
                            {c.segmentBadge}
                          </span>
                        </div>
                        <h3 className="font-serif text-base font-bold text-on-surface mt-1">
                          {c.title}
                        </h3>
                        <p className="text-[11px] text-on-surface-variant mt-0.5">{c.schedule}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 ${
                          c.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.status === 'Scheduled'
                            ? 'bg-amber-100 text-amber-800'
                            : c.status === 'Draft'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <div className="mt-3 pt-3 border-t border-outline-variant/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-primary">
                        {c.headlineOffer}{' '}
                        <span className="font-normal text-on-surface-variant">{c.subOffer}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-on-surface-variant">
                        {c.targetText} · {c.footerStatus}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Performa Konversi Promosi per Segmen */}
          <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-3">
            <h2 className="font-serif text-base font-bold text-on-surface">
              Performa Konversi Promosi per Segmen
            </h2>
            <div className="space-y-3 text-xs">
              {[
                { label: 'VVIP (Private Atelier)', pct: 42 },
                { label: 'LOYAL (Milestone Reward)', pct: 31 },
                { label: 'AT_RISK (Comeback Promo)', pct: 24 },
                { label: 'INACTIVE (Win-Back)', pct: 14 },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{bar.label}</span>
                    <span className="text-primary">{bar.pct}% Konversi</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-secondary-container"
                      style={{ width: `${bar.pct * 2}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Campaign Inspector */}
        {selectedCampaign && (
          <div className="xl:col-span-5 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs space-y-5">
            <div className="border-b border-outline-variant/20 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-primary">
                  INSPECTOR · {selectedCampaign.id}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[10.5px] font-bold">
                  {selectedCampaign.status}
                </span>
              </div>
              <h2 className="font-serif text-xl font-bold text-on-surface mt-1">
                {selectedCampaign.title}
              </h2>
              <p className="text-xs text-on-surface-variant mt-1">
                {selectedCampaign.inspectorStrategy} · {selectedCampaign.inspectorDesc}
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() =>
                  updateCampaignStatus(
                    selectedCampaign.id,
                    'Scheduled',
                    `Target audiens "${selectedCampaign.title}" telah di-Freeze & Dijadwalkan.`
                  )
                }
                className="py-2 px-2 rounded-xl bg-surface-container-low hover:bg-primary hover:text-white transition-colors cursor-pointer"
              >
                Freeze
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast?.(`Simulasi pesan untuk ${selectedCampaign.targetCount} audiens berhasil.`)
                }
                className="py-2 px-2 rounded-xl bg-surface-container-low hover:bg-primary hover:text-white transition-colors cursor-pointer"
              >
                Simulate
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast?.(`Test Send berhasil dikirim untuk campaign ${selectedCampaign.promoCode}.`)
                }
                className="py-2 px-2 rounded-xl bg-surface-container-low hover:bg-primary hover:text-white transition-colors cursor-pointer"
              >
                Test Send
              </button>
              <button
                type="button"
                onClick={() =>
                  updateCampaignStatus(
                    selectedCampaign.id,
                    'Completed',
                    `Campaign "${selectedCampaign.title}" ditandai selesai.`
                  )
                }
                className="py-2 px-2 rounded-xl bg-emerald-100 text-emerald-800 hover:bg-emerald-700 hover:text-white transition-colors cursor-pointer"
              >
                Selesaikan
              </button>
            </div>

            {/* Channel Tabs (WhatsApp / Email) */}
            <div className="space-y-3">
              <div className="flex rounded-full bg-surface-container-low p-1 border border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setPreviewChannel('whatsapp')}
                  className={`flex-1 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    previewChannel === 'whatsapp'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  Pratinjau WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewChannel('email')}
                  className={`flex-1 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    previewChannel === 'email'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  Pratinjau Email
                </button>
              </div>

              {previewChannel === 'whatsapp' ? (
                <div className="rounded-2xl bg-[#efeae2] p-4 space-y-3 border border-outline-variant/25">
                  <img
                    src={IMAGES.campaignWhatsapp}
                    alt="Banner WhatsApp Campaign ORLIN"
                    className="w-full h-36 object-cover rounded-xl"
                  />
                  <div className="bg-white rounded-2xl p-3.5 text-xs text-on-surface shadow-xs space-y-2">
                    <div className="font-bold text-primary">ORLIN Salon Atelier</div>
                    <p className="leading-relaxed">{selectedCampaign.waMessage}</p>
                    <div className="px-3 py-1.5 rounded-xl bg-primary-fixed/40 font-mono font-bold text-primary text-center">
                      Kode Promo: {selectedCampaign.promoCode}
                    </div>
                    <div className="text-[10.5px] text-on-surface-variant">
                      {selectedCampaign.promoMeta}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-surface-container-low p-4 space-y-3 border border-outline-variant/25">
                  <img
                    src={IMAGES.campaignEmail}
                    alt="Banner Email Campaign ORLIN"
                    className="w-full h-36 object-cover rounded-xl"
                  />
                  <div className="bg-surface-container-lowest rounded-2xl p-4 text-xs space-y-2 border border-outline-variant/15">
                    <div className="text-[10.5px] text-on-surface-variant">
                      Subjek: <strong className="text-on-surface">{selectedCampaign.emailSubject}</strong>
                    </div>
                    <p className="text-on-surface leading-relaxed">{selectedCampaign.emailBody}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Ringkasan Delivery Logs */}
            <div className="space-y-3 pt-2 border-t border-outline-variant/20 text-xs">
              <div className="font-bold text-on-surface">Ringkasan Delivery Logs</div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span>WhatsApp Broadcast</span>
                    <span className="font-bold">
                      {selectedCampaign.waSent} / {selectedCampaign.waTotal}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{
                        width: `${Math.round(
                          (selectedCampaign.waSent / Math.max(selectedCampaign.waTotal, 1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span>Email Newsletter</span>
                    <span className="font-bold">
                      {selectedCampaign.emailSent} / {selectedCampaign.emailTotal}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{
                        width: `${Math.round(
                          (selectedCampaign.emailSent / Math.max(selectedCampaign.emailTotal, 1)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 text-[11px] text-on-surface-variant pt-1">
                <div>✓ 14:22 WIB · Ayu Lestari — Dibaca via WhatsApp</div>
                <div>✓ 14:19 WIB · Nadia Putri — Klik tautan reservasi</div>
                <div>✓ 14:15 WIB · Clara Wijaya — Kode voucher diklaim</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Draft Campaign Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-3xl max-w-md w-full p-6 shadow-2xl border border-outline-variant/25 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h2 className="font-serif text-xl font-bold text-on-surface">
                Buat Draft Campaign Baru
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-full hover:bg-surface-container-low cursor-pointer"
                aria-label="Tutup modal campaign"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleCreateDraft} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">Judul Campaign</label>
                <input
                  type="text"
                  required
                  value={newCampaign.title}
                  onChange={(e) => setNewCampaign((s) => ({ ...s, title: e.target.value }))}
                  placeholder="Contoh: Holiday Keratin Glow 2026"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">
                    Segmen Target
                  </label>
                  <select
                    value={newCampaign.segment}
                    onChange={(e) => setNewCampaign((s) => ({ ...s, segment: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  >
                    <option value="AT_RISK">AT_RISK</option>
                    <option value="VVIP">VVIP</option>
                    <option value="LOYAL">LOYAL</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-on-surface-variant mb-1">Kode Promo</label>
                  <input
                    type="text"
                    value={newCampaign.promoCode}
                    onChange={(e) => setNewCampaign((s) => ({ ...s, promoCode: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-on-surface-variant mb-1">
                  Penawaran Utama
                </label>
                <input
                  type="text"
                  required
                  value={newCampaign.headlineOffer}
                  onChange={(e) =>
                    setNewCampaign((s) => ({ ...s, headlineOffer: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/30 outline-none focus:border-primary"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-full border border-outline-variant/30 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-primary text-white font-bold cursor-pointer"
                >
                  Simpan sebagai Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
