import { DEFAULT_INDICES, HOT_PLATFORM_MAP } from '../config/defaults';
import type {
  CryptoItem,
  GoldData,
  HotPlatformPayload,
  QuoteItem,
  UserSettings,
} from '../types/models';
import type { MainPushAction, MainPushResult } from '../types/utools';
import { isCacheFresh, readCache } from './cacheStore';
import { fetchCryptoMarkets } from './cryptoAdapter';
import { fetchGoldData } from './goldAdapter';
import { fetchHotPlatform } from './hotAdapter';
import { fetchStockQuotes } from './stockAdapter';

const refreshingKeys = new Set<string>();

function triggerBackgroundRefresh(key: string, task: () => Promise<unknown>): void {
  if (refreshingKeys.has(key)) return;
  refreshingKeys.add(key);
  task()
    .catch(() => {
      // 后台静默刷新失败不打断搜索框展示
    })
    .finally(() => {
      refreshingKeys.delete(key);
    });
}

function fmtSignedPct(val: number): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

/**
 * 同步返回 mainPush 摘要（严格遵循 events.md：callback 必须同步返回 MainPushResult[]）
 */
export function buildMainPushResults(
  action: MainPushAction,
  settings: UserSettings
): MainPushResult[] {
  const icon = 'logo.png';

  if (action.code === 'pulse-hot') {
    const firstPlatform = settings.enabledPlatforms[0] ?? 'baidu';
    const meta = HOT_PLATFORM_MAP[firstPlatform];
    const cacheKey = `hot_${firstPlatform}`;
    const env = readCache<HotPlatformPayload>(cacheKey);
    if (!isCacheFresh(env)) {
      triggerBackgroundRefresh(cacheKey, () => fetchHotPlatform(firstPlatform, settings));
    }
    const items = env?.data?.items?.slice(0, 5) ?? [];
    if (items.length === 0) {
      return [
        {
          icon,
          text: `打开 Pulse 查看${meta.name}与多平台热搜`,
          title: '正在获取最新热搜缓存',
        },
      ];
    }
    return items.map((item) => ({
      icon,
      text: `${item.rank}. ${item.title}`,
      title: item.hotText ? `${meta.shortName} · ${item.hotText}` : meta.name,
    }));
  }

  if (action.code === 'pulse-gold') {
    const env = readCache<GoldData>('gold_price');
    if (!isCacheFresh(env)) {
      triggerBackgroundRefresh('gold_price', () => fetchGoldData(settings));
    }
    const data = env?.data;
    if (!data) {
      return [
        {
          icon,
          text: '打开 Pulse 获取今日金价与金店报价',
          title: '首次使用点击进入加载',
        },
      ];
    }
    const results: MainPushResult[] = [];
    const primaryMetal = data.metals.find((m) => m.name.includes('今日金价')) ?? data.metals[0];
    if (primaryMetal) {
      results.push({
        icon,
        text: `${primaryMetal.name} ${primaryMetal.todayPrice} ${primaryMetal.unit}`,
        title: `高 ${primaryMetal.highPrice} / 低 ${primaryMetal.lowPrice}`,
      });
    }
    const london = data.metals.find((m) => m.name.includes('伦敦金'));
    if (london) {
      results.push({
        icon,
        text: `伦敦金 ${london.todayPrice} ${london.unit}`,
        title: `高 ${london.highPrice} / 低 ${london.lowPrice}`,
      });
    }
    const pinnedStores = data.stores
      .filter((st) => settings.pinnedGoldBrands.includes(st.brand))
      .slice(0, 3);
    for (const st of pinnedStores) {
      results.push({
        icon,
        text: `${st.brand} ${st.formatted}`,
        title: `${st.product} · ${data.date}`,
      });
    }
    return results.length > 0
      ? results
      : [{ icon, text: '打开 Pulse 查看完整金价看板' }];
  }

  if (action.code === 'pulse-markets') {
    const stockEnv = readCache<QuoteItem[]>('stock_quotes');
    if (!isCacheFresh(stockEnv)) {
      triggerBackgroundRefresh('stock_quotes', () =>
        fetchStockQuotes([...DEFAULT_INDICES, ...settings.watchlist])
      );
    }
    const cryptoEnv = readCache<CryptoItem[]>('crypto_markets');
    if (!isCacheFresh(cryptoEnv)) {
      triggerBackgroundRefresh('crypto_markets', () => fetchCryptoMarkets());
    }

    const results: MainPushResult[] = [];
    const topStocks = (stockEnv?.data ?? []).filter((q) =>
      ['000001', 'HSI', 'IXIC'].includes(q.code)
    );
    for (const q of topStocks) {
      results.push({
        icon,
        text: `${q.name} ${q.price.toFixed(2)} (${fmtSignedPct(q.changePct)})`,
        title: `${q.source} · 点击进入行情自选`,
      });
    }
    const btc = (cryptoEnv?.data ?? []).find((c) => c.id === 'bitcoin');
    if (btc) {
      results.push({
        icon,
        text: `BTC $${btc.priceUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })} (${fmtSignedPct(btc.change24hPct)})`,
        title: `${btc.source} · 点击进入加密货币`,
      });
    }
    return results.length > 0
      ? results
      : [{ icon, text: '打开 Pulse 查看 A股/港股/美股与加密行情' }];
  }

  return [];
}
