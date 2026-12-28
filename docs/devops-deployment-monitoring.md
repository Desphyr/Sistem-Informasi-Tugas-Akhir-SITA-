# Panduan Deployment, Environment, Migrasi, & Monitoring SITA

Dokumen ini menjadi acuan operasional DevOps untuk menjalankan, menguji, dan men-deploy monorepo SITA (`frontend/` dan `backend/`) secara aman pada environment **development**, **testing**, dan **production**.

---

## 1. Pemisahan Environment

| Environment | Frontend API Target | Backend Runtime | Database |
|---|---|---|---|
| **Development (Lokal)** | `VITE_API_BASE_URL=` (kosong, pakai Vite proxy ke `VITE_API_PROXY_TARGET=http://localhost:3000`) | `npm run dev` (`NODE_ENV=development`) | PostgreSQL Docker (`docker-compose.yml`) atau PostgreSQL lokal |
| **Testing / CI** | Build verifikasi (`npm run build`) | `npm test` (unit test + PostgreSQL 16 service container di GitHub Actions) | PostgreSQL 16 sementara di CI (`sita_test`) |
| **Production** | `VITE_API_BASE_URL=https://<domain-backend>` | `npm run build` lalu `npm run start` (`NODE_ENV=production`, user non-root via `backend/Dockerfile`) | Supabase PostgreSQL (pooler + direct URL) |

