import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StatusBanner } from '@/components/StatusBanner';
import { useNetworkStore } from '@/store/useNetworkStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useReportStore } from '@/store/useReportStore';
import type { OfflineReportQueueItem } from '@/services/offlineQueueStorage';

const createPendingItem = (id: string): OfflineReportQueueItem => ({
  id,
  createdAt: '2026-12-24T04:00:00.000Z',
  retryCount: 0,
  payload: {
    id,
    title: `Laporan ${id}`,
    category: 'Bencana Alam',
    severity: 'Tinggi',
    description: 'Genangan air di jalan utama.',
    timestamp: 'Baru saja',
    coordinate: { latitude: -7.9666, longitude: 112.6326 },
  },
});

const resetStores = () => {
  useNetworkStore.setState({
    isOnline: true,
    isSyncing: false,
    isHydrating: false,
    pendingQueue: [],
    lastError: null,
    lastSyncError: null,
    lastSyncedAt: null,
  });
  useAuthStore.setState({
    nik: null,
    token: null,
    reporterName: null,
    isAuthenticated: false,
    isHydrated: true,
    isLoading: false,
    lastError: null,
  });
  useReportStore.setState({
    selectedReport: null,
    lastError: null,
  });
};

describe('StatusBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStores();
  });

  it('renders no status alerts when online without pending items or errors', async () => {
    await render(<StatusBanner permissionError={null} />);

    expect(screen.queryByText(/Mode Offline/)).toBeNull();
    expect(screen.queryByText(/Menyinkronkan/)).toBeNull();
    expect(screen.queryByText('Buka Pengaturan')).toBeNull();
  });

  it('displays offline banner with pending queue count badge when offline', async () => {
    useNetworkStore.setState({
      isOnline: false,
      pendingQueue: [createPendingItem('q-1'), createPendingItem('q-2')],
    });

    await render(<StatusBanner permissionError={null} />);

    expect(
      screen.getByText('Mode Offline - 2 laporan dalam antrean')
    ).toBeTruthy();
    expect(screen.getByText('2 Tertunda')).toBeTruthy();
  });

  it('displays syncing banner when online and syncing pending reports', async () => {
    useNetworkStore.setState({
      isOnline: true,
      isSyncing: true,
      pendingQueue: [createPendingItem('q-sync')],
    });

    await render(<StatusBanner permissionError={null} />);

    expect(
      screen.getByText('Menyinkronkan 1 laporan tertunda ke server...')
    ).toBeTruthy();
  });

  it('displays permission error banner and opens device settings on button press', async () => {
    const openSettingsSpy = jest
      .spyOn(Linking, 'openSettings')
      .mockResolvedValue(undefined);

    await render(
      <StatusBanner permissionError="Izin akses lokasi ditolak." />
    );

    expect(screen.getByText('Izin akses lokasi ditolak.')).toBeTruthy();

    const settingsBtn = screen.getByLabelText('Buka pengaturan izin perangkat');
    await fireEvent.press(settingsBtn);

    expect(openSettingsSpy).toHaveBeenCalledTimes(1);
    openSettingsSpy.mockRestore();
  });

  it('displays explicit store error and clears it when dismiss button is pressed', async () => {
    useNetworkStore.setState({
      lastSyncError: 'Server menolak laporan (HTTP 503).',
      lastError: 'Server menolak laporan (HTTP 503).',
    });

    await render(<StatusBanner permissionError={null} />);

    expect(
      screen.getByText('Server menolak laporan (HTTP 503).')
    ).toBeTruthy();

    const dismissBtn = screen.getByLabelText('Tutup pesan kesalahan');
    await fireEvent.press(dismissBtn);

    expect(useNetworkStore.getState().lastError).toBeNull();
    expect(useNetworkStore.getState().lastSyncError).toBeNull();
    expect(screen.queryByText('Server menolak laporan (HTTP 503).')).toBeNull();
  });

  it('displays explicit dataError prop when provided', async () => {
    await render(
      <StatusBanner
        permissionError={null}
        dataError="Terjadi kesalahan saat menyaring laporan."
      />
    );

    expect(
      screen.getByText('Terjadi kesalahan saat menyaring laporan.')
    ).toBeTruthy();
  });
});
