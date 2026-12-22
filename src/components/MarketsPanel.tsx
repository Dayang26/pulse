import { Copy, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildStockQuoteUrl, searchStocks } from '../services/stockAdapter';
import { copyPlainText, openExternalUrl } from '../services/utoolsBridge';
import type {
  CryptoItem,
  MarketRegion,
  QuoteItem,
  StockSearchResult,
  StockSymbol,
} from '../types/models';

type MarketFilter = 'all' | 'A' | 'HK' | 'US' | 'crypto';

interface MarketsPanelProps {
  quotes: QuoteItem[] | null;
  quotesLoading: boolean;
  quotesError: string | null;
  onRetryQuotes: () => void;
  cryptos: CryptoItem[] | null;
  cryptosLoading: boolean;
  cryptosError: string | null;
  onRetryCryptos: () => void;
  watchlist: StockSymbol[];
  onAddStock: (sym: StockSymbol) => void;
  onRemoveStock: (secid: string) => void;
  pinnedCryptoIds: string[];
  onTogglePinCrypto: (id: string) => void;
  filterText: string;
  onToast: (msg: string) => void;
}

const REGION_LABEL: Record<MarketRegion, string> = {
  A: 'A股',
  HK: '港股',
  US: '美股',
};

function trendClass(val: number): string {
  if (val > 0) return 'up';
  if (val < 0) return 'down';
  return 'flat';
}

function fmtNum(val: number, digits = 2): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtCryptoUsd(val: number): string {
  if (val >= 1000) return `$${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (val >= 1) return `$${val.toFixed(3)}`;
  if (val >= 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(6)}`;
}

