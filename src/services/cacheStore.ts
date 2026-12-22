import type { CacheEnvelope } from '../types/models';

const LOCAL_PREFIX = 'pulse_cache_';
const memoryCache = new Map<string, CacheEnvelope<unknown>>();

export function readCache<T>(key: string): CacheEnvelope<T> | null {
  const mem = memoryCache.get(key);
  if (mem) {
    return mem as CacheEnvelope<T>;
  }
  try {
    let raw: unknown = null;
    if (window.services) {
      raw = window.services.cacheRead(key);
    } else {
      const text = window.localStorage.getItem(`${LOCAL_PREFIX}${key}`);
      raw = text ? JSON.parse(text) : null;
    }
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    const env = raw as CacheEnvelope<T>;
    if (typeof env.savedAt !== 'number' || typeof env.ttlMs !== 'number') {
      return null;
    }
    memoryCache.set(key, env);
    return env;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T, ttlMs: number): CacheEnvelope<T> {
  const envelope: CacheEnvelope<T> = {
    data,
    savedAt: Date.now(),
    ttlMs,
  };
  memoryCache.set(key, envelope);
  try {
    if (window.services) {
      window.services.cacheWrite(key, envelope);
    } else {
      window.localStorage.setItem(`${LOCAL_PREFIX}${key}`, JSON.stringify(envelope));
    }
  } catch {
    // 忽略缓存写入失败，保留内存缓存
  }
  return envelope;
}

export function isCacheFresh(envelope: CacheEnvelope<unknown> | null): boolean {
  if (!envelope) return false;
  return Date.now() - envelope.savedAt < envelope.ttlMs;
}

export function clearAllCache(): void {
  memoryCache.clear();
  try {
    if (window.services) {
      window.services.cacheClear();
    } else {
      const toDelete: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(LOCAL_PREFIX)) {
          toDelete.push(k);
        }
      }
      toDelete.forEach((k) => window.localStorage.removeItem(k));
    }
  } catch {
    // 忽略清理错误
  }
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 15) return '刚刚';
  if (diffSec < 60) return `${diffSec}秒前`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}小时前`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}天前`;
}
