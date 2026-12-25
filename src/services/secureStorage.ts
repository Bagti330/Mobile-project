import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const SECURE_STORAGE_KEYS = {
  TOKEN: 'civic_pulse_auth_token',
  NIK: 'civic_pulse_reporter_nik',
  REPORTER_NAME: 'civic_pulse_reporter_name',
  EMAIL: 'civic_pulse_reporter_email',
  USER_ID: 'civic_pulse_user_id',
  AVATAR_URI: 'civic_pulse_avatar_uri',
} as const;

export type SecureStorageKey = (typeof SECURE_STORAGE_KEYS)[keyof typeof SECURE_STORAGE_KEYS];

export interface AuthCredentials {
  nik: string;
  token: string;
  reporterName: string;
  email?: string | null;
  userId?: string | null;
  avatarUri?: string | null;
}

export interface StoredAuthCredentials {
  nik: string | null;
  token: string | null;
  reporterName: string | null;
  email: string | null;
  userId: string | null;
  avatarUri: string | null;
}

export interface SafeAuthCredentialsResult {
  credentials: StoredAuthCredentials;
  error: string | null;
}

const EMPTY_CREDENTIALS: StoredAuthCredentials = {
  nik: null,
  token: null,
  reporterName: null,
  email: null,
  userId: null,
  avatarUri: null,
};

const extractStorageErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isWebStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch (error: unknown) {
    console.error(
      'Akses localStorage web tidak tersedia:',
      extractStorageErrorMessage(error, 'Browser membatasi penyimpanan lokal.')
    );
    return false;
  }
};

export const setSecureItem = async (key: SecureStorageKey, value: string): Promise<void> => {
  try {
    if (Platform.OS === 'web') {
      if (!isWebStorageAvailable()) {
        throw new Error('Penyimpanan lokal browser tidak tersedia.');
      }
      window.localStorage.setItem(key, value);
      return;
    }

    await SecureStore.setItemAsync(key, value);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal mengakses penyimpanan terenkripsi perangkat.'
    );
    console.error(`Gagal menyimpan item aman (${key}):`, message);
    throw new Error(`Gagal menyimpan data sensitif (${key}): ${message}`);
  }
};

export const getSecureItem = async (key: SecureStorageKey): Promise<string | null> => {
  try {
    if (Platform.OS === 'web') {
      if (!isWebStorageAvailable()) {
        return null;
      }
      return window.localStorage.getItem(key);
    }

    return await SecureStore.getItemAsync(key);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal membaca data dari penyimpanan terenkripsi perangkat.'
    );
    console.error(`Gagal membaca item aman (${key}):`, message);
    return null;
  }
};

export const deleteSecureItem = async (key: SecureStorageKey): Promise<void> => {
  try {
    if (Platform.OS === 'web') {
      if (!isWebStorageAvailable()) {
        return;
      }
      window.localStorage.removeItem(key);
      return;
    }

    await SecureStore.deleteItemAsync(key);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal menghapus data dari penyimpanan terenkripsi perangkat.'
    );
    console.error(`Gagal menghapus item aman (${key}):`, message);
    throw new Error(`Gagal menghapus data sensitif (${key}): ${message}`);
  }
};

const persistOptionalSecureField = async (
  key: SecureStorageKey,
  value: string | null | undefined
): Promise<void> => {
  if (value === undefined) {
    return;
  }
  const normalized = value?.trim() ?? '';
  if (normalized.length > 0) {
    await setSecureItem(key, normalized);
    return;
  }
  await deleteSecureItem(key);
};

export const saveAvatarUriSecure = async (avatarUri: string | null): Promise<void> => {
  try {
    const normalized = avatarUri?.trim() ?? '';
    if (normalized.length > 0) {
      await setSecureItem(SECURE_STORAGE_KEYS.AVATAR_URI, normalized);
      return;
    }
    await deleteSecureItem(SECURE_STORAGE_KEYS.AVATAR_URI);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal menyimpan URI foto profil ke penyimpanan aman.'
    );
    console.error('Gagal memperbarui URI foto profil:', message);
    throw new Error(message);
  }
};

