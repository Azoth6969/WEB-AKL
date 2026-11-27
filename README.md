# Akl Accounting Compass

Buatkan sebuah website aplikasi pembelajaran dan pengelolaan akuntansi khusus untuk jurusan Akuntansi dan Keuangan Lembaga (AKL) SMK.

Nama aplikasi: AKL Accounting System

Website harus memiliki desain modern, profesional, minimalis, responsif, dan mudah digunakan oleh siswa maupun guru. Gunakan bahasa Indonesia untuk seluruh tampilan, menu, tombol, notifikasi, dan laporan.

1. SISTEM LOGIN DAN AUTENTIKASI

Sebelum masuk ke dashboard, pengguna wajib melakukan login.

Buat halaman login dengan:

Username atau email.

Password.

Tombol tampilkan/sembunyikan password.

Tombol login.

Fitur logout.

Validasi akun dan password.

Pesan jika login gagal.

Fitur lupa password jika memungkinkan.

Terdapat dua jenis role pengguna:

A. Administrator

Memiliki akses penuh ke seluruh website.

Dapat melihat seluruh akun pengguna yang terdaftar.

Dapat membuat akun baru.

Dapat mengedit data akun.

Dapat menghapus akun.

Dapat mengaktifkan atau menonaktifkan akun.

Dapat mereset password pengguna.

Dapat menentukan role pengguna.

Dapat melihat aktivitas pengguna.

B. Siswa / Pengguna

Dapat mengakses fitur jurnal dan laporan akuntansi.

Dapat menambahkan, mengedit, dan menghapus data miliknya sendiri.

Tidak dapat mengakses halaman administrator.

Tidak dapat mengelola akun pengguna lain.

Data setiap pengguna harus terpisah dan tidak dapat dilihat oleh pengguna lain.

Sediakan akun administrator awal yang dapat digunakan untuk pertama kali masuk. Pastikan kredensial awal dapat dikonfigurasi dengan aman dan tidak ditanam secara permanen di frontend.

2. DASHBOARD UTAMA

Setelah berhasil login, tampilkan dashboard dengan informasi:

Total jurnal umum.

Total jurnal penyesuaian.

Total transaksi.

Total debit.

Total kredit.

Ringkasan saldo.

Aktivitas terakhir.

Informasi periode akuntansi yang sedang dikerjakan.

Buat sidebar navigasi dengan menu:

Dashboard

Jurnal Umum

Jurnal Penyesuaian

Jurnal Perubahan Modal

Neraca Saldo

Neraca Saldo Setelah Penutupan

Manajemen Akun (khusus administrator)

Pengaturan

Logout

3. JURNAL UMUM

Buat halaman jurnal umum dengan tabel akuntansi yang memiliki kolom:

Nomor.

Tanggal transaksi.

Keterangan.

Kode akun.

Nama akun.

Debit.

Kredit.

Fitur:

Tambah transaksi.

Edit transaksi.

Hapus transaksi.

Pencarian transaksi.

Filter berdasarkan tanggal dan periode.

Tambahkan beberapa baris akun dalam satu transaksi.

Perhitungan otomatis total debit dan kredit.

Validasi agar total debit harus sama dengan total kredit sebelum transaksi disimpan.

Rekap saldo setiap akun.

Menampilkan total kesel

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e62fdcdb-ac84-5354-bd8c-1d1447dd4ee2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
