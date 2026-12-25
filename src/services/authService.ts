import { getSupabaseClient } from './supabaseClient';
import { saveAvatarPhoto } from './fileStorage';
import { getAuthCredentialsSafe } from './secureStorage';
import { useAuthStore } from '../store/useAuthStore';

export interface RegisterAccountInput {
  fullName: string;
  email: string;
  password: string;
  nik: string;
}

export interface LoginAccountInput {
  email: string;
  password: string;
}

export interface UploadProfileAvatarInput {
  userId: string | null;
  localUri: string;
}

export interface AuthAccountSummary {
  userId: string;
  fullName: string;
  email: string;
  nik: string;
  avatarUri: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIK_PATTERN = /^\d{16}$/;

const extractServiceErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isLikelyNetworkError = (message: string): boolean => {
  const lowered = message.toLowerCase();
  return (
    lowered.includes('network') ||
    lowered.includes('failed to fetch') ||
    lowered.includes('fetch failed') ||
    lowered.includes('offline') ||
    lowered.includes('timed out')
  );
};

export const validateNik = (nik: string): boolean => NIK_PATTERN.test(nik.trim());

export const validateEmail = (email: string): boolean =>
  EMAIL_PATTERN.test(email.trim().toLowerCase());

export const maskNik = (nik: string | null | undefined): string => {
  const digits = (nik ?? '').replace(/\D/g, '');
  if (digits.length < 8) {
    return '•••• •••• •••• ••••';
  }
  const firstFour = digits.slice(0, 4);
  const lastFour = digits.slice(-4);
  return `${firstFour} •••• •••• ${lastFour}`;
};

export const getAccountInitials = (name: string | null | undefined): string => {
  const cleaned = (name ?? '').trim();
  if (!cleaned) {
    return 'AK';
  }
  const parts = cleaned.split(/\s+/).filter((part) => part.length > 0);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const readStringField = (
  record: Record<string, unknown> | null,
  key: string
): string | null => {
  if (!record) {
    return null;
  }
  const raw = record[key];
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const registerAccount = async (
  input: RegisterAccountInput
): Promise<AuthAccountSummary> => {
  const normalizedName = input.fullName.trim();
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedNik = input.nik.trim();
  const password = input.password;

  if (normalizedName.length < 2) {
    throw new Error('Nama lengkap wajib diisi minimal 2 karakter.');
  }
  if (!validateNik(normalizedNik)) {
    throw new Error('NIK wajib terdiri dari tepat 16 digit angka.');
  }
  if (!validateEmail(normalizedEmail)) {
    throw new Error('Format alamat email tidak valid.');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }

  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: normalizedName,
            nik: normalizedNik,
          },
        },
      });

      if (error) {
        if (!isLikelyNetworkError(error.message)) {
          throw new Error(error.message);
        }
      } else if (data.user) {
        const userId = data.user.id;
        const accessToken =
          data.session?.access_token ?? `supabase-user-token-${userId}`;

        try {
          const { error: profileError } = await supabase.from('profiles').upsert(
            {
              id: userId,
              full_name: normalizedName,
              email: normalizedEmail,
              nik_encrypted: normalizedNik,
              avatar_url: null,
            },
            { onConflict: 'id' }
          );
          if (profileError) {
            console.error(
              'Gagal menyimpan profil akun ke Supabase:',
              profileError.message
            );
          }
        } catch (profileException: unknown) {
          console.error(
            'Kesalahan saat menyimpan profil Supabase:',
            extractServiceErrorMessage(profileException, 'Profil cloud belum tersimpan.')
          );
        }

        await useAuthStore.getState().saveCredentials({
          nik: normalizedNik,
          token: accessToken,
          reporterName: normalizedName,
          email: normalizedEmail,
          userId,
          avatarUri: null,
        });

        return {
          userId,
          fullName: normalizedName,
          email: normalizedEmail,
          nik: normalizedNik,
          avatarUri: null,
        };
      }
    } catch (error: unknown) {
      const message = extractServiceErrorMessage(
        error,
        'Gagal mendaftarkan akun ke server.'
      );
      if (!isLikelyNetworkError(message)) {
        throw new Error(message);
      }
      console.error('Pendaftaran cloud dialihkan ke mode lokal offline:', message);
    }
  }

  const localUserId = `local-${Date.now()}`;
  const localToken = `local-session-${Date.now()}`;

  await useAuthStore.getState().saveCredentials({
    nik: normalizedNik,
    token: localToken,
    reporterName: normalizedName,
    email: normalizedEmail,
    userId: localUserId,
    avatarUri: null,
  });

  return {
    userId: localUserId,
    fullName: normalizedName,
    email: normalizedEmail,
    nik: normalizedNik,
    avatarUri: null,
  };
};