export const saveAuthCredentials = async (credentials: AuthCredentials): Promise<void> => {
  try {
    const normalizedNik = credentials.nik.trim();
    const normalizedToken = credentials.token.trim();
    const normalizedName = credentials.reporterName.trim();

    if (!normalizedNik || !normalizedToken || !normalizedName) {
      throw new Error('Data kredensial pelapor tidak boleh kosong.');
    }

    await Promise.all([
      setSecureItem(SECURE_STORAGE_KEYS.NIK, normalizedNik),
      setSecureItem(SECURE_STORAGE_KEYS.TOKEN, normalizedToken),
      setSecureItem(SECURE_STORAGE_KEYS.REPORTER_NAME, normalizedName),
      persistOptionalSecureField(SECURE_STORAGE_KEYS.EMAIL, credentials.email),
      persistOptionalSecureField(SECURE_STORAGE_KEYS.USER_ID, credentials.userId),
      persistOptionalSecureField(SECURE_STORAGE_KEYS.AVATAR_URI, credentials.avatarUri),
    ]);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal menyimpan kredensial pelapor ke penyimpanan terenkripsi.'
    );
    console.error('Gagal menyimpan kredensial autentikasi:', message);
    throw new Error(message);
  }
};

const readSecureItemStrict = async (key: SecureStorageKey): Promise<string | null> => {
  if (Platform.OS === 'web') {
    if (!isWebStorageAvailable()) {
      return null;
    }
    return window.localStorage.getItem(key);
  }

  return SecureStore.getItemAsync(key);
};

export const getAuthCredentialsSafe = async (): Promise<SafeAuthCredentialsResult> => {
  try {
    const [nik, token, reporterName, email, userId, avatarUri] = await Promise.all([
      readSecureItemStrict(SECURE_STORAGE_KEYS.NIK),
      readSecureItemStrict(SECURE_STORAGE_KEYS.TOKEN),
      readSecureItemStrict(SECURE_STORAGE_KEYS.REPORTER_NAME),
      readSecureItemStrict(SECURE_STORAGE_KEYS.EMAIL),
      readSecureItemStrict(SECURE_STORAGE_KEYS.USER_ID),
      readSecureItemStrict(SECURE_STORAGE_KEYS.AVATAR_URI),
    ]);

    return {
      credentials: {
        nik,
        token,
        reporterName,
        email,
        userId,
        avatarUri,
      },
      error: null,
    };
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal membaca kredensial terenkripsi dari perangkat.'
    );
    console.error('Gagal memuat kredensial autentikasi:', message);
    return {
      credentials: { ...EMPTY_CREDENTIALS },
      error: message,
    };
  }
};

export const getAuthCredentials = async (): Promise<StoredAuthCredentials> => {
  const result = await getAuthCredentialsSafe();
  return result.credentials;
};

export const clearAuthCredentials = async (): Promise<void> => {
  try {
    await Promise.all([
      deleteSecureItem(SECURE_STORAGE_KEYS.NIK),
      deleteSecureItem(SECURE_STORAGE_KEYS.TOKEN),
      deleteSecureItem(SECURE_STORAGE_KEYS.REPORTER_NAME),
      deleteSecureItem(SECURE_STORAGE_KEYS.EMAIL),
      deleteSecureItem(SECURE_STORAGE_KEYS.USER_ID),
      deleteSecureItem(SECURE_STORAGE_KEYS.AVATAR_URI),
    ]);
  } catch (error: unknown) {
    const message = extractStorageErrorMessage(
      error,
      'Gagal menghapus kredensial dari penyimpanan terenkripsi.'
    );
    console.error('Gagal membersihkan kredensial autentikasi:', message);
    throw new Error(message);
  }
};
