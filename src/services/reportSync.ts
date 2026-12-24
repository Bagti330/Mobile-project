import type { ReportItem } from '../types/report';
import type { OfflineReportQueueItem } from './offlineQueueStorage';

export type ReportStreamStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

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

const isReportItem = (value: unknown): value is ReportItem => {
  if (!isRecord(value) || !isRecord(value.coordinate)) {
    return false;
  }

  const categories = ['Bencana Alam', 'Infrastruktur Rusak', 'Fasilitas Publik'];
  const severities = ['Tinggi', 'Sedang', 'Rendah'];

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.title === 'string' &&
    categories.includes(String(value.category)) &&
    severities.includes(String(value.severity)) &&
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
  item: OfflineReportQueueItem,
  token: string | null
): Promise<void> => {
  if (!apiBaseUrl) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  try {
    const { reporterNik: _reporterNik, ...publicReport } = item.payload;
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

export const subscribeToReportStream = (
  onReport: (report: ReportItem) => void,
  onError: (error: Error) => void,
  onStatusChange?: (status: ReportStreamStatus) => void
): (() => void) => {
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
