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
  filterCatalog,
} from "../utils/publicCatalogLogic.js";
import { money } from "../utils/coreLogic.js";
import BrandWordmark from "../components/BrandWordmark.jsx";

// Decorative text, positioned behind the existing heading.
function HeadingWatermark({
  children,
  position = "left-1/2 -translate-x-1/2",
  size = "text-[clamp(2.75rem,10vw,8rem)]",
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none absolute top-1/2 -translate-y-[65%] z-[-1] whitespace-nowrap font-sans font-extrabold leading-none tracking-tight text-current opacity-[0.07] ${position} ${size}`}
    >
      {children}
    </span>
  );
}

export default function LandingPage({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("all");
  const [openFaq, setOpenFaq] = useState("01");
  const [mobileNav, setMobileNav] = useState(false);
  const catalog = useResource("public-catalog", publicCatalogApi.list);
  const featuredResource = useResource(
    "public-featured",
    publicCatalogApi.featured,
  );
  // Re-query each visit and when the visitor returns to the page or window.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        catalog.reload();
        featuredResource.reload();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [catalog.reload, featuredResource.reload]);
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
  const featured = featuredResource.data || [];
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
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-space-lg flex items-center justify-between gap-3 lg:gap-gutter rounded-full bg-surface-container-lowest/55 backdrop-blur-xl shadow-md border border-outline-variant/30">
          <a href="#beranda" className="flex items-center gap-2.5 group">
            <BrandWordmark className="text-xl text-on-surface" />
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
              <h1 className="relative isolate font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.12] tracking-tight text-on-surface">
                <HeadingWatermark
                  position="left-0"
                  size="text-[clamp(4rem,12vw,8rem)]"
                >
                  ORLIN
                </HeadingWatermark>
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
                  className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-linear-to-r from-primary to-primary-container text-on-primary font-semibold text-sm shadow-lg shadow-primary/20 hover:-translate-y-0.5 transition-all"
                >
                  <span>Lihat Katalog</span>
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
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
              <div className="relative w-full max-w-115 aspect-square flex items-center justify-center">
                <div className="absolute inset-4 rounded-[44%_56%_62%_38%/48%_42%_58%_52%] bg-linear-to-br from-secondary-container via-primary-container to-primary opacity-90 shadow-2xl" />
                <img
                  src={IMAGES.landingHero}
                  alt="Foto ilustrasi perawatan rambut"
                  className="relative z-10 w-[86%] h-[86%] object-cover rounded-[42%_58%_55%_45%/46%_44%_56%_54%] shadow-xl border-4 border-surface-container-lowest"
                />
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
            <h2 className="relative isolate text-center text-4xl sm:text-5xl font-bold tracking-tight text-primary mb-12">
              <HeadingWatermark>Our Services</HeadingWatermark>
              Our Services
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-stretch">
              {groups
                .filter((g) => (ready ? g.count > 0 : g.id !== "other"))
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
            <h2 className="relative isolate text-3xl sm:text-4xl font-bold text-on-surface">
              <HeadingWatermark>Price List</HeadingWatermark>
              Pilihan Layanan &amp; Daftar Harga
            </h2>
          </div>

          {/* Original highlighted card layout; no fabricated bundles or discounts. */}
          <div className="bg-linear-to-br from-primary-container to-primary rounded-3xl p-6 sm:p-10 text-white shadow-sm mb-12">
            <h3 className="text-lg font-semibold mb-4">Layanan Terlaris</h3>
            {featuredResource.status !== "ready" ? (
              <div className="text-sm text-white/90">
                {featuredResource.status === "error" ? (
                  <>
                    Layanan terlaris belum dapat dimuat.{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={featuredResource.reload}
                    >
                      Coba lagi
                    </button>
                  </>
                ) : (
                  "Memuat layanan…"
                )}
              </div>
            ) : !featured.length ? (
              <p className="text-sm">
                Belum ada riwayat transaksi selesai untuk layanan aktif.
              </p>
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
                      <h4 className="text-xl font-bold mt-2 wrap-break-word">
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
                    <th className="py-4 px-4 sm:px-6">Nama Layanan</th>

                    <th className="hidden sm:table-cell py-4 px-6">Kategori</th>

                    <th scope="col" className="py-4 px-4 sm:px-6 text-right">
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
                        {/* Nama layanan */}
                        <td className="py-4 px-4 sm:px-6 font-semibold text-on-surface">
                          <div className="wrap-break-word">
                            {srv.serviceName}
                          </div>

                          {/* Kategori khusus mobile */}
                          <div className="sm:hidden mt-1 text-xs font-normal text-on-surface-variant">
                            {CATEGORIES.find((c) => c.id === srv.cat)?.label}
                          </div>
                        </td>

                        {/* Kategori khusus desktop */}
                        <td className="hidden sm:table-cell py-4 px-6">
                          <span className="inline-flex px-3 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-medium">
                            {CATEGORIES.find((c) => c.id === srv.cat)?.label}
                          </span>
                        </td>

                        {/* Harga */}
                        <td className="py-4 px-4 sm:px-6 text-right font-bold text-primary whitespace-nowrap tabular-nums">
                          <span
                            className="inline-flex items-baseline gap-1 sm:inline-grid sm:w-36 sm:grid-cols-[auto_1fr] sm:gap-3"
                            aria-label={money(srv.price)}
                          >
                            <span className="text-left" aria-hidden="true">
                              Rp
                            </span>

                            <span aria-hidden="true">
                              {money(srv.price).replace(/^Rp /, "")}
                            </span>
                          </span>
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
              <h2 className="relative isolate font-serif text-3xl sm:text-4xl font-bold text-on-surface">
                <HeadingWatermark>About Us</HeadingWatermark>
                Tentang ORLIN Salon Banjarnegara
              </h2>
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
                  alt="Ilustrasi kunjungan perawatan salon"
                  className="w-full h-52 object-cover rounded-2xl mb-4"
                />
                <h3 className="font-serif text-lg font-bold text-on-surface">
                  Kunjungan Salon
                </h3>
                <p className="text-xs text-on-surface-variant mt-1">
                  Hubungi salon untuk menanyakan ketersediaan jadwal.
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
            <h2 className="relative isolate text-3xl sm:text-4xl font-bold">
              <HeadingWatermark>Reviews</HeadingWatermark>
              Ulasan pelanggan
            </h2>
            <p className="mt-3 text-lg font-semibold">
              <span className="text-amber-500">★</span>{" "}
              {SALON.rating.toLocaleString("id-ID")} / 5{" "}
              <span className="text-sm font-normal text-on-surface-variant">
                · {SALON.reviewCount} ulasan Google Maps ({SALON.verifiedLabel})
              </span>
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
                    <h3 className="font-semibold wrap-break-word">
                      {review.name}
                    </h3>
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
            <div className="lg:col-span-5 bg-linear-to-br from-primary-container to-primary text-white rounded-3xl p-8 shadow-xl">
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
                <h2 className="relative isolate font-serif text-3xl font-bold text-on-surface">
                  <HeadingWatermark
                    position="left-0"
                    size="text-[clamp(3.5rem,9vw,6rem)]"
                  >
                    FAQ
                  </HeadingWatermark>
                  Frequently Asked Questions (FAQ)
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
              <h2 className="relative isolate font-serif text-2xl sm:text-3xl font-bold">
                <HeadingWatermark
                  position="left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0"
                  size="text-[clamp(2.5rem,6vw,4.5rem)]"
                >
                  Visit ORLIN
                </HeadingWatermark>
                Ingin berkunjung ke ORLIN Salon?
              </h2>
              <p className="text-sm text-cream/75 max-w-xl">
                Lihat layanan dan harga, atau hubungi salon untuk menanyakan
                jadwal kunjungan.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center lg:justify-end gap-3 w-full lg:w-auto">
              <a
                href={SALON.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full max-w-52 sm:w-auto sm:max-w-none text-center px-6 py-3.5 rounded-full bg-terracotta text-white font-semibold text-sm hover:bg-terracotta-light transition-colors border border-transparent"
              >
                Hubungi Kami
              </a>

              <a
                href="#paket-dan-harga"
                className="w-full max-w-52 sm:w-auto sm:max-w-none text-center px-6 py-3.5 rounded-full border border-cream/30 text-cream font-semibold text-sm hover:bg-white/10 transition-colors"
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
            <BrandWordmark className="text-xl text-on-surface" />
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
            <a href="#tentang-kami" className="hover:text-primary">
              Tentang Kami
            </a>
            <a href="#ulasan" className="hover:text-primary">
              Ulasan
            </a>
            <a href="#faq" className="hover:text-primary">
              FAQ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
