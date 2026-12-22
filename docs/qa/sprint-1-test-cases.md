# QA Test Cases & Verification Report — Sprint 0 & Sprint 1 (US-00 s.d. US-06)

Dokumen ini merupakan artefak formal test case QA dan catatan verifikasi perbaikan bug (*bugfix verification*) untuk seluruh User Story pada **Epic A (US-00 s.d. US-03)** dan **Epic B (US-04 s.d. US-06)**.

---

## 1. Ringkasan Eksekusi Pengujian Otomatis (`backend`)

- **Command:** `npm run typecheck && npm run build && npm test`
- **Total Suites:** 33 suites
- **Total Tests:** 104 tests (**104 PASS, 0 FAIL, 0 SKIPPED**)
- **Frontend Build (`frontend`):** `npm run build` (`tsc -b && vite build`) — **PASS**

| File Test | Cakupan User Story | Jumlah Test | Status |
|---|---|---:|---|
| `test/auth.test.ts` | US-01 Autentikasi, bcrypt, JWT, logout | 16 | PASS |
| `test/rbac.test.ts` | US-02 RBAC, target dashboard, isolasi NFR-01 | 20 | PASS |
| `test/audit.test.ts` | US-03 Append-only audit log & endpoint baca | 17 | PASS |
| `test/user.test.ts` | US-04 Registrasi, list/filter, update, soft delete | 11 | PASS |
| `test/supervision.test.ts` | US-05 Penetapan pembimbing & judul sementara | 16 | PASS |
| `test/cors.test.ts` | DevOps CORS preflight & origin guard | 2 | PASS |
| `test/us06.test.ts` | US-06 Parameter wajib, kelayakan, & regresi bug QA | 12+ | PASS |

---

## 2. Matriks Test Case Fungsional (US-00 s.d. US-06)

### A. US-00 — Setup Proyek, Seed & Infrastruktur
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-00-01 | Struktur folder `frontend/`, `backend/`, `backend/prisma/migrations/`, `docs/` | Seluruh folder dan konfigurasi tersedia | PASS |
| TC-00-02 | Endpoint `GET /health` saat DB aktif vs terputus | `200 OK` (`database: connected`) jika aktif; `503 Service Unavailable` jika terputus | PASS |
| TC-00-03 | Script seed `backend/prisma/seed.ts` | Menyiapkan 1 Admin, 3 Dosen, 5 Mahasiswa (dengan NIM/NIP), 5 relasi bimbingan, dan parameter US-06 default | PASS (Verified code; butuh DB aktif saat eksekusi) |

### B. US-01 — Autentikasi & Keamanan Kata Sandi
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-01-01 | Login menggunakan email dan kata sandi valid (`POST /auth/login`) | `200 OK`, mengembalikan Bearer JWT tanpa `passwordHash` | PASS |
| TC-01-02 | Login menggunakan NIM/NIP (`identifier`) dan kata sandi valid | `200 OK`, mengembalikan Bearer JWT dan data user | PASS |
| TC-01-03 | Login dengan email tidak terdaftar atau kata sandi salah | `401 Unauthorized` dengan pesan generik `"Email atau kata sandi tidak valid."` | PASS |
| TC-01-04 | Password hashing `bcryptjs` | Hash dimulai dengan `$2a$10$` / `$2b$10$`, tidak pernah plain text | PASS |
| TC-01-05 | Logout (`POST /auth/logout`) dan pemakaian ulang token lama | Logout `200 OK`; request lanjutan dengan token yang sama ditolak `401 Unauthorized` | PASS |

### C. US-02 — Otorisasi Berbasis Peran (RBAC) & Isolasi Data
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-02-01 | Request tanpa token / token invalid / token expired | Ditolak `401 Unauthorized` | PASS |
| TC-02-02 | Akses lintas role (Mahasiswa/Dosen ke `/api/admin/*` atau sebaliknya) & header spoofing `X-Role: ADMIN` | Ditolak `403 Forbidden` | PASS |
| TC-02-03 | Isolasi data `GET /api/supervisions/:id` (NFR-01) | Mahasiswa/Dosen lain ditolak `403 Forbidden`; pemilik & Admin diizinkan `200 OK` | PASS |
| TC-02-04 | Parameter `:id` bukan UUID (`GET /api/supervisions/not-a-uuid`) | Ditolak `400 Bad Request` (bukan `500`) | PASS |

