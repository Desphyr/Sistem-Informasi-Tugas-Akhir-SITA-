# Definisi Checkpoint & Indikator Progres Terukur SITA

**Tanggal:** 21 Desember 2026  
**Acuan:** Evaluasi Core Business Process SITA (15 Desember 2026) & `US-06`, `US-11`, `US-12`, `US-14`, `US-15`, `US-17`  
**Prinsip Utama:** Progres mahasiswa **tidak diinput secara manual sebagai persentase subjektif**, melainkan dihitung otomatis dari **aktivitas dan artefak nyata** yang tercatat dan terverifikasi di dalam sistem.

---

## 1. Peta Checkpoint Utama Siklus Tugas Akhir

| Tahap | Nama Checkpoint | Aktor Penentu | Sumber Data Sistem (Tabel / Entitas) | Kriteria Pencapaian (Done Criteria) | Status Checkpoint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CP-1** | **Proposal Diajukan & Disetujui** | Mahasiswa (ajukan), **Kaprodi** (setujui) | *Usulan:* `proposals` (status `APPROVED`) + `change_logs` | Proposal telah diajukan mahasiswa dan memperoleh status `APPROVED` dari Kaprodi (bukan sekadar draft/menunggu). | `BELUM` / `MENUNGGU` / `TERCAPAI` |
| **CP-2** | **Pembimbing Ditetapkan & Judul Aktif** | Kaprodi / Admin (pencatatan SK) | `supervisions` (`supervisorId`, `thesisTitle`, `thesisTitleStatus`) | Mahasiswa memiliki 1 relasi `Supervision` aktif dengan dosen pembimbing resmi dan judul minimal berstatus `PROVISIONAL`. | `BELUM` / `TERCAPAI` |
| **CP-3** | **Pemenuhan Kuota Sesi & Logbook Bimbingan** | Mahasiswa (catat), **Dosen** (verifikasi), Admin (parameter `US-06`) | `sessions` (`isVerified`, `logbookNotes`) + `supervision_parameters` (`minVerifiedSessions`, `requireLogbookNotes`) | Jumlah sesi yang berstatus `TERVERIFIKASI` (`isVerified = true`) `&gt;= minVerifiedSessions` **dan** seluruh sesi tersebut memiliki catatan hasil bimbingan lengkap bila `requireLogbookNotes = true`. | `BELUM_MEMENUHI` / `MEMENUHI` |
| **CP-4** | **Draf Naskah Terunggah & Terkendali** | Mahasiswa (unggah versi), Dosen (review) | `documents` (`supervisionId`, versi dokumen `vN`, kategori `DRAFT_TA` / `FINAL`) | Terdapat minimal 1 dokumen draf berversi aktif untuk tahap naskah terkait yang telah ditautkan ke proses bimbingan (tidak ada versi duplikat di luar alur kanonik). | `BELUM` / `TERCAPAI` |
| **CP-5** | **Penyelesaian Revisi Wajib** | Mahasiswa (kerjakan), **Dosen** (setujui selesai) | `revision_items` (kategori `MAYOR`, `RINGAN`, `LAINNYA`; status `COMPLETED`) | Seluruh butir revisi aktif—terutama kategori **Mayor** dan seluruh revisi terkait kelayakan naskah—berstatus `COMPLETED` (dikonfirmasi dosen). | `BELUM` / `ADA_REVISI_AKTIF` / `TERCAPAI` |
| **CP-6** | **Layak & Pengajuan Sidang Disetujui** | Mahasiswa (ajukan), **Dosen** (rekomendasi), **Kaprodi** (validasi akhir) | Gabungan `CP-1` s.d. `CP-5` + *Usulan:* `defense_requests` (`APPROVED`) | `CP-1` s.d. `CP-5` terpenuhi, naskah final terunggah, mendapat persetujuan kesiapan dari Dosen Pembimbing, dan disetujui oleh Kaprodi. | `BELUM_LAYAK` / `SIAP_AJUKAN` / `DISETUJUI_SIDANG` |

---

## 2. Indikator Progres Terukur & Rumus Perhitungan

Agar dashboard (`US-17`) informatif bagi **Mahasiswa**, **Dosen Pembimbing**, dan **Kaprodi** tanpa menimbulkan angka yang menyesatkan (seperti catatan audit Sprint 1 di mana progress bar bisa tampak `100%` padahal logbook belum terisi), progres disajikan melalui **dua lapisan indikator**:

