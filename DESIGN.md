# DESIGN

## Arah

KQ Music Match adalah meja bedah, bukan etalase. Orang datang dengan satu lagu, lalu melihat bagaimana tujuh cara membaca lagu itu bisa menghasilkan jawaban yang berbeda. Karena itu halaman ini tidak didesain seperti layanan streaming: tidak ada baris "trending", tidak ada kartu fitur kosong, dan tidak ada angka yang tidak bisa dipertanggungjawabkan.

Nada visualnya malam biru: latar biru pekat, panel yang sedikit lebih terang, dan satu aksen biru langit yang dipakai untuk hal yang sedang aktif. Mode terang dengan palet biru muda tetap tersedia lewat tombol di header. Hasil analisis tetap ditulis seperti catatan kerja, dengan alasan dan angka yang bisa dibaca.

## Prinsip

1. **Satu lagu, tujuh bacaan.** Perbedaan hasil adalah inti produk, bukan gangguan yang harus disembunyikan.
2. **Tunjukkan kerja algoritma.** Tiap hasil membawa alasan skor. Racikan menunjukkan kontribusi tiap metode. Bandingkan menunjukkan skor asli, bukan skor yang sudah dicampur.
3. **Jangan mengarang.** Tidak ada statistik palsu, testimoni, atau klaim "AI" tanpa isi. Kalau data Deezer tidak lengkap, UI mengatakan itu.
4. **Kontrol harus hidup.** Setiap tombol yang terlihat punya efek. Kontrol yang tidak tersedia diberi alasan, bukan dibiarkan mati.
5. **Bahasa manusia.** Sapaan "kamu", kalimat pendek, tanpa emoji, tanpa em dash, dan tanpa jargon yang tidak dijelaskan.

## Sistem visual

### Warna

Palet mode gelap memakai tiga warna: **deep navy blue** `#0a1a2f`, **muted silver** `#b0b7c0`, dan **soft lavender** `#dcd0ff`. Mode terang tetap memakai keluarga biru muda: `#6dd3f7`, `#e6f4f4`, `#7ab4f9`, dan `#bbebfb`. Referensi itu dipakai sebagai keluarga warna, bukan sebagai tata letak atau kaligrafi.

Mode gelap memakai navy pekat supaya cover dan warna metode tetap menonjol, dengan silver untuk teks sekunder dan lavender untuk aksen. Mode terang membalik peran permukaan dan teks, tetapi tetap memakai keluarga biru muda.

| Token | Gelap | Terang | Pakai |
| --- | --- | --- | --- |
| `--ink` | `#0a1a2f` | `#eaf7fa` | Latar utama |
| `--ink-soft` | `#12233f` | `#ffffff` | Panel dan kartu |
| `--ink-raised` | `#1b2f50` | `#bbebfb` | Kontrol dan hover |
| `--sky` | `#dcd0ff` | `#6dd3f7` | Seleksi teks dan sorotan |
| `--sky-mid` | `#b0b7c0` | `#7ab4f9` | Cincin fokus kolom pencarian |
| `--line` | `#24395c` | `#a9d3e1` | Garis dekoratif dan batas kartu |
| `--line-soft` | `#1a2c4a` | `#c4e3ee` | Garis tipis |
| `--line-strong` | `#6e7fa0` | `#4f849b` | Batas kontrol interaktif |
| `--cream` | `#f2efff` | `#0e2a38` | Teks utama |
| `--cream-soft` | `#b0b7c0` | `#23495c` | Teks sekunder |
| `--muted` | `#a6afbe` | `#3f6577` | Label dan metadata |
| `--muted-strong` | `#8c96a6` | `#4c7183` | Label kecil |
| `--signal` | `#dcd0ff` | `#0b6a8f` | Aksen aktif, fokus, tautan |
| `--signal-soft` | `#efe9ff` | `#085878` | Hover aksen |
| `--signal-ink` | `#0a1a2f` | `#ffffff` | Teks di atas aksen |

