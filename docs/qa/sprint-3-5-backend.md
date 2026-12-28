# Hasil Pengujian Backend Sprint 3–5

## Cakupan otomatis

Suite backend memuat skenario existing US-00–US-12, termasuk auth/RBAC,
penjadwalan, isolasi mahasiswa–dosen, verifikasi catatan, audit, dan aturan
US-06. `backend/test/sprint3-5.test.ts` menambahkan pemeriksaan untuk:

- Penolakan ekstensi, MIME type, dan signature file yang tidak cocok.
- Batas ukuran upload dan MIME/signature PDF serta DOCX.
- Multipart PDF upload, nomor versi berurutan, audit, dan penolakan akses
  dokumen lintas mahasiswa.
- Pembersihan berkas penyimpanan saat transaksi database gagal.
- Thread komentar dokumen dengan pemeriksaan akses relasi bimbingan.
- Transisi revisi, kepemilikan, audit, dan riwayat status.
- Agregasi checkpoint/timeline dari sesi terverifikasi, dokumen, revisi, dan
  target.
- Struktur PDF logbook.

## Hasil eksekusi

- `npm run typecheck`: lulus.
- `npm test`: 148 tes lulus, 0 gagal.
- `npm run build`: lulus.
- `npx prisma validate`: schema valid.
- Migrasi belum diterapkan ke database live; suite memakai mock Prisma dan tidak
  membuktikan koneksi PostgreSQL/Supabase atau deployment migrasi.
- UAT dosen/mahasiswa belum dijalankan; ini tetap membutuhkan partisipasi QA
  dan pemilik produk.
