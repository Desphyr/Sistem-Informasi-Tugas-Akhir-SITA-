# Urutan Eksekusi User Story SITA — Sprint 3 s.d. Sprint 5

**Tanggal:** 21 Desember 2026  
**Prinsip Penyusunan:** Urutan didasarkan pada **dependensi data dan nilai alur bisnis inti**, bukan sekadar nomor urut Issue. Setiap role dapat mulai bekerja secara terkoordinasi mengikuti urutan di bawah ini.

---

## 1. Rekomendasi Prioritas Awal (Setelah Sprint 2)

### User Story Pertama yang Harus Segera Dikerjakan: **`US-11` (Pencatatan hasil dan tindak lanjut bimbingan)**, langsung disambung **`US-12` (Verifikasi catatan bimbingan & feedback dosen)**

**Alasan Teknis & Bisnis Mengapa `US-11` Menjadi Prioritas #1:**
1. **Menghidupkan Fitur `US-06` yang Sudah Selesai di `main`:** `US-06` sudah mengevaluasi `sessions.isVerified` dan `sessions.logbookNotes`, namun saat ini belum ada endpoint/UI untuk membuat atau memverifikasi sesi. Tanpa `US-11` &rarr; `US-12`, indikator kelayakan bimbingan selalu mandek di `BELUM_MEMENUHI`.
2. **Menjadi Jangkar untuk Seluruh Fitur Sprint 3–5:** Dokumen (`US-14`), komentar (`US-13`), revisi (`US-15`), ekspor PDF (`US-16`), notifikasi feedback (`US-10` — sesuai keputusan PR `#35`), dan monitoring progres (`US-17`) seluruhnya bergantung pada entitas `Session` yang tercatat dan terverifikasi.
3. **Tidak Tersandera UI Penjadwalan Sprint 2:** `US-11` hanya membutuhkan relasi `Supervision` (`US-05`) yang sudah tersedia. Catatan sesi dapat ditautkan ke `ScheduleRequest` yang disetujui (`US-09`) secara opsional, sehingga bimbingan nyata tetap dapat dicatat meskipun UI penjadwalan belum selesai atau bimbingan dilakukan secara langsung/ad-hoc.

> **Prasyarat Teknis Harian Hari ke-1 (DevOps & Backend):** Sinkronkan `main` (`59bb0c7`) dengan `origin/backend` (`f2b5347`, PR `#35`) serta review PR `#36` (`chore/devops-sprint-2`) agar seluruh tim bekerja di atas satu basis skema Prisma dan CI PostgreSQL yang sama.

---

## 2. Urutan Pengerjaan Konkret Sprint 3, 4, dan 5

