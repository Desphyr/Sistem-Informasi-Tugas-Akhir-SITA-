# Panduan Demo Sprint 2

## Menjalankan aplikasi

Jalankan backend:

```powershell
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Jalankan frontend pada terminal lain:

```powershell
cd frontend
npm ci
npm run dev
```

Default backend: `http://localhost:3000`. Default frontend: `http://localhost:5173`.

## Konfigurasi minimal

Backend membutuhkan `DATABASE_URL`, `DIRECT_URL`, dan konfigurasi JWT pada environment backend. Frontend dapat menggunakan konfigurasi API bawaan atau mengatur `VITE_API_BASE_URL` pada environment frontend.

## Akun demo

Data seed menyediakan satu admin, tiga dosen, lima mahasiswa, dan lima relasi pembimbing. Untuk demo, gunakan akun berdasarkan peran dan identitas data seed. Kredensial demo dikelola oleh data seed; jangan menulis password atau secret pada dokumen ini.

Contoh email tersedia pada `backend/prisma/seed.ts`.

## Urutan demo mahasiswa

1. Login sebagai mahasiswa.
2. Buka beranda untuk melihat dosen pembimbing.
3. Buka menu Jadwal & target.
4. Pilih ketersediaan dosen atau masukkan waktu alternatif.
5. Catat rencana bimbingan.
6. Ubah waktu jika diperlukan.
7. Periksa target dan pengingat aktif.

## Urutan demo dosen

1. Login sebagai dosen pembimbing.
2. Buka daftar mahasiswa binaan.
3. Buka menu Jadwal & target.
4. Tambahkan rentang ketersediaan.
5. Periksa jadwal mahasiswa.
6. Perbarui jadwal yang perlu diselaraskan.
7. Tambahkan atau perbarui target dan tandai selesai.

## Troubleshooting

- Jika login gagal, pastikan backend aktif dan database seed telah dijalankan.
- Jika daftar ketersediaan kosong, tambahkan slot sebagai dosen terlebih dahulu.
- Jika jadwal berbenturan, pilih waktu yang tidak tumpang tindih.
- Jika frontend tidak terhubung, cek `VITE_API_BASE_URL` dan origin Vite/backend.
- Jangan menyimpan password atau token pada source control.
