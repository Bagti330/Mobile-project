# Laporan Audit Etika Rekayasa Perangkat Lunak (AIK) — Civic Pulse

| Informasi | Detail |
| :--- | :--- |
| Nama Proyek | Civic Pulse (Aplikasi Pelaporan Infrastruktur dan Kebencanaan Warga) |
| Tim Pengembang | Kelompok 6 |
| Anggota & Peran | Achmad Althof Avisena (Lead System Architect & Security Engineer), Adam (Lead Hardware & Spatial/Network Engineer), Bagti (Lead Frontend & Performance Specialist) |
| Platform & Stack | Expo SDK 58, React Native, TypeScript Strict Mode, Zustand, RxJS, Reanimated, Leaflet Esri World Imagery, Jest + RNTL, Expo EAS |
| Tanggal Audit | 24 Desember 2026 |
| Status Kelulusan | Memenuhi Seluruh Standar Audit (Lulus) |

---

## 1. Pendahuluan dan Ruang Lingkup Audit

Laporan ini mendokumentasikan hasil audit menyeluruh terhadap aplikasi **Civic Pulse** berdasarkan tiga pilar nilai **Al-Islam dan Kemuhammadiyahan (AIK)** dalam rekayasa perangkat lunak, yaitu **Ikhlas**, **Itqan**, dan **Amanah**. Audit dilakukan pada lapisan arsitektur penyimpanan aman, manajemen state, pemantauan jaringan dan sensor perangkat keras, optimasi performa antarmuka, pengujian otomatis, serta kebersihan repositori sebelum tahap rilis akhir.

---

## 2. Evaluasi Pilar AIK

### 2.1 Pilar Ikhlas (Niat, Kemaslahatan Publik, dan Inklusivitas)

Nilai **Ikhlas** diwujudkan melalui rekayasa perangkat lunak yang berorientasi pada kebermanfaatan publik, ketahanan layanan pada kondisi darurat, dan aksesibilitas bagi seluruh lapisan masyarakat tanpa diskriminasi perangkat maupun keterbatasan pengguna.

1. **Arsitektur Offline-First untuk Kondisi Darurat dan Bencana**
   - Saat bencana alam atau gangguan infrastruktur terjadi, konektivitas seluler sering terputus. Civic Pulse menerapkan penyimpanan antrean laporan tertunda secara lokal dan sinkronisasi otomatis saat jaringan pulih.
   - Implementasi terdapat pada `src/store/useNetworkStore.ts` (`enqueueOfflineReport`, `flushQueue`, `retryCount`), `src/services/offlineQueueStorage.ts` (persistensi `AsyncStorage` untuk Native dan fallback `localStorage` untuk Web), serta `src/hooks/useNetworkSync.ts` (pemantauan real-time via `@react-native-community/netinfo` dan event jaringan browser).
   - Kredensial pelapor juga dihidrasi otomatis saat aplikasi dibuka (`hydrateAuth` pada `src/store/useAuthStore.ts`) sehingga aplikasi tetap operasional tanpa ketergantungan jaringan awal.

2. **Dukungan Aksesibilitas Inklusif (Sub-CPMK 10)**
   - Elemen interaktif utama dilengkapi atribut `accessibilityRole`, `accessibilityLabel`, `accessibilityHint`, `accessibilityState` (`selected`, `expanded`, `disabled`, `busy`), `accessibilityLiveRegion="polite"`, serta area sentuh `hitSlop` yang memadai untuk pembaca layar dan kemudahan motorik.
   - Implementasi diverifikasi pada `src/app/index.tsx` (FAB, toggle filter, toggle daftar, dan item laporan), `src/components/SearchFilterBar.tsx` (input pencarian, tombol hapus, chip kategori), `src/components/AddReportModal.tsx` (input formulir, chip kategori dan tingkat bahaya, tombol foto, tombol kirim, tombol tutup), `src/components/StatusBanner.tsx` (alert status), dan `src/components/InteractiveMap.tsx` (kontrol zoom dan pusatkan lokasi).

