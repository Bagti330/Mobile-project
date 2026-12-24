<div align="center">

<img src="./docs/assets/civic-pulse-hero.svg" alt="Civic Pulse Animated Hero" width="100%" />

<br />

<p>
  <img src="https://img.shields.io/badge/Expo-SDK_58-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React_Native-0.88-0EA5E9?style=for-the-badge&logo=react&logoColor=white" alt="React Native" />
  <img src="https://img.shields.io/badge/TypeScript-Strict_Mode-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Strict Mode" />
  <img src="https://img.shields.io/badge/Zustand-Offline_First-43392E?style=for-the-badge&logo=react&logoColor=38BDF8" alt="Zustand" />
  <img src="https://img.shields.io/badge/RxJS-Reactive_Search-B7178C?style=for-the-badge&logo=reactivex&logoColor=white" alt="RxJS" />
</p>
<p>
  <img src="https://img.shields.io/badge/Reanimated-60_FPS-6366F1?style=for-the-badge&logo=react&logoColor=white" alt="Reanimated 60 FPS" />
  <img src="https://img.shields.io/badge/Jest-55%2F55_Passing-10B981?style=for-the-badge&logo=jest&logoColor=white" alt="Jest 55/55 Passing" />
  <img src="https://img.shields.io/badge/Security-0_Hardcoded_Secrets-059669?style=for-the-badge&logo=shield&logoColor=white" alt="Security 0 Hardcoded Secrets" />
  <a href="https://expo.dev/accounts/thvtzy/projects/civic-pulse/builds/b49989c5-c40d-4ebe-beb4-b40521953cdc">
    <img src="https://img.shields.io/badge/Android_EAS-APK_Ready-16A34A?style=for-the-badge&logo=android&logoColor=white" alt="Android EAS APK Ready" />
  </a>
</p>

<p>
  <strong>
    <a href="#filosofi-civic-pulse">Filosofi</a> &nbsp;&middot;&nbsp;
    <a href="#mengapa-civic-pulse-harus-dibuat">Latar Belakang</a> &nbsp;&middot;&nbsp;
    <a href="#solusi-yang-diperoleh">Solusi</a> &nbsp;&middot;&nbsp;
    <a href="#alur-lengkap-aplikasi-end-to-end-flow">Alur Sistem</a> &nbsp;&middot;&nbsp;
    <a href="#struktur-proyek--arsitektur-sistem">Arsitektur</a> &nbsp;&middot;&nbsp;
    <a href="#perjalanan-pengembangan-milestone-1-sampai-milestone-7">Milestone 1-7</a> &nbsp;&middot;&nbsp;
    <a href="#tim-pengembang-kelompok-6">Tim</a> &nbsp;&middot;&nbsp;
    <a href="#panduan-instalasi-verifikasi-kualitas-apk-android--laporan-aik">Instalasi &amp; APK</a>
  </strong>
</p>

</div>

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Filosofi Civic Pulse

### Makna Nama
- **Civic** mencerminkan semangat kewargaan, gotong royong, dan kepedulian kolektif terhadap keselamatan serta kualitas ruang publik bersama.
- **Pulse** melambangkan detak nadi kehidupan kota yang selalu terjaga, tanggap terhadap sinyal darurat, dan menyalurkan informasi kritis secara cepat kepada pemangku kepentingan.

### Filosofi Visual: Bumi di Atas Tangan yang Berdoa
Ilustrasi vektor **Bola Bumi yang melayang lembut di atas dua tangan yang menengadah** pada banner utama merepresentasikan tiga makna mendalam dalam rekayasa Civic Pulse:
1. **Amanah Menjaga Bumi (*Khalifah fil Ardh*)**: Manusia memikul tanggung jawab moral untuk menjaga keberlanjutan lingkungan, ruang hidup, dan infrastruktur publik demi generasi mendatang.
2. **Kerendahan Hati dalam Berikhtiar**: Teknologi bukanlah tujuan akhir, melainkan sarana ikhtiar yang dijalankan dengan kerendahan hati untuk membantu keselamatan dan meringankan beban sesama.
3. **Doa dan Kepedulian Nyata**: Setiap titik koordinat laporan pada peta bukan sekadar data numerik, melainkan harapan, doa, dan kebutuhan pertolongan nyata dari warga yang terdampak bencana atau kerusakan fasilitas umum.

### Integrasi 3 Pilar Etika Rekayasa AIK

