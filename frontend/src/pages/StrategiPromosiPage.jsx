import React, { useMemo, useState } from 'react';

const STRATEGIES = [
  {
    id: 'comeback',
    segment: 'AT_RISK',
    title: 'Comeback Promotion',
    code: 'STRAT-03 · Reaktivasi',
    audience: '82 Tamu At-Risk',
    offer: 'Diskon 15% + Free Handuk Microfiber Salon',
    desc: 'Targetkan pelanggan yang terakhir berkunjung 45–120 hari lalu dengan penawaran bundling perawatan rambut dan hadiah eksklusif.',
    variant: 'dark',
    icon: 'sync_problem',
  },
  {
    id: 'loyalty',
    segment: 'LOYAL',
    title: 'Loyalty Milestone Reward',
    code: 'STRAT-02 · Retensi Inti',
    audience: '101 Tamu Loyal',
    offer: 'Free Shampoo Organik + Diskon 10%',
    desc: 'Menjaga konsistensi kunjungan bulanan tamu inti melalui reward berbasis poin kunjungan ke-5 dan ke-10.',
    variant: 'white',
    icon: 'workspace_premium',
  },
  {
    id: 'vvip',
    segment: 'VVIP',
    title: 'VIP Exclusive Concierge',
    code: 'STRAT-01 · Top Tier',
    audience: '9 Tamu VVIP',
    offer: 'Free Keratin Shampoo 250ml + Private Suite',
    desc: 'Akses prioritas reservasi akhir pekan, konsultasi master stylist tanpa antre, dan gift set luxury home-care.',
    variant: 'peach',
    icon: 'diamond',
  },
  {
    id: 'winback',
    segment: 'INACTIVE',
    title: 'Win-Back Special Offer',
    code: 'STRAT-04 · Re-Engagement',
    audience: '8 Tamu Inactive',
    offer: 'Voucher Diskon 20% + Free Scalp Analysis',
    desc: 'Mengundang kembali tamu dormant > 120 hari lewat pesan WhatsApp personal tanpa minimum transaksi.',
    variant: 'emerald',
    icon: 'redeem',
  },
];

const SEGMENT_FILTERS = ['ALL', 'VVIP', 'LOYAL', 'AT_RISK', 'INACTIVE'];

export default function StrategiPromosiPage({ onNavigate }) {
  const [activeSegment, setActiveSegment] = useState('ALL');
  const [strategyToast, setStrategyToast] = useState(null);

  const visibleStrategies = useMemo(() => {
    if (activeSegment === 'ALL') return STRATEGIES;
    return STRATEGIES.filter((s) => s.segment === activeSegment);
  }, [activeSegment]);

  const useStrategy = (strat) => {
    setStrategyToast(
      `Strategi "${strat.title}" untuk segmen ${strat.segment} berhasil diterapkan ke antrean Campaign.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Playbook Strategi Promosi
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Blueprint promosi terkurasi berdasarkan segmen klaster RFM untuk memaksimalkan ROI.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SEGMENT_FILTERS.map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setActiveSegment(seg)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeSegment === seg
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-surface-container-lowest border border-outline-variant/25 text-on-surface-variant hover:text-primary'
              }`}
            >
              {seg === 'ALL' ? 'Semua (4)' : seg}
            </button>
          ))}
        </div>
      </div>

      {/* Strategy Toast */}
      {strategyToast && (
        <div
          id="strategy-toast"
          role="status"
          className="rounded-2xl bg-espresso text-cream px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-terracotta-light">auto_awesome</span>
            <span className="font-semibold">{strategyToast}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('campaign')}
              className="px-3.5 py-1.5 rounded-full bg-terracotta text-white font-bold cursor-pointer"
            >
              Buka Campaign Studio →
            </button>
            <button
              type="button"
              onClick={() => setStrategyToast(null)}
              className="text-cream/70 hover:text-white cursor-pointer"
              aria-label="Tutup toast strategi"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* 4 Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Strategi Teraktif</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">4</div>
          <div className="text-[11px] text-primary font-semibold mt-1">Tersinkronisasi RFM</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Total Klaim Voucher</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">1,284</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1">Sepanjang tahun 2026</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Rata-rata Konversi</div>
          <div className="font-serif text-2xl font-bold text-primary mt-1">28.4%</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Booking setelah blast</div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/20 shadow-xs">
          <div className="text-xs font-medium text-on-surface-variant">Format Insentif</div>
          <div className="font-serif text-2xl font-bold text-on-surface mt-1">4 Jenis</div>
          <div className="text-[11px] text-on-surface-variant mt-1">Diskon, Gift &amp; Private</div>
        </div>
      </div>

      {/* 2x2 Strategy Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleStrategies.map((s) => {
          const isDark = s.variant === 'dark';
          const isPeach = s.variant === 'peach';
          const isEmerald = s.variant === 'emerald';

          const cardClass = isDark
            ? 'bg-[#1c1613] text-white border-[#1c1613]'
            : isPeach
            ? 'bg-[#faede2] text-on-surface border-primary/20'
            : isEmerald
            ? 'bg-surface-container-lowest text-on-surface border-emerald-200'
            : 'bg-surface-container-lowest text-on-surface border-outline-variant/25';

          return (
            <div
              key={s.id}
              className={`rounded-3xl p-6 border shadow-sm flex flex-col justify-between transition-all ${cardClass}`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                        isDark
                          ? 'bg-white/10 text-secondary-container'
                          : isEmerald
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-primary-fixed text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xl">{s.icon}</span>
                    </div>
                    <div>
                      <div
                        className={`text-[10.5px] font-bold uppercase tracking-wider ${
                          isDark ? 'text-secondary-container' : 'text-primary'
                        }`}
                      >
                        {s.code}
                      </div>
                      <h2 className="font-serif text-xl font-bold">{s.title}</h2>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                      isDark
                        ? 'bg-white/15 text-white'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {s.segment}
                  </span>
                </div>

                <p
                  className={`text-xs leading-relaxed mt-4 ${
                    isDark ? 'text-white/80' : 'text-on-surface-variant'
                  }`}
                >
                  {s.desc}
                </p>

                <div
                  className={`mt-4 p-3.5 rounded-2xl text-xs ${
                    isDark ? 'bg-white/10' : 'bg-surface-container-low'
                  }`}
                >
                  <div className={isDark ? 'text-white/70' : 'text-on-surface-variant'}>
                    Penawaran Utama:
                  </div>
                  <div className="font-bold mt-0.5">{s.offer}</div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-current/10 flex items-center justify-between">
                <span className="text-xs font-semibold opacity-80">{s.audience}</span>
                <button
                  type="button"
                  onClick={() => useStrategy(s)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-white text-espresso hover:bg-cream'
                      : 'bg-primary text-white hover:bg-primary-container'
                  }`}
                >
                  Gunakan Strategi
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Flow Integration Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-primary-container to-primary text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-white/80">
            Integrasi Alur Kerja Otomatis
          </div>
          <h3 className="font-serif text-xl font-bold mt-1">
            Siap Mengirim Broadcast WhatsApp &amp; Email?
          </h3>
          <p className="text-xs text-white/85 mt-1">
            Lanjutkan ke Campaign Studio untuk mengatur jadwal pengiriman, pratinjau pesan, dan uji
            delivery kontak.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('campaign')}
          className="px-6 py-3 rounded-full bg-white text-primary font-bold text-xs shadow-sm hover:bg-surface-container-low shrink-0 cursor-pointer"
        >
          Buka Campaign Studio →
        </button>
      </div>
    </div>
  );
}
