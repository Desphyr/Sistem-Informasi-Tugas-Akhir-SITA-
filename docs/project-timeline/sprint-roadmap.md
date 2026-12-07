# Sprint Roadmap SITA

## Prinsip perencanaan

Roadmap berikut memisahkan pekerjaan fondasi & Sprint 1 (**Epic A & Epic B: US-00 s.d. US-06**) dari rencana pengembangan **Sprint 2 / Epic C** dan **Sprint 3–4 / Epic D–F** berdasarkan backlog aktual di GitHub Project (`Project #1, View 2`).

---

## Status Penyelesaian Gelombang 1 (Epic A & Epic B)

| Item | Cakupan | Status | Target Branch |
|---|---|---|---|
| **Backend US-00 s.d. US-05** | Fondasi, Auth, RBAC, Audit, User, Supervision | **Done (Merged)** | `backend` |
| **Frontend US-00 s.d. US-05** | SPA React + TypeScript + Vite (PR #32) | **Open (Siap Review/Merge)** | `backend` |
| **DevOps CI & Config** | GitHub Actions, CORS, Docker, Vercel (PR #33) | **Open (CI PASS, Siap Review/Merge)** | `backend` |
| **US-06 + Bugfix QA + UI US-06** | Parameter Wajib Bimbingan (`FR-16`) & Perbaikan QA | **Done Lokal (`feat/us-06-and-sprint1-fixes`), Siap PR/Merge** | `backend` |
| **QA E2E Database Nyata** | Eksekusi test case `docs/qa/sprint-1-test-cases.md` dgn Postgres aktif | **Pending (Menunggu koneksi DB aktif)** | — |

---

## Rencana Sprint Berikutnya (Iteration 2 / 3 — Epic C: Penjadwalan Bimbingan)

Berdasarkan `start` / `target` date yang telah dicatat di GitHub Project dan dependency teknis antar-fitur:

| Urutan | User Story | Issue | Estimasi | Target Tanggal (Project Board) | Dependency Teknis | Status |
|---:|---|---|---:|---|---|---|
| 1 | **US-07** — Pengaturan slot ketersediaan waktu bimbingan (`FR-03`) | [#5](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/5) | 5 SP | `2026-12-04` s.d. `2026-12-05` | US-04, US-05 | Backlog / Proposed |
| 2 | **US-08** — Ajukan jadwal bimbingan; bentrok ditolak otomatis (`FR-04`) | [#6](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/6) | 5 SP | `2026-12-06` s.d. `2026-12-08` | US-07 | Backlog / Proposed |
| 3 | **US-09** — Setujui / tolak / usul jadwal ulang oleh Dosen (`FR-05`) | [#7](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/7) | 5 SP | `2026-12-08` s.d. `2026-12-10` | US-07, US-08 | Backlog / Proposed |
| 4 | **US-10** — Penetapan target jadwal & notifikasi pengingat (`FR-14`) | [#23](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/23) | 5 SP | `2026-12-10` s.d. `2026-12-11` | US-07 s.d. US-09 | Backlog / Proposed |

---

## Backlog Lanjutan (Epic D, E, dan F — Iteration 3 / Selanjutnya)

| Epic | User Story | Issue | Target Tanggal (Project Board) | Status |
|---|---|---|---:|---|
| **Epic D** (Pencatatan & Verifikasi) | US-11 Pencatatan hasil & tindak lanjut (`FR-06`) | [#8](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/8) | `2026-12-12` s.d. `2026-12-13` | Backlog |
| **Epic D** (Pencatatan & Verifikasi) | US-12 Verifikasi catatan & feedback (`FR-07`) | [#9](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/9) | `2026-12-14` s.d. `2026-12-15` | Backlog |
| **Epic E** (Dokumen & Revisi) | US-14 Unggah draf berversi PDF & DOCX (`FR-08`) | [#10](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/10) | `2026-12-15` s.d. `2026-12-17` | Backlog |
| **Epic E** (Dokumen & Revisi) | US-15 State machine status revisi (`FR-09`) | [#11](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/11) | `2026-12-17` s.d. `2026-12-19` | Backlog |
| **Epic E** (Dokumen & Revisi) | US-13 Komentar feedback dokumen draf (`FR-13`) | [#24](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/24) | `2026-12-19` s.d. `2026-12-20` | Backlog |
| **Epic E** (Dokumen & Revisi) | US-16 Ekspor rekapitulasi & logbook ke PDF (`FR-15`) | [#25](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/25) | `2026-12-20` s.d. `2026-12-21` | Backlog |
| **Epic F** (Monitoring & UAT) | US-17 Dashboard visual progress bar & timeline (`FR-12`) | [#12](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/12) | `2026-12-22` s.d. `2026-12-25` | Backlog |
| **Epic F** (Monitoring & UAT) | US-18 Pengujian fungsional UC-01 s.d. UC-05 & UAT | [#16](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/issues/16) | `2026-12-26` s.d. `2026-12-29` | Backlog |

---

## Risiko & Rekomendasi GitHub Project Timeline

1. **Kesesuaian Jadwal Aktual:** Tanggal `start` / `target` pada Issue #5–#7 (`4–10 Des 2026`) bergeser karena Sprint 1 berlanjut ke integrasi Frontend/DevOps/QA & penyelesaian US-06 pada `4–7 Des 2026`. Disarankan melakukan *reschedule* target tanggal Epic C setelah PR #32, PR #33, dan US-06 selesai di-merge.
2. **Integrasi US-06 dengan Epic D:** Setelah US-11 dan US-12 (`Session` logbook & verifikasi dosen) diimplementasikan nanti, indikator US-06 yang sudah dibangun (`evaluateSupervisionCompliance`) akan otomatis menghitung kelayakan mahasiswa secara *real-time* tanpa perlu mengubah kontrak API.
3. **Konfigurasi Roadmap View di GitHub Project:** Field `start`, `target`, `Iteration`, dan `Status` sudah tersedia; cukup aktifkan layout **Roadmap** dengan `Date fields: start -> target` dan `Group by: Parent issue` atau `Iteration`.
