import type { Locale } from "@/lib/i18n";

const shop = {
  en: {
    metaTitle: "Shop: premade illustrations",
    metaDesc: "Premade retro cartoon illustrations by Kinetic Studiow. Each one is sold only once, so your brand gets a character no one else has.",
    pageName: "Shop",
    place: "Jember, East Java",
    eyebrow: "Box office",
    title: ["Premade", "illustrations"],
    lede: "Each illustration is sold once: when it finds its brand, it leaves the shop.",
    howEyebrow: "How it works",
    flow: [
      { title: "Pick an illustration", desc: "Browse the tickets below and choose the character that fits your brand." },
      { title: "Ask on WhatsApp or email", desc: "Open an illustration and tap Ask via WhatsApp or Email. The message is written for you." },
      { title: "Get the files and the rights", desc: "Once the deal is agreed in the chat, you receive the files and the rights. The illustration leaves the shop." },
    ],
    shelfTitle: "On the shelf",
    filterAria: "Filter illustrations",
    filters: { all: "All", available: "Available", sold: "Sold" },
    countAll: "Showing all {n} illustrations",
    countAvailable: "Showing {n} available {m}",
    countSold: "Showing {n} sold {m}",
    one: "illustration",
    many: "illustrations",
    licenceTitle: "Licence",
    licence: "Buying a premade illustration gives your brand the right to use it on signage, packaging, social media and merch. Nobody else gets the same character.",
    licencePh: "",
    ctaTitle: "None of these feel like yours?",
    ctaSub: "Get a character drawn for your brand from scratch. It starts with one chat.",
  },
  id: {
    metaTitle: "Toko: ilustrasi premade siap pakai",
    metaDesc: "Ilustrasi kartun retro premade yang siap dibeli. Tiap ilustrasi cuma dijual sekali, jadi brand-mu punya karakter yang tidak dimiliki orang lain.",
    pageName: "Toko",
    place: "Jember, Jawa Timur",
    eyebrow: "Loket",
    title: ["Ilustrasi", "premade"],
    lede: "Tiap ilustrasi cuma dijual sekali: begitu ketemu brand-nya, dia keluar dari toko.",
    howEyebrow: "Cara belinya",
    flow: [
      { title: "Pilih ilustrasi", desc: "Lihat-lihat tiket di bawah, lalu pilih karakter yang paling cocok sama brand kamu." },
      { title: "Tanya lewat WhatsApp atau email", desc: "Buka ilustrasinya, lalu tap Tanya via WhatsApp atau Email. Pesannya sudah disiapkan." },
      { title: "Terima file dan haknya", desc: "Setelah sepakat di chat, kamu terima file beserta hak pakainya. Ilustrasinya keluar dari toko." },
    ],
    shelfTitle: "Di etalase",
    filterAria: "Saring ilustrasi",
    filters: { all: "Semua", available: "Tersedia", sold: "Terjual" },
    countAll: "Menampilkan semua {n} ilustrasi",
    countAvailable: "Menampilkan {n} ilustrasi tersedia",
    countSold: "Menampilkan {n} ilustrasi terjual",
    one: "ilustrasi",
    many: "ilustrasi",
    licenceTitle: "Lisensi",
    licence: "Dengan membeli ilustrasi premade, brand kamu berhak memakainya untuk signage, kemasan, media sosial, dan merch. Nggak ada brand lain yang dapat karakter yang sama.",
    licencePh: "",
    ctaTitle: "Belum ada yang cocok?",
    ctaSub: "Bikin karakter khusus untuk brand kamu dari nol. Mulainya cukup dari satu chat.",
  },
};

export type ShopDict = (typeof shop)["en"];
export const getShop = (l: Locale): ShopDict => shop[l];

export default shop;
