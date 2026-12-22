# Pemetaan Prioritas Produk, Rencana Sprint, & Sinkronisasi Milestone

**Tanggal:** 21 Desember 2026  
**Status:** Rekomendasi Product Manager — **Menunggu Persetujuan Stakeholder & Tim**  
**Aturan Tata Kelola:** Milestone tidak dibuat mendahului perencanaan Sprint, dan perubahan status Issue/Milestone/Project pada GitHub **hanya dilakukan setelah rencana ini disetujui**.

---

## 1. Pemetaan Prioritas Produk (MoSCoW Terbaru)

Evaluasi prioritas dilakukan berdasarkan **nilai bisnis inti siklus tugas akhir**, **urgensi**, **dependensi teknis**, dan **kompleksitas implementasi** — **tidak** mempertahankan penjadwalan sebagai prioritas utama semata-mata karena PR `#35` sudah terlanjur dibuat.

| Kategori | ID Story / Item | Alasan Keputusan Prioritas |
| :--- | :--- | :--- |
| **Must Have** *(Wajib untuk MVP Realistis)* | `US-00`–`US-05` *(Done di `main`)*, **Hardening Audit Sprint 1**, **`US-22`** *(Pemisahan Peran Kaprodi)*, **`US-19`** *(Proposal TA)*, **`US-20`** *(Permintaan & Persetujuan Pembimbing oleh Kaprodi)*, **`US-11` & `US-12`** *(Pencatatan & Verifikasi Hasil Bimbingan)*, **`US-14` & `US-15`** *(1 Alur Dokumen Berversi & Revisi Berkategori)*, **`US-06`** *(Evaluasi Parameter)*, **`US-21`** *(Pengajuan Sidang)*, **`US-17`** *(Checkpoint & Riwayat Terukur)*, **`US-18`** *(UAT & Uji Keamanan)* | Membentuk rantai proses bisnis tugas akhir yang utuh dari hulu ke hilir: Proposal &rarr; Persetujuan Proposal &rarr; Pembimbing Resmi &rarr; Catatan & Verifikasi Bimbingan &rarr; Dokumen & Revisi &rarr; Checkpoint &rarr; Pengajuan Sidang. Tanpa `US-11`/`US-12`, fitur `US-06` yang sudah ada tidak memiliki data input nyata. |
| **Should Have** *(Penting & Mendukung)* | **`US-07`, `US-08`, `US-09`** *(Penjadwalan Sederhana Multi-Minggu, `CLOSED`, Online/Offline — hasil penyederhanaan PR `#35`)*, **`US-10`** *(Target Progres & Notifikasi In-App)*, **`US-13`** *(Komentar Diskusi Sederhana per Versi/Revisi — bukan Google Docs inline)* | Penjadwalan tetap bermanfaat untuk koordinasi pertemuan online/offline, tetapi secara bisnis merupakan **fitur pendukung** (bimbingan dapat tetap berlangsung & dicatat meski tanpa booking kaku). Versi sederhananya jauh lebih cepat dan tahan error. |
| **Could Have** *(Pelengkap Pasca-Alur Inti)* | **`US-16`** *(Ekspor Rekap Logbook & Riwayat ke PDF)* | Sangat membantu administrasi cetak mahasiswa saat mendaftar sidang, namun tidak memblokir berjalannya siklus bimbingan jika riwayat sudah dapat dilihat di portal (`US-17`). |
| **Deferred** *(Ditunda / Dikeluarkan dari MVP)* | Komentar dokumen *inline annotation ala Google Docs* (`US-13` lama), notifikasi **Email/Push/WebSocket** (`US-10` lama), sistem reservasi slot harian dengan *rigid time-lock* (`US-07`–`US-09` lama), penjadwalan penguji/ruang sidang terintegrasi kalender eksternal. | Kompleksitas tinggi, risiko over-engineering tinggi untuk timeline kuliah PPPL, dan dapat ditangani dengan alur lebih sederhana atau proses *off-system*. |

---

## 2. Audit Ketidaksinkronan GitHub (Issue, Epic, Milestone, Label, Project v2)