Warna metode dipakai sebagai penanda, bukan hiasan: garis bawah tab, titik label, dan segmen bar racikan. Profil Sonik memakai `--signal`. Enam metode lain memakai token berikut. Di tema gelap, keenam token diturunkan dari keluarga navy, silver, dan lavender supaya menyatu. Di tema terang, tiap metode tetap punya hue sendiri supaya tetap terbaca di atas permukaan pucat.

| Token | Gelap | Terang | Metode |
| --- | --- | --- | --- |
| `--sage` | `#b7c8e8` | `#1c7a5e` | Jejak Kolaborasi |
| `--gold` | `#b0b7c0` | `#7a5c12` | Penonton Sama |
| `--slate` | `#93a6c9` | `#3d6b9e` | Linimasa |
| `--rose` | `#e6d9f2` | `#a34e66` | Momentum |
| `--sand` | `#7e8aa0` | `#5e7180` | Liar |
| `--teal` | `#c4b2ec` | `#0e7a78` | Selera Kamu |

Nilai metode disimpan sebagai referensi variabel (`var(--method-sonic)` dan seterusnya), bukan sebagai hex di JavaScript. Jadi saat tema berganti, tab, legenda, dan bar racikan ikut berganti tanpa render ulang.

Lavender dipakai hemat. Kalau semua hal berwarna lavender, tidak ada yang terasa aktif. Di mode gelap, sinyal adalah lavender lembut di atas navy. Di mode terang, sinyal adalah biru dalam di atas permukaan pucat. Teks yang harus dibaca selalu memakai `--cream`, bukan warna aksen.

### Tema

- Default adalah mode gelap. Preferensi disimpan di `localStorage` dengan kunci `kq.theme.v1` (dengan fallback `gema.theme.v1`), nilainya `"dark"` atau `"light"`.
- Tombol tema ada di header: target 44 x 44 px, label tetap "Mode gelap", `aria-pressed` bernilai `true` saat mode gelap aktif, dan ikon bulan atau matahari sesuai tema.
- Skrip kecil di `<head>` membaca preferensi sebelum paint, memasang `data-theme` di `<html>`, dan menyetel `meta[name="theme-color"]` supaya bilah browser tidak berkedip.
- `color-scheme` ikut berubah, jadi kontrol bawaan browser seperti scrollbar dan dialog mengikuti tema.
- Preferensi tema tidak masuk URL. URL hanya menyimpan lagu, metode, tampilan, dan gelombang.

### Tipografi

- **Instrument Serif** untuk judul dan nama lagu. Kontrasnya membuat halaman terasa seperti majalah musik, bukan dashboard.
- **Manrope** untuk UI dan paragraf. Bentuknya netral dan tetap enak dibaca di ukuran kecil.
- **IBM Plex Mono** untuk nomor metode, label teknis, skor, dan waktu. Angka monospaced membantu orang membandingkan kolom.

Skala teks tidak memakai rem yang seragam untuk semua hal. Judul hero besar dan rapat, label metode kecil dan renggang, skor tetap tenang. Ini hierarki lewat ukuran dan warna. Bayangan hanya dipakai pada elemen yang benar-benar melayang di atas konten lain: popover pencarian, pemutar, dan toast. Kartu hero datar tanpa bayangan.

Gradien latar punya tugas yang sama: radial lembut di kanan atas menandai area hero tempat seed ditampilkan, dan linear vertikal memberi kedalaman dari header ke halaman tanpa memotong teks. Keduanya memakai token tema (`--sky`, `--ink`) dengan intensitas rendah, jadi tidak berubah menjadi hiasan yang bersaing dengan cover.

### Layout

