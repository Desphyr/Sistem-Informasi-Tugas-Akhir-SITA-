# Catatan Celah (Gaps) Core Business SITA

**Tanggal:** 21 Desember 2026  
**Tujuan Dokumen:** Mencatat proses bisnis penting yang **belum terakomodasi sepenuhnya** pada User Story `US-00`–`US-18` dan implementasi repository saat ini, khususnya terkait **Pengajuan Proposal**, **Pengajuan Sidang**, dan kesinambungan alur antar-Sprint—**tanpa langsung menambah scope, membuat Issue baru, atau mengubah requirement resmi sebelum disetujui stakeholder.**

---

## 1. Pemeriksaan Proses Pengajuan Proposal & Persetujuan Proposal

### Status Saat Ini di User Story & Implementasi
- **Belum tercakup dalam `US-00`–`US-18`:** Tidak ada satu pun User Story dari `US-00` hingga `US-18` yang mengatur mahasiswa mengajukan proposal tugas akhir, unggah berkas proposal awal, ataupun alur peninjauan/persetujuan proposal.
- **Implementasi Terdekat Saat Ini (`US-05`):** Di `backend/prisma/schema.prisma`, alur dimulai langsung saat Admin membuat relasi `Supervision` dan mengisi kolom `thesisTitle` dengan `ThesisTitleStatus` (`PROVISIONAL`, `REVISED`, `APPROVED`). Artinya, pengajuan dan persetujuan proposal saat ini diasumsikan terjadi **di luar sistem (*off-system*)** sebelum Admin menginput `US-05`.

### Risiko Jika Tidak Diakomodasi / Tidak Ditegaskan
- Tidak ada rekam jejak digital mengenai kapan proposal diajukan, disetujui, atau ditolak/direvisi sebelum penetapan pembimbing.
- Jika suatu saat diminta pembuktian alur proposal di sistem, tidak ada entitas maupun status proposal yang terhubung ke `Supervision`.

### Rekomendasi Tanpa Menambah Scope Sepihak
1. **Jika tetap dijalankan *off-system* untuk MVP PPPL:** Tegaskan pada dokumen alur bisnis & panduan pengguna bahwa `US-05` (`thesisTitle` berstatus `PROVISIONAL` &rarr; `REVISED` &rarr; `APPROVED`) menjadi titik masuk resmi di sistem setelah proposal disetujui di prodi, sehingga Admin/Dosen cukup memutakhirkan status judul tersebut.
2. **Jika disetujui untuk dimasukkan ke sistem (*perlu persetujuan stakeholder*):** Tempatkan modul ringan pengajuan & persetujuan proposal sebagai penyesuaian sebelum/melengkapi `US-05` pada **Sprint 3 (bersama pembaruan alur awal)** atau **Sprint 4/pasca-inti**, dan **jangan** membuat duplikasi dengan kolom `thesisTitle` pada `Supervision`.

---

## 2. Pemeriksaan Proses Pengajuan Sidang Tugas Akhir

### Status Saat Ini di User Story & Implementasi
- **Tercakup secara tidak langsung (parsial), belum utuh:**
  - `US-06` (`#22`) menyebut tujuan: *"sehingga kepatuhan administrasi akademik mahasiswa dapat tervalidasi secara otomatis sebelum pendaftaran sidang."*
  - `US-16` (`#25`) menyebut tujuan: *"sebagai kelengkapan berkas administrasi sidang tugas akhir."*
  - Namun **tidak ada User Story khusus** untuk: (a) tombol/formulir mahasiswa mengajukan pendaftaran sidang, (b) persetujuan kesiapan sidang oleh Dosen Pembimbing, maupun (c) validasi/persetujuan pendaftaran sidang oleh pihak prodi/Admin.

### Risiko Jika Tidak Diakomodasi
- Sistem dapat menampilkan status `MEMENUHI` (`US-06`) dan mengekspor PDF (`US-16`), tetapi tidak memiliki status akhir yang menandai bahwa mahasiswa tersebut telah resmi **mengajukan sidang** dan **disetujui siap sidang** di dalam alur SITA.