| Objek GitHub | Kondisi Saat Ini (Fakta Audit) | Masalah / Ketidaksesuaian | Rencana Perbaikan (Menunggu Persetujuan) |
| :--- | :--- | :--- | :--- |
| **Branch `main` vs `backend`** | `main` (`7ba9783`) punya US-06 & proteksi Admin; `origin/backend` (`f2b5347`) punya PR `#35` (US-07–10) tanpa US-06; PR `#36` menarget `backend`. | Dua cabang pengembangan utama terbelah dan tidak kompatibel tanpa rekonsiliasi. | Bekukan merge ke `main`/`backend` untuk fitur baru sementara; tentukan strategi sinkronisasi setelah nasib PR `#35` diputuskan. |
| **5 Milestones (`#1`–`#5`)** | Semua 5 milestone masih berstatus **`open`**, termasuk `Sprint 0` (`due 25 Nov`) & `Sprint 1` (`due 3 Des`) yang seluruh issue-nya sudah `closed`. Milestone `Sprint 2` (`due 11 Des`), `Sprint 3` (`due 21 Des`), & `Sprint 4` (`due 29 Des`) dibuat sekaligus di awal. | Melanggar prinsip: milestone mendahului perencanaan sprint aktual dan jadwal sudah meleset (hari ini 21 Des 2026). | Tutup Milestone `Sprint 0` & `Sprint 1` setelah verifikasi selesai; sesuaikan tanggal & lingkup Milestone `Sprint 2`–`Sprint 4` hanya saat masing-masing sprint resmi direncanakan. |
| **Epics (`#14`, `#17`–`#21`)** | `#14` (`EPIC A`) `closed`; `#17` (`EPIC B`) masih **`open`** di Issues padahal di Project v2 berstatus **`Done`** (3/3 child closed); `#18`–`#21` masih `open`. | Status Issue `#17` tidak sinkron dengan Project v2; belum ada Epic/slot untuk Proposal, Kaprodi, & Sidang. | Tutup `#17` (`EPIC B`) setelah verifikasi; perbarui deskripsi Epic agar mencakup Proposal/Kaprodi (`EPIC B` atau Epic baru) dan Sidang (`EPIC F`). |
| **PR `#32`, `#35`, & Project v2** | Project v2 hanya menampilkan 15 item top-level; PR `#32` (sudah merged) berstatus `In Progress`; PR `#28`–`#36` belum terisi Iteration/Milestone/Status konsisten; Project memakai `Iteration 1–3` (17 Nov–29 Des) yang tidak cocok dengan nama Sprint 0–4. | Status visual di GitHub Project v2 tidak mencerminkan realitas repo (PR `#32` terlihat masih dikerjakan, US-07–10 sulit dipantau). | Perbarui status PR yang sudah selesai (`#28`–`#34` ke `Done`) setelah disetujui; tampilkan sub-issues atau Issue `US-*` di View Project; samakan definisi `Iteration` dengan Sprint aktual. |
| **Labels** | Ada label ganda: `P0 — Must`/`P1 — Should`/`P2 — Could` dan `priority:must-have`/`should-have`/`could-have`; belum ada `role:kaprodi`. | Membingungkan saat filtering backlog. | Konsolidasikan ke satu set label prioritas dan tambahkan label `role:kaprodi` setelah peran Kaprodi disetujui. |
| **Issues `US-07`–`US-10` (`#5`–`#7`, `#23`)** | Semua masih berstatus **`open`**, meski PR `#35` sudah di-merge ke `origin/backend`. | Sudah tepat tetap `open` karena belum ada UI, belum di `main`, dan butuh revisi hasil diskusi 15 Des. | **Jangan ditutup** menjadi `Done` sampai revisi requirement & UI/integrasi selesai teruji. |

---

## 3. Rekomendasi Rencana Sprint & Milestone (Pasca-Diskusi 15 Des 2026)

> **Catatan Tanggal:** Evaluasi dilakukan pada 21 Desember 2026 (tenggat Milestone lama `Sprint 2: 11 Des` dan `Sprint 3: 21 Des` telah terlewati/jatuh tempo). Jadwal Sprint di bawah bersifat **rekomendasi urutan kerja relatif** untuk disepakati tanggal kalendernya oleh tim dan dosen.

### Sprint 0 & Sprint 1 *(Baseline Terlaksana — Dipertahankan Historinya)*
- **Lingkup Nyata di `main` (`7ba9783`):** `US-00` s.d. `US-06`, Frontend Portal Awal, CI Dasar & CORS/Vercel.
- **Catatan Audit:** Membawa PR `#36` (DevOps PostgreSQL CI & `Dockerfile` produksi) serta menutup utang hardening Sprint 1 (`requireAuth` fail-closed, error `503` login, error modal UI Admin, integrasi `/compliance` di UI Admin).

### Sprint 2 — Core Academic Flow & Hardening (Rekomendasi Prioritas Utama)
- **Tujuan Sprint:** Menjamin fondasi keamanan & sinkronisasi cabang bersih, memisahkan peran **Kaprodi** (`US-22`), serta mengaktifkan alur hulu tugas akhir hingga pencatatan & verifikasi bimbingan (`US-19`, `US-20`, `US-11`, `US-12`).
- **Backlog Terpilih:**
  1. **Sinkronisasi Repo & Hardening Sprint 1 + PR `#36`:** Rebase/rekonsiliasi `main` dan `backend`, terapkan CI PostgreSQL (`PR #36`), perbaiki celah `requireAuth` & UX modal Admin.
  2. **`US-22` & `US-19`:** Role `KAPRODI` + Pengajuan & Persetujuan Proposal TA.
  3. **`US-20` & Penyesuaian `US-05`:** Permintaan & Persetujuan Dosen Pembimbing oleh Kaprodi (termasuk pencatatan keputusan *off-system* oleh Admin).
  4. **`US-11` & `US-12`:** Pencatatan Hasil Bimbingan oleh Mahasiswa & Verifikasi + Feedback oleh Dosen (langsung menghidupkan data nyata untuk `US-06`).
