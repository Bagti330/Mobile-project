import { useEffect, useRef, useState } from 'react';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  of,
  Subject,
  switchMap,
} from 'rxjs';
import type { ReportItem } from '../types/report';

interface SearchRequest {
  query: string;
  reports: ReportItem[];
}

interface SearchEmission {
  query: string;
  items: ReportItem[];
  error: string | null;
}

export interface UseReportSearchResult {
  results: ReportItem[];
  isSearching: boolean;
  searchError: string | null;
}

const extractSearchErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Terjadi kesalahan saat menyaring laporan.';
};

const filterReports = (query: string, reports: ReportItem[]): ReportItem[] => {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) {
    return reports;
  }

  return reports.filter((report) =>
    [report.title, report.category, report.severity, report.description]
      .join(' ')
      .toLocaleLowerCase()
      .includes(normalizedQuery)
  );
};

export const useReportSearch = (
  reports: ReportItem[],
  query: string
): UseReportSearchResult => {
  const subjectRef = useRef<Subject<SearchRequest> | null>(null);
  const [results, setResults] = useState<ReportItem[]>(reports);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const lastCommittedQueryRef = useRef<string>(query);
  const latestPayloadRef = useRef<SearchRequest>({ query, reports });

  latestPayloadRef.current = { query, reports };

  useEffect(() => {
    let isMounted = true;
    const subject = new Subject<SearchRequest>();
    subjectRef.current = subject;

    const subscription = subject
      .pipe(
        debounceTime(250),
        distinctUntilChanged(
          (previous, current) =>
            previous.query === current.query && previous.reports === current.reports
        ),
        switchMap(({ query: nextQuery, reports: nextReports }) =>
          of({ nextQuery, nextReports }).pipe(
            switchMap(({ nextQuery: activeQuery, nextReports: activeReports }) => {
              const items = filterReports(activeQuery, activeReports);
              return of<SearchEmission>({
                query: activeQuery,
                items,
                error: null,
              });
            }),
            catchError((error: unknown) => {
              const message = extractSearchErrorMessage(error);
              console.error('Kesalahan stream pencarian laporan:', message);
              return of<SearchEmission>({
                query: nextQuery,
                items: nextReports,
                error: message,
              });
            })
          )
        )
      )
      .subscribe({
        next: ({ query: resolvedQuery, items, error }) => {
          if (!isMounted) {
            return;
          }
          lastCommittedQueryRef.current = resolvedQuery;
          setResults(items);
          setSearchError(error);
          setIsSearching(false);
        },
        error: (error: unknown) => {
          if (!isMounted) {
            return;
          }
          const message = extractSearchErrorMessage(error);
          console.error('Stream pencarian berhenti karena error:', message);
          setSearchError(message);
          setIsSearching(false);
        },
      });

    subject.next(latestPayloadRef.current);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      subject.complete();
      if (subjectRef.current === subject) {
        subjectRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const activeSubject = subjectRef.current;
    if (!activeSubject) {
      return;
    }

    if (query !== lastCommittedQueryRef.current) {
      setIsSearching(true);
    }

    activeSubject.next({ query, reports });
  }, [query, reports]);

  return {
    results,
    isSearching,
    searchError,
  };
};