| Pilar AIK | Makna Etis | Perwujudan Teknis di Civic Pulse |
| :--- | :--- | :--- |
| **Ikhlas** | Niat tulus untuk kemaslahatan publik dan inklusivitas tanpa diskriminasi | Arsitektur *Offline-First* agar pelaporan tetap bekerja di zona darurat tanpa sinyal, dukungan aksesibilitas penuh (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`), dan tata letak adaptif lintas perangkat. |
| **Itqan** | Kesungguhan, profesionalitas, presisi, dan kualitas rekayasa tinggi | TypeScript Strict Mode (0 error, 0 `any`, 0 `@ts-ignore`), 60 FPS *16-Millisecond Mandate*, *Zero Memory Leak* pada sensor/stream/animasi, **12/12 suite (55/55 test case) lulus 100%**, serta kompilasi APK Android via Expo EAS. |
| **Amanah** | Menjaga kepercayaan atas keamanan, privasi, dan integritas data warga | Enkripsi hardware Keychain/Keystore via `expo-secure-store`, penghapusan otomatis `reporterNik` dari payload publik, isolasi foto bukti pada *scoped storage*, *Just-In-Time Permissions*, dan audit repositori bebas *hardcoded secrets*. |

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Mengapa Civic Pulse Harus Dibuat

Di lapangan, sistem pelaporan kebencanaan dan kerusakan infrastruktur publik sering gagal pada saat paling dibutuhkan akibat empat permasalahan mendasar:

1. **Terputusnya Koneksi Internet di Zona Bencana**: Saat banjir, gempa, atau pohon tumbang memutus jaringan seluler, aplikasi pelaporan konvensional langsung gagal mengirimkan formulir sehingga laporan kritis warga hilang begitu saja.
2. **Kerentanan Kebocoran Data Sensitif Pelapor**: Penyimpanan identitas seperti NIK 16 digit dalam format *plaintext* atau pengiriman NIK bersama payload laporan publik berisiko tinggi menimbulkan kebocoran privasi dan penyalahgunaan data pribadi.
3. **Ketidakpresisian Lokasi & Estimasi Jarak**: Laporan warga tanpa titik koordinat GPS tervalidasi dan perhitungan jarak spasial yang akurat memperlambat triase prioritas penanganan di lapangan.
4. **Penurunan Performa, Crash & Memory Leak**: Penggabungan peta interaktif, pelacakan GPS kontinu, pencarian real-time, dan animasi pada perangkat seluler sering memicu *frame drop* (di bawah 60 FPS), *blank screen* akibat error tak tertangani, serta kebocoran memori ketika listener tidak dibersihkan.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Solusi yang Diperoleh

Civic Pulse menyelesaikan seluruh permasalahan di atas melalui pendekatan arsitektur berlapis yang teruji:

| Tantangan Lapangan | Solusi Rekayasa Civic Pulse | Modul Implementasi Utama |
| :--- | :--- | :--- |
| Sinyal hilang saat darurat | **Arsitektur Offline-First** dengan antrean laporan persisten (`AsyncStorage` / `localStorage`), mekanisme *self-healing* saat JSON korup, dan sinkronisasi otomatis saat jaringan pulih | `src/services/offlineQueueStorage.ts`, `src/store/useNetworkStore.ts`, `src/hooks/useNetworkSync.ts` |
| Risiko kebocoran NIK & bukti foto | **Enkripsi Hardware-Backed** (Keychain/Keystore via `expo-secure-store`), pembersihan otomatis `reporterNik` dari payload HTTP publik, isolasi foto bukti di *scoped storage* (`evidence/`), dan *Just-In-Time Permissions* | `src/services/secureStorage.ts`, `src/store/useAuthStore.ts`, `src/services/reportSync.ts`, `src/services/fileStorage.ts`, `src/services/permissions.ts` |
| Lokasi & jarak tidak akurat | **Pemetaan Geospasial Lintas Platform** (`react-native-maps` di Native & Leaflet satelit hybrid **Esri World Imagery** di Web) + perhitungan jarak akurat **Haversine** dengan proteksi clamping antipodal | `src/components/InteractiveMap.tsx`, `src/components/WebMapView.tsx`, `src/utils/esriLeafletHtml.ts`, `src/utils/haversine.ts`, `src/hooks/useLocationTracking.ts` |
| Input pencarian membebani UI | **Pipeline Reaktif RxJS** (`Subject`, `debounceTime(250)`, `distinctUntilChanged`, `switchMap`, `catchError`) agar penyaringan laporan responsif dan tahan error | `src/hooks/useReportSearch.ts`, `src/components/SearchFilterBar.tsx` |
| Lag, layout shift, & memory leak | **16-Millisecond Mandate (60 FPS)** dengan `React.memo`, `useMemo`, `useCallback`, selector Zustand granular, `SkeletonLoader` *zero layout shift*, animasi Reanimated, rotasi adaptif Portrait/Landscape, serta cleanup resource menyeluruh | `src/app/_layout.tsx`, `src/app/index.tsx`, `src/components/SkeletonLoader.tsx`, `src/components/StatusBanner.tsx`, `src/components/AddReportModal.tsx`, `src/components/CustomMarker.tsx` |

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

<div align="center">
  <img src="./docs/assets/forest-fire-alert.svg" alt="Simulasi Darurat Kebakaran Hutan — Civic Pulse" width="100%" />
</div>

### Skenario Kritis di Lapangan: Ketika Bencana Melanda Tanpa Sinyal

> Kebakaran hutan dan bencana ekologis kerap terjadi di wilayah terpencil dengan infrastruktur telekomunikasi yang lumpuh total atau tidak stabil, di mana setiap detik keterlambatan informasi dapat memperluas kerusakan ekosistem dan mengancam keselamatan warga.

Dalam situasi kritis seperti inilah arsitektur **Civic Pulse** dirancang untuk tetap dapat diandalkan:

- **Presisi Geospasial dan Jarak Aman**: Warga tetap dapat menandai titik koordinat GPS secara akurat melalui `useLocationTracking.ts` dan menghitung jarak aman terhadap lokasi kejadian menggunakan **rumus Haversine** (`src/utils/haversine.ts`).
- **Dokumentasi Bukti dan Perlindungan Privasi**: Foto bukti kejadian disimpan secara terisolasi pada *scoped storage* lokal (`${documentDirectory}evidence/`), sementara identitas sensitif pelapor dijaga melalui **NIK terenkripsi berbasis hardware** (`expo-secure-store`) yang otomatis dihapus dari payload publik sebelum dikirim ke server (`src/services/reportSync.ts`).
- **Ketahanan Tanpa Sinyal (*Offline-First*)**: Meskipun koneksi seluler terputus total di tengah lokasi bencana, laporan warga tidak pernah hilang karena langsung diamankan dalam **antrean offline persisten (`offlineQueueStorage.ts`)** dan otomatis tersinkronisasi melalui `useNetworkSync.ts` begitu perangkat kembali menangkap sinyal.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Alur Lengkap Aplikasi (End-to-End Flow)

```mermaid
flowchart TD
    A["1. Buka Aplikasi - SafeAreaProvider (_layout.tsx)"] --> B["Auto-Hydration: useAuthStore.hydrateAuth() + useNetworkSync()"]
    B --> C["Tampilkan SkeletonLoader (Zero Layout Shift) selama hidrasi awal"]
    C --> D["2. Pelacakan Lokasi GPS (JIT Permission) & Render Peta"]
    D --> D1["Native: react-native-maps + CustomMarker 60 FPS"]
    D --> D2["Web: Leaflet Esri World Imagery Satellite Hybrid"]
    D1 --> E["Kalkulasi Jarak Spasial Haversine (haversine.ts)"]
    D2 --> E
    E --> F["3. Pencarian & Filter Reaktif RxJS (SearchFilterBar -> useReportSearch)"]
    F --> G["4. Tekan FAB Spring Reanimated -> Buka AddReportModal"]
    G --> H["Validasi NIK 16 Digit + Foto Bukti JIT ke Scoped Storage (evidence/)"]
    H --> I{"5. Cek Status Jaringan (NetInfo / Browser)"}
    I -- "Online" --> J["Kirim POST via reportSync.ts (Hapus reporterNik dari Payload Publik)"]
    J --> K["Terima Pembaruan Laporan Real-Time via WebSocket Stream"]
    I -- "Offline / Gagal Kirim" --> L["Simpan ke pendingQueue + offlineQueueStorage (AsyncStorage / localStorage)"]
    L --> M["StatusBanner Tampilkan Indikator Offline & Badge Antrean Tertunda"]
    M --> N["Koneksi Kembali Online -> useNetworkSync Otomatis Picu flushQueue()"]
    N --> J
    K --> O["6. Unmount: Cleanup GPS, RxJS, WebSocket, NetInfo, postMessage & cancelAnimation"]
```

### Rincian 6 Tahap Alur Kerja Sistem

1. **Inisialisasi & Auto-Hydration**: Saat aplikasi dijalankan, `SafeAreaProvider` pada `src/app/_layout.tsx` menyediakan ruang aman lintas perangkat. `HomeScreen` (`src/app/index.tsx`) segera memanggil `useAuthStore.hydrateAuth()` untuk memuat kredensial dan NIK terenkripsi dari hardware Keychain/Keystore (`expo-secure-store`), menjalankan `useNetworkSync()` untuk memuat antrean offline dari `offlineQueueStorage.ts` serta mengaktifkan pemantau jaringan (`NetInfo`/Web), dan menampilkan `SkeletonLoader` (`MapHeaderSkeleton` dan `ReportCardSkeleton`) guna mencegah *layout shift* selama hidrasi awal.
2. **Pelacakan Lokasi & Peta Interaktif**: `useLocationTracking.ts` meminta izin lokasi secara *Just-In-Time* (JIT), memeriksa kesiapan layanan GPS, dan melacak posisi secara kontinu (`watchPositionAsync` di Native / `watchPosition` di Web) dengan fallback koordinat area Malang jika izin ditolak. Aplikasi menampilkan peta Native (`MapView`/`InteractiveMap.tsx`) atau peta Web satelit hybrid (`WebMapView.tsx`/`InteractiveMap.web.tsx` berbasis Leaflet Esri World Imagery) beserta estimasi jarak Haversine (`haversine.ts`).
3. **Pencarian & Pemfilteran Reaktif (RxJS)**: Saat pengguna mengetik kata kunci atau memilih chip kategori di `SearchFilterBar.tsx`, teks mengalir ke pipeline RxJS pada `useReportSearch.ts` (`Subject` -> `debounceTime(250)` -> `distinctUntilChanged` -> `switchMap` + `catchError`), mengekspose status `isSearching` untuk menampilkan skeleton ringan tanpa memblokir interaksi peta.
4. **Pembuatan Laporan & Keamanan Data**: Pengguna menekan tombol FAB `+ Buat Laporan` (dengan mikro-interaksi `withSpring` dari Reanimated) untuk membuka `AddReportModal.tsx`. Pengguna mengisi NIK 16 digit (disimpan terenkripsi via `useAuthStore.saveCredentials`), judul, kategori, tingkat bahaya, deskripsi, serta foto bukti melalui kamera/galeri (izin JIT) yang disalin secara terisolasi ke `${documentDirectory}evidence/`.
5. **Pengiriman Real-Time & Graceful Offline Fallback**:
   - **Saat Online**: Laporan dikirim melalui `reportSync.ts` dengan penghapusan eksplisit atribut `reporterNik` dari payload publik demi privasi warga, sementara laporan dari warga lain masuk secara real-time melalui WebSocket stream dengan auto-reconnect eksponensial.
   - **Saat Offline atau Pengiriman Gagal**: Laporan otomatis masuk ke `pendingQueue` di `useNetworkStore.ts` dan disimpan persisten melalui `offlineQueueStorage.ts` (`AsyncStorage`/`localStorage`). `StatusBanner.tsx` menampilkan banner offline beserta jumlah laporan tertunda.
   - **Saat Koneksi Pulih**: `useNetworkSync.ts` mendeteksi perubahan status menjadi online dan otomatis menjalankan `flushQueue()` untuk menyinkronkan seluruh antrean tertunda secara aman dengan pencatatan `retryCount` dan `lastSyncError`.
6. **Pembersihan Resource (*Zero Memory Leak*)**: Saat komponen unmount, seluruh watcher GPS (`remove()`/`clearWatch()`), subscription RxJS (`unsubscribe()` dan `subject.complete()`), koneksi WebSocket + timer reconnect, listener `NetInfo` dan `window.removeEventListener('message' | 'online' | 'offline')`, serta animasi Reanimated (`cancelAnimation`) dibersihkan secara tuntas.

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Struktur Proyek & Arsitektur Sistem

### Diagram Arsitektur Berlapis

```mermaid
flowchart TB
    subgraph UI["Presentation & UI Layer (60 FPS + Accessibility)"]
        U1["src/app/_layout.tsx (SafeAreaProvider)"]
        U2["src/app/index.tsx (Responsive Portrait/Landscape & Split-Pane Web)"]
        U3["SearchFilterBar | StatusBanner | AddReportModal | SkeletonLoader | ReportDetailCard"]
        U4["CustomMarker | InteractiveMap (Native) | WebMapView & InteractiveMap.web (Esri Leaflet)"]
    end

    subgraph STATE["State & Reactive Layer (Immutable + RxJS)"]
        S1["useAuthStore (NIK, Token, isHydrated, lastError)"]
        S2["useNetworkStore (isOnline, isSyncing, pendingQueue, flushQueue)"]
        S3["useReportStore & useMapStore (Immutable State + Coordinate Validation)"]
        S4["useReportSearch (RxJS Subject, debounceTime, switchMap, catchError)"]
        S5["useNetworkSync & useLocationTracking (Real-Time Listeners + Cleanup)"]
    end

    subgraph SERVICES["Services & Hardware Layer (Explicit Error Handling)"]
        SV1["secureStorage.ts (expo-secure-store + Web Fallback)"]
        SV2["offlineQueueStorage.ts (AsyncStorage + Self-Healing JSON Guard)"]
        SV3["reportSync.ts (REST POST Strip NIK + WebSocket Reconnect Stream)"]
        SV4["camera.ts | fileStorage.ts | permissions.ts | location.ts | haversine.ts"]
    end

    subgraph INFRA["Persistence, Sensors & Network Layer"]
        I1["iOS Keychain / Android Keystore"]
        I2["AsyncStorage / localStorage & Scoped FileSystem (evidence/)"]
        I3["GPS Sensor | Camera/Gallery | NetInfo"]
        I4["Backend REST API | WebSocket Stream | Esri World Imagery Tiles"]
    end

    UI --> STATE
    STATE --> SERVICES
    SERVICES --> INFRA
```

### Pohon Direktori Lengkap

```text
civic-pulse/
├── src/
│   ├── app/
│   │   ├── _layout.tsx                 # Root Expo Router layout dengan SafeAreaProvider
│   │   └── index.tsx                   # Layar utama responsif Native & Web Split-Pane
│   ├── components/
│   │   ├── AddReportModal.tsx          # Modal formulir + KeyboardAvoidingView + Reanimated
│   │   ├── CustomMarker.tsx            # Marker peta 60 FPS (tracksViewChanges=false)
│   │   ├── InteractiveMap.tsx          # Peta Native responsif + mapPadding + kontrol zoom
│   │   ├── InteractiveMap.web.tsx      # Peta Web interaktif Esri Satellite Hybrid
│   │   ├── ReportDetailCard.tsx        # Kartu detail laporan terpilih
│   │   ├── SearchFilterBar.tsx         # Input pencarian RxJS + chip kategori memoized
│   │   ├── SkeletonLoader.tsx          # SkeletonBox, MapHeaderSkeleton, ReportCardSkeleton
│   │   ├── StatusBanner.tsx            # Banner animasi offline, syncing, izin & error
│   │   └── WebMapView.tsx              # Komponen peta satelit Leaflet Esri World Imagery
│   ├── data/
│   │   └── dummyReports.ts             # Data awal laporan untuk bootstrap UI
│   ├── hooks/
│   │   ├── useLocationTracking.ts      # Pelacakan GPS kontinu + cleanup & JIT error handling
│   │   ├── useNetworkSync.ts           # Pemantau NetInfo/Web + auto-flush antrean offline
│   │   └── useReportSearch.ts          # Pipeline RxJS debounced search + catchError
│   ├── services/
│   │   ├── camera.ts                   # Layanan pengambilan foto kamera
│   │   ├── checkStorage.ts             # Inspeksi direktori evidence lokal
│   │   ├── fileStorage.ts              # Penyimpanan foto bukti terisolasi di scoped storage
│   │   ├── location.ts                 # Pengambilan koordinat lokasi sekali pakai
│   │   ├── offlineQueueStorage.ts      # Persistensi antrean offline + self-healing JSON
│   │   ├── permissions.ts              # Permintaan izin kamera & lokasi Just-In-Time
│   │   ├── reportSync.ts               # REST POST (strip reporterNik) & WebSocket stream
│   │   └── secureStorage.ts            # Enkripsi Keychain/Keystore + fallback Web aman
│   ├── store/
│   │   ├── useAuthStore.ts             # Store kredensial terenkripsi & auto-hydration
│   │   ├── useMapStore.ts              # Store lokasi & marker dengan validasi finit
│   │   ├── useNetworkStore.ts          # Store jaringan, antrean tertunda & flushQueue
│   │   └── useReportStore.ts           # Store daftar laporan immutable
│   ├── types/
│   │   ├── report.ts                   # Tipe ReportItem, ReportCategory, SeverityLevel
│   │   └── styles.d.ts                 # Deklarasi modul CSS
│   └── utils/
│       ├── esriLeafletHtml.ts          # Template Leaflet Esri World Imagery + Hybrid Labels
│       └── haversine.ts                # Kalkulasi jarak spasial Haversine + clamping
├── __tests__/
│   ├── components/                     # 4 integration test suite UI (17 test cases)
│   ├── hooks/                          # 1 unit test suite RxJS (4 test cases)
│   ├── services/                       # 2 unit test suite storage & sync (12 test cases)
│   ├── store/                          # 4 unit test suite Zustand stores (18 test cases)
│   └── utils/                          # 1 unit test suite spasial Haversine (4 test cases)
├── docs/
│   ├── AIK_ETHICS_AUDIT_REPORT.md      # Laporan Audit Etika Rekayasa AIK
│   └── assets/
│       ├── civic-pulse-hero.svg        # Banner Hero animasi vektor (Bumi & Tangan Berdoa)
│       └── pulse-divider.svg           # Pemisah bagian beranimasi gelombang EKG
├── app.json                            # Konfigurasi Expo, izin native, rotasi, EAS projectId
├── eas.json                            # Profil Expo EAS Build (development, preview APK, production)
├── jest.config.js                      # Konfigurasi Jest preset jest-expo
├── jest.setup.ts                       # Mock aman modul native untuk Jest
├── tsconfig.json                       # Konfigurasi TypeScript Strict Mode
├── .env.example                        # Templat placeholder environment variable
└── .gitignore                          # Proteksi file sensitif (.env, keystore, build artifacts)
```

### Tech Stack Lengkap

| Lapisan | Pustaka / Alat | Peran Utama |
| :--- | :--- | :--- |
| Core Framework | `expo` (`~58.0.23`), `react-native` (`0.88.1`), `expo-router` | Fondasi lintas platform Android, iOS, dan Web dengan file-based routing |
| Language & Safety | `typescript` (`~6.0.3`, Strict Mode) | Penegakan tipe ketat (0 error, 0 `any`, 0 `@ts-ignore`) |
| State & Reactivity | `zustand`, `rxjs` | State global immutable ber-selector granular dan debounced search stream |
| Maps & Spatial | `react-native-maps`, Leaflet 1.9.4 + Esri World Imagery, `haversine.ts` | Peta interaktif Native & Web satelit hybrid + perhitungan jarak akurat |
| Hardware & Security | `expo-secure-store`, `expo-location`, `expo-image-picker`, `expo-file-system` | Enkripsi hardware Keychain/Keystore, GPS kontinu, kamera/galeri JIT, scoped storage |
| Offline & Network | `@react-native-community/netinfo`, `@react-native-async-storage/async-storage` | Deteksi status jaringan real-time dan persistensi antrean laporan offline |
| Motion & Layout | `react-native-reanimated`, `react-native-safe-area-context` | Animasi 60 FPS UI-thread, safe area lintas orientasi, dan skeleton shimmer |
| QA & Delivery | `jest`, `jest-expo`, `@testing-library/react-native`, Expo EAS Build | 12 test suite (55/55 test case lulus) dan kompilasi APK Android cloud |

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Perjalanan Pengembangan: Milestone 1 sampai Milestone 7

Klik masing-masing milestone di bawah ini untuk melihat rincian capaian teknis dan pembagian kontribusi setiap anggota tim:

<details>
<summary><strong>Milestone 1 — Fondasi Proyek, State Management, LBS &amp; Peta Interaktif</strong></summary>
<br />

- **Achmad Althof Avisena**: Inisialisasi proyek Expo dan konfigurasi TypeScript Strict Mode, perancangan struktur arsitektur folder `src/`, instalasi dependensi inti (`zustand`, `react-native-maps`, `expo-location`), fondasi store Zustand, serta integrasi awal LBS dan peta.
- **Adam Al Ghonniy Soetejoe**: Pengembangan custom hook pelacakan lokasi GPS (`src/hooks/useLocationTracking.ts`) dan utilitas komputasi jarak spasial berbasis rumus Haversine (`src/utils/haversine.ts`).
- **Bagti Putra Pratama**: Perancangan tipe data laporan (`src/types/report.ts`), data awal (`src/data/dummyReports.ts`), refactoring `src/store/useReportStore.ts`, pembuatan komponen `CustomMarker.tsx`, `ReportDetailCard.tsx`, `AddReportModal.tsx`, serta integrasi halaman utama `src/app/index.tsx` termasuk fallback Web.

</details>

<details>
<summary><strong>Milestone 2 — Offline-First, Hardware-Backed Secure Storage &amp; Just-In-Time Permissions</strong></summary>
<br />

- **Achmad Althof Avisena**: Integrasi enkripsi berbasis hardware Keychain/Keystore melalui `expo-secure-store` (`src/services/secureStorage.ts`) serta pembuatan `src/store/useAuthStore.ts` dengan mekanisme auto-hydration (`hydrateAuth`, `saveCredentials`, `clearCredentials`) untuk keamanan NIK dan sesi pelapor.
- **Adam Al Ghonniy Soetejoe**: Implementasi Runtime Permissions berbasis *Just-In-Time* (kamera, galeri, lokasi) pada `src/services/permissions.ts`, `camera.ts`, dan `location.ts`, serta isolasi penyimpanan foto bukti pada *scoped storage* lokal (`src/services/fileStorage.ts` / `${documentDirectory}evidence/`).
- **Bagti Putra Pratama**: Integrasi input NIK 16 digit dan fitur unggah foto bukti pada `src/components/AddReportModal.tsx`, serta pembuatan `src/components/StatusBanner.tsx` untuk menampilkan peringatan izin ditolak beserta pintasan ke pengaturan perangkat.

</details>

<details>
<summary><strong>Milestone 3 — RxJS Pipeline, Real-Time Stream &amp; Graceful Offline Fallbacks</strong></summary>
<br />

- **Achmad Althof Avisena**: Implementasi *Graceful Offline Fallbacks* melalui `src/services/offlineQueueStorage.ts`, `src/store/useNetworkStore.ts` (antrean persisten, `retryCount`, `flushQueue`), dan `src/hooks/useNetworkSync.ts` (deteksi jaringan `NetInfo`/Web + auto-sync), serta integrasi status jaringan pada `StatusBanner.tsx` dan `src/app/index.tsx`.
- **Adam Al Ghonniy Soetejoe**: Implementasi pipeline pencarian reaktif RxJS (`src/hooks/useReportSearch.ts` dengan `debounceTime`, `distinctUntilChanged`, `switchMap`), layanan sinkronisasi real-time WebSocket & REST API (`src/services/reportSync.ts`), konfigurasi `.env.example`, serta pemetaan koordinat lintas platform (`InteractiveMap.tsx`, `InteractiveMap.web.tsx`, `WebMapView.tsx`).
- **Bagti Putra Pratama**: Pembuatan komponen `src/components/SearchFilterBar.tsx` (collapsible search bar & chip filter kategori), penyelarasan `StatusBanner.tsx`, dan optimasi awal rendering marker peta 60 FPS (`CustomMarker.tsx`).

</details>

<details>
<summary><strong>Milestone 4 — Advanced UI Polish, Animations &amp; Responsiveness</strong></summary>
<br />

- **Achmad Althof Avisena**: Setup `react-native-safe-area-context` dan `react-native-reanimated`, implementasi `SafeAreaProvider` (`src/app/_layout.tsx`) dan `SafeAreaView` (`src/app/index.tsx`), penguatan `KeyboardAvoidingView` + `ScrollView` pada `AddReportModal.tsx`, serta pembuatan komponen `src/components/SkeletonLoader.tsx` (`SkeletonBox`, `MapHeaderSkeleton`, `ReportCardSkeleton`).
- **Bagti Putra Pratama**: Implementasi tata letak Flexbox responsif berbasis `useWindowDimensions` (Portrait/Landscape pada `src/app/index.tsx` dan `AddReportModal.tsx`, split-pane Web, serta peta satelit Esri World Imagery) beserta mikro-interaksi dan animasi 60 FPS berbasis `react-native-reanimated` pada tombol FAB, `StatusBanner.tsx`, dan `AddReportModal.tsx`.
- **Adam Al Ghonniy Soetejoe**: Konfigurasi rotasi layar `"default"` di `app.json`, penyesuaian responsivitas peta Native (`src/components/InteractiveMap.tsx` dengan `mapPadding` dan kontrol zoom adaptif), penyambungan state loading (`useLocationTracking`, `useReportSearch`, `reportSync`) ke `SkeletonLoader`, serta penambahan atribut aksesibilitas inklusif (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`).

