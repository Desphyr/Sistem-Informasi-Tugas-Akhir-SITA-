# Revisi Sprint 2

## Konsep akhir

Sprint 2 mengubah pencatatan bimbingan menjadi proses sederhana:

1. Dosen mengatur rentang ketersediaannya.
2. Mahasiswa memilih waktu tersedia atau mencatat rencana waktu sendiri.
3. Jadwal dicatat sebagai jadwal bimbingan yang dapat dilihat kedua pihak.
4. Mahasiswa atau dosen dapat memperbarui waktu yang dicatat.
5. Jadwal yang sudah lewat tetap tersimpan sebagai riwayat.
6. Target bimbingan dapat dibuat, diperbarui, diselesaikan, atau dihapus sesuai kepemilikan.

Komunikasi koordinasi dapat dilakukan di luar sistem, misalnya WhatsApp. Sistem tidak menyediakan chat formal dan tidak berpura-pura menggantikan WhatsApp.

## Workflow yang dihilangkan

Fitur berikut tidak lagi menjadi bagian kontrak Sprint 2:

- approve dan setuju;
- reject dan tolak;
- usulan reschedule sebagai keputusan berlapis;
- penerimaan atau penolakan usulan oleh mahasiswa;
- status dan notifikasi khusus persetujuan.

Route lama accept-reschedule, decline-reschedule, dan PATCH keputusan jadwal telah dihapus dari route aktif. Status lama pada database dipertahankan untuk kompatibilitas data historis, tetapi status baru `SCHEDULED` digunakan untuk jadwal yang dicatat.

## Implementasi

### US-07 - Ketersediaan dosen

Dosen membuat dan mengelola rentang waktu tersedia. Slot yang bertumpang tindih atau sudah dipakai tidak dapat dibuat, diubah, atau dihapus secara tidak aman.

### US-08 dan US-09 - Pengajuan dan pengelolaan jadwal

Mahasiswa mencatat jadwal. Dosen dapat melihat jadwal mahasiswa binaannya dan memperbaruinya. Mahasiswa juga dapat memperbarui jadwal miliknya. Konflik diperiksa dalam transaksi database serializable.

### US-10 - Target dan pengingat

Target memiliki status terbuka atau selesai. Pengingat target dibuat untuk kedua pihak, muncul 24 jam sebelum batas waktu bila memungkinkan, dan dibersihkan ketika target selesai.
