import { create } from 'zustand';
import type { ReportItem } from '../types/report';
import { DUMMY_REPORTS } from '../data/dummyReports';

export interface ReportState {
  reports: ReportItem[];
  selectedReport: ReportItem | null;
  lastError: string | null;
  addReport: (report: ReportItem) => void;
  setSelectedReport: (report: ReportItem | null) => void;
  clearError: () => void;
}

const extractReportErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const cloneReport = (report: ReportItem): ReportItem => ({
  ...report,
  coordinate: {
    latitude: report.coordinate.latitude,
    longitude: report.coordinate.longitude,
  },
});

const INITIAL_REPORTS: ReportItem[] = DUMMY_REPORTS.map(cloneReport);

export const useReportStore = create<ReportState>((set) => ({
  reports: INITIAL_REPORTS,
  selectedReport: null,
  lastError: null,

  clearError: () => {
    set({ lastError: null });
  },

  addReport: (newReport: ReportItem) => {
    try {
      if (
        !newReport.id.trim() ||
        !newReport.title.trim() ||
        !Number.isFinite(newReport.coordinate.latitude) ||
        !Number.isFinite(newReport.coordinate.longitude)
      ) {
        throw new Error('Data laporan tidak valid untuk disimpan.');
      }

      const cloned = cloneReport(newReport);

      set((state) => ({
        reports: [
          cloned,
          ...state.reports.filter((report) => report.id !== cloned.id),
        ],
        lastError: null,
      }));
    } catch (error: unknown) {
      const message = extractReportErrorMessage(
        error,
        'Gagal menambahkan laporan ke daftar.'
      );
      console.error('Gagal menambah laporan ke store:', message);
      set({ lastError: message });
    }
  },

  setSelectedReport: (report: ReportItem | null) => {
    set({
      selectedReport: report ? cloneReport(report) : null,
    });
  },
}));