</details>

<details>
<summary><strong>Milestone 5 — AI Vibe Coding Refactoring, 16ms Profiling (60 FPS) &amp; Memory Leak Audit</strong></summary>
<br />

- **Achmad Althof Avisena**: Refaktorisasi arsitektur & *Architect's Audit Protocol Check 1* (Explicit Error Handling) pada `secureStorage.ts`, `offlineQueueStorage.ts` (runtime type guard & *self-healing* JSON korup), seluruh store Zustand (`lastError`, reset flag di blok `finally`, pembaruan immutable), serta cleanup listener `NetInfo`/Web dengan guard `isMounted` di `useNetworkSync.ts`.
- **Adam Al Ghonniy Soetejoe**: *Audit Check 3* (Zero Memory Leak) & *Check 1* (Hardware/Stream Error Handling) melalui cleanup terjamin watcher GPS di `useLocationTracking.ts`, cleanup `unsubscribe`/`complete` + `catchError` RxJS di `useReportSearch.ts`, cleanup WebSocket idempoten di `reportSync.ts`, serta proteksi kamera Native dan cleanup listener `postMessage` pada modul peta.
- **Bagti Putra Pratama**: Profiling performa *16-Millisecond Mandate* (60 FPS) & *Audit Check 2* (Graceful Fallbacks) melalui `React.memo`, `useMemo`, `useCallback`, selector Zustand granular pada `src/app/index.tsx` dan komponen UI, `cancelAnimation` saat unmount, penyelarasan dimensi `SkeletonLoader.tsx` (*zero layout shift*), serta fallback informatif untuk error dan hasil pencarian kosong.

