import type { ReportItem } from '@/types/report';
import type { OfflineReportQueueItem } from '@/services/offlineQueueStorage';
import type { ReportStreamStatus } from '@/services/reportSync';

type ReportSyncModule = typeof import('@/services/reportSync');

interface MockSupabaseChannel {
  on: jest.Mock;
  subscribe: jest.Mock;
}

interface MockSupabaseClient {
  from: jest.Mock;
  channel: jest.Mock;
  removeChannel: jest.Mock;
}

let mockActiveSupabaseClient: MockSupabaseClient | null = null;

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
  photoUri: 'file:///mock-docs/evidence/evidence_1.jpg',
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
  supabaseClient?: MockSupabaseClient | null;
}): ReportSyncModule => {
  jest.resetModules();
  mockActiveSupabaseClient = env.supabaseClient ?? null;

  jest.doMock('@/services/supabaseClient', () => ({
    getSupabaseClient: jest.fn(() => mockActiveSupabaseClient),
  }));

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
    mockActiveSupabaseClient = null;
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

  it('upserts report payload to Supabase without reporterNik field', async () => {
    const upsertMock = jest.fn<
      Promise<{ error: { message: string } | null }>,
      [Record<string, unknown>, Record<string, unknown>]
    >(async () => ({ error: null }));
    const fromMock = jest.fn(() => ({ upsert: upsertMock }));
    const supabaseMock: MockSupabaseClient = {
      from: fromMock,
      channel: jest.fn(),
      removeChannel: jest.fn(),
    };

    const reportSync = loadReportSyncModule({ supabaseClient: supabaseMock });
    await reportSync.syncReportToServer(QUEUE_ITEM, 'secret-jwt-token');

    expect(fromMock).toHaveBeenCalledWith('reports');
    expect(upsertMock).toHaveBeenCalledTimes(1);

    const [insertedRow, options] = upsertMock.mock.calls[0];
    expect(insertedRow).toEqual({
      id: VALID_REPORT.id,
      title: VALID_REPORT.title,
      category: VALID_REPORT.category,
      severity: VALID_REPORT.severity,
      description: VALID_REPORT.description,
      latitude: VALID_REPORT.coordinate.latitude,
      longitude: VALID_REPORT.coordinate.longitude,
      photo_uri: VALID_REPORT.photoUri,
      created_at: QUEUE_ITEM.createdAt,
    });
    expect('reporterNik' in insertedRow).toBe(false);
    expect('reporter_nik' in insertedRow).toBe(false);
    expect(options).toEqual({ onConflict: 'id' });
  });

  it('throws explicit error when Supabase upsert fails so offline queue retains report', async () => {
    const upsertMock = jest.fn(async () => ({
      error: { message: 'RLS policy violation' },
    }));
    const supabaseMock: MockSupabaseClient = {
      from: jest.fn(() => ({ upsert: upsertMock })),
      channel: jest.fn(),
      removeChannel: jest.fn(),
    };

    const reportSync = loadReportSyncModule({ supabaseClient: supabaseMock });

    await expect(
      reportSync.syncReportToServer(VALID_REPORT)
    ).rejects.toThrow('Supabase menolak penyimpanan laporan: RLS policy violation');
  });

  it('fetches and maps initial Supabase rows strictly to ReportItem list', async () => {
    const orderMock = jest.fn(async () => ({
      data: [
        {
          id: 'cloud-1',
          title: 'Banjir Kecamatan Klojen',
          category: 'Bencana Alam',
          severity: 'Tinggi',
          description: 'Air meluap ke jalan raya.',
          latitude: -7.9666,
          longitude: 112.6326,
          photo_uri: 'file:///evidence/photo-1.jpg',
          created_at: '2026-12-25T05:00:00.000Z',
        },
        {
          id: '',
          title: 'Baris tidak valid',
          category: 'Kategori Asing',
          severity: 'Tinggi',
          description: 'Akan disaring',
          latitude: null,
          longitude: 112.6,
          photo_uri: null,
          created_at: '2026-12-25T04:00:00.000Z',
        },
      ],
      error: null,
    }));
    const selectMock = jest.fn(() => ({ order: orderMock }));
    const fromMock = jest.fn(() => ({ select: selectMock }));
    const supabaseMock: MockSupabaseClient = {
      from: fromMock,
      channel: jest.fn(),
      removeChannel: jest.fn(),
    };

    const reportSync = loadReportSyncModule({ supabaseClient: supabaseMock });
    const reports = await reportSync.fetchInitialReports();

    expect(fromMock).toHaveBeenCalledWith('reports');
    expect(selectMock).toHaveBeenCalledWith('*');
    expect(orderMock).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      id: 'cloud-1',
      title: 'Banjir Kecamatan Klojen',
      category: 'Bencana Alam',
      severity: 'Tinggi',
      description: 'Air meluap ke jalan raya.',
      photoUri: 'file:///evidence/photo-1.jpg',
      coordinate: {
        latitude: -7.9666,
        longitude: 112.6326,
      },
    });
  });

  it('subscribes to Supabase realtime INSERT events and removes channel idempotently', () => {
    const handlers: {
      onInsert: ((payload: { new: unknown }) => void) | null;
      onSubscribe: ((status: string) => void) | null;
    } = {
      onInsert: null,
      onSubscribe: null,
    };

    const mockChannel: MockSupabaseChannel = {
      on: jest.fn(),
      subscribe: jest.fn(),
    };
    mockChannel.on.mockImplementation(
      (
        _eventType: string,
        _filter: Record<string, unknown>,
        callback: (payload: { new: unknown }) => void
      ) => {
        handlers.onInsert = callback;
        return mockChannel;
      }
    );
    mockChannel.subscribe.mockImplementation(
      (callback: (status: string) => void) => {
        handlers.onSubscribe = callback;
        return mockChannel;
      }
    );

    const removeChannelMock = jest.fn(async () => 'ok');
    const supabaseMock: MockSupabaseClient = {
      from: jest.fn(),
      channel: jest.fn(() => mockChannel),
      removeChannel: removeChannelMock,
    };

    const reportSync = loadReportSyncModule({ supabaseClient: supabaseMock });
    const onReport = jest.fn();
    const onError = jest.fn();
    const statuses: ReportStreamStatus[] = [];

    const cleanup = reportSync.subscribeToReportStream(
      onReport,
      onError,
      (status) => statuses.push(status)
    );

    expect(supabaseMock.channel).toHaveBeenCalledWith('public-reports-stream');
    expect(mockChannel.on).toHaveBeenCalledWith(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'reports',
      },
      expect.any(Function)
    );
    expect(statuses).toEqual(['connecting']);

    expect(handlers.onSubscribe).not.toBeNull();
    handlers.onSubscribe?.('SUBSCRIBED');
    expect(statuses).toEqual(['connecting', 'connected']);

    expect(handlers.onInsert).not.toBeNull();
    handlers.onInsert?.({
      new: {
        id: 'rt-99',
        title: 'Jembatan Retak',
        category: 'Infrastruktur Rusak',
        severity: 'Sedang',
        description: 'Retakan di sisi barat jembatan.',
        latitude: -7.981,
        longitude: 112.635,
        photo_uri: null,
        created_at: '2026-12-25T06:00:00.000Z',
      },
    });

    expect(onReport).toHaveBeenCalledTimes(1);
    expect(onReport.mock.calls[0][0]).toMatchObject({
      id: 'rt-99',
      title: 'Jembatan Retak',
      category: 'Infrastruktur Rusak',
      severity: 'Sedang',
      coordinate: {
        latitude: -7.981,
        longitude: 112.635,
      },
    });
    expect(onError).not.toHaveBeenCalled();

    cleanup();
    cleanup();

    expect(removeChannelMock).toHaveBeenCalledTimes(1);
    expect(removeChannelMock).toHaveBeenCalledWith(mockChannel);
    expect(statuses.filter((status) => status === 'idle')).toHaveLength(1);
  });

  it('recovers gracefully from transient Supabase CHANNEL_ERROR via backoff reconnect and clears timer on cleanup', () => {
    const subscribeHandlers: Array<(status: string) => void> = [];
    const createdChannels: MockSupabaseChannel[] = [];

    const createMockChannel = (): MockSupabaseChannel => {
      const channel: MockSupabaseChannel = {
        on: jest.fn(),
        subscribe: jest.fn(),
      };
      channel.on.mockImplementation(() => channel);
      channel.subscribe.mockImplementation((callback: (status: string) => void) => {
        subscribeHandlers.push(callback);
        return channel;
      });
      createdChannels.push(channel);
      return channel;
    };

    const removeChannelMock = jest.fn(async () => 'ok');
    const supabaseMock: MockSupabaseClient = {
      from: jest.fn(),
      channel: jest.fn(() => createMockChannel()),
      removeChannel: removeChannelMock,
    };

    const reportSync = loadReportSyncModule({ supabaseClient: supabaseMock });
    const onReport = jest.fn();
    const onError = jest.fn();
    const statuses: ReportStreamStatus[] = [];

    const cleanup = reportSync.subscribeToReportStream(
      onReport,
      onError,
      (status) => statuses.push(status)
    );

    expect(supabaseMock.channel).toHaveBeenCalledTimes(1);
    subscribeHandlers[0]('CHANNEL_ERROR');

    expect(onError).not.toHaveBeenCalled();
    expect(statuses).toContain('reconnecting');
    expect(removeChannelMock).toHaveBeenCalledWith(createdChannels[0]);
    expect(jest.getTimerCount()).toBe(1);

    jest.advanceTimersByTime(3000);
    expect(supabaseMock.channel).toHaveBeenCalledTimes(2);
    subscribeHandlers[1]('SUBSCRIBED');
    expect(statuses[statuses.length - 1]).toBe('connected');

    subscribeHandlers[1]('TIMED_OUT');
    expect(jest.getTimerCount()).toBe(1);

    cleanup();
    expect(jest.getTimerCount()).toBe(0);
    expect(statuses[statuses.length - 1]).toBe('idle');
  });

  it('receives valid WebSocket report payloads when Supabase is not configured', () => {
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

  it('provides idempotent WebSocket cleanup that cancels pending reconnect timers', () => {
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

  it('notifies idle without opening WebSocket when neither Supabase nor WS URL is configured', () => {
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

  it('syncs report to REST fallback with auth token and strips private reporterNik', async () => {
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

  it('throws explicit errors when REST API URL is missing, HTTP response fails, or fetch rejects', async () => {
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