- Lebar maksimum 1240 px, dengan padding samping yang mengecil di layar sempit.
- Grid lab: panel seed 300 px yang sticky di kiri, konten utama fleksibel di kanan.
- Di bawah 960 px, grid menjadi satu kolom. Panel seed berubah menjadi grid dua kolom: cover 180 px di kiri, judul dan artis di kanan. Di bawah 700 px cover mengecil menjadi 120 px dan tetap membentang dua baris.
- Di bawah 520 px, padding halaman turun ke 1 rem dan baris hasil kehilangan padding samping.
- Pemutar preview fixed di bawah, dengan `--player-h` yang diperbesar di mobile agar kontrol dan progress tetap lega.
- Anak grid lab, racikan, dan bandingkan diberi `min-width: 0` supaya judul panjang dan tab yang bisa di-scroll tidak mendorong halaman melebar.

### Komponen

- **Baris hasil:** nomor, cover yang bisa diputar, judul, artis dan album, alasan, skor, aksi like dan tautan Deezer. Di mobile, alasan turun ke baris baru.
- **Tab metode:** teks plus nomor urut, garis bawah berwarna metode saat aktif. Tab bisa di-scroll horizontal, dengan target sentuh 44 px.
- **Pemilih algoritma:** tujuh chip di hero dengan titik warna metode. Satu chip aktif lewat `aria-pressed`, dan catatan "Yang dibaca" mengikuti pilihan. Memilih chip sebelum ada lab hanya menyimpan metode dan memfokuskan pencarian; kalau lab sudah ada, chip memindahkan tampilan ke Rekomendasi dan menggulir ke hasil. Target sentuh 44 px, dan chip membungkus di layar sempit alih-alih di-scroll horizontal.
- **Kontrol gelombang:** tombol "Gelombang baru" dengan status "Gelombang 1 dari 5" di bawahnya. Tombol memakai target 44 px, berubah menjadi "Ulang gelombang" di gelombang terakhir, dan memutar kembali ke gelombang pertama setelah itu. Di bawah 700 px tombol membentang penuh. Status memakai `aria-live="polite"`, dan tombol membawa `aria-busy` saat gelombang sedang disusun.
- **Slider bobot:** track tipis dengan warna metode, nilai persen di kanan. Preset berupa tombol teks, bukan kartu.
- **Bar racikan:** segmen bertumpuk yang menunjukkan porsi kontribusi tiap metode. Legenda di bawah menjelaskan warna.
- **Kolom bandingkan:** maksimal tiga kolom, masing-masing delapan baris. Lagu yang muncul di metode lain diberi penanda "Juga di ..." atau "Muncul di semua metode terpilih."
- **Dialog koleksi:** dialog native, dua bagian (disimpan dan riwayat), tombol hapus per lagu dan hapus riwayat.
- **Pemutar:** cover, judul, kontrol prev/play/next, progress 30 detik, canvas visualizer, tautan Deezer, dan tombol tutup.

## Tujuh metode

| Metode | Yang dibaca | Rumus di UI | Titik buta |
| --- | --- | --- | --- |
| Profil Sonik | Tempo, gain, tahun, popularitas, durasi, genre | `0.75 x fitur + 0.25 x genre` | Lirik, mood, konteks |
| Jejak Kolaborasi | Kedekatan graph, kolaborator, artis sama, skala audiens | `0.55 x graph + 0.20 x kolaborator + 0.15 x artis sama + 0.10 x audiens` | Bunyi yang mirip tanpa hubungan graph |
| Penonton Sama | Irisan daftar artis terkait (Jaccard) | `0.75 x irisan Jaccard + 0.15 x tetangga langsung + 0.10 x audiens` | Bunyi, artis tanpa daftar terkait |
| Linimasa | Tahun rilis, label, genre | `0.55 x tahun + 0.25 x genre + 0.20 x label` | Lagu baru yang mirip tapi jauh dari era seed |
| Momentum | Rank, posisi di daftar teratas, kebaruan | `0.55 x rank + 0.25 x posisi + 0.20 x kebaruan` | Kemiripan dengan seed |
| Liar | Jarak, genre bersebelahan, kualitas, deep cut | `0.38 x jarak + 0.32 x genre + 0.22 x kualitas + 0.08 x deep cut` | Kedekatan yang aman |
| Selera Kamu | Centroid fitur dan genre dari like | `0.80 x pusat selera + 0.20 x artis tersimpan` | Selera yang berubah cepat |