</details>

<details>
<summary><strong>Milestone 6 — Automated Testing (12 Suites / 55 Tests) &amp; Standalone EAS Build Generation</strong></summary>
<br />

- **Achmad Althof Avisena**: Setup environment Jest + `jest-expo` + `jest.setup.ts` (mocking modul native), penulisan 5 unit test suite (24 test case) untuk seluruh store Zustand dan `offlineQueueStorage`, konfigurasi `eas.json` (profil `preview` APK Android), pembaruan `android.package` (`com.civicpulse.app`) di `app.json`, serta eksekusi kompilasi APK Android via Expo EAS Build.
- **Adam Al Ghonniy Soetejoe**: Penulisan 3 unit test suite (14 test case) untuk kalkulasi spasial `haversine.test.ts`, pipeline RxJS `useReportSearch.test.ts`, dan sinkronisasi `reportSync.test.ts` (termasuk `MockWebSocket` bertipe ketat dan verifikasi penghapusan `reporterNik`).
- **Bagti Putra Pratama**: Penulisan 4 integration test suite UI (17 test case) menggunakan `@testing-library/react-native` pada `SearchFilterBar.test.tsx`, `StatusBanner.test.tsx`, `AddReportModal.test.tsx`, dan `SkeletonLoader.test.tsx` (total **12/12 suite, 55/55 test case lulus 100%** tanpa open handle).

