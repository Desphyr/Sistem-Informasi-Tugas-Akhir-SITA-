# Evaluasi Sprint 1

## 1. Metode evaluasi

Dokumen ini memisahkan fakta terverifikasi dari GitHub (`Issues`, `Pull Requests`, `GitHub Actions`, `GitHub Project #1`) dan kondisi aktual kode di repository per **7 Desember 2026**.

## 2. Fakta aktual

### Sprint Goal & Milestone

- **Epic Utama:** `[EPIC A] Fondasi, Autentikasi & Keamanan (#14)` & `[EPIC B] Master Pengguna & Penetapan Bimbingan (#17)`
- **Milestone:** `Sprint 1: Akses & Data Master`
- **Iteration 1 (GitHub Project):** `2026-11-17` s.d. `2026-11-30` (14 hari)
- **Iteration 2 (GitHub Project):** `2026-12-01` s.d. `2026-12-14` (14 hari, periode integrasi Frontend, DevOps, QA, dan penyelesaian US-06)

### Sprint Backlog & Status Aktual

| User Story | Issue | Estimasi | Status saat Batas Iteration 1 (30 Nov) | Status Pasca-Integrasi (7 Des 2026) |
|---|---|---:|---|---|
| US-00 s.d. US-03 | #15, #1, #2, #13 | 16 SP | Done (Backend merged PR #26–#29) | Backend Done; Frontend PR #32 & CI PR #33 `OPEN`; QA Bugfix diterapkan lokal |
| US-04 | [#3](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/3) | 5 SP | Done (Backend merged PR #30) | Backend Done; Frontend UI PR #32; QA Bugfix (nonaktif token & UUID) diterapkan lokal |
| US-05 | [#4](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/4) | 3 SP | Done (Backend merged PR #31) | Backend Done; Frontend UI PR #32; QA BUG-02 (503 vs 200) diperbaiki lokal |
| US-06 | [#22](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/22) | 3 SP | Belum dikerjakan (Carry-over) | **Implemented lengkap (Backend + Frontend + Tests)** di branch `feat/us-06-and-sprint1-fixes`; perlu PR/merge ke `backend` |

## 3. Capaian Teknis Terverifikasi

1. **Fondasi & Keamanan (Epic A — US-00 s.d. US-03):**
   - Setup monorepo (`backend/`, `frontend/`, `docker-compose.yml`, Prisma PostgreSQL + 5 migrasi).
   - Autentikasi bcrypt + JWT, kini mendukung login via **Email maupun NIM/NIP** serta **pencabutan token saat logout**.
   - RBAC server-side (`ADMIN`, `SUPERVISOR`, `STUDENT`) dan isolasi data multi-peran (`NFR-01`).
   - Audit log append-only (`change_logs`) dengan format perubahan seragam `{ field, oldValue, newValue }`.
2. **Master Pengguna & Penetapan Bimbingan (Epic B — US-04 s.d. US-06):**
   - Manajemen akun pengguna lengkap dengan validasi duplikasi email/NIM/NIP, soft delete, dan proteksi token nonaktif.
   - Penetapan dosen pembimbing & judul awal berstatus `PROVISIONAL` dengan pencegahan penetapan ganda.
   - **US-06 (`FR-16`):** Pengaturan parameter minimal bimbingan wajib (`minVerifiedSessions`, `requireLogbookNotes`), validasi otomatis kuota & kelengkapan logbook, serta indikator status kelayakan administrasi di dashboard Mahasiswa, Dosen, dan Admin.
3. **Frontend & DevOps (PR #32 & PR #33):**
   - SPA React + Vite + TypeScript mencakup seluruh alur US-00 s.d. US-06.
   - GitHub Actions CI workflow (`.github/workflows/ci.yml`), konfigurasi CORS & guard `JWT_SECRET` production, serta `frontend/vercel.json`.

## 4. Hasil Pengujian & Perbaikan Bug QA

- **Backend Automated Tests (`npm test`):** **104 tests, 33 suites, 104 PASS, 0 FAIL**.
- **Backend Typecheck & Build:** `tsc --noEmit` dan `tsc` lulus tanpa error.
- **Frontend Production Build:** `tsc -b && vite build` lulus dalam ~1 detik.
- **Perbaikan Bug Laporan QA (`bayuence`):**
  1. `BUG-02` (`SupervisionController`): Endpoint portal kini mengembalikan `503 Service Unavailable` saat DB gagal, bukan `200 OK` kosong.
  2. Validasi UUID `:id` & query param audit log: Mengembalikan `400 Bad Request` untuk ID tidak valid, bukan `500`.
  3. Token revocation pada `POST /auth/logout` dan penolakan token akun yang baru dinonaktifkan (`isActive=false`).
  4. Dukungan login menggunakan **NIM/NIP** selain email (`POST /auth/login` & UI `LoginPage`).
  5. Penyeragaman format payload `changes` pada `AuditService` (`{ field, oldValue, newValue }`).

## 5. Hambatan & Catatan Terbuka

1. **Database PostgreSQL Lokal untuk E2E:** Pada mesin Windows saat ini tidak terpasang `docker` maupun `psql`, sehingga pengujian E2E langsung dengan database nyata perlu dijalankan menggunakan instance Docker/PostgreSQL/Supabase aktif.
2. **Merge PR Pending di GitHub:** PR #32, PR #33, dan branch integrasi `feat/us-06-and-sprint1-fixes` perlu direview & di-merge secara terkoordinasi ke branch `backend`.
3. **Sinkronisasi Board:** Pastikan Issue #22 (US-06) tetap berstatus `Done` hanya setelah kode `feat/us-06-and-sprint1-fixes` masuk ke branch `backend`.

## 6. Lessons Learned

1. Jangan menutup Issue di GitHub Project (`Done`) sebelum Pull Request kodenya benar-benar di-merge dan diverifikasi.
2. Koordinasikan overlap antar-PR (PR #32 sudah tercakup dalam PR #33) agar reviewer tidak bingung menentukan target merge.
3. Jalankan integrasi E2E dengan database aktif sebelum demo dosen untuk memastikan nol kendala runtime.
