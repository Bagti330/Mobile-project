import type { ReportItem } from '@/types/report';
import type { OfflineReportQueueItem } from '@/services/offlineQueueStorage';
import type { ReportStreamStatus } from '@/services/reportSync';

type ReportSyncModule = typeof import('@/services/reportSync');

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readonly url: string;
  readyState: number = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  close = jest.fn(() => {
    this.readyState = MockWebSocket.CLOSED;
  });

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  triggerOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  triggerMessage(data: string): void {
    this.onmessage?.({ data });
  }

  triggerError(): void {
    this.onerror?.();
  }

  triggerClose(): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }
}

const VALID_REPORT: ReportItem = {
  id: 'ws-report-1',
  title: 'Pohon Tumbang di Jl. Ijen',
  category: 'Bencana Alam',
  severity: 'Tinggi',
  description: 'Menutup sebagian badan jalan.',
  timestamp: 'Baru saja',
  reporterNik: '3573011234567890',
  coordinate: {
    latitude: -7.9771,
    longitude: 112.6252,
  },
};

const QUEUE_ITEM: OfflineReportQueueItem = {
  id: VALID_REPORT.id,
  payload: VALID_REPORT,
  createdAt: '2026-12-24T04:00:00.000Z',
  retryCount: 0,
};

const loadReportSyncModule = (env: {
  apiUrl?: string;
  wsUrl?: string;
}): ReportSyncModule => {
  jest.resetModules();

  if (env.apiUrl === undefined) {
    delete process.env.EXPO_PUBLIC_API_URL;
  } else {
    process.env.EXPO_PUBLIC_API_URL = env.apiUrl;
  }

  if (env.wsUrl === undefined) {
    delete process.env.EXPO_PUBLIC_REPORTS_WS_URL;
  } else {
    process.env.EXPO_PUBLIC_REPORTS_WS_URL = env.wsUrl;
  }

  return require('@/services/reportSync') as ReportSyncModule;
};

