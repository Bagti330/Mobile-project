# Civic Pulse — Aplikasi Pelaporan Darurat & Infrastruktur Publik Berbasis Geospasial (Offline-First)

Civic Pulse adalah aplikasi seluler dan web lintas platform berbasis **Expo (React Native)** dengan **TypeScript Strict Mode** yang dirancang untuk memfasilitasi pelaporan kejadian **Bencana Alam**, **Infrastruktur Rusak**, dan **Fasilitas Publik** oleh masyarakat secara cepat, akurat, aman, dan tetap berfungsi dalam kondisi darurat tanpa jaringan internet (*Offline-First*).

### Latar Belakang dan Solusi

Pada situasi darurat kebencanaan maupun kerusakan infrastruktur perkotaan, pelaporan konvensional sering terhambat oleh lokasi kejadian yang tidak presisi, terputusnya jaringan seluler di area terdampak, serta kekhawatiran warga terhadap keamanan data pribadi seperti Nomor Induk Kependudukan (NIK).

Civic Pulse menjawab permasalahan tersebut melalui arsitektur terintegrasi yang menggabungkan:
- Peta geospasial interaktif real-time (Native `react-native-maps` dan Web satelit hybrid **Esri World Imagery** berbasis Leaflet) beserta perhitungan jarak spasial **Haversine**.
- Enkripsi kredensial dan NIK berbasis hardware (**iOS Keychain / Android Keystore**) via `expo-secure-store` serta penghapusan otomatis `reporterNik` dari payload publik sebelum dikirim ke server.
- Penyimpanan bukti foto yang terisolasi pada *scoped storage* internal aplikasi (`${documentDirectory}evidence/`).
- Antrean laporan offline persisten (`AsyncStorage` / `localStorage`) dengan mekanisme *self-healing* JSON dan sinkronisasi otomatis (*auto-sync*) begitu koneksi internet kembali tersedia.
- Pencarian reaktif ber-debounce berbasis **RxJS**, animasi 60 FPS menggunakan **React Native Reanimated**, tata letak responsif Portrait/Landscape, aksesibilitas inklusif, serta jaminan mutu 100% lulus pengujian otomatis (**Jest + React Native Testing Library**).

### Daftar Fitur Utama

