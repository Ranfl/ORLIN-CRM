// Existing illustrative photos, not verified photos of ORLIN facilities.
export const IMAGES = {
  landingHero:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuADC7JaaW-lGpc4lnlzYBhQZTfvNWNBaM-kRCrT9yfl2ZtfDFF1K-ZIJllKmcaPHoAIGvMwuryvd4BfilL3l9cE6VDIfiNIfKbrPsyAHLsnR0AVivdGbh-jF5nSl5jksNvuq0kQExsRqquVOL9ZMI2ezqL-aVX1Uo3C-IymZqMVFbTJs2uS5pF-FZzrdpONAy0NOm6QtVfpdFq_MJoeXNywUfvMlTu5e4g2Z4Nv2p0",
  facilityTherapist:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuAEkGi76W1Ldfy7sH3IfRMBIHSsabZKilWts5djNBvjzPNnwXRgv_fhq6qqmJTCCyMBpneW5LiwSEXVJMxgdz0itnJFetulOsesHIzI2SX7YmYdXwd-tfjzLHgaV6OO4Aa2WIzq3-7iT89Wcv65ayM8DjQi8iaWOR3RbIcR7cqWMc6Zv_EqgfvqHpyVtbwK6U_Aoh5k77tEhO4TL1hacpyfdVHv1vKeKpwUEncIqgo",
  facilitySuite:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCOQi8_v0nrdYOtEXihjsNmqt5E_5ZGkRpgLuPB8dCHV3lWtHzQmFtDmz07PntOj3xik53ohZAycWYpHfIHnm_NOzDasb-kblWc6riTm5E760XiPYSnKwCUoE7xtAA7z8kjmFIP_MJBCZsRwqZcEjmKZwXtKM4SW1e821XvUKs8R8cW5lPNG2cbd3VEUgstSLu9wdTgdGk3txGshXXL-PEv_7cF0lkPhZrpseUIC2Y",
  facilityIngredients:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuAsolc4UpRjOd38hCLWAyj7nv0hIccAlbaFeuyE5YdiP39HTrKqVNTRVxrT2Fc9kX0Lv8i6yAluFZBM0EDdjHn8OU5XHVc0w87ArXmIHCJqMdmE7Gh7hEgZn8wF7fmbXlDLAmE5l0tYkmriAbt__gkf4LAVITAr91-n_hH9V8wbhICiuYLh4uU3mmzrC30IZzr75xjoboQS0ZCB05650-QVfvSNT19Y7Ih-SDKAlWY",
  facilityBooking:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuDqgxIciEnzJzRoRMmA6-qt8G4ewY0c5fnfYnJr3vVPS3KdfReUe-u7CWSzlqxrZP5VBsgnF8fDeyfH-Fnp2s9sRmo4H1JrwhFygRSTFhHjpYb8BMvktx3lO9nJHO9i7Y_kh5ro4SzlfQh5L4Tr8co2zPp55y8cv6DqGuGHQNm2zU-a4loczyaHJDzAJE-ah-IjiDS0tj8AvJXjiq6BBpuP0g3PI2mSxjVxHmh-VZQ",
};

// Observed on the actual Google Maps profile during review in December 2026.
// Static snapshot: do not present as a live feed, and never invent review identities.
export const SALON = {
  name: "ORLIN Salon",
  address:
    "Jl. Letnan Karjono No. 76, Parakancanggah, Kec. Banjarnegara, Jawa Tengah 53412",
  phone: "0815-6653-476",
  phoneHref: "tel:+628156653476",
  mapsUrl: "https://maps.app.goo.gl/TzBVWyxWRm2EBdyE6",
  rating: 4.7,
  reviewCount: 93,
  verifiedLabel: "Desember 2026",
};

export const GOOGLE_REVIEWS = [
  {
    name: "Dhuma W. Kurnia",
    initials: "DK",
    stars: 5,
    summary:
      "Pengalaman smoothing disini, tempatnya nyaman ber AC, pelayanan ramah dan cepat, hasil memuaskan. Terimakasih kak.",
  },
  {
    name: "ika yuni astuti",
    initials: "IY",
    stars: 5,
    summary:
      "Tempat nyaman, owner dan karyawan ramah banget, suka banget hasil potongan dan pewarnaan rambutnya",
  },
  {
    name: "Effi Murhayati",
    initials: "EM",
    stars: 5,
    summary:
      "Udah terpercaya dari jaman dulu sih, hasil bondingnya selalu suka ga yg kaku dan ga merusak rambut bgt. Pelayanan ramah.",
  },
];

export const LANDING_FAQS = [
  {
    num: "01",
    question: "Bagaimana menghubungi ORLIN Salon?",
    answer:
      "Hubungi nomor telepon yang tercantum di website atau kunjungi profil Google Maps ORLIN Salon untuk informasi terbaru.",
  },
  {
    num: "02",
    question: "Apakah Daftar harga layanan di website ini up to date?",
    answer:
      "Daftar ini bersumber langsung dari harga master layanan aktif ORLIN. Konfirmasikan kebutuhan perawatan dan biaya akhir kepada salon.",
  },
  { num: "03", question: "Di mana lokasi salon?", answer: SALON.address },
  {
    num: "04",
    question: "Apakah bisa memesan jadwal melalui website ini?",
    answer:
      "Website menampilkan katalog dan informasi salon. Untuk menanyakan ketersediaan jadwal, hubungi salon langsung; pemesanan otomatis belum tersedia.",
  },
  {
    num: "05",
    question: "Di mana saya dapat membaca ulasan pelanggan?",
    answer:
      "Ulasan lengkap tersedia di profil Google Maps ORLIN Salon. Ringkasan pilihan ulasan ditampilkan di halaman ini.",
  },
];