| Urutan | Sprint | ID Story | Nama Ringkas | Alasan Posisi Urutan |
| :---: | :---: | :--- | :--- | :--- |
| **0** | Pra-Sprint 3 | *Sync & UI Gap* | Rekonsiliasi `main` + `backend` & selesaikan UI minimal Sprint 2 (`US-07`–`US-10`) jika diperlukan | Menghilangkan konflik skema migrasi (`US-06` di `main` vs `US-07..10` di `backend`). |
| **1** | **Sprint 3** | **`US-11`** | Pencatatan hasil dan tindak lanjut bimbingan | Fondasi data aktivitas bimbingan; langsung memakai `Supervision` (`US-05`). |
| **2** | **Sprint 3** | **`US-12`** | Verifikasi catatan bimbingan & feedback dosen | Menutup siklus bimbingan, memberi status sah `TERVERIFIKASI` untuk `US-06`, dan mengaktifkan trigger notifikasi `US-10`. |
| **3** | **Sprint 4** *(Backend skema/API dapat disiapkan di akhir Sprint 3)* | **`US-14`** | Upload dokumen tugas akhir berversi (PDF & DOCX) | Menyediakan artefak naskah berversi (`v1, v2, ...`) yang menjadi objek ulasan untuk komentar (`US-13`) dan perbaikan (`US-15`). |
| **4** | **Sprint 3–4** | **`US-13`** | Komentar dan feedback pada dokumen/sesi | Dapat dikaitkan langsung ke versi dokumen (`US-14`) dan/atau sesi (`US-11`/`US-12`); disarankan fokus komentar diskusi terstruktur agar realistis. |
| **5** | **Sprint 4** | **`US-15`** | Kategori status revisi & state machine | Mengelola tindak lanjut perbaikan naskah (`Ringan`, `Mayor`, `Lainnya`) yang merujuk pada sesi (`US-11`/`US-12`) dan versi dokumen (`US-14`). |
| **6** | **Sprint 4** | **`US-16`** | Ekspor riwayat / logbook bimbingan ke PDF | Hanya valid setelah catatan sesi terverifikasi (`US-12`) dan riwayat revisi (`US-15`) tersedia. |
| **7** | **Sprint 5** | **`US-17`** | Dashboard progres dan timeline tugas akhir | Mengagregasi data nyata dari `US-05`, `US-06`, `US-11`, `US-12`, `US-14`, dan `US-15`. |
| **8** | **Sprint 5** | **`US-18`** | Functional testing UC-01 s.d. UC-05, RBAC, & UAT | Validasi akhir seluruh sistem terintegrasi sebelum serah terima. |

---

## 3. Rincian Per-User Story (Sprint 3–5)

### Sprint 3 — Proses Bimbingan

#### 1) `US-11` — Pencatatan hasil dan tindak lanjut bimbingan (Issue `#8`)
- **Tujuan Bisnis:** Mendokumentasikan setiap sesi bimbingan (hasil diskusi, arahan dosen, tindak lanjut) oleh mahasiswa agar riwayat bimbingan terstruktur tanpa membebani pencatatan manual dosen.
- **Dependensi:** `US-01`, `US-02`, `US-03`, `US-05` *(wajib)*; `US-08`/`US-09` *(opsional — tautan `scheduleRequestId` bila sesi berasal dari jadwal yang disetujui)*.
- **Backend:**
  - Perluas model `Session` (status verifikasi catatan: `MENUNGGU_VERIFIKASI`, `TERVERIFIKASI`, `PERLU_PERBAIKAN`, field diskusi/arahan/tindak lanjut, timestamp & `submittedById`, serta relasi opsional ke `ScheduleRequest`).
  - Endpoint: `POST /api/student/sessions` (buat/submit catatan), `PATCH /api/student/sessions/:id` (edit saat `PERLU_PERBAIKAN`), `GET /api/student/sessions` & `GET /api/lecturer/students/:studentId/sessions`.
  - Audit log (`US-03`) & validasi kepemilikan `Supervision` (`NFR-01`).
- **Frontend:**
  - Formulir pencatatan hasil bimbingan pada Portal Mahasiswa (bisa dibuka dari jadwal `APPROVED` atau buat catatan sesi langsung).
  - Daftar riwayat sesi mahasiswa beserta badge status (`Menunggu Verifikasi`, `Perlu Perbaikan`, `Terverifikasi`) dan penanganan loading/error/empty state.
- **QA:**
  - Uji mahasiswa hanya bisa membuat/mengedit catatan pada bimbingannya sendiri (`403` jika milik mahasiswa lain).
  - Uji edit hanya diizinkan saat `MENUNGGU_VERIFIKASI` / `PERLU_PERBAIKAN`, ditolak (`409`) jika sudah `TERVERIFIKASI`.
- **DevOps:** Tidak ada infrastruktur baru; pastikan migrasi skema berjalan di CI PostgreSQL.
- **Kriteria Selesai (DoD):** Mahasiswa dapat mengisi Hasil Diskusi, Arahan Dosen, dan Rencana Tindak Lanjut; status otomatis `MENUNGGU_VERIFIKASI`; identitas & waktu tersimpan; lulus unit + integration test & UI terhubung penuh.

