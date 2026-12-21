# Decision Log Produk SITA

**Tanggal Pemutakhiran:** 21 Desember 2026  
**Sumber:** Audit Repo/GitHub, PR `#35` Pre-Merge Audit (`2026-12-10`), dan Diskusi Evaluasi Requirement (`2026-12-15`)

---

## 1. Keputusan yang Sudah Tercatat Disetujui (Baseline Sebelumnya)

Keputusan di bawah sudah tercatat pada artefak repository (`docs/reviews/pr-35-pre-merge-audit.md`) dan implementasi yang telah di-merge:

| ID | Keputusan | Konteks & Bukti | Status |
| :--- | :--- | :--- | :--- |
| **DEC-01** | **TargetDate memiliki status `OPEN` / `COMPLETED` dan penghentian pengingat otomatis** | Disetujui PM saat review PR `#35`; target selesai menghentikan reminder yang belum dibaca secara transaksional (`5ca7de5`). | **Disepakati (Baseline `origin/backend`)** |
| **DEC-02** | **Notifikasi feedback `US-10` bergantung pada workflow feedback `US-12`** | PM memilih Opsi C pada PR `#35`: trigger notifikasi feedback tidak dibangun sebelum modul `US-12` tersedia (`docs/api/scheduling.md`). | **Disepakati (Menunggu `US-12`)** |
| **DEC-03** | **Proteksi akun Admin default dan akun sendiri yang sedang login** | Admin tidak dapat menonaktifkan `admin@sita.example`/`ADM-001` maupun akun yang sedang aktif dipakai (`024de0b`). | **Disepakati (`main`)** |
| **DEC-04** | **Penjadwalan lama tidak mengecek bentrok ke tabel `Session` sebelum ada kebijakan durasi** | Ditangguhkan saat PR `#35` karena `Session` belum memiliki `endsAt`/durasi; kini sejalan dengan evaluasi penyederhanaan penjadwalan. | **Ditangguhkan / Terhubung ke DEC-08** |

---

## 2. Keputusan yang Membutuhkan Persetujuan Stakeholder / Dosen

Seluruh butir berikut berasal dari hasil diskusi **15 Desember 2026** dan audit PM **21 Desember 2026**. **Belum berlaku final** sampai disetujui oleh dosen pengampu / stakeholder proyek:

| ID | Topik Keputusan | Opsi yang Direkomendasikan PM | Pihak Penyetuju | Risiko Jika Belum Ditetapkan |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-05** | **Pemisahan Peran `KAPRODI` vs `ADMIN`** | Menambahkan role eksplisit `KAPRODI` untuk persetujuan proposal, pembimbing, & sidang; `ADMIN` dibatasi pada manajemen akun, master data/SK, parameter `US-06`, dan audit log. | Dosen Pengampu / Stakeholder & Tim | Kewenangan akademik tetap tercampur dengan operator teknis (`ADMIN`), melanggar prinsip pemisahan tugas dan mengaburkan UI serta aturan RBAC. |
| **DEC-06** | **Alur Penetapan Pembimbing (`US-05` & `US-20`)** | Menggunakan alur utama: Mahasiswa ajukan proposal & permintaan pembimbing &rarr; Kaprodi setujui/tolak &rarr; `Supervision` aktif (dengan dukungan *off-system* di mana Admin mencatat berdasarkan keputusan resmi Kaprodi). | Dosen Pengampu & Tim | Backend dan Frontend tidak dapat menentukan siapa yang berhak mengaktifkan `Supervision` dan apakah form permintaan mahasiswa perlu dibuat. |
| **DEC-07** | **Penambahan Story Inti yang Hilang (`US-19`, `US-20`, `US-21`)** | Menambah `US-19` (Proposal), `US-20` (Persetujuan Pembimbing), dan `US-21` (Pengajuan Sidang) sebagai prioritas `Must Have` sebelum fitur sekunder. | Dosen / Product Owner & Tim | Proyek berhenti pada sistem administrasi + booking jadwal tanpa mencerminkan siklus tugas akhir mahasiswa yang utuh hingga pengajuan sidang. |
| **DEC-08** | **Nasib PR `#35` & Penyederhanaan Penjadwalan (`US-07`–`US-10`)** | Mengubah `US-07`–`US-09` menjadi ketersediaan multi-minggu + status `CLOSED` + moda `ONLINE`/`OFFLINE` + permintaan jadwal sederhana tanpa penguncian slot kaku; modul PR `#35` di `origin/backend` direfaktor sebelum digabung ke `main` dan sebelum UI dibuat. | Tech Lead, Backend, & Stakeholder | Tim Frontend berisiko membangun UI di atas kontrak PR `#35` yang kaku dan tidak terhubung ke `Session`, sehingga membuang waktu pengerjaan ulang (*rework*). |
| **DEC-09** | **Pergeseran Prioritas: Catatan Bimbingan (`US-11`/`US-12`) ke Sprint 2** | Memindahkan pencatatan & verifikasi hasil bimbingan (`US-11`, `US-12`) ke Sprint 2 (lebih dulu dari penjadwalan/revisi) dan mewajibkan keduanya menjadi sumber data `US-06` dan checkpoint. | Tim & Product Owner | Fitur `US-06` yang sudah dikerjakan tetap tidak dapat diuji dengan data nyata (`0` sesi) sampai akhir Sprint 3. |
| **DEC-10** | **Satu Alur Kanonik Dokumen, Penyederhanaan `US-13`, & Kebijakan Storage** | Menetapkan 1 repositori draf berversi per bimbingan (`US-14`), menurunkan `US-13` dari komentar inline ala Google Docs menjadi komentar diskusi per versi/revisi, serta menyepakati storage (mis. Supabase Storage / S3) & kuota file per bimbingan. | Dosen / Stakeholder & Backend/DevOps | Muncul dua versi file membingungkan, pembengkakan kompleksitas UI/PDF viewer, dan risiko kehabisan kuota storage saat deployment gratis/terbatas. |
| **DEC-11** | **Pengeluaran Pengiriman Email (`US-10`) & Ekspor PDF (`US-16`) sebagai Sekunder** | Memastikan notifikasi Sprint 2–3 cukup **in-app** (`US-10` email ditunda pasca-MVP) dan `US-16` ditempatkan di `Could Have` (Sprint 4). | Stakeholder / Dosen | Lingkup Sprint 2–3 membengkak oleh integrasi SMTP/email provider dan layouting PDF sehingga fitur inti tidak selesai tepat waktu. |
| **DEC-12** | **Rencana Pembersihan GitHub Issues, Milestones, Labels, & Sync `main` vs `backend`** | Menyetujui penutupan Milestone `Sprint 0` & `Sprint 1` serta Issue `#17` (`EPIC B`), merapikan status PR `#32`/`#28`–`#36` di Project v2, mengonsolidasikan label prioritas ganda, dan merekonsiliasi branch `main` dengan `backend`. | Tech Lead & Seluruh Anggota Tim | GitHub Project dan Milestone terus menampilkan status palsu (`Sprint 0–1` open, `PR #32` In Progress, branch terbelah antara `main` dan `backend`). |
