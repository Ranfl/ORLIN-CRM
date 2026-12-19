import React, { useEffect, useMemo, useState } from "react";
import {
  IMAGES,
  LANDING_FAQS,
  SALON,
  GOOGLE_REVIEWS,
} from "../data/landingPreview";
import { publicCatalogApi } from "../api/publicCatalog.js";
import { useResource } from "../hooks/useResource.js";
import {
  CATEGORIES,
  categorySummary,
  featuredServices,
  filterCatalog,
} from "../utils/publicCatalogLogic.js";
import { money } from "../utils/coreLogic.js";

export default function LandingPage({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("all");
  const [openFaq, setOpenFaq] = useState("01");
  const [mobileNav, setMobileNav] = useState(false);
  const catalog = useResource("public-catalog", publicCatalogApi.list);
  // Re-query each visit and when the visitor returns to the page or window.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") catalog.reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [catalog.reload]);
  const services = catalog.data || [];
  const ready = catalog.status === "ready";
  const filteredServices = useMemo(
    () => filterCatalog(services, activeTab),
    [services, activeTab],
  );
  const groups = CATEGORIES.map((c) => ({
    ...c,
    ...categorySummary(services, c.id),
  }));
  const pricingTabs = [
    { id: "all", label: "Semua Layanan", count: services.length },
    ...groups.filter((g) => g.count > 0),
  ];
  const featured = featuredServices(services);
  useEffect(() => {
    if (
      ready &&
      activeTab !== "all" &&
      !services.some((s) => s.cat === activeTab)
    )
      setActiveTab("all");
  }, [ready, activeTab, services]);
  const pickCategory = (id) => {
    setActiveTab(id);
    document
      .getElementById("paket-dan-harga")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="landing-page min-h-screen bg-surface text-on-surface selection:bg-primary/20">
      {/* Fixed Floating Pill Header */}
      <header className="fixed top-4 inset-x-0 z-50 px-4">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-space-lg flex items-center justify-between gap-3 lg:gap-gutter rounded-full bg-surface-container-lowest/85 backdrop-blur-xl shadow-md border border-outline-variant/30">
          <a href="#beranda" className="flex items-center gap-2.5 group">
            <span className="w-2.5 h-2.5 rounded-full bg-primary group-hover:scale-125 transition-transform" />
            <span className="font-serif font-bold text-xl tracking-wider text-on-surface">
              ORLINA
            </span>
          </a>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-on-surface-variant">
            <a href="#beranda" className="hover:text-primary transition-colors">
              Beranda
            </a>
            <a href="#layanan" className="hover:text-primary transition-colors">
              Layanan
            </a>
            <a
              href="#paket-dan-harga"
              className="hover:text-primary transition-colors"
            >
              Daftar Harga
            </a>
            <a
              href="#tentang-kami"
              className="hover:text-primary transition-colors"
            >
              Tentang Kami
            </a>
            <a href="#ulasan" className="hover:text-primary transition-colors">
              Ulasan
            </a>
            <a href="#faq" className="hover:text-primary transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-expanded={mobileNav}
              aria-controls="landing-mobile-nav"
              aria-label="Menu navigasi"
              onClick={() => setMobileNav((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant/40"
            >
              <span className="material-symbols-outlined">
                {mobileNav ? "close" : "menu"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("login")}
              className="px-4 sm:px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-semibold shadow-sm hover:bg-primary-container transition-colors cursor-pointer"
            >
              Login
            </button>
          </div>
        </div>
        {mobileNav && (
          <nav
            id="landing-mobile-nav"
            aria-label="Navigasi mobile"
            className="lg:hidden mx-auto mt-2 max-w-7xl bg-white rounded-2xl border border-outline-variant/30 shadow-sm p-3 grid grid-cols-2 gap-2 text-sm"
          >
            {[
              ["beranda", "Beranda"],
              ["layanan", "Layanan"],
              ["paket-dan-harga", "Daftar Harga"],
              ["tentang-kami", "Tentang Kami"],
              ["ulasan", "Ulasan"],
              ["faq", "FAQ"],
            ].map(([id, label]) => (
              <a
                href={"#" + id}
                key={id}
                onClick={() => setMobileNav(false)}
                className="p-3 rounded-xl hover:bg-surface-container-low"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main className="pt-28 overflow-x-clip">
        {/* Hero Section */}
        <section
          id="beranda"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.12] tracking-tight text-on-surface">
                Selamat datang di <span className="text-primary">ORLIN</span>{" "}
                Salon Banjarnegara
              </h1>

              <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-xl">
                Jelajahi katalog layanan ORLIN Salon. Temukan pilihan perawatan
                dan harga langsung dari daftar layanan kami.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#paket-dan-harga"
                  className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold text-sm shadow-lg shadow-primary/20 hover:-translate-y-0.5 transition-all"
                >
                  <span>Lihat Katalog</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                </a>
                <a
                  href="#layanan"
                  className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-surface-container-lowest border border-outline-variant/40 text-on-surface font-semibold text-sm hover:border-primary/50 hover:text-primary transition-all"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    spa
                  </span>
                  <span>Jelajahi Layanan</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-outline-variant/25 max-w-lg">
                <a
                  href={SALON.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="text-2xl font-bold text-on-surface">
                    {SALON.rating.toLocaleString("id-ID")}{" "}
                    <span className="text-amber-500 text-lg">★</span>
                  </div>
                  <div className="text-xs text-on-surface-variant">
                    Rating Google Maps
                  </div>
                </a>
                <div>
                  <div className="font-serif text-2xl font-bold text-on-surface">
                    {ready ? services.length : "—"}
                  </div>
                  <div className="text-xs text-on-surface-variant">
                    Layanan aktif
                  </div>
                </div>
                <div>
                  <div className="font-serif text-2xl font-bold text-on-surface">
                    {SALON.reviewCount}
                  </div>
                  <div className="text-xs text-on-surface-variant">
                    Ulasan Google
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Visual Organic Blob */}
            <div className="lg:col-span-6 relative flex justify-center items-center py-6">
              <div className="relative w-full max-w-[460px] aspect-square flex items-center justify-center">
                <div className="absolute inset-4 rounded-[44%_56%_62%_38%/48%_42%_58%_52%] bg-gradient-to-br from-secondary-container via-primary-container to-primary opacity-90 shadow-2xl" />
                <img
                  src={IMAGES.landingHero}
                  alt="Foto ilustrasi perawatan rambut"
                  className="relative z-10 w-[86%] h-[86%] object-cover rounded-[42%_58%_55%_45%/46%_44%_56%_54%] shadow-xl border-4 border-surface-container-lowest"
                />

                {/* 3 Floating Badges */}
                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute top-8 -left-2 z-20">
                  <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[18px]">
                      eco
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">
                      Hair Care
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      Perawatan rambut
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute bottom-20 -left-4 z-20">
                  <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-secondary">
                    <span className="material-symbols-outlined text-[18px]">
                      workspace_premium
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">
                      Chemical &amp; Smoothing
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      Penataan rambut
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute bottom-6 right-0 z-20">
                  <div className="w-8 h-8 rounded-full bg-tertiary-fixed flex items-center justify-center text-tertiary">
                    <span className="material-symbols-outlined text-[18px]">
                      calendar_month
                    </span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">
                      Grooming &amp; Bridal
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      Katalog layanan
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* OUR SERVICES Section */}
        <section
          id="layanan"
          className="bg-surface-container-low py-16 lg:py-24 relative overflow-hidden"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div
              aria-hidden="true"
              className="font-serif text-6xl sm:text-8xl font-bold text-on-surface/[0.04] select-none pointer-events-none text-center -mb-8 sm:-mb-12"
            >
              Our Services
            </div>

            <div className="text-center max-w-2xl mx-auto mb-14 relative z-10">
              <div className="text-xs font-bold tracking-[0.28em] uppercase text-primary mb-2">
                O U R &nbsp; S E R V I C E S
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">
                Pilar Keahlian Kecantikan ORLIN
              </h2>
              <p className="text-sm sm:text-base text-on-surface-variant mt-3">
                Pilih kategori untuk melihat layanan yang tersedia dalam
                katalog.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-stretch">
              {groups
                .filter((g) => g.id !== "other" || g.count > 0)
                .map((g) => (
                  <button
                    type="button"
                    key={g.id}
                    onClick={() => pickCategory(g.count ? g.id : "all")}
                    className="text-left bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-sm flex flex-col justify-between hover:border-primary/50 transition-colors"
                  >
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center mb-4">
                        <span className="material-symbols-outlined text-2xl">
                          {g.icon}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold mb-2">{g.label}</h3>
                      <p className="text-sm text-on-surface-variant">
                        {g.description}
                      </p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-outline-variant/25 text-xs font-semibold text-primary">
                      {ready
                        ? g.count
                          ? g.count + " layanan · Mulai " + money(g.lowest)
                          : "Tidak ada layanan aktif"
                        : "Harga belum tersedia"}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </section>

        {/* Paket Bundling & Daftar Harga Resmi */}
        <section
          id="paket-dan-harga"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">
              TRANSPARANSI HARGA ATELIER
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">
              Pilihan Layanan &amp; Daftar Harga
            </h2>
            <p className="text-sm sm:text-base text-on-surface-variant mt-3">
              Daftar harga layanan aktif bersumber langsung dari master layanan
              ORLIN Salon.
            </p>
          </div>

          {/* Original highlighted card layout; no fabricated bundles or discounts. */}
          <div className="bg-gradient-to-br from-primary-container to-primary rounded-3xl p-6 sm:p-10 text-white shadow-sm mb-12">
            <h3 className="text-lg font-semibold mb-4">Layanan Terlaris</h3>
            {!ready ? (
              <p className="text-sm text-white/90">
                {catalog.status === "error"
                  ? "Katalog belum dapat dimuat."
                  : "Memuat layanan…"}
              </p>
            ) : !featured.length ? (
              <p className="text-sm">Belum ada layanan aktif.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {featured.map((s) => (
                  <div
                    key={s.serviceName}
                    className="bg-white/10 rounded-2xl p-6 border border-white/20 flex flex-col justify-between"
                  >
                    <div>
                      <span className="text-xs text-white/80">
                        {CATEGORIES.find((c) => c.id === s.cat)?.label}
                      </span>
                      <h4 className="text-xl font-bold mt-2 break-words">
                        {s.serviceName}
                      </h4>
                    </div>
                    <div className="mt-5 pt-4 border-t border-white/20 text-2xl font-bold tabular-nums">
                      {money(s.price)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Filter Pills */}
          <div
            className="flex flex-wrap items-center justify-center gap-2.5 mb-8"
            role="group"
            aria-label="Filter kategori harga"
          >
            {pricingTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-primary text-white shadow-sm"
                      : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  {tab.label}
                  {ready ? " (" + tab.count + ")" : ""}
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-wrap justify-between gap-3 mb-4 text-sm text-on-surface-variant"
            aria-live="polite"
          >
            <span>
              {ready
                ? filteredServices.length + " layanan"
                : catalog.status === "error"
                  ? "Katalog belum dapat dimuat."
                  : "Memuat katalog…"}
            </span>
            <button
              type="button"
              onClick={catalog.reload}
              className="text-primary font-semibold underline"
            >
              Muat ulang daftar harga
            </button>
          </div>
          {catalog.status === "error" && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 text-red-800 p-4 mb-4"
            >
              Harga tidak tersedia saat ini. Silakan coba lagi atau hubungi
              salon.
            </p>
          )}
          {/* Official Pricing Table */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/25 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low/80 border-b border-outline-variant/25 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    <th className="py-4 px-6">Nama Layanan</th>
                    <th className="py-4 px-6">Kategori</th>
                    <th scope="col" className="py-4 px-6 text-right">
                      Harga
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-sm">
                  {(!ready || !filteredServices.length) && (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-8 px-6 text-center text-on-surface-variant"
                      >
                        {ready
                          ? "Tidak ada layanan pada pilihan ini."
                          : catalog.status === "error"
                            ? "Daftar harga tidak tersedia."
                            : "Memuat harga…"}
                      </td>
                    </tr>
                  )}
                  {ready &&
                    filteredServices.map((srv) => (
                      <tr
                        key={srv.serviceName}
                        className="hover:bg-surface-container-low/40 transition-colors"
                      >
                        <td className="py-4 px-6 font-semibold text-on-surface">
                          {srv.serviceName}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex px-3 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-medium">
                            {CATEGORIES.find((c) => c.id === srv.cat)?.label}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right font-bold text-primary whitespace-nowrap tabular-nums">
                          {money(srv.price)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Tentang ORLIN Salon Banjarnegara */}
        <section
          id="tentang-kami"
          className="bg-surface-container-low py-16 lg:py-24 overflow-hidden"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">
                KENYAMANAN &amp; STANDAR LAYANAN
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">
                Tentang ORLIN Salon Banjarnegara
              </h2>
              <p className="text-sm sm:text-base text-on-surface-variant mt-3">
                Temukan informasi dan suasana perawatan salon. Foto di bawah
                merupakan ilustrasi, bukan dokumentasi fasilitas aktual.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch pt-4">
              {/* Fanned Card 1 */}
              <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/30">
                <img
                  src={IMAGES.facilityTherapist}
                  alt="Ilustrasi perawatan salon"
                  className="w-full h-52 object-cover rounded-2xl mb-4"
                />
                <h3 className="font-serif text-lg font-bold text-on-surface">
                  Perawatan Salon
                </h3>
                <p className="text-xs text-on-surface-variant mt-1">
                  Ilustrasi ruang dan layanan perawatan.
                </p>
              </div>

              {/* Illustration card 2 */}
              <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/30">
                <img
                  src={IMAGES.facilitySuite}
                  alt="Ilustrasi ruang perawatan salon"
                  className="w-full h-52 object-cover rounded-2xl mb-4"
                />
                <h3 className="font-serif text-lg font-bold text-on-surface">
                  Ruang Perawatan
                </h3>
                <p className="text-xs text-on-surface-variant mt-1">
                  Suasana salon yang disebut nyaman dalam ulasan pelanggan.
                </p>
              </div>

              {/* Fanned Card 3 */}
              <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/30">
                <img
                  src={IMAGES.facilityIngredients}
                  alt="Ilustrasi produk perawatan"
                  className="w-full h-52 object-cover rounded-2xl mb-4"
                />
                <h3 className="font-serif text-lg font-bold text-on-surface">
                  Produk Perawatan
                </h3>
                <p className="text-xs text-on-surface-variant mt-1">
                  Tanyakan pilihan produk dan perawatan langsung kepada salon.
                </p>
              </div>

              {/* Fanned Card 4 */}
              <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm border border-outline-variant/30">
                <img
                  src={IMAGES.facilityBooking}
                  alt="Ilustrasi sistem manajemen"
                  className="w-full h-52 object-cover rounded-2xl mb-4"
                />
                <h3 className="font-serif text-lg font-bold text-on-surface">
                  Manajemen Pelanggan
                </h3>
                <p className="text-xs text-on-surface-variant mt-1">
                  Portal internal untuk riwayat pelanggan dan strategi promosi.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          id="ulasan"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <div className="text-center max-w-3xl mx-auto mb-10">
            <h2 className="text-3xl sm:text-4xl font-bold">Ulasan pelanggan</h2>
            <p className="mt-3 text-lg font-semibold">
              <span className="text-amber-500">★</span>{" "}
              {SALON.rating.toLocaleString("id-ID")} / 5{" "}
              <span className="text-sm font-normal text-on-surface-variant">
                · {SALON.reviewCount} ulasan Google Maps
              </span>
            </p>
            <p className="mt-2 text-xs text-on-surface-variant">
              Ringkasan pilihan ulasan asli · diperiksa {SALON.verifiedLabel}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
            {GOOGLE_REVIEWS.map((review) => (
              <article
                key={review.name}
                className="bg-white rounded-2xl p-6 border border-outline-variant/30 shadow-sm flex flex-col gap-4"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 bg-primary-fixed rounded-full flex items-center justify-center text-primary font-bold"
                    aria-hidden="true"
                  >
                    {review.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold break-words">{review.name}</h3>
                    <p className="text-xs text-on-surface-variant">
                      Pengulas Google Maps
                    </p>
                  </div>
                </div>
                <p
                  className="text-amber-500 tracking-wider"
                  aria-label={review.stars + " dari 5 bintang"}
                >
                  {"★".repeat(review.stars)}
                </p>
                <p className="text-sm leading-relaxed text-on-surface-variant grow">
                  {review.summary}
                </p>
                <a
                  href={SALON.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary text-sm font-semibold hover:underline"
                >
                  Baca ulasan di Google Maps ↗
                </a>
              </article>
            ))}
          </div>
          <div className="flex justify-center mt-8">
            <a
              href={SALON.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-6 py-3 bg-primary text-white font-semibold text-sm"
            >
              Lihat seluruh ulasan
            </a>
          </div>
        </section>

        {/* FAQ Section */}
        <section
          id="faq"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left Support Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-primary-container to-primary text-white rounded-3xl p-8 shadow-xl">
              <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider mb-4">
                Pusat Bantuan Tamu
              </span>
              <h2 className="font-serif text-3xl font-bold leading-snug mb-3">
                Butuh Panduan Khusus?
              </h2>
              <p className="text-sm text-white/85 leading-relaxed mb-8">
                Hubungi ORLIN Salon untuk informasi layanan dan ketersediaan
                jadwal kunjungan.
              </p>

              <div className="space-y-3">
                <a
                  href={SALON.phoneHref}
                  className="w-full flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-white text-primary font-bold text-sm"
                >
                  <span className="material-symbols-outlined text-lg">
                    call
                  </span>
                  {SALON.phone}
                </a>
                <a
                  href={SALON.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-white/15 border border-white/25 text-white font-semibold text-sm"
                >
                  <span className="material-symbols-outlined text-lg">
                    location_on
                  </span>
                  Buka lokasi Google Maps
                </a>
                <p className="text-sm text-white/85">{SALON.address}</p>
              </div>
            </div>

            {/* Right FAQ Accordion */}
            <div className="lg:col-span-7 space-y-4">
              <div className="mb-4">
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-1">
                  INFORMASI UMUM
                </div>
                <h2 className="font-serif text-3xl font-bold text-on-surface">
                  Pertanyaan yang Sering Diajukan (FAQ)
                </h2>
              </div>

              {LANDING_FAQS.map((faq) => {
                const isOpen = openFaq === faq.num;
                return (
                  <div
                    key={faq.num}
                    className={`rounded-2xl border transition-all ${isOpen ? "bg-surface-container-lowest border-primary/40 shadow-md" : "bg-surface-container-lowest/70 border-outline-variant/25"}`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? "" : faq.num)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold text-primary bg-primary-fixed px-2.5 py-1 rounded-lg">
                          {faq.num}
                        </span>
                        <span className="font-semibold text-on-surface text-sm sm:text-base">
                          {faq.question}
                        </span>
                      </div>
                      <span
                        className={`material-symbols-outlined text-primary transition-transform ${isOpen ? "rotate-180" : ""}`}
                      >
                        expand_more
                      </span>
                    </button>

                    {isOpen && (
                      <div className="px-6 pb-6 pt-1 text-sm text-on-surface-variant space-y-3 border-t border-outline-variant/15">
                        {faq.badges && (
                          <div className="flex flex-wrap gap-2 pt-2">
                            {faq.badges.map((b) => (
                              <span
                                key={b.label}
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${b.style}`}
                              >
                                {b.label}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="leading-relaxed pt-1">{faq.answer}</p>
                        {faq.checklist && (
                          <ul className="space-y-1.5 pt-1">
                            {faq.checklist.map((item) => (
                              <li
                                key={item}
                                className="flex items-center gap-2 text-xs text-on-surface"
                              >
                                <span className="material-symbols-outlined text-primary text-base">
                                  check_circle
                                </span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {faq.pill && (
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${faq.pillClass}`}
                          >
                            {faq.pill}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <div className="rounded-3xl bg-espresso text-cream p-8 sm:p-12 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-2xl">
            <div className="space-y-2 text-center lg:text-left">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-secondary-container">
                JADWALKAN KUNJUNGAN ANDA
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold">
                Siap Tampil Memukau Bersama ORLIN Salon?
              </h2>
              <p className="text-sm text-cream/75 max-w-xl">
                Lihat layanan dan harga, atau hubungi salon untuk menanyakan
                jadwal kunjungan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="px-6 py-3.5 rounded-full bg-terracotta text-white font-semibold text-sm hover:bg-terracotta-light transition-colors cursor-pointer"
              >
                Masuk Staff Portal
              </button>
              <a
                href="#paket-dan-harga"
                className="px-6 py-3.5 rounded-full border border-cream/30 text-cream font-semibold text-sm hover:bg-white/10 transition-colors"
              >
                Lihat Daftar Harga
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-surface-container-low border-t border-outline-variant/25 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="font-serif text-xl font-bold tracking-wider text-on-surface">
              ORLINA ATELIER
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              {SALON.address}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-on-surface-variant">
            <a href="#layanan" className="hover:text-primary">
              Layanan
            </a>
            <a href="#paket-dan-harga" className="hover:text-primary">
              Daftar Harga
            </a>
            <a href="#faq" className="hover:text-primary">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => onNavigate("login")}
              className="text-primary font-semibold hover:underline cursor-pointer"
            >
              Staff Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