- **Milestone GitHub:** Dibuat/diperbarui saat Sprint 2 resmi dikunci tim (*"Sprint 2: Core Proposal, Pembimbing, & Catatan Bimbingan"*).

### Sprint 3 — Dokumen, Revisi, Penjadwalan Sederhana, & Kelayakan Sidang
- **Tujuan Sprint:** Menyelesaikan alur kanonik dokumen berversi, revisi berkategori, penyederhanaan penjadwalan online/offline, checkpoint progres, dan pengajuan sidang.
- **Backlog Terpilih:**
  1. **`US-14`, `US-15`, `US-13` (revisi):** Satu alur dokumen draf berversi + kuota storage + state machine revisi berkategori + komentar diskusi sederhana per versi/revisi.
  2. **`US-07`, `US-08`, `US-09`, `US-10` (revisi dari PR `#35`):** Penyederhanaan jadwal ketersediaan multi-minggu + status `CLOSED` + moda `ONLINE`/`OFFLINE` + permintaan jadwal sederhana + notifikasi in-app (terhubung ke feedback `US-12`).
  3. **`US-17` & `US-21`:** Dashboard Checkpoint (`CP-1` s.d. `CP-6`) & Riwayat Bimbingan + Alur Pengajuan & Persetujuan Sidang (tervalidasi oleh `US-06`).
- **Milestone GitHub:** Dibuat saat perencanaan Sprint 3 dimulai.

### Sprint 4 — Pelaporan PDF, Uji Menyeluruh, & Serah Terima MVP
- **Tujuan Sprint:** Menyempurnakan kebutuhan pendukung cetak, memastikan seluruh alur lulus pengujian pada PostgreSQL live, dan melakukan UAT dengan pengguna nyata.
- **Backlog Terpilih:**
  1. **`US-16` *(Could Have)*:** Ekspor rekap logbook & riwayat bimbingan terverifikasi ke PDF.
  2. **`US-18`:** Pengujian fungsional end-to-end seluruh alur (Proposal &rarr; Pembimbing &rarr; Bimbingan &rarr; Revisi &rarr; Checkpoint &rarr; Sidang), uji keamanan isolasi 4 peran (`NFR-01`), dan penandatanganan UAT.
- **Milestone GitHub:** Dibuat saat perencanaan Sprint 4 dimulai.

---

## 4. Dependensi Pekerjaan Antar-Role (Urutan Kerja Terkoordinasi)

> **Gerbang Wajib (Gate 0):** PM bersama Dosen/Stakeholder **menyetujui terlebih dahulu** `docs/product/decision-log.md`, revisi User Story (`US-05`–`US-18`), dan usulan story baru (`US-19`–`US-22`) sebelum role teknis menulis kode/migrasi.

1. **Product Manager (Langkah 1):** Memfinalisasi persetujuan keputusan produk, merapikan Issue/Milestone/Label/Project v2 setelah mendapat persetujuan tim, dan mengunci Acceptance Criteria Sprint 2.
2. **DevOps Engineer (Langkah 2 — Paralel Awal):** Menyelaraskan branch `main` dan `backend` (dengan persetujuan Tech Lead), menggabungkan pengamanan CI PostgreSQL (`PR #36`), serta menyiapkan strategi storage & variabel env untuk environment testing.
3. **Backend Engineer (Langkah 3):**
   - Menutup temuan audit Sprint 1 (`requireAuth` fail-closed, `503` DB error, validasi `limit`).
   - Merancang skema & API untuk role `KAPRODI`, Proposal (`US-19`), Permintaan Pembimbing (`US-20`), dan Catatan/Verifikasi Sesi (`US-11`/`US-12`).
   - Menyederhanakan modul penjadwalan PR `#35` sesuai requirement revisi (`US-07`–`US-10`) hanya setelah keputusan atas PR `#35` disetujui.
4. **Frontend Engineer (Langkah 4 — Setelah Kontrak API Disepakati):**
   - Memperbaiki bug modal & session Sprint 1 + mengintegrasikan `/compliance` di halaman Admin.
   - Membangun UI sesuai prioritas baru: Portal Kaprodi, pengajuan Proposal & Pembimbing, pencatatan/verifikasi Logbook, baru kemudian Dokumen/Revisi, Penjadwalan Sederhana, & Checkpoint/Sidang.
5. **QA Engineer (Langkah 5 — Berkelanjutan per Story):** Memperbarui test plan mengikuti AC baru, menjalankan uji regresi terhadap PostgreSQL live (bukan hanya mock offline), menguji isolasi 4 peran (`NFR-01`), dan memverifikasi perbaikan sebelum setiap PR di-merge.
