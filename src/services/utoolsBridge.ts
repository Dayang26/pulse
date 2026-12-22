import type { HttpGetOptions, HttpGetResponse } from '../types/utools';

export const isUtoolsEnv = () => Boolean(window.utools);

export function openExternalUrl(url: string): void {
  if (!url || !/^https?:\/\//i.test(url)) return;
  if (window.utools) {
    window.utools.shellOpenExternal(url).catch(() => {
      // 忽略系统打开失败异常
    });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function copyPlainText(text: string): boolean {
  if (!text) return false;
  if (window.utools) {
    return window.utools.copyText(text);
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {
      // 非 uTools 预览降级静默失败
    });
    return true;
  }
  return false;
}

export function showToastNotification(body: string, featureCode?: string): void {
  if (window.utools) {
    window.utools.showNotification(body, featureCode);
  }
}

export function isValidAllowedUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:') return true;
    return (
      u.protocol === 'http:' &&
      (u.hostname === 'localhost' ||
        u.hostname === '127.0.0.1' ||
        u.hostname === '::1')
    );
  } catch {
    return false;
  }
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return isValidAllowedUrl(trimmed) ? trimmed : '';
}

export async function httpGetText(
  url: string,
  options?: HttpGetOptions
): Promise<HttpGetResponse> {
  if (window.services) {
    return window.services.httpGetText(url, options);
  }

  // 非 uTools 浏览器预览环境降级使用 fetch
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? 8000
  );
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: options?.accept ? { Accept: options.accept } : undefined,
    });
    const buffer = await res.arrayBuffer();
    const decoder = new TextDecoder(options?.encoding === 'gbk' ? 'gbk' : 'utf-8');
    const text = decoder.decode(buffer);
    return {
      ok: res.ok,
      status: res.status,
      text,
      url,
      elapsedMs: Date.now() - startedAt,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      text: '',
      url,
      elapsedMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : '网络请求失败',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
