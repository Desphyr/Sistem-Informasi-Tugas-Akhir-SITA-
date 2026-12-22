# Revisi & Pemetaan Ulang User Story SITA (US-00 s.d. US-18 + Usulan Baru)

**Tanggal:** 21 Desember 2026  
**Acuan:** Audit Issue `#1`–`#25`, PR `#26`–`#36`, dan Evaluasi Diskusi 15 Desember 2026  
**Prinsip Revisi:** ID User Story lama (`US-00`–`US-18`) **dipertahankan** agar histori GitHub tidak rusak. Penambahan proses inti yang sebelumnya hilang diajukan dengan ID lanjutan (`US-19` s.d. `US-22`) untuk disetujui stakeholder terlebih dahulu.

---

## 1. Ringkasan Pemetaan US-00 s.d. US-18

| ID | Issue | Status Saat Ini | Keputusan Pemetaan | Ringkasan Perubahan |
| :--- | :--- | :--- | :--- | :--- |
| **US-00** | `#15` (Closed) | Selesai (`main`) | **Pertahankan** | Catat keselarasan terhadap PR `#26` (centang AC dokumentasi di repo). |
| **US-01** | `#1` (Closed) | Selesai (`main`) | **Pertahankan + Catatan Hardening** | Pertahankan AC; tambah catatan teknis audit (`requireAuth` fail-closed, `503` DB mati). |
| **US-02** | `#2` (Closed) | Selesai (`main`) | **Pertahankan + Perlu Perluasan Role** | Pertahankan sebagai dasar RBAC; kelak diperluas untuk mencakup peran `KAPRODI` setelah disetujui. |
| **US-03** | `#13` (Closed) | Selesai (`main`) | **Pertahankan** | Pastikan event proposal, persetujuan pembimbing, catatan sesi, dan pengajuan sidang juga tercatat saat modulnya dibangun. |
| **US-04** | `#3` (Closed) | Selesai (`main`) | **Pertahankan** | Sudah mencakup proteksi Admin default & akun aktif (`024de0b`); tetap di Admin. |
| **US-05** | `#4` (Closed) | Selesai (`main`) | **Revisi Scope & Relink ke US-20** | Tetap mencatat relasi `Supervision` & judul awal, namun penetapan oleh Admin menjadi pencatatan administratif atas persetujuan **Kaprodi** (`US-20`), bukan keputusan sepihak Admin. |
| **US-06** | `#22` (Closed) | Selesai parsial (`main`) | **Revisi Aktor & Dependensi** | Pisahkan aktor: **Admin** mengonfigurasi angka parameter, sedangkan **Kaprodi** memakai hasil validasi kelayakan untuk persetujuan sidang; ketergantungan penuh pada `US-11`/`US-12` diperjelas. |
| **US-07** | `#5` (Open) | Backend di PR `#35` (perlu revisi) | **Revisi Besar (Sederhanakan)** | Ubah dari slot harian tunggal menjadi **ketersediaan berulang/multi-minggu** + status `CLOSED` + dukungan moda `ONLINE`/`OFFLINE`. |
| **US-08** | `#6` (Open) | Backend di PR `#35` (perlu revisi) | **Revisi Besar (Sederhanakan)** | Ubah dari reservasi pengunci slot kaku menjadi **permintaan jadwal sederhana** (pilih ketersediaan atau usul waktu + topik + moda `ONLINE`/`OFFLINE`) tanpa penguncian durasi ketat. |
| **US-09** | `#7` (Open) | Backend di PR `#35` (perlu revisi) | **Revisi Deskripsi & AC** | Dosen dapat Setuju (sertakan link/lokasi `ONLINE`/`OFFLINE`), Tolak, atau Usul Waktu Lain; persetujuan jadwal memfasilitasi pembuatan/penautan sesi bimbingan secara fleksibel. |
| **US-10** | `#23` (Open) | Backend parsial di PR `#35` | **Dipecah / Disederhanakan** | Fokuskan `US-10` pada **Target Progres & Notifikasi In-App** (hapus klaim email di MVP); trigger notifikasi feedback/verifikasi bergantung pada `US-12`, dan target jadwal menjadi bagian indikator ringan. |
| **US-11** | `#8` (Open) | Belum dikerjakan | **Naik Prioritas (Must Have Inti)** | Pindahkan ke prioritas tertinggi setelah Proposal & Pembimbing; catat sesi langsung tanpa wajib melewati booking online (`US-08`) agar sesi mendadak tetap tercatat. |
| **US-12** | `#9` (Open) | Belum dikerjakan | **Naik Prioritas (Must Have Inti)** | Jadikan satu paket inti bersama `US-11`; verifikasi dosen langsung memberi nilai pada checkpoint bimbingan & kelayakan `US-06`. |
| **US-13** | `#24` (Open) | Belum dikerjakan | **Revisi Besar (Turunkan Kompleksitas)** | Ubah dari *"komentar inline ala Google Docs"* menjadi **komentar diskusi terstruktur per versi dokumen / sesi / revisi** (dan selaraskan di bawah `EPIC E` atau diskusi draf). |
| **US-14** | `#10` (Open) | Belum dikerjakan | **Revisi Alur Kanonik & Storage** | Tetapkan **1 alur dokumen draf berversi** (`v1, v2, ...`) per bimbingan (bukan duplikat antara modul sesi & revisi), lengkap dengan batas ukuran & kuota storage. |
| **US-15** | `#11` (Open) | Belum dikerjakan | **Pertahankan + Hubungkan ke Dokumen** | Pertahankan kategori (`Ringan`, `Mayor`, `Lainnya`) & state machine (`Belum dikerjakan` &rarr; `Dikerjakan` &rarr; `Menunggu review` &rarr; `Selesai`), hubungkan ke versi dokumen `US-14`. |
| **US-16** | `#25` (Open) | Belum dikerjakan | **Pertahankan (Deferred / Could Have)** | Tetap pasca-alur inti selesai sebagai rekap cetak logbook terverifikasi untuk syarat administrasi sidang. |
| **US-17** | `#12` (Open) | Belum dikerjakan | **Revisi Judul & AC (Fokus Checkpoint)** | Konsolidasikan agar `US-17` menjadi **Dashboard Checkpoint, Progress Bar Terukur, & Riwayat Kronologis** yang bersumber langsung dari aktivitas nyata (`US-19` s.d. `US-15`). |
| **US-18** | `#16` (Open) | Belum dikerjakan | **Revisi Cakupan Uji** | Perbarui cakupan dari `UC-01..UC-05` agar mencakup seluruh alur inti baru (Proposal &rarr; Pembimbing &rarr; Bimbingan &rarr; Revisi &rarr; Checkpoint &rarr; Sidang) & isolasi peran (`ADMIN`, `KAPRODI`, `SUPERVISOR`, `STUDENT`). |

