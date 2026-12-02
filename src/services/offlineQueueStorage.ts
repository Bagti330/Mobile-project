import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReportItem } from '../types/report';

export const OFFLINE_QUEUE_STORAGE_KEY = 'civic_pulse_offline_report_queue';

export interface OfflineReportQueueItem {
  id: string;
  payload: ReportItem;
  createdAt: string;
  retryCount: number;
}

const isWebStorageAvailable = (): boolean => {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
};

export const loadOfflineQueue = async (): Promise<OfflineReportQueueItem[]> => {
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
      return [];
    }

    const parsed: unknown = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed as OfflineReportQueueItem[];
  } catch {
    return [];
  }
};

export const saveOfflineQueue = async (queue: OfflineReportQueueItem[]): Promise<void> => {
  try {
    const serialized = JSON.stringify(queue);

    if (Platform.OS === 'web') {
      if (isWebStorageAvailable()) {
        window.localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, serialized);
      }
      return;
    }

    await AsyncStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, serialized);
  } catch {
    return;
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
  } catch {
    return;
  }
};
