import * as SecureStore from 'expo-secure-store';
import { SECURE_STORAGE_KEYS } from '@/services/secureStorage';
import { useAuthStore } from '@/store/useAuthStore';

const resetAuthStore = () => {
  useAuthStore.setState({
    nik: null,
    token: null,
    reporterName: null,
    userId: null,
    email: null,
    avatarUri: null,
    isAuthenticated: false,
    isHydrated: false,
    isLoading: false,
    lastError: null,
  });
};

describe('useAuthStore', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    resetAuthStore();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('saves sanitized credentials to secure storage and updates authenticated state', async () => {
    await useAuthStore.getState().saveCredentials({
      nik: '  3573011234567890  ',
      token: '  token-abc-123  ',
      reporterName: '  Budi Santoso  ',
    });

    const state = useAuthStore.getState();
    expect(state.nik).toBe('3573011234567890');
    expect(state.token).toBe('token-abc-123');
    expect(state.reporterName).toBe('Budi Santoso');
    expect(state.isAuthenticated).toBe(true);
    expect(state.isHydrated).toBe(true);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toBeNull();
  });

  it('hydrates stored credentials from secure storage on startup', async () => {
    await SecureStore.setItemAsync(SECURE_STORAGE_KEYS.NIK, '3573019876543210');
    await SecureStore.setItemAsync(SECURE_STORAGE_KEYS.TOKEN, 'jwt-offline-token');
    await SecureStore.setItemAsync(SECURE_STORAGE_KEYS.REPORTER_NAME, 'Siti Rahma');

    await useAuthStore.getState().hydrateAuth();

    const state = useAuthStore.getState();
    expect(state.nik).toBe('3573019876543210');
    expect(state.token).toBe('jwt-offline-token');
    expect(state.reporterName).toBe('Siti Rahma');
    expect(state.isAuthenticated).toBe(true);
    expect(state.isHydrated).toBe(true);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toBeNull();
  });

  it('records explicit lastError when secure storage read fails during hydration', async () => {
    jest
      .spyOn(SecureStore, 'getItemAsync')
      .mockRejectedValueOnce(new Error('Keychain terkunci'));

    await useAuthStore.getState().hydrateAuth();

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isHydrated).toBe(true);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toBe('Keychain terkunci');
  });

  it('records explicit lastError and resets isLoading when saveCredentials fails', async () => {
    jest
      .spyOn(SecureStore, 'setItemAsync')
      .mockRejectedValueOnce(new Error('Keystore tidak tersedia'));

    await useAuthStore.getState().saveCredentials({
      nik: '3573011234567890',
      token: 'token-123',
      reporterName: 'Warga',
    });

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toContain('Keystore tidak tersedia');
  });

  it('clears credentials from secure storage and resets auth state', async () => {
    await useAuthStore.getState().saveCredentials({
      nik: '3573011234567890',
      token: 'token-123',
      reporterName: 'Pelapor',
    });

    await useAuthStore.getState().clearCredentials();

    const state = useAuthStore.getState();
    expect(state.nik).toBeNull();
    expect(state.token).toBeNull();
    expect(state.reporterName).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toBeNull();
  });

  it('clears in-memory credentials and records lastError when delete fails', async () => {
    await useAuthStore.getState().saveCredentials({
      nik: '3573011234567890',
      token: 'token-123',
      reporterName: 'Pelapor',
    });

    jest
      .spyOn(SecureStore, 'deleteItemAsync')
      .mockRejectedValueOnce(new Error('Gagal akses Keychain'));

    await useAuthStore.getState().clearCredentials();

    const state = useAuthStore.getState();
    expect(state.nik).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.lastError).toContain('Gagal akses Keychain');

    useAuthStore.getState().clearError();
    expect(useAuthStore.getState().lastError).toBeNull();
  });

  it('persists and hydrates email, userId, and permanent avatarUri across app restarts', async () => {
    await useAuthStore.getState().saveCredentials({
      nik: '3573011234567890',
      token: 'jwt-supabase-token',
      reporterName: 'Andi Wijaya',
      email: 'andi@civicpulse.id',
      userId: 'user-uuid-123',
      avatarUri: 'file:///mock-docs/avatar/profile_avatar.jpg',
    });

    resetAuthStore();
    await useAuthStore.getState().hydrateAuth();

    const state = useAuthStore.getState();
    expect(state.nik).toBe('3573011234567890');
    expect(state.reporterName).toBe('Andi Wijaya');
    expect(state.email).toBe('andi@civicpulse.id');
    expect(state.userId).toBe('user-uuid-123');
    expect(state.avatarUri).toBe('file:///mock-docs/avatar/profile_avatar.jpg');
    expect(state.isAuthenticated).toBe(true);
  });

  it('updates avatarUri persistently in secure storage and records error when write fails', async () => {
    await useAuthStore.getState().saveCredentials({
      nik: '3573011234567890',
      token: 'token-abc',
      reporterName: 'Sari Dewi',
      email: 'sari@civicpulse.id',
      userId: 'user-456',
      avatarUri: null,
    });

    await useAuthStore
      .getState()
      .updateAvatarUri('file:///mock-docs/avatar/profile_avatar.jpg');

    expect(useAuthStore.getState().avatarUri).toBe(
      'file:///mock-docs/avatar/profile_avatar.jpg'
    );
    expect(
      await SecureStore.getItemAsync(SECURE_STORAGE_KEYS.AVATAR_URI)
    ).toBe('file:///mock-docs/avatar/profile_avatar.jpg');

    jest
      .spyOn(SecureStore, 'setItemAsync')
      .mockRejectedValueOnce(new Error('Storage penuh'));

    await useAuthStore
      .getState()
      .updateAvatarUri('file:///mock-docs/avatar/next.jpg');

    expect(useAuthStore.getState().lastError).toContain('Storage penuh');
    expect(useAuthStore.getState().isLoading).toBe(false);
  });
});