3. **Tata Letak Responsif dan Lintas Platform**
   - Aplikasi mendukung rotasi layar penuh Portrait dan Landscape (`"orientation": "default"` pada `app.json`) menggunakan `useWindowDimensions()`, `SafeAreaProvider` (`src/app/_layout.tsx`), `SafeAreaView` (`src/app/index.tsx`), serta `KeyboardAvoidingView` (`src/components/AddReportModal.tsx`).
   - Pada platform Web, aplikasi menyediakan tampilan split-pane responsif berbasis peta satelit hybrid **Esri World Imagery** (`src/components/WebMapView.tsx` dan `src/utils/esriLeafletHtml.ts`), sehingga warga maupun penguji tanpa perangkat khusus tetap dapat mengakses fitur penuh secara setara.

---

### 2.2 Pilar Itqan (Profesionalitas, Presisi, dan Kualitas Rekayasa)

Nilai **Itqan** menuntut pengerjaan yang sungguh-sungguh, presisi teknis, bebas dari celah kualitas tersembunyi, serta terukur melalui verifikasi objektif.

1. **Ketegasan Tipe TypeScript Strict Mode**
   - Konfigurasi `"strict": true` pada `tsconfig.json` ditegakkan pada seluruh kode produksi (`src/`) dan seluruh kode pengujian (`__tests__/`, `jest.setup.ts`).
   - Hasil audit `npx tsc --noEmit` menghasilkan **0 error**, **0 penggunaan tipe `any`**, dan **0 directive `@ts-ignore`**.

2. **Pelaksanaan Architect's Audit Protocol**
   - **Check 1 — Explicit Error Handling**: Seluruh silent catch kosong telah dieliminasi. Operasi penyimpanan (`secureStorage.ts`, `offlineQueueStorage.ts`), action asinkron Zustand (`useAuthStore.ts`, `useNetworkStore.ts`, `useReportStore.ts`, `useMapStore.ts`), pelacakan lokasi (`useLocationTracking.ts`), sinkronisasi stream (`reportSync.ts`), dan manipulasi kamera/bridge peta (`InteractiveMap.tsx`, `WebMapView.tsx`, `InteractiveMap.web.tsx`) menggunakan `try/catch (error: unknown)` eksplisit, mengekspos state `lastError`, serta mereset flag `isLoading`/`isSyncing`/`isHydrating` di blok `finally`.
   - **Check 2 — Graceful Fallbacks & Zero Layout Shift Skeleton UI**: `src/components/SkeletonLoader.tsx` (`SkeletonBox`, `MapHeaderSkeleton`, `ReportCardSkeleton`) diselaraskan dimensinya dengan komponen asli untuk mencegah loncatan tata letak saat memuat state awal, pencarian RxJS (`isSearching`), sinkronisasi (`isSyncing`), maupun lokasi (`isLoadingLocation`). `StatusBanner.tsx` menampilkan peringatan offline, sinkronisasi, izin, dan error eksplisit secara non-destruktif, serta tersedia empty state informatif dengan tombol `Reset Filter`.
   - **Check 3 — Zero Memory Leak**: Seluruh resource dibersihkan pada cleanup `useEffect`:
     - Sensor lokasi: `subscription.remove()` (Native) dan `navigator.geolocation.clearWatch()` (Web) dengan guard `isCancelled` dan `isMountedRef` di `useLocationTracking.ts`.
     - Pipeline RxJS: `subscription.unsubscribe()` dan `subject.complete()` disertai operator `catchError` di `useReportSearch.ts`.
     - Real-time stream: cleanup idempoten yang melepas handler WebSocket, menutup koneksi, dan membatalkan timer reconnect di `reportSync.ts`.
     - Listener jaringan & peta: pembersihan `NetInfo` dan `window.removeEventListener` di `useNetworkSync.ts`, `WebMapView.tsx`, dan `InteractiveMap.web.tsx`.
     - Animasi Reanimated: pemanggilan `cancelAnimation(...)` saat unmount di `SkeletonLoader.tsx`, `AddReportModal.tsx`, dan `index.tsx`.