Penonton Sama memakai **Jaccard**, yaitu irisan dibagi gabungan dua daftar tetangga. Daftar diminta dengan batas 20 untuk kedua sisi, jadi ukuran daftar relatif sebanding. Jaccard simetris dan menghukum irisan yang sangat tipis, sehingga skor tinggi benar-benar berarti banyak tetangga yang sama. Konsekuensinya metode ini lebih keras daripada overlap coefficient: kalau dua artis hanya berbagi satu atau dua nama dari 20, skornya tetap rendah. KQ Music Match membiarkan hasilnya sedikit dan jujur daripada menaikkan skor dengan pembagi yang lebih longgar. Daftar tetangga hanya diambil untuk sampai 15 artis kandidat per gelombang, jadi tidak semua kandidat punya skor di metode ini.

Skor tiap metode adalah kemiripan berbobot absolut 0 sampai 100, bukan probabilitas dan bukan normalisasi minimum-maksimum di dalam gelombang. Karena itu skor metode yang sama bisa dibandingkan antar gelombang: kandidat gelombang pertama memang dinilai dengan rumus yang sama. Metode dengan data tipis tetap bisa memberi skor tinggi saat kandidatnya lemah, misalnya Penonton Sama yang hanya berbagi satu tetangga. Racikan adalah pengecualian: ia menormalkan tiap metode terhadap hasil teratasnya sebelum memakai bobot. UI menulis catatan saat BPM atau gain tidak tersedia, dan metode yang benar-benar tidak punya data ditandai tidak tersedia. Tiap hasil membawa rincian kontribusi per fitur yang bisa dibuka.

## Pipeline data

1. Ambil track seed, artis, album, dan sampai 20 artis terkait dari Deezer.
2. Susun pool kandidat dari 12 track teratas artis seed, 12 track album seed, dan 10 track teratas dari sampai 20 artis terkait.
3. Buang duplikat dengan kunci artis dan judul yang dinormalisasi (fitur, versi, dan embel-embel dalam kurung diabaikan). Kalau ada duplikat, pertahankan rank tertinggi dan gabungkan metadata posisi.
4. Urutkan kandidat per artis, lalu ambil bergiliran supaya tiap gelombang tidak dipenuhi satu artis atau satu album. Potong menjadi gelombang berisi 20 lagu, maksimal lima gelombang.
5. Untuk gelombang yang diminta, ambil detail track dan metadata album untuk genre, label, dan tahun.
6. Ambil daftar artis terkait untuk sampai 15 artis kandidat di gelombang itu. Data ini dipakai Penonton Sama.
7. Skor semua metode, urutkan, lalu ambil 12 hasil per metode dengan batas maksimal 2 lagu per artis. Kalau hasil kurang dari 12, sisa diisi dari overflow.
8. Selera Kamu hanya dihitung kalau ada minimal dua like. Like dikirim dari browser, dibersihkan di server, dan tidak disimpan. Lagu yang ditandai kurang cocok dan artis yang disembunyikan dikeluarkan dari semua hasil; Selera Kamu juga menjauh dari pusat fitur lagu yang ditolak.
9. Kalau ada lagu fokus ("lebih seperti ini"), kandidat gelombang yang sama diurutkan ulang menurut kemiripan ke lagu fokus di respons `focus`, tanpa mengganti seed. Setelah gelombang pertama tampil, klien mengambil gelombang berikutnya di latar belakang supaya tombol gelombang instan.

Pool kandidat dibatasi supaya lab pertama selesai dalam hitungan detik dan tidak memicu rate limit Deezer. Gelombang pertama memuat 20 lagu, jadi detail dan daftar tetangga tidak diambil untuk seluruh pool sekaligus. Konsekuensinya, KQ Music Match bukan mesin pencari katalog global. Ini lab untuk satu lingkaran seed, dengan beberapa gelombang untuk mencoba arah yang berbeda.

