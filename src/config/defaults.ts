import type {
  HotPlatformId,
  HotPlatformMeta,
  StockSymbol,
  UserSettings,
} from '../types/models';

/**
 * 实测可用的 60s 公共实例池
 * 2026-12-25 复测：api.elysiayanyu.top 对知乎/小红书/豆瓣/贴吧/网易云均返回 200，置为首选；
 * 已剔除官方主域 60s.viki.moe（Cloudflare 质询）及失效域名 60s.7se.cn / 60s.mizhoubaobei.top
 */
export const PUBLIC_60S_INSTANCES: string[] = [
  'https://api.elysiayanyu.top',
  'https://60s.okbaike.com',
  'https://60s.superjeason.qzz.io',
  'https://60s.zellon.top',
  'https://60s.crystelf.top',
  'https://api.cczo.cc/60s',
];

export const PLATFORMS_SCHEMA_VERSION = 2;

/**
 * 所有热搜/热点榜单默认全部开启，并按平台整体流量与大众覆盖度从高到低排序；
 * 垂类与小众平台靠后，Hacker News 排在最后。
 */
export const HOT_PLATFORMS: HotPlatformMeta[] = [
  {
    id: 'baidu',
    name: '百度热搜',
    shortName: '百度',
    endpoint: '/v2/baidu/hot',
    defaultEnabled: true,
  },
  {
    id: 'weibo',
    name: '微博热搜',
    shortName: '微博',
    endpoint: '/v2/weibo',
    defaultEnabled: true,
  },
  {
    id: 'zhihu',
    name: '知乎热榜',
    shortName: '知乎',
    endpoint: '/v2/zhihu',
    defaultEnabled: true,
  },
  {
    id: 'toutiao',
    name: '今日头条',
    shortName: '头条',
    endpoint: '/v2/toutiao',
    defaultEnabled: true,
  },
  {
    id: 'douyin',
    name: '抖音热搜',
    shortName: '抖音',
    endpoint: '/v2/douyin',
    defaultEnabled: true,
  },
  {
    id: 'rednote',
    name: '小红书热点',
    shortName: '小红书',
    endpoint: '/v2/rednote',
    defaultEnabled: true,
  },
  {
    id: 'bili',
    name: 'B站热搜',
    shortName: 'B站',
    endpoint: '/v2/bili',
    defaultEnabled: true,
  },
  {
    id: 'tieba',
    name: '百度贴吧话题榜',
    shortName: '贴吧',
    endpoint: '/v2/baidu/tieba',
    defaultEnabled: true,
  },
  {
    id: 'quark',
    name: '夸克热点',
    shortName: '夸克',
    endpoint: '/v2/quark',
    defaultEnabled: true,
  },
  {
    id: 'ncm',
    name: '网易云热歌榜',
    shortName: '网易云',
    endpoint: '/v2/ncm-rank/3778678',
    defaultEnabled: true,
  },
  {
    id: 'maoyan-realtime',
    name: '猫眼电影实时票房',
    shortName: '实时票房',
    endpoint: '/v2/maoyan/realtime/movie',
    defaultEnabled: true,
    note: '上游偶发异常',
  },
  {
    id: 'maoyan-all',
    name: '猫眼全球票房总榜',
    shortName: '全球票房',
    endpoint: '/v2/maoyan/all/movie',
    defaultEnabled: true,
    note: '上游偶发异常',
  },
  {
    id: 'douban-movie',
    name: '豆瓣全球口碑电影榜',
    shortName: '豆瓣电影',
    endpoint: '/v2/douban/weekly/movie',
    defaultEnabled: true,
  },
  {
    id: 'douban-tv',
    name: '豆瓣华语口碑剧集榜',
    shortName: '豆瓣剧集',
    endpoint: '/v2/douban/weekly/tv_chinese',
    defaultEnabled: true,
  },
  {
    id: 'dongchedi',
    name: '懂车帝热搜',
    shortName: '懂车帝',
    endpoint: '/v2/dongchedi',
    defaultEnabled: true,
    note: '上游偶发异常',
  },
  {
    id: 'itnews',
    name: 'IT之家',
    shortName: 'IT之家',
    endpoint: '/v2/it-news/rank',
    defaultEnabled: true,
  },
  {
    id: 'hackernews',
    name: 'Hacker News',
    shortName: 'HN',
    endpoint: '/v2/hacker-news/top',
    defaultEnabled: true,
  },
];

export const HOT_PLATFORM_MAP: Record<HotPlatformId, HotPlatformMeta> =
  HOT_PLATFORMS.reduce(
    (acc, meta) => {
      acc[meta.id] = meta;
      return acc;
    },
    {} as Record<HotPlatformId, HotPlatformMeta>
  );

