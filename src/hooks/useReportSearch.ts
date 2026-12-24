import { useEffect, useRef, useState } from 'react';
import { debounceTime, distinctUntilChanged, of, Subject, switchMap } from 'rxjs';
import type { ReportItem } from '../types/report';

interface SearchRequest {
  query: string;
  reports: ReportItem[];
}

export interface UseReportSearchResult {
  results: ReportItem[];
  isSearching: boolean;
}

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
  const [requests] = useState(() => new Subject<SearchRequest>());
  const [results, setResults] = useState<ReportItem[]>(reports);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const lastCommittedQueryRef = useRef<string>(query);

  useEffect(() => {
    const subscription = requests
      .pipe(
        debounceTime(250),
        distinctUntilChanged(
          (previous, current) =>
            previous.query === current.query && previous.reports === current.reports
        ),
        switchMap(({ query: nextQuery, reports: nextReports }) =>
          of({
            query: nextQuery,
            items: filterReports(nextQuery, nextReports),
          })
        )
      )
      .subscribe(({ query: resolvedQuery, items }) => {
        lastCommittedQueryRef.current = resolvedQuery;
        setResults(items);
        setIsSearching(false);
      });

    return () => subscription.unsubscribe();
  }, [requests]);

  useEffect(() => {
    if (query !== lastCommittedQueryRef.current) {
      setIsSearching(true);
    }
    requests.next({ query, reports });
  }, [query, reports, requests]);

  return {
    results,
    isSearching,
  };
};