## Perhitungan racikan

Racikan hanya memakai metode yang tersedia dan bobotnya lebih dari nol.

Untuk tiap metode:

```text
kontribusi = (skor lagu / skor tertinggi metode) x bobot metode
```

Skor akhir:

```text
skor racikan = (jumlah kontribusi / total bobot aktif) x 100
```

Lagu yang tidak muncul di suatu metode dihitung nol dari metode itu. Karena itu tiap baris menampilkan `x dari y metode aktif` dan `terkuat ...`. Cakupan adalah cara jujur menunjukkan bahwa skor tinggi bisa datang dari satu metode saja.

Normalisasi per metode membuat bobot bisa dibandingkan meskipun skala antar metode berbeda. Efek sampingnya, hasil teratas sebuah metode selalu mendapat porsi penuh, walaupun skor absolutnya rendah. Ini disengaja: yang dibandingkan adalah peringkat di dalam metode, bukan kualitas absolut lintas metode. Kalau yang diinginkan adalah skor absolut, normalisasi ini harus dibuang dan bobot tidak lagi adil.

Preset:

- **Seimbang:** sonic 30, graph 20, colisten 15, era 10, momentum 10, wild 5, taste 10.
- **Dekat:** sonic 40, graph 20, colisten 20, era 10, momentum 5, wild 0, taste 5.
- **Petualang:** sonic 10, graph 10, colisten 5, era 5, momentum 5, wild 50, taste 15.
- **Hits:** sonic 15, graph 10, colisten 5, era 5, momentum 50, wild 5, taste 10.

## Bandingkan

Bandingkan memakai 8 hasil teratas tiap metode. Minimal dua metode, maksimal tiga. Batas tiga diambil supaya kolom tetap terbaca di desktop dan tidak menjadi grid yang mustahil di mobile.

Yang ditampilkan adalah skor asli tiap metode, bukan skor yang sudah dinormalisasi. Ringkasan di atas menghitung berapa lagu yang muncul di lebih dari satu metode. Kalau tidak ada irisan, UI tidak memaksakan kesimpulan: itu justru bukti bahwa metode membaca sisi yang berbeda.

## State dan URL

- URL menyimpan `track`, `method`, `view`, `wave`, dan `focus`, ditulis dengan `replaceState` supaya tidak membanjiri riwayat browser. `wave` dihilangkan saat bernilai 0.
- Like, dislike, artis tersembunyi, riwayat, bobot, metode terakhir, dan tema disimpan di localStorage. Tampilan mengikuti URL. Kalau pengguna masuk, like, dislike, artis tersembunyi, riwayat, dan bobot juga disinkronkan ke akun lewat cookie sesi `httpOnly`; token sesi disimpan di server sebagai hash SHA-256 dan kata sandi minimal 8 karakter.
- Like di klien dibatasi 40, riwayat 12, bobot dibulatkan ke kelipatan 5.
- Like dikirim ke server hanya saat menghitung ulang lab. Server membatasi 30 like dan tidak menyimpan profil.
- Setiap like memicu hitung ulang dengan debounce 350 ms supaya klik beruntun tidak menghasilkan beberapa permintaan lab.

## Interaksi

