# Evaluasi Requirement & Audit Kondisi Produk SITA

**Tanggal Evaluasi:** 21 Desember 2026 *(mengacu pada hasil diskusi 15 Desember 2026)*  
**Status Dokumen:** Draft Evaluasi Product Manager — **Menunggu Persetujuan Stakeholder/Dosen**  
**Repository:** `https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-`  
**GitHub Project:** `https://github.com/users/Desphyr/projects/1/views/2`

---

## 1. Ringkasan Kondisi Saat Ini (Hasil Audit Faktual)

Audit dilakukan langsung terhadap repository Git (`main` di `7ba9783`, `origin/backend` di `f2b5347`, `origin/chore/devops-sprint-2` di `72bfc7d`), 25 GitHub Issues (`#1`–`#25`), 11 Pull Requests (`#26`–`#36`), 5 Milestones, 33 Labels, dan 15 item pada GitHub Project v2.

### Status Implementasi Nyata di Repository
| Area | Branch / PR | Status Faktual | Catatan Kritis |
| :--- | :--- | :--- | :--- |
| **US-00 s.d. US-05 + Frontend** | `main` (`7ba9783`), PR `#26`–`#33` | **Selesai di `main`** | Fondasi monorepo, login email/NIM/NIP, RBAC, audit log append-only, CRUD user + proteksi Admin default/akun sendiri, penetapan pembimbing & judul `PROVISIONAL`, CI dasar, Vercel config. |
| **US-06 (Parameter & Kelayakan)** | `main` (`c4131be`), Issue `#22` | **Selesai parsial di `main`, belum ada di `origin/backend`** | Mengandalkan `sessions.is_verified` & `sessions.logbook_notes`, namun endpoint/UI input & verifikasi sesi belum ada (sehingga data seed selalu `BELUM_MEMENUHI`). |
| **US-07 s.d. US-10 (Scheduling Backend)** | `origin/backend` (`f2b5347`), PR `#35` (Merged ke `backend`, belum ke `main`) | **Backend-only (tidak ada UI), ada temuan audit & blocker** | PR `#35` bercabang sebelum US-06 (`b0e0e02`), belum memiliki frontend UI, trigger notifikasi feedback US-10 ditunda ke US-12, dan cek bentrok ke `Session` lama ditangguhkan. |
| **DevOps Hardening Sprint 2** | `origin/chore/devops-sprint-2` (`72bfc7d`), PR `#36` (Open) | **Menunggu review** | Menambah PostgreSQL 16 di CI, `Dockerfile` multi-stage non-root, logger tersanitasi, dan panduan deployment. |
| **US-11 s.d. US-18** | Issues `#8`–`#12`, `#16`, `#24`–`#25` | **Belum dikerjakan (`Open`)** | Baru tersedia model placeholder awal (`Session`, `RevisionItem`, `Document`) di `schema.prisma` tanpa endpoint bisnis/UI lengkap. |

> **Temuan Sinkronisasi Branch Kritis:** Branch `main` (`7ba9783`, berisi US-06, proteksi akun `024de0b`, dan laporan UTS) dan `origin/backend` (`f2b5347`, berisi PR `#35` penjadwalan) saat ini **divergen**. PR `#35` juga sudah di-merge ke `backend` meskipun `docs/reviews/pr-35-pre-merge-audit.md` mencantumkan blocker terkait bentrok `Session` dan belum adanya pengujian PostgreSQL live.

---

## 2. Masalah pada Requirement Lama & Hasil Diskusi 15 Desember 2026