function fmtSigned(val: number, suffix = ''): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}${suffix}`;
}

export function MarketsPanel({
  quotes,
  quotesLoading,
  quotesError,
  onRetryQuotes,
  cryptos,
  cryptosLoading,
  cryptosError,
  onRetryCryptos,
  watchlist,
  onAddStock,
  onRemoveStock,
  pinnedCryptoIds,
  onTogglePinCrypto,
  filterText,
  onToast,
}: MarketsPanelProps) {
  const [regionFilter, setRegionFilter] = useState<MarketFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<StockSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const effectiveQuery = searchQuery.trim();

  useEffect(() => {
    if (!effectiveQuery) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchStocks(effectiveQuery)
        .then((res) => {
          if (!cancelled) {
            setSearchResults(res);
            setDropdownOpen(true);
          }
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [effectiveQuery]);

  const indices = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return (quotes ?? []).filter(
      (item) =>
        item.isIndex &&
        (regionFilter === 'all' || regionFilter === item.region) &&
        (!q || item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q))
    );
  }, [quotes, regionFilter, filterText]);

  const stocks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return (quotes ?? []).filter(
      (item) =>
        !item.isIndex &&
        (regionFilter === 'all' || regionFilter === item.region) &&
        (!q || item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q))
    );
  }, [quotes, regionFilter, filterText]);

  const sortedCryptos = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = (cryptos ?? []).filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
    const pinnedSet = new Set(pinnedCryptoIds);
    return [...list].sort((a, b) => {
      const pa = pinnedSet.has(a.id) ? 0 : 1;
      const pb = pinnedSet.has(b.id) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return (a.rank ?? 999) - (b.rank ?? 999);
    });
  }, [cryptos, pinnedCryptoIds, filterText]);

  const watchlistIds = useMemo(
    () => new Set(watchlist.map((w) => w.secid)),
    [watchlist]
  );

  const handleSelectSearch = (item: StockSearchResult) => {
    onAddStock({
      secid: item.secid,
      tencentCode: item.tencentCode,
      code: item.code,
      name: item.name,
      region: item.region,
      isIndex: false,
    });
    setSearchQuery('');
    setDropdownOpen(false);
    onToast(`已添加 ${item.name}`);
  };

  return (
    <div className="panel" onClick={() => setDropdownOpen(false)}>
      <div className="panel-toolbar">
        <div className="chip-scroll" role="tablist" aria-label="市场筛选">
          {(
            [
              ['all', '全部'],
              ['A', 'A股'],
              ['HK', '港股'],
              ['US', '美股'],
              ['crypto', '加密'],
            ] as Array<[MarketFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={regionFilter === id}
              className={`chip${regionFilter === id ? ' active' : ''}`}
              onClick={() => setRegionFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="search-dropdown-wrap" onClick={(e) => e.stopPropagation()}>
          <div className="inline-search">
            <Search size={12} />
            <input
              type="text"
              placeholder="搜代码/名称加自选"
              value={searchQuery}
              onFocus={() => searchResults.length > 0 && setDropdownOpen(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="tiny-btn"
                aria-label="清空"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setDropdownOpen(false);
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>

          {dropdownOpen && effectiveQuery && (
            <div className="search-dropdown">
              {searching ? (
                <div className="cell-sub" style={{ padding: '8px' }}>
                  搜索中…
                </div>
              ) : searchResults.length === 0 ? (
                <div className="cell-sub" style={{ padding: '8px' }}>
                  未找到匹配股票
                </div>
              ) : (
                searchResults.map((res) => {
                  const exists = watchlistIds.has(res.secid);
                  return (
                    <button
                      key={res.secid}
                      type="button"
                      className="search-item"
                      disabled={exists}
                      onClick={() => handleSelectSearch(res)}
                    >
                      <div className="cell-primary">
                        <span className={`region-badge ${res.region.toLowerCase()}`}>
                          {res.marketLabel}
                        </span>
                        <span className="cell-name">{res.name}</span>
                        <span className="cell-sub num">{res.code}</span>
                      </div>
                      {exists ? (
                        <span className="cell-sub">已关注</span>
                      ) : (
                        <Plus size={13} />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {regionFilter !== 'crypto' && (
        <>
          {quotesError && quotes && (
            <div className="banner warn">
              <span>股票行情刷新失败，已保留缓存</span>
              <button type="button" className="banner-action" onClick={onRetryQuotes}>
                重试
              </button>
            </div>
          )}

          <section className="section-block">
            <div className="section-header">
              <span className="section-title">核心指数</span>
              <span className="section-hint">
                {quotes?.[0] ? `源：${quotes[0].source}` : '腾讯 / 东财双源'}
              </span>
            </div>

            {quotesLoading && !quotes ? (
              <div className="skeleton-list" style={{ padding: 0 }}>
                <div className="skeleton-row" />
                <div className="skeleton-row" />
              </div>
            ) : quotesError && !quotes ? (
              <div className="state-box" style={{ padding: '20px' }}>
                <div>行情加载失败：{quotesError}</div>
                <button type="button" className="btn-secondary" onClick={onRetryQuotes}>
                  重试
                </button>
              </div>
            ) : (
              <div className="index-grid">
                {indices.map((q) => {
                  const t = trendClass(q.changePct);
                  return (
                    <div
                      key={q.secid}
                      className="index-card"
                      onClick={() => openExternalUrl(buildStockQuoteUrl(q))}
                    >
                      <div className="index-card-top">
                        <span className="index-name">{q.name}</span>
                        <span className={`region-badge ${q.region.toLowerCase()}`}>
                          {REGION_LABEL[q.region]}
                        </span>
                      </div>
                      <div className="index-price num">{fmtNum(q.price)}</div>
                      <div className={`index-delta num val-${t}`}>
                        {fmtSigned(q.change)} ({fmtSigned(q.changePct, '%')})
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="section-block">
            <div className="section-header">
              <span className="section-title">自选股 ({stocks.length})</span>
              <span className="section-hint">右上角搜索代码或名称添加</span>
            </div>

            {stocks.length === 0 ? (
              <div className="data-table">
                <div className="state-box" style={{ padding: '20px' }}>
                  <span>暂无该市场自选股</span>
                </div>
              </div>
            ) : (
              <div className="data-table">
                <div className="data-row header stock-cols">
                  <span>名称</span>
                  <span className="text-right">现价</span>
                  <span className="text-right">涨跌额</span>
                  <span className="text-right">涨跌幅</span>
                  <span className="text-right">操作</span>
                </div>
                {stocks.map((q) => {
                  const t = trendClass(q.changePct);
                  return (
                    <div
                      key={q.secid}
                      className="data-row stock-cols"
                      style={{ cursor: 'pointer' }}
                      onClick={() => openExternalUrl(buildStockQuoteUrl(q))}
                    >
                      <div className="cell-primary">
                        <span className={`region-badge ${q.region.toLowerCase()}`}>
                          {REGION_LABEL[q.region]}
                        </span>
                        <span className="cell-name">{q.name}</span>
                        <span className="cell-sub num">{q.code}</span>
                      </div>
                      <span className="text-right num" style={{ fontWeight: 600 }}>
                        {fmtNum(q.price)}
                      </span>
                      <span className={`text-right num val-${t}`}>
                        {fmtSigned(q.change)}
                      </span>
                      <span className="text-right">
                        <span className={`pct-pill num ${t}`}>
                          {fmtSigned(q.changePct, '%')}
                        </span>
                      </span>
                      <div
                        className="row-inline"
                        style={{ justifyContent: 'flex-end' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="tiny-btn"
                          title="复制报价"
                          aria-label="复制报价"
                          onClick={() => {
                            if (
                              copyPlainText(
                                `${q.name}(${q.code}) ${fmtNum(q.price)} ${q.currency} (${fmtSigned(q.changePct, '%')})`
                              )
                            ) {
                              onToast('已复制报价');
                            }
                          }}
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          className="tiny-btn danger"
                          title="移除自选"
                          aria-label="移除自选"
                          onClick={() => onRemoveStock(q.secid)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {(regionFilter === 'all' || regionFilter === 'crypto') && (
        <section className="section-block">
          <div className="section-header">
            <span className="section-title">加密货币 (Top 15)</span>
            <span className="section-hint">
              {cryptos?.[0] ? `源：${cryptos[0].source}` : 'CoinGecko / OKX 双源'}
            </span>
          </div>

          {cryptosError && cryptos && (
            <div className="banner warn" style={{ margin: '0 0 8px' }}>
              <span>加密行情刷新失败，已保留缓存</span>
              <button type="button" className="banner-action" onClick={onRetryCryptos}>
                重试
              </button>
            </div>
          )}

          {cryptosLoading && !cryptos ? (
            <div className="skeleton-list" style={{ padding: 0 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : cryptosError && !cryptos ? (
            <div className="state-box" style={{ padding: '20px' }}>
              <div>加密行情加载失败：{cryptosError}</div>
              <button type="button" className="btn-secondary" onClick={onRetryCryptos}>
                重试
              </button>
            </div>
          ) : (
            <div className="data-table">
              <div className="data-row header crypto-cols">
                <span className="text-right">#</span>
                <span>币种</span>
                <span className="text-right">USD</span>
                <span className="text-right">CNY 折算</span>
                <span className="text-right">24h</span>
                <span className="text-right">置顶</span>
              </div>
              {sortedCryptos.map((c) => {
                const t = trendClass(c.change24hPct);
                const pinned = pinnedCryptoIds.includes(c.id);
                return (
                  <div key={c.id} className="data-row crypto-cols">
                    <span className="text-right num cell-sub">{c.rank ?? '-'}</span>
                    <div className="cell-primary">
                      <span className="cell-name">{c.symbol}</span>
                      <span className="cell-sub">{c.name}</span>
                    </div>
                    <span className="text-right num" style={{ fontWeight: 600 }}>
                      {fmtCryptoUsd(c.priceUsd)}
                    </span>
                    <span className="text-right num cell-sub">
                      {c.priceCny
                        ? `¥${c.priceCny.toLocaleString('en-US', {
                            maximumFractionDigits: c.priceCny >= 100 ? 0 : 3,
                          })}`
                        : '--'}
                    </span>
                    <span className="text-right">
                      <span className={`pct-pill num ${t}`}>
                        {fmtSigned(c.change24hPct, '%')}
                      </span>
                    </span>
                    <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className={`tiny-btn${pinned ? ' pinned' : ''}`}
                        title={pinned ? '取消置顶' : '置顶币种'}
                        aria-label={pinned ? '取消置顶' : '置顶币种'}
                        onClick={() => onTogglePinCrypto(c.id)}
                      >
                        <Star size={12} fill={pinned ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
