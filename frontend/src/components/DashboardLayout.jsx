import React, { useEffect, useMemo, useRef, useState } from "react";
import { coreApi } from "../api/core.js";
import { useResource, useDebounced } from "../hooks/useResource.js";
import { MODULES } from "../routing/routes.js";

const NAV_GROUPS = [
  {
    label: "Operasional",
    items: [
      { id: "dashboard", label: "Dashboard", icon: "dashboard" },
      { id: "customers", label: "Customers", icon: "group" },
      { id: "services", label: "Services", icon: "spa" },
      { id: "transaksi", label: "Transaksi", icon: "receipt_long" },
    ],
  },
  {
    label: "Intelligence & Strategi",
    items: [
      { id: "rfm-segmentasi", label: "RFM & Segmentasi", icon: "analytics" },
      { id: "analysis-detail", label: "Analysis Detail", icon: "troubleshoot" },
      {
        id: "strategi-promosi",
        label: "Strategi Promosi",
        icon: "auto_awesome",
      },
      { id: "campaign", label: "Campaign", icon: "campaign" },
      { id: "ai-advisor-chatbot", label: "AI Advisor", icon: "smart_toy" },
    ],
  },
  {
    label: "Sistem & Laporan",
    items: [
      {
        id: "notifikasi",
        label: "Notifikasi",
        icon: "notifications",
        showUnread: true,
      },
      { id: "laporan", label: "Laporan", icon: "assessment" },
      {
        id: "manajemen-user",
        label: "Manajemen User",
        icon: "manage_accounts",
      },
    ],
  },
];

const FAB_HIDDEN_PAGES = new Set([
  "ai-advisor-chatbot",
  "notifikasi",
  "laporan",
  "manajemen-user",
]);