### A. Penjadwalan Bimbingan (US-07–US-10) Terlalu Kaku dan Berprioritas Berlebihan
1. **Slot Per Tanggal Terlalu Membebani Dosen (`US-07`):** Pada PR `#35`, dosen harus membuat `AvailabilitySlot` satu per satu berdasarkan timestamp spesifik (`startsAt`–`endsAt`). Tidak ada pola berulang untuk beberapa minggu ke depan, tidak ada status `CLOSED` untuk menutup sesi tertentu, dan tidak ada atribut moda bimbingan (`ONLINE` / `OFFLINE` + lokasi/tautan).
2. **Mekanisme Locking & Anti-Bentrok Terlalu Kaku (`US-08`, `US-09`):** PR `#35` memakai transaksi `Serializable`, index unik parsial per slot, menyembunyikan slot berstatus `PENDING`, dan mengunci slot sebagai `BOOKED`. Padahal durasi bimbingan di lapangan tidak selalu kaku per menit dan satu rentang waktu ketersediaan (mis. sesi 2 jam) dapat melayani permintaan terjadwal secara sederhana tanpa sistem reservasi hotel/ruangan yang kompleks.
3. **Jembatan Jadwal ke Catatan Sesi Tidak Jelas:** `ScheduleRequest` yang `APPROVED` di PR `#35` tidak terhubung otomatis ke tabel `Session` yang dipakai oleh US-06 dan US-11/US-12. Akibatnya terdapat dua konsep sesi yang terpisah dan menyebabkan blocker deteksi bentrok di PR `#35`.
4. **US-10 Terlalu Banyak Scope dalam 1 Story:** Menggabungkan target tanggal, reminder H-24 jam, notifikasi keputusan jadwal, notifikasi feedback US-12, dan klaim email (yang belum diimplementasikan).

### B. Hilangnya Proses Bisnis Inti Siklus Tugas Akhir (Gap Requirement)
Berdasarkan evaluasi 15 Desember 2026, fokus requirement lama melompat dari **Admin menetapkan pembimbing (US-05)** langsung ke **penjadwalan (US-07)**, sehingga melewatkan atau menyamarkan proses inti tugas akhir:
1. **Pengajuan Proposal Tugas Akhir** oleh mahasiswa — belum memiliki User Story.
2. **Persetujuan Proposal** (review/keputusan akademik) — belum memiliki User Story.
3. **Permintaan & Persetujuan Dosen Pembimbing oleh Kaprodi** — saat ini `US-05` mengasumsikan `ADMIN` langsung menetapkan pembimbing tanpa alur pengajuan mahasiswa dan persetujuan **Kaprodi**. Peran **Admin** dan **Kaprodi** tercampur (terlihat pula di `US-06` yang menulis *"Koordinator TA / Admin"*).
4. **Pengajuan Sidang** — baru disinggung tidak langsung sebagai *validasi parameter* di `US-06`, belum ada alur pengajuan sidang dan verifikasi syaratnya.
5. **Pencatatan Hasil Bimbingan (`US-11`/`US-12`) Terlalu Belakang (Sprint 3):** Padahal catatan bimbingan adalah jantung pelacakan progres dan sumber kebenaran checkpoint mahasiswa.

### C. Pengelolaan Dokumen & Komentar Terlalu Kompleks (`US-13`, `US-14`, `US-15`)
1. **Konflik Alur File (`Document` vs `Session` vs `RevisionItem`):** `schema.prisma` mengizinkan `Document` terhubung ke `Supervision` dan opsional ke `Session`, `US-14` mengaitkannya dengan sesi atau revisi, dan `US-16` mengekspor rekap PDF. Tanpa satu alur kanonik, mahasiswa dan dosen berisiko bingung mengunggah file di dua tempat dan menghasilkan versi ganda yang tidak sinkron.
2. **Over-engineering `US-13` ("ala Google Docs"):** Issue `#24` meminta komentar inline dokumen (`document_comments`) layaknya Google Docs. Untuk MVP akademik, fitur ini berisiko tinggi dan tidak perlu; cukup komentar terstruktur per versi dokumen / sesi / item revisi.
3. **Kapasitas Storage Belum Diperhitungkan:** `US-14` menyebut batas 20 MB per file tanpa kebijakan kuota per bimbingan, retensi versi lama, atau validasi MIME/ekstensi pada server (`storageKey` saat ini belum memiliki layanan object storage aktif).

### D. Ketidaksesuaian Scope & Acceptance Criteria (`US-00`–`US-18`)
- **US-00 (`#15`) vs PR `#26`:** AC di Issue `#15` tidak tercentang meskipun sudah ditutup dan digantikan/dilengkapi oleh PR `#26`.
- **US-06 (`#22`):** Sudah ditandai `Closed`, tetapi secara fungsional bergantung pada `US-11`/`US-12` (pengisian logbook dan verifikasi sesi) yang baru masuk Sprint 3.
- **US-17 (`#12`):** Judul menyebut *"Dashboard visual progress bar dan timeline tahapan (FR-12)"*, tetapi isi deskripsi dan AC membahas *"rekap kronologis riwayat bimbingan (FR-10, NFR-04)"* — dua kebutuhan berbeda digabung dalam satu issue tanpa definisi checkpoint terukur.
- **US-18 (`#16`):** AC menyebut `UC-01` s.d. `UC-05` padahal `UC-04` tidak tercantum, dan belum mencakup alur proposal, penentuan pembimbing oleh Kaprodi, parameter US-06, maupun pengajuan sidang.