#### 2) `US-12` — Verifikasi catatan bimbingan & feedback dosen (Issue `#9`)
- **Tujuan Bisnis:** Mengesahkan catatan mahasiswa oleh dosen pembimbing dan memberikan feedback tertulis agar progres logbook valid untuk syarat `US-06`.
- **Dependensi:** `US-11` *(wajib)*; terhubung ke `US-06` & `US-10` (notifikasi feedback).
- **Backend:**
  - Endpoint `PATCH /api/lecturer/sessions/:id/verify` dengan keputusan `TERVERIFIKASI` atau `PERLU_PERBAIKAN`, field `supervisorFeedback`, `verifiedById`, dan `verifiedAt`.
  - Sinkronkan flag `Session.isVerified` & `Session.logbookNotes` agar kalkulasi `US-06` langsung akurat.
  - Catat perubahan status di `ChangeLog` (`US-03`) dan kirim notifikasi in-app (`Notification` dari `US-10`) ke mahasiswa dalam transaksi yang sama.
- **Frontend:**
  - Antrean catatan "Menunggu Verifikasi" pada Portal Dosen (`SupervisorDashboardPage` / halaman detail mahasiswa).
  - Form review dosen: baca diskusi/arahan/tindak lanjut, isi Feedback, klik **Verifikasi** atau **Minta Perbaikan**.
  - Update tampilan indikator kelayakan `US-06` di portal Dosen & Mahasiswa secara real-time setelah verifikasi.
- **QA:**
  - Uji hanya dosen pembimbing sah dari mahasiswa terkait yang dapat memverifikasi (`403` untuk dosen lain / mahasiswa).
  - Uji verifikasi menaikkan hitungan sesi terverifikasi `US-06` dan memicu notifikasi `US-10`, sementara status `PERLU_PERBAIKAN` tidak dihitung sebagai sesi terverifikasi dan mengizinkan mahasiswa menyunting ulang (`US-11`).
- **DevOps:** Tidak ada perubahan tambahan.
- **Kriteria Selesai (DoD):** Dosen dapat menetapkan `TERVERIFIKASI` / `PERLU_PERBAIKAN` beserta feedback; `ChangeLog` merekam nilai lama & baru; progres `US-06` mahasiswa otomatis ter-update.

#### 3) `US-13` — Komentar dan feedback pada dokumen/sesi (Issue `#24`)
- **Tujuan Bisnis:** Memungkinkan dosen dan mahasiswa berdiskusi secara spesifik pada materi draf atau catatan bimbingan yang sedang ditinjau.
- **Dependensi:** `US-11`/`US-12` *(konteks sesi)* dan `US-14` *(konteks versi dokumen — agar komentar terikat pada versi dokumen tertentu)*.
- **Catatan Urutan:** Desain kontrak & tabel `document_comments` disiapkan pada akhir Sprint 3 (mendukung komentar pada sesi/draf), lalu dihubungkan ke versi dokumen unggahan `US-14` pada awal Sprint 4.
- **Backend:**
  - Model `DocumentComment` (`id`, `documentId` / `sessionId`, `authorId`, `parentId` untuk balasan, `sectionRef` opsional mis. halaman/bab, `body`, `createdAt`).
  - Endpoint `GET` & `POST` komentar pada resource dokumen/sesi dengan validasi akses hanya peserta bimbingan terkait (`NFR-01`).
- **Frontend:** Panel thread komentar & balasan di tampilan detail dokumen/sesi untuk Mahasiswa dan Dosen.
- **QA:** Uji balasan komentar tampil terurut, akses lintas bimbingan ditolak (`403`), dan input komentar kosong ditolak (`400`).
- **DevOps:** Tidak ada kebutuhan tambahan.
- **Kriteria Selesai (DoD):** Dosen dapat memberi komentar dan mahasiswa dapat membalas pada dokumen/sesi terkait dengan jejak waktu dan penulis yang jelas.

---

