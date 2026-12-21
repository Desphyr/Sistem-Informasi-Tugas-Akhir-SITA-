# Rencana Integrasi Core Business SITA (Backend, Frontend, QA, & DevOps)

**Tanggal:** 21 Desember 2026  
**Cakupan:** Sprint 3, Sprint 4, dan Sprint 5 (`US-11` s.d. `US-18`, terhubung dengan `US-00`–`US-10`)

---

## 1. Prasyarat Integrasi (Sinkronisasi Branch & Kontrak)

Saat ini `main` (`59bb0c7`, memuat `US-00`–`US-06` dan laporan produk) dan `origin/backend` (`f2b5347`, memuat PR `#35` `US-07`–`US-10`) berada pada jalur berbeda, serta PR `#36` (`chore/devops-sprint-2`) masih terbuka. Sebelum integrasi fitur Sprint 3 dimulai:
1. Rekonsiliasi branch `main` dan `backend` agar memiliki satu basis skema Prisma terpadu (mencakup migrasi `US-06` dan migrasi penjadwalan `US-07`–`US-10`).
2. Pastikan seluruh kontrak endpoint baru ditulis di `docs/api/` (mengikuti pola `docs/api/scheduling.md`) sebelum integrasi Frontend agar tidak terjadi ketidaksesuaian tipe data.

---

## 2. Alur Data End-to-End Antarfitur

```text
[1. Data Master & Pembimbing (US-04, US-05)]
    users (STUDENT, SUPERVISOR) ──► supervisions (supervisorId, studentId, thesisTitle)
                                          │
      ┌───────────────────────────────────┴───────────────────────────────────┐
      ▼ (Opsional: Jadwal US-07..09)                                          ▼ (Inti Sprint 3: US-11..12)
  schedule_requests                                                       sessions
  (PENDING -> APPROVED) ───────[tautan opsional scheduleRequestId]──────► (logbookNotes, arahan, tindak lanjut,
                                                                           verificationStatus: TERVERIFIKASI)
                                                                              │
      ┌───────────────────────────────┬───────────────────────────────────────┤
      ▼ (Otomatis ke US-06)           ▼ (Otomatis ke US-10)                   ▼ (Inti Sprint 4: US-14, 13, 15)
  Evaluasi Kelayakan:             notifications                           documents (v1, v2, ...)
  hitung sessions                 (notifikasi feedback                    ◄── document_comments (US-13)
  terverifikasi vs parameter       ke mahasiswa saat                      ◄── revision_items (US-15: category &
                                   dosen verifikasi US-12)                    state machine -> COMPLETED)
      │                                                                       │
      └───────────────────────────────┬───────────────────────────────────────┘
                                      ▼ (Sprint 4 & 5: US-16 & US-17)
                      ┌───────────────┴───────────────┐
                      ▼                               ▼
          Ekspor PDF Logbook (US-16)       Dashboard Progres & Timeline (US-17)
          (Hanya sesi TERVERIFIKASI)       (Agregasi nyata dari US-05, 06, 12, 14, 15)
```

**Kunci Integritas Data:**
- **Tidak ada data progres berdiri sendiri:** `US-17` menghitung progres langsung dari tabel `supervisions`, `sessions`, `documents`, `revision_items`, dan `supervision_parameters`.
- **Satu sumber file draf:** Unggahan file di `US-14` disimpan sebagai `Document` milik `Supervision` (dengan nomor versi berurutan) dan cukup *direferensikan* (`documentId`) oleh `Session` (`US-11`), `DocumentComment` (`US-13`), atau `RevisionItem` (`US-15`)—tanpa menggandakan file fisik.
- **Keterlacakan penuh (`US-03`):** Setiap pencatatan sesi (`US-11`), verifikasi dosen (`US-12`), unggah versi draf (`US-14`), serta perubahan kategori/status revisi (`US-15`) menulis entri ke `change_logs` dalam transaksi yang sama.

---

## 3. Rencana Integrasi Backend & Frontend per Gelombang

### Gelombang A — Bimbingan Inti (`US-11` & `US-12`)
- **Kontrak API Backend:**
  - `GET /api/student/sessions`, `POST /api/student/sessions`, `PATCH /api/student/sessions/:id`
  - `GET /api/lecturer/students/:studentId/sessions`, `PATCH /api/lecturer/sessions/:id/verify`
- **Integrasi Frontend:**
  - Perbarui tipe `frontend/src/types.ts` untuk `SessionRecord`, `VerificationStatus`, dan payload form.
  - Pada `StudentDashboardPage.tsx` (atau sub-rute `/dashboard/student/sessions`): tambah form catat hasil bimbingan + daftar riwayat catatan + status verifikasi.
  - Pada `SupervisorDashboardPage.tsx` (atau sub-rute `/dashboard/lecturer/students/:id`): tambah daftar catatan menunggu verifikasi + panel verifikasi & feedback dosen.
  - Pastikan setelah `PATCH .../verify` sukses, data kelayakan `US-06` (`GET /api/student/supervision` / `GET /api/lecturer/students`) di-refetch sehingga indikator langsung berubah.
  - Terapkan loading, empty state (*"Belum ada catatan bimbingan"*), dan sanitasi pesan error API via `frontend/src/lib/api.ts`.

