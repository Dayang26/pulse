import { Copy, Star, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { formatRelativeTime } from '../services/cacheStore';
import { buildStockQuoteUrl } from '../services/stockAdapter';
import { copyPlainText, openExternalUrl } from '../services/utoolsBridge';
import type { CryptoItem, GoldData, MarketRegion, QuoteItem } from '../types/models';
import { GoldSection } from './GoldPanel';

export type MarketFilter = 'all' | 'A' | 'HK' | 'US' | 'gold' | 'crypto';

interface MarketsPanelProps {
  regionFilter: MarketFilter;
  quotes: QuoteItem[] | null;
  quotesSavedAt: number | null;
  quotesLoading: boolean;
  quotesError: string | null;
  onRetryQuotes: () => void;
  gold: GoldData | null;
  goldSavedAt: number | null;
  goldLoading: boolean;
  goldError: string | null;
  onRetryGold: () => void;
  pinnedGoldBrands: string[];
  onTogglePinGoldBrand: (brand: string) => void;
  cryptos: CryptoItem[] | null;
  cryptosSavedAt: number | null;
  cryptosLoading: boolean;
  cryptosError: string | null;
  onRetryCryptos: () => void;
  onRemoveStock: (secid: string) => void;
  pinnedCryptoIds: string[];
  onTogglePinCrypto: (id: string) => void;
  onOpenAddStock: () => void;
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
  regionFilter,
  quotes,
  quotesSavedAt,
  quotesLoading,
  quotesError,
  onRetryQuotes,
  gold,
  goldSavedAt,
  goldLoading,
  goldError,
  onRetryGold,
  pinnedGoldBrands,
  onTogglePinGoldBrand,
  cryptos,
  cryptosSavedAt,
  cryptosLoading,
  cryptosError,
  onRetryCryptos,
  onRemoveStock,
  pinnedCryptoIds,
  onTogglePinCrypto,
  onOpenAddStock,
  filterText,
  onToast,
}: MarketsPanelProps) {
  const q = filterText.trim().toLowerCase();

  const indices = useMemo(
    () =>
      (quotes ?? []).filter(
        (item) =>
          item.isIndex &&
          (regionFilter === 'all' || regionFilter === item.region) &&
          (!q ||
            item.name.toLowerCase().includes(q) ||
            item.code.toLowerCase().includes(q))
      ),
    [quotes, regionFilter, q]
  );

  const stocks = useMemo(
    () =>
      (quotes ?? []).filter(
        (item) =>
          !item.isIndex &&
          (regionFilter === 'all' || regionFilter === item.region) &&
          (!q ||
            item.name.toLowerCase().includes(q) ||
            item.code.toLowerCase().includes(q))
      ),
    [quotes, regionFilter, q]
  );

  const sortedCryptos = useMemo(() => {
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
  }, [cryptos, pinnedCryptoIds, q]);

  const stockHint = quotes?.[0]
    ? `${quotes[0].source}${quotesSavedAt ? ` · ${formatRelativeTime(quotesSavedAt)}` : ''}`
    : '';
  const cryptoHint = cryptos?.[0]
    ? `${cryptos[0].source}${cryptosSavedAt ? ` · ${formatRelativeTime(cryptosSavedAt)}` : ''}`
    : '';

  const showStocks = regionFilter === 'all' || regionFilter === 'A' || regionFilter === 'HK' || regionFilter === 'US';
  const showGold = regionFilter === 'all' || regionFilter === 'gold';
  const showCrypto = regionFilter === 'all' || regionFilter === 'crypto';

  return (
    <div className="panel">
      {showStocks && (
        <>
          {quotesError && quotes && (
            <div className="banner warn">
              <span>股票行情刷新失败，已保留缓存</span>
              <button type="button" className="banner-action" onClick={onRetryQuotes}>
                重试
              </button>
            </div>
          )}

          {(indices.length > 0 || quotesLoading || (quotesError && !quotes)) && (
            <section className="section-block">
              <div className="section-header">
                <span className="section-title">核心指数</span>
                {stockHint && <span className="section-hint num">{stockHint}</span>}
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
                  {indices.map((item) => {
                    const t = trendClass(item.changePct);
                    return (
                      <div
                        key={item.secid}
                        className="index-card"
                        onClick={() => openExternalUrl(buildStockQuoteUrl(item))}
                      >
                        <div className="index-card-top">
                          <span className="index-name">{item.name}</span>
                          <span className={`region-badge ${item.region.toLowerCase()}`}>
                            {REGION_LABEL[item.region]}
                          </span>
                        </div>
                        <div className="index-price num">{fmtNum(item.price)}</div>
                        <div className={`index-delta num val-${t}`}>
                          {fmtSigned(item.change)} ({fmtSigned(item.changePct, '%')})
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <section className="section-block">
            <div className="section-header">
              <span className="section-title">自选股 ({stocks.length})</span>
              <button
                type="button"
                className="link-hint-btn"
                onClick={onOpenAddStock}
              >
                + 添加自选
              </button>
            </div>

            {stocks.length === 0 ? (
              <div className="data-table">
                <div className="state-box" style={{ padding: '18px' }}>
                  <span>
                    {q ? `未匹配到“${filterText}”` : '暂无该市场自选股'}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={onOpenAddStock}
                  >
                    搜索全市场添加
                  </button>
                </div>
              </div>
            ) : (
              <div className="data-table">
                <div className="data-row header stock-cols">
                  <span>名称</span>
                  <span className="text-right">现价</span>
                  <span className="text-right">涨跌额</span>
                  <span className="text-right">涨跌幅</span>
                </div>
                {stocks.map((item) => {
                  const t = trendClass(item.changePct);
                  return (
                    <div
                      key={item.secid}
                      className="data-row stock-cols hoverable-row"
                      style={{ cursor: 'pointer' }}
                      onClick={() => openExternalUrl(buildStockQuoteUrl(item))}
                    >
                      <div className="cell-primary">
                        <span className={`region-badge ${item.region.toLowerCase()}`}>
                          {REGION_LABEL[item.region]}
                        </span>
                        <span className="cell-name">{item.name}</span>
                        <span className="cell-sub num">{item.code}</span>
                      </div>
                      <span className="text-right num" style={{ fontWeight: 600 }}>
                        {fmtNum(item.price)}
                      </span>
                      <span className={`text-right num val-${t}`}>
                        {fmtSigned(item.change)}
                      </span>
                      <span className="text-right">
                        <span className={`pct-pill num ${t}`}>
                          {fmtSigned(item.changePct, '%')}
                        </span>
                      </span>

                      <div
                        className="row-float-actions"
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
                                `${item.name}(${item.code}) ${fmtNum(item.price)} ${item.currency} (${fmtSigned(item.changePct, '%')})`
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
                          onClick={() => onRemoveStock(item.secid)}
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

      {showGold && (
        <GoldSection
          data={gold}
          savedAt={goldSavedAt}
          loading={goldLoading}
          error={goldError}
          onRetry={onRetryGold}
          pinnedBrands={pinnedGoldBrands}
          onTogglePinBrand={onTogglePinGoldBrand}
          filterText={filterText}
          onToast={onToast}
        />
      )}

      {showCrypto && (
        <section className="section-block">
          <div className="section-header">
            <span className="section-title">加密货币 (Top 15)</span>
            {cryptoHint && <span className="section-hint num">{cryptoHint}</span>}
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
                <span>币种</span>
                <span className="text-right">USD</span>
                <span className="text-right">CNY 折算</span>
                <span className="text-right">24h</span>
              </div>
              {sortedCryptos.map((c) => {
                const t = trendClass(c.change24hPct);
                const pinned = pinnedCryptoIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className={`data-row crypto-cols hoverable-row${pinned ? ' is-pinned' : ''}`}
                  >
                    <div className="cell-primary">
                      <span className="region-badge crypto">加密</span>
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

                    <div className="row-float-actions">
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
