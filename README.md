<div align="center">

<img src="./docs/assets/civic-pulse-hero.svg" alt="Civic Pulse Animated Hero Banner" width="100%" />

<h1>CIVIC PULSE</h1>

<p><strong><em>Pantau, Laporkan, dan Jaga Lingkungan Kita Bersama</em></strong></p>

<p>
  Aplikasi pelaporan kebencanaan, lingkungan, dan infrastruktur publik lintas platform (iOS, Android, Web) berbasis <strong>Geospasial Offline-First</strong> yang terintegrasi penuh dengan <strong>Supabase Cloud Sync</strong>. Dirancang untuk tetap presisi, aman, responsif di 60 FPS, dan tangguh meski berada di zona darurat tanpa sinyal seluler.
</p>

<p>
  <img src="https://img.shields.io/badge/Expo-SDK_58-2F6F5E?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React_Native-0.88-235347?style=for-the-badge&logo=react&logoColor=white" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/TypeScript-Strict_0_Error-2F6F5E?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/Supabase-Cloud_%2B_RLS-235347?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase Cloud and RLS" />
</p>
<p>
  <img src="https://img.shields.io/badge/Zustand-Offline_First-2F6F5E?style=for-the-badge&logo=react&logoColor=white" alt="Zustand Offline First" />
  <img src="https://img.shields.io/badge/RxJS-Reactive_Search-235347?style=for-the-badge&logo=reactivex&logoColor=white" alt="RxJS Reactive Search" />
  <img src="https://img.shields.io/badge/Reanimated-60_FPS-2F6F5E?style=for-the-badge&logo=react&logoColor=white" alt="Reanimated 60 FPS" />
  <img src="https://img.shields.io/badge/Tests-69%2F69_Passing-235347?style=for-the-badge&logo=jest&logoColor=white" alt="Tests 69 of 69 Passing" />
  <a href="https://expo.dev/accounts/thvtzy/projects/civic-pulse/builds/b49989c5-c40d-4ebe-beb4-b40521953cdc">
    <img src="https://img.shields.io/badge/Android_EAS-APK_Ready-E07A52?style=for-the-badge&logo=android&logoColor=white" alt="Android EAS APK Ready" />
  </a>
</p>

</div>

---

## Daftar Isi

