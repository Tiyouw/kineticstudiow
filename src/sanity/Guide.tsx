"use client";
/** The "Panduan" pane at the top of the Studio: how Fatwa edits the site. */
import { Badge, Box, Card, Container, Flex, Heading, Stack, Text } from "@sanity/ui";

const SITE = "https://www.kineticstudiow.com";

const SECTIONS: { title: string; steps: string[] }[] = [
  {
    title: "Tambah ilustrasi premade baru",
    steps: [
      "Buka Produk (ilustrasi premade), lalu klik tombol + (Create) di kanan atas.",
      "Isi Nomor (tiga digit, misalnya 020) dan Nama (huruf kapital, misalnya KOPI KAKEK).",
      "Di Alamat halaman, klik Generate supaya link-nya dibuat otomatis.",
      "Isi Deskripsi (Indonesia dan English). Jangan tulis harga: website ini etalase, pembeli bertanya lewat WhatsApp atau email.",
      "Upload Gambar utama, lalu tambahkan Galeri kalau ada.",
      "Tampil di website: biarkan menyala. Matikan kalau produk ini mau disembunyikan dari toko tanpa dihapus.",
      "Klik Publish di kanan bawah.",
    ],
  },
  {
    title: "Tandai maskot terjual",
    steps: ["Buka maskotnya, nyalakan Sudah terjual, lalu Publish.", "Di situs muncul cap TERJUAL, dan tombol order otomatis diganti."],
  },
  {
    title: "Ganti atau tambah foto karya",
    steps: [
      "Buka Karya. Untuk karya baru, klik +; untuk yang lama, pilih karyanya.",
      "Isi Judul, Kategori, dan Deskripsi dalam dua bahasa. Judul yang jelas (misalnya \"Maskot ayam untuk Warung Geprek\") bagus untuk Google.",
      "Ganti Gambar utama atau tambah Galeri, lalu nyalakan Karya asli supaya label placeholder hilang.",
      "Urutan menentukan posisi: 01 tampil paling depan.",
    ],
  },
  {
    title: "Testimoni dan logo klien",
    steps: [
      "Testimoni: isi Kutipan dan Nama dan keterangan, lalu matikan Masih placeholder.",
      "Logo klien: kalau kamu upload Logo, gambar logo asli menggantikan tulisan nama di strip klien.",
      "Logo klien yang bertanda BELUM DIKONFIRMASI diambil dari post Instagram Kinetic (link post-nya ada di dokumen). Kalau benar klien: matikan tanda itu lalu Publish. Kalau bukan: hapus. Yang belum di-Publish tidak tampil di website.",
    ],
  },
  {
    title: "Tulis di Journal",
    steps: [
      "Buka Journal, klik + di atas daftar.",
      "Isi Judul (English wajib, Indonesia boleh kosong), klik Generate di Alamat halaman, lalu pilih Foto sampul.",
      "Tulis Isi tulisan. Bisa tebal, miring, dan link. Versi Indonesia boleh kosong, nanti memakai versi English.",
      "Opsional: pilih maskot atau karya di Terkait dengan, supaya kartunya muncul di bawah tulisan.",
      "Setelah Publish, buka kolom Bagikan: tombol Post ke X, Threads, LinkedIn, Facebook, WhatsApp, dan Pinterest membuka kotak posting dengan caption dan link sudah terisi. Tinggal tambahkan foto (tombol Unduh foto sampul) lalu kirim. Untuk Instagram dan TikTok, pakai caption siap tempel di bawahnya (TikTok: unduh foto sampul, klik Buka upload TikTok, pilih mode foto).",
      "Journal bisa dipakai sebagai blog website saja, termasuk menyimpan draf: tanpa mencentang akun apa pun, tidak ada yang dikirim ke media sosial.",
      "Mau otomatis ke Threads? Isi Caption media sosial, lalu centang akun mana saja di Kirim ke Threads (opsional: Teruskan ke Instagram Story). Begitu di-Publish, tulisan terkirim ke tiap akun dalam satu sampai dua menit, dan Status Threads menunjukkan link serta angka views/likes per akun.",
      "Akun Threads disambungkan di menu Threads. Bisa lebih dari satu akun (misalnya akun Kinetic dan akun pribadi), dan tiap akun bisa diputus kapan saja dengan tombol Putuskan.",
      "Klik Publish. Halaman Journal muncul di footer situs begitu ada tulisan pertama.",
      "Menjadwalkan: isi Tanggal terbit dengan tanggal dan jam nanti, lalu Publish. Tulisan tersembunyi sampai waktunya, lalu tampil di situs dan terkirim ke Threads dalam sekitar 15 menit setelahnya.",
      "Menu Agenda (paling atas, di HP lewat ☰) punya tiga tampilan: Daftar (14 hari ke depan, cocok di HP), Kalender, dan Kanban (Ide → Draf → Siap → Terjadwal → Terbit).",
      "Di Agenda, tombol Tambah mencatat ide atau tulisan baru tanpa membuka form. Tombol ⋯ di tiap kartu: pindah tahap, Jadwalkan, Antrikan ke slot kosong, atau Terbitkan sekarang. Di komputer, kartu juga bisa digeser.",
      "Post Threads saja: di Jenis pilih Post Threads saja (atau di Agenda → Tambah). Isinya caption, foto, dan link opsional, tanpa halaman di situs. Bisa dijadwalkan seperti tulisan biasa.",
      "Promo otomatis: setiap ilustrasi premade baru di-Publish, Agenda menyiapkan post promo di kolom Siap (foto, nama, link toko). Akun Threads Kinetic sudah tercentang. Cek caption-nya, lalu Antrikan atau Jadwalkan. Kalau maskotnya keburu terjual, promo yang belum terkirim dibatalkan otomatis.",
      "Atur slot (ikon jam di Agenda): jadwal rutin, misalnya Selasa dan Jumat 09.00. Slot kosong tampil putus-putus, dan Antrikan otomatis mengisi slot kosong berikutnya.",
      "Typo setelah terkirim ke Threads? Post Threads tidak bisa diedit: perbaiki tulisannya, Publish, lalu klik Kirim ulang di Status Threads. Post lama dihapus dan diganti yang baru.",
    ],
  },
  {
    title: "Edit teks halaman",
    steps: [
      "Buka Teks halaman, lalu pilih halamannya (Beranda, Toko, Tentang, dan lainnya).",
      "Tiap teks punya kolom Indonesia dan English. Kolom yang dikosongkan memakai teks bawaan.",
      "Kata di dalam {kurung kurawal}, seperti {name} atau {no}, jangan diubah atau dihapus: itu diisi otomatis.",
    ],
  },
  {
    title: "Nomor WhatsApp dan template chat",
    steps: [
      "Buka WhatsApp & kontak.",
      "Nomor ditulis dengan format internasional, tanpa + dan spasi: 6285156487036.",
      "Template chat adalah pesan yang otomatis terisi saat pengunjung menekan tombol WhatsApp. Kata dalam {kurung kurawal} juga jangan diubah.",
    ],
  },
];

