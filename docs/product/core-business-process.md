# Core Business Process Sistem Informasi Tugas Akhir (SITA)

**Status Dokumen:** Usulan Revisi Arsitektur Proses Bisnis (Hasil Evaluasi 15 Desember 2026)  
**Catatan:** Bagian yang mengubah kewenangan peran (pemisahan **Kaprodi** vs **Admin**) dan alur persetujuan proposal/pembimbing/sidang **menunggu persetujuan stakeholder/dosen** sebelum diimplementasikan pada kode maupun skema database.

---

## 1. Peran Aktor & Batas Tanggung Jawab

| Aktor | Peran di Sistem | Tanggung Jawab Utama (On-System) | Aktivitas Pendukung (Off-System) |
| :--- | :--- | :--- | :--- |
| **Mahasiswa** (`STUDENT`) | Subjek bimbingan & pemilik progres TA | Mengajukan proposal & preferensi pembimbing; mengajukan permintaan jadwal bimbingan; mencatat hasil diskusi & tindak lanjut bimbingan; mengunggah draf berversi & memperbarui progres revisi; mengajukan kelayakan sidang. | Konsultasi awal topik dengan calon pembimbing; pelaksanaan bimbingan tatap muka/daring; mengumpulkan berkas cetak/pengesahan administratif jurusan bila diwajibkan. |
| **Dosen Pembimbing** (`SUPERVISOR`) | Pembimbing akademik & verifikator progres | Mengatur ketersediaan jadwal multi-minggu (termasuk status `CLOSED`); menanggapi permintaan jadwal; memverifikasi catatan hasil bimbingan & memberi arahan; meninjau draf, memberi komentar, dan menutup butir revisi; memberi persetujuan kesiapan sidang. | Melakukan sesi bimbingan langsung (offline/online); diskusi mendalam di luar aplikasi (mis. kode/eksperimen lab); rapat/koordinasi akademik dengan Kaprodi. |
| **Kaprodi / Koordinator TA** *(Usulan Role Terpisah: `KAPRODI`)* | Pengambil keputusan akademik program studi | Memeriksa dan memutuskan **persetujuan/penolakan proposal TA**; memeriksa dan menyetujui/menetapkan **dosen pembimbing** (mempertimbangkan kuota/kompetensi); memantau kepatuhan progres lintas mahasiswa; memvalidasi kelayakan akademik pengajuan sidang. | Pertimbangan kesesuaian bidang keahlian dosen, pemerataan beban bimbingan, rapat penentuan penguji sidang, dan penerbitan surat keputusan (SK) jurusan. |
| **Admin** (`ADMIN`) | Operator administrasi & tata kelola sistem | Mengelola akun pengguna (`US-04`), peran, dan status aktif/nonaktif; mencatat/memfinalisasi administrasi penetapan pembimbing hasil keputusan Kaprodi (bila penetapan dilakukan off-system atau via SK); mengonfigurasi parameter wajib bimbingan (`US-06`); memantau audit log (`US-03`). | Verifikasi identitas NIM/NIP mahasiswa & dosen baru; penerbitan nomor surat tugas/SK pembimbing; dukungan operasional & penanganan kendala akun pengguna. |

> **Prinsip Pemisahan Admin vs Kaprodi:** **Admin bukan pengambil keputusan akademik.** Admin mengelola akses, data master, konfigurasi sistem, dan arsip administratif; **Kaprodi** berwenang atas keputusan akademik (kelayakan proposal, persetujuan/penetapan dosen pembimbing, dan persetujuan pengajuan sidang).

---

## 2. Prioritas Alur Bisnis Inti SITA (End-to-End)

