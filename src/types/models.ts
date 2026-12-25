export type TabId = 'hot' | 'markets' | 'fx' | 'translate';

export type HotPlatformId =
  | 'baidu'
  | 'weibo'
  | 'zhihu'
  | 'toutiao'
  | 'douyin'
  | 'rednote'
  | 'bili'
  | 'tieba'
  | 'quark'
  | 'ncm'
  | 'maoyan-realtime'
  | 'maoyan-all'
  | 'douban-movie'
  | 'douban-tv'
  | 'dongchedi'
  | 'itnews'
  | 'hackernews';

export interface HotPlatformMeta {
  id: HotPlatformId;
  name: string;
  shortName: string;
  endpoint: string;
  defaultEnabled: boolean;
  note?: string;
}

export interface HotItem {
  id: string;
  platform: HotPlatformId;
  rank: number;
  title: string;
  hotText?: string;
  tag?: string;
  url: string;
  summary?: string;
}

export interface HotPlatformPayload {
  platform: HotPlatformId;
  items: HotItem[];
  sourceUrl: string;
  fetchedAt: number;
}

export interface GoldMetal {
  name: string;
  sellPrice: string;
  todayPrice: string;
  highPrice: string;
  lowPrice: string;
  unit: string;
  updated?: string;
  updatedAt?: number;
}

export interface GoldStore {
  brand: string;
  product: string;
  price: string;
  unit: string;
  formatted: string;
  updated?: string;
}

export interface GoldBank {
  bank: string;
  product: string;
  price: string;
  unit: string;
  formatted: string;
  time?: string;
  updated?: string;
}

export interface GoldRecycle {
  type: string;
  price: string;
  unit: string;
  formatted: string;
  purity: string;
  updated?: string;
}

export interface GoldData {
  date: string;
  metals: GoldMetal[];
  stores: GoldStore[];
  banks: GoldBank[];
  recycle: GoldRecycle[];
  sourceUrl: string;
  fetchedAt: number;
}

export interface RateEntry {
  currency: string;
  rate: number;
}

export interface ExchangeRateData {
  baseCode: string;
  updated: string;
  updatedAt?: number;
  nextUpdated?: string;
  rates: RateEntry[];
  sourceUrl: string;
  fetchedAt: number;
}

export type MarketRegion = 'A' | 'HK' | 'US';

export interface StockSymbol {
  /** 东方财富 QuoteID 格式，例如 "1.000001"、"116.00700"、"105.AAPL" */
  secid: string;
  /** 腾讯行情代码，例如 "sh000001"、"hk00700"、"usAAPL" */
  tencentCode: string;
  code: string;
  name: string;
  region: MarketRegion;
  isIndex?: boolean;
}

export interface QuoteItem {
  secid: string;
  code: string;
  name: string;
  region: MarketRegion;
  isIndex: boolean;
  price: number;
  change: number;
  changePct: number;
  currency: string;
  source: string;
  updatedAt: number;
}

export interface StockSearchResult {
  secid: string;
  tencentCode: string;
  code: string;
  name: string;
  region: MarketRegion;
  marketLabel: string;
}

export interface CryptoItem {
  id: string;
  symbol: string;
  name: string;
  rank?: number;
  priceUsd: number;
  priceCny?: number;
  change24hPct: number;
  marketCapUsd?: number;
  volume24hUsd?: number;
  source: string;
  updatedAt: number;
}

export type ColorScheme = 'cn' | 'intl';

export type ThemeMode = 'system' | 'schedule' | 'light' | 'dark';

export interface ApiProbeResult {
  baseUrl: string;
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface CacheEnvelope<T> {
  data: T;
  savedAt: number;
  ttlMs: number;
}

export interface TranslateLang {
  code: string;
  label: string;
  alphabet: string;
}

export interface TranslateSide {
  text: string;
  type: string;
  typeDesc: string;
  pronounce?: string;
}

export interface TranslateResult {
  source: TranslateSide;
  target: TranslateSide;
  fetchedAt: number;
}

export interface TranslateHistoryItem {
  id: string;
  from: string;
  to: string;
  sourceText: string;
  sourceType: string;
  sourceTypeDesc: string;
  targetText: string;
  targetType: string;
  targetTypeDesc: string;
  createdAt: number;
}

export interface UserSettings {
  customApiBaseUrl: string;
  preferredApiBaseUrl: string;
  platformsSchemaVersion?: number;
  enabledPlatforms: HotPlatformId[];
  watchlist: StockSymbol[];
  pinnedCryptoIds: string[];
  pinnedGoldBrands: string[];
  favoriteCurrencies: string[];
  fxBaseAmount: string;
  fxFrom: string;
  fxTo: string;
  translateFrom: string;
  translateTo: string;
  colorScheme: ColorScheme;
  themeMode: ThemeMode;
  darkStartHour: number;
  darkEndHour: number;
}
