import type { ReportItem } from '@/types/report';
import { DUMMY_REPORTS } from '@/data/dummyReports';
import { useReportStore } from '@/store/useReportStore';

const createValidReport = (id: string, title: string): ReportItem => ({
  id,
  title,
  category: 'Fasilitas Publik',
  severity: 'Sedang',
  description: 'Lampu penerangan jalan padam sejak malam.',
  timestamp: 'Baru saja',
  coordinate: {
    latitude: -7.9712,
    longitude: 112.6345,
  },
});

describe('useReportStore', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    useReportStore.setState({
      reports: DUMMY_REPORTS.map((item) => ({
        ...item,
        coordinate: { ...item.coordinate },
      })),
      selectedReport: null,
      lastError: null,
    });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('adds valid reports immutably and deduplicates by id', () => {
    const initialList = useReportStore.getState().reports;
    const draftReport = createValidReport('rep-100', 'Lampu Jalan Padam');

    useReportStore.getState().addReport(draftReport);
    draftReport.title = 'Mutasi Eksternal';
    draftReport.coordinate.latitude = 0;

    const afterAdd = useReportStore.getState();
    expect(afterAdd.reports).not.toBe(initialList);
    expect(afterAdd.reports[0].id).toBe('rep-100');
    expect(afterAdd.reports[0].title).toBe('Lampu Jalan Padam');
    expect(afterAdd.reports[0].coordinate.latitude).toBe(-7.9712);
    expect(afterAdd.lastError).toBeNull();

    useReportStore
      .getState()
      .addReport(createValidReport('rep-100', 'Lampu Jalan Sudah Diperbaiki'));

    const deduplicated = useReportStore.getState().reports.filter(
      (item) => item.id === 'rep-100'
    );
    expect(deduplicated).toHaveLength(1);
    expect(deduplicated[0].title).toBe('Lampu Jalan Sudah Diperbaiki');
  });

  it('rejects reports with invalid title or non-finite coordinates and sets lastError', () => {
    const beforeCount = useReportStore.getState().reports.length;

    useReportStore.getState().addReport({
      ...createValidReport('rep-invalid', ''),
      coordinate: { latitude: Number.NaN, longitude: 112.63 },
    });

    const state = useReportStore.getState();
    expect(state.reports).toHaveLength(beforeCount);
    expect(state.lastError).toBe('Data laporan tidak valid untuk disimpan.');

    state.clearError();
    expect(useReportStore.getState().lastError).toBeNull();
  });

  it('selects and clears selectedReport immutably', () => {
    const report = createValidReport('rep-select', 'Pohon Tumbang');

    useReportStore.getState().setSelectedReport(report);
    report.title = 'Diubah dari luar';

    expect(useReportStore.getState().selectedReport?.title).toBe('Pohon Tumbang');

    useReportStore.getState().setSelectedReport(null);
    expect(useReportStore.getState().selectedReport).toBeNull();
  });
});