export default function DashboardLayout({
  currentPage,
  user,
  onLogout,
  busy = false,
  onNavigate,
  unreadCount = 0,
  globalSearch = "",
  onGlobalSearchChange,
  onQuickAction,
  onOpenResult,
  toast,
  onDismissToast,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchInputRef = useRef(null);
  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !MODULES[item.id]?.ownerOnly || user.role === "owner",
        ),
      })),
    [user.role],
  );
  const initials =
    (user.name || user.username)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "O";

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchDropdownOpen(true);
      }
      if (e.key === "Escape") {
        setSearchDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const menuResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return visibleGroups
      .flatMap((g) => g.items)
      .filter((item) => item.label.toLowerCase().includes(q))
      .slice(0, 6)
      .map((p) => ({
        type: "Halaman",
        label: p.label,
        sub: "Buka modul CRM",
        page: p.id,
        icon: p.icon,
      }));
  }, [globalSearch, visibleGroups]);

  const keyword = globalSearch.trim();
  const searchTerm = useDebounced(keyword);
  const searchEnabled =
    searchDropdownOpen && searchTerm === keyword && searchTerm.length >= 2;
  const searchData = useResource(
    ["global-search", searchTerm],
    async (signal) => {
      const [customers, services, transactions] = await Promise.all([
        coreApi.customers(
          { search: searchTerm, page: 1, limit: 3, status: "all" },
          signal,
        ),
        coreApi.services({ search: searchTerm, status: "all" }, signal),
        coreApi.transactions(
          { search: searchTerm, page: 1, limit: 3, status: "all" },
          signal,
        ),
      ]);
      return [
        ...customers.customers.map((c) => ({
          page: "customers",
          id: c.id,
          label: c.name,
          sub: c.customerCode,
          type: "Pelanggan",
          icon: "group",
        })),
        ...services.services
          .slice(0, 3)
          .map((s) => ({
            page: "services",
            id: s.id,
            label: s.serviceName,
            sub: s.serviceCode,
            type: "Layanan",
            icon: "spa",
          })),
        ...transactions.transactions.map((t) => ({
          page: "transaksi",
          id: t.id,
          label: t.transactionCode,
          sub: t.customer?.name,
          type: "Transaksi",
          icon: "receipt_long",
        })),
      ];
    },
    { enabled: searchEnabled },
  );
  const quickResults = [...menuResults, ...(searchData.data || [])];
  const handleNavClick = (pageId) => {
    setMobileMenuOpen(false);
    setSearchDropdownOpen(false);
    onNavigate(pageId);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-on-surface/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-surface-container-lowest border-r border-outline-variant/20 z-50 flex flex-col justify-between py-6 px-4 transition-transform duration-300 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
        aria-label="Navigasi Utama CRM"
      >
        <div className="overflow-y-auto pr-1 flex-1">
          {/* Brand Logo */}
          <div className="flex items-center justify-between px-3 mb-7">
            <button
              type="button"
              onClick={() => handleNavClick("dashboard")}
              className="flex items-center gap-3 text-left group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary-container text-white flex items-center justify-center font-serif font-bold text-lg shadow-sm group-hover:scale-105 transition-transform">
                O
              </div>
              <div>
                <div className="font-serif font-bold text-xl tracking-tight text-on-surface leading-none">
                  ORLINA
                </div>
                <div className="text-[11px] font-medium text-on-surface-variant mt-1">
                  Atelier CRM · Luxury Edition
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              aria-label="Tutup menu navigasi"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          {/* Nav Groups */}
          <nav className="space-y-6">
            {visibleGroups.map((group) => (
              <div key={group.label}>
                <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-outline">
                  {group.label}
                </div>
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const isActive = currentPage === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          aria-current={isActive ? "page" : undefined}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                            isActive
                              ? "bg-gradient-to-r from-primary to-primary-container text-white font-semibold shadow-sm"
                              : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary font-medium"
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <span
                              className={`material-symbols-outlined text-[20px] ${
                                isActive
                                  ? "material-symbols-filled text-white"
                                  : ""
                              }`}
                            >
                              {item.icon}
                            </span>
                            <span>{item.label}</span>
                          </span>
                          {item.showUnread && unreadCount > 0 && (
                            <span
                              data-testid="sidebar-unread-badge"
                              className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                                isActive
                                  ? "bg-white text-primary"
                                  : "bg-primary text-white"
                              }`}
                            >
                              {unreadCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Profile & Logout */}
        <div className="pt-4 mt-4 border-t border-outline-variant/20 space-y-2">
          <div className="p-3 rounded-2xl bg-surface-container-low/70 border border-outline-variant/20 flex items-center gap-3">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-primary-fixed text-primary font-bold flex items-center justify-center border-2 border-primary-fixed shrink-0"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-on-surface truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-on-surface-variant truncate">
                {user.email || user.username}
              </div>
              <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed-variant text-[9px] font-bold tracking-wider uppercase">
                ROLE: {user.role.toUpperCase()}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={busy}
              title="Keluar dari sesi"
              aria-label="Keluar"
              className="p-2 rounded-xl text-on-surface-variant hover:bg-error-container hover:text-error transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                logout
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => handleNavClick("landing-page")}
            className="w-full px-3 py-1.5 text-[11.5px] font-medium text-on-surface-variant hover:text-primary flex items-center justify-center gap-1.5 rounded-lg hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">
              public
            </span>
            <span>Lihat Website Publik</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-72 min-w-0 flex flex-col min-h-screen">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-30 h-20 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/15 px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-surface-container-lowest border border-outline-variant/25 text-on-surface"
              aria-label="Buka menu"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>

            <div className="relative flex-1 min-w-0">
              <div className="flex items-center gap-2.5 bg-surface-container-lowest border border-outline-variant/25 rounded-full px-2 sm:px-4 py-2.5 shadow-2xs focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-all">
                <span className="material-symbols-outlined text-outline text-[20px]">
                  search
                </span>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={globalSearch}
                  onFocus={() => setSearchDropdownOpen(true)}
                  onBlur={() =>
                    setTimeout(() => setSearchDropdownOpen(false), 180)
                  }
                  onChange={(e) => {
                    onGlobalSearchChange?.(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  maxLength={150}
                  placeholder="Cari pelanggan, layanan, kode transaksi..."
                  className="bg-transparent border-none outline-none text-sm text-on-surface placeholder:text-outline w-full min-w-0"
                  aria-label="Pencarian Global"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => onGlobalSearchChange?.("")}
                    className="text-outline hover:text-on-surface cursor-pointer"
                    aria-label="Bersihkan pencarian"
                  >
                    <span className="material-symbols-outlined text-[17px]">
                      close
                    </span>
                  </button>
                )}
                <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-surface-container text-[11px] font-semibold text-on-surface-variant border border-outline-variant/30">
                  ⌘K
                </kbd>
              </div>

              {searchDropdownOpen && keyword && (
                <div className="absolute left-0 right-0 mt-2 bg-surface-container-lowest rounded-2xl shadow-xl border border-outline-variant/25 py-2 z-50 max-h-[60vh] overflow-y-auto">
                  <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-outline">
                    Hasil Pencarian Cepat
                  </div>
                  {keyword.length < 2 && (
                    <p className="px-4 py-2 text-xs text-on-surface-variant">
                      Ketik minimal 2 karakter untuk mencari data.
                    </p>
                  )}
                  {keyword.length >= 2 &&
                    (searchTerm !== keyword ||
                      searchData.status === "loading") && (
                      <p role="status" className="px-4 py-2 text-xs">
                        Mencari data...
                      </p>
                    )}
                  {searchData.status === "error" && (
                    <p role="alert" className="px-4 py-2 text-xs text-error">
                      {searchData.error.message}{" "}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={searchData.reload}
                        className="underline"
                      >
                        Coba lagi
                      </button>
                    </p>
                  )}
                  {searchData.status === "ready" && !quickResults.length && (
                    <p className="px-4 py-2 text-xs">Tidak ditemukan.</p>
                  )}
                  {quickResults.map((res, idx) => (
                    <button
                      key={`${res.page}-${idx}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (res.id != null && onOpenResult) {
                          setSearchDropdownOpen(false);
                          onOpenResult(res);
                        } else handleNavClick(res.page);
                      }}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-surface-container-low text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="material-symbols-outlined text-primary text-[19px]">
                          {res.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-on-surface truncate">
                            {res.label}
                          </div>
                          <div className="text-xs text-on-surface-variant truncate">
                            {res.sub}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                        {res.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Quick Action Bar */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onQuickAction?.("new-customer")}
              disabled={!onQuickAction}
              title={
                onQuickAction
                  ? "Tambah Customer Baru"
                  : "Integrasi customer belum aktif"
              }
              aria-label="Tambah Customer Baru"
              className="hidden sm:inline-flex disabled:opacity-50 disabled:cursor-not-allowed items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant/25 text-xs font-semibold text-on-surface hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                person_add
              </span>
              <span className="hidden xl:inline">Customer</span>
            </button>

            <button
              type="button"
              onClick={() => onQuickAction?.("new-transaction")}
              disabled={!onQuickAction}
              title={
                onQuickAction
                  ? "Catat Transaksi Baru"
                  : "Integrasi transaksi belum aktif"
              }
              aria-label="Catat Transaksi Baru"
              className="hidden sm:inline-flex disabled:opacity-50 disabled:cursor-not-allowed items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                add_circle
              </span>
              <span className="hidden xl:inline">Transaksi</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick("notifikasi")}
              aria-label={
                unreadCount === null
                  ? "Buka Notifikasi (jumlah belum tersedia)"
                  : "Buka Notifikasi"
              }
              className="relative p-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/25 text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[21px]">
                notifications
              </span>
              {unreadCount > 0 && (
                <span
                  data-testid="topbar-unread-badge"
                  className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shadow-xs"
                >
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick("change-password")}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-surface-container-low transition-colors cursor-pointer"
              aria-label="Pengaturan keamanan akun"
              title="Ganti password"
            >
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-full bg-primary-fixed text-primary font-bold flex items-center justify-center border border-primary/30"
              >
                {initials}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <div className="text-xs font-bold text-on-surface">
                  {user.name}
                </div>
                <div className="text-[10px] text-on-surface-variant">
                  {user.role === "owner" ? "Owner" : "Staff"}
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* Main View */}
        <main
          className={`flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] min-w-0 w-full mx-auto ${FAB_HIDDEN_PAGES.has(currentPage) ? "" : "pb-24!"}`}
        >
          {children}
        </main>
      </div>

      {/* Floating AI Advisor FAB */}
      {!FAB_HIDDEN_PAGES.has(currentPage) && (
        <button
          type="button"
          onClick={() => handleNavClick("ai-advisor-chatbot")}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-gradient-to-r from-[#2B1810] to-primary text-white shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px] text-secondary-container">
            smart_toy
          </span>
          <span className="text-xs font-bold tracking-wide">Tanya LINA AI</span>
        </button>
      )}

      {/* Global Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-full bg-espresso text-cream shadow-2xl border border-terracotta/40"
        >
          <span className="material-symbols-outlined text-terracotta-light text-[20px]">
            {toast.icon || "check_circle"}
          </span>
          <span className="text-xs sm:text-sm font-medium">
            {toast.message}
          </span>
          <button
            type="button"
            onClick={onDismissToast}
            className="text-cream/70 hover:text-white ml-1 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}
    </div>
  );
}