### Sprint 4 — Dokumen dan Revisi Tugas Akhir

#### 4) `US-14` — Upload dokumen tugas akhir dengan pengelolaan versi (Issue `#10`)
- **Tujuan Bisnis:** Menyatukan pengunggahan draf naskah dalam satu alur berversi (`v1, v2, v3, ...`) sehingga tidak terjadi kebingungan versi ganda antara dosen dan mahasiswa.
- **Dependensi:** `US-05` *(wajib)*, `US-11`/`US-12` *(tautan opsional ke sesi bimbingan)*.
- **Backend:**
  - Perluas model `Document`: `versionNumber` (auto-increment per `supervisionId` + kategori/alur utama), `documentType`, `fileSize`, `checksum`/metadata, `sessionId` opsional.
  - Endpoint `POST /api/student/documents` (upload multipart/storage), `GET /api/supervisions/:id/documents` (daftar riwayat versi), dan `GET /api/documents/:id/download`.
  - Validasi ketat ekstensi & MIME (`PDF` dan `DOCX` saja) dan batas ukuran (mis. maks. 20 MB per berkas).
- **Frontend:** Komponen unggah draf (progress upload, validasi tipe/ukuran sebelum kirim), daftar riwayat versi `v1, v2, ...`, serta tombol unduh/tinjau bagi Mahasiswa dan Dosen.
- **QA:** Uji tolak file selain `.pdf`/`.docx` (`400`), tolak file > batas ukuran (`413`/`400`), urutan versi otomatis `v1` &rarr; `v2` &rarr; `v3`, versi lama tetap bisa diunduh, dan isolasi akses (`403`).
- **DevOps:** **Wajib menyiapkan konfigurasi Object Storage / Supabase Storage** (atau volume persisten yang aman), env variable bucket/key, dan kebijakan batas kapasitas storage sebelum fitur di-deploy ke staging/production.
- **Kriteria Selesai (DoD):** Mahasiswa dapat mengunggah PDF/DOCX, versi bertambah otomatis, riwayat versi lama dapat dibuka, dan file terisolasi sesuai peran.

#### 5) `US-15` — Kategori status revisi dan state machine (Issue `#11`)
- **Tujuan Bisnis:** Memastikan setiap poin perbaikan dari dosen memiliki kategori urgensi jelas dan siklus pengerjaan yang terlacak hingga selesai.
- **Dependensi:** `US-12` *(arahan sesi)* dan `US-14` *(tautan draf perbaikan — mahasiswa mengunggah versi draf baru saat mengajukan review revisi)*.
- **Backend:**
  - Perluas `RevisionItem`: tambahkan `category` (`RINGAN`, `MAYOR`, `LAINNYA`), `supervisionId`, opsional `documentId` / `sessionId`, `notes`, dan transisi status (`BELUM_DIKERJAKAN` / `OPEN` &rarr; `DIKERJAKAN` / `IN_PROGRESS` &rarr; `MENUNGGU_REVIEW` &rarr; `SELESAI` / `COMPLETED`).
  - Terapkan validasi **state machine** di service (menolak transisi ilegal dengan `409 Conflict` serta membatasi siapa yang boleh mengubah tiap transisi: mahasiswa ke `DIKERJAKAN` / `MENUNGGU_REVIEW`; dosen ke `SELESAI` atau mengembalikan ke `DIKERJAKAN`).
  - Catat setiap perubahan kategori & status ke `ChangeLog` (`US-03`).
- **Frontend:**
  - Form tambah item revisi dengan pilihan kategori (`Ringan`, `Mayor`, `Lainnya`) pada Portal Dosen.
  - Papan/daftar revisi dengan filter kategori & status, tombol aksi mahasiswa ("Tandai Dikerjakan" / "Ajukan Review" + tautkan draf `US-14`), dan tombol konfirmasi Dosen ("Selesai" / "Kembalikan").
