# io.schoola

**Belajar di rumah, bertemu di kelas.** io.schoola adalah platform homeschooling interaktif. Murid menjelajahi kampus 3D sebagai avatar, bertemu guru dan teman di kelas, lalu mengerjakan materi, diskusi, dan ujian. Setiap mitra dapat merancang dan menerbitkan kelasnya. Owner dapat memantau aktivitas lintas instansi.

## Menjalankan prototipe

Ekstrak ZIP dan buka terminal di folder yang berisi `package.json`. Gunakan **Node.js 22.13 atau lebih baru**. Build React dan API kelas sudah disertakan.

```sh
npm start
```

Buka **http://localhost:5173** untuk landing page atau **http://localhost:5173/mobile** untuk tampilan ponsel. Di desktop, rute ponsel menampilkan pratinjau yang bisa dioperasikan. Kunci owner sementara muncul di terminal saat server dimulai. Untuk memakai kunci yang sama setelah server dimulai ulang, definisikan variabel lingkungan `OWNER_KEY` pada server.

**Pratinjau tanpa Node.js.** Buka `demo/io.schoola.html` langsung di browser desktop. File ini berisi landing page, contoh denah, kampus 3D, dan modul belajar mandiri. Studio mitra, pantauan kelas langsung, serta komunikasi antarpeserta membutuhkan server lokal yang dijalankan dengan perintah di atas.

## Memperbarui instalasi yang sudah dipakai

Jalankan versi baru pada alamat dan port yang sama. Jika mengekstraknya ke folder baru, hentikan server lama lalu salin folder data `.local/` dari instalasi sebelumnya ke folder proyek baru sebelum menjalankan `npm start`. Ini membawa basis data kelas, studio, dan undangan. Buka kembali aplikasi di profil browser yang sama untuk mengakses presensi, unggahan, serta draf ujian yang tersimpan di perangkat tersebut.

## Mengembangkan source

```sh
npm ci
npm run dev
```

Server pengembangan menyediakan hot reload dan API yang sama. Jalankan salah satu mode server pada port 5173. Jika port itu sudah digunakan, Vite menampilkan alternatif di terminal. Setelah mengubah source:

```sh
npm run build
npm run test:room
```

Build memeriksa tipe, menulis bundle Vite ke `.build/client/` dan memperbarui `demo/io.schoola.html` untuk `npm start`. `npm run build:worker` juga menghasilkan entry point Worker di `dist/server/index.js` beserta migrasi `dist/drizzle/` untuk deployment dengan binding D1 bernama `DB`.

## Mencoba alur utama

| Peran | Cara mencoba |
| --- | --- |
| Murid | Di menu siswa buka **Kehadiran**, pilih suasana hati dan check-in. Buka **Kampus 3D** lalu dekati Rumah Ilmu untuk membaca materi atau mencoba lab siklus air. Di **Ujian**, jawab kuis dan lihat pembahasan. Kembali ke presensi untuk check-out. |
| Mitra homeschooling | Buka **Studio kelas**, buat studio instansi dan pilih templat. Atur tata letak, nama, aksen ruang serta tindakan pada objek. Simpan draf, terbitkan, lalu pilih **Buka sebagai guru** atau buat undangan guru. Di **Materi belajar** unggah PDF, PPT/PPTX, video lokal atau tautan sesi langsung. Di **Kelola ujian**, susun soal dan kunci jawaban. |
| Guru dan murid | Guru membuka kelas dari studio atau lobi, memilih nama serta avatar, lalu menyalin undangan. Buka undangan di profil browser lain untuk masuk sebagai siswa. Ketuk lantai atau gunakan panah/WASD untuk mendekati peserta, lalu gunakan chat, mikrofon, kamera, atau angkat tangan. Mode fokus guru menghubungkan kelas secara menyeluruh. |
| Owner | Pilih **Admin → Pantau kelas**, masukkan **Kunci owner** dari terminal, lalu pilih **Buka ringkasan**. Setelah mitra membuat studio dan mengadakan kelas, jumlah instansi, desain terbit, sesi serta peserta aktif tersedia di sini. **Direktori mitra** dan **Ringkasan bisnis** memakai data contoh untuk alur administrasi. |

