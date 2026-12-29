// Infinite-scroll pagination over a cached, paged API.
// Resets when `deps` change (search text, filters). Pull-to-refresh bypasses the cache.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CacheResult } from '../lib/cache';
import type { Page } from '../types/api';
import { toApiError } from '../api/client';

export interface PaginatedState<T> {
  items: T[];
  total: number;
  /** First page is loading (no items yet). */
  loading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: string | null;
  /** Showing saved data because the server could not be reached. */
  offline: boolean;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
}

export function usePaginated<T extends { id: string }>(
  fetchPage: (page: number, force: boolean) => Promise<CacheResult<Page<T>>>,
  deps: unknown[],
): PaginatedState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const run = useRef(0); // discards answers from a request that has been superseded
  const busy = useRef(false);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const load = useCallback(async (p: number, mode: 'first' | 'more' | 'refresh') => {
    const id = mode === 'more' ? run.current : ++run.current;
    if (mode === 'more') { if (busy.current) return; }
    busy.current = true;
    if (mode === 'first') { setLoading(true); setItems([]); setPage(0); }
    if (mode === 'more') setLoadingMore(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const res = await fetchRef.current(p, mode === 'refresh');
      if (id !== run.current) return;
      const pg = res.data;
      setItems(prev => {
        if (p === 1) return pg.data;
        const seen = new Set(prev.map(i => i.id));
        return [...prev, ...pg.data.filter(i => !seen.has(i.id))];
      });
      setPage(pg.page); setTotalPages(pg.totalPages); setTotal(pg.total);
      setOffline(res.stale); setError(null);
    } catch (e) {
      if (id !== run.current) return;
      setError(toApiError(e).message);
    } finally {
      if (id === run.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
      busy.current = false;
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(1, 'first'); }, deps);

  return {
    items, total, loading, loadingMore, refreshing, error, offline,
    hasMore: page > 0 && page < totalPages,
    loadMore: () => { if (page > 0 && page < totalPages && !busy.current) void load(page + 1, 'more'); },
    refresh: () => { void load(1, 'refresh'); },
  };
}
