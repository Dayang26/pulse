import { CACHE_TTL } from '../config/defaults';
import type {
  MarketRegion,
  QuoteItem,
  StockSearchResult,
  StockSymbol,
} from '../types/models';
import { writeCache } from './cacheStore';
import { httpGetText } from './utoolsBridge';

function toNumber(val: unknown): number {
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) ? num : 0;
}

function currencyByRegion(region: MarketRegion): string {
  if (region === 'HK') return 'HKD';
  if (region === 'US') return 'USD';
  return 'CNY';
}

function quoteMapKey(sym: StockSymbol): string {
  return sym.secid;
}

async function fetchFromEastmoney(symbols: StockSymbol[]): Promise<QuoteItem[]> {
  const secids = symbols.map((s) => s.secid).join(',');
  const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&fields=f2,f3,f4,f12,f13,f14&secids=${encodeURIComponent(secids)}`;
  const res = await httpGetText(url, { timeoutMs: 6500 });
  if (!res.ok) {
    throw new Error(res.error || `东方财富 HTTP ${res.status}`);
  }
  const json = JSON.parse(res.text) as {
    data?: {
      diff?: Array<{
        f2?: number | string;
        f3?: number | string;
        f4?: number | string;
        f12?: string;
        f13?: number | string;
        f14?: string;
      }>;
    };
  };
  const diff = json.data?.diff ?? [];
  if (diff.length === 0) {
    throw new Error('东方财富返回行情为空');
  }

  const bySecid = new Map<string, StockSymbol>();
  for (const sym of symbols) {
    bySecid.set(quoteMapKey(sym), sym);
  }

  const now = Date.now();
  const result: QuoteItem[] = [];
  for (const row of diff) {
    const market = row.f13 !== undefined ? String(row.f13) : '';
    const code = typeof row.f12 === 'string' ? row.f12 : '';
    const secid = market && code ? `${market}.${code}` : '';
    const meta =
      bySecid.get(secid) ||
      symbols.find((s) => s.code.toUpperCase() === code.toUpperCase());
    if (!meta) continue;
    result.push({
      secid: meta.secid,
      code: meta.code,
      name: row.f14 || meta.name,
      region: meta.region,
      isIndex: Boolean(meta.isIndex),
      price: toNumber(row.f2),
      changePct: toNumber(row.f3),
      change: toNumber(row.f4),
      currency: currencyByRegion(meta.region),
      source: '东方财富',
      updatedAt: now,
    });
  }

  if (result.length === 0) {
    throw new Error('东方财富行情字段解析为空');
  }
  return result;
}

async function fetchFromTencent(symbols: StockSymbol[]): Promise<QuoteItem[]> {
  const codes = symbols.map((s) => s.tencentCode).join(',');
  const url = `https://qt.gtimg.cn/q=${encodeURIComponent(codes)}`;
  const res = await httpGetText(url, { timeoutMs: 6500, encoding: 'gbk' });
  if (!res.ok) {
    throw new Error(res.error || `腾讯行情 HTTP ${res.status}`);
  }

  const byCode = new Map<string, StockSymbol>();
  for (const sym of symbols) {
    byCode.set(sym.tencentCode.toLowerCase(), sym);
  }

  const now = Date.now();
  const lines = res.text.split(';');
  const result: QuoteItem[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('v_')) continue;
    const match = /^v_([^=]+)="([^"]*)"$/.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const parts = match[2].split('~');
    const meta = byCode.get(key);
    if (!meta || parts.length < 33) continue;

    const price = toNumber(parts[3]);
    const prevClose = toNumber(parts[4]);
    let change = toNumber(parts[31]);
    let changePct = toNumber(parts[32]);
    if (change === 0 && price > 0 && prevClose > 0) {
      change = price - prevClose;
    }
    if (changePct === 0 && prevClose > 0 && change !== 0) {
      changePct = (change / prevClose) * 100;
    }

    result.push({
      secid: meta.secid,
      code: meta.code,
      name: parts[1] || meta.name,
      region: meta.region,
      isIndex: Boolean(meta.isIndex),
      price,
      change,
      changePct,
      currency: currencyByRegion(meta.region),
      source: '腾讯行情',
      updatedAt: now,
    });
  }

  if (result.length === 0) {
    throw new Error('腾讯行情返回为空');
  }
  return result;
}

export async function fetchStockQuotes(symbols: StockSymbol[]): Promise<QuoteItem[]> {
  if (symbols.length === 0) return [];
  let items: QuoteItem[];
  try {
    // 腾讯行情实测响应快（~80ms）且不易断连，作为主源；东方财富作为备源
    items = await fetchFromTencent(symbols);
  } catch {
    items = await fetchFromEastmoney(symbols);
  }

  // 按输入顺序稳定排列，保持界面视觉不跳动
  const order = new Map<string, number>();
  symbols.forEach((s, i) => order.set(s.secid, i));
  items.sort((a, b) => (order.get(a.secid) ?? 999) - (order.get(b.secid) ?? 999));

  writeCache('stock_quotes', items, CACHE_TTL.stocks);
  return items;
}

