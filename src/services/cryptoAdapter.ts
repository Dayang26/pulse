import { CACHE_TTL } from '../config/defaults';
import type { CryptoItem } from '../types/models';
import { writeCache } from './cacheStore';
import { getCachedUsdToCny } from './fxAdapter';
import { httpGetText } from './utoolsBridge';

interface CoinGeckoMarketRow {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  market_cap?: number;
  market_cap_rank?: number;
  total_volume?: number;
  price_change_percentage_24h?: number | null;
}

const OKX_FALLBACK_MAP: Array<{ id: string; symbol: string; name: string; instId: string }> = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', instId: 'BTC-USDT' },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', instId: 'ETH-USDT' },
  { id: 'solana', symbol: 'SOL', name: 'Solana', instId: 'SOL-USDT' },
  { id: 'ripple', symbol: 'XRP', name: 'XRP', instId: 'XRP-USDT' },
  { id: 'dogecoin', symbol: 'DOGE', name: 'Dogecoin', instId: 'DOGE-USDT' },
  { id: 'cardano', symbol: 'ADA', name: 'Cardano', instId: 'ADA-USDT' },
  { id: 'chainlink', symbol: 'LINK', name: 'Chainlink', instId: 'LINK-USDT' },
  { id: 'sui', symbol: 'SUI', name: 'Sui', instId: 'SUI-USDT' },
  { id: 'tron', symbol: 'TRX', name: 'TRON', instId: 'TRX-USDT' },
  { id: 'litecoin', symbol: 'LTC', name: 'Litecoin', instId: 'LTC-USDT' },
];

async function fetchFromCoinGecko(usdToCny: number | null): Promise<CryptoItem[]> {
  const url =
    'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=15&page=1&sparkline=false&price_change_percentage=24h';
  const res = await httpGetText(url, { timeoutMs: 7000 });
  if (!res.ok) {
    throw new Error(res.error || `CoinGecko HTTP ${res.status}`);
  }
  const rows = JSON.parse(res.text) as CoinGeckoMarketRow[];
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('CoinGecko 返回为空');
  }
  const now = Date.now();
  return rows.map((r) => ({
    id: r.id,
    symbol: r.symbol.toUpperCase(),
    name: r.name,
    rank: r.market_cap_rank,
    priceUsd: r.current_price,
    priceCny: usdToCny ? r.current_price * usdToCny : undefined,
    change24hPct:
      typeof r.price_change_percentage_24h === 'number' &&
      Number.isFinite(r.price_change_percentage_24h)
        ? r.price_change_percentage_24h
        : 0,
    marketCapUsd: r.market_cap,
    volume24hUsd: r.total_volume,
    source: 'CoinGecko',
    updatedAt: now,
  }));
}

async function fetchFromOkx(usdToCny: number | null): Promise<CryptoItem[]> {
  const now = Date.now();
  const tasks = OKX_FALLBACK_MAP.map(async (meta, idx): Promise<CryptoItem | null> => {
    const res = await httpGetText(
      `https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(meta.instId)}`,
      { timeoutMs: 6000 }
    );
    if (!res.ok) return null;
    try {
      const json = JSON.parse(res.text) as {
        code?: string;
        data?: Array<{ last?: string; open24h?: string; volCcy24h?: string }>;
      };
      const row = json.data?.[0];
      if (!row || !row.last) return null;
      const last = Number(row.last);
      const open24h = Number(row.open24h);
      const changePct =
        Number.isFinite(open24h) && open24h > 0 ? ((last - open24h) / open24h) * 100 : 0;
      return {
        id: meta.id,
        symbol: meta.symbol,
        name: meta.name,
        rank: idx + 1,
        priceUsd: last,
        priceCny: usdToCny ? last * usdToCny : undefined,
        change24hPct: changePct,
        volume24hUsd: row.volCcy24h ? Number(row.volCcy24h) : undefined,
        source: 'OKX',
        updatedAt: now,
      };
    } catch {
      return null;
    }
  });

  const items = (await Promise.all(tasks)).filter((x): x is CryptoItem => x !== null);
  if (items.length === 0) {
    throw new Error('OKX 行情获取失败');
  }
  return items;
}

export async function fetchCryptoMarkets(): Promise<CryptoItem[]> {
  const usdToCny = getCachedUsdToCny();
  let items: CryptoItem[];
  try {
    items = await fetchFromCoinGecko(usdToCny);
  } catch {
    items = await fetchFromOkx(usdToCny);
  }
  writeCache('crypto_markets', items, CACHE_TTL.crypto);
  return items;
}