- **QA:** Uji semua transisi valid dan seluruh transisi ilegal (`409`), uji mahasiswa tidak dapat langsung mengubah status menjadi `SELESAI` (`403`), dan uji pencatatan `ChangeLog`.
- **DevOps:** Tidak ada kebutuhan tambahan.
- **Kriteria Selesai (DoD):** Kategori revisi dan state machine berjalan ketat di backend & UI, setiap perubahan tercatat di audit log, dan revisi terbuka/selesai tampil akurat.

#### 6) `US-16` — Export riwayat atau logbook bimbingan dalam PDF (Issue `#25`)
- **Tujuan Bisnis:** Menyediakan berkas rekap resmi logbook bimbingan yang dapat dicetak mahasiswa untuk keperluan administrasi sidang.
- **Dependensi:** `US-05`, `US-06`, `US-11`, `US-12` *(hanya mengekspor sesi yang sudah `TERVERIFIKASI`)*.
- **Backend / Frontend:**
  - Endpoint `GET /api/student/supervision/logbook-export` (mengembalikan data terverifikasi lengkap: profil mahasiswa, NIM, judul TA, dosen pembimbing, daftar sesi terverifikasi, tanggal, topik, feedback, timestamp verifikasi) **atau** generate PDF langsung di server (`application/pdf`).
  - Di Frontend, tombol **"Ekspor PDF"** yang merender/mengunduh tata letak siap cetak (*print-ready*) dengan kop resmi, tabel sesi terverifikasi, dan kolom pengesahan.
- **QA:** Uji hanya sesi `TERVERIFIKASI` yang masuk ke dokumen ekspor (sesi menunggu verifikasi/perlu perbaikan tidak dianggap sah), tata letak cetak rapi, dan mahasiswa lain tidak dapat mengakses (`403`).
- **DevOps:** Jika generate PDF di backend, pastikan library PDF kompatibel dengan `backend/Dockerfile` (`node:22-alpine`); jika render client-side/print stylesheet, tidak butuh dependensi server tambahan.
- **Kriteria Selesai (DoD):** Mahasiswa dapat mengunduh/mencetak PDF logbook berisi data bimbingan terverifikasi yang akurat sesuai data sistem.

---

### Sprint 5 — Monitoring dan Penyelesaian Proses

#### 7) `US-17` — Dashboard visual progres dan timeline tugas akhir (Issue `#12`)
- **Tujuan Bisnis:** Menyediakan *single source of truth* perkembangan tugas akhir mahasiswa bagi Mahasiswa, Dosen Pembimbing, (dan monitoring Admin/Kaprodi) berdasarkan aktivitas nyata.
- **Dependensi:** `US-05`, `US-06`, `US-11`, `US-12`, `US-14`, `US-15` *(membaca data agregat dari seluruh proses sebelumnya, bukan tabel input manual)*.
- **Backend:**
  - Endpoint agregasi progres (memperluas `GET /api/student/supervision` & `GET /api/lecturer/students` atau endpoint khusus `/api/supervisions/:id/timeline`) yang menghitung:
    - Tahap milestone/checkpoint aktif (Penetapan Pembimbing & Judul &rarr; Kuota Sesi & Logbook `US-06` &rarr; Draf Terunggah `US-14` &rarr; Penyelesaian Revisi `US-15`).
    - Jumlah sesi terverifikasi vs minimal `US-06`, jumlah revisi terbuka vs selesai, versi dokumen terbaru, dan daftar kronologis aktivitas (sesi, verifikasi, draf, revisi).
- **Frontend:**
  - Tampilan visual **Progress Bar & Timeline Tahapan** + daftar rekap kronologis pada Portal Mahasiswa (`StudentDashboardPage`) dan ringkasan progres per mahasiswa pada Portal Dosen (`SupervisorDashboardPage`).
  - Responsif untuk desktop dan ponsel (`NFR-04`).
