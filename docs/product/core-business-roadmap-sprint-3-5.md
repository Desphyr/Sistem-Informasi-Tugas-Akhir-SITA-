# Roadmap Core Business SITA — Sprint 3 s.d. Sprint 5

**Tanggal:** 21 Desember 2026  
**Repository:** `https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-`  
**GitHub Project:** `https://github.com/users/Desphyr/projects/1/views/2`  
**Acuan User Story:** `US-00` s.d. `US-18` (menggunakan struktur sistem dan User Story yang sudah tersedia tanpa membuat duplikasi).

---

## 1. Status Aktual Baseline (Sumber Kebenaran Sebelum Sprint 3)

| Sprint / Lingkup | Status di Dokumentasi / GitHub Project | Status Aktual yang Terverifikasi di Repository | Implikasi untuk Sprint 3–5 |
| :--- | :--- | :--- | :--- |
| **Sprint 1 (`US-00`–`US-06`)** | Issue `#1`–`#4`, `#13`, `#15`, `#22` berstatus `Closed`; `[EPIC A]` & `[EPIC B]` `Done` di Project (`#17` Issue masih `Open`). | **Selesai di `main` (`59bb0c7`):** Backend + Frontend berjalan; namun `US-06` menghitung `sessions.isVerified` & `sessions.logbookNotes` yang belum memiliki API tulis/UI. | Jangan ulangi pekerjaan `US-00`–`US-06`. Data nyata untuk `US-06` akan terisi otomatis begitu `US-11` & `US-12` di Sprint 3 selesai. |
| **Sprint 2 (`US-07`–`US-10`)** | Issue `#5`–`#7`, `#23` & `[EPIC C]` (`#18`) berstatus `Open`. | **Baru selesai di Backend (`origin/backend` `f2b5347`, PR `#35`):** Endpoint `AvailabilitySlot`, `ScheduleRequest`, `TargetDate`, & `Notification` tersedia, namun **belum di-merge ke `main`**, **belum memiliki Frontend UI**, notifikasi feedback `US-10` ditunda ke `US-12`, dan PR `#36` (`chore/devops-sprint-2`) masih `Open`. | `main` dan `origin/backend` harus disinkronkan sebelum integrasi Sprint 3. Pencatatan sesi (`US-11`) tidak boleh diblokir oleh belum selesainya UI `US-07`–`US-09`. |
| **Sprint 3–5 (`US-11`–`US-18`)** | Semua Issue (`#8`–`#12`, `#16`, `#24`, `#25`) & Epic (`#19`–`#21`) berstatus `Open`. | **Belum dikerjakan:** Baru ada model placeholder `Session`, `RevisionItem`, dan `Document` pada `backend/prisma/schema.prisma`. | Menjadi fokus penuh pengerjaan terintegrasi di Sprint 3, 4, dan 5. |

---

## 2. Gambaran Proses Bisnis Utama SITA (End-to-End)

```text
[Sprint 1: US-04 & US-05]
Admin daftarkan Mahasiswa & Dosen ──► Admin tetapkan Dosen Pembimbing & Judul Sementara (PROVISIONAL)
        │
        ▼ (Opsional terhubung ke Sprint 2: US-07..US-09 Jadwal Bimbingan)
[Sprint 3: US-11 ──► US-12 ──► US-13]
Mahasiswa catat hasil bimbingan & tindak lanjut (Session)
        │
        ▼
Dosen periksa, beri feedback, & verifikasi catatan (TERVERIFIKASI / PERLU_PERBAIKAN)
        │ (Mengisi logbook terverifikasi untuk US-06 & memicu notifikasi feedback US-10)
        ▼
[Sprint 4: US-14 ──► US-15 ──► US-16]
Mahasiswa unggah draf berversi (v1, v2, ...) ──► Diskusi/komentar draf (US-13) ──► Dosen buat & kelola status revisi (Ringan/Mayor/Lainnya)
        │                                                                                          │
        │                                                  (Revisi dikerjakan -> diunggah draf baru -> diverifikasi Selesai)
        ▼                                                                                          │
[Sprint 5: US-17 & US-18] ◄────────────────────────────────────────────────────────────────────────┘
Dashboard progres & timeline membaca aktivitas nyata (Sesi terverifikasi US-12, Revisi US-15, Draf US-14, Syarat US-06)
        │
        ▼
Mahasiswa ekspor logbook PDF (US-16) ──► Uji Fungsional UC-01..UC-05, RBAC, & UAT (US-18)
```