- **Pencarian:** combobox dengan `aria-expanded`, `aria-controls`, dan `aria-activedescendant`. `Enter` membuka hasil pertama, panah memilih, `Escape` menutup. `role="listbox"` hanya dipasang saat ada opsi, sehingga saat idle elemen tidak melanggar aturan anak ARIA.
- **Tab:** roving tabindex. Panah kiri dan kanan berpindah tab, `Home` dan `End` ke ujung. Tab metode berada di dalam panel dan memakai pola yang sama.
- **Like:** perubahan langsung terlihat, lalu lab dihitung ulang. Kalau like baru membuka Selera Kamu, tab metode ikut berubah dari terkunci menjadi aktif.
- **Gelombang baru:** tombol mengambil gelombang berikutnya dari pool yang sama, bukan mengocok ulang hasil. Kandidat antar gelombang tidak beririsan. Saat memuat, tombol membawa `aria-busy` dan status tetap terbaca. Di gelombang terakhir tombol berubah menjadi "Ulang gelombang" dan memutar ke gelombang pertama. Error mempertahankan gelombang yang sedang aktif supaya pengguna tidak kehilangan konteks.
- **Koleksi:** dialog native, fokus pindah ke dialog, tombol hapus menjaga fokus pada tombol berikutnya. Riwayat punya keadaan kosong sendiri.
- **Pemutar:** antrean diambil dari daftar yang sedang terlihat (rekomendasi, racikan, atau bandingkan). Preview diputar lewat proxy same-origin supaya visualizer Web Audio tidak kena CORS. Kalau preview gagal, pemutar berhenti, progress direset, dan pengguna diberi pesan.
- **Salin tautan:** memakai Clipboard API. Kalau browser menolak, muncul prompt sebagai fallback, bukan tombol yang diam saja.

## Keadaan kosong, memuat, dan error

- **Kosong:** menjelaskan bahwa belum ada lagu yang dibedah, dan bahwa proses pertama biasanya 8 sampai 15 detik, tergantung respons Deezer.
- **Memuat:** skeleton cover dan baris, dengan teks yang mengatakan apa yang sedang dibaca.
- **Error:** pesan spesifik dari server, tombol coba lagi, dan jalan keluar untuk mengganti lagu.
- **Metode terkunci:** kartu menjelaskan ambang yang belum terpenuhi. Tidak ada hasil palsu untuk mengisi ruang.
- **Preview tidak tersedia:** tombol putar dimatikan dan labelnya mengatakan preview tidak tersedia.
- **Pencarian kosong atau gagal:** status ditulis di dalam daftar, dengan tombol coba lagi saat error.

## Aksesibilitas

- Skip link ke konten utama, landmark `header`, `nav`, `main`, `footer`.
- Fokus terlihat di semua kontrol. Target sentuh minimal 44 px, termasuk brand, nav, preset, tab metode, dan slider.
- Label eksplisit untuk kontrol ikon: putar, jeda, sebelumnya, berikutnya, tutup, hapus, salin, dan tema.
- `aria-live` untuk status pencarian, lab, dan toast. Pemutar memakai `aria-label` yang berubah sesuai keadaan.
- Canvas visualizer `aria-hidden` karena murni dekoratif.
- `prefers-reduced-motion` mematikan smooth scroll dan animasi yang tidak perlu.
- Kontras teks utama, teks sekunder, label kecil, dan warna metode diuji di kedua tema. Batas kontrol interaktif memakai `--line-strong` supaya tetap terlihat. Warna metode dipakai untuk penanda, bukan satu-satunya pembawa informasi; nama metode selalu ditulis.
- Tombol tema punya label tetap, `aria-pressed` yang jujur, dan cincin fokus yang sama dengan kontrol lain. Perubahan tema tidak memindahkan fokus.
- Uji Lighthouse terakhir di kedua tema: aksesibilitas 1.0, best practices 1.0, SEO 1.0. Sebelum perbaikan, `aria-required-children` gagal karena `role="listbox"` statis berisi status. Perbaikan: role dipasang dan dilepas oleh `paintSearch()` sesuai isi.

## Tradeoff dan hal yang belum

