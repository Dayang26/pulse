import { useCallback, useEffect, useRef, useState } from 'react';
import { isCacheFresh, readCache } from '../services/cacheStore';

interface SwrState<T> {
  data: T | null;
  savedAt: number | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: (force?: boolean) => Promise<void>;
}

/**
 * 轻量 SWR Hook：挂载时立即展示本地缓存，过期或手动触发时静默拉取新数据
 */
export function useSwrResource<T>(
  cacheKey: string | null,
  fetcher: () => Promise<T>,
  options?: { enabled?: boolean; autoRefreshMs?: number }
): SwrState<T> {
  const enabled = options?.enabled ?? true;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const activeKeyRef = useRef(cacheKey);
  activeKeyRef.current = cacheKey;

  const [data, setData] = useState<T | null>(() => {
    if (!cacheKey) return null;
    return readCache<T>(cacheKey)?.data ?? null;
  });
  const [savedAt, setSavedAt] = useState<number | null>(() => {
    if (!cacheKey) return null;
    return readCache<T>(cacheKey)?.savedAt ?? null;
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    async (force = false) => {
      if (!cacheKey || !enabled) return;
      const env = readCache<T>(cacheKey);
      if (env && !force && isCacheFresh(env)) {
        setData(env.data);
        setSavedAt(env.savedAt);
        setError(null);
        return;
      }

      if (env) {
        setData(env.data);
        setSavedAt(env.savedAt);
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const next = await fetcherRef.current();
        if (activeKeyRef.current !== cacheKey) return;
        const freshEnv = readCache<T>(cacheKey);
        setData(next);
        setSavedAt(freshEnv?.savedAt ?? Date.now());
      } catch (err) {
        if (activeKeyRef.current !== cacheKey) return;
        setError(err instanceof Error ? err.message : '数据加载失败');
      } finally {
        if (activeKeyRef.current === cacheKey) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [cacheKey, enabled]
  );

  useEffect(() => {
    if (!cacheKey || !enabled) return;
    const env = readCache<T>(cacheKey);
    if (env) {
      setData(env.data);
      setSavedAt(env.savedAt);
      setError(null);
    } else {
      setData(null);
      setSavedAt(null);
      setError(null);
    }
    void refresh(false);
  }, [cacheKey, enabled, refresh]);

  useEffect(() => {
    if (!cacheKey || !enabled || !options?.autoRefreshMs) return;
    const id = window.setInterval(() => {
      void refresh(true);
    }, options.autoRefreshMs);
    return () => window.clearInterval(id);
  }, [cacheKey, enabled, options?.autoRefreshMs, refresh]);

  return { data, savedAt, loading, refreshing, error, refresh };
}
