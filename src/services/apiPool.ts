import { PUBLIC_60S_INSTANCES } from '../config/defaults';
import type { ApiProbeResult, UserSettings } from '../types/models';
import { httpGetText, normalizeBaseUrl } from './utoolsBridge';

export interface ApiJsonSuccess<T> {
  data: T;
  baseUrl: string;
}

export function getCandidateBaseUrls(settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>): string[] {
  const candidates: string[] = [];
  const custom = normalizeBaseUrl(settings.customApiBaseUrl);
  const preferred = normalizeBaseUrl(settings.preferredApiBaseUrl);
  if (custom) candidates.push(custom);
  if (preferred) candidates.push(preferred);
  for (const url of PUBLIC_60S_INSTANCES) {
    candidates.push(url);
  }
  return Array.from(new Set(candidates));
}

export async function fetch60sJson<T>(
  endpointPath: string,
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>,
  options?: { maxAttempts?: number; timeoutMs?: number; query?: Record<string, string> }
): Promise<ApiJsonSuccess<T>> {
  const candidates = getCandidateBaseUrls(settings);
  const limit = Math.min(options?.maxAttempts ?? 3, candidates.length);
  const params = new URLSearchParams({ encoding: 'json', ...(options?.query ?? {}) });
  const errors: string[] = [];

  for (let i = 0; i < limit; i++) {
    const baseUrl = candidates[i];
    const fullUrl = `${baseUrl}${endpointPath}?${params.toString()}`;
    const res = await httpGetText(fullUrl, { timeoutMs: options?.timeoutMs ?? 6500 });
    if (!res.ok) {
      errors.push(`${baseUrl}: ${res.error || `HTTP ${res.status}`}`);
      continue;
    }
    try {
      const json = JSON.parse(res.text) as { code?: number; message?: string; data?: T };
      if (json && json.code === 200 && json.data !== undefined && json.data !== null) {
        return { data: json.data, baseUrl };
      }
      errors.push(`${baseUrl}: ${json?.message || `code=${String(json?.code)}`}`);
    } catch {
      errors.push(`${baseUrl}: 返回非 JSON 数据`);
    }
  }

  throw new Error(errors.length > 0 ? errors.join('；') : '所有 60s 实例均不可用');
}

export async function probeAllInstances(customApiBaseUrl: string): Promise<ApiProbeResult[]> {
  const custom = normalizeBaseUrl(customApiBaseUrl);
  const targets = Array.from(
    new Set(custom ? [custom, ...PUBLIC_60S_INSTANCES] : [...PUBLIC_60S_INSTANCES])
  );

  return Promise.all(
    targets.map(async (baseUrl): Promise<ApiProbeResult> => {
      const res = await httpGetText(`${baseUrl}/v2/exchange-rate?encoding=json`, {
        timeoutMs: 6500,
      });
      if (!res.ok) {
        return {
          baseUrl,
          ok: false,
          latencyMs: res.elapsedMs,
          error: res.error || `HTTP ${res.status}`,
        };
      }
      try {
        const json = JSON.parse(res.text) as { code?: number; message?: string };
        const ok = json?.code === 200;
        return {
          baseUrl,
          ok,
          latencyMs: res.elapsedMs,
          error: ok ? undefined : json?.message || `code=${String(json?.code)}`,
        };
      } catch {
        return {
          baseUrl,
          ok: false,
          latencyMs: res.elapsedMs,
          error: '返回格式异常',
        };
      }
    })
  );
}
