import { create } from 'zustand';
import {
  AuthCredentials,
  clearAuthCredentials,
  getAuthCredentialsSafe,
  saveAuthCredentials,
  saveAvatarUriSecure,
} from '../services/secureStorage';

export interface AuthState {
  nik: string | null;
  token: string | null;
  reporterName: string | null;
  userId: string | null;
  email: string | null;
  avatarUri: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  isLoading: boolean;
  lastError: string | null;
  hydrateAuth: () => Promise<void>;
  saveCredentials: (credentials: AuthCredentials) => Promise<void>;
  updateAvatarUri: (avatarUri: string | null) => Promise<void>;
  clearCredentials: () => Promise<void>;
  clearError: () => void;
}

const extractAuthErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const normalizeOptionalField = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const useAuthStore = create<AuthState>((set, get) => ({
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

  clearError: () => {
    set({ lastError: null });
  },

  hydrateAuth: async () => {
    set({ isLoading: true, lastError: null });

    try {
      const { credentials, error } = await getAuthCredentialsSafe();
      const { nik, token, reporterName, email, userId, avatarUri } = credentials;
      const isAuthenticated = Boolean(nik && token && reporterName);

      set({
        nik,
        token,
        reporterName,
        email,
        userId,
        avatarUri,
        isAuthenticated,
        lastError: error,
      });
    } catch (error: unknown) {
      const message = extractAuthErrorMessage(
        error,
        'Gagal memuat data autentikasi tersimpan.'
      );
      console.error('Gagal melakukan hidrasi autentikasi:', message);
      set({
        nik: null,
        token: null,
        reporterName: null,
        userId: null,
        email: null,
        avatarUri: null,
        isAuthenticated: false,
        lastError: message,
      });
    } finally {
      set({
        isHydrated: true,
        isLoading: false,
      });
    }
  },

  saveCredentials: async (credentials: AuthCredentials) => {
    set({ isLoading: true, lastError: null });

    try {
      const currentState = get();
      const nextEmail =
        credentials.email === undefined
          ? currentState.email
          : normalizeOptionalField(credentials.email);
      const nextUserId =
        credentials.userId === undefined
          ? currentState.userId
          : normalizeOptionalField(credentials.userId);
      const nextAvatarUri =
        credentials.avatarUri === undefined
          ? currentState.avatarUri
          : normalizeOptionalField(credentials.avatarUri);

      const sanitized: AuthCredentials = {
        nik: credentials.nik.trim(),
        token: credentials.token.trim(),
        reporterName: credentials.reporterName.trim(),
        ...(credentials.email !== undefined ? { email: nextEmail } : {}),
        ...(credentials.userId !== undefined ? { userId: nextUserId } : {}),
        ...(credentials.avatarUri !== undefined ? { avatarUri: nextAvatarUri } : {}),
      };

      await saveAuthCredentials(sanitized);

      set({
        nik: sanitized.nik,
        token: sanitized.token,
        reporterName: sanitized.reporterName,
        email: nextEmail,
        userId: nextUserId,
        avatarUri: nextAvatarUri,
        isAuthenticated: true,
        isHydrated: true,
        lastError: null,
      });
    } catch (error: unknown) {
      const message = extractAuthErrorMessage(
        error,
        'Gagal menyimpan kredensial pelapor.'
      );
      console.error('Gagal menyimpan kredensial ke store:', message);
      set({ lastError: message });
    } finally {
      set({ isLoading: false });
    }
  },

  updateAvatarUri: async (avatarUri: string | null) => {
    set({ isLoading: true, lastError: null });

    try {
      const normalizedUri = normalizeOptionalField(avatarUri);
      await saveAvatarUriSecure(normalizedUri);

      set((state) => ({
        ...state,
        avatarUri: normalizedUri,
        lastError: null,
      }));
    } catch (error: unknown) {
      const message = extractAuthErrorMessage(
        error,
        'Gagal menyimpan foto profil ke penyimpanan aman.'
      );
      console.error('Gagal memperbarui foto profil di store:', message);
      set({ lastError: message });
    } finally {
      set({ isLoading: false });
    }
  },

  clearCredentials: async () => {
    set({ isLoading: true, lastError: null });

    try {
      await clearAuthCredentials();

      set({
        nik: null,
        token: null,
        reporterName: null,
        userId: null,
        email: null,
        avatarUri: null,
        isAuthenticated: false,
        isHydrated: true,
        lastError: null,
      });
    } catch (error: unknown) {
      const message = extractAuthErrorMessage(
        error,
        'Gagal menghapus kredensial dari penyimpanan aman.'
      );
      console.error('Gagal menghapus kredensial autentikasi:', message);
      set({
        nik: null,
        token: null,
        reporterName: null,
        userId: null,
        email: null,
        avatarUri: null,
        isAuthenticated: false,
        isHydrated: true,
        lastError: message,
      });
    } finally {
      set({ isLoading: false });
    }
  },
}));
