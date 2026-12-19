import React, { useMemo, useState } from "react";
import { IMAGES, LANDING_FAQS, PREVIEW_PRICING_SERVICES } from "../data/landingPreview";

const PRICING_TABS = [
  { id: "all", label: "Semua Layanan (16)" },
  { id: "hair", label: "Perawatan Rambut & Styling (10)" },
  { id: "facial", label: "Wajah & Estetika (4)" },
  { id: "bridal", label: "Special Event & Bridal (2)" },
];

export default function LandingPage({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("all");
  const [openFaq, setOpenFaq] = useState("01");

  const filteredServices = useMemo(() => {
    if (activeTab === "all") return PREVIEW_PRICING_SERVICES;
    return PREVIEW_PRICING_SERVICES.filter((item) => item.cat === activeTab);
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-surface text-on-surface selection:bg-primary/20">
      {/* Fixed Floating Pill Header */}
      <header className="fixed top-4 inset-x-0 z-50 px-4">
        <div className="max-w-7xl mx-auto h-16 px-space-lg flex items-center justify-between gap-gutter rounded-full bg-surface-container-lowest/85 backdrop-blur-xl shadow-md border border-outline-variant/30">
          <a href="#beranda" className="flex items-center gap-2.5 group">
            <span className="w-2.5 h-2.5 rounded-full bg-primary group-hover:scale-125 transition-transform" />
            <span className="font-serif font-bold text-xl tracking-wider text-on-surface">ORLINA</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-on-surface-variant">
            <a href="#beranda" className="hover:text-primary transition-colors">
              Beranda
            </a>
            <a href="#layanan" className="hover:text-primary transition-colors">
              Layanan
            </a>
            <a href="#paket-dan-harga" className="hover:text-primary transition-colors">
              Paket dan Harga
            </a>
            <a href="#tentang-kami" className="hover:text-primary transition-colors">
              Tentang Kami
            </a>
            <a href="#faq" className="hover:text-primary transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => onNavigate("login")} className="px-6 py-2.5 rounded-full bg-primary text-on-primary text-sm font-semibold shadow-sm hover:bg-primary-container transition-colors cursor-pointer">
              Login
            </button>
          </div>
        </div>
      </header>

      <main className="pt-28 overflow-x-clip">
        <div role="note" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-2">
          <p className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-4 py-3 text-xs text-on-surface-variant">Pratinjau desain website. Harga, foto, dan informasi salon masih menunggu verifikasi Owner; kontak reservasi belum tersedia.</p>
        </div>
        {/* Hero Section */}
        <section id="beranda" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.12] tracking-tight text-on-surface">
                Welcome to <span className="text-primary italic">ORLIN</span> Salon Banjarnegara
              </h1>

              <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-xl">
                Jelajahi pilihan perawatan rambut, kulit wajah, hingga rias pengantin di katalog ORLIN.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#paket-dan-harga"
                  className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary font-semibold text-sm shadow-lg shadow-primary/20 hover:-translate-y-0.5 transition-all"
                >
                  <span>Lihat Katalog</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </a>
                <a
                  href="#layanan"
                  className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-surface-container-lowest border border-outline-variant/40 text-on-surface font-semibold text-sm hover:border-primary/50 hover:text-primary transition-all"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary">spa</span>
                  <span>Jelajahi Layanan</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-outline-variant/25 max-w-lg">
                <div>
                  <div className="font-serif text-2xl font-bold text-on-surface">—</div>
                  <div className="text-xs text-on-surface-variant">Rating belum tersedia</div>
                </div>
                <div>
                  <div className="font-serif text-2xl font-bold text-on-surface">16</div>
                  <div className="text-xs text-on-surface-variant">Contoh layanan</div>
                </div>
                <div>
                  <div className="font-serif text-2xl font-bold text-on-surface">—</div>
                  <div className="text-xs text-on-surface-variant">Data belum ditampilkan</div>
                </div>
              </div>
            </div>

            {/* Hero Visual Organic Blob */}
            <div className="lg:col-span-6 relative flex justify-center items-center py-6">
              <div className="relative w-full max-w-[460px] aspect-square flex items-center justify-center">
                <div className="absolute inset-4 rounded-[44%_56%_62%_38%/48%_42%_58%_52%] bg-gradient-to-br from-secondary-container via-primary-container to-primary opacity-90 shadow-2xl" />
                <img
                  src={IMAGES.landingHero}
                  alt="Model perawatan rambut mewah ORLIN Salon"
                  className="relative z-10 w-[86%] h-[86%] object-cover rounded-[42%_58%_55%_45%/46%_44%_56%_54%] shadow-xl border-4 border-surface-container-lowest"
                />

                {/* 3 Floating Badges */}
                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute top-8 -left-2 z-20">
                  <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[18px]">eco</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">Hair Care</div>
                    <div className="text-[10px] text-on-surface-variant">Botanical Formula</div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute bottom-20 -left-4 z-20">
                  <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-secondary">
                    <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">Chemical &amp; Smooting</div>
                    <div className="text-[10px] text-on-surface-variant">Keratin Silk Tech</div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md shadow-lg border border-outline-variant/20 absolute bottom-6 right-0 z-20">
                  <div className="w-8 h-8 rounded-full bg-tertiary-fixed flex items-center justify-center text-tertiary">
                    <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface">Grooming &amp; Bridal</div>
                    <div className="text-[10px] text-on-surface-variant">Private Atelier</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* OUR SERVICES Section */}
        <section id="layanan" className="bg-surface-container-low py-16 lg:py-24 relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div aria-hidden="true" className="font-serif text-6xl sm:text-8xl font-bold text-on-surface/[0.04] select-none pointer-events-none text-center -mb-8 sm:-mb-12">
              Our Services
            </div>

            <div className="text-center max-w-2xl mx-auto mb-14 relative z-10">
              <div className="text-xs font-bold tracking-[0.28em] uppercase text-primary mb-2">O U R &nbsp; S E R V I C E S</div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">Pilar Keahlian Kecantikan ORLIN</h2>
              <p className="text-sm sm:text-base text-on-surface-variant mt-3">Pratinjau pilihan kategori layanan salon.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {/* Card 1 */}
              <div className="bg-surface-container-lowest rounded-3xl p-7 shadow-sm border border-outline-variant/20 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center mb-5">
                    <span className="material-symbols-outlined text-2xl">content_cut</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-on-surface mb-2">Hair Care &amp; Styling</h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">Pemotongan presisi, kramas aromatik, blow signature, hingga masker nutrisi rambut botanical.</p>
                </div>
                <div className="mt-6 pt-4 border-t border-outline-variant/20 text-xs font-semibold text-primary">Contoh Rp 15.000</div>
              </div>

              {/* Card 2 Highlighted Signature */}
              <div className="relative bg-[#c66b3d] text-white rounded-[44px_44px_16px_44px] shadow-xl px-6 py-9 flex flex-col justify-between">
                <svg viewBox="0 0 24 24" className="w-6 h-6 text-secondary-container absolute -bottom-5 -left-3" fill="currentColor" aria-hidden="true">
                  <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
                </svg>
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-primary-fixed absolute top-6 right-6 opacity-80" fill="currentColor" aria-hidden="true">
                  <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
                </svg>

                <div>
                  <div className="w-12 h-12 rounded-2xl bg-white/20 text-white flex items-center justify-center mb-5">
                    <span className="material-symbols-outlined text-2xl">auto_fix_high</span>
                  </div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-2">Paling Diminati</span>
                  <h3 className="font-serif text-xl font-bold mb-2">Chemical &amp; Smoothing</h3>
                  <p className="text-sm text-white/90 leading-relaxed">Smoothing Keratin, perming lembut, serta pewarnaan dimensi bebas amonia dengan proteksi kutikula.</p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/20 text-xs font-semibold text-primary-fixed">Contoh Rp 200.000</div>
              </div>

              {/* Card 3 */}
              <div className="bg-surface-container-lowest rounded-3xl p-7 shadow-sm border border-outline-variant/20 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-secondary-fixed text-secondary flex items-center justify-center mb-5">
                    <span className="material-symbols-outlined text-2xl">spa</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-on-surface mb-2">Facial &amp; Skin Care</h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">Perawatan wajah organik, ekstraksi higienis, pijat drainase limfatik, dan ekstensi bulu mata natural.</p>
                </div>
                <div className="mt-6 pt-4 border-t border-outline-variant/20 text-xs font-semibold text-primary">Contoh Rp 15.000</div>
              </div>

              {/* Card 4 */}
              <div className="bg-surface-container-lowest rounded-3xl p-7 shadow-sm border border-outline-variant/20 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-tertiary-fixed text-tertiary flex items-center justify-center mb-5">
                    <span className="material-symbols-outlined text-2xl">diamond</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-on-surface mb-2">Grooming &amp; Bridal</h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">Tata rias pengantin klasik maupun modern, sanggul eksklusif, serta persiapan hari spesial keluarga.</p>
                </div>
                <div className="mt-6 pt-4 border-t border-outline-variant/20 text-xs font-semibold text-primary">Contoh Rp 75.000</div>
              </div>
            </div>
          </div>
        </section>

        {/* Paket Bundling & Daftar Harga Resmi */}
        <section id="paket-dan-harga" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">TRANSPARANSI HARGA ATELIER</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">Paket Bundling Spesial &amp; Daftar Harga Resmi</h2>
            <p className="text-sm sm:text-base text-on-surface-variant mt-3">Nikmati penawaran paket hemat terkurasi atau pilih satuan dari daftar harga resmi kami.</p>
          </div>

          {/* Highlight Bundling Card */}
          <div className="bg-gradient-to-br from-primary-container to-primary rounded-3xl p-6 sm:p-10 text-white shadow-xl mb-12">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-3 py-1 rounded-full bg-white text-primary text-xs font-bold">Contoh hemat Rp 16.000</span>
                    <span className="text-xs text-white/80 font-medium">Bestseller Mingguan</span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold">Paket Fresh Glow</h3>
                  <p className="text-sm text-white/85 mt-2">Kombinasi Kramas + Blow Signature + Facial Organik untuk menyegarkan penampilan sehari-hari.</p>
                </div>
                <div className="mt-5 pt-4 border-t border-white/20 flex items-baseline gap-3">
                  <span className="text-sm line-through text-white/60">Rp 105.000</span>
                  <span className="font-serif text-2xl font-bold">Rp 89.000</span>
                </div>
              </div>

              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold">Contoh hemat Rp 51.000</span>
                    <span className="text-xs text-white/80 font-medium">Paket Transformasi</span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold">Paket Glam Hair &amp; Silk</h3>
                  <p className="text-sm text-white/85 mt-2">Smoothing Keratin Premium + Hairmask Nutrisi + Vitamin Serum Finish untuk rambut berkilau tahan lama.</p>
                </div>
                <div className="mt-5 pt-4 border-t border-white/20 flex items-baseline gap-3">
                  <span className="text-sm line-through text-white/60">Rp 500.000</span>
                  <span className="font-serif text-2xl font-bold">Rp 449.000*</span>
                </div>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-8" role="tablist" aria-label="Filter kategori harga">
            {PRICING_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active ? "bg-primary text-white shadow-sm" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Official Pricing Table */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/25 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low/80 border-b border-outline-variant/25 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    <th className="py-4 px-6">Nama Layanan</th>
                    <th className="py-4 px-6">Kategori</th>
                    <th className="py-4 px-6">Contoh Harga Mulai</th>
                    <th className="py-4 px-6 text-right">Contoh Harga Maksimal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/15 text-sm">
                  {filteredServices.map((srv) => (
                    <tr key={srv.id} className="hover:bg-surface-container-low/40 transition-colors">
                      <td className="py-4 px-6 font-semibold text-on-surface">{srv.name}</td>
                      <td className="py-4 px-6">
                        <span className="inline-flex px-3 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-medium">{srv.categoryLabel}</span>
                      </td>
                      <td className="py-4 px-6 font-bold text-primary">{srv.minPrice}</td>
                      <td className="py-4 px-6 text-right font-medium text-on-surface-variant">{srv.maxPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Fasilitas ORLIN Salon Banjarnegara */}
        <section id="tentang-kami" className="bg-surface-container-low py-16 lg:py-24 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-2">KENYAMANAN &amp; STANDAR LAYANAN</div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-on-surface">Fasilitas ORLIN Salon Banjarnegara</h2>
              <p className="text-sm sm:text-base text-on-surface-variant mt-3">Dirancang untuk menghadirkan ketenangan dan privasi sepanjang sesi perawatan Anda.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-center pt-4">
              {/* Fanned Card 1 */}
              <div className="bg-surface-container-lowest rounded-3xl p-4 shadow-md border border-outline-variant/20 lg:-rotate-6 hover:rotate-0 transition-transform duration-300">
                <img src={IMAGES.facilityTherapist} alt="Master Stylist dan Therapist ORLIN" className="w-full h-52 object-cover rounded-2xl mb-4" />
                <h3 className="font-serif text-lg font-bold text-on-surface">Perawatan Salon</h3>
                <p className="text-xs text-on-surface-variant mt-1">Ilustrasi ruang dan layanan perawatan.</p>
              </div>

              {/* Fanned Card 2 (Featured VIP Suite) */}
              <div className="bg-surface-container-lowest rounded-3xl p-4 shadow-xl border-2 border-primary/20 lg:-translate-y-3 relative z-30 hover:scale-[1.02] transition-transform duration-300">
                <span className="absolute top-6 right-6 px-3 py-1 rounded-full bg-primary text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">Unggulan</span>
                <img src={IMAGES.facilitySuite} alt="VIP Suite Private Atelier" className="w-full h-56 object-cover rounded-2xl mb-4" />
                <h3 className="font-serif text-lg font-bold text-on-surface">VIP Suite</h3>
                <p className="text-xs text-on-surface-variant mt-1">Ilustrasi konsep ruang perawatan.</p>
              </div>

              {/* Fanned Card 3 */}
              <div className="bg-surface-container-lowest rounded-3xl p-4 shadow-md border border-outline-variant/20 lg:rotate-3 relative z-20 hover:rotate-0 transition-transform duration-300">
                <img src={IMAGES.facilityIngredients} alt="Ilustrasi produk perawatan" className="w-full h-52 object-cover rounded-2xl mb-4" />
                <h3 className="font-serif text-lg font-bold text-on-surface">Produk Perawatan</h3>
                <p className="text-xs text-on-surface-variant mt-1">Informasi produk aktual menunggu konfirmasi salon.</p>
              </div>

              {/* Fanned Card 4 */}
              <div className="bg-surface-container-lowest rounded-3xl p-4 shadow-md border border-outline-variant/20 lg:rotate-6 relative z-10 hover:rotate-0 transition-transform duration-300">
                <img src={IMAGES.facilityBooking} alt="Ilustrasi sistem manajemen" className="w-full h-52 object-cover rounded-2xl mb-4" />
                <h3 className="font-serif text-lg font-bold text-on-surface">Manajemen Pelanggan</h3>
                <p className="text-xs text-on-surface-variant mt-1">Portal internal untuk riwayat pelanggan dan strategi promosi.</p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left Support Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-primary-container to-primary text-white rounded-3xl p-8 shadow-xl">
              <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider mb-4">Pusat Bantuan Tamu</span>
              <h2 className="font-serif text-3xl font-bold leading-snug mb-3">Butuh Panduan Khusus?</h2>
              <p className="text-sm text-white/85 leading-relaxed mb-8">Tim Concierge ORLIN Salon Banjarnegara siap membantu konsultasi jenis perawatan rambut, kondisi kulit, hingga penjadwalan khusus acara pengantin.</p>

              <div className="space-y-3">
                <div className="w-full flex items-center justify-between px-5 py-3.5 rounded-2xl bg-white text-primary font-bold text-sm">
                  <span className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-lg">chat</span>
                    <span>Kontak WhatsApp belum diverifikasi</span>
                  </span>
                </div>
                <div className="w-full flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-white/15 border border-white/25 text-white font-semibold text-sm">
                  <span className="material-symbols-outlined text-lg">call</span>
                  <span>Nomor telepon belum tersedia</span>
                </div>
              </div>
            </div>

            {/* Right FAQ Accordion */}
            <div className="lg:col-span-7 space-y-4">
              <div className="mb-4">
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-primary mb-1">INFORMASI UMUM</div>
                <h2 className="font-serif text-3xl font-bold text-on-surface">Pertanyaan yang Sering Diajukan (FAQ)</h2>
              </div>

              {LANDING_FAQS.map((faq) => {
                const isOpen = openFaq === faq.num;
                return (
                  <div key={faq.num} className={`rounded-2xl border transition-all ${isOpen ? "bg-surface-container-lowest border-primary/40 shadow-md" : "bg-surface-container-lowest/70 border-outline-variant/25"}`}>
                    <button type="button" onClick={() => setOpenFaq(isOpen ? "" : faq.num)} aria-expanded={isOpen} className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer">
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold text-primary bg-primary-fixed px-2.5 py-1 rounded-lg">{faq.num}</span>
                        <span className="font-semibold text-on-surface text-sm sm:text-base">{faq.question}</span>
                      </div>
                      <span className={`material-symbols-outlined text-primary transition-transform ${isOpen ? "rotate-180" : ""}`}>expand_more</span>
                    </button>

                    {isOpen && (
                      <div className="px-6 pb-6 pt-1 text-sm text-on-surface-variant space-y-3 border-t border-outline-variant/15">
                        {faq.badges && (
                          <div className="flex flex-wrap gap-2 pt-2">
                            {faq.badges.map((b) => (
                              <span key={b.label} className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${b.style}`}>
                                {b.label}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="leading-relaxed pt-1">{faq.answer}</p>
                        {faq.checklist && (
                          <ul className="space-y-1.5 pt-1">
                            {faq.checklist.map((item) => (
                              <li key={item} className="flex items-center gap-2 text-xs text-on-surface">
                                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {faq.pill && <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${faq.pillClass}`}>{faq.pill}</span>}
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
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-secondary-container">JADWALKAN KUNJUNGAN ANDA</div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold">Siap Tampil Memukau Bersama ORLIN Salon?</h2>
              <p className="text-sm text-cream/75 max-w-xl">Masuk ke portal internal untuk mengelola CRM dan segmentasi pelanggan.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => onNavigate("login")} className="px-6 py-3.5 rounded-full bg-terracotta text-white font-semibold text-sm hover:bg-terracotta-light transition-colors cursor-pointer">
                Masuk Staff Portal
              </button>
              <a href="#paket-dan-harga" className="px-6 py-3.5 rounded-full border border-cream/30 text-cream font-semibold text-sm hover:bg-white/10 transition-colors">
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
            <div className="font-serif text-xl font-bold tracking-wider text-on-surface">ORLINA ATELIER</div>
            <p className="text-xs text-on-surface-variant mt-1">Banjarnegara · Informasi alamat lengkap dan kontak menunggu verifikasi.</p>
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
            <button type="button" onClick={() => onNavigate("login")} className="text-primary font-semibold hover:underline cursor-pointer">
              Staff Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
