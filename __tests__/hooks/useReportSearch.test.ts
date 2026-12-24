import { act, renderHook } from '@testing-library/react-native';
import { Subject } from 'rxjs';
import { useReportSearch } from '@/hooks/useReportSearch';
import type { ReportItem } from '@/types/report';

const SAMPLE_REPORTS: ReportItem[] = [
  {
    id: '1',
    title: 'Banjir Luapan Sungai Brantas',
    category: 'Bencana Alam',
    severity: 'Tinggi',
    description: 'Air meluap hingga 50cm di permukiman Klojen.',
    timestamp: '10 Menit lalu',
    coordinate: { latitude: -7.96662, longitude: 112.63263 },
  },
  {
    id: '2',
    title: 'Jalan Ambles dan Berlubang',
    category: 'Infrastruktur Rusak',
    severity: 'Sedang',
    description: 'Jalan utama Lowokwaru berlubang cukup dalam.',
    timestamp: '1 Jam lalu',
    coordinate: { latitude: -7.955, longitude: 112.618 },
  },
  {
    id: '3',
    title: 'Lampu Taman Kota Padam',
    category: 'Fasilitas Publik',
    severity: 'Rendah',
    description: 'Penerangan area taman alun-alun mati total.',
    timestamp: '2 Jam lalu',
    coordinate: { latitude: -7.982, longitude: 112.631 },
  },
];

describe('useReportSearch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('returns all reports for an empty query after debounce resolves', async () => {
    const { result } = await renderHook(
      ({ reports, query }: { reports: ReportItem[]; query: string }) =>
        useReportSearch(reports, query),
      {
        initialProps: { reports: SAMPLE_REPORTS, query: '' },
      }
    );

    await act(async () => {
      jest.advanceTimersByTime(250);
    });

    expect(result.current.results).toHaveLength(3);
    expect(result.current.isSearching).toBe(false);
    expect(result.current.searchError).toBeNull();
  });

  it('debounces rapid query changes and exposes isSearching during pending window', async () => {
    const { result, rerender } = await renderHook(
      ({ reports, query }: { reports: ReportItem[]; query: string }) =>
        useReportSearch(reports, query),
      {
        initialProps: { reports: SAMPLE_REPORTS, query: '' },
      }
    );

    await act(async () => {
      jest.advanceTimersByTime(250);
    });

    await rerender({ reports: SAMPLE_REPORTS, query: 'ban' });
    expect(result.current.isSearching).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(120);
    });
    expect(result.current.isSearching).toBe(true);
    expect(result.current.results).toHaveLength(3);

    await rerender({ reports: SAMPLE_REPORTS, query: 'banjir' });

    await act(async () => {
      jest.advanceTimersByTime(249);
    });
    expect(result.current.isSearching).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.isSearching).toBe(false);
    expect(result.current.results).toHaveLength(1);
    expect(result.current.results[0].id).toBe('1');
  });

  it('filters by title, description, and category keywords and handles empty results', async () => {
    const { result, rerender } = await renderHook(
      ({ reports, query }: { reports: ReportItem[]; query: string }) =>
        useReportSearch(reports, query),
      {
        initialProps: { reports: SAMPLE_REPORTS, query: '  lowokwaru  ' },
      }
    );

    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(result.current.results).toHaveLength(1);
    expect(result.current.results[0].id).toBe('2');

    await rerender({ reports: SAMPLE_REPORTS, query: 'Fasilitas Publik' });
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(result.current.results).toHaveLength(1);
    expect(result.current.results[0].id).toBe('3');

    await rerender({ reports: SAMPLE_REPORTS, query: 'tidak-ditemukan-xyz' });
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('skips redundant work for identical consecutive queries and cleans up cleanly on unmount', async () => {
    const completeSpy = jest.spyOn(Subject.prototype, 'complete');
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { result, rerender, unmount } = await renderHook(
      ({ reports, query }: { reports: ReportItem[]; query: string }) =>
        useReportSearch(reports, query),
      {
        initialProps: { reports: SAMPLE_REPORTS, query: 'taman' },
      }
    );

    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    expect(result.current.results).toHaveLength(1);
    expect(result.current.results[0].id).toBe('3');
    expect(result.current.isSearching).toBe(false);

    await rerender({ reports: SAMPLE_REPORTS, query: 'taman' });
    expect(result.current.isSearching).toBe(false);

    await rerender({ reports: SAMPLE_REPORTS, query: 'ambles' });
    expect(result.current.isSearching).toBe(true);

    await unmount();

    await act(async () => {
      jest.advanceTimersByTime(500);
    });

    expect(completeSpy).toHaveBeenCalledTimes(1);
    expect(result.current.results[0].id).toBe('3');
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    completeSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });
});