---

## 3. Hubungan Proses Mahasiswa, Dosen Pembimbing, dan Admin

| Peran | Peran di Sprint 1–2 (Sudah Ada) | Peran di Sprint 3 (Bimbingan) | Peran di Sprint 4 (Dokumen & Revisi) | Peran di Sprint 5 (Monitoring & Validasi) |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa** (`STUDENT`) | Login, melihat pembimbing & judul (`US-05`), melihat syarat kelayakan (`US-06`), *(backend US-08/10 siap)* | Mengisi catatan diskusi, arahan dosen, dan tindak lanjut per sesi (`US-11`); membalas komentar (`US-13`); memperbaiki catatan bila `PERLU_PERBAIKAN`. | Mengunggah draf TA berversi PDF/DOCX (`US-14`); memperbarui status pengerjaan revisi (`US-15`); mengekspor logbook PDF (`US-16`). | Memantau progress bar, timeline, & kelayakan diri sendiri (`US-17`); berpartisipasi dalam UAT (`US-18`). |
| **Dosen Pembimbing** (`SUPERVISOR`) | Login, melihat daftar bimbingan & kelayakan (`US-05`, `US-06`), *(backend US-07/09/10 siap)* | Meninjau & memverifikasi catatan mahasiswa (`US-12`: `TERVERIFIKASI` / `PERLU_PERBAIKAN`); memberi feedback resmi & komentar draf (`US-13`). | Meninjau/mengunduh draf versi terbaru (`US-14`); membuat butir revisi berkategori & menyetujui status hingga `Selesai` (`US-15`). | Memantau progres & ketercapaian seluruh mahasiswa bimbingannya (`US-17`); memvalidasi alur pada UAT (`US-18`). |
| **Admin** (`ADMIN`) | Kelola user (`US-04`), tetapkan pembimbing & judul (`US-05`), atur parameter wajib `US-06`, lihat audit log (`US-03`). | Memantau log perubahan verifikasi di Audit Log (`US-03`) & kesiapan data bimbingan. | Memantau kepatuhan parameter wajib (`US-06`) dan jejak perubahan kategori/status revisi (`US-03`). | Memastikan isolasi hak akses & kelayakan administratif berjalan tanpa melanggar privasi isi bimbingan (`US-18`). |

> **Catatan Terkait Proposal & Sidang:** Sesuai hasil audit pada `docs/product/core-business-gaps.md`, proses pengajuan/persetujuan Proposal dan pengajuan/persetujuan Sidang (serta pemisahan peran Kaprodi) belum memiliki User Story di `US-00`–`US-18`. Pengintegrasiannya diusulkan secara terpisah tanpa menambah scope sepihak sebelum disetujui.

---

## 4. Fokus & Target Output Setiap Sprint

