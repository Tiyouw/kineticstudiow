"use client";
/* eslint-disable @next/next/no-img-element */
/** Panduan: how Fatwa edits the site in this admin (rewritten from the old Studio guide). */
const SECTIONS: { title: string; steps: string[] }[] = [
  {
    title: "Cara kerja: simpan, lalu Terbitkan",
    steps: [
      "Setiap perubahan (tambah, ubah, sembunyikan, urutkan) tersimpan sebagai draft dulu. Website belum berubah.",
      "Tombol Terbitkan di atas menayangkan semua perubahan sekaligus. Website ikut berubah dalam beberapa detik.",
      "Mau lihat dulu? Lainnya → Pratinjau website: situs dengan perubahan yang belum terbit, hanya untukmu.",
      "Salah ubah? Di daftar Belum terbit (panel kanan di komputer, tombol Lihat di HP), tekan Buang.",
    ],
  },
  {
    title: "Tambah ilustrasi premade (Shop)",
    steps: [
      "Buka Shop, tekan + (di komputer: Tambah).",
      "Pilih foto dari galeri. Aslinya disimpan; website memakai versi kecil (WebP) otomatis.",
      "Isi Nama, cek Nomor (terisi otomatis), pilih Premade atau Limited.",
      "Isi Deskripsi (English dan Indonesia). Jangan tulis harga: website ini etalase, pembeli bertanya lewat WhatsApp atau email.",
      "Titik fokus: tekan Titik fokus lalu tap bagian terpenting di foto. Kartu toko dipotong mengikuti titik itu.",
      "Simpan draft, lalu Terbitkan. Ilustrasi baru otomatis dapat draft promo Threads di Agenda.",
    ],
  },
  {
    title: "Sembunyikan, urutkan, terjual",
    steps: [
      "Switch di tiap baris = Tampil di website. Matikan untuk menyembunyikan tanpa menghapus.",
      "Urutan daftar = urutan di website. Di HP pakai panah naik/turun; di komputer seret barisnya.",
      "Terjual: buka itemnya, nyalakan Sudah terjual. Di situs muncul cap SOLD.",
    ],
  },
  {
    title: "Work (karya klien)",
    steps: [
      "Work = proyek custom/pesanan; Shop = ilustrasi premade dan limited.",
      "Karya yang diambil dari Instagram bertanda Belum dicek: buka, cek judul, kategori, dan teksnya, lalu nyalakan Sudah dicek. Yang belum dicek tidak tampil di website.",
    ],
  },
  {
    title: "Klien",
    steps: [
      "Di tab Klien, kartu Cek klien menampilkan klien dari Instagram satu per satu: Ya, tampilkan / Ubah nama atau tambah logo / Bukan klien.",
      "Hanya klien yang sudah dicek yang tampil di strip Worked with. Logo opsional: tanpa logo, nama ditulis dengan salah satu dari enam gaya.",
    ],
  },
  {
    title: "Journal, Agenda, dan Threads",
    steps: [
      "Lainnya → Journal & Agenda. Tambah mencatat ide atau tulisan baru; Daftar, Kanban, dan Kalender menampilkan semuanya.",
      "Tulisan Journal: Judul (English wajib), Foto sampul, Isi (tebal, miring, link, subjudul, daftar). Versi Indonesia boleh kosong.",
      "Post Threads saja: caption, foto, dan link opsional, tanpa halaman di situs.",
      "Kirim ke Threads: centang akunnya. Saat terbit, post terkirim otomatis (sekali per akun). Status Threads menunjukkan link dan angkanya.",
      "Menjadwalkan: isi Tanggal terbit dengan tanggal nanti, lalu Jadwalkan. Atur slot untuk jadwal rutin; Antre ke slot berikutnya mengisi slot kosong terdekat.",
      "Typo setelah terkirim? Post Threads tidak bisa diedit: perbaiki, Terbitkan, lalu Kirim ulang. Post lama dihapus dan diganti.",
      "Akun Threads disambungkan di Lainnya → Akun Threads (bisa lebih dari satu akun).",
    ],
  },
  {
    title: "Teks halaman, kontak, statistik",
    steps: [
      "Lainnya → Teks halaman: semua tulisan di website, English dan Indonesia. Kolom kosong memakai teks bawaan.",
      "Kata di dalam {kurung kurawal}, seperti {name} atau {no}, jangan diubah: itu diisi otomatis.",
      "Kontak: nomor WhatsApp (format 628..., tidak pernah ditulis di website), email, dan template pesan.",
      "Lainnya → Statistik: klik WhatsApp/email, ilustrasi yang paling diminati, pengunjung, dan angka Threads. Pilih 7, 30, atau 90 hari.",
    ],
  },
];

export function GuideView() {
  return (
    <>
      <div className="secthead"><div><h2 className="disp">Panduan</h2><span className="muted">Cara pakai admin ini</span></div></div>
      <p><a href="https://www.kineticstudiow.com" target="_blank" rel="noopener">Buka website</a></p>
      {SECTIONS.map((s, i) => (
        <section key={s.title} className="rev">
          <h3 className="disp" style={{ fontSize: 20, margin: "0 0 8px" }}>{i + 1}. {s.title}</h3>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{s.steps.map((t) => <li key={t}>{t}</li>)}</ol>
        </section>
      ))}
      <p className="muted small">Foto: JPG, PNG, WebP atau HEIC langsung dari HP, sampai 40 MB. Ukuran ideal 1600–2000 px di sisi terpanjang.</p>
    </>
  );
}
