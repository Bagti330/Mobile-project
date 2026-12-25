import type { ReportCategory, ReportItem, SeverityLevel } from '../types/report';
import type { OfflineReportQueueItem } from './offlineQueueStorage';
import { getSupabaseClient } from './supabaseClient';
import { formatCompactIndonesianDateTime } from '../utils/formatDateTime';

export type ReportStreamStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface SupabaseReportRow {
  id: string;
  title: string;
  category: ReportCategory;
  severity: SeverityLevel;
  description: string;
  latitude: number;
  longitude: number;
  photo_uri: string | null;
  created_at: string;
}

const VALID_CATEGORIES: readonly ReportCategory[] = [
  'Bencana Alam',
  'Infrastruktur Rusak',
  'Fasilitas Publik',
];

const VALID_SEVERITIES: readonly SeverityLevel[] = ['Tinggi', 'Sedang', 'Rendah'];

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
const reportsWebSocketUrl = process.env.EXPO_PUBLIC_REPORTS_WS_URL;

const extractSyncErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isValidCategory = (value: unknown): value is ReportCategory =>
  typeof value === 'string' && VALID_CATEGORIES.includes(value as ReportCategory);

const isValidSeverity = (value: unknown): value is SeverityLevel =>
  typeof value === 'string' && VALID_SEVERITIES.includes(value as SeverityLevel);

const toFiniteNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
};

const formatReportTimestamp = (createdAt: unknown): string => {
  if (typeof createdAt !== 'string' || createdAt.trim().length === 0) {
    return 'Baru saja';
  }
  return formatCompactIndonesianDateTime(createdAt);
};

