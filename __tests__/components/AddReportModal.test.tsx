import React from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AddReportModal } from '@/components/AddReportModal';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock-docs/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async () => {}),
}));

const INITIAL_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderAddReportModal = async (props: {
  visible: boolean;
  onClose: () => void;
  onSubmit: jest.Mock;
  registeredNik?: string | null;
  reporterName?: string | null;
  selectedCoordinate?: { latitude: number; longitude: number } | null;
  onChangeLocation?: jest.Mock;
}) => {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
      <AddReportModal
        visible={props.visible}
        onClose={props.onClose}
        onSubmit={props.onSubmit}
        registeredNik={props.registeredNik}
        reporterName={props.reporterName}
        selectedCoordinate={props.selectedCoordinate}
        onChangeLocation={props.onChangeLocation}
      />
    </SafeAreaProvider>
  );
};

describe('AddReportModal', () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      nik: null,
      token: null,
      reporterName: null,
      userId: null,
      email: null,
      avatarUri: null,
      isAuthenticated: false,
      isHydrated: true,
      isLoading: false,
      lastError: null,
    });
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('validates NIK before submission and blocks invalid NIK', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await renderAddReportModal({ visible: true, onClose, onSubmit });

    await fireEvent.press(screen.getByLabelText('Kirim laporan'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Validasi NIK',
      'Mohon masukkan 16 digit NIK yang valid.'
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('validates required title and description when NIK is valid', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await renderAddReportModal({ visible: true, onClose, onSubmit });

    await fireEvent.changeText(
      screen.getByLabelText('Input 16 digit NIK pelapor'),
      '3573011234567890'
    );
    await fireEvent.press(screen.getByLabelText('Kirim laporan'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Form Belum Lengkap',
      'Mohon isi judul dan deskripsi laporan.'
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits exact trimmed payload with selected category and severity then closes modal', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await renderAddReportModal({ visible: true, onClose, onSubmit });

    await fireEvent.changeText(
      screen.getByLabelText('Input 16 digit NIK pelapor'),
      '3573011234567890'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input judul laporan'),
      '  Jalan Ambles Jl. Soekarno Hatta  '
    );
    await fireEvent.press(
      screen.getByLabelText('Pilih kategori Infrastruktur Rusak')
    );
    await fireEvent.press(
      screen.getByLabelText('Pilih tingkat bahaya Tinggi')
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input deskripsi kejadian laporan'),
      '  Aspal amblas sedalam 30cm di jalur kiri.  '
    );

    await fireEvent.press(screen.getByLabelText('Kirim laporan'));

    expect(onSubmit).toHaveBeenCalledWith(
      'Jalan Ambles Jl. Soekarno Hatta',
      'Infrastruktur Rusak',
      'Tinggi',
      'Aspal amblas sedalam 30cm di jalur kiri.',
      '3573011234567890',
      undefined,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays automatic read-only report date and time with Otomatis badge and cleans up timer on unmount', async () => {
    jest.useFakeTimers();
    const setIntervalSpy = jest.spyOn(globalThis, 'setInterval');
    const clearIntervalSpy = jest.spyOn(globalThis, 'clearInterval');
    try {
      jest.setSystemTime(new Date(2026, 11, 25, 14, 37, 0));

      const onSubmit = jest.fn();
      const onClose = jest.fn();

      const { unmount } = await renderAddReportModal({
        visible: true,
        onClose,
        onSubmit,
      });

      expect(screen.getByText('Waktu Laporan')).toBeTruthy();
      expect(screen.getByText('Otomatis')).toBeTruthy();
      expect(
        screen.getByText(/Jumat, 25 Des 2026 • 14\.37/)
      ).toBeTruthy();

      expect(screen.queryByPlaceholderText(/tanggal|waktu|jam/i)).toBeNull();
      expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 30_000);
      const createdIntervalHandle = setIntervalSpy.mock.results[0]?.value;

      await unmount();

      expect(clearIntervalSpy).toHaveBeenCalledWith(createdIntervalHandle);
    } finally {
      setIntervalSpy.mockRestore();
      clearIntervalSpy.mockRestore();
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  it('invokes onClose when close button is pressed', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await renderAddReportModal({ visible: true, onClose, onSubmit });

    await fireEvent.press(screen.getByLabelText('Tutup formulir buat laporan'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('hides manual NIK input and submits automatically using registered account NIK', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();

    await renderAddReportModal({
      visible: true,
      onClose,
      onSubmit,
      registeredNik: '3573011234567890',
      reporterName: 'Rina Kusuma',
    });

    expect(screen.queryByLabelText('Input 16 digit NIK pelapor')).toBeNull();
    expect(screen.getByText('Rina Kusuma')).toBeTruthy();
    expect(screen.getByText('3573 •••• •••• 7890')).toBeTruthy();
    expect(
      screen.getByText('NIK Terverifikasi (Otomatis dari Akun)')
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Input judul laporan'),
      'Lampu Jalan Padam'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input deskripsi kejadian laporan'),
      'Tiga tiang lampu jalan padam total sejak malam.'
    );
    await fireEvent.press(screen.getByLabelText('Kirim laporan'));

    expect(onSubmit).toHaveBeenCalledWith(
      'Lampu Jalan Padam',
      'Bencana Alam',
      'Sedang',
      'Tiga tiang lampu jalan padam total sejak malam.',
      '3573011234567890',
      undefined,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows selected coordinate summary, triggers onChangeLocation, and preserves form inputs across reopen', async () => {
    const onSubmit = jest.fn();
    const onClose = jest.fn();
    const onChangeLocation = jest.fn();

    const { rerender } = await renderAddReportModal({
      visible: true,
      onClose,
      onSubmit,
      registeredNik: '3573011234567890',
      reporterName: 'Rina Kusuma',
      selectedCoordinate: { latitude: -7.64512, longitude: 112.90734 },
      onChangeLocation,
    });

    expect(screen.getByText('Lokasi Kejadian')).toBeTruthy();
    expect(screen.getByText('-7.645120, 112.907340')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByLabelText('Input judul laporan'),
      'Jembatan Retak di Perempatan'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input deskripsi kejadian laporan'),
      'Retakan melintang di sisi timur jembatan.'
    );
    await fireEvent.press(
      screen.getByLabelText('Geser titik lokasi kejadian di peta')
    );

    expect(onChangeLocation).toHaveBeenCalledTimes(1);

    await rerender(
      <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
        <AddReportModal
          visible={false}
          onClose={onClose}
          onSubmit={onSubmit}
          registeredNik="3573011234567890"
          reporterName="Rina Kusuma"
          selectedCoordinate={{ latitude: -7.64512, longitude: 112.90734 }}
          onChangeLocation={onChangeLocation}
        />
      </SafeAreaProvider>
    );

    await rerender(
      <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
        <AddReportModal
          visible={true}
          onClose={onClose}
          onSubmit={onSubmit}
          registeredNik="3573011234567890"
          reporterName="Rina Kusuma"
          selectedCoordinate={{ latitude: -7.651234, longitude: 112.912345 }}
          onChangeLocation={onChangeLocation}
        />
      </SafeAreaProvider>
    );

    expect(screen.getByText('-7.651234, 112.912345')).toBeTruthy();
    expect(
      screen.getByLabelText('Input judul laporan').props.value
    ).toBe('Jembatan Retak di Perempatan');
    expect(
      screen.getByLabelText('Input deskripsi kejadian laporan').props.value
    ).toBe('Retakan melintang di sisi timur jembatan.');
  });
});