1. **Peta Interaktif Geospasial Lintas Platform**: Peta Native (`react-native-maps`) dengan `CustomMarker` teroptimasi 60 FPS (`tracksViewChanges={false}`), serta peta Web satelit hybrid **Esri World Imagery** + overlay batas wilayah & nama jalan (**Esri World Boundaries and Places**) dalam layout split-pane responsif.
2. **Pelacakan Lokasi GPS & Kalkulasi Spasial Haversine**: Pelacakan lokasi kontinu (`watchPositionAsync` / `watchPosition`) dengan izin *Just-In-Time* (JIT), penanganan penolakan izin eksplisit, dan kalkulasi jarak akurat antar titik koordinat dengan proteksi clamping antipodal.
3. **Pencarian & Filter Kategori Reaktif (RxJS)**: Pencarian kata kunci judul/deskripsi/lokasi berbasis `Subject` -> `debounceTime(250)` -> `distinctUntilChanged` -> `switchMap` + `catchError`, dipadukan dengan filter chip kategori (`Semua`, `Bencana Alam`, `Infrastruktur Rusak`, `Fasilitas Publik`).
4. **Formulir Laporan Terenkripsi & Bukti Foto Terisolasi**: Validasi NIK 16 digit, penyimpanan kredensial terenkripsi via `expo-secure-store`, auto-hydration saat startup, serta pengambilan foto dari kamera/galeri ke scoped storage lokal (`evidence/`).
5. **Sinkronisasi Real-Time & Graceful Offline Fallbacks**: Transmisi HTTP `POST` (tanpa menyertakan NIK pelapor), penerimaan laporan baru real-time melalui WebSocket stream dengan auto-reconnect, serta antrean offline persisten (`pendingQueue`) dengan auto-flush saat kembali online.
6. **UI/UX 60 FPS, Skeleton Loader & Aksesibilitas Inklusif**: `SafeAreaProvider`/`SafeAreaView`, rotasi penuh Portrait & Landscape, `KeyboardAvoidingView`, animasi Reanimated (`withSpring`, `FadeInUp`, `FadeOutUp`, `cancelAnimation`), `SkeletonLoader` anti layout-shift, `StatusBanner` informatif, serta atribut aksesibilitas lengkap (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`).

---

## Anggota Tim (Kelompok 6) & Pembagian Peran

| Nama Lengkap | NIM | Peran |
| :--- | :--- | :--- |
| Achmad Althof Avisena | 202410370110306 | Lead System Architect & Security Engineer |
| Adam Al Ghonniy Soetejoe | 202410370110329 | Lead Hardware & Spatial/Network Engineer |
| Bagti Putra Pratama | 202410370110330 | Lead Frontend & Performance Specialist |

---

## Arsitektur Sistem & Tech Stack

### Struktur Direktori Proyek

```text
civic-pulse/
├── src/
│   ├── app/                  # Expo Router entry points (_layout.tsx, index.tsx)
│   ├── components/           # Komponen UI (AddReportModal, CustomMarker, InteractiveMap,
│   │                         # InteractiveMap.web, WebMapView, ReportDetailCard,
│   │                         # SearchFilterBar, SkeletonLoader, StatusBanner)
│   ├── data/                 # Data awal laporan (dummyReports.ts)
│   ├── hooks/                # Custom hooks (useLocationTracking, useNetworkSync, useReportSearch)
│   ├── services/             # Layanan sistem (secureStorage, offlineQueueStorage, reportSync,
│   │                         # fileStorage, camera, permissions, location, checkStorage)
│   ├── store/                # Zustand global stores (useAuthStore, useNetworkStore,
│   │                         # useReportStore, useMapStore)
│   ├── types/                # Definisi tipe TypeScript Strict (report.ts, styles.d.ts)
│   └── utils/                # Utilitas spasial & peta (haversine.ts, esriLeafletHtml.ts)
├── __tests__/
│   ├── components/           # Integration tests UI (SearchFilterBar, StatusBanner,
│   │                         # AddReportModal, SkeletonLoader)
│   ├── hooks/                # Unit tests RxJS hook (useReportSearch)
│   ├── services/             # Unit tests storage & sync (offlineQueueStorage, reportSync)
│   ├── store/                # Unit tests Zustand stores (useAuth, useNetwork, useReport, useMap)
│   └── utils/                # Unit tests matematika spasial (haversine)
├── docs/
│   └── AIK_ETHICS_AUDIT_REPORT.md
├── app.json                  # Konfigurasi Expo, izin native, rotasi default, & EAS projectId
├── eas.json                  # Profil Expo EAS Build (development, preview APK, production)
├── jest.config.js            # Konfigurasi Jest preset jest-expo
├── jest.setup.ts             # Mock modul native untuk automated testing
└── .env.example              # Templat variabel environment tanpa kredensial asli
```

### Tech Stack

| Kategori | Teknologi & Paket |
| :--- | :--- |
| Framework & Routing | Expo SDK 58 (`~58.0.23`), React Native (`0.88.1`), React (`19.3.0`), Expo Router (`~58.0.30`) |
| Bahasa & Type Safety | TypeScript (`~6.0.3`) Strict Mode (`"strict": true`, 0 `any`, 0 `@ts-ignore`) |
| State Management | Zustand (`^5.1.0`) dengan pembaruan immutable dan explicit `lastError` state |
| Reactive Programming | RxJS (`^7.8.2`) untuk debounced search stream dan error resilience (`catchError`) |
| Animasi & Tata Letak | `react-native-reanimated` (`4.7.1`), `react-native-worklets`, `react-native-safe-area-context` |
| Peta & Geospasial | `react-native-maps` (`1.29.11`) untuk Native, Leaflet 1.9.4 + Esri World Imagery Hybrid untuk Web |
| Hardware & Storage | `expo-location`, `expo-image-picker`, `expo-file-system`, `expo-secure-store`, `@react-native-async-storage/async-storage`, `@react-native-community/netinfo` |
| Automated Testing | Jest (`~30.5.2`), `jest-expo` (`~58.0.18`), `@testing-library/react-native` (`^14.1.1`), `react-test-renderer` (`19.3.0`) |
| Build & Distribusi | Expo EAS Build (`eas.json` profil `preview` Android APK) |

---

## Alur Lengkap Aplikasi (End-to-End Flow)

```text
[1. Startup & Auto-Hydration]
  SafeAreaProvider (_layout.tsx)
    -> useAuthStore.hydrateAuth()    [Keychain/Keystore via expo-secure-store]
    -> useNetworkSync()              [Load AsyncStorage queue + NetInfo/Web listener]
    -> SkeletonLoader tampil selama hidrasi awal (mencegah layout shift)
          |
          v
[2. Lokasi GPS & Peta Interaktif]
  useLocationTracking (JIT Permission + watchPositionAsync / watchPosition)
    -> Native: MapView + CustomMarker (60 FPS) / InteractiveMap.tsx
    -> Web   : WebMapView.tsx (Leaflet Esri World Imagery Satellite Hybrid)
    -> Haversine (haversine.ts) menghitung jarak pelapor ke setiap titik laporan
          |
          v
[3. Pencarian & Filter Reaktif (RxJS)]
  SearchFilterBar.tsx (ketik kata kunci / pilih chip kategori)
    -> useReportSearch.ts: Subject -> debounceTime(250) -> distinctUntilChanged
       -> switchMap + catchError -> filteredReports + isSearching skeleton
          |
          v
[4. Pembuatan Laporan & Proteksi Data]
  FAB "+ Buat Laporan" (Reanimated withSpring) -> AddReportModal.tsx
    -> Input NIK 16 digit (tersimpan terenkripsi di expo-secure-store)
    -> Input judul, kategori, tingkat bahaya, deskripsi
    -> Ambil/pilih foto bukti (JIT Permission) -> documentDirectory/evidence/
          |
          v
[5. Pengiriman Real-Time & Graceful Offline Fallback]
  +------------------------------+------------------------------------------+
  | Kondisi ONLINE               | Kondisi OFFLINE / Kirim Gagal            |
  +------------------------------+------------------------------------------+
  | reportSync.ts:               | useNetworkStore.enqueueOfflineReport():  |
  | - Hapus reporterNik (privasi)| - Simpan ke pendingQueue + AsyncStorage  |
  | - POST /reports + Bearer     | - StatusBanner tampilkan badge tertunda  |
  | - Terima update real-time    | - Saat koneksi pulih -> useNetworkSync   |
  |   via WebSocket stream       |   otomatis panggil flushQueue()          |
  +------------------------------+------------------------------------------+
          |
          v
[6. Cleanup Resource (Zero Memory Leak)]
  Unmount -> remove()/clearWatch() GPS | RxJS unsubscribe() & complete() |
             WebSocket close() + clearTimeout() | removeEventListener() |
             Reanimated cancelAnimation()
```

### Penjelasan Tahapan End-to-End

1. **Inisialisasi & Auto-Hydration**: Saat aplikasi pertama kali dibuka, `SafeAreaProvider` di `src/app/_layout.tsx` menyediakan metrik safe area untuk seluruh layar. `HomeScreen` (`src/app/index.tsx`) menjalankan `useAuthStore.hydrateAuth()` untuk memuat kredensial dan NIK terenkripsi dari hardware Keychain/Keystore (`expo-secure-store`), menjalankan `useNetworkSync()` untuk memuat antrean offline dari `offlineQueueStorage.ts` serta memasang pemantau jaringan (`NetInfo`/Web), dan menampilkan `SkeletonLoader` (`MapHeaderSkeleton`, `ReportCardSkeleton`) agar tidak terjadi *blank screen* maupun *layout shift* selama proses hidrasi awal.
2. **Pelacakan Lokasi & Peta Interaktif**: `useLocationTracking.ts` memeriksa layanan GPS, meminta izin lokasi secara *Just-In-Time* (JIT), dan melacak koordinat pengguna secara kontinu (`watchPositionAsync` di Native / `watchPosition` di Web) dengan koordinat fallback Malang apabila akses ditolak. Peta ditampilkan melalui `MapView`/`InteractiveMap.tsx` di Native atau `WebMapView.tsx`/`InteractiveMap.web.tsx` (Leaflet Esri World Imagery Satellite Hybrid) di Web, disertai perhitungan jarak Haversine (`haversine.ts`).
3. **Pencarian & Pemfilteran Reaktif (RxJS)**: Input kata kunci pada `SearchFilterBar.tsx` dialirkan ke pipeline RxJS di `useReportSearch.ts` (`Subject` -> `debounceTime(250)` -> `distinctUntilChanged` -> `switchMap` + `catchError`), kemudian dipadukan dengan memoized filter kategori di `index.tsx` sehingga penyaringan berjalan mulus pada 60 FPS tanpa membebani render UI.
4. **Pembuatan Laporan & Keamanan Data**: Pengguna menekan tombol FAB `+ Buat Laporan` (dengan mikro-interaksi spring Reanimated) untuk membuka `AddReportModal.tsx`. Pengguna mengisi NIK 16 digit, judul, kategori, tingkat bahaya, dan deskripsi, lalu dapat mengambil foto bukti lewat kamera atau galeri (izin JIT) yang disalin secara terisolasi ke `${documentDirectory}evidence/`. Kredensial NIK disimpan terenkripsi via `useAuthStore.saveCredentials()` ke `expo-secure-store`.
5. **Pengiriman Real-Time & Graceful Offline Fallback**:
   - **Saat Online**: Laporan dikirim melalui `syncReportToServer` di `src/services/reportSync.ts` yang secara eksplisit menghapus `reporterNik` dari payload publik demi privasi warga, sementara laporan baru dari warga lain diterima secara real-time melalui WebSocket stream (`subscribeToReportStream`).
   - **Saat Offline atau Pengiriman Gagal**: Laporan masuk ke `pendingQueue` pada `useNetworkStore.ts` dan disimpan persisten melalui `offlineQueueStorage.ts` (`AsyncStorage` di Native / `localStorage` di Web) dengan pencatatan `retryCount` dan `lastSyncError`. `StatusBanner.tsx` segera menampilkan status offline serta jumlah laporan tertunda.
   - **Saat Koneksi Pulih**: `useNetworkSync.ts` mendeteksi transisi ke status online dan secara otomatis memicu `flushQueue()` untuk menyinkronkan seluruh antrean tertunda secara aman tanpa kehilangan data.
6. **Pembersihan Resource (Zero Memory Leak)**: Pada saat komponen unmount, seluruh watcher lokasi (`remove()` / `clearWatch()`), subscription RxJS (`unsubscribe()` dan `subject.complete()`), koneksi WebSocket beserta timer reconnect, listener `NetInfo` dan `window.removeEventListener('message' | 'online' | 'offline')`, serta animasi Reanimated (`cancelAnimation`) dibersihkan sepenuhnya.

---

## Rincian Pekerjaan Tiap Anggota (Milestone 1 sampai Milestone 7)

### Milestone 1 — Fondasi Proyek, State Management, LBS & Peta Interaktif
- **Achmad Althof Avisena**: Inisialisasi proyek Expo dan TypeScript Strict Mode, perancangan arsitektur folder `src/`, instalasi dependensi inti (`zustand`, `react-native-maps`, `expo-location`), fondasi store Zustand, serta integrasi awal LBS dan peta.
- **Adam Al Ghonniy Soetejoe**: Pengembangan hook pelacakan lokasi GPS (`src/hooks/useLocationTracking.ts`) dan utilitas komputasi jarak spasial berbasis rumus Haversine (`src/utils/haversine.ts`).
- **Bagti Putra Pratama**: Perancangan tipe data laporan (`src/types/report.ts`), data awal (`src/data/dummyReports.ts`), refactoring `src/store/useReportStore.ts`, pembuatan komponen `CustomMarker.tsx`, `ReportDetailCard.tsx`, `AddReportModal.tsx`, serta integrasi halaman utama `src/app/index.tsx` termasuk fallback Web.

### Milestone 2 — Offline-First, Hardware-Backed Secure Storage & Just-In-Time Permissions
- **Achmad Althof Avisena**: Integrasi enkripsi hardware Keychain/Keystore via `expo-secure-store` (`src/services/secureStorage.ts`) dan pembuatan `src/store/useAuthStore.ts` dengan mekanisme auto-hydration (`hydrateAuth`, `saveCredentials`, `clearCredentials`) untuk keamanan NIK serta sesi pelapor.
- **Adam Al Ghonniy Soetejoe**: Implementasi Runtime Permissions berbasis *Just-In-Time* (kamera, galeri, lokasi) pada `src/services/permissions.ts`, `camera.ts`, `location.ts`, dan isolasi penyimpanan foto bukti di scoped storage lokal (`src/services/fileStorage.ts` / `${documentDirectory}evidence/`).
- **Bagti Putra Pratama**: Integrasi input NIK 16 digit dan unggah foto bukti pada `src/components/AddReportModal.tsx`, serta pembuatan `src/components/StatusBanner.tsx` untuk menampilkan peringatan izin ditolak beserta pintasan `Buka Pengaturan`.

### Milestone 3 — RxJS Pipeline, Real-Time Stream & Graceful Offline Fallbacks
- **Achmad Althof Avisena**: Implementasi Graceful Offline Fallbacks melalui `src/services/offlineQueueStorage.ts`, `src/store/useNetworkStore.ts` (antrean persisten, `retryCount`, `flushQueue`), dan `src/hooks/useNetworkSync.ts` (deteksi jaringan `NetInfo`/Web + auto-sync), serta integrasi status jaringan pada `StatusBanner.tsx` dan `src/app/index.tsx`.
- **Adam Al Ghonniy Soetejoe**: Implementasi pipeline pencarian reaktif RxJS (`src/hooks/useReportSearch.ts` dengan `debounceTime`, `distinctUntilChanged`, `switchMap`), layanan sinkronisasi real-time WebSocket & REST API (`src/services/reportSync.ts`), konfigurasi `.env.example`, serta pemetaan koordinat lintas platform (`InteractiveMap.tsx`, `InteractiveMap.web.tsx`, `WebMapView.tsx`).
- **Bagti Putra Pratama**: Pembuatan komponen `src/components/SearchFilterBar.tsx` (collapsible search dan filter chip kategori), penyelarasan `StatusBanner.tsx`, serta optimasi awal rendering marker peta 60 FPS (`CustomMarker.tsx`).

### Milestone 4 — Advanced UI Polish, Animations & Responsiveness
- **Achmad Althof Avisena**: Setup `react-native-safe-area-context` dan `react-native-reanimated`, implementasi `SafeAreaProvider` (`src/app/_layout.tsx`) dan `SafeAreaView` (`src/app/index.tsx`), penguatan `KeyboardAvoidingView` + `ScrollView` pada `AddReportModal.tsx`, serta pembuatan komponen reusable `src/components/SkeletonLoader.tsx` (`SkeletonBox`, `MapHeaderSkeleton`, `ReportCardSkeleton`).
- **Bagti Putra Pratama**: Implementasi tata letak Flexbox responsif berbasis `useWindowDimensions` (Portrait/Landscape pada `src/app/index.tsx` dan `AddReportModal.tsx`) serta mikro-interaksi dan animasi 60 FPS berbasis `react-native-reanimated` pada tombol FAB, `StatusBanner.tsx`, dan `AddReportModal.tsx`.
- **Adam Al Ghonniy Soetejoe**: Konfigurasi rotasi layar `"default"` di `app.json`, penyesuaian responsivitas peta Native (`src/components/InteractiveMap.tsx`), penyambungan loading state (`useLocationTracking`, `useReportSearch`, `reportSync`) ke `SkeletonLoader`, serta penambahan atribut aksesibilitas inklusif (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`).