Untuk desktop, buka rute siswa di `/#/siswa/beranda`, mitra di `/#/mitra/studio`, dan owner di `/#/admin/pantau-kelas`. Pada ponsel gunakan tab bawah dan **Lainnya** untuk mengakses alur yang sama. **Keluar** dari panggilan mengakhiri sesi kelas. **Check-out** pada menu Kehadiran mencatat akhir hari belajar.

## Kelas di dua perangkat

Untuk dua profil browser di satu komputer gunakan `localhost:5173`. Pada dua perangkat, gunakan alamat server yang bisa dijangkau keduanya. Di macOS atau Linux, `HOST=0.0.0.0 npm start` membuka server di jaringan lokal. Undangan membawa alamat browser pembuatnya, jadi buka kelas dari alamat bersama sebelum menyalin tautan. Kamera dan mikrofon memerlukan izin browser dan HTTPS, atau localhost untuk pengujian satu komputer. Untuk koneksi lintas jaringan yang memerlukan relay, server mendukung `TURN_URLS` dan `TURN_SECRET`.

## Tema dan aset

- **Ungu anggur** `#653483` dipakai untuk tindakan utama dan fokus keyboard.
- **Hijau limau** `#C7E66B` menandai objek kelas yang bisa disentuh.
- **Merah muda pucat** `#F8E1EB` digunakan untuk pilihan aktif.
- Logo horizontal tersedia di `design/io-schoola-logo.svg` dan ikon mandiri di `design/io-schoola-icon.svg`. Nama merek ditulis **io.schoola** dengan huruf kecil.
- Token CSS ada di `src/styles/studio-kreasi.css`. Lembar palet ada di `design/Identitas-io.schoola.png`.
- Sepuluh model glTF biner (.glb) tersedia di `src/studio/assets/Aset-3D-io.schoola.zip` serta melalui katalog di editor. Geometrinya dapat dibangun kembali dengan `npm run assets:glb`.

## Susunan proyek

| Lokasi | Isi |
| --- | --- |
| `src/landing/` | Landing React, diorama, contoh denah, animasi GSAP dan Motion, gulir desktop Lenis |
| `src/world3d/`, `src/lab/` | Kampus Three.js, avatar, kamera, navigasi dan praktikum |
| `src/classroom/`, `src/studio/` | Ruang bersama, obrolan, WebRTC, editor mitra dan panel pemilik |
| `src/learning/`, `src/operations/` | Materi dan unggahan, forum, ujian, presensi dan direktori |
| `server/`, `drizzle/` | API kelas, signaling WebRTC, studio, migrasi data, dan pengujian |
| `demo/`, `scripts/` | Build mandiri, server lokal bawaan Node.js, dan alat build |

## Penyimpanan data demo

Kelas bersama, pesan, studio dan versi desain tersimpan di SQLite pada `.local/kelas.sqlite`. Peserta yang terhubung ke server yang sama melihat perubahan kelas. Presensi akademik, materi, forum, nilai, dan direktori bisnis memakai penyimpanan browser. Metadata berada di localStorage dan file unggahan di IndexedDB. Untuk melihat alur terbit → belajar → nilai lintas peran, ganti peran di profil browser yang sama. Gunakan profil terpisah untuk simulasi dua orang di kelas langsung. Soal dan kunci ujian disertakan dalam demo.

PDF dapat dibaca pada browser yang mendukung. Presentasi contoh memiliki penampil slide. PPT/PPTX unggahan dapat diunduh untuk dibuka di aplikasi presentasi. File lokal mengikuti batas demo 50 MB per berkas dan kuota browser. Kamera dan mikrofon menggunakan WebRTC antarpeserta. Akses kelas memakai undangan dan nama panggilan.

Tipografi menggunakan Nunito Sans dan Bricolage Grotesque. Pemberitahuan lisensi ada di `LICENSE` dan `licenses/`. Arah visual sebelumnya memakai *unslop* karya Damir Sokolovsky.