3. **Pemenuhan 16-Millisecond Mandate (60 FPS)**
   - Penerapan `React.memo`, `useMemo`, dan `useCallback` secara konsisten di `CustomMarker.tsx` (`tracksViewChanges={false}`), `SearchFilterBar.tsx` (`CategoryChip`), `AddReportModal.tsx` (`OptionChip`), `StatusBanner.tsx`, `SkeletonLoader.tsx`, dan `index.tsx` (`ReportListItem` serta selector Zustand granular per field).
   - Animasi mikro-interaksi FAB (`withSpring`), transisi modal, pulse skeleton, dan banner (`FadeInUp`/`FadeOutUp`) dijalankan menggunakan `react-native-reanimated`.

4. **Jaminan Mutu Terotomatisasi dan Rilis Build**
   - Seluruh 12 test suite (**55 test case**) lulus 100% tanpa open handle (`npm test -- --detectOpenHandles`), mencakup unit test penyimpanan, store Zustand, akurasi spasial Haversine (termasuk proteksi clamping titik antipodal agar tidak menghasilkan `NaN`), pipeline RxJS, WebSocket/HTTP sync, serta integration test komponen UI.
   - Artefak APK Android untuk distribusi pratinjau telah berhasil dikompilasi melalui Expo EAS Build (`eas.json` profil `preview`, `com.civicpulse.app`).

---

### 2.3 Pilar Amanah (Keamanan, Privasi, dan Integritas Data)

Nilai **Amanah** menjaga kepercayaan masyarakat atas data pribadi, bukti kejadian, serta kredensial sistem agar tidak bocor, rusak, atau disalahgunakan.

1. **Enkripsi Data Sensitif Berbasis Hardware**
   - NIK pelapor, token sesi, dan nama pelapor disimpan secara terenkripsi menggunakan iOS Keychain dan Android Keystore melalui `expo-secure-store` pada `src/services/secureStorage.ts` dan dikelola secara aman di `src/store/useAuthStore.ts` (dengan fallback `localStorage` terproteksi untuk lingkungan Web).

2. **Privasi Pelapor dan Data Minimization**
   - Saat mengirimkan laporan ke server publik pada `src/services/reportSync.ts` (`syncReportToServer`), atribut sensitif `reporterNik` secara eksplisit dipisahkan dan dihapus dari payload JSON publik sebelum transmisi HTTP `POST`. Perilaku ini diverifikasi secara otomatis pada `__tests__/services/reportSync.test.ts`.

3. **Isolasi Bukti Foto di Scoped Storage Lokal**
   - Foto bukti kejadian yang diambil melalui kamera atau galeri disalin ke direktori internal terisolasi milik aplikasi (`${FileSystem.documentDirectory}evidence/`) pada `src/services/fileStorage.ts` dan `src/components/AddReportModal.tsx`.

4. **Just-In-Time Permissions**
   - Izin akses kamera dan lokasi hanya diminta tepat saat pengguna memicu fitur terkait (`AddReportModal.tsx`, `src/services/permissions.ts`, `useLocationTracking.ts`). Penolakan izin ditangani secara elegan melalui dialog informatif dan tombol `Buka Pengaturan` pada `StatusBanner.tsx`.

5. **Integritas Data Lokal (Self-Healing Storage)**
   - `src/services/offlineQueueStorage.ts` menerapkan validasi skema runtime (`isValidReportItem`, `isValidQueueItem`) dan pemulihan otomatis (*self-healing*) untuk membersihkan JSON korup atau item rusak tanpa membuat aplikasi crash.