- **QA:** Uji angka progres berubah otomatis saat sesi diverifikasi (`US-12`), draf diunggah (`US-14`), atau revisi diselesaikan (`US-15`); uji responsivitas viewport mobile & desktop; uji isolasi data (`NFR-01`).
- **DevOps:** Tidak ada kebutuhan tambahan.
- **Kriteria Selesai (DoD):** Seluruh indikator progres bersumber 100% dari database aktivitas nyata, responsif di desktop/mobile, dan terisolasi per peran.

#### 8) `US-18` — Functional testing UC-01 s.d. UC-05, RBAC, dan UAT (Issue `#16`)
- **Tujuan Bisnis:** Membuktikan keandalan seluruh proses bisnis utama SITA dari awal sampai akhir sebelum serah terima MVP.
- **Dependensi:** Seluruh User Story `US-00` s.d. `US-17` selesai dan terintegrasi di `main`.
- **Backend:** Perbaikan bug hasil temuan regresi/UAT dan kelengkapan suite automated test terhadap PostgreSQL live.
- **Frontend:** Perbaikan bug UI/UX hasil uji kegunaan lintas perangkat.
- **QA (Pemilik Utama):**
  - Eksekusi test suite fungsional end-to-end (`UC-01` penjadwalan, `UC-02` bimbingan & verifikasi, `UC-03` dokumen & revisi, kepatuhan `US-06`, `UC-05` audit log).
  - Uji penetrasi/isolasi hak akses antar-role (`ADMIN`, `SUPERVISOR`, `STUDENT`).
  - Fasilitasi sesi **UAT** dengan perwakilan dosen dan mahasiswa serta pengumpulan bukti/berita acara serah terima.
- **DevOps:** Pastikan staging/demo environment stabil (`GET /health` `200 OK`), data seed aman tersedia, dan CI hijau pada commit rilis UAT.
- **Kriteria Selesai (DoD):** 100% skenario uji kritis lulus pada PostgreSQL live, 0 bug kritis/blocker tersisa, dan dokumen UAT ditandatangani.

---

## 4. Pekerjaan Paralel Antar-Role (Mulai Sprint 3)

| Fase | Backend Developer | Frontend Developer | QA Engineer | DevOps Engineer |
| :--- | :--- | :--- | :--- | :--- |
| **Gelombang 1** *(Awal Sprint 3)* | Sinkronkan `main`/`backend` + API `US-11` & `US-12` (sesi + verifikasi + trigger notif `US-10`) | Perbaiki bug modal Sprint 1 + bangun UI minimal Sprint 2 (`US-07`–`US-09`) **atau** langsung UI `US-11`/`US-12` | Siapkan test case `US-11`–`US-12` & verifikasi DB live untuk `US-01`–`US-06` | Review/merge PR `#36` (PostgreSQL CI) & siapkan env storage untuk `US-14` |
| **Gelombang 2** *(Akhir Sprint 3 – Awal Sprint 4)* | API `US-14` (upload dokumen berversi) & `US-13` (komentar) | Integrasi UI `US-11` & `US-12` + bangun UI `US-14` & panel komentar `US-13` | Uji integrasi `US-11`–`US-12` -> `US-06` -> notif `US-10` | Konfigurasi bucket/volume storage & batas ukuran upload (reverse proxy / server) |
| **Gelombang 3** *(Tengah – Akhir Sprint 4)* | API `US-15` (state machine revisi) & `US-16` (data/PDF ekspor logbook) | UI papan revisi `US-15` + fitur Ekspor PDF `US-16` | Uji state machine `US-15`, validasi file `US-14`, & PDF `US-16` | Pantau stabilitas CI/CD dan staging deployment |
| **Gelombang 4** *(Sprint 5)* | Endpoint agregasi `US-17` & perbaikan bug UAT | Dashboard visual progres/timeline `US-17` + polish responsif (`NFR-04`) | Jalankan full E2E `US-18`, uji keamanan RBAC, & koordinasi UAT | Siapkan environment demo/UAT dan verifikasi kesiapan rilis |