describe('reportSync', () => {
  const originalWebSocket = globalThis.WebSocket;
  const originalFetch = globalThis.fetch;
  const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;
  const originalWsUrl = process.env.EXPO_PUBLIC_REPORTS_WS_URL;
  let consoleInfoSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    MockWebSocket.instances = [];
    Object.defineProperty(globalThis, 'WebSocket', {
      value: MockWebSocket,
      configurable: true,
      writable: true,
    });
    consoleInfoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    Object.defineProperty(globalThis, 'WebSocket', {
      value: originalWebSocket,
      configurable: true,
      writable: true,
    });
    globalThis.fetch = originalFetch;

    if (originalApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
    }

    if (originalWsUrl === undefined) {
      delete process.env.EXPO_PUBLIC_REPORTS_WS_URL;
    } else {
      process.env.EXPO_PUBLIC_REPORTS_WS_URL = originalWsUrl;
    }

    consoleInfoSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('receives valid report payloads and notifies status transitions', () => {
    const reportSync = loadReportSyncModule({
      wsUrl: 'wss://api.civicpulse.test/ws/reports',
    });

    const onReport = jest.fn();
    const onError = jest.fn();
    const statuses: ReportStreamStatus[] = [];

    const cleanup = reportSync.subscribeToReportStream(
      onReport,
      onError,
      (status) => statuses.push(status)
    );

    expect(MockWebSocket.instances).toHaveLength(1);
    const socket = MockWebSocket.instances[0];
    expect(statuses).toEqual(['connecting']);

    socket.triggerOpen();
    expect(statuses).toEqual(['connecting', 'connected']);

    socket.triggerMessage(
      JSON.stringify({
        type: 'report.created',
        report: VALID_REPORT,
      })
    );

    expect(onReport).toHaveBeenCalledWith(VALID_REPORT);
    expect(onError).not.toHaveBeenCalled();

    cleanup();
    expect(statuses[statuses.length - 1]).toBe('idle');
  });

  it('ignores corrupted or invalid WebSocket payloads and invokes onError safely', () => {
    const reportSync = loadReportSyncModule({
      wsUrl: 'wss://api.civicpulse.test/ws/reports',
    });

    const onReport = jest.fn();
    const onError = jest.fn();

    const cleanup = reportSync.subscribeToReportStream(onReport, onError);
    const socket = MockWebSocket.instances[0];
    socket.triggerOpen();

    socket.triggerMessage('{not-valid-json');
    socket.triggerMessage(JSON.stringify({ type: 'unknown.event', report: {} }));

    expect(onReport).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(2);

    cleanup();
  });

  it('provides idempotent cleanup that closes socket and cancels pending reconnect timers', () => {
    const reportSync = loadReportSyncModule({
      wsUrl: 'wss://api.civicpulse.test/ws/reports',
    });

    const onReport = jest.fn();
    const onError = jest.fn();
    const statuses: ReportStreamStatus[] = [];

    const cleanup = reportSync.subscribeToReportStream(
      onReport,
      onError,
      (status) => statuses.push(status)
    );
    const socket = MockWebSocket.instances[0];
    socket.triggerOpen();
    socket.triggerClose();

    expect(statuses).toContain('reconnecting');
    expect(jest.getTimerCount()).toBe(1);

    cleanup();
    cleanup();

    expect(jest.getTimerCount()).toBe(0);
    expect(socket.onopen).toBeNull();
    expect(socket.onmessage).toBeNull();
    expect(socket.onerror).toBeNull();
    expect(socket.onclose).toBeNull();
    expect(statuses.filter((status) => status === 'idle')).toHaveLength(1);

    jest.advanceTimersByTime(30000);
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('notifies idle without opening WebSocket when WS URL is not configured', () => {
    const reportSync = loadReportSyncModule({});
    const onStatusChange = jest.fn();

    const cleanup = reportSync.subscribeToReportStream(
      jest.fn(),
      jest.fn(),
      onStatusChange
    );

    expect(MockWebSocket.instances).toHaveLength(0);
    expect(onStatusChange).toHaveBeenCalledWith('idle');
    expect(() => cleanup()).not.toThrow();
  });

  it('syncs report to server with auth token and strips private reporterNik', async () => {
    const reportSync = loadReportSyncModule({
      apiUrl: 'https://api.civicpulse.test/',
    });

    const mockFetch = jest.fn(async () => ({
      ok: true,
      status: 201,
    })) as unknown as typeof fetch;
    globalThis.fetch = mockFetch;

    await reportSync.syncReportToServer(QUEUE_ITEM, 'secret-jwt-token');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = (mockFetch as jest.Mock).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(requestUrl).toBe('https://api.civicpulse.test/reports');
    expect(requestInit.method).toBe('POST');
    expect(requestInit.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-jwt-token',
    });

    const parsedBody = JSON.parse(String(requestInit.body)) as Record<string, unknown>;
    expect(parsedBody.id).toBe(VALID_REPORT.id);
    expect(parsedBody.reporterNik).toBeUndefined();
  });

  it('throws explicit errors when API URL is missing, HTTP response fails, or fetch rejects', async () => {
    const unconfiguredSync = loadReportSyncModule({});
    await expect(
      unconfiguredSync.syncReportToServer(QUEUE_ITEM, null)
    ).rejects.toThrow('EXPO_PUBLIC_API_URL belum dikonfigurasi.');

    const configuredSync = loadReportSyncModule({
      apiUrl: 'https://api.civicpulse.test',
    });

    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 503,
    })) as unknown as typeof fetch;

    await expect(
      configuredSync.syncReportToServer(QUEUE_ITEM, null)
    ).rejects.toThrow('Server menolak laporan (HTTP 503).');

    globalThis.fetch = jest.fn(async () => {
      throw new Error('Koneksi terputus');
    }) as unknown as typeof fetch;

    await expect(
      configuredSync.syncReportToServer(QUEUE_ITEM, null)
    ).rejects.toThrow('Koneksi terputus');
  });
});