### Gelombang B — Dokumen Berversi & Komentar (`US-14` & `US-13`)
- **Kontrak API Backend:**
  - `GET /api/supervisions/:id/documents`, `POST /api/supervisions/:id/documents` (upload multipart `PDF`/`DOCX`), `GET /api/documents/:id/download`
  - `GET /api/documents/:id/comments`, `POST /api/documents/:id/comments` *(serta dukungan komentar pada sesi bila diperlukan)*
- **Integrasi Frontend:**
  - Form upload dengan validasi tipe (`.pdf`, `.docx`) dan ukuran file di sisi klien sebelum upload, indikator progres unggah, serta tabel riwayat versi (`v1`, `v2`, ...).
  - Komponen thread komentar (`US-13`) di samping informasi versi dokumen/sesi agar dosen dan mahasiswa dapat berbalas komentar pada versi yang tepat.

### Gelombang C — Revisi Berkategori & Ekspor Logbook (`US-15` & `US-16`)
- **Kontrak API Backend:**
  - `GET /api/supervisions/:id/revisions`, `POST /api/supervisions/:id/revisions`
  - `PATCH /api/revisions/:id/status` (validasi state machine & otorisasi per peran)
  - `GET /api/student/supervision/logbook-export` (data terverifikasi atau binary PDF)
- **Integrasi Frontend:**
  - Papan/daftar revisi dengan filter kategori (`Ringan`, `Mayor`, `Lainnya`) dan badge status state machine.
  - Tombol aksi kontekstual sesuai role (Mahasiswa hanya melihat tombol ubah ke `Dikerjakan`/`Menunggu review`; Dosen melihat tombol `Selesai`/`Kembalikan`).
  - Tombol **"Ekspor Logbook PDF"** (`US-16`) yang menampilkan/mengunduh berkas siap cetak khusus sesi terverifikasi.

### Gelombang D — Monitoring Progres & Penyelesaian (`US-17` & `US-18`)
- **Kontrak API Backend:**
  - `GET /api/supervisions/:id/progress` atau perluasan payload dashboard (`Student` & `Supervisor`) dengan ringkasan tahapan, persentase objektif, dan timeline kronologis gabungan.
- **Integrasi Frontend:**
  - Komponen visual Progress Bar, Stepper/Timeline tahapan, dan riwayat kronologis terpusat yang responsif di desktop maupun ponsel (`NFR-04`).

---

## 4. Titik Pengujian QA (Quality Gates)

| Titik Uji | Cakupan Pengujian | Kriteria Lolos |
| :--- | :--- | :--- |
| **Gate 1 — Unit & API Test per PR** | Validasi input (`400`), state machine illegal transitions (`409`), audit log entries (`US-03`), & sanitasi error. | 100% test suite backend lulus termasuk skenario negatif. |
| **Gate 2 — Uji Isolasi Data (`NFR-01`)** | Coba akses silang Student A ke data/dokumen/revisi/PDF Student B; Supervisor A ke mahasiswa bimbingan Supervisor B; Student memanggil endpoint verifikasi Dosen (`403`). | Seluruh percobaan akses lintas kepemilikan ditolak (`403` / `404` sesuai kontrak). |
| **Gate 3 — Uji Integrasi Lintas Fitur (PostgreSQL Live)** | Alur lengkap: Login (`US-01`) &rarr; Catat sesi (`US-11`) &rarr; Verifikasi (`US-12`) &rarr; Cek kenaikan angka `US-06` & notif `US-10` &rarr; Upload draf v1/v2 (`US-14`) &rarr; Komentar (`US-13`) &rarr; Siklus revisi (`US-15`) &rarr; Cek Progress Dashboard (`US-17`) &rarr; Ekspor PDF (`US-16`). | Seluruh alur berjalan end-to-end di browser + PostgreSQL aktif tanpa manipulasi database manual. |
| **Gate 4 — Uji Kegunaan & Responsif (`US-18`)** | Uji tampilan pada layar desktop & ponsel (`NFR-04`), skenario error/empty state, serta sesi UAT bersama dosen & mahasiswa. | Pengguna menyelesaikan alur utama tanpa bantuan teknis; formulir UAT ditandatangani. |

---

## 5. Kebutuhan DevOps (Stabil & Terukur)

1. **Integrasi CI PostgreSQL (PR `#36`):** Pastikan `.github/workflows/ci.yml` memverifikasi `prisma migrate deploy` dan `npm test` terhadap PostgreSQL 16 service container untuk mencegah bug yang hanya muncul pada DB live.
2. **Storage Berkas (`US-14`):** Sediakan satu konfigurasi storage yang konsisten untuk local development dan staging/production (mis. Supabase Storage bucket privat dengan signed URL atau direktori/volume terkelola), tambahkan variabel env terkait ke `.env.example`, dan jangan simpan file biner besar di repository Git.
3. **Batas Ukuran Payload HTTP:** Pastikan server HTTP (`backend/src/utils/response.ts` / multipart parser) dan reverse proxy mengizinkan unggahan berkas hingga batas yang ditetapkan (mis. 20 MB) untuk endpoint upload dokumen sambil tetap menjaga batas payload JSON biasa agar aman.
4. **Prinsip Stabilitas:** Pertahankan konfigurasi Vercel SPA (`frontend/vercel.json`), CORS (`CORS_ORIGIN`), dan `Dockerfile` produksi yang sudah stabil; hindari perubahan konfigurasi deployment tanpa kebutuhan langsung dari fitur Sprint 3–5.