### A. Indikator Tahapan (Stage Tracker — 6 Checkpoint)
Menampilkan status diskrit tiap tahap (`CP-1` s.d. `CP-6`):
- **Jumlah Checkpoint Tercapai:** `X / 6` tahap selesai (`CP-1`..`CP-6`).
- **Tahap Aktif Saat Ini:** Checkpoint pertama yang belum berstatus `TERCAPAI`.
- **Daftar Syarat Tertunda (*Blockers*):** Pesan spesifik mengapa tahap aktif belum selesai (contoh: *"Masih kurang 3 sesi terverifikasi"*, *"1 catatan sesi belum dilengkapi logbook"*, atau *"2 revisi Mayor belum disetujui dosen"*).

### B. Indikator Kepatuhan Bimbingan (`US-06` — Terintegrasi di CP-3)
Mengikuti evaluasi terukur yang sudah ada pada backend `US-06` dan disempurnakan dengan catatan bimbingan nyata (`US-11`/`US-12`):
1. **Sesi Terverifikasi:** `verifiedSessionCount` terhadap `minVerifiedSessions` (default: `8`).
2. **Kelengkapan Logbook:** `verifiedWithLogbookCount` terhadap `minVerifiedSessions` (hanya dihitung jika catatan diskusi, arahan dosen, dan tindak lanjut terisi dan **sudah diverifikasi dosen**).
3. **Sisa Sesi Wajib:** `max(0, minVerifiedSessions - qualifyingSessions)`.
4. **Rasio Progres Bimbingan (%):**
   $$\text{Persentase CP-3} = \min\left(100,\; \left\lfloor \frac{\text{qualifyingSessions}}{\text{minVerifiedSessions}} \times 100 \right\rfloor\right)$$
   di mana `qualifyingSessions` hanya menghitung sesi yang **sudah diverifikasi dosen** (`isVerified = true`) **dan** memenuhi syarat `requireLogbookNotes` jika parameter aktif — sehingga progress bar tidak pernah menunjukkan `100%` ketika syarat logbook belum terpenuhi.

---

## 3. Keterkaitan Catatan Hasil Bimbingan dengan Checkpoint

1. **Penjadwalan (`US-07`–`US-09`) tidak langsung menaikkan progres checkpoint:** Jadwal yang disetujui (`APPROVED`) baru menandakan rencana pertemuan, bukan aktivitas bimbingan yang telah terlaksana.
2. **Pencatatan Mahasiswa (`US-11`) memicu status `MENUNGGU_VERIFIKASI`:** Progres resmi belum bertambah sebelum dosen memeriksa agar tidak terjadi manipulasi jumlah bimbingan.
3. **Verifikasi Dosen (`US-12`) mengunci progres sah:** Begitu dosen mengubah status catatan menjadi `TERVERIFIKASI`, sistem:
   - Memperbarui hitungan `CP-3` secara otomatis.
   - Mencatat identitas verifikator, timestamp, dan entri `ChangeLog` (`US-03`).
   - Memungkinkan **Kaprodi** memantau mahasiswa yang macet (misalnya `0` sesi terverifikasi dalam > 3 minggu) tanpa menunggu laporan manual.

---

## 4. Visibilitas Indikator per Peran

| Peran | Apa yang Dilihat di Dashboard | Tujuan Pemantauan |
| :--- | :--- | :--- |
| **Mahasiswa** | Timeline `CP-1`–`CP-6`, progres `CP-3` (sesi terverifikasi & logbook), daftar revisi terbuka, serta tombol *Ajukan Sidang* saat syarat `CP-1`–`CP-5` terpenuhi. | Mengetahui posisi progres secara transparan dan langkah konkret berikutnya. |
| **Dosen Pembimbing** | Daftar mahasiswa bimbingan beserta tahap checkpoint masing-masing, status `MEMENUHI`/`BELUM_MEMENUHI`, jumlah catatan menunggu verifikasi, dan revisi terbuka. | Menjaga ritme bimbingan mahasiswa dan memverifikasi kesiapan sebelum menyetujui sidang. |
| **Kaprodi** | Ringkasan progres seluruh mahasiswa prodi per tahap checkpoint (`CP-1` s.d. `CP-6`), antrean persetujuan proposal/pembimbing/sidang, dan deteksi mahasiswa lambat/terhambat. | Pengendalian mutu akademik program studi dan keputusan kelayakan sidang berbasis data nyata. |
| **Admin** | Ringkasan kepatuhan parameter wajib (`GET /api/admin/supervisions/compliance`), konfigurasi ambang parameter (`US-06`), dan jejak audit sistem (`US-03`). | Memastikan kepatuhan aturan administratif kampus dan integritas operasional sistem. |