</details>

<details>
<summary><strong>Milestone 7 — Final System Integration, AIK Report &amp; Application Expo</strong></summary>
<br />

- **Achmad Althof Avisena**: Audit keamanan repositori final (0 *hardcoded credentials/secrets*, penguatan `.gitignore`), penyusunan Laporan Audit Etika Rekayasa AIK (`docs/AIK_ETHICS_AUDIT_REPORT.md` berbasis pilar Ikhlas, Itqan, Amanah), sinkronisasi `projectId` EAS di `app.json`, finalisasi dokumentasi `README.md` beranimasi, serta pemaparan arsitektur & keamanan saat demo final.
- **Adam Al Ghonniy Soetejoe**: Verifikasi integrasi akhir modul spasial, sensor GPS, pencarian RxJS, dan real-time stream serta demonstrasi teknis fitur hardware/jaringan pada sesi *Live Demo*.
- **Bagti Putra Pratama**: Verifikasi integrasi akhir antarmuka lintas orientasi, performa animasi 60 FPS, *graceful fallbacks*, serta demonstrasi pengalaman pengguna (UX) pada sesi *Live Demo*.

</details>

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Tim Pengembang (Kelompok 6)

| Nama Lengkap | NIM | Peran |
| :--- | :--- | :--- |
| Achmad Althof Avisena | 202410370110306 | Lead System Architect & Security Engineer |
| Bagti Putra Pratama | 202410370110330 | Lead Frontend & Performance Specialist |
| Adam Al Ghonniy Soetejoe | 202410370110329 | Lead Hardware & Spatial/Network Engineer |

