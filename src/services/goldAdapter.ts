import { CACHE_TTL } from '../config/defaults';
import type {
  GoldBank,
  GoldData,
  GoldMetal,
  GoldRecycle,
  GoldStore,
  UserSettings,
} from '../types/models';
import { fetch60sJson } from './apiPool';
import { writeCache } from './cacheStore';

interface RawGoldResponse {
  date?: string;
  metals?: Array<Record<string, unknown>>;
  stores?: Array<Record<string, unknown>>;
  banks?: Array<Record<string, unknown>>;
  recycle?: Array<Record<string, unknown>>;
}

function s(val: unknown): string {
  return typeof val === 'string' ? val.trim() : val !== undefined && val !== null ? String(val) : '';
}

function n(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

export async function fetchGoldData(
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>
): Promise<GoldData> {
  const { data, baseUrl } = await fetch60sJson<RawGoldResponse>(
    '/v2/gold-price',
    settings,
    { maxAttempts: 4, timeoutMs: 8000 }
  );

  const metals: GoldMetal[] = (data.metals ?? [])
    .map((m) => ({
      name: s(m.name),
      sellPrice: s(m.sell_price),
      todayPrice: s(m.today_price),
      highPrice: s(m.high_price),
      lowPrice: s(m.low_price),
      unit: s(m.unit) || '元/克',
      updated: s(m.updated) || undefined,
      updatedAt: n(m.updated_at),
    }))
    .filter((m) => m.name.length > 0);

  const stores: GoldStore[] = (data.stores ?? [])
    .map((st) => ({
      brand: s(st.brand),
      product: s(st.product),
      price: s(st.price),
      unit: s(st.unit) || '元/克',
      formatted: s(st.formatted) || `${s(st.price)}${s(st.unit) || '元/克'}`,
      updated: s(st.updated) || undefined,
    }))
    .filter((st) => st.brand.length > 0);

  const banks: GoldBank[] = (data.banks ?? [])
    .map((b) => ({
      bank: s(b.bank),
      product: s(b.product),
      price: s(b.price),
      unit: s(b.unit) || '元/克',
      formatted: s(b.formatted) || `${s(b.price)}${s(b.unit) || '元/克'}`,
      time: s(b.time) || undefined,
      updated: s(b.updated) || undefined,
    }))
    .filter((b) => b.bank.length > 0);

  const recycle: GoldRecycle[] = (data.recycle ?? [])
    .map((r) => ({
      type: s(r.type),
      price: s(r.price),
      unit: s(r.unit) || '元/克',
      formatted: s(r.formatted) || `${s(r.price)}${s(r.unit) || '元/克'}`,
      purity: s(r.purity),
      updated: s(r.updated) || undefined,
    }))
    .filter((r) => r.type.length > 0);

  if (metals.length === 0 && stores.length === 0 && banks.length === 0) {
    throw new Error('金价数据为空');
  }

  const result: GoldData = {
    date: s(data.date),
    metals,
    stores,
    banks,
    recycle,
    sourceUrl: baseUrl,
    fetchedAt: Date.now(),
  };

  writeCache('gold_price', result, CACHE_TTL.gold);
  return result;
}