1. [Ringkasan Proyek dan Fitur Unggulan](#ringkasan-proyek-dan-fitur-unggulan)
2. [Filosofi Nilai dan Pilar AIK](#filosofi-nilai-dan-pilar-aik)
3. [Sistem Desain dan Identitas Visual](#sistem-desain-dan-identitas-visual)
4. [Arsitektur Sistem dan Skema Database Supabase](#arsitektur-sistem-dan-skema-database-supabase)
5. [Alur Lengkap Aplikasi](#alur-lengkap-aplikasi)
6. [Anggota Tim Kelompok 6 dan Rincian Kontribusi](#anggota-tim-kelompok-6-dan-rincian-kontribusi)
7. [Panduan Setup Konfigurasi Verifikasi dan EAS Build](#panduan-setup-konfigurasi-verifikasi-dan-eas-build)

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Ringkasan Proyek dan Fitur Unggulan

Civic Pulse dibangun untuk mengatasi empat persoalan klasik pelaporan warga di lapangan: hilangnya laporan saat jaringan terputus di zona bencana, risiko kebocoran identitas sensitif (NIK), ketidakpresisian titik koordinat lokasi, serta penurunan performa UI (*frame drop* dan *memory leak*) pada aplikasi berbasis peta dan sensor.

### Kapabilitas Production-Ready

| Area Fungsional | Deskripsi Kemampuan | Modul Utama |
| :--- | :--- | :--- |
| **Peta Satelit Realistis Lintas Platform** | Mode **Hybrid Satellite** (`hybridFlyover` di iOS dan `hybrid` di Android) lengkap dengan bangunan, landmark, dan tombol toggle `Satelit / Peta` pada Native (`react-native-maps`). Pada Web (`Leaflet`), menggunakan tile hybrid resolusi tinggi berlabel jalan Bahasa Indonesia (`&hl=id`), `maxNativeZoom: 20` dengan upscale mulus hingga zoom `21` (bebas *"Map data not yet available"*), serta fallback otomatis **CartoDB Voyager** saat tile gagal dimuat. | `src/app/index.tsx`, `src/components/InteractiveMap.tsx`, `src/components/WebMapView.tsx`, `src/utils/esriLeafletHtml.ts` |
| **Interactive Map Pin Picker (Geser Titik Akurat)** | Mode bidik titik kejadian penuh layar (Portrait & Landscape) dengan pin target presisi (`#E07A52`) tepat di titik pusat peta, pembacaan koordinat 6 desimal secara langsung, tombol cepat `"Lokasi Saya"`, konfirmasi `"Gunakan Lokasi Ini"`, serta tombol `"Geser Titik"` dari dalam formulir laporan tanpa menghapus ketikan atau foto yang sudah diisi. | `src/app/index.tsx`, `src/components/AddReportModal.tsx`, `src/components/WebMapView.tsx`, `src/utils/esriLeafletHtml.ts` |
| **Sistem Akun, Autentikasi 3-Layar & Proteksi Pelaporan** | Alur autentikasi modern 3 tampilan (**Welcome**, **Masuk**, **Daftar Akun**) dengan ilustrasi lokal `assets/images/earth-hero.png` dan ornamen daun botani SVG (`react-native-svg`). Registrasi mewajibkan 16 digit NIK valid, pelaporan terproteksi (*auth-gated reporting*), pengisian NIK otomatis tersamar (`3573 •••• •••• 7890`), serta foto profil permanen (kamera JIT/galeri tersimpan di sandbox lokal dan Supabase Storage). | `src/components/AuthModal.tsx`, `src/components/AuthLeafDecor.tsx`, `src/components/AccountModal.tsx`, `src/services/authService.ts`, `src/store/useAuthStore.ts` |
| **Sinkronisasi Cloud Supabase & Graceful Offline-First** | Integrasi PostgreSQL (`public.reports` dan `public.profiles` dengan RLS), langganan **Supabase Realtime** dengan pemulihan *exponential backoff* + *AppState foreground refresh*, serta antrean offline persisten (`AsyncStorage`/`localStorage`) dengan mekanisme *self-healing* JSON dan auto-sync otomatis saat perangkat kembali online. | `src/services/supabaseClient.ts`, `src/services/reportSync.ts`, `src/services/offlineQueueStorage.ts`, `src/store/useNetworkStore.ts`, `src/hooks/useNetworkSync.ts` |
| **Draggable Bottom Sheet 3-State & Pencarian Reaktif RxJS** | Panel `"Laporan Warga"` interaktif yang dapat ditarik ke posisi **Collapsed** (peta penuh), **Half** (50%), dan **Expanded** (~82%) di 60 FPS (`react-native-reanimated` + `PanResponder`), dipadukan dengan `SearchFilterBar` di dalam sheet (auto-expand saat fokus input) dan pipeline RxJS (`debounceTime(250)`, `distinctUntilChanged`, `switchMap`, `catchError`). | `src/app/index.tsx`, `src/components/SearchFilterBar.tsx`, `src/hooks/useReportSearch.ts`, `src/components/SkeletonLoader.tsx` |
| **Stempel Waktu Otomatis & Desain Soft Sage** | Waktu laporan (Hari, Tanggal, Jam dengan singkatan bulan 3 huruf Indonesia seperti `Jumat, 25 Des 2026 • 15.52 WIB`) terkunci otomatis dari jam perangkat (*read-only* dengan badge `"Otomatis"`), kalkulasi jarak spasial **Haversine** real-time, serta kontras tegas untuk badge dan tombol tingkat bahaya (`Tinggi`, `Sedang`, `Rendah`). | `src/utils/formatDateTime.ts`, `src/utils/haversine.ts`, `src/components/AddReportModal.tsx`, `src/components/ReportDetailCard.tsx` |

<div align="center">
  <img src="./docs/assets/forest-fire-alert.svg" alt="Simulasi Darurat Kebakaran Hutan Civic Pulse" width="100%" />
</div>

> **Skenario Darurat Tanpa Sinyal:** Saat kebakaran hutan, banjir, atau longsor memutus infrastruktur telekomunikasi di lapangan, pelapor tetap dapat menggeser pin target ke koordinat kejadian secara akurat, menghitung jarak aman berbasis rumus Haversine, melampirkan foto bukti ke *scoped storage* lokal, dan menyimpan laporan ke antrean offline persisten. Begitu sinyal kembali tersedia, `useNetworkSync` otomatis menyinkronkan laporan ke Supabase tanpa kehilangan data dan tanpa menyertakan NIK pada payload publik.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Filosofi Nilai dan Pilar AIK

Ilustrasi vektor **Bola Bumi di atas dua tangan yang menengadah** mencerminkan amanah menjaga keberlanjutan lingkungan hidup (*Khalifah fil Ardh*), kerendahan hati dalam berikhtiar melalui teknologi, dan kepedulian nyata terhadap keselamatan sesama warga.

| Pilar AIK | Prinsip Etis | Bukti Implementasi Teknis di Civic Pulse |
| :--- | :--- | :--- |
| **Ikhlas** | Kemaslahatan publik dan inklusivitas tanpa diskriminasi | Arsitektur *Offline-First* di zona darurat tanpa sinyal, aksesibilitas penuh (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`), serta layout responsif lintas orientasi Portrait/Landscape dan lintas platform Native/Web. |
| **Itqan** | Profesionalitas, presisi, dan keunggulan mutu rekayasa | TypeScript Strict Mode (0 error, 0 `any`, 0 `@ts-ignore`), *16-Millisecond Mandate* 60 FPS (`React.memo`, `useMemo`, `useCallback`, selector Zustand granular), *Zero Memory Leak* pada seluruh watcher/stream/animasi, serta **13/13 suite (69/69 test case) lulus 100%**. |
| **Amanah** | Keamanan, privasi identitas, dan integritas data warga | Enkripsi hardware Keychain/Keystore via `expo-secure-store`, kebijakan privasi ketat yang menghapus `reporterNik` sebelum dikirim ke tabel publik `public.reports`, Row Level Security (`auth.uid() = id`) pada `public.profiles`, *Just-In-Time Permissions*, dan 0 *hardcoded secrets*. |

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Sistem Desain dan Identitas Visual

Civic Pulse menerapkan palet **Soft Sage Eco-Theme** yang terinspirasi dari gerakan penghijauan dan keberlanjutan kota (*SDG 11*): permukaan didominasi putih bersih dan abu-abu hangat bersentuhan sage lembut, sementara hijau hutan dan coral hangat dipakai secara terukur untuk menjaga fokus visual dan keterbacaan tinggi di atas citra satelit.

### Palet Warna Resmi

| Kode Hex | Nama Token | Peran dan Penggunaan Utama |
| :--- | :--- | :--- |
| `#2F6F5E` | Primary Soft Sage Forest | Tombol utama (`+ Buat Laporan`, `Kirim Laporan`, `Gunakan Lokasi Ini`), chip kategori aktif, tingkat bahaya **Rendah** aktif, dan titik posisi pengguna |
| `#235347` | Deep Forest | Teks aksen berdaya baca tinggi, border tombol primer, status ditekan (*pressed state*), dan teks kontrol peta |
| `#E07A52` | Warm Coral | Tombol aksi utama autentikasi (*Daftar Akun*, *Masuk Sekarang*) pada `AuthModal` dan kepala pin target lokasi di tengah peta |
| `#F6F8F7` | Warm Sage Canvas | Latar belakang utama panel *Draggable Bottom Sheet* `"Laporan Warga"`, kolom input tidak aktif, dan kotak koordinat |
| `#EFF4F2` | Soft Mint Surface | Latar belakang tombol sekunder (`Lokasi Saya`, `Ambil Foto`, `Pilih Galeri`), kartu waktu otomatis, kartu akun terverifikasi, dan badge jumlah laporan |
| `#DCE5E1` | Sage Hairline Border | Garis tepi halus untuk kartu laporan, modal, chip tidak aktif, tombol kontrol peta, dan kotak input |
| `#1E2925` / `#64746F` / `#85948E` | Neutral Ink Hierarchy | Teks judul & isi utama (`#1E2925`), teks deskripsi sekunder (`#64746F`), dan warna placeholder eksplisit (`#85948E`) agar selalu terbaca di iOS dan Android |
| `#C93B3B` / `#FEE2E2` / `#B91C1C` | Severity High (Tinggi) | Tombol aktif solid `#C93B3B` (border `#B32D2D`); badge daftar berlatar `#FEE2E2`, border `#FCA5A5`, teks `#B91C1C`, dan titik indikator `#DC2626` |
| `#D97706` / `#FEF3C7` / `#B45309` | Severity Medium (Sedang) | Tombol aktif solid `#D97706` (border `#B45309`); badge daftar berlatar `#FEF3C7`, border `#FCD34D`, teks `#B45309`, dan titik indikator `#D97706` |
| `#2F6F5E` / `#E6F2EE` / `#235347` | Severity Low (Rendah) | Tombol aktif solid `#2F6F5E` (border `#235347`); badge daftar berlatar `#E6F2EE`, border `#A7C9BE`, teks `#235347`, dan titik indikator `#2F6F5E` |

### Prinsip Tipografi dan Tata Letak
- **Hierarki Kontras Tinggi**: Tombol Tingkat Bahaya saat tidak aktif menggunakan permukaan putih netral (`#FFFFFF`, border `#DCE5E1`, teks `#1E2925`) dengan titik warna solid `8x8` di sisi kiri, lalu berubah menjadi warna solid penuh saat dipilih agar tidak tampak pudar atau mengambang.
- **Zero Layout Shift & Safe Area**: Root aplikasi dibungkus `SafeAreaProvider`, elemen mengambang memperhitungkan `useSafeAreaInsets()`, dan status pemuatan awal menggunakan `SkeletonLoader` berdimensi identik dengan kartu asli.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Arsitektur Sistem dan Skema Database Supabase

### Diagram Arsitektur Berlapis

```mermaid
flowchart TB
    subgraph UI["UI Layer (60 FPS + Responsive + Accessibility)"]
        U1["src/app/_layout.tsx (SafeAreaProvider)"]
        U2["src/app/index.tsx (Full-Screen Map, Pin Picker, 3-State Draggable Sheet, Landscape Split)"]
        U3["AuthModal (Welcome/Login/Register) + AuthLeafDecor | AccountModal | AddReportModal"]
        U4["SearchFilterBar | StatusBanner | SkeletonLoader | ReportDetailCard | CustomMarker"]
        U5["InteractiveMap (Native Hybrid) | WebMapView & InteractiveMap.web (Leaflet Hybrid &hl=id)"]
    end

    subgraph STATE["State & Reactive Pipeline Layer (Immutable + RxJS)"]
        S1["useAuthStore (nik, token, reporterName, email, userId, avatarUri, isHydrated)"]
        S2["useNetworkStore (isOnline, isSyncing, pendingQueue, flushQueue, lastSyncError)"]
        S3["useReportStore & useMapStore (Immutable Lists + Finite Coordinate Guard)"]
        S4["useReportSearch (RxJS Subject -> debounceTime -> distinctUntilChanged -> switchMap)"]
        S5["useNetworkSync | useLocationTracking | haversine.ts | formatDateTime.ts"]
    end

    subgraph SECURITY["Security & Offline Persistence Layer"]
        SC1["secureStorage.ts (expo-secure-store Keychain/Keystore + Web localStorage Fallback)"]
        SC2["fileStorage.ts (Scoped Storage: evidence/ & avatar/profile_avatar.jpg)"]
        SC3["offlineQueueStorage.ts (AsyncStorage / localStorage + Self-Healing JSON Guard)"]
        SC4["permissions.ts | camera.ts | location.ts (Just-In-Time Permissions)"]
    end

    subgraph CLOUD["Supabase Cloud & External Tiles Layer"]
        C1["supabaseClient.ts & authService.ts (Supabase Auth + public.profiles RLS)"]
        C2["reportSync.ts (public.reports Upsert Strip NIK + Supabase Realtime Backoff)"]
        C3["Supabase Storage Bucket: avatars (Permanent Profile Photo Sync)"]
        C4["Apple/Google Native Maps | High-Detail Hybrid Web Tiles + CartoDB Voyager Fallback"]
    end

    UI <--> STATE
    STATE <--> SECURITY
    STATE <--> CLOUD
    SECURITY <--> CLOUD
```

### Struktur Direktori Aktual

```text
civic-pulse/
├── assets/
│   └── images/
│       └── earth-hero.png                  # Ilustrasi lokal bumi & tangan (AuthModal offline-ready)
├── docs/
│   ├── AIK_ETHICS_AUDIT_REPORT.md          # Laporan Audit Etika Rekayasa AIK (Ikhlas, Itqan, Amanah)
│   └── assets/
│       ├── civic-pulse-hero.svg            # Banner Hero animasi vektor (Bumi & Tangan Berdoa)
│       ├── forest-fire-alert.svg           # Ilustrasi animasi skenario darurat kebakaran hutan
│       └── pulse-divider.svg               # Pemisah bagian beranimasi gelombang EKG
├── src/
│   ├── app/
│   │   ├── _layout.tsx                     # Root Expo Router layout dengan SafeAreaProvider
│   │   └── index.tsx                       # Layar utama: Peta Satelit, Pin Picker, 3-State Bottom Sheet
│   ├── components/
│   │   ├── AccountModal.tsx                # Modal profil akun, ganti foto profil permanen, & logout
│   │   ├── AddReportModal.tsx              # Form laporan: waktu otomatis, NIK tersamar, lokasi, bahaya
│   │   ├── AuthLeafDecor.tsx               # Ornamen daun botani vektor berlapis (react-native-svg)
│   │   ├── AuthModal.tsx                   # Autentikasi 3-layar (Welcome, Masuk, Daftar Wajib 16 NIK)
│   │   ├── CustomMarker.tsx                # Pin laporan 60 FPS berkontras tinggi di atas citra satelit
│   │   ├── InteractiveMap.tsx              # Peta Native responsif (hybrid/standard + mapPadding)
│   │   ├── InteractiveMap.web.tsx          # Peta Web interaktif + toggle Satelit/Peta
│   │   ├── ReportDetailCard.tsx            # Kartu detail laporan dengan badge kontras & jarak Haversine
│   │   ├── SearchFilterBar.tsx             # Kolom cari & chip kategori di dalam panel Laporan Warga
│   │   ├── SkeletonLoader.tsx              # SkeletonBox, MapHeaderSkeleton, ReportCardSkeleton
│   │   ├── StatusBanner.tsx                # Banner animasi offline, syncing, izin ditolak, & error
│   │   └── WebMapView.tsx                  # Wrapper iframe Leaflet + postMessage (layer, recenter, center)
│   ├── data/
│   │   └── dummyReports.ts                 # Data awal lokal untuk bootstrap tampilan saat offline murni
│   ├── hooks/
│   │   ├── useLocationTracking.ts          # Pelacakan GPS kontinu + cleanup terjamin & fallback Malang
│   │   ├── useNetworkSync.ts               # Listener NetInfo/Web + auto-flush antrean offline
│   │   └── useReportSearch.ts              # Pipeline pencarian reaktif RxJS + catchError & cleanup
│   ├── services/
│   │   ├── authService.ts                  # Register, login, upload avatar permanen, validasi & mask NIK
│   │   ├── camera.ts                       # Utilitas akses kamera perangkat
│   │   ├── checkStorage.ts                 # Inspeksi direktori bukti lokal
│   │   ├── fileStorage.ts                  # Scoped storage evidence/ & avatar/profile_avatar.jpg
│   │   ├── location.ts                     # Pembacaan koordinat GPS sekali pakai
│   │   ├── offlineQueueStorage.ts          # Persistensi antrean offline + self-healing JSON korup
│   │   ├── permissions.ts                  # Permintaan izin kamera & lokasi Just-In-Time
│   │   ├── reportSync.ts                   # Sync Supabase public.reports (strip NIK) + Realtime backoff
│   │   ├── secureStorage.ts                # Enkripsi hardware Keychain/Keystore + fallback Web aman
│   │   └── supabaseClient.ts               # Inisialisasi client Supabase berbasis environment variable
│   ├── store/
│   │   ├── useAuthStore.ts                 # State akun, NIK, token, avatarUri, & auto-hydration
│   │   ├── useMapStore.ts                  # State lokasi & marker dengan validasi koordinat finit
│   │   ├── useNetworkStore.ts              # State status online, syncing, pendingQueue, & flushQueue
│   │   └── useReportStore.ts               # State daftar laporan immutable & seleksi aktif
│   ├── types/
│   │   ├── report.ts                       # Definisi ReportItem, ReportCategory, SeverityLevel
│   │   └── styles.d.ts                     # Deklarasi modul CSS
│   └── utils/
│       ├── esriLeafletHtml.ts              # Template Leaflet hybrid (&hl=id, maxNativeZoom 20) + fallback
│       ├── formatDateTime.ts               # Format tanggal/jam Indonesia otomatis (full, 3-huruf, compact)
│       └── haversine.ts                    # Rumus jarak spasial Haversine + proteksi antipodal
├── __tests__/
│   ├── components/                         # 5 suite integration test UI (24 test cases)
│   │   ├── AddReportModal.test.tsx         # 7 test: validasi, waktu 3-huruf, NIK otomatis, lokasi/reopen
│   │   ├── AuthModal.test.tsx              # 3 test: 3-layar Welcome/Login/Register & validasi 16 NIK
│   │   ├── SearchFilterBar.test.tsx        # 5 test: input, clear, chip a11y, desktop, onSearchFocus
│   │   ├── SkeletonLoader.test.tsx         # 3 test: render & cancelAnimation saat unmount
│   │   └── StatusBanner.test.tsx           # 6 test: offline, syncing, izin, error store & dataError
│   ├── hooks/                              # 1 suite unit test RxJS (4 test cases)
│   │   └── useReportSearch.test.ts         # 4 test: debounce, distinctUntilChanged, filter, cleanup
│   ├── services/                           # 2 suite unit test storage & sync (17 test cases)
│   │   ├── offlineQueueStorage.test.ts     # 6 test: simpan, baca, hapus, self-healing JSON korup
│   │   └── reportSync.test.ts              # 11 test: Supabase upsert/realtime/backoff, strip NIK, WS/REST
│   ├── store/                              # 4 suite unit test Zustand store (20 test cases)
│   │   ├── useAuthStore.test.ts            # 8 test: hydrate, save, clear, avatarUri, error handling
│   │   ├── useMapStore.test.ts             # 3 test: koordinat finit, validasi range, deduplikasi
│   │   ├── useNetworkStore.test.ts         # 6 test: enqueue, remove, flush sukses/parsial, finally
│   │   └── useReportStore.test.ts          # 3 test: tambah immutable, validasi, seleksi laporan
│   └── utils/                              # 1 suite unit test komputasi spasial (4 test cases)
│       └── haversine.test.ts               # 4 test: titik identik, akurasi nyata, simetri, antipodal
├── app.json                                # Konfigurasi Expo, izin native, orientasi default, EAS ID
├── eas.json                                # Profil Expo EAS Build (development, preview APK, production)
├── jest.config.js                          # Konfigurasi Jest preset jest-expo
├── jest.setup.ts                           # Mock aman modul native (SecureStore, NetInfo, Reanimated, SVG)
├── tsconfig.json                           # Konfigurasi TypeScript Strict Mode
├── .env.example                            # Templat placeholder environment variable (tanpa rahasia)
└── .gitignore                              # Memblokir .env, keystore (.jks/.p12/.p8), node_modules, .expo
```

### Tech Stack Lengkap

| Lapisan | Teknologi & Versi (`package.json`) | Peran Teknis |
| :--- | :--- | :--- |
| **Core Framework** | `expo` (`~58.0.23`), `react-native` (`0.88.1`), `react` (`19.3.0`), `expo-router` (`~58.0.30`) | Pengembangan lintas platform iOS, Android, dan Web dengan file-based routing |
| **Type Safety** | `typescript` (`~6.0.3`, Strict Mode) | Validasi tipe penuh tanpa `any` dan tanpa `@ts-ignore` |
| **Cloud Backend** | `@supabase/supabase-js` (`^2.121.0`) | Autentikasi email/password, database PostgreSQL + RLS, Realtime INSERT stream, dan Storage `avatars` |
| **State & Reactivity** | `zustand` (`^5.1.0`), `rxjs` (`^7.8.2`) | Store global immutable ber-selector granular dan pipeline pencarian debounced |
| **Maps & Geospatial** | `react-native-maps` (`1.29.11`), Leaflet 1.9.4 + Hybrid Web Tiles (`&hl=id`), `haversine.ts` | Peta satelit hybrid Native & Web dengan pin picker 6 desimal dan jarak akurat |
| **Motion & Visuals** | `react-native-reanimated` (`4.7.1`), `expo-linear-gradient` (`~58.0.4`), `react-native-svg` (`15.16.0`), `react-native-safe-area-context` (`~5.11.1`) | Draggable sheet & animasi 60 FPS, gradasi hijau sage autentikasi, ornamen daun SVG, dan safe area |
| **Hardware & Security** | `expo-secure-store` (`~58.0.3`), `expo-location` (`~58.0.20`), `expo-image-picker` (`~58.0.10`), `expo-file-system` (`~58.0.14`) | Keychain/Keystore, pelacakan GPS kontinu, kamera/galeri JIT, dan scoped storage lokal |
| **Offline Resilience** | `@react-native-community/netinfo` (`12.0.1`), `@react-native-async-storage/async-storage` (`2.2.0`) | Deteksi jaringan real-time dan persistensi antrean laporan tertunda |
| **Testing & Delivery** | `jest` (`~30.5.2`), `jest-expo` (`~58.0.18`), `@testing-library/react-native` (`^14.1.1`), Expo EAS Build | 13 test suite (69/69 lulus) dan rilis APK Android cloud |

### Skema Database dan Kebijakan Privasi Supabase

| Objek Supabase | Akses & Keamanan | Kolom / Struktur Utama |
| :--- | :--- | :--- |
| **`public.reports`** | Publik baca/tulis laporan warga + **Supabase Realtime** aktif (`INSERT`) | `id` (text PK), `title` (text), `category` (text), `severity` (text), `description` (text), `latitude` (double precision), `longitude` (double precision), `photo_uri` (text nullable), `created_at` (timestamptz) |
| **`public.profiles`** | **Row Level Security (RLS)** ketat: `auth.uid() = id` (hanya pemilik akun) | `id` (uuid PK referensi `auth.users`), `full_name` (text), `email` (text), `nik_encrypted` (text), `avatar_url` (text nullable), `updated_at` (timestamptz) |
| **Storage Bucket `avatars`** | Public read untuk foto profil, upload/update dibatasi per `userId` | `avatars/{userId}/avatar.jpg` disinkronkan bersama salinan permanen lokal `${documentDirectory}avatar/profile_avatar.jpg` |

> **Kebijakan Privasi Amanah:** Atribut `reporterNik` hanya disimpan secara terenkripsi di perangkat melalui `expo-secure-store` dan pada profil privat pemilik akun yang dilindungi RLS (`auth.uid() = id`). Layanan `src/services/reportSync.ts` secara eksplisit menghapus `reporterNik` dari setiap payload sebelum dikirim ke tabel publik `public.reports` maupun endpoint REST fallback (terverifikasi otomatis di `__tests__/services/reportSync.test.ts`).

<details>
<summary><strong>Lihat Skrip SQL Inisialisasi Tabel, RLS, dan Realtime Supabase</strong></summary>
<br />

```sql
create table if not exists public.reports (
  id text primary key,
  title text not null,
  category text not null,
  severity text not null,
  description text not null,
  latitude double precision not null,
  longitude double precision not null,
  photo_uri text,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "Anyone can read reports"
  on public.reports for select
  using (true);

create policy "Anyone can insert reports"
  on public.reports for insert
  with check (true);

create policy "Anyone can update reports"
  on public.reports for update
  using (true);

alter publication supabase_realtime add table public.reports;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  nik_encrypted text not null,
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);
```

</details>

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Alur Lengkap Aplikasi

```mermaid
flowchart TD
    S1["1. Buka Aplikasi: SafeAreaProvider -> hydrateAuth() + useNetworkSync() + fetchInitialReports()"] --> S2["Tampilkan SkeletonLoader (Zero Layout Shift) selama hidrasi awal"]
    S2 --> S3["2. Peta Satelit Realistis (Native Hybrid / Web Leaflet &hl=id) + GPS & Haversine"]
    S3 --> S4["3. Interaksi Draggable Bottom Sheet 3-State (Collapsed / Half / Expanded) + RxJS Search"]
    S4 --> S5["Tekan '+ Buat Laporan' atau Avatar Profil"]
    S5 --> A1{"Sudah Login dengan 16 Digit NIK?"}
    A1 -- "Belum" --> S6["4. AuthModal 3-Layar: Welcome -> Masuk / Daftar (Wajib 16 Digit NIK) + Profil Permanen"]
    S6 --> S7
    A1 -- "Sudah" --> S7["5. Mode Interactive Pin Picker: Geser Peta hingga Pin Target Pas (6 Desimal) + Lokasi Saya"]
    S7 --> S8["6. AddReportModal: Waktu Otomatis, NIK Tersamar, Lokasi (+ Geser Titik), Foto JIT, Bahaya"]
    S8 -- "Klik 'Geser Titik'" --> S7
    S8 -- "Klik 'Kirim Laporan'" --> N1{"7. Status Jaringan (useNetworkStore)"}
    N1 -- "Online" --> N2["Upsert ke Supabase public.reports (Tanpa reporterNik) + Broadcast Realtime"]
    N1 -- "Offline / Gagal" --> N3["Simpan ke pendingQueue + offlineQueueStorage (AsyncStorage / localStorage)"]
    N3 --> N4["StatusBanner Tampilkan Status Offline & Jumlah Antrean Tertunda"]
    N4 --> N5["Koneksi Pulih -> useNetworkSync Otomatis Picu flushQueue()"]
    N5 --> N2
    N2 --> S9["Unmount: Cleanup GPS, RxJS, Supabase Channel, NetInfo, postMessage & cancelAnimation"]
```

### Rincian 7 Tahap Alur Pengguna dan Sistem

1. **Inisialisasi, Auto-Hydration Sesi/Foto Profil & Antrean Offline**
   Saat aplikasi dibuka, `SafeAreaProvider` pada `src/app/_layout.tsx` menyiapkan batas aman perangkat. `HomeScreen` (`src/app/index.tsx`) menjalankan `useAuthStore.hydrateAuth()` untuk memuat kembali NIK terenkripsi, token, nama pelapor, email, `userId`, dan `avatarUri` permanen dari `expo-secure-store`, menjalankan `useNetworkSync()` untuk memuat antrean tertunda dari `offlineQueueStorage.ts`, dan mengambil data laporan awal dari Supabase (`fetchInitialReports`) sembari menampilkan `SkeletonLoader` guna mencegah *layout shift*.
2. **Peta Satelit Realistis, Pelacakan GPS & Kalkulasi Haversine**
   `useLocationTracking.ts` meminta izin lokasi secara *Just-In-Time*, memantau koordinat perangkat secara real-time (`watchPositionAsync` di Native / `watchPosition` di Web) dengan fallback aman ke wilayah Malang jika izin ditolak. Peta satelit hybrid langsung tampil penuh (Native `hybridFlyover`/`hybrid` dengan kontrol `Satelit / Peta` dan `Lokasi`; Web `Leaflet` tile hybrid berlabel Bahasa Indonesia `&hl=id` dan `maxNativeZoom: 20`), lengkap dengan jarak setiap laporan terhadap posisi pengguna melalui rumus Haversine (`src/utils/haversine.ts`).
3. **Interaksi Draggable Bottom Sheet 3-State & Pencarian Reaktif RxJS**
   Di mode Portrait, panel `"Laporan Warga"` mengambang di atas peta penuh dan dapat digeser mulus di 60 FPS ke tiga posisi: **Collapsed** (peta layar penuh), **Half** (50% layar), dan **Expanded** (~82% layar). Di dalamnya terdapat `SearchFilterBar` yang mengalirkan ketikan pengguna ke pipeline RxJS (`useReportSearch.ts`: `debounceTime(250)`, `distinctUntilChanged`, `switchMap`, `catchError`) dan otomatis menaikkan sheet ke posisi *Expanded* saat kolom pencarian difokuskan.
4. **Autentikasi 3-Layar (Welcome/Masuk/Daftar Wajib 16 Digit NIK) & Profil Permanen**
   Mengetuk tombol avatar di kanan atas (atau mencoba melapor sebelum login) membuka `AuthModal.tsx` dengan latar gradasi hijau sage, ornamen daun botani `AuthLeafDecor.tsx`, ilustrasi `assets/images/earth-hero.png`, dan 3 tampilan: **Welcome**, **Masuk**, dan **Daftar Akun**. Pendaftaran memvalidasi nama, email, kata sandi minimal 6 karakter, dan tepat 16 digit angka NIK, lalu menyimpan sesi ke Supabase Auth + `public.profiles` (RLS) serta `expo-secure-store`. Pengguna yang telah login dapat membuka `AccountModal.tsx` untuk mengubah foto profil dari kamera/galeri yang disimpan permanen di `${documentDirectory}avatar/profile_avatar.jpg` dan disinkronkan ke bucket `avatars`.
5. **Auth-Gated Reporting & Interactive Pin Picker (Geser Titik Lokasi)**
   Saat pelapor terautentikasi menekan `"+ Buat Laporan"`, aplikasi terlebih dahulu masuk ke mode **Pilih Titik Lokasi** (`isPickingLocation = true`). Panel `"Laporan Warga"` disembunyikan sementara, *padding* peta Native dinolkan agar titik tengah presisi 100%, dan **Pin Target** (`#E07A52`) muncul di tengah layar. Setiap pergeseran peta memperbarui koordinat 6 desimal secara real-time (Native via `onRegionChange`/`onRegionChangeComplete`, Web via event Leaflet `moveend` -> `MAP_CENTER_CHANGED`). Pelapor dapat menekan `"Lokasi Saya"` untuk kembali ke titik GPS, `"Batal"`, atau `"Gunakan Lokasi Ini"` untuk lanjut ke formulir.
6. **Form Laporan (Waktu Otomatis, NIK Tersamar Otomatis, Foto Bukti JIT, Tingkat Bahaya)**
   `AddReportModal.tsx` menampilkan stempel waktu perangkat *read-only* dengan singkatan bulan 3 huruf (`formatReportIndonesianDateTime`, diperbarui tiap 30 detik), kartu identitas pelapor dengan NIK tersamar otomatis dari akun, kartu **"Lokasi Kejadian"** (koordinat 6 desimal + tombol `"Geser Titik"` yang dapat mengubah titik di peta tanpa menghapus ketikan judul/deskripsi/foto), 3 pilihan kategori sejajar, 3 tombol tingkat bahaya berkontras tinggi (`Tinggi`, `Sedang`, `Rendah`), serta lampiran foto bukti (izin kamera/galeri JIT ke `${documentDirectory}evidence/`).
7. **Cloud Sync Supabase / Graceful Offline Queue & Cleanup Zero Memory Leak**
   Saat `"Kirim Laporan"` ditekan, koordinat hasil bidikan pin disimpan ke state lokal dan di-upsert ke tabel `public.reports` tanpa kolom `reporterNik`. Jika perangkat offline atau permintaan gagal, laporan langsung masuk ke `pendingQueue` (`useNetworkStore.ts` + `offlineQueueStorage.ts`), ditampilkan pada `StatusBanner.tsx`, dan otomatis di-flush saat koneksi pulih. Pembaruan laporan warga lain diterima real-time melalui channel Supabase (dilengkapi *exponential backoff* dan sinkronisasi ulang saat `AppState` kembali aktif). Ketika komponen unmount, seluruh watcher GPS, subscription RxJS, channel Realtime, interval timer, listener jaringan/pesan, dan animasi Reanimated dibersihkan tuntas.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Anggota Tim Kelompok 6 dan Rincian Kontribusi

| Nama Lengkap | NIM | Peran |
| :--- | :--- | :--- |
| Achmad Althof Avisena | 202410370110306 | Lead System Architect & Security Engineer |
| Adam Al Ghonniy Soetejoe | 202410370110329 | Lead Hardware & Spatial/Network Engineer |
| Bagti Putra Pratama | 202410370110330 | Lead Frontend & Performance Specialist |

### Perjalanan Pengembangan (Milestone 1 sampai Milestone 7)

<details>
<summary><strong>Milestone 1 — Fondasi Proyek, State Management, LBS &amp; Peta Interaktif</strong></summary>
<br />

- **Achmad Althof Avisena**: Inisialisasi proyek Expo dengan TypeScript Strict Mode, perancangan arsitektur folder `src/`, instalasi dependensi inti (`zustand`, `react-native-maps`, `expo-location`), fondasi store Zustand, serta integrasi awal layanan lokasi dan peta.
- **Adam Al Ghonniy Soetejoe**: Implementasi custom hook pelacakan GPS (`src/hooks/useLocationTracking.ts`) dan utilitas komputasi jarak spasial berbasis rumus Haversine (`src/utils/haversine.ts`).
- **Bagti Putra Pratama**: Definisi tipe data laporan (`src/types/report.ts`), data awal (`src/data/dummyReports.ts`), refactoring `src/store/useReportStore.ts`, pembuatan `CustomMarker.tsx`, `ReportDetailCard.tsx`, `AddReportModal.tsx`, serta integrasi halaman utama `src/app/index.tsx` beserta fallback Web awal.

</details>

<details>
<summary><strong>Milestone 2 — Offline-First, Hardware-Backed Secure Storage &amp; Just-In-Time Permissions</strong></summary>
<br />

- **Achmad Althof Avisena**: Integrasi enkripsi berbasis hardware Keychain/Keystore melalui `expo-secure-store` (`src/services/secureStorage.ts`) serta pembuatan `src/store/useAuthStore.ts` dengan auto-hydration (`hydrateAuth`, `saveCredentials`, `clearCredentials`) untuk keamanan NIK dan kredensial pelapor.
- **Adam Al Ghonniy Soetejoe**: Implementasi izin runtime *Just-In-Time* (kamera, galeri, lokasi) pada `src/services/permissions.ts`, `camera.ts`, dan `location.ts`, serta isolasi penyimpanan foto bukti pada *scoped storage* lokal (`src/services/fileStorage.ts` / `${documentDirectory}evidence/`).
- **Bagti Putra Pratama**: Integrasi input NIK 16 digit dan unggah foto bukti pada `src/components/AddReportModal.tsx`, serta pembuatan `src/components/StatusBanner.tsx` untuk peringatan izin ditolak dan pintasan ke pengaturan perangkat.

</details>

<details>
<summary><strong>Milestone 3 — RxJS Pipeline, Real-Time Stream &amp; Graceful Offline Fallbacks</strong></summary>
<br />

- **Achmad Althof Avisena**: Implementasi *Graceful Offline Fallbacks* melalui `src/services/offlineQueueStorage.ts`, `src/store/useNetworkStore.ts` (antrean persisten, `retryCount`, `flushQueue`), dan `src/hooks/useNetworkSync.ts` (deteksi jaringan `NetInfo`/Web + auto-sync), serta integrasi indikator jaringan pada `StatusBanner.tsx` dan `src/app/index.tsx`.
- **Adam Al Ghonniy Soetejoe**: Implementasi pipeline pencarian reaktif RxJS (`src/hooks/useReportSearch.ts` dengan `debounceTime`, `distinctUntilChanged`, `switchMap`), layanan sinkronisasi real-time (`src/services/reportSync.ts`), `.env.example`, serta pemetaan lintas platform (`InteractiveMap.tsx`, `InteractiveMap.web.tsx`, `WebMapView.tsx`).
- **Bagti Putra Pratama**: Pembuatan `src/components/SearchFilterBar.tsx` (pencarian dan chip filter kategori), penyelarasan `StatusBanner.tsx`, serta optimasi rendering marker peta 60 FPS (`CustomMarker.tsx`).

</details>

<details>
<summary><strong>Milestone 4 — Advanced UI Polish, Animations &amp; Responsiveness</strong></summary>
<br />

- **Achmad Althof Avisena**: Instalasi `react-native-safe-area-context` dan `react-native-reanimated`, implementasi `SafeAreaProvider` (`src/app/_layout.tsx`) dan `SafeAreaView` (`src/app/index.tsx`), penguatan `KeyboardAvoidingView` + `ScrollView` pada `AddReportModal.tsx`, serta pembuatan `src/components/SkeletonLoader.tsx`.
- **Bagti Putra Pratama**: Implementasi tata letak Flexbox responsif berbasis `useWindowDimensions` (Portrait/Landscape & split-pane Web) beserta mikro-interaksi dan animasi 60 FPS berbasis `react-native-reanimated` pada tombol aksi, `StatusBanner.tsx`, dan `AddReportModal.tsx`.
- **Adam Al Ghonniy Soetejoe**: Konfigurasi rotasi layar `"default"` di `app.json`, penyesuaian responsivitas peta Native (`src/components/InteractiveMap.tsx` dengan `mapPadding` dan kontrol zoom), integrasi state loading ke `SkeletonLoader`, serta penambahan atribut aksesibilitas inklusif (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`).

</details>

<details>
<summary><strong>Milestone 5 — AI Vibe Coding Refactoring, 16ms Profiling (60 FPS) &amp; Memory Leak Audit</strong></summary>
<br />

- **Achmad Althof Avisena**: Pelaksanaan *Architect's Audit Protocol Check 1* (Explicit Error Handling) pada `secureStorage.ts`, `offlineQueueStorage.ts` (runtime type guard & *self-healing* JSON korup), seluruh store Zustand (`lastError`, reset flag di blok `finally`, pembaruan immutable), serta cleanup listener jaringan di `useNetworkSync.ts`.
- **Adam Al Ghonniy Soetejoe**: *Audit Check 3* (Zero Memory Leak) & *Check 1* pada sensor/stream melalui cleanup watcher GPS (`useLocationTracking.ts`), `unsubscribe`/`complete` + `catchError` RxJS (`useReportSearch.ts`), cleanup stream idempoten (`reportSync.ts`), dan cleanup listener `postMessage` pada peta Web.
- **Bagti Putra Pratama**: Profiling performa *16-Millisecond Mandate* (60 FPS) & *Audit Check 2* (Graceful Fallbacks) melalui `React.memo`, `useMemo`, `useCallback`, selector Zustand granular, `cancelAnimation` saat unmount, penyelarasan dimensi `SkeletonLoader.tsx` (*zero layout shift*), dan fallback informatif untuk error maupun pencarian kosong.

</details>

<details>
<summary><strong>Milestone 6 — Automated Testing &amp; Standalone EAS Build Generation</strong></summary>
<br />

- **Achmad Althof Avisena**: Setup Jest + `jest-expo` + `jest.setup.ts`, penulisan unit test seluruh store Zustand dan `offlineQueueStorage`, konfigurasi `eas.json` (`preview` APK Android), pembaruan `android.package` (`com.civicpulse.app`) di `app.json`, serta eksekusi build cloud APK Android di Expo EAS.
- **Adam Al Ghonniy Soetejoe**: Penulisan unit test komputasi spasial `haversine.test.ts`, pipeline RxJS `useReportSearch.test.ts`, serta sinkronisasi `reportSync.test.ts` (termasuk verifikasi penghapusan `reporterNik`).
- **Bagti Putra Pratama**: Penulisan integration test komponen UI menggunakan `@testing-library/react-native` pada `SearchFilterBar.test.tsx`, `StatusBanner.test.tsx`, `AddReportModal.test.tsx`, dan `SkeletonLoader.test.tsx`.

</details>

<details>
<summary><strong>Milestone 7 — Final System Integration, AIK Report &amp; Application Expo</strong></summary>
<br />

- **Achmad Althof Avisena**: Audit keamanan repositori final (0 *hardcoded credentials/secrets*, penguatan `.gitignore`), penyusunan Laporan Audit Etika Rekayasa AIK (`docs/AIK_ETHICS_AUDIT_REPORT.md`), sinkronisasi `extra.eas.projectId`, finalisasi dokumentasi proyek, dan pemaparan arsitektur keamanan.
- **Adam Al Ghonniy Soetejoe**: Verifikasi integrasi akhir modul spasial, sensor GPS, pencarian RxJS, dan real-time stream beserta demonstrasi teknis lapangan.
- **Bagti Putra Pratama**: Verifikasi integrasi akhir antarmuka lintas orientasi, performa 60 FPS, *graceful fallbacks*, serta demonstrasi pengalaman pengguna (UX).

</details>

### Fase Finalisasi & Production Polish (Post-Milestone 7)

Setelah fondasi Milestone 1 sampai Milestone 7 selesai, proyek ditingkatkan ke standar produksi menyeluruh dengan pembaruan berikut:

1. **Integrasi Cloud Supabase Penuh (`supabaseClient.ts`, `reportSync.ts`, `authService.ts`)**: Laporan baru langsung tersimpan ke PostgreSQL (`public.reports`), laporan historis dimuat otomatis saat aplikasi dibuka, pembaruan warga lain masuk secara real-time dengan *exponential backoff* + *AppState foreground refresh* (bebas error *CHANNEL_ERROR* saat aplikasi pindah latar di iOS), serta tetap menghapus `reporterNik` dari payload publik.
2. **Sistem Akun Pelapor, Auth 3-Layar & Foto Profil Permanen (`AuthModal.tsx`, `AuthLeafDecor.tsx`, `AccountModal.tsx`, `fileStorage.ts`)**: Penambahan halaman *Welcome*, *Masuk*, dan *Daftar Akun* berilustrasi lokal `assets/images/earth-hero.png` dengan ornamen daun botani SVG, registrasi wajib 16 digit NIK tersimpan di `public.profiles` (RLS) & `expo-secure-store`, proteksi tombol `"+ Buat Laporan"` (*auth-gated*), pengisian NIK otomatis tersamar, serta foto profil permanen lokal + Supabase Storage `avatars`.
3. **Peta Satelit Hybrid Realistis Native & Web (`index.tsx`, `InteractiveMap.tsx`, `WebMapView.tsx`, `InteractiveMap.web.tsx`, `esriLeafletHtml.ts`)**: Peningkatan peta Native ke mode `hybridFlyover` (iOS) / `hybrid` (Android) dengan toggle `Satelit / Peta` dan tombol `Lokasi`, serta peningkatan peta Web ke tile hybrid resolusi tinggi berlabel jalan Bahasa Indonesia (`&hl=id`), `maxNativeZoom: 20` / `maxZoom: 21`, perpindahan layer instan via `postMessage` (`SET_MAP_TYPE`), dan fallback otomatis CartoDB Voyager.
4. **Interactive Map Pin Picker — Geser Titik Lokasi Akurat (`index.tsx`, `AddReportModal.tsx`, `WebMapView.tsx`, `esriLeafletHtml.ts`)**: Mode bidik lokasi penuh layar dengan pin target coral-oranye (`#E07A52`) di titik pusat peta, pembacaan koordinat 6 desimal secara langsung di Native (`onRegionChange`/`onRegionChangeComplete`) dan Web (`moveend` -> `MAP_CENTER_CHANGED`), tombol cepat `"Lokasi Saya"`, serta fitur `"Geser Titik"` dari dalam form laporan yang mempertahankan seluruh ketikan pelapor.
5. **Redesain Soft Sage, Draggable Bottom Sheet 3-State, Stempel Waktu Otomatis & Kontras Tingkat Bahaya (`index.tsx`, `AddReportModal.tsx`, `ReportDetailCard.tsx`, `SearchFilterBar.tsx`, `formatDateTime.ts`)**: Penerapan palet Soft Sage (`#2F6F5E`, `#F6F8F7`, `#EFF4F2`), transformasi panel `"Laporan Warga"` menjadi *Draggable Bottom Sheet* 3 posisi (*Collapsed*, *Half*, *Expanded*) dengan `SearchFilterBar` terintegrasi di dalamnya, penambahan stempel waktu sistem *read-only* dengan singkatan bulan 3 huruf Indonesia, dan peningkatan kontras tinggi pada tombol serta badge Tingkat Bahaya (`Tinggi`, `Sedang`, `Rendah`), disertai perluasan pengujian otomatis hingga **13 suite / 69 test case lulus 100%**.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Panduan Setup Konfigurasi Verifikasi dan EAS Build

### 1. Instalasi Lokal

```bash
git clone https://github.com/Bagti330/Mobile-project.git
cd Mobile-project
npm install
cp .env.example .env
```

### 2. Konfigurasi Environment (`.env`)

Isi kredensial proyek Supabase Anda pada file `.env` lokal (file `.env` dan `.env.local` otomatis diabaikan oleh `.gitignore` sehingga tidak pernah masuk ke repositori Git):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
EXPO_PUBLIC_API_URL=https://your-api.example.com
EXPO_PUBLIC_REPORTS_WS_URL=wss://your-api.example.com/reports/stream
```

Jalankan skrip SQL pada bagian [Skema Database dan Kebijakan Privasi Supabase](#skema-database-dan-kebijakan-privasi-supabase) melalui **SQL Editor** Supabase dan buat Storage Bucket bernama `avatars` agar fitur sinkronisasi laporan, profil RLS, dan foto profil cloud aktif penuh. Jika `.env` dibiarkan kosong, aplikasi tetap berjalan mulus dalam mode *graceful offline/local fallback*.

### 3. Menjalankan Aplikasi

```bash
npx expo start
```

Atau langsung pada target platform:

```bash
npm run ios
npm run android
npm run web
```

### 4. Verifikasi Kualitas Aktual (TypeScript Strict & Jest)

```bash
npx tsc --noEmit
npm test -- --detectOpenHandles
```

| Indikator Verifikasi | Hasil Aktual | Rincian |
| :--- | :--- | :--- |
| **TypeScript Strict (`npx tsc --noEmit`)** | **0 Error** | Seluruh `src/`, `__tests__/`, dan `jest.setup.ts` lolos kompilasi ketat tanpa `any` maupun `@ts-ignore` |
| **Automated Test Suite (`npm test -- --detectOpenHandles`)** | **13/13 Suites, 69/69 Tests Lulus (100%)** | 5 suite UI (24 test), 4 suite Zustand Store (20 test), 2 suite Service/Sync (17 test), 1 suite RxJS Hook (4 test), 1 suite Spasial Haversine (4 test) — 0 *open handle* |
| **Audit Keamanan Repositori** | **0 Hardcoded Secrets** | Tidak ada API key, token, kata sandi, atau NIK asli di kode sumber; `.env` dan keystore dilindungi `.gitignore` |
| **Performa & Manajemen Memori** | **60 FPS & Zero Memory Leak** | `React.memo`, `useMemo`, `useCallback`, selector Zustand granular, serta cleanup menyeluruh GPS, RxJS, Realtime, timer, dan animasi Reanimated |

### 5. Rilis APK Android (Expo EAS Build) dan Laporan Audit AIK

- **Unduh EAS Build Preview APK Android**: [Civic Pulse Android APK (EAS Preview Build)](https://expo.dev/accounts/thvtzy/projects/civic-pulse/builds/b49989c5-c40d-4ebe-beb4-b40521953cdc)
- **Perintah Build Ulang Cloud EAS**:

```bash
npx eas-cli@latest build --platform android --profile preview
```

- **Dokumentasi Audit Etika Rekayasa Perangkat Lunak**: [Laporan Audit Etika Rekayasa AIK — Civic Pulse](./docs/AIK_ETHICS_AUDIT_REPORT.md)

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

<div align="center">
  <sub><strong>Civic Pulse</strong> &mdash; Kelompok 6 &mdash; Ikhlas &middot; Itqan &middot; Amanah</sub>
</div>