const isReportItem = (value: unknown): value is ReportItem => {
  if (!isRecord(value) || !isRecord(value.coordinate)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.title === 'string' &&
    isValidCategory(value.category) &&
    isValidSeverity(value.severity) &&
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

export const mapSupabaseRowToReportItem = (value: unknown): ReportItem | null => {
  if (!isRecord(value)) {
    return null;
  }

  const latitude = toFiniteNumber(value.latitude);
  const longitude = toFiniteNumber(value.longitude);

  if (
    typeof value.id !== 'string' ||
    value.id.trim().length === 0 ||
    typeof value.title !== 'string' ||
    !isValidCategory(value.category) ||
    !isValidSeverity(value.severity) ||
    typeof value.description !== 'string' ||
    latitude === null ||
    longitude === null
  ) {
    return null;
  }

  const photoUri =
    typeof value.photo_uri === 'string' && value.photo_uri.trim().length > 0
      ? value.photo_uri
      : undefined;

  const createdAt =
    typeof value.created_at === 'string' && value.created_at.trim().length > 0
      ? value.created_at.trim()
      : undefined;

  return {
    id: value.id,
    title: value.title,
    category: value.category,
    severity: value.severity,
    description: value.description,
    timestamp: formatReportTimestamp(value.created_at),
    createdAt,
    photoUri,
    coordinate: {
      latitude,
      longitude,
    },
  };
};

const isQueueItem = (
  input: OfflineReportQueueItem | ReportItem
): input is OfflineReportQueueItem => {
  return 'payload' in input && isRecord(input.payload);
};

const safeNotifyStatus = (
  onStatusChange: ((status: ReportStreamStatus) => void) | undefined,
  status: ReportStreamStatus
): void => {
  if (!onStatusChange) {
    return;
  }

  try {
    onStatusChange(status);
  } catch (error: unknown) {
    console.error(
      'Gagal memproses perubahan status stream laporan:',
      extractSyncErrorMessage(error, 'Callback status stream gagal.')
    );
  }
};

const safeNotifyError = (
  onError: (error: Error) => void,
  error: Error
): void => {
  try {
    onError(error);
  } catch (callbackError: unknown) {
    console.error(
      'Gagal menjalankan callback error stream laporan:',
      extractSyncErrorMessage(callbackError, 'Callback error stream gagal.')
    );
  }
};

export const syncReportToServer = async (
  itemOrReport: OfflineReportQueueItem | ReportItem,
  token: string | null = null
): Promise<void> => {
  const report = isQueueItem(itemOrReport) ? itemOrReport.payload : itemOrReport;
  const createdAt = isQueueItem(itemOrReport)
    ? itemOrReport.createdAt
    : report.createdAt && report.createdAt.trim().length > 0
      ? report.createdAt.trim()
      : new Date().toISOString();
  const { reporterNik: _reporterNik, ...publicReport } = report;

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const row: SupabaseReportRow = {
        id: publicReport.id,
        title: publicReport.title,
        category: publicReport.category,
        severity: publicReport.severity,
        description: publicReport.description,
        latitude: publicReport.coordinate.latitude,
        longitude: publicReport.coordinate.longitude,
        photo_uri: publicReport.photoUri ?? null,
        created_at: createdAt,
      };

      const { error } = await supabase
        .from('reports')
        .upsert(row, { onConflict: 'id' });

      if (error) {
        throw new Error(`Supabase menolak penyimpanan laporan: ${error.message}`);
      }
      return;
    } catch (error: unknown) {
      const message = extractSyncErrorMessage(
        error,
        'Gagal menyinkronkan laporan ke database Supabase.'
      );
      throw new Error(message);
    }
  }

  if (!apiBaseUrl) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  try {
    const serializedBody = JSON.stringify(publicReport);
    const response = await fetch(`${apiBaseUrl}/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: serializedBody,
    });

    if (!response.ok) {
      throw new Error(`Server menolak laporan (HTTP ${response.status}).`);
    }
  } catch (error: unknown) {
    const message = extractSyncErrorMessage(
      error,
      'Gagal mengirim laporan ke server.'
    );
    throw new Error(message);
  }
};

export const fetchInitialReports = async (): Promise<ReportItem[]> => {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Gagal mengambil laporan awal dari Supabase:', error.message);
      return [];
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data
      .map((row: unknown) => mapSupabaseRowToReportItem(row))
      .filter((item): item is ReportItem => item !== null);
  } catch (error: unknown) {
    console.error(
      'Gagal memuat daftar laporan dari Supabase:',
      extractSyncErrorMessage(error, 'Koneksi Supabase tidak tersedia.')
    );
    return [];
  }
};

export const subscribeToReportStream = (
  onReport: (report: ReportItem) => void,
  onError: (error: Error) => void,
  onStatusChange?: (status: ReportStreamStatus) => void
): (() => void) => {
  const supabase = getSupabaseClient();

  if (supabase) {
    let isClosed = false;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryAttempt = 0;

    const detachActiveChannel = () => {
      if (!activeChannel) {
        return;
      }
      const channelToRemove = activeChannel;
      activeChannel = null;
      try {
        void supabase.removeChannel(channelToRemove);
      } catch (error: unknown) {
        console.warn(
          'Gagal membersihkan channel realtime Supabase:',
          extractSyncErrorMessage(error, 'Cleanup channel Supabase gagal.')
        );
      }
    };

    const scheduleReconnect = () => {
      if (isClosed || retryTimer !== undefined) {
        return;
      }
      const delay = Math.min(3000 * 2 ** retryAttempt, 30_000);
      retryAttempt += 1;
      safeNotifyStatus(onStatusChange, 'reconnecting');
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        if (!isClosed) {
          connectChannel();
        }
      }, delay);
    };

    const connectChannel = () => {
      if (isClosed) {
        return;
      }

      detachActiveChannel();
      safeNotifyStatus(
        onStatusChange,
        retryAttempt === 0 ? 'connecting' : 'reconnecting'
      );

      const channel = supabase.channel('public-reports-stream').on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'reports',
        },
        (payload: { new: unknown }) => {
          if (isClosed) {
            return;
          }

          try {
            const mappedReport = mapSupabaseRowToReportItem(payload.new);
            if (!mappedReport) {
              throw new Error(
                'Payload realtime Supabase memiliki format laporan tidak valid.'
              );
            }
            onReport(mappedReport);
          } catch (error: unknown) {
            safeNotifyError(
              onError,
              new Error(
                extractSyncErrorMessage(
                  error,
                  'Gagal memproses laporan realtime dari Supabase.'
                )
              )
            );
          }
        }
      );

      activeChannel = channel;

      channel.subscribe((status: string) => {
        if (isClosed || activeChannel !== channel) {
          return;
        }
        if (status === 'SUBSCRIBED') {
          retryAttempt = 0;
          if (retryTimer !== undefined) {
            clearTimeout(retryTimer);
            retryTimer = undefined;
          }
          safeNotifyStatus(onStatusChange, 'connected');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          detachActiveChannel();
          scheduleReconnect();
        }
      });
    };

    connectChannel();

    return () => {
      if (isClosed) {
        return;
      }
      isClosed = true;
      if (retryTimer !== undefined) {
        clearTimeout(retryTimer);
        retryTimer = undefined;
      }
      detachActiveChannel();
      safeNotifyStatus(onStatusChange, 'idle');
    };
  }

  if (!reportsWebSocketUrl) {
    safeNotifyStatus(onStatusChange, 'idle');
    console.info(
      'Stream laporan real-time nonaktif. Atur EXPO_PUBLIC_REPORTS_WS_URL untuk mengaktifkannya.'
    );
    return () => {};
  }

  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let reconnectAttempt = 0;
  let isClosed = false;

  const detachAndCloseSocket = () => {
    if (!socket) {
      return;
    }

    const activeSocket = socket;
    socket = null;
    activeSocket.onopen = null;
    activeSocket.onmessage = null;
    activeSocket.onerror = null;
    activeSocket.onclose = null;

    try {
      if (
        activeSocket.readyState === WebSocket.OPEN ||
        activeSocket.readyState === WebSocket.CONNECTING
      ) {
        activeSocket.close();
      }
    } catch (error: unknown) {
      console.error(
        'Gagal menutup koneksi WebSocket laporan:',
        extractSyncErrorMessage(error, 'Penutupan WebSocket gagal.')
      );
    }
  };

  const connect = () => {
    if (isClosed) {
      return;
    }

    detachAndCloseSocket();
    safeNotifyStatus(
      onStatusChange,
      reconnectAttempt === 0 ? 'connecting' : 'reconnecting'
    );

    try {
      socket = new WebSocket(reportsWebSocketUrl);
    } catch (error: unknown) {
      safeNotifyStatus(onStatusChange, 'error');
      safeNotifyError(
        onError,
        new Error(
          extractSyncErrorMessage(error, 'URL WebSocket laporan tidak valid.')
        )
      );
      return;
    }

    socket.onopen = () => {
      if (isClosed) {
        detachAndCloseSocket();
        return;
      }
      reconnectAttempt = 0;
      safeNotifyStatus(onStatusChange, 'connected');
    };

    socket.onmessage = (event) => {
      if (isClosed) {
        return;
      }

      try {
        const message: unknown = JSON.parse(String(event.data));
        if (
          !isRecord(message) ||
          message.type !== 'report.created' ||
          !isReportItem(message.report)
        ) {
          throw new Error(
            'Pesan WebSocket laporan memiliki format yang tidak valid.'
          );
        }
        onReport(message.report);
      } catch (error: unknown) {
        safeNotifyError(
          onError,
          new Error(
            extractSyncErrorMessage(
              error,
              'Gagal membaca pesan WebSocket laporan.'
            )
          )
        );
      }
    };

    socket.onerror = () => {
      if (isClosed) {
        return;
      }
      safeNotifyStatus(onStatusChange, 'error');
      safeNotifyError(
        onError,
        new Error('Koneksi WebSocket laporan mengalami gangguan.')
      );
    };

    socket.onclose = () => {
      if (isClosed) {
        return;
      }
      const delay = Math.min(1000 * 2 ** reconnectAttempt, 30_000);
      reconnectAttempt += 1;
      safeNotifyStatus(onStatusChange, 'reconnecting');
      if (reconnectTimer !== undefined) {
        clearTimeout(reconnectTimer);
      }
      reconnectTimer = setTimeout(connect, delay);
    };
  };

  connect();

  return () => {
    if (isClosed) {
      return;
    }
    isClosed = true;
    if (reconnectTimer !== undefined) {
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }
    detachAndCloseSocket();
    safeNotifyStatus(onStatusChange, 'idle');
  };
};
