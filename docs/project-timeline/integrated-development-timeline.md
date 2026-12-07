# Integrated Development Timeline SITA

Dokumen ini menyajikan timeline pengembangan terintegrasi Sistem Informasi Tugas Akhir (SITA) berdasarkan audit repository, GitHub Issues, Pull Requests, GitHub Actions CI, dan GitHub Project (`Project #1, View 2`) yang diperbarui per **7 Desember 2026**.

## Status sumber data

- **Repository:** [Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-)
- **GitHub Project:** [Project #1, view 2](https://github.com/users/Desphyr/projects/1/views/2)
- **Branch integrasi utama:** `backend`
- **Field Iteration pada GitHub Project:**
  - `Iteration 1` (Completed): `2026-11-17` s.d. `2026-11-30` (14 hari)
  - `Iteration 2` (Active): `2026-12-01` s.d. `2026-12-14` (14 hari)
  - `Iteration 3` (Planned): `2026-12-15` s.d. `2026-12-28` (14 hari)

---

## Timeline utama

```text
17 NOV 2026
Penetapan Backlog & Pembukaan Iteration 1 (17–30 Nov 2026)
|
v
23 NOV 2026
US-00  Setup repositori, Prisma schema, seed & Docker
|       PR #26 merged ke backend
v
24 NOV 2026
US-01  Login, JWT & password hashing (bcrypt)
|       PR #27 merged ke backend
v
25 NOV 2026
US-02  RBAC & isolasi data akademik (NFR-01) -> PR #28 merged
US-03  Append-only audit logging -> PR #29 merged
|
v
[SPRINT 0 / FONDASI EPIC A SELESAI 4/4 (100%)]
|
v
30 NOV – 1 DES 2026 (WIB)
US-04  Pendaftaran & manajemen akun pengguna -> PR #30 merged
US-05  Penetapan pembimbing & judul sementara -> PR #31 merged (04f3c50)
|
v
==================== SPRINT 1 — BATAS AKHIR ITERATION 1 (30 NOV 2026) ====================
Iteration 1 berakhir 30 Nov 2026 (backend US-00..US-05 selesai & merged).
US-06 (#22) belum memiliki implementasi kode pada batas Iteration 1.
===========================================================================================
|
v
4 – 6 DES 2026 (Lanjutan Integrasi Sprint 1 / Iteration 2)
Frontend: PR #32 (feat/frontend-us-00-us-05) dibuat 4 Des 2026 [OPEN]
DevOps:   PR #33 (chore/ci-integration: CI, CORS, Docker, Vercel) dibuat 5 Des 2026 [OPEN, CI PASS]
QA:       Uji backend & UI login pada 6 Des 2026 -> 6 QA Verification Reports (PASS/PARTIAL + temuan bug)
Board:    Catatan anomali — Issue #22 (US-06) ditutup di GitHub pada 6 Des tanpa implementasi kode
|
v
7 DES 2026 (Penyelesaian US-06, Bugfix QA & Sinkronisasi Lokal)
Branch integrasi lokal: feat/us-06-and-sprint1-fixes (berbasis PR #33 + US-06 + perbaikan bug QA)
- Implementasi US-06 (#22): parameter minimal bimbingan, validasi logbook, & indikator kelayakan (Backend + Frontend)
- Perbaikan BUG-02 (503 alih-alih 200 saat DB down), validasi UUID (400), logout token revocation,
  penolakan token akun nonaktif, login NIM/NIP, & penyeragaman format audit log
- Verifikasi: Backend 104/104 tests PASS, Typecheck & Build PASS, Frontend Vite Build PASS
|
v
RENCANA SPRINT BERIKUTNYA (EPIC C — Iteration 2/3)
US-07 (#5) -> US-08 (#6) -> US-09 (#7) -> US-10 (#23)
[Penjadwalan Bimbingan Fleksibel]
```

---

## Ringkasan periode dan aktivitas

| Periode | Aktivitas | User Story | Status | Keterangan |
|---|---|---|---|---|
| 17 Nov 2026 | Setup backlog & milestone | US-00 s.d. US-18 | Historical | Seluruh Issue dibuat pada GitHub & Project Board. |
| 23 Nov 2026 | Setup proyek, Prisma, Docker, & seed | US-00 / [#15](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/15) | Done | PR #26 merged ke `backend`. |
| 24 Nov 2026 | Autentikasi login & bcrypt | US-01 / [#1](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/1) | Done | PR #27 merged ke `backend`. |
| 25 Nov 2026 | Otorisasi RBAC & isolasi data | US-02 / [#2](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/2) | Done | PR #28 merged ke `backend`. |
| 25 Nov 2026 | Audit log append-only | US-03 / [#13](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/13) | Done | PR #29 merged ke `backend`. |
| 30 Nov 2026 | Pendaftaran & manajemen akun | US-04 / [#3](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/3) | Done | PR #30 merged ke `backend`. |
| 30 Nov–1 Des 2026 | Penetapan pembimbing & judul | US-05 / [#4](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/4) | Done | PR #31 merged ke `backend` (`04f3c50`). |
| 4 Des 2026 | Implementasi Frontend SPA (US-00..US-05) | US-00 s.d. US-05 | Open (PR #32) | PR #32 dari `Abicodejr` (`feat/frontend-us-00-us-05` $\to$ `backend`). |
| 5 Des 2026 | Integrasi DevOps, CI, CORS & Vercel | US-00 s.d. US-05 | Open (PR #33) | PR #33 dari `ariaffandi12` (`chore/ci-integration` $\to$ `backend`), CI Actions PASS. |
| 6 Des 2026 | Verifikasi QA Backend & UI | US-00 s.d. US-05 | Partial | `bayuence` mencatat 90/90 backend mock pass, 1 bug DB fallback, & pending DB E2E. |
| 7 Des 2026 | Implementasi US-06 & Perbaikan Bug QA | US-06 / [#22](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/22) | Implemented (Lokal) | Branch `feat/us-06-and-sprint1-fixes`: US-06 penuh + bugfix QA, **104/104 tests PASS**. |

---

## Catatan sinkronisasi penting (Audit 7 Desember 2026)

1. **Integrasi PR #32 dan PR #33:** PR #33 (`chore/ci-integration`) telah memuat seluruh commit PR #32 (`feat/frontend-us-00-us-05`) ditambah konfigurasi CI/CORS/Vercel. Keduanya masih `OPEN` di GitHub dan perlu review/merge ke `backend`.
2. **Anomali Issue #22 (US-06):** Pada `2026-12-06`, Issue #22 ditutup di GitHub dan diset `Done` oleh `risky802` meskipun belum ada implementasi kodenya. Kesenjangan ini telah **diselesaikan pada 7 Desember 2026** di branch lokal `feat/us-06-and-sprint1-fixes` (lengkap dengan skema Prisma, migration, API, UI frontend, dan test suite `us06.test.ts`).
3. **Backup Pekerjaan Tim:** Seluruh branch asli tim telah di-backup di Git lokal (`backup/backend-us05-20261207`, `backup/frontend-pr32-20261207`, `backup/devops-pr33-20261207`) sebelum integrasi akhir.
