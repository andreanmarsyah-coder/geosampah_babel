# GeoSampah Bangka Belitung

Prototipe layanan penjemputan sampah terpilah dan peta lokasi daur ulang di
Pangkalpinang. Backend REST API dan frontend React dijalankan secara terpisah.

## Persiapan

1. Jalankan MySQL melalui Laragon dan impor skema `geosampah_babel.sql` ke
   database `geosampah_babel`.
2. Pastikan konfigurasi koneksi dan `ADMIN_SIGNUP_CODE` di `backend/.env`
   sesuai dengan lingkungan lokal. Backend menyiapkan tabel kredensial dan sesi
   saat pertama kali dijalankan.
3. Pasang dependensi masing-masing aplikasi jika belum tersedia:

   ```powershell
   cd C:\laragon\www\geosampah\backend
   npm install
   ```

   ```powershell
   cd C:\laragon\www\geosampah\frontend
   npm install
   ```

## Menjalankan aplikasi

Jalankan backend di terminal pertama:

```powershell
cd C:\laragon\www\geosampah\backend
npm run dev
```

Jalankan frontend di terminal kedua:

```powershell
cd C:\laragon\www\geosampah\frontend
npm run dev
```

Buka frontend di <http://localhost:5173>. REST API berjalan di
<http://localhost:5000/api>. Pengguna dapat mendaftar sebagai Pelanggan atau
Admin. Pendaftaran Admin memerlukan kode `ADMIN_SIGNUP_CODE`; akun Admin awal
yang ada di database dapat membuat kata sandi menggunakan email yang terdaftar
dan kode tersebut. Sesi login menggunakan cookie HTTP-only dan dapat diakhiri
dengan tombol Keluar.