const TIPS = [
  "Menu Statistik (paling atas, di HP lewat ☰): berapa orang membuka situs, dari negara mana, halaman apa yang paling dilihat, berapa kali tombol WhatsApp/email ditekan (dan maskot mana yang paling diminati), serta angka Threads. Pilih 7, 30, atau 90 hari.",
  "Selalu klik Publish. Selama masih draft, perubahan belum tampil di situs.",
  "Setelah Publish, situs ikut berubah dalam beberapa detik. Kalau belum, refresh halamannya.",
  "Mau lihat hasilnya sebelum Publish? Di setiap dokumen ada tab Pratinjau di sebelah Edit. Biar berdampingan: klik ⋯ di kanan atas dokumen → Split pane right, lalu pilih Pratinjau di panel kanan. Perubahan yang belum di-Publish ikut tampil, pengunjung tetap melihat versi lama sampai kamu klik Publish.",
  "Cara lain: menu Pratinjau paling atas membuka situsnya dulu. Klik halaman mana pun di situ, form-nya muncul di sebelah.",
  "Foto: pakai PNG (bisa transparan) atau JPG. Bentuk persegi paling rapi di kartu toko.",
  "Tidak perlu ubah ke WebP sendiri: situs otomatis mengubah foto ke format ringan (WebP/AVIF) dan mengecilkannya untuk pengunjung.",
  "Ukuran ideal 1600–2000 px di sisi terpanjang, maksimal sekitar 10 MB per foto. Foto mentah yang jauh lebih besar tetap bisa, hanya unggahnya lebih lama.",
];

export default function Guide() {
  return (
    <Box padding={4} style={{ overflowY: "auto", height: "100%" }}>
      <Container width={1}>
        <Stack space={5}>
          <Stack space={3}>
            <Heading as="h1" size={3}>Panduan edit website</Heading>
            <Text muted size={2}>
              Semua isi website Kinetic diatur dari sini. Pilih menu di kiri, ubah isinya, lalu klik Publish.
            </Text>
            <Text size={2}>
              <a href={SITE} target="_blank" rel="noopener noreferrer">Buka website ↗</a>
            </Text>
          </Stack>

          {SECTIONS.map((s, i) => (
            <Card key={s.title} padding={4} radius={3} shadow={1} tone="default">
              <Stack space={4}>
                <Flex align="center" gap={3}>
                  <Badge tone="primary" fontSize={1}>{i + 1}</Badge>
                  <Heading as="h2" size={1}>{s.title}</Heading>
                </Flex>
                <Stack space={3} as="ol" style={{ margin: 0, paddingLeft: 20 }}>
                  {s.steps.map((step) => (
                    <Text as="li" key={step} size={1} style={{ lineHeight: 1.6 }}>{step}</Text>
                  ))}
                </Stack>
              </Stack>
            </Card>
          ))}

          <Card padding={4} radius={3} tone="caution" border>
            <Stack space={4}>
              <Heading as="h2" size={1}>Tips</Heading>
              <Stack space={3} as="ul" style={{ margin: 0, paddingLeft: 20 }}>
                {TIPS.map((t) => (
                  <Text as="li" key={t} size={1} style={{ lineHeight: 1.6 }}>{t}</Text>
                ))}
              </Stack>
            </Stack>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
