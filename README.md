# Civic Pulse

Civic Pulse adalah aplikasi seluler dan web lintas platform berbasis Expo dan React Native untuk pemantauan serta pelaporan kondisi infrastruktur kota dan kebencanaan warga secara real-time dengan arsitektur Offline-First, keamanan enkripsi berbasis hardware, serta peta spasial interaktif.

---

## Tim Pengembang (Kelompok 6)

| Nama | Peran | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| Achmad Althof Avisena | Lead System Architect & Security Engineer | Arsitektur Zustand Offline-First, keamanan `expo-secure-store`, audit penyimpanan & penanganan error eksplisit, konfigurasi Jest & EAS Build, audit keamanan repositori, serta laporan etika AIK |
| Adam | Lead Hardware & Spatial/Network Engineer | Sensor lokasi GPS (`expo-location`), komputasi spasial Haversine, pipeline pencarian RxJS, sinkronisasi WebSocket/HTTP real-time, serta manajemen kamera & scoped file storage |
| Bagti | Lead Frontend & Performance Specialist | Desain antarmuka peta interaktif, `SearchFilterBar`, `AddReportModal`, `StatusBanner`, `SkeletonLoader`, optimasi 60 FPS (`React.memo`, `useMemo`, `useCallback`), dan integration testing UI |

---

## Arsitektur Sistem & Tech Stack

- **Framework & Routing**: Expo SDK 58 (`~58.0.23`), React Native (`0.88.1`), React (`19.3.0`), Expo Router (`src/app/_layout.tsx`, `src/app/index.tsx`).
- **Bahasa & Kualitas Kode**: TypeScript Strict Mode (`"strict": true`, tanpa `any` maupun `@ts-ignore`).
- **State Management**: Zustand (`useAuthStore`, `useNetworkStore`, `useReportStore`, `useMapStore`) dengan pembaruan immutable dan penanganan error eksplisit (`lastError`).
- **Reactive Stream & Pencarian**: RxJS (`Subject`, `debounceTime`, `distinctUntilChanged`, `switchMap`, `catchError`) pada `useReportSearch`, serta stream laporan real-time via WebSocket dengan auto-reconnect di `reportSync.ts`.
- **Keamanan & Offline-First**:
  - `expo-secure-store` (Keychain iOS / Keystore Android) untuk enkripsi NIK, token, dan identitas pelapor dengan fallback web terproteksi.
  - `@react-native-async-storage/async-storage` dan `@react-native-community/netinfo` untuk antrean laporan offline dengan mekanisme *self-healing* JSON dan auto-sync saat online kembali.
  - Privasi pelapor terjaga dengan penghapusan `reporterNik` dari payload publik pada `syncReportToServer`.
- **Peta & Spasial**:
  - **Native (Android/iOS)**: `react-native-maps` dengan `CustomMarker` teroptimasi 60 FPS (`tracksViewChanges={false}`), `mapPadding` responsif, dan kalkulasi jarak Haversine.
  - **Web**: Peta satelit hybrid **Esri World Imagery** + **Esri World Boundaries and Places** berbasis Leaflet dengan tata letak split-pane responsif.
- **UI/UX, Animasi & Aksesibilitas**: `react-native-safe-area-context` (`SafeAreaProvider`, `SafeAreaView`), `KeyboardAvoidingView`, `react-native-reanimated` (60 FPS spring FAB, transisi modal, banner `FadeInUp`/`FadeOutUp`, dan `SkeletonLoader`), rotasi layar Portrait/Landscape penuh, serta atribut aksesibilitas lengkap.
- **Pengujian & Build**: Jest + `jest-expo` + `@testing-library/react-native` dan Expo EAS Build (`eas.json`).

---

## Panduan Instalasi dan Menjalankan Proyek

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment Variable

Salin `.env.example` menjadi `.env` di root proyek, lalu sesuaikan URL server backend dan WebSocket Anda:

```bash
cp .env.example .env
```

Isi templat `.env.example`:

```env
EXPO_PUBLIC_API_URL=https://your-api.example.com
EXPO_PUBLIC_REPORTS_WS_URL=wss://your-api.example.com/reports/stream
```

File `.env` dan `.env.local` sudah dikecualikan di `.gitignore` agar tidak pernah ikut ter-commit ke repositori.

### 3. Menjalankan Aplikasi

```bash
npx expo start
```

Untuk menjalankan langsung pada platform tertentu:

```bash
npm run android
npm run ios
npm run web
```

### 4. Pemeriksaan Tipe TypeScript (Strict Mode)

```bash
npx tsc --noEmit
```

### 5. Menjalankan Automated Testing

```bash
npm test -- --detectOpenHandles
```

---

## Ringkasan Hasil Pengujian Otomatis

Seluruh rangkaian pengujian unit dan integrasi lulus 100% tanpa error maupun open handle:

- **Total Test Suites**: 12 / 12 lulus
- **Total Test Cases**: 55 / 55 lulus
- **Cakupan Pengujian**:
  - **Storage & Zustand Stores (5 suite, 24 test)**: `offlineQueueStorage.test.ts` (termasuk self-healing JSON korup), `useAuthStore.test.ts`, `useNetworkStore.test.ts`, `useReportStore.test.ts`, dan `useMapStore.test.ts`.
  - **Spasial, RxJS & Sinkronisasi (3 suite, 14 test)**: `haversine.test.ts` (identik, jarak nyata, simetri, antipodal/antimeridian), `useReportSearch.test.ts` (debounce RxJS, `isSearching`, cleanup), dan `reportSync.test.ts` (WebSocket stream, cleanup idempoten, stripping `reporterNik`, error handling HTTP).
  - **Integrasi Komponen UI (4 suite, 17 test)**: `SearchFilterBar.test.tsx`, `StatusBanner.test.tsx`, `AddReportModal.test.tsx`, dan `SkeletonLoader.test.tsx`.

---

## Rilis APK Android (Expo EAS Build)

Aplikasi telah dikonfigurasi untuk kompilasi APK Android melalui `eas.json` (profil `preview` dengan `android.buildType: "apk"` dan package identifier `com.civicpulse.app`).

- **Tautan EAS Build Preview APK**: https://expo.dev/accounts/thvtzy/projects/civic-pulse/builds/b49989c5-c40d-4ebe-beb4-b40521953cdc
- **Perintah Build Ulang**:

```bash
npx eas-cli@latest build --platform android --profile preview
```

---

## Dokumentasi Audit Etika Rekayasa (AIK)

Laporan lengkap audit keamanan repositori dan evaluasi etika rekayasa perangkat lunak berbasis nilai AIK (**Ikhlas**, **Itqan**, dan **Amanah**) tersedia pada dokumen berikut:

- [Laporan Audit Etika Rekayasa Perangkat Lunak (AIK) — Civic Pulse](docs/AIK_ETHICS_AUDIT_REPORT.md)