### Milestone 5 — AI Vibe Coding Refactoring, 16ms Profiling (60 FPS) & Memory Leak Audit
- **Achmad Althof Avisena**: Refaktorisasi arsitektur dan Audit Check 1 (Explicit Error Handling) pada `secureStorage.ts`, `offlineQueueStorage.ts` (runtime type guard dan self-healing JSON korup), seluruh store Zustand (`lastError`, reset flag di blok `finally`, pembaruan immutable), serta cleanup listener `NetInfo`/Web dengan guard `isMounted` di `useNetworkSync.ts`.
- **Adam Al Ghonniy Soetejoe**: Audit Check 3 (Zero Memory Leak) dan Check 1 (Hardware/Stream Error Handling) melalui cleanup terjamin watcher GPS di `useLocationTracking.ts`, cleanup `unsubscribe`/`complete` + `catchError` RxJS di `useReportSearch.ts`, cleanup WebSocket idempoten di `reportSync.ts`, serta proteksi kamera Native dan cleanup listener `postMessage` pada modul peta.
- **Bagti Putra Pratama**: Profiling performa 16-Millisecond Mandate (60 FPS) dan Audit Check 2 (Graceful Fallbacks) melalui `React.memo`, `useMemo`, `useCallback`, selector Zustand granular pada `src/app/index.tsx` dan komponen UI, `cancelAnimation` saat unmount, penyelarasan dimensi `SkeletonLoader.tsx` (*zero layout shift*), serta fallback informatif untuk error dan hasil pencarian kosong.