- **Metadata, bukan gelombang audio.** Deezer memberi BPM dan gain, bukan vektor audio penuh. Profil Sonik karena itu disebut sebagai pendekatan metadata, bukan analisis sinyal.
- **Kandidat berlapis.** Pool mentah bisa berisi lebih dari 100 lagu, tetapi yang dipakai maksimal 100, dibagi menjadi lima gelombang berisi 20 lagu. Cukup untuk beberapa arah, tetapi tetap bukan seluruh katalog. Gelombang berikutnya sengaja berisi kandidat yang lebih jauh dari seed.
- **Momentum memakai tahun berjalan.** Kebaruan dihitung terhadap tahun saat ini. Kalau data tahun rilis tidak tersedia, skor kebaruan diturunkan.
- **Selera Kamu berbasis dua like.** Ambang rendah membuat metode ini cepat berubah dan mudah bias ke lagu yang baru disimpan.
- **Normalisasi racikan.** Keputusan ini membuat bobot adil antar metode, tetapi menyembunyikan perbedaan kualitas absolut. Cakupan per lagu adalah kompensasinya.
- **Bandingkan maksimal tiga.** Kolom keempat akan membuat perbandingan sulit dibaca, terutama di layar sempit.
- **Akun opsional.** Tanpa masuk, semua state tetap lokal. Kalau masuk, sesi memakai cookie `httpOnly` dan sinkronisasi hanya menambah cakupan antar perangkat, bukan menggantikan penyimpanan lokal.
- **Deezer publik.** Tidak ada SLA. Kalau Deezer membatasi atau mengubah bentuk respons, lab bisa gagal dan hanya bisa menampilkan error yang jujur.

## Verifikasi

Tes otomatis (`npm test`) mencakup oktaf BPM, Jaccard Penonton Sama, kebaruan Momentum memakai tahun berjalan, pengecualian dislike dan artis tersembunyi, ranking fokus, dedupe, gelombang yang tidak beririsan, registrasi dan login auth, sesi hash, serta sinkronisasi dislike. `npm run check:client` memastikan salinan `public/js/methods.js` dan `public/js/genres.js` sama dengan `src/`.

Yang sudah diuji secara manual:

- Pencarian, pemilihan seed, muat lab pertama, dan muat ulang dengan cache.
- Pemilih algoritma: memilih sebelum dan sesudah lab, `aria-pressed`, catatan "Yang dibaca", persistensi, fokus pencarian, dan fokus tab metode.
- Tujuh tab metode, termasuk metode terkunci dan hasil yang kosong.
- Bandingkan 2 dan 3 metode, penanda irisan, dan skor asli.
- Racikan dengan empat preset, slider, cakupan, dan urutan hasil.
- Like, unlock Selera Kamu, hapus like, dan hitung ulang.
- Kurang cocok, sembunyikan artis, lebih seperti ini, rincian skor, dan batalkan dari Koleksi.
- Sign up dan sign in: validasi per field, kata sandi minimal 8 karakter, sesi cookie, dan sinkronisasi setelah masuk.
- Koleksi, hapus per lagu, hapus riwayat, dan keadaan kosong.
- Pemutar: seed, antrean racikan, pause, lanjut, next, prev, seek, dan error preview.
- Keyboard: `/`, panah tab, `Home`, `End`, `Escape`.
- URL langsung dengan `track`, `method`, `view`, dan `wave`, lalu reload.
- Gelombang baru: tombol, status, `aria-busy`, kandidat baru tanpa irisan, gelombang terakhir, putar balik ke gelombang pertama, dan `wave` di URL.
- Lebar 390, 700, dan 1200 px. Tidak ada overflow horizontal setelah perbaikan `min-width: 0` dan layout seed mobile. Pemilih algoritma membungkus menjadi dua atau tiga baris tanpa melewati batas kontainer. Tombol gelombang membentang penuh di bawah 700 px dan tetap 44 px.
- Tema gelap dan terang: toggle lewat keyboard, persistensi setelah reload, `theme-color`, warna metode di tab dan bar racikan, pemutar, dialog koleksi, dan tampilan bandingkan.
- Palet gelap navy, silver, dan lavender: kontras teks 5,85 sampai 15,45, warna metode 5,02 sampai 12,96, dan batas kontrol 4,33. Tema terang tetap memakai palet biru muda.
- Lighthouse di kedua tema tanpa kegagalan aksesibilitas, best practices, atau SEO.
