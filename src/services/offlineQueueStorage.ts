import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReportCategory, ReportItem, SeverityLevel } from '../types/report';

export const OFFLINE_QUEUE_STORAGE_KEY = 'civic_pulse_offline_report_queue';

export interface OfflineReportQueueItem {
  id: string;
  payload: ReportItem;
  createdAt: string;
  retryCount: number;
}

export interface OfflineQueueReadResult {
  items: OfflineReportQueueItem[];
  error: string | null;
}

export interface OfflineQueueWriteResult {
  ok: boolean;
  error: string | null;
}

const VALID_CATEGORIES: readonly ReportCategory[] = [
  'Bencana Alam',
  'Infrastruktur Rusak',
  'Fasilitas Publik',
];

const VALID_SEVERITIES: readonly SeverityLevel[] = ['Tinggi', 'Sedang', 'Rendah'];

const extractQueueErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isValidReportCategory = (value: unknown): value is ReportCategory => {
  return typeof value === 'string' && VALID_CATEGORIES.includes(value as ReportCategory);
};

const isValidSeverityLevel = (value: unknown): value is SeverityLevel => {
  return typeof value === 'string' && VALID_SEVERITIES.includes(value as SeverityLevel);
};

const isValidReportItem = (value: unknown): value is ReportItem => {
  if (!isRecord(value) || !isRecord(value.coordinate)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.title === 'string' &&
    isValidReportCategory(value.category) &&
    isValidSeverityLevel(value.severity) &&
    typeof value.description === 'string' &&
    typeof value.timestamp === 'string' &&
    typeof value.coordinate.latitude === 'number' &&
    Number.isFinite(value.coordinate.latitude) &&
    typeof value.coordinate.longitude === 'number' &&
    Number.isFinite(value.coordinate.longitude) &&
    (value.reporterNik === undefined || typeof value.reporterNik === 'string') &&
    (value.photoUri === undefined || typeof value.photoUri === 'string')
  );
};

const isValidQueueItem = (value: unknown): value is OfflineReportQueueItem => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.createdAt === 'string' &&
    typeof value.retryCount === 'number' &&
    Number.isFinite(value.retryCount) &&
    value.retryCount >= 0 &&
    isValidReportItem(value.payload)
  );
};

const isWebStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch (error: unknown) {
    console.error(
      'Akses localStorage antrean offline tidak tersedia:',
      extractQueueErrorMessage(error, 'Browser membatasi penyimpanan lokal.')
    );
    return false;
  }
};

export const saveOfflineQueueResult = async (
  queue: OfflineReportQueueItem[]
): Promise<OfflineQueueWriteResult> => {
  try {
    const serialized = JSON.stringify(queue);

    if (Platform.OS === 'web') {
      if (!isWebStorageAvailable()) {
        const message = 'Penyimpanan lokal browser tidak tersedia untuk antrean offline.';
        console.error(message);
        return { ok: false, error: message };
      }
      window.localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, serialized);
      return { ok: true, error: null };
    }

    await AsyncStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, serialized);
    return { ok: true, error: null };
  } catch (error: unknown) {
    const message = extractQueueErrorMessage(
      error,
      'Gagal menyimpan antrean laporan offline ke penyimpanan lokal.'
    );
    console.error('Gagal menyimpan antrean offline:', message);
    return { ok: false, error: message };
  }
};

export const loadOfflineQueueResult = async (): Promise<OfflineQueueReadResult> => {
  try {
    let rawValue: string | null = null;

    if (Platform.OS === 'web') {
      if (isWebStorageAvailable()) {
        rawValue = window.localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
      }
    } else {
      rawValue = await AsyncStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    }

    if (!rawValue) {
      return { items: [], error: null };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawValue);
    } catch (parseError: unknown) {
      const parseMessage = extractQueueErrorMessage(
        parseError,
        'Data antrean offline rusak dan tidak dapat dibaca.'
      );
      console.error('Korupsi JSON antrean offline terdeteksi:', parseMessage);
      await clearOfflineQueue();
      return { items: [], error: parseMessage };
    }

    if (!Array.isArray(parsed)) {
      const formatError = 'Format antrean offline tidak valid dan telah direset.';
      console.error(formatError);
      await clearOfflineQueue();
      return { items: [], error: formatError };
    }

    const validItems = parsed.filter(isValidQueueItem);
    if (validItems.length !== parsed.length) {
      const partialCorruptionError =
        'Sebagian data antrean offline tidak valid dan telah dibersihkan.';
      console.error(partialCorruptionError);
      await saveOfflineQueueResult(validItems);
      return { items: validItems, error: partialCorruptionError };
    }

    return { items: validItems, error: null };
  } catch (error: unknown) {
    const message = extractQueueErrorMessage(
      error,
      'Gagal memuat antrean laporan offline dari penyimpanan lokal.'
    );
    console.error('Gagal memuat antrean offline:', message);
    return { items: [], error: message };
  }
};

export const loadOfflineQueue = async (): Promise<OfflineReportQueueItem[]> => {
  const result = await loadOfflineQueueResult();
  return result.items;
};

export const saveOfflineQueue = async (queue: OfflineReportQueueItem[]): Promise<void> => {
  const result = await saveOfflineQueueResult(queue);
  if (!result.ok && result.error) {
    throw new Error(result.error);
  }
};

export const clearOfflineQueue = async (): Promise<void> => {
  try {
    if (Platform.OS === 'web') {
      if (isWebStorageAvailable()) {
        window.localStorage.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
      }
      return;
    }

    await AsyncStorage.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
  } catch (error: unknown) {
    const message = extractQueueErrorMessage(
      error,
      'Gagal menghapus antrean laporan offline.'
    );
    console.error('Gagal membersihkan antrean offline:', message);
  }
};
