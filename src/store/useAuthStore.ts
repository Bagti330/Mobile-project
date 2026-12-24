import { create } from 'zustand';
import {
  AuthCredentials,
  clearAuthCredentials,
  getAuthCredentialsSafe,
  saveAuthCredentials,
} from '../services/secureStorage';

export interface AuthState {
  nik: string | null;
  token: string | null;
  reporterName: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  isLoading: boolean;
  lastError: string | null;
  hydrateAuth: () => Promise<void>;
  saveCredentials: (credentials: AuthCredentials) => Promise<void>;
  clearCredentials: () => Promise<void>;
  clearError: () => void;
}

const extractAuthErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

export const useAuthStore = create<AuthState>((set) => ({
  nik: null,
  token: null,
  reporterName: null,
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
      const { nik, token, reporterName } = credentials;
      const isAuthenticated = Boolean(nik && token && reporterName);

      set({
        nik,
        token,
        reporterName,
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
      const sanitized: AuthCredentials = {
        nik: credentials.nik.trim(),
        token: credentials.token.trim(),
        reporterName: credentials.reporterName.trim(),
      };

      await saveAuthCredentials(sanitized);

      set({
        nik: sanitized.nik,
        token: sanitized.token,
        reporterName: sanitized.reporterName,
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

  clearCredentials: async () => {
    set({ isLoading: true, lastError: null });

    try {
      await clearAuthCredentials();

      set({
        nik: null,
        token: null,
        reporterName: null,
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
        isAuthenticated: false,
        isHydrated: true,
        lastError: message,
      });
    } finally {
      set({ isLoading: false });
    }
  },
}));