6. **Audit Kebersihan Repositori (Bebas Hardcoded Credentials)**
   - Pemindaian menyeluruh pada `src/`, `__tests__/`, `app.json`, `eas.json`, dan `.env.example` memastikan **tidak ada** API key, token produksi, password, NIK asli, maupun URL rahasia yang di-hardcode.
   - URL endpoint backend dan WebSocket sepenuhnya diambil dari variabel environment (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_REPORTS_WS_URL`) dengan templat placeholder aman di `.env.example`.
   - File `.gitignore` telah diperkuat untuk mengabaikan `.env`, `.env.local`, `.env*.local`, `*.jks`, `*.keystore`, `*.p8`, `*.p12`, `node_modules/`, dan `.expo/`.

---

## 3. Tabel Ringkasan Kepatuhan Audit AIK

| Aspek AIK | Implementasi Teknis | Bukti File / Verifikasi | Status |
| :--- | :--- | :--- | :--- |
| Ikhlas — Kemaslahatan Darurat | Arsitektur Offline-First dengan antrean lokal persisten dan auto-sync saat online kembali | `src/store/useNetworkStore.ts`, `src/services/offlineQueueStorage.ts`, `src/hooks/useNetworkSync.ts` | Lulus |
| Ikhlas — Inklusivitas & Aksesibilitas | Atribut `accessibilityRole`, `accessibilityLabel`, `accessibilityState`, `hitSlop`, dan responsif Portrait/Landscape | `src/app/index.tsx`, `src/components/SearchFilterBar.tsx`, `src/components/AddReportModal.tsx`, `src/components/InteractiveMap.tsx`, `app.json` | Lulus |
| Itqan — Ketegasan Tipe | TypeScript Strict Mode tanpa `any` maupun `@ts-ignore` | `tsconfig.json`, hasil `npx tsc --noEmit` (0 error di `src/` & `__tests__/`) | Lulus |
| Itqan — Explicit Error Handling | Penghapusan silent catch, state `lastError`, dan reset flag di `finally` | `src/services/secureStorage.ts`, `src/services/offlineQueueStorage.ts`, `src/store/*.ts`, `src/services/reportSync.ts` | Lulus |
| Itqan — Zero Memory Leak | Cleanup GPS, RxJS (`unsubscribe` + `complete`), WebSocket idempoten, listener jaringan/peta, dan `cancelAnimation` | `src/hooks/useLocationTracking.ts`, `src/hooks/useReportSearch.ts`, `src/services/reportSync.ts`, `src/hooks/useNetworkSync.ts`, `src/components/SkeletonLoader.tsx` | Lulus |
| Itqan — Performa 60 FPS & Fallback UI | `React.memo`, `useMemo`, `useCallback`, selector Zustand granular, `tracksViewChanges={false}`, Skeleton UI, dan empty-state fallback | `src/app/index.tsx`, `src/components/CustomMarker.tsx`, `src/components/StatusBanner.tsx`, `src/components/SkeletonLoader.tsx` | Lulus |
| Itqan — Automated Testing & Build | 12 test suite / 55 test case lulus 100% tanpa open handle serta APK Android EAS Build | `__tests__/**`, `npm test -- --detectOpenHandles`, `eas.json` | Lulus |
| Amanah — Enkripsi Hardware | Penyimpanan NIK dan token terenkripsi via Keychain/Keystore (`expo-secure-store`) | `src/services/secureStorage.ts`, `src/store/useAuthStore.ts`, `__tests__/store/useAuthStore.test.ts` | Lulus |
| Amanah — Privasi & Scoped Storage | Penghapusan `reporterNik` dari payload publik, isolasi foto di `documentDirectory/evidence/`, dan JIT Permissions | `src/services/reportSync.ts`, `src/services/fileStorage.ts`, `src/services/permissions.ts`, `__tests__/services/reportSync.test.ts` | Lulus |
| Amanah — Kebersihan Repositori | 0 hardcoded credentials/secrets, placeholder `.env.example`, dan proteksi `.gitignore` | `.gitignore`, `.env.example`, hasil pemindaian keamanan repositori | Lulus |

---

## 4. Kesimpulan

Berdasarkan seluruh pemeriksaan teknis, pengujian otomatis, dan pemindaian keamanan repositori, aplikasi **Civic Pulse** telah memenuhi prinsip **Ikhlas**, **Itqan**, dan **Amanah** secara komprehensif serta dinyatakan layak untuk dipresentasikan dan didistribusikan pada tahap rilis akhir.