### Milestone 6 — Automated Testing & Standalone EAS Build Generation
- **Achmad Althof Avisena**: Setup environment Jest + `jest-expo` + `jest.setup.ts` (mocking modul native), penulisan 5 unit test suite (24 test case) untuk seluruh store Zustand dan `offlineQueueStorage`, konfigurasi `eas.json` (profil `preview` APK Android), pembaruan `android.package` (`com.civicpulse.app`) di `app.json`, serta eksekusi kompilasi APK Android via Expo EAS Build.
- **Adam Al Ghonniy Soetejoe**: Penulisan 3 unit test suite (14 test case) untuk kalkulasi spasial `haversine.test.ts`, pipeline RxJS `useReportSearch.test.ts`, dan sinkronisasi `reportSync.test.ts` (termasuk `MockWebSocket` bertipe ketat dan verifikasi penghapusan `reporterNik`).
- **Bagti Putra Pratama**: Penulisan 4 integration test suite UI (17 test case) menggunakan `@testing-library/react-native` pada `SearchFilterBar.test.tsx`, `StatusBanner.test.tsx`, `AddReportModal.test.tsx`, dan `SkeletonLoader.test.tsx` sehingga total mencapai **12/12 suite dan 55/55 test case lulus 100%**.

### Milestone 7 — Final System Integration, AIK Report & Application Expo
- **Achmad Althof Avisena**: Audit keamanan repositori final (0 hardcoded credentials/secrets, penguatan `.gitignore`), penyusunan Laporan Audit Etika Rekayasa AIK (`docs/AIK_ETHICS_AUDIT_REPORT.md` berbasis pilar Ikhlas, Itqan, dan Amanah), sinkronisasi `projectId` EAS di `app.json`, finalisasi `README.md`, serta pemaparan arsitektur & keamanan saat demo final.
- **Adam Al Ghonniy Soetejoe**: Verifikasi integrasi akhir modul spasial, sensor GPS, pencarian RxJS, dan real-time stream serta demonstrasi teknis fitur hardware dan jaringan pada sesi Live Demo.
- **Bagti Putra Pratama**: Verifikasi integrasi akhir antarmuka lintas orientasi, performa animasi 60 FPS, graceful fallbacks, serta demonstrasi pengalaman pengguna (UX) pada sesi Live Demo.