### E. Ketidaksinkronan GitHub Project, Label, Sprint, & Milestone
1. **5 Milestone Dibuat Sebelum Perencanaan Iterasi Matang:** Seluruh 5 Milestone (`Sprint 0`–`Sprint 4`) berstatus `open` dengan tanggal jatuh tempo kaku (`25 Nov`, `3 Des`, `11 Des`, `21 Des`, `29 Des`), termasuk `Sprint 0` & `Sprint 1` yang seluruh issue-nya sudah `closed`, serta `Sprint 2` yang sudah melewati tenggat (`11 Des 2026`) tanpa UI selesai.
2. **Label Ganda:** Terdapat dua skema label prioritas (`P0 — Must` vs `priority:must-have`), dan label peran belum memisahkan `role:kaprodi`.
3. **GitHub Project v2 Tidak Sinkron:**
   - Iterasi Project (`Iteration 1: 17 Nov–1 Des`, `Iteration 2: 1–15 Des`, `Iteration 3: 15–29 Des`) berbeda nama dan tanggal dari Milestone (`Sprint 0`–`Sprint 4`).
   - `[EPIC B]` berstatus `Done` di Project, padahal Issue `#17` masih `open`.
   - PR `#32` (`feat/frontend-us-00-us-05`) masih berstatus `In Progress` di Project padahal sudah di-merge ke `backend` dan `main`.
   - PR `#28`–`#36` masuk ke Project tanpa field `Status`, `Iteration`, maupun `Milestone` yang konsisten.

---

## 3. Keputusan dan Rekomendasi Produk

| Area | Masalah Lama | Rekomendasi Produk (Membutuhkan Persetujuan Stakeholder) |
| :--- | :--- | :--- |
| **Penjadwalan (`US-07`–`US-10`)** | Slot harian kaku, locking transaksi ketat, terpisah dari `Session`, notifikasi email & feedback tercampur. | Ubah menjadi **Jadwal Ketersediaan Multi-Minggu + Permintaan Jadwal Sederhana** (mendukung `ONLINE`/`OFFLINE`, status `CLOSED`, tanpa penguncian durasi kaku; feedback notif tetap terhubung ke verifikasi/review). |
| **Penetapan Pembimbing (`US-05`)** | Admin langsung menetapkan pembimbing tanpa persetujuan akademik Kaprodi. | Pisahkan peran **Admin** (administrasi akun & pencatatan SK/master) dan **Kaprodi** (persetujuan proposal & persetujuan/penetapan dosen pembimbing), dilengkapi kejelasan proses on-system dan off-system. |
| **Core Process & Urutan Sprint** | Penjadwalan (Sprint 2) mendahului proposal, pencatatan bimbingan (Sprint 3), dan pengajuan sidang. | Prioritaskan rantai utama **Proposal &rarr; Persetujuan Proposal &rarr; Penetapan Pembimbing &rarr; Pencatatan Bimbingan &rarr; Revisi &rarr; Checkpoint &amp; Pengajuan Sidang**. |
| **Pengelolaan Dokumen (`US-13`–`US-15`)** | Alur unggah ganda & komentar ala Google Docs terlalu kompleks. | Tetapkan **satu alur kanonik dokumen draf berversi** per bimbingan (terkait sesi/revisi sebagai referensi), ganti komentar inline ala Google Docs menjadi komentar diskusi per versi/sesi. |
| **PR #35 (`US-07`–`US-10`)** | Sudah ter-merge ke `origin/backend`, belum ke `main`, belum punya UI, dan memakai model slot kaku. | **Jangan langsung di-port ke `main` atau dibangun UI-nya sebelum revisi requirement disetujui.** Gunakan modul PR `#35` sebagai basis evaluasi / penyederhanaan (khususnya `Notification` & `TargetDate` yang bisa dipertahankan). |
| **GitHub Governance** | Milestone kaku, Epic/PR tidak sinkron di Project v2. | Tutup Milestone yang selesai hanya setelah audit status, selaraskan `Iteration` Project dengan Sprint aktual, dan perbaiki status PR/Issue setelah disetujui tim. |
