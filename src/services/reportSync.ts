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

export const syncReportToServer = async (
  item: OfflineReportQueueItem,
  token: string | null
): Promise<void> => {
  if (!apiBaseUrl) {
    throw new Error('EXPO_PUBLIC_API_URL belum dikonfigurasi.');
  }

  const { reporterNik: _reporterNik, ...publicReport } = item.payload;
  const response = await fetch(`${apiBaseUrl}/reports`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(publicReport),
  });

  if (!response.ok) {
    throw new Error(`Server menolak laporan (HTTP ${response.status}).`);
  }
};

export const subscribeToReportStream = (
  onReport: (report: ReportItem) => void,
  onError: (error: Error) => void,
  onStatusChange?: (status: ReportStreamStatus) => void
): (() => void) => {
  if (!reportsWebSocketUrl) {
    onStatusChange?.('idle');
    console.info(
      'Stream laporan real-time nonaktif. Atur EXPO_PUBLIC_REPORTS_WS_URL untuk mengaktifkannya.'
    );
    return () => {};
  }

  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let reconnectAttempt = 0;
  let isClosed = false;

  const connect = () => {
    if (isClosed) {
      return;
    }

    onStatusChange?.(reconnectAttempt === 0 ? 'connecting' : 'reconnecting');

    try {
      socket = new WebSocket(reportsWebSocketUrl);
    } catch (error) {
      onStatusChange?.('error');
      onError(
        error instanceof Error
          ? error
          : new Error('URL WebSocket laporan tidak valid.')
      );
      return;
    }

    socket.onopen = () => {
      reconnectAttempt = 0;
      onStatusChange?.('connected');
    };

    socket.onmessage = (event) => {
      try {
        const message: unknown = JSON.parse(String(event.data));
        if (
          !isRecord(message) ||
          message.type !== 'report.created' ||
          !isReportItem(message.report)
        ) {
          throw new Error('Pesan WebSocket laporan memiliki format yang tidak valid.');
        }
        onReport(message.report);
      } catch (error) {
        onError(
          error instanceof Error
            ? error
            : new Error('Gagal membaca pesan WebSocket laporan.')
        );
      }
    };

    socket.onerror = () => {
      onStatusChange?.('error');
      onError(new Error('Koneksi WebSocket laporan mengalami gangguan.'));
    };

    socket.onclose = () => {
      if (isClosed) {
        return;
      }
      const delay = Math.min(1000 * 2 ** reconnectAttempt, 30_000);
      reconnectAttempt += 1;
      onStatusChange?.('reconnecting');
      reconnectTimer = setTimeout(connect, delay);
    };
  };

  connect();

  return () => {
    isClosed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }
    socket?.close();
    onStatusChange?.('idle');
  };
};