### Aturan Keamanan Secret
- Jangan pernah commit file `.env` atau `backend/.env` ke Git.
- Simpan seluruh credential production (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CORS_ORIGIN`) di pengaturan environment platform hosting atau **GitHub Secrets**.
- Pada `NODE_ENV=production`, backend menolak startup apabila `JWT_SECRET` masih memakai nilai default development.

---

## 2. Strategi Deployment Terpisah (Frontend & Backend)

### A. Frontend (Vercel)
Frontend adalah aplikasi React + Vite statis (`frontend/`).
- **Root Directory**: `frontend`
- **Build Command**: `npm run build` (`tsc -b && vite build`)
- **Output Directory**: `dist`
- **SPA Routing**: Ditangani oleh `frontend/vercel.json` (`/(.*) -> /index.html`).
- **Environment Variable**:
  - `VITE_API_BASE_URL`: URL lengkap backend production tanpa trailing slash (contoh: `https://api-sita.example.com`).

### B. Backend (Hosting Node.js Terpisah — Bukan Vercel)
Backend menggunakan server `node:http` long-running (`backend/src/index.ts`) dan Prisma ORM, sehingga di-host di layanan Node.js/Docker terpisah (mis. Railway, Render, Fly.io, atau VPS).
- **Build**: `npm ci && npm run db:generate && npm run build` (atau gunakan `backend/Dockerfile` multi-stage non-root).
- **Start**: `npm run start` (`node dist/src/index.js`)
- **Environment Variable Wajib**:
  - `NODE_ENV=production`
  - `PORT=3000` (atau sesuai port platform)
  - `DATABASE_URL`: Supabase Transaction/Session Pooler connection string
  - `DIRECT_URL`: Supabase Direct connection string (dipakai Prisma saat migrasi)
  - `JWT_SECRET`: String acak kuat (>= 32 karakter)
  - `JWT_EXPIRES_IN`: mis. `24h`
  - `CORS_ORIGIN`: URL domain frontend Vercel (contoh: `https://sita-uisi.vercel.app`)

---

## 3. Strategi Migrasi Database & Rencana Backup / Recovery

### Migrasi Konsisten
1. **Development**: gunakan `npm run db:migrate` (`prisma migrate dev`) saat mengubah `backend/prisma/schema.prisma`, lalu commit folder migrasi baru.
2. **CI**: GitHub Actions menguji seluruh migrasi melalui `npm run db:deploy` dan `npm run db:seed` terhadap PostgreSQL 16.
3. **Production / Staging**: jalankan **hanya** `npm run db:deploy` (`prisma migrate deploy`) sebelum atau saat deploy rilis baru.
4. **Larangan Production**: jangan pernah menjalankan `prisma migrate reset`, `prisma db push --force-reset`, atau migrasi destruktif tanpa persetujuan dan backup terverifikasi.

### Backup & Recovery Plan (Supabase / PostgreSQL)
- **Backup Otomatis**: aktifkan backup harian pada proyek Supabase.
- **Backup Pra-Migrasi**: sebelum menjalankan migrasi skema di production, ambil snapshot logis menggunakan `DIRECT_URL`:
  ```sh
  pg_dump "$DIRECT_URL" --format=custom --no-owner -f "backup_sita_$(date +%Y%m%d_%H%M%S).dump"
  ```
- **Prosedur Recovery**: jika migrasi production gagal atau merusak konsistensi data, hentikan traffic backend terlebih dahulu, pulihkan snapshot Supabase (Point-in-Time / Daily Backup) atau jalankan `pg_restore` dari dump terakhir ke database target, lalu verifikasi `GET /health`.

---

## 4. Monitoring, Logging, & Pemeriksaan Kegagalan Deployment

### Structured Error Logging
- Backend mencatat error tak terduga, kegagalan health check, dan startup melalui `backend/src/utils/logger.ts` dalam format JSON satu baris.
- Logger secara otomatis menyensor (`[REDACTED]`) field sensitif (`password`, `token`, `secret`, `authorization`, `jwt`, `database_url`, `direct_url`) serta Bearer token dan password pada string koneksi PostgreSQL.

### Checklist Pemeriksaan Jika Deployment Gagal
1. **Cek Endpoint Kesehatan Backend**: akses `GET https://<domain-backend>/health`.
   - `200 OK` (`database: "connected"`): server dan koneksi database sehat.
   - `503 Service Unavailable` (`database: "disconnected"`): periksa `DATABASE_URL`, SSL parameter Supabase, dan firewall/network.
2. **Cek Log Container / Hosting Backend**:
   - Jika gagal start dengan pesan `JWT_SECRET must be set to a strong secret in production`, pastikan env `JWT_SECRET` sudah diisi di hosting.
   - Jika error Prisma (`P1001` / `P2021`), pastikan `npm run db:deploy` sudah dijalankan menggunakan `DIRECT_URL`.
3. **Cek CORS & API URL Frontend**:
   - Jika browser menampilkan error CORS, pastikan `CORS_ORIGIN` di backend persis sama dengan origin Vercel (termasuk `https://`, tanpa trailing slash).
   - Jika frontend masih memanggil `localhost` atau `/api` ke domain Vercel, pastikan `VITE_API_BASE_URL` sudah diset dan frontend sudah di-redeploy.

---

## 5. Kebijakan File Storage & Keamanan Dokumen (Sprint 4 — US-14)

Untuk mendukung unggah draf tugas akhir berversi (`US-14`) tanpa menambah layanan storage baru di luar ekosistem proyek:

| Aspek | Development / QA Lokal | Production |
|---|---|---|
| **Lokasi Penyimpanan** | Direktori lokal backend (`STORAGE_LOCAL_DIR=./uploads`, di-ignore oleh `.gitignore`) | **Private Bucket** Supabase Storage (`SUPABASE_STORAGE_BUCKET=sita-drafts`) |
| **Jenis File Diizinkan** | `.pdf` (`application/pdf`) dan `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`) | Sama, divalidasi di backend (MIME type + ekstensi) |
| **Batas Ukuran File** | Maksimum **20 MB** (`UPLOAD_MAX_SIZE_MB=20`) | Maksimum **20 MB** |
| **Kebijakan Akses** | Tidak ada static file serving publik; unduhan wajib melalui endpoint backend yang dilindungi JWT + RBAC (`STUDENT` pemilik bimbingan & `SUPERVISOR` pembimbing terkait) | Bucket **tidak bersifat public**; akses hanya lewat backend menggunakan `SUPABASE_SERVICE_ROLE_KEY` (atau signed URL berumur pendek), tidak pernah mengekspos service key ke `frontend/` |
| **Retensi & Backup** | Data uji lokal dibersihkan berkala | Seluruh versi draf (`v1`, `v2`, dst.) disimpan permanen selama masa TA; backup mengikuti kebijakan snapshot/storage proyek Supabase |

---

## 6. Dukungan Environment Sprint 3–5 (QA & Stabilitas)

- **Sprint 3 (`US-11`, `US-12`, `US-13`)**: Pipeline CI memverifikasi seluruh migrasi Prisma + seed pada PostgreSQL 16 serta seluruh suite unit test backend sebelum merge ke `backend`.
- **Sprint 4 (`US-14`, `US-15`, `US-16`)**: Backend memakai `STORAGE_DRIVER=local` di dev/QA dan `supabase` (bucket privat) di production; tidak ada berkas upload uji yang ikut ter-commit karena `uploads/` dan `backend/uploads/` masuk `.gitignore`.
- **Sprint 5 (`US-17`, `US-18`)**: Pengujian E2E & UAT dijalankan pada environment staging terpisah dari database production dengan log JSON ter-redaksi (`backend/src/utils/logger.ts`).
