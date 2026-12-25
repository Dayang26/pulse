import {
  DEFAULT_SETTINGS,
  HOT_PLATFORM_MAP,
  PLATFORMS_SCHEMA_VERSION,
} from '../config/defaults';
import type {
  HotPlatformId,
  StockSymbol,
  ThemeMode,
  UserSettings,
} from '../types/models';
import { normalizeBaseUrl } from './utoolsBridge';

const VALID_THEME_MODES: ThemeMode[] = ['system', 'schedule', 'light', 'dark'];

function sanitizeHour(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 23) {
    return val;
  }
  return fallback;
}

const STORAGE_KEY = 'pulse/settings/v1';

function sanitizePlatforms(input: unknown): HotPlatformId[] {
  if (!Array.isArray(input)) return DEFAULT_SETTINGS.enabledPlatforms;
  const seen = new Set<HotPlatformId>();
  const result: HotPlatformId[] = [];
  for (const item of input) {
    if (typeof item === 'string' && item in HOT_PLATFORM_MAP) {
      const id = item as HotPlatformId;
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    }
  }
  return result.length > 0 ? result : DEFAULT_SETTINGS.enabledPlatforms;
}

function sanitizeWatchlist(input: unknown): StockSymbol[] {
  if (!Array.isArray(input)) return DEFAULT_SETTINGS.watchlist;
  const seen = new Set<string>();
  const result: StockSymbol[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<StockSymbol>;
    if (
      typeof obj.secid === 'string' &&
      typeof obj.tencentCode === 'string' &&
      typeof obj.code === 'string' &&
      typeof obj.name === 'string' &&
      (obj.region === 'A' || obj.region === 'HK' || obj.region === 'US')
    ) {
      if (!seen.has(obj.secid)) {
        seen.add(obj.secid);
        result.push({
          secid: obj.secid,
          tencentCode: obj.tencentCode,
          code: obj.code,
          name: obj.name,
          region: obj.region,
          isIndex: Boolean(obj.isIndex),
        });
      }
    }
  }
  return result;
}

function sanitizeStringList(input: unknown, fallback: string[]): string[] {
  if (!Array.isArray(input)) return fallback;
  const list = input.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
  return Array.from(new Set(list));
}

function normalizeSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Partial<UserSettings>;
  const customApiBaseUrl =
    typeof obj.customApiBaseUrl === 'string'
      ? normalizeBaseUrl(obj.customApiBaseUrl)
      : '';
  const preferredApiBaseUrl =
    typeof obj.preferredApiBaseUrl === 'string' && normalizeBaseUrl(obj.preferredApiBaseUrl)
      ? normalizeBaseUrl(obj.preferredApiBaseUrl)
      : DEFAULT_SETTINGS.preferredApiBaseUrl;

  const schemaVersion =
    typeof obj.platformsSchemaVersion === 'number' ? obj.platformsSchemaVersion : 0;
  // 升级到 v2 时一次性将旧版平台子集重置为“全开 + 按流量排序”默认列表，保留其他用户偏好
  const enabledPlatforms =
    schemaVersion < PLATFORMS_SCHEMA_VERSION
      ? [...DEFAULT_SETTINGS.enabledPlatforms]
      : sanitizePlatforms(obj.enabledPlatforms);
  const resolvedPreferred =
    schemaVersion < PLATFORMS_SCHEMA_VERSION && !customApiBaseUrl
      ? DEFAULT_SETTINGS.preferredApiBaseUrl
      : preferredApiBaseUrl;

  return {
    customApiBaseUrl,
    preferredApiBaseUrl: resolvedPreferred,
    platformsSchemaVersion: PLATFORMS_SCHEMA_VERSION,
    enabledPlatforms,
    watchlist: sanitizeWatchlist(obj.watchlist),
    pinnedCryptoIds: sanitizeStringList(
      obj.pinnedCryptoIds,
      DEFAULT_SETTINGS.pinnedCryptoIds
    ),
    pinnedGoldBrands: sanitizeStringList(
      obj.pinnedGoldBrands,
      DEFAULT_SETTINGS.pinnedGoldBrands
    ),
    favoriteCurrencies: sanitizeStringList(
      obj.favoriteCurrencies,
      DEFAULT_SETTINGS.favoriteCurrencies
    ),
    fxBaseAmount:
      typeof obj.fxBaseAmount === 'string' && obj.fxBaseAmount.trim()
        ? obj.fxBaseAmount
        : DEFAULT_SETTINGS.fxBaseAmount,
    fxFrom:
      typeof obj.fxFrom === 'string' && obj.fxFrom.length === 3
        ? obj.fxFrom.toUpperCase()
        : DEFAULT_SETTINGS.fxFrom,
    fxTo:
      typeof obj.fxTo === 'string' && obj.fxTo.length === 3
        ? obj.fxTo.toUpperCase()
        : DEFAULT_SETTINGS.fxTo,
    translateFrom:
      typeof obj.translateFrom === 'string' && obj.translateFrom.trim()
        ? obj.translateFrom.trim()
        : DEFAULT_SETTINGS.translateFrom,
    translateTo:
      typeof obj.translateTo === 'string' && obj.translateTo.trim()
        ? obj.translateTo.trim()
        : DEFAULT_SETTINGS.translateTo,
    colorScheme: obj.colorScheme === 'intl' ? 'intl' : 'cn',
    themeMode:
      typeof obj.themeMode === 'string' &&
      VALID_THEME_MODES.includes(obj.themeMode as ThemeMode)
        ? (obj.themeMode as ThemeMode)
        : DEFAULT_SETTINGS.themeMode,
    darkStartHour: sanitizeHour(obj.darkStartHour, DEFAULT_SETTINGS.darkStartHour),
    darkEndHour: sanitizeHour(obj.darkEndHour, DEFAULT_SETTINGS.darkEndHour),
  };
}

export function loadSettings(): UserSettings {
  try {
    if (window.utools) {
      return normalizeSettings(window.utools.dbStorage.getItem(STORAGE_KEY));
    }
    const text = window.localStorage.getItem(STORAGE_KEY);
    return normalizeSettings(text ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next: UserSettings): UserSettings {
  const clean = normalizeSettings(next);
  try {
    if (window.utools) {
      window.utools.dbStorage.setItem(STORAGE_KEY, clean);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // 忽略存储写入异常
  }
  return clean;
}