---

## 2. Rincian Perubahan Deskripsi, Acceptance Criteria, & Dependensi

### Revisi US-05 (`#4`) — Pencatatan & Aktivasi Relasi Pembimbing
- **Perubahan Deskripsi:** Pencatatan relasi dosen pembimbing dan judul sementara dilakukan setelah permintaan mahasiswa disetujui **Kaprodi** (`US-20`), atau dicatat oleh Admin berdasarkan keputusan resmi Kaprodi (proses *off-system*).
- **Acceptance Criteria Tambahan:**
  - Relasi `Supervision` menyimpan referensi persetujuan Kaprodi (atau catatan SK bila diinput Admin dari keputusan rapat prodi).
  - Admin tidak lagi menginisiasi penetapan pembimbing tanpa dasar persetujuan Kaprodi.
- **Dependensi:** Bergantung pada `US-19` (Proposal disetujui) dan `US-20` (Persetujuan pembimbing oleh Kaprodi) untuk alur on-system penuh.

### Revisi US-06 (`#22`) — Parameter Wajib & Validasi Kelayakan
- **Perubahan Deskripsi:** **Admin** mengelola konfigurasi parameter minimal bimbingan (jumlah sesi terverifikasi dan kewajiban keterisian logbook); sistem mengevaluasi kelayakan secara otomatis dari catatan bimbingan terverifikasi (`US-11`/`US-12`) sebagai dasar pemeriksaan pengajuan sidang (`US-21`).
- **Acceptance Criteria Tambahan:**
  - Aktor pengatur parameter adalah `ADMIN` (terpisah dari keputusan akademik `KAPRODI`).
  - Status kelayakan menghitung sesi nyata yang berstatus `TERVERIFIKASI` dan memiliki catatan hasil bimbingan terisi.