---

## Panduan Instalasi, Menjalankan Aplikasi, Pengujian & Build APK

### 1. Clone Repositori & Instal Dependensi

```bash
git clone https://github.com/Bagti330/Mobile-project.git
cd Mobile-project
npm install
```

### 2. Konfigurasi Environment Variable

Salin file templat `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Sesuaikan nilai variabel di `.env`:

```env
EXPO_PUBLIC_API_URL=https://your-api.example.com
EXPO_PUBLIC_REPORTS_WS_URL=wss://your-api.example.com/reports/stream
```

Catatan: `.env` dan `.env.local` telah terdaftar di `.gitignore` agar kredensial lokal tidak pernah ter-commit ke repositori.

### 3. Menjalankan Aplikasi

```bash
npx expo start
```

Untuk langsung membuka target platform tertentu:

```bash
npm run android
npm run ios
npm run web
```

### 4. Pemeriksaan Tipe TypeScript & Automated Testing

```bash
npx tsc --noEmit
npm test -- --detectOpenHandles
```

#### Ringkasan Hasil Verifikasi Terakhir

| Pemeriksaan | Hasil | Detail |
| :--- | :--- | :--- |
| TypeScript Strict (`npx tsc --noEmit`) | Lulus (0 error) | 0 error pada `src/`, `__tests__/`, dan `jest.setup.ts`; 0 `any`, 0 `@ts-ignore` |
| Jest Suite (`npm test -- --detectOpenHandles`) | Lulus 100% | **12 / 12 test suites** dan **55 / 55 test cases** lulus tanpa open handle |
| Repository Security Audit | Bersih | 0 hardcoded API keys, tokens, passwords, atau NIK asli |

### 5. Build & Distribusi APK Android (Expo EAS Build)

Konfigurasi profil `preview` pada `eas.json` menghasilkan file APK Android (`android.buildType: "apk"`, package `com.civicpulse.app`) yang dapat langsung diinstal pada perangkat Android.

- **Tautan EAS Build Preview APK Android**: https://expo.dev/accounts/thvtzy/projects/civic-pulse/builds/b49989c5-c40d-4ebe-beb4-b40521953cdc
- **Perintah Build Ulang Cloud EAS**:

```bash
npx eas-cli@latest build --platform android --profile preview
```

---

## Dokumentasi Audit Etika Rekayasa (AIK)

Laporan formal Audit Etika Rekayasa Perangkat Lunak berbasis nilai **Ikhlas**, **Itqan**, dan **Amanah** beserta tabel bukti kepatuhan teknis dapat dibaca secara lengkap pada dokumen berikut:

- [Laporan Audit Etika Rekayasa Perangkat Lunak (AIK) — Civic Pulse](docs/AIK_ETHICS_AUDIT_REPORT.md)
