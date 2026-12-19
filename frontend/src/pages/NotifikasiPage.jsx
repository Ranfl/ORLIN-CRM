import React, { useMemo, useState } from 'react';
import { filterNotifications } from '../utils/crmLogic';

const FILTER_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Belum Dibaca' },
  { id: 'crm', label: 'CRM Insight' },
  { id: 'campaign', label: 'Campaign' },
];

export default function NotifikasiPage({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onRefreshFeed,
  onNavigate,
}) {
  const [filter, setFilter] = useState('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const visible = useMemo(
    () => filterNotifications(notifications, filter),
    [notifications, filter]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-on-surface">
            Pusat Notifikasi &amp; Aktivitas
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Pantau sinyal anomali RFM, status broadcast campaign, dan transaksi kasir real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefreshFeed}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>Segarkan Feed</span>
          </button>

          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-primary text-white text-xs font-bold shadow-sm hover:bg-primary-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">done_all</span>
            <span>Tandai Semua Sudah Dibaca</span>
          </button>
        </div>
      </div>

      {/* 8/4 Summary Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/25 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-on-surface-variant">
              Ringkasan Aktivitas Minggu Ini
            </div>
            <div className="font-serif text-3xl font-bold text-on-surface">
              {notifications.length + 13} Aktivitas Tercatat
            </div>
            <p className="text-xs text-on-surface-variant">
              Mencakup pembaruan klaster K-Means, pengiriman WhatsApp, dan verifikasi pembayaran QRIS.
            </p>
          </div>

          <svg viewBox="0 0 180 65" className="w-44 h-16 shrink-0" aria-label="Kurva aktivitas 7 hari">
            <path
              d="M6 52 C28 48, 42 26, 68 32 C94 38, 118 14, 144 20 C160 24, 168 10, 174 8"
              fill="none"
              stroke="#94451a"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="174" cy="8" r="4" fill="#94451a" />
          </svg>
        </div>

        <div className="lg:col-span-4 bg-gradient-to-br from-primary to-primary-container text-white rounded-3xl p-6 shadow-md flex flex-col justify-between">
          <div className="text-xs font-semibold text-white/80">Pemberitahuan Belum Dibaca</div>
          <div id="stat-unread" className="font-serif text-4xl font-bold my-2">
            {unreadCount}
          </div>
          <div className="text-xs text-white/85">
            Klik item notifikasi di bawah untuk menandai sudah dibaca.
          </div>
        </div>
      </div>

      {/* Filter Tabs & Feed List */}
      <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/25 shadow-xs space-y-4">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-primary text-white'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {tab.label}
              {tab.id === 'unread' ? ` (${unreadCount})` : ''}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {visible.length === 0 ? (
            <div className="py-10 text-center text-xs text-on-surface-variant">
              Tidak ada notifikasi pada kategori ini.
            </div>
          ) : (
            visible.map((item) => (
              <div
                key={item.id}
                onClick={() => onMarkRead(item.id)}
                className={`rounded-2xl p-4 border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.unread
                    ? 'bg-surface-container-low/80 border-primary/35 shadow-2xs'
                    : 'bg-surface-container-lowest border-outline-variant/20 opacity-85'
                }`}
              >
                <div className="flex items-start gap-4">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.imageAlt || item.title}
                      className="w-12 h-12 rounded-2xl object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${item.iconBoxClass}`}
                    >
                      <span className="material-symbols-outlined">{item.icon}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${item.badgeClass}`}
                      >
                        {item.badge}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">{item.time}</span>
                      {item.unread && (
                        <span className="w-2 h-2 rounded-full bg-primary" aria-label="Belum dibaca" />
                      )}
                    </div>
                    <h2 className="font-semibold text-sm text-on-surface">{item.title}</h2>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {item.amountLabel && (
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
                      {item.amountLabel}
                    </span>
                  )}
                  {item.actionLabel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(item.id);
                        if (item.targetPath) onNavigate(item.targetPath);
                      }}
                      className="px-4 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/30 text-xs font-bold text-primary hover:bg-primary hover:text-white transition-colors cursor-pointer"
                    >
                      {item.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
