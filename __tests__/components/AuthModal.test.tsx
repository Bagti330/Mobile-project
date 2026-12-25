import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AuthModal } from '@/components/AuthModal';
import * as authService from '@/services/authService';

const INITIAL_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const renderAuthModal = async (props: {
  visible: boolean;
  reasonMessage?: string | null;
  initialMode?: 'welcome' | 'login' | 'register';
  onClose: () => void;
  onAuthSuccess?: () => void;
}) => {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_SAFE_AREA_METRICS}>
      <AuthModal
        visible={props.visible}
        reasonMessage={props.reasonMessage}
        initialMode={props.initialMode}
        onClose={props.onClose}
        onAuthSuccess={props.onAuthSuccess}
      />
    </SafeAreaProvider>
  );
};

describe('AuthModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens on welcome screen by default with earth artwork, reason banner, and navigates between login and register', async () => {
    const onClose = jest.fn();

    await renderAuthModal({
      visible: true,
      reasonMessage: 'Masuk atau daftar akun terlebih dahulu untuk melapor',
      onClose,
    });

    expect(
      screen.getByText('Bantu pantau, laporkan, dan jaga lingkungan kita bersama')
    ).toBeTruthy();
    expect(
      screen.getByText('Masuk atau daftar akun terlebih dahulu untuk melapor')
    ).toBeTruthy();
    expect(screen.getByLabelText('Ilustrasi bumi Civic Pulse')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Buka halaman Masuk'));
    expect(screen.getByText('Selamat datang kembali!')).toBeTruthy();
    expect(screen.getByPlaceholderText('nama@email.com')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Pindah ke halaman Daftar Akun'));
    expect(screen.getByText('Gabung bersama pelapor Civic Pulse!')).toBeTruthy();
    expect(screen.getByPlaceholderText('Masukkan 16 digit NIK')).toBeTruthy();

    await fireEvent.press(
      screen.getByLabelText('Kembali ke halaman selamat datang')
    );
    expect(
      screen.getByText('Bantu pantau, laporkan, dan jaga lingkungan kita bersama')
    ).toBeTruthy();
  });

  it('submits register form with 16-digit NIK and invokes onAuthSuccess', async () => {
    const registerSpy = jest
      .spyOn(authService, 'registerAccount')
      .mockResolvedValueOnce({
        userId: 'user-1',
        fullName: 'Althof Avisena',
        email: 'althof@civicpulse.id',
        nik: '3573011234567890',
        avatarUri: null,
      });
    const onClose = jest.fn();
    const onAuthSuccess = jest.fn();

    await renderAuthModal({
      visible: true,
      initialMode: 'register',
      onClose,
      onAuthSuccess,
    });

    await fireEvent.changeText(
      screen.getByLabelText('Input nama lengkap pelapor'),
      'Althof Avisena'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input 16 digit NIK pendaftaran'),
      '3573011234567890'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input alamat email'),
      'althof@civicpulse.id'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input kata sandi akun'),
      'rahasia123'
    );

    await fireEvent.press(screen.getByLabelText('Daftar sekarang'));

    expect(registerSpy).toHaveBeenCalledWith({
      fullName: 'Althof Avisena',
      nik: '3573011234567890',
      email: 'althof@civicpulse.id',
      password: 'rahasia123',
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAuthSuccess).toHaveBeenCalledTimes(1);
    registerSpy.mockRestore();
  });

  it('displays explicit error message when login fails', async () => {
    const loginSpy = jest
      .spyOn(authService, 'loginAccount')
      .mockRejectedValueOnce(new Error('Email atau kata sandi salah.'));
    const onClose = jest.fn();

    await renderAuthModal({
      visible: true,
      initialMode: 'login',
      onClose,
    });

    await fireEvent.changeText(
      screen.getByLabelText('Input alamat email'),
      'warga@civicpulse.id'
    );
    await fireEvent.changeText(
      screen.getByLabelText('Input kata sandi akun'),
      'salah123'
    );
    await fireEvent.press(screen.getByLabelText('Masuk ke akun'));

    expect(screen.getByText('Email atau kata sandi salah.')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    loginSpy.mockRestore();
  });
});