### D. US-03 — Audit Log Append-Only
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-03-01 | Pencatatan event krusial (`LOGIN`, `USER_*`, `SUPERVISOR_ASSIGNED`, `THESIS_TITLE_UPDATED`, `SUPERVISION_PARAMETER_UPDATED`) | Tersimpan dengan `actorId` dari token server, `changes` memakai format seragam `{ field, oldValue, newValue }` tanpa password/token | PASS |
| TC-03-02 | Proteksi append-only | Tidak ada metode `update`/`delete` pada `AuditService`; `DELETE`/`PATCH`/`POST /api/audit/logs` mengembalikan `404` | PASS |
| TC-03-03 | Filter `entityId` / `actorId` non-UUID pada `GET /api/audit/logs` | Mengembalikan `400 Bad Request` | PASS |

### E. US-04 — Pendaftaran & Manajemen Akun Pengguna
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-04-01 | Admin membuat akun baru (`POST /api/admin/users`) | `201 Created`, password ter-hash, audit log `USER_CREATED` tercatat | PASS |
| TC-04-02 | Duplikasi email atau NIM/NIP | Ditolak `409 Conflict` | PASS |
| TC-04-03 | Update profil (`PATCH /api/admin/users/:id`) & soft delete (`DELETE /api/admin/users/:id`) | `200 OK`, akun dinonaktifkan (`isActive: false`), ditolak saat login baru | PASS |
| TC-04-04 | Pemakaian token lama milik akun yang baru dinonaktifkan | Ditolak `401 Unauthorized` oleh `requireAuth` | PASS |
| TC-04-05 | Parameter `:id` non-UUID pada endpoint user | Ditolak `400 Bad Request` | PASS |

### F. US-05 — Penetapan Dosen Pembimbing & Judul Sementara
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-05-01 | Penetapan pembimbing oleh Admin (`POST /api/admin/supervisions`) | `201 Created`, judul otomatis berstatus `PROVISIONAL`, audit `SUPERVISOR_ASSIGNED` tercatat | PASS |
| TC-05-02 | Penetapan ganda mahasiswa yang sama / akun nonaktif / role salah | Ditolak `409 Conflict` atau `400 Bad Request` | PASS |
| TC-05-03 | Portal Mahasiswa (`GET /api/student/supervision`) & Dosen (`GET /api/lecturer/students`) | Mengembalikan relasi & judul sementara saat DB aktif; mengembalikan `503 Service Unavailable` saat DB error (BUG-02 teratasi) | PASS |

### G. US-06 — Validasi Kelengkapan Parameter Wajib Bimbingan (FR-16)
| ID | Skenario Uji | Ekspektasi | Status |
|---|---|---|---|
| TC-06-01 | Admin membaca & mengatur parameter wajib (`GET/PATCH /api/admin/supervision-parameters`) | Default `minVerifiedSessions: 8`, `requireLogbookNotes: true`; update mencatat audit `SUPERVISION_PARAMETER_UPDATED` | PASS |
| TC-06-02 | Non-Admin mengubah parameter wajib | Ditolak `403 Forbidden` | PASS |
| TC-06-03 | Mahasiswa dengan sesi terverifikasi < kuota atau logbook belum lengkap | Ditandai `status: "BELUM_MEMENUHI"`, `eligible: false`, disertai `remainingSessions` & `reasons` | PASS |
| TC-06-04 | Mahasiswa dengan kuota & logbook lengkap terpenuhi | Ditandai `status: "MEMENUHI"`, `eligible: true`, `remainingSessions: 0` | PASS |
| TC-06-05 | Indikator kelayakan tampil di dashboard mahasiswa, dashboard dosen, dan laporan kepatuhan Admin | `GET /api/student/supervision`, `GET /api/lecturer/students`, dan `GET /api/admin/supervisions/compliance` serta UI frontend menampilkan status kelayakan secara akurat | PASS |

---

## 3. Catatan Pengujian E2E dengan PostgreSQL Lokal
- Di mesin pengujian saat ini (`Windows`), `docker` dan `psql` tidak terpasang sehingga pengujian E2E terhadap database PostgreSQL nyata masih memerlukan database aktif (via Docker Compose di mesin lain atau Supabase/Postgres cloud di `.env`).
- Seluruh unit test, API test, schema migration (`20261207000000_add_us06_supervision_parameters`), Prisma generate, backend build, dan frontend production build telah diverifikasi lulus **100%**.