```text
[1. Pengajuan Proposal TA]
         │
         ▼
[2. Persetujuan Proposal oleh Kaprodi] ──(Perlu Revisi / Ditolak)──► Mahasiswa Perbaiki & Ajukan Ulang
         │ (Disetujui)
         ▼
[3. Penetapan Dosen Pembimbing] ◄── (Permintaan Mahasiswa -> Persetujuan Kaprodi -> Pencatatan Aktif)
         │
         ▼
[4. Pelaksanaan & Pencatatan Hasil Bimbingan] ◄── (Didukung Permintaan Jadwal Sederhana Online/Offline)
         │  (Mahasiswa catat hasil + Dosen verifikasi)
         ▼
[5. Pengelolaan Dokumen Draf & Revisi]
         │  (1 alur dokumen berversi -> Komentar & Butir Revisi -> Selesai)
         ▼
[6. Pemantauan Checkpoint & Progres Terukur] ◄── (Otomatis dari aktivitas nyata: proposal, sesi, revisi, draf)
         │
         ▼
[7. Pengajuan Sidang Tugas Akhir] ──(Validasi Syarat US-06 + Persetujuan Pembimbing & Kaprodi)
```

---

## 3. Rincian Setiap Tahap (On-System vs Off-System)

### Tahap 1 & 2: Pengajuan dan Persetujuan Proposal Tugas Akhir
- **Proses Off-System:** Mahasiswa mengeksplorasi topik riset, melakukan studi pustaka, dan berkonsultasi awal dengan calon dosen pembimbing jika diperlukan oleh prodi.
- **Proses On-System:**
  1. Mahasiswa mengisi pengajuan proposal (judul usulan, ringkasan/latar belakang singkat, bidang kajian, dan dokumen proposal bila diperlukan) sehingga berstatus `SUBMITTED`.
  2. **Kaprodi** meninjau kelayakan topik dan relevansi bidang ilmu.
  3. Kaprodi menetapkan keputusan: `APPROVED`, `REVISION_REQUIRED` (dengan catatan), atau `REJECTED` (dengan alasan).
  4. Seluruh perubahan status proposal tercatat di `ChangeLog`.

### Tahap 3: Penetapan Dosen Pembimbing (Kajian Alternatif Alur)
Terdapat dua varian operasional yang dapat dijalankan tanpa mencampur wewenang **Admin** dan **Kaprodi**:
- **Alur Utama yang Direkomendasikan (On-System Terintegrasi):**
  1. Mahasiswa mengajukan permintaan/preferensi dosen pembimbing (terkait proposal yang diajukan/disetujui).
  2. **Kaprodi** memeriksa kesesuaian bidang dan beban bimbingan dosen, lalu **Menyetujui** atau **Menolak** (atau menunjuk dosen pengganti yang sesuai).
  3. Berdasarkan persetujuan Kaprodi, relasi `Supervision` aktif terbentuk di sistem dengan status judul awal `PROVISIONAL` dan tercatat di audit log.
- **Proses Off-System & Peran Admin:**
  - Apabila penentuan pembimbing diputuskan melalui rapat prodi atau surat tugas fisik (*off-system*), **Admin** bertugas memasukkan/memutakhirkan penetapan resmi tersebut ke sistem berdasarkan dokumen keputusan Kaprodi (dengan mencatat referensi/catatan keputusan), **bukan** menentukan pembimbing atas kewenangan Admin sendiri.

### Tahap 4: Penjadwalan Sederhana, Pelaksanaan, & Pencatatan Hasil Bimbingan
- **Penjadwalan Sederhana (Pendukung, Bukan Penghambat):**
  1. Dosen mengatur ketersediaan waktu secara praktis untuk beberapa minggu ke depan (pola hari/jam rutin atau rentang periode) dan dapat menutup hari/slot tertentu menjadi `CLOSED` jika berhalangan.
  2. Mahasiswa melihat ketersediaan dosen, lalu mengirim **permintaan jadwal** (memilih rentang ketersediaan atau usulan waktu) dengan menyertakan topik serta preferensi **Moda Bimbingan** (`ONLINE` atau `OFFLINE`).
  3. Dosen merespons sederhana: `APPROVE` (mengisi tautan meeting untuk `ONLINE` atau lokasi untuk `OFFLINE`), `REJECT`, atau usul waktu lain. **Tidak ada penguncian durasi ketat per menit** agar bimbingan yang berlangsung lebih cepat atau lebih lama tetap realistis.
- **Pelaksanaan (Off-System / Hybrid):**
  - Sesi bimbingan berjalan tatap muka (`OFFLINE`) atau panggilan video (`ONLINE`). Bimbingan mendadak tanpa booking sebelumnya tetap dapat dicatat langsung sebagai sesi terlaksana bila disepakati dosen dan mahasiswa.