### Sprint 3 — Proses Bimbingan Inti (`US-11`, `US-12`, dan Fondasi `US-13`)
- **Fokus Bisnis:** Mengaktifkan siklus pencatatan pertemuan bimbingan oleh mahasiswa, pemeriksaan/verifikasi resmi oleh dosen, dan pemberian feedback tertulis sehingga aktivitas bimbingan menjadi data terverifikasi di sistem.
- **Target Hasil:**
  1. Mahasiswa dapat mencatat hasil bimbingan (baik terkait jadwal `ScheduleRequest` yang disetujui maupun sesi langsung agar proses tidak terblokir).
  2. Dosen dapat memeriksa catatan, memberi feedback, dan mengubah status menjadi `TERVERIFIKASI` atau `PERLU_PERBAIKAN`.
  3. Setiap catatan terverifikasi otomatis memperbarui perhitungan kuota dan keterisian logbook pada `US-06` serta memicu notifikasi feedback in-app (`US-10`).
  4. Komentar terarah (`US-13`) mulai tersedia pada konteks sesi/draf tanpa membebani sistem dengan editor kompleks.

### Sprint 4 — Dokumen dan Revisi Tugas Akhir (`US-14`, `US-15`, `US-16`)
- **Fokus Bisnis:** Mengelola siklus naskah tugas akhir dan perbaikan secara terstruktur dan terlacak.
- **Target Hasil:**
  1. Mahasiswa dapat mengunggah draf PDF/DOCX dengan penomoran versi otomatis (`v1`, `v2`, dst.) dan riwayat versi terdahulu tetap dapat diunduh dosen & mahasiswa (`US-14`).
  2. Diskusi komentar (`US-13`) terhubung ke versi dokumen terkait.
  3. Dosen dapat membuat item revisi berkategori (`Ringan`, `Mayor`, `Lainnya`) dengan state machine `Belum dikerjakan` &rarr; `Dikerjakan` &rarr; `Menunggu review` &rarr; `Selesai` (`US-15`).
  4. Mahasiswa dapat mengekspor rekapitulasi logbook sesi terverifikasi ke dokumen PDF siap cetak (`US-16`) sebagai dokumen pendukung administrasi sidang.

### Sprint 5 — Monitoring Progres dan Penyelesaian Proses (`US-17`, `US-18`)
- **Fokus Bisnis:** Memberikan visibilitas progres menyeluruh berbasis data nyata dan membuktikan kesiapan MVP dari awal hingga akhir.
- **Target Hasil:**
  1. Dashboard progres & timeline (`US-17`) menarik data langsung dari status `Supervision` (`US-05`), sesi terverifikasi (`US-11`/`US-12`), draf terbaru (`US-14`), penyelesaian revisi (`US-15`), dan parameter `US-06` (bukan input manual).
  2. Antarmuka responsif di desktop dan ponsel (`NFR-04`) dengan isolasi data ketat per peran (`NFR-01`).
  3. Pengujian fungsional end-to-end (`UC-01` s.d. `UC-05`), uji akses RBAC, perbaikan temuan QA, dan penandatanganan UAT (`US-18`) selesai.

---

## 5. Peta Hubungan & Dependensi Antar-User Story

```text
US-01..US-04 (Auth, RBAC, Audit, User)
      │
      ▼
US-05 (Supervision & Judul Sementara)
      ├─────────────────────────────────────────┐
      ▼                                         ▼
[US-07..US-09] (Jadwal - Opsional Link)    US-11 (Catat Hasil Bimbingan) ◄── PRIORITAS #1 SPRINT 3
                                                │
                                                ▼
                                           US-12 (Verifikasi & Feedback Dosen)
                                                │
                    ┌───────────────────────────┼───────────────────────────┐
                    ▼                           ▼                           ▼
             US-06 (Auto-Hitung)         US-14 (Upload Draf Berversi)   US-10 (Notif Feedback)
             Kelayakan Logbook                  │
                    │                           ▼
                    │                    US-13 (Komentar Draf/Sesi)
                    │                           │
                    │                           ▼
                    │                    US-15 (Revisi Berkategori + State Machine)
                    │                           │
                    ├───────────────────────────┴───────────────┐
                    ▼                                           ▼
             US-16 (Ekspor PDF Logbook)                  US-17 (Dashboard Progres & Timeline)
                                                                │
                                                                ▼
                                                         US-18 (Testing E2E, RBAC & UAT)
```