- **Dependensi:** Membutuhkan `US-11` dan `US-12` agar data sesi terverifikasi dapat dihasilkan di sistem.

### Revisi US-07 (`#5`) — Ketersediaan Jadwal Multi-Minggu Dosen
- **Deskripsi Baru:** Sebagai Dosen Pembimbing, saya ingin mengatur ketersediaan waktu bimbingan untuk beberapa minggu ke depan (misalnya pola hari/jam rutin dalam rentang tanggal) serta dapat menutup jadwal tertentu dengan status `CLOSED`, agar mahasiswa mengetahui jadwal bimbingan yang realistis tanpa saya harus membuat slot satu per satu setiap hari.
- **Acceptance Criteria Baru:**
  - Dosen dapat membuat aturan/slot ketersediaan berlaku untuk rentang beberapa minggu ke depan (misal per hari dalam minggu selama N minggu) sekaligus maupun satuan.
  - Dosen dapat menetapkan moda bimbingan yang didukung (`ONLINE`, `OFFLINE`, atau `HYBRID`) dan informasi lokasi/tautan default.
  - Dosen dapat menutup tanggal/slot tertentu menjadi `CLOSED` (atau membuka kembali) tanpa menghapus riwayat permintaan yang sudah lewat.
  - Sistem menampilkan status ketersediaan (`OPEN` / `CLOSED`) dan daftar permintaan jadwal yang terkait pada slot/tanggal tersebut kepada dosen.
- **Dependensi:** `US-02`, `US-05`.

### Revisi US-08 (`#6`) — Permintaan Jadwal Bimbingan Sederhana
- **Deskripsi Baru:** Sebagai Mahasiswa bimbingan, saya ingin melihat status ketersediaan jadwal dosen pembimbing dan mengajukan permintaan jadwal bimbingan sederhana (online/offline) beserta topik diskusi, agar koordinasi pertemuan bimbingan lebih jelas tanpa terkendala aturan reservasi kaku.
- **Acceptance Criteria Baru:**
  - Mahasiswa dapat melihat daftar ketersediaan dosen (`OPEN` / `CLOSED`) dan ringkasan informasi pemesanan (tanpa membocorkan topik/data privat mahasiswa lain sesuai `NFR-01`).
  - Mahasiswa dapat mengirim permintaan jadwal dengan memilih ketersediaan dosen atau mengusulkan waktu alternatif, memilih moda (`ONLINE` / `OFFLINE`), dan mengisi topik bimbingan (min. 3 karakter).
  - Sistem mencegah duplikasi permintaan yang persis sama dari mahasiswa yang sama pada waktu yang sama (anti-spam), **namun tidak melakukan penguncian slot kaku** yang menghalangi fleksibilitas durasi atau beberapa permintaan wajar di rentang waktu dosen.
  - Mahasiswa dapat membatalkan permintaannya sendiri selama masih `PENDING`.
- **Dependensi:** `US-05`, `US-07`.

### Revisi US-09 (`#7`) — Keputusan Permintaan Jadwal oleh Dosen
- **Deskripsi Baru:** Sebagai Dosen Pembimbing, saya ingin menyetujui, menolak, atau mengusulkan jadwal ulang permintaan bimbingan mahasiswa disertai informasi online/offline, agar pertemuan bimbingan terkonfirmasi dengan mudah.
- **Acceptance Criteria Baru:**
  - Dosen melihat daftar permintaan jadwal masuk dari mahasiswa bimbingannya.
  - Dosen dapat memilih **Setuju** (dengan catatan/link meeting untuk `ONLINE` atau ruangan untuk `OFFLINE`), **Tolak** (wajib alasan), atau **Usul Jadwal Ulang** (wajib alasan + waktu usulan).
  - Jika Usul Jadwal Ulang, mahasiswa dapat menerima atau mengajukan waktu baru; jika Setuju, status menjadi `APPROVED` dan dapat langsung digunakan sebagai dasar pencatatan sesi bimbingan (`US-11`).
- **Dependensi:** `US-08`.

