import { CACHE_TTL } from '../config/defaults';
import type { ExchangeRateData, RateEntry, UserSettings } from '../types/models';
import { fetch60sJson } from './apiPool';
import { readCache, writeCache } from './cacheStore';
import { httpGetText } from './utoolsBridge';

interface RawRateResponse {
  base_code?: string;
  updated?: string;
  updated_at?: number;
  next_updated?: string;
  rates?: Array<{ currency?: string; rate?: number }>;
}

export async function fetchExchangeRates(
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>
): Promise<ExchangeRateData> {
  // 优先走 60s 实例池，全挂时直连其官方上游 open.er-api.com 兜底
  try {
    const { data, baseUrl } = await fetch60sJson<RawRateResponse>(
      '/v2/exchange-rate',
      settings,
      { query: { currency: 'CNY' }, maxAttempts: 3, timeoutMs: 6500 }
    );
    const rates: RateEntry[] = (data.rates ?? [])
      .filter(
        (item): item is { currency: string; rate: number } =>
          typeof item.currency === 'string' &&
          typeof item.rate === 'number' &&
          Number.isFinite(item.rate) &&
          item.rate > 0
      )
      .map((item) => ({ currency: item.currency.toUpperCase(), rate: item.rate }));

    if (rates.length === 0) {
      throw new Error('汇率列表为空');
    }

    const result: ExchangeRateData = {
      baseCode: (data.base_code || 'CNY').toUpperCase(),
      updated: data.updated || '',
      updatedAt: data.updated_at,
      nextUpdated: data.next_updated,
      rates,
      sourceUrl: baseUrl,
      fetchedAt: Date.now(),
    };
    writeCache('fx_cny', result, CACHE_TTL.fx);
    return result;
  } catch (poolError) {
    const res = await httpGetText('https://open.er-api.com/v6/latest/CNY', {
      timeoutMs: 7000,
    });
    if (!res.ok) {
      throw poolError instanceof Error ? poolError : new Error('汇率获取失败');
    }
    const json = JSON.parse(res.text) as {
      result?: string;
      base_code?: string;
      time_last_update_unix?: number;
      time_next_update_unix?: number;
      rates?: Record<string, number>;
    };
    if (!json.rates) {
      throw new Error('备用汇率源返回异常');
    }
    const rates = Object.entries(json.rates)
      .filter(([, value]) => typeof value === 'number' && value > 0)
      .map(([currency, rate]) => ({ currency: currency.toUpperCase(), rate }));

    const updatedAt =
      typeof json.time_last_update_unix === 'number'
        ? json.time_last_update_unix * 1000
        : undefined;
    const result: ExchangeRateData = {
      baseCode: (json.base_code || 'CNY').toUpperCase(),
      updated: updatedAt ? new Date(updatedAt).toLocaleString('zh-CN', { hour12: false }) : '',
      updatedAt,
      nextUpdated:
        typeof json.time_next_update_unix === 'number'
          ? new Date(json.time_next_update_unix * 1000).toLocaleString('zh-CN', { hour12: false })
          : undefined,
      rates,
      sourceUrl: 'https://open.er-api.com',
      fetchedAt: Date.now(),
    };
    writeCache('fx_cny', result, CACHE_TTL.fx);
    return result;
  }
}

export function buildRateMap(data: ExchangeRateData | null): Record<string, number> {
  const map: Record<string, number> = {};
  if (!data) return map;
  for (const item of data.rates) {
    map[item.currency] = item.rate;
  }
  if (!map[data.baseCode]) {
    map[data.baseCode] = 1;
  }
  return map;
}

export function convertCurrency(
  amount: number,
  from: string,
  to: string,
  rateMap: Record<string, number>
): number | null {
  if (!Number.isFinite(amount)) return null;
  const fromRate = rateMap[from.toUpperCase()];
  const toRate = rateMap[to.toUpperCase()];
  if (!fromRate || !toRate) return null;
  return (amount / fromRate) * toRate;
}

export function getCachedUsdToCny(): number | null {
  const cached = readCache<ExchangeRateData>('fx_cny');
  if (!cached) return null;
  const map = buildRateMap(cached.data);
  const cnyPerUsd = convertCurrency(1, 'USD', 'CNY', map);
  return cnyPerUsd && cnyPerUsd > 0 ? cnyPerUsd : null;
}
