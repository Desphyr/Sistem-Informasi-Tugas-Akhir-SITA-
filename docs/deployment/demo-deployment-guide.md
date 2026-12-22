# Panduan Deployment Demo

## Environment backend

Backend membutuhkan environment berikut:

- `DATABASE_URL`: koneksi aplikasi PostgreSQL.
- `DIRECT_URL`: koneksi direct untuk migrasi dan tooling Prisma.
- konfigurasi JWT yang digunakan oleh backend.
- `PORT` bila platform deployment tidak menggunakan port default.

Jangan commit nilai secret pada source repository atau dokumen ini.

## Migration

```powershell
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
```

`db:deploy` hanya menerapkan migration yang belum dijalankan. Verifikasi migration baru dan lakukan backup database sebelum migrasi produksi.

## Frontend

Set `VITE_API_BASE_URL` ke origin backend yang dapat diakses browser. Jika frontend dan backend menggunakan origin yang sama melalui proxy, nilai dapat dikosongkan.

Build:

```powershell
cd frontend
npm ci
npm run build
```

Output produksi tersedia pada `frontend/dist`.

## Deployment yang sudah ada

Pertahankan platform dan konfigurasi deployment repository. Pastikan service frontend mengetahui URL backend melalui environment variable dan backend mengizinkan origin frontend pada CORS.

## Verifikasi

1. Jalankan health atau root route backend.
2. Login menggunakan akun seed pada frontend.
3. Buka halaman jadwal sebagai mahasiswa dan dosen.
4. Buat ketersediaan, catat jadwal, buat target, lalu tandai selesai.
5. Periksa log deployment dan database migration.
6. Pastikan tidak ada secret atau password pada environment log.