### Revisi US-10 (`#23`) — Target Tahapan & Notifikasi In-App Sederhana
- **Deskripsi Baru:** Sebagai Dosen dan Mahasiswa, saya ingin menetapkan target waktu bimbingan serta menerima notifikasi pengingat di dalam aplikasi (in-app) untuk tenggat target, perubahan status jadwal, dan hasil verifikasi/feedback bimbingan.
- **Acceptance Criteria Baru:**
  - Mahasiswa/Dosen dapat membuat, memperbarui, menandai selesai (`COMPLETED`), atau menghapus target tanggal pada bimbingan terkait.
  - Notifikasi in-app muncul untuk: permintaan/keputusan jadwal (`US-08`/`US-09`), pengingat target `OPEN` mendekati tenggat, dan verifikasi/feedback bimbingan (ketika `US-12` tersedia).
  - Target berstatus `COMPLETED` otomatis tidak memunculkan pengingat baru.
  - Pengiriman email dikeluarkan dari cakupan wajib MVP (`Could Have` / di luar PR `#35`).
- **Dependensi:** `US-05`; trigger feedback bergantung pada `US-12`.

### Revisi US-11 (`#8`) & US-12 (`#9`) — Pencatatan & Verifikasi Hasil Bimbingan
- **Perubahan Kunci `US-11`:**
  - Mahasiswa dapat mencatat hasil bimbingan baik yang berasal dari jadwal yang disetujui (`US-09`) **maupun sesi bimbingan langsung/ad-hoc** yang disepakati dengan dosen (agar proses *off-system* tetap tercatat on-system).
  - Wajib mencatat: tanggal/waktu sesi, moda (`ONLINE`/`OFFLINE`), topik/ringkasan diskusi, arahan dosen, rencana tindak lanjut, serta referensi versi dokumen bila ada.
  - Setiap catatan memiliki ID unik & audit trail sehingga dapat ditelusuri.
- **Perubahan Kunci `US-12`:**
  - Dosen dapat meninjau catatan berstatus `MENUNGGU_VERIFIKASI`, memberikan **Feedback Resmi**, lalu menetapkan status `TERVERIFIKASI` atau `PERLU_PERBAIKAN`.
  - Catatan `TERVERIFIKASI` otomatis menambah hitungan sesi terverifikasi pada checkpoint dan `US-06`, serta memicu notifikasi in-app ke mahasiswa (`US-10`).
- **Dependensi:** `US-05` (wajib), `US-09` (opsional/terintegrasi).

### Revisi US-13 (`#24`) & US-14 (`#10`) — Dokumen Draf Berversi & Komentar Terstruktur
- **Perubahan Kunci `US-14`:**
  - Tetapkan **satu alur kanonik dokumen** per `Supervision`: unggah dokumen draf (`PDF` / `DOCX`) dengan penomoran versi otomatis (`v1`, `v2`, `v3`, ...) dan kategori dokumen (`PROPOSAL`, `DRAFT_TA`, `FINAL`).
  - Dokumen dapat ditautkan ke catatan sesi (`US-11`) atau butir revisi (`US-15`) tanpa menduplikasi file.
  - Terapkan batasan ukuran file (mis. maks. 15–20 MB) dan kuota total per bimbingan untuk menjaga kapasitas storage.
- **Perubahan Kunci `US-13`:**
  - Ganti *"komentar inline ala Google Docs"* menjadi **komentar diskusi berutas (thread komentar)** pada versi dokumen atau item revisi, sehingga tidak memerlukan PDF/DOCX viewer + text-anchoring engine yang kompleks.

### Revisi US-17 (`#12`) & US-18 (`#16`) — Checkpoint Progres & Pengujian Menyeluruh
- **US-17:** Gabungkan pemantauan **Progress Checkpoint terukur** (Proposal &rarr; Pembimbing &rarr; Bimbingan &rarr; Revisi &rarr; Siap Sidang) dengan **Riwayat Kronologis Bimbingan** dalam satu dashboard responsif (Mahasiswa, Dosen, dan monitoring Kaprodi).
- **US-18:** Cakup pengujian fungsional seluruh alur MVP terbaru (Proposal, Penetapan Pembimbing oleh Kaprodi, Pencatatan & Verifikasi Bimbingan, Dokumen & Revisi, Penjadwalan Sederhana, Checkpoint & Pengajuan Sidang), isolasi data 4 peran, dan UAT.