- **Pencatatan Hasil Bimbingan (Inti Core Process — On-System):**
  1. **Pembuat Catatan:** Mahasiswa membuat catatan hasil bimbingan segera setelah sesi berlangsung (tanggal, moda `ONLINE`/`OFFLINE`, topik, ringkasan diskusi, arahan dosen, dan rencana tindak lanjut) dengan status `MENUNGGU_VERIFIKASI`.
  2. **Pengonfirmasi:** Dosen Pembimbing meninjau catatan tersebut, menambahkan feedback resmi jika perlu, lalu menetapkan status `TERVERIFIKASI` atau `PERLU_PERBAIKAN`.
  3. **Pembaca:** Mahasiswa dan Dosen pembimbing terkait melihat seluruh riwayat; **Kaprodi** dan **Admin** melihat ringkasan progres/kepatuhan dan audit trail sesuai hak akses.
  4. **Keterkaitan ke Checkpoint:** Hanya sesi berstatus `TERVERIFIKASI` dengan catatan logbook lengkap yang dihitung ke progres checkpoint bimbingan dan pemenuhan syarat minimum (`US-06`).

### Tahap 5: Pengelolaan Dokumen Draf Berversi & Revisi (Satu Alur Kanonik)
Untuk mencegah kebingungan dua versi file yang berbeda antara dokumen per sesi dan dokumen per revisi:
- **Satu Alur Utama Pengelolaan Dokumen:**
  1. Setiap bimbingan (`Supervision`) memiliki **satu alur repositori draf utama berversi** (`v1`, `v2`, `v3`, ...) yang dikelompokkan berdasarkan jenis/tahap naskah (mis. `PROPOSAL`, `DRAFT_TA`, `FINAL_REVISI`), dan dapat ditautkan sebagai referensi ke sesi bimbingan terkait (bukan menyimpan salinan terpisah di dua modul berbeda).
  2. Mahasiswa mengunggah versi baru (`vN`) ketika mengirimkan hasil perbaikan; file lama tetap tersimpan sebagai riwayat baca-saja (*read-only*).
  3. **Kapasitas Storage:** Tetapkan batas ukuran per file (mis. maks. 10–20 MB untuk `PDF`/`DOCX`) serta batas jumlah/kuota penyimpanan per bimbingan (dan kebijakan retensi/arsip untuk file sangat lama bila storage terbatas).
  4. **Hubungan Upload &rarr; Komentar &rarr; Revisi &rarr; Persetujuan:**
     - Mahasiswa unggah **Dokumen vN** &rarr; Dosen meninjau **Dokumen vN** dan memberi **Komentar** + membuat/memperbarui **Butir Revisi** (`OPEN` / `IN_PROGRESS`) &rarr; Mahasiswa mengerjakan perbaikan lalu mengunggah **Dokumen vN+1** dan menandai revisi siap ditinjau &rarr; Dosen memeriksa kembali dan menyetujui butir revisi menjadi **Selesai** (`COMPLETED`) serta dapat menyetujui kelayakan naskah pada tahap tersebut.

### Tahap 6 & 7: Pemantauan Checkpoint & Pengajuan Sidang
- **Pemantauan Checkpoint (On-System):** Progres mahasiswa dihitung otomatis dari artefak nyata (status proposal, penetapan pembimbing, jumlah sesi terverifikasi + logbook, penyelesaian revisi mayor/ringan, dan kelengkapan draf) — dijelaskan rinci di `docs/product/progress-checkpoint-definition.md`.
- **Pengajuan Sidang:**
  1. **On-System:** Saat seluruh checkpoint wajib & parameter minimum (`US-06`) berstatus terpenuhi, mahasiswa mengajukan permohonan sidang (dengan naskah final terunggah).
  2. Dosen Pembimbing memberikan persetujuan kesiapan sidang; **Kaprodi** memeriksa kelengkapan administratif + akademik dan menyetujui pengajuan sidang.
  3. **Off-System:** Penjadwalan penguji, ruang sidang, dan pelaksanaan sidang dikelola sesuai prosedur akademik jurusan (di luar cakupan MVP atau dicatat sebagai hasil keputusan oleh Admin/Kaprodi).