<img src="./docs/assets/pulse-divider.svg" alt="Civic Pulse Divider" width="100%" />

## Panduan Instalasi, Verifikasi Kualitas, APK Android & Laporan AIK

### 1. Instalasi & Konfigurasi Lokal

```bash
git clone https://github.com/Bagti330/Mobile-project.git
cd Mobile-project
npm install
cp .env.example .env
```

Sesuaikan endpoint backend dan WebSocket pada file `.env` (file `.env` dan `.env.local` otomatis diabaikan oleh `.gitignore`):

```env
EXPO_PUBLIC_API_URL=https://your-api.example.com
EXPO_PUBLIC_REPORTS_WS_URL=wss://your-api.example.com/reports/stream
```

### 2. Menjalankan Aplikasi

```bash
npx expo start
```

Target platform spesifik:

```bash
npm run android
npm run ios
npm run web
```

### 3. Verifikasi Kualitas & Automated Testing

```bash
npx tsc --noEmit
npm test -- --detectOpenHandles
```

| Indikator Verifikasi | Hasil | Keterangan |
| :--- | :--- | :--- |
| TypeScript Strict (`npx tsc --noEmit`) | **0 Error** | Seluruh `src/`, `__tests__/`, dan `jest.setup.ts` lolos tanpa `any` maupun `@ts-ignore` |
| Automated Test Suite (`npm test -- --detectOpenHandles`) | **12/12 Suites, 55/55 Tests Lulus** | 100% lulus tanpa error maupun warning *open handle* |
| Repository Security Audit | **0 Hardcoded Secrets** | Bebas API key, token, password, dan NIK asli; `.gitignore` memblokir `.env` & keystore |
| Performa & Cleanup | **60 FPS & Zero Memory Leak** | Memoization menyeluruh, `tracksViewChanges={false}`, dan cleanup seluruh listener/animasi |

### 4. Rilis APK Android (Expo EAS Build) & Laporan Audit AIK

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