export const loginAccount = async (
  input: LoginAccountInput
): Promise<AuthAccountSummary> => {
  const normalizedEmail = input.email.trim().toLowerCase();
  const password = input.password;

  if (!validateEmail(normalizedEmail)) {
    throw new Error('Format alamat email tidak valid.');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }

  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.user || !data.session) {
      throw new Error('Sesi akun tidak ditemukan setelah proses masuk.');
    }

    const userId = data.user.id;
    const accessToken = data.session.access_token;
    const metadataRecord = isRecord(data.user.user_metadata)
      ? data.user.user_metadata
      : null;

    let profileRecord: Record<string, unknown> | null = null;
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('full_name, nik_encrypted, avatar_url')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) {
        console.error(
          'Gagal membaca profil akun dari Supabase:',
          profileError.message
        );
      } else if (isRecord(profileData)) {
        profileRecord = profileData;
      }
    } catch (profileException: unknown) {
      console.error(
        'Kesalahan saat membaca profil akun Supabase:',
        extractServiceErrorMessage(profileException, 'Gagal memuat profil cloud.')
      );
    }

    const currentStore = useAuthStore.getState();
    const resolvedName =
      readStringField(profileRecord, 'full_name') ??
      readStringField(metadataRecord, 'full_name') ??
      currentStore.reporterName ??
      normalizedEmail.split('@')[0];

    const resolvedNik =
      readStringField(profileRecord, 'nik_encrypted') ??
      readStringField(metadataRecord, 'nik') ??
      currentStore.nik ??
      '';

    if (!validateNik(resolvedNik)) {
      throw new Error(
        'Data 16 digit NIK belum terdaftar pada akun ini. Silakan daftar ulang dengan NIK yang valid.'
      );
    }

    const resolvedAvatar =
      readStringField(profileRecord, 'avatar_url') ??
      currentStore.avatarUri ??
      null;

    await useAuthStore.getState().saveCredentials({
      nik: resolvedNik,
      token: accessToken,
      reporterName: resolvedName,
      email: normalizedEmail,
      userId,
      avatarUri: resolvedAvatar,
    });

    return {
      userId,
      fullName: resolvedName,
      email: normalizedEmail,
      nik: resolvedNik,
      avatarUri: resolvedAvatar,
    };
  }

  const { credentials } = await getAuthCredentialsSafe();
  if (
    credentials.email?.toLowerCase() === normalizedEmail &&
    credentials.nik &&
    validateNik(credentials.nik) &&
    credentials.reporterName &&
    credentials.token
  ) {
    await useAuthStore.getState().saveCredentials({
      nik: credentials.nik,
      token: credentials.token,
      reporterName: credentials.reporterName,
      email: normalizedEmail,
      userId: credentials.userId ?? `local-${Date.now()}`,
      avatarUri: credentials.avatarUri,
    });

    return {
      userId: credentials.userId ?? `local-${Date.now()}`,
      fullName: credentials.reporterName,
      email: normalizedEmail,
      nik: credentials.nik,
      avatarUri: credentials.avatarUri,
    };
  }

  throw new Error(
    'Koneksi autentikasi cloud belum tersedia. Silakan daftar akun baru untuk mode lokal.'
  );
};

export const uploadAndSaveProfileAvatar = async (
  input: UploadProfileAvatarInput
): Promise<string> => {
  const permanentLocalUri = await saveAvatarPhoto(input.localUri);
  let resolvedAvatarUri = permanentLocalUri;

  const supabase = getSupabaseClient();
  const normalizedUserId = input.userId?.trim() ?? '';

  if (supabase && normalizedUserId && !normalizedUserId.startsWith('local-')) {
    try {
      const fileResponse = await fetch(permanentLocalUri);
      const arrayBuffer = await fileResponse.arrayBuffer();
      const storagePath = `${normalizedUserId}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(storagePath, arrayBuffer, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) {
        console.error(
          'Gagal mengunggah foto profil ke Supabase Storage:',
          uploadError.message
        );
      } else {
        const { data: publicUrlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(storagePath);

        const publicUrl = publicUrlData.publicUrl.trim();
        if (publicUrl.length > 0) {
          const { error: updateProfileError } = await supabase
            .from('profiles')
            .update({ avatar_url: publicUrl })
            .eq('id', normalizedUserId);

          if (updateProfileError) {
            console.error(
              'Gagal memperbarui avatar_url pada profil Supabase:',
              updateProfileError.message
            );
          }

          resolvedAvatarUri = publicUrl;
        }
      }
    } catch (error: unknown) {
      console.error(
        'Unggah avatar cloud gagal, menggunakan salinan permanen lokal:',
        extractServiceErrorMessage(error, 'Koneksi unggah foto terganggu.')
      );
    }
  }

  await useAuthStore.getState().updateAvatarUri(resolvedAvatarUri);
  return resolvedAvatarUri;
};

export const logoutAccount = async (): Promise<void> => {
  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch (error: unknown) {
      console.error(
        'Gagal mengakhiri sesi cloud Supabase:',
        extractServiceErrorMessage(error, 'Sign out cloud gagal.')
      );
    }
  }

  await useAuthStore.getState().clearCredentials();
};