### Rekomendasi Tanpa Menambah Scope Sepihak
1. **Penempatan & Integrasi dengan Fitur yang Ada:** Jika stakeholder menginginkan penutupan siklus hingga pengajuan sidang dalam MVP, integrasikan pengajuan sidang langsung di atas **3 komponen yang sudah ada** tanpa membangun sistem penjadwalan ruang/penguji sidang yang rumit:
   - Syarat buka pengajuan = status kelayakan `US-06` (`MEMENUHI`) + semua revisi mayor `US-15` berstatus `Selesai` + draf final `US-14` terunggah.
   - Aksi pengajuan = persetujuan kesiapan dari Dosen Pembimbing & pencatatan status "Siap / Diajukan Sidang" pada progres `US-17`.
2. **Rekomendasi Penempatan Sprint:** Bila disetujui, ditempatkan di **akhir Sprint 4 atau awal Sprint 5** (bersama `US-16` & `US-17`) karena bergantung penuh pada `US-06`, `US-12`, `US-14`, dan `US-15`.

---

## 3. Celah Teknis & Operasional Lain yang Memengaruhi Alur End-to-End

| No | Celah yang Ditemukan | Dampak terhadap Sprint 3–5 | Rekomendasi Penyesuaian |
| :---: | :--- | :--- | :--- |
| **1** | **Divergensi Branch `main` (`US-06`) dan `origin/backend` (`PR #35` `US-07`–`US-10`)** | Backend Sprint 2 ada di `origin/backend` tanpa `US-06`, sedangkan `main` punya `US-06` tanpa `US-07`–`US-10`. Sprint 3 tidak dapat berjalan di atas dua skema Prisma yang berbeda. | Segera rekonsiliasi `main` dan `backend` (serta merge PR `#36` setelah review) sebagai langkah teknis pertama sebelum pengerjaan `US-11`. |
| **2** | **Frontend UI Sprint 2 (`US-07`–`US-10`) Belum Ada** | Backend `US-07`–`US-10` (PR `#35`) sudah di-merge ke `origin/backend`, namun mahasiswa dan dosen belum memiliki antarmuka UI untuk mengatur ketersediaan, mengajukan/menyetujui jadwal, atau melihat notifikasi `US-10`. | Pastikan Frontend menyediakan UI penjadwalan sederhana & lonceng notifikasi (agar trigger feedback `US-12` &rarr; `US-10` dapat terlihat dan diuji pada `US-18`). |
| **3** | **Terputusnya `ScheduleRequest` (`US-08`/`US-09`) dengan `Session` (`US-06`/`US-11`)** | Di PR `#35`, persetujuan jadwal menghasilkan `ScheduleRequest.status = APPROVED`, sedangkan `US-06` dan `US-11` membaca tabel `sessions`. Tanpa penghubung, jadwal yang disetujui tidak otomatis muncul di form catatan bimbingan. | Tambahkan relasi opsional `scheduleRequestId` pada `Session` saat implementasi `US-11` (sekaligus menjaga agar sesi bimbingan di luar jadwal online tetap bisa dicatat langsung). |
| **4** | **Belum Ada Role Terpisah untuk Kaprodi / Koordinator TA** | `UserRole` saat ini hanya `ADMIN`, `SUPERVISOR`, `STUDENT`. `US-05` & `US-06` saat ini menggunakan peran `ADMIN`. | Jika stakeholder menyetujui pemisahan peran **Kaprodi** (terutama untuk proposal/sidang), lakukan penyesuaian RBAC (`US-02`) terlebih dahulu; jika tidak disetujui, biarkan tetap menggunakan 3 peran (`ADMIN`, `SUPERVISOR`, `STUDENT`) agar scope MVP tetap terkendali. |
| **5** | **Kompleksitas `US-13` ("ala Google Docs") & Storage `US-14`** | Komentar inline di dalam file PDF/DOCX membutuhkan viewer & anchor engine yang berat dan berisiko menggagalkan target Sprint 3–4. | Sesuaikan implementasi `US-13` menjadi komentar diskusi terstruktur per versi dokumen/sesi, dan pastikan batas ukuran + kuota storage `US-14` disepakati sebelum implementasi. |