function mapEastmoneyTencentCode(
  classify: string,
  market: string,
  code: string
): { region: MarketRegion; tencentCode: string; label: string } | null {
  if (classify === 'AStock') {
    const prefix = market === '1' ? 'sh' : 'sz';
    return { region: 'A', tencentCode: `${prefix}${code}`, label: market === '1' ? '沪A' : '深A' };
  }
  if (classify === 'HK') {
    return { region: 'HK', tencentCode: `hk${code}`, label: '港股' };
  }
  if (classify === 'UsStock') {
    return { region: 'US', tencentCode: `us${code}`, label: '美股' };
  }
  return null;
}

export async function searchStocks(keyword: string): Promise<StockSearchResult[]> {
  const query = keyword.trim();
  if (!query) return [];

  try {
    const url = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(query)}&type=14&token=D43BF722C8E33BDC906FB84D85E3AK6E&count=12`;
    const res = await httpGetText(url, { timeoutMs: 5500 });
    if (!res.ok) throw new Error(res.error || '搜索失败');
    const json = JSON.parse(res.text) as {
      QuotationCodeTable?: {
        Data?: Array<{
          Code?: string;
          Name?: string;
          Classify?: string;
          MktNum?: string;
          QuoteID?: string;
          SecurityTypeName?: string;
          SecurityType?: string;
        }> | null;
      };
    };
    const rows = json.QuotationCodeTable?.Data ?? [];
    const results: StockSearchResult[] = [];
    for (const row of rows) {
      const code = row.Code?.trim() || '';
      const name = row.Name?.trim() || '';
      const quoteId = row.QuoteID?.trim() || '';
      const classify = row.Classify?.trim() || '';
      // 剔除美股公司债（如 "Apple Inc Notes 2026"）
      if (classify === 'UsStock' && row.SecurityType && row.SecurityType !== '20') {
        continue;
      }
      const mapped = mapEastmoneyTencentCode(classify, row.MktNum || '', code);
      if (!mapped || !quoteId || !name) continue;
      results.push({
        secid: quoteId,
        tencentCode: mapped.tencentCode,
        code,
        name,
        region: mapped.region,
        marketLabel: row.SecurityTypeName || mapped.label,
      });
    }
    if (results.length > 0) return results.slice(0, 8);
  } catch {
    // 自动降级到腾讯联想
  }

  const fallbackUrl = `https://smartbox.gtimg.cn/s3/?q=${encodeURIComponent(query)}&t=all`;
  const res = await httpGetText(fallbackUrl, { timeoutMs: 5500, encoding: 'gbk' });
  if (!res.ok) return [];
  const match = /v_hint="([^"]*)"/.exec(res.text);
  if (!match || !match[1]) return [];

  const parsed: StockSearchResult[] = [];
  for (const chunk of match[1].split('^')) {
    const [market, rawCode, rawName, , type] = chunk.split('~');
    if (!market || !rawCode || !rawName) continue;
    const isEquity = type && (type.startsWith('GP') || type === 'ZS');
    if (!isEquity) continue;

    let name = rawName;
    try {
      name = JSON.parse(`"${rawName.replace(/"/g, '\\"')}"`);
    } catch {
      // 保留原始文本
    }

    if (market === 'sh' || market === 'sz') {
      const mktNum = market === 'sh' ? '1' : '0';
      parsed.push({
        secid: `${mktNum}.${rawCode}`,
        tencentCode: `${market}${rawCode}`,
        code: rawCode,
        name,
        region: 'A',
        marketLabel: market === 'sh' ? '沪A' : '深A',
      });
    } else if (market === 'hk') {
      parsed.push({
        secid: `116.${rawCode}`,
        tencentCode: `hk${rawCode}`,
        code: rawCode,
        name,
        region: 'HK',
        marketLabel: '港股',
      });
    } else if (market === 'us') {
      const cleanCode = rawCode.split('.')[0].toUpperCase();
      parsed.push({
        secid: `105.${cleanCode}`,
        tencentCode: `us${cleanCode}`,
        code: cleanCode,
        name,
        region: 'US',
        marketLabel: '美股',
      });
    }
  }
  return parsed.slice(0, 8);
}

export function buildStockQuoteUrl(item: { code: string; region: MarketRegion; isIndex?: boolean }): string {
  if (item.region === 'A') {
    const prefix = item.code.startsWith('6') || (item.isIndex && item.code === '000001') ? 'sh' : 'sz';
    return `https://quote.eastmoney.com/${prefix}${item.code}.html`;
  }
  if (item.region === 'HK') {
    return item.isIndex
      ? `https://quote.eastmoney.com/gb/zs${item.code}.html`
      : `https://quote.eastmoney.com/hk/${item.code}.html`;
  }
  return `https://finance.yahoo.com/quote/${encodeURIComponent(item.code)}`;
}