export const DEFAULT_INDICES: StockSymbol[] = [
  {
    secid: '1.000001',
    tencentCode: 'sh000001',
    code: '000001',
    name: '上证指数',
    region: 'A',
    isIndex: true,
  },
  {
    secid: '0.399001',
    tencentCode: 'sz399001',
    code: '399001',
    name: '深证成指',
    region: 'A',
    isIndex: true,
  },
  {
    secid: '0.399006',
    tencentCode: 'sz399006',
    code: '399006',
    name: '创业板指',
    region: 'A',
    isIndex: true,
  },
  {
    secid: '100.HSI',
    tencentCode: 'hkHSI',
    code: 'HSI',
    name: '恒生指数',
    region: 'HK',
    isIndex: true,
  },
  {
    secid: '100.NDX',
    tencentCode: 'usIXIC',
    code: 'IXIC',
    name: '纳斯达克',
    region: 'US',
    isIndex: true,
  },
  {
    secid: '100.SPX',
    tencentCode: 'usINX',
    code: 'SPX',
    name: '标普500',
    region: 'US',
    isIndex: true,
  },
];

export const DEFAULT_WATCHLIST: StockSymbol[] = [
  {
    secid: '1.600519',
    tencentCode: 'sh600519',
    code: '600519',
    name: '贵州茅台',
    region: 'A',
  },
  {
    secid: '116.00700',
    tencentCode: 'hk00700',
    code: '00700',
    name: '腾讯控股',
    region: 'HK',
  },
  {
    secid: '105.AAPL',
    tencentCode: 'usAAPL',
    code: 'AAPL',
    name: '苹果',
    region: 'US',
  },
  {
    secid: '105.NVDA',
    tencentCode: 'usNVDA',
    code: 'NVDA',
    name: '英伟达',
    region: 'US',
  },
];

export const DEFAULT_PINNED_CRYPTOS = ['bitcoin', 'ethereum', 'solana'];

export const CURRENCY_NAMES: Record<string, string> = {
  CNY: '人民币',
  USD: '美元',
  EUR: '欧元',
  JPY: '日元',
  HKD: '港币',
  GBP: '英镑',
  KRW: '韩元',
  SGD: '新加坡元',
  AUD: '澳元',
  CAD: '加元',
  CHF: '瑞士法郎',
  TWD: '新台币',
  MOP: '澳门元',
  THB: '泰铢',
  MYR: '林吉特',
  VND: '越南盾',
  NZD: '新西兰元',
  RUB: '卢布',
  INR: '印度卢比',
  BRL: '巴西雷亚尔',
};

export const CACHE_TTL = {
  hot: 5 * 60 * 1000,
  gold: 10 * 60 * 1000,
  fx: 12 * 60 * 60 * 1000,
  stocks: 30 * 1000,
  crypto: 60 * 1000,
  translateLangs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const COMMON_TRANSLATE_LANG_CODES = [
  'zh-CHS',
  'en',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
  'ru',
] as const;

export const FALLBACK_TRANSLATE_LANGS = [
  { code: 'zh-CHS', label: '中文(简体)', alphabet: 'Z' },
  { code: 'en', label: '英文', alphabet: 'Y' },
  { code: 'ja', label: '日文', alphabet: 'R' },
  { code: 'ko', label: '韩文', alphabet: 'H' },
  { code: 'fr', label: '法文', alphabet: 'F' },
  { code: 'de', label: '德文', alphabet: 'D' },
  { code: 'es', label: '西班牙文', alphabet: 'X' },
  { code: 'ru', label: '俄文', alphabet: 'E' },
];

export const DEFAULT_SETTINGS: UserSettings = {
  customApiBaseUrl: '',
  preferredApiBaseUrl: PUBLIC_60S_INSTANCES[0],
  platformsSchemaVersion: PLATFORMS_SCHEMA_VERSION,
  enabledPlatforms: HOT_PLATFORMS.filter((p) => p.defaultEnabled).map(
    (p) => p.id
  ),
  watchlist: DEFAULT_WATCHLIST,
  pinnedCryptoIds: DEFAULT_PINNED_CRYPTOS,
  pinnedGoldBrands: ['水贝黄金', '周大福', '老凤祥', '投资金条'],
  favoriteCurrencies: ['CNY', 'USD', 'HKD', 'EUR', 'JPY', 'GBP', 'SGD', 'KRW'],
  fxBaseAmount: '100',
  fxFrom: 'USD',
  fxTo: 'CNY',
  translateFrom: 'auto',
  translateTo: 'auto',
  colorScheme: 'cn',
  themeMode: 'system',
  darkStartHour: 19,
  darkEndHour: 7,
};