---

## 3. Usulan User Story Tambahan (Menutup Gap Proses Inti)

> **Catatan:** Seluruh User Story tambahan di bawah ini **berstatus USULAN** dan membutuhkan persetujuan stakeholder/dosen sebelum dibuatkan Issue resmi di GitHub.

| ID Usulan | Judul User Story | Aktor | Kriteria Penerimaan Ringkas | Dependensi |
| :--- | :--- | :--- | :--- | :--- |
| **US-19** *(Usulan)* | **Pengajuan & Persetujuan Proposal Tugas Akhir** | Mahasiswa & Kaprodi | (1) Mahasiswa mengajukan proposal (judul usulan, ringkasan, bidang, opsional file PDF); (2) Kaprodi meninjau daftar proposal masuk; (3) Kaprodi menyetujui (`APPROVED`), meminta perbaikan (`REVISION_REQUIRED`), atau menolak (`REJECTED`) dengan catatan; (4) Riwayat perubahan tercatat di `ChangeLog`. | `US-01`, `US-02`, `US-03` |
| **US-20** *(Usulan)* | **Permintaan & Persetujuan Dosen Pembimbing oleh Kaprodi** | Mahasiswa, Kaprodi, Admin | (1) Setelah/bersamaan dengan proposal, mahasiswa mengajukan pilihan calon dosen pembimbing; (2) Kaprodi melihat permintaan & jumlah mahasiswa bimbingan aktif tiap dosen; (3) Kaprodi menyetujui, menolak (wajib alasan), atau mengalihkan dosen pembimbing; (4) Persetujuan Kaprodi mengaktifkan relasi `Supervision` (atau dicatat oleh Admin bila diputuskan off-system). | `US-02`, `US-04`, `US-19` |
| **US-21** *(Usulan)* | **Pengajuan & Persetujuan Pendaftaran Sidang Tugas Akhir** | Mahasiswa, Dosen Pembimbing, Kaprodi | (1) Pengajuan sidang hanya terbuka jika syarat checkpoint & parameter `US-06` terpenuhi (atau dengan catatan pengecualian resmi); (2) Mahasiswa melampirkan referensi naskah final (`US-14`); (3) Dosen Pembimbing memberi persetujuan kesiapan bimbingan; (4) Kaprodi memberi persetujuan akhir kelayakan sidang. | `US-06`, `US-12`, `US-14`, `US-15` |
| **US-22** *(Usulan)* | **Pemisahan Peran & Portal Khusus Kaprodi** *(atau digabung ke US-02)* | Admin & Kaprodi | (1) Sistem mengenali peran `KAPRODI` secara eksplisit di backend RBAC dan frontend routing; (2) Admin tidak dapat mengambil keputusan akademik proposal/sidang; (3) Kaprodi dapat memantau progres & kepatuhan seluruh mahasiswa prodi tanpa akses mutasi akun sistem milik Admin. | `US-02`, `US-04` |

---

## 4. Pembagian Tanggung Jawab Tim (Sesuai Aturan Peran)

- **Product Manager (PM):** Menyempurnakan requirement, memfasilitasi persetujuan stakeholder atas `US-19`–`US-22` dan revisi `US-05`–`US-18`, menyusun acceptance criteria, dan menyelaraskan Sprint/Milestone di GitHub Project.
- **Backend Engineer:** Implementasi API, model/migrasi Prisma, business logic, transaksi & validasi (baru dieksekusi setelah requirement & schema disepakati).
- **Frontend Engineer:** Implementasi UI/UX per peran (`ADMIN`, `KAPRODI`, `SUPERVISOR`, `STUDENT`) dan integrasi API sesuai kontrak.
- **QA Engineer:** Menyusun skenario acceptance test per AC terbaru, pengujian isolasi peran (NFR-01), uji regresi PostgreSQL live, dan koordinasi UAT.
- **DevOps Engineer:** Memelihara pipeline CI/CD (PostgreSQL service), manajemen env/secret, konfigurasi storage dokumen, serta kesiapan deployment Vercel & backend Node.js.
