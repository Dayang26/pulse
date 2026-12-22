import { Copy, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { copyPlainText } from '../services/utoolsBridge';
import type { GoldData } from '../types/models';

type GoldSubTab = 'metals' | 'stores' | 'banks' | 'recycle';

interface GoldPanelProps {
  data: GoldData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  pinnedBrands: string[];
  onTogglePinBrand: (brand: string) => void;
  filterText: string;
  onToast: (msg: string) => void;
}

export function GoldPanel({
  data,
  loading,
  error,
  onRetry,
  pinnedBrands,
  onTogglePinBrand,
  filterText,
  onToast,
}: GoldPanelProps) {
  const [subTab, setSubTab] = useState<GoldSubTab>('metals');

  const heroCards = useMemo(() => {
    if (!data) return [];
    const cards: Array<{ label: string; value: string; unit: string; sub?: string; highlight?: boolean }> = [];
    const todayGold = data.metals.find((m) => m.name === '今日金价') ?? data.metals[0];
    if (todayGold) {
      cards.push({
        label: todayGold.name,
        value: todayGold.todayPrice,
        unit: todayGold.unit,
        sub: `高 ${todayGold.highPrice} / 低 ${todayGold.lowPrice}`,
        highlight: true,
      });
    }
    const london = data.metals.find((m) => m.name.includes('伦敦金'));
    if (london) {
      cards.push({
        label: '伦敦金 (现货)',
        value: london.todayPrice,
        unit: london.unit,
        sub: `高 ${london.highPrice} / 低 ${london.lowPrice}`,
      });
    }
    for (const brand of pinnedBrands.slice(0, 2)) {
      const st = data.stores.find((item) => item.brand === brand);
      if (st) {
        cards.push({
          label: st.brand,
          value: st.price,
          unit: st.unit,
          sub: st.product,
        });
      }
    }
    return cards;
  }, [data, pinnedBrands]);

  const q = filterText.trim().toLowerCase();

  const sortedStores = useMemo(() => {
    const pinnedSet = new Set(pinnedBrands);
    return (data?.stores ?? [])
      .filter(
        (st) =>
          !q ||
          st.brand.toLowerCase().includes(q) ||
          st.product.toLowerCase().includes(q)
      )
      .sort((a, b) => (pinnedSet.has(a.brand) ? 0 : 1) - (pinnedSet.has(b.brand) ? 0 : 1));
  }, [data, pinnedBrands, q]);

  const filteredMetals = useMemo(
    () => (data?.metals ?? []).filter((m) => !q || m.name.toLowerCase().includes(q)),
    [data, q]
  );

  const filteredBanks = useMemo(
    () =>
      (data?.banks ?? []).filter(
        (b) =>
          !q ||
          b.bank.toLowerCase().includes(q) ||
          b.product.toLowerCase().includes(q)
      ),
    [data, q]
  );

  const filteredRecycle = useMemo(
    () =>
      (data?.recycle ?? []).filter(
        (r) => !q || r.type.toLowerCase().includes(q) || r.purity.toLowerCase().includes(q)
      ),
    [data, q]
  );

  const copyPrice = (label: string, text: string) => {
    if (copyPlainText(`${label} ${text}`)) {
      onToast(`已复制 ${label}`);
    }
  };

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <div className="chip-scroll" role="tablist" aria-label="金价分类">
          {(
            [
              ['metals', '大盘贵金属'],
              ['stores', '品牌金店'],
              ['banks', '银行金条'],
              ['recycle', '黄金回收'],
            ] as Array<[GoldSubTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              className={`chip gold${subTab === id ? ' active' : ''}`}
              onClick={() => setSubTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {data?.date && <span className="section-hint num">{data.date}</span>}
      </div>

      {error && data && (
        <div className="banner warn">
          <span>金价刷新失败，已保留缓存</span>
          <button type="button" className="banner-action" onClick={onRetry}>
            重试
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="skeleton-list">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="state-box">
          <div>金价数据获取失败</div>
          <div className="cell-sub" style={{ maxWidth: 460 }}>
            {error}
          </div>
          <button type="button" className="btn-secondary" onClick={onRetry}>
            重试（自动切换实例）
          </button>
        </div>
      ) : !data ? null : (
        <>
          <section className="section-block">
            <div className="gold-hero-grid">
              {heroCards.map((card) => (
                <div
                  key={card.label}
                  className={`gold-card${card.highlight ? ' highlight' : ''}`}
                >
                  <div className="gold-card-label">{card.label}</div>
                  <div className="gold-card-price num">
                    {card.value}
                    <span className="gold-card-unit">{card.unit}</span>
                  </div>
                  {card.sub && <div className="gold-card-sub num">{card.sub}</div>}
                </div>
              ))}
            </div>
          </section>

          <section className="section-block">
            {subTab === 'metals' && (
              <div className="data-table">
                <div className="data-row header gold-metal-cols">
                  <span>品种</span>
                  <span className="text-right">最新价</span>
                  <span className="text-right">回收/卖出</span>
                  <span className="text-right">日内高低</span>
                  <span className="text-right">单位</span>
                </div>
                {filteredMetals.map((m) => (
                  <div
                    key={m.name}
                    className="data-row gold-metal-cols"
                    style={{ cursor: 'pointer' }}
                    onClick={() => copyPrice(m.name, `${m.todayPrice} ${m.unit}`)}
                  >
                    <span className="cell-name">{m.name}</span>
                    <span className="text-right num" style={{ fontWeight: 600 }}>
                      {m.todayPrice}
                    </span>
                    <span className="text-right num cell-sub">{m.sellPrice}</span>
                    <span className="text-right num cell-sub">
                      {m.highPrice} / {m.lowPrice}
                    </span>
                    <span className="text-right cell-sub">{m.unit}</span>
                  </div>
                ))}
              </div>
            )}

            {subTab === 'stores' && (
              <div className="data-table">
                <div className="data-row header gold-store-cols">
                  <span>品牌</span>
                  <span>品类</span>
                  <span className="text-right">报价</span>
                  <span className="text-right">操作</span>
                </div>
                {sortedStores.map((st) => {
                  const pinned = pinnedBrands.includes(st.brand);
                  return (
                    <div key={`${st.brand}-${st.product}`} className="data-row gold-store-cols">
                      <span className="cell-name">{st.brand}</span>
                      <span className="cell-sub">{st.product}</span>
                      <span className="text-right num" style={{ fontWeight: 600 }}>
                        {st.formatted}
                      </span>
                      <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className={`tiny-btn${pinned ? ' pinned' : ''}`}
                          title={pinned ? '取消置顶' : '置顶至概览'}
                          aria-label={pinned ? '取消置顶' : '置顶至概览'}
                          onClick={() => onTogglePinBrand(st.brand)}
                        >
                          <Star size={12} fill={pinned ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          className="tiny-btn"
                          title="复制报价"
                          aria-label="复制报价"
                          onClick={() => copyPrice(st.brand, st.formatted)}
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {subTab === 'banks' && (
              <div className="data-table">
                <div className="data-row header gold-store-cols">
                  <span>银行</span>
                  <span>产品</span>
                  <span className="text-right">报价</span>
                  <span className="text-right">时间</span>
                </div>
                {filteredBanks.map((b, idx) => (
                  <div
                    key={`${b.bank}-${b.product}-${idx}`}
                    className="data-row gold-store-cols"
                    style={{ cursor: 'pointer' }}
                    onClick={() => copyPrice(`${b.bank}${b.product}`, b.formatted)}
                  >
                    <span className="cell-name">{b.bank}</span>
                    <span className="cell-sub">{b.product}</span>
                    <span className="text-right num" style={{ fontWeight: 600 }}>
                      {b.formatted}
                    </span>
                    <span className="text-right num cell-sub">{b.time || '--'}</span>
                  </div>
                ))}
              </div>
            )}

            {subTab === 'recycle' && (
              <div className="data-table">
                <div className="data-row header gold-store-cols">
                  <span>类型</span>
                  <span>成色</span>
                  <span className="text-right">参考价</span>
                  <span className="text-right">复制</span>
                </div>
                {filteredRecycle.map((r) => (
                  <div key={r.type} className="data-row gold-store-cols">
                    <span className="cell-name">{r.type}</span>
                    <span className="cell-sub num">{r.purity}</span>
                    <span className="text-right num" style={{ fontWeight: 600 }}>
                      {r.formatted}
                    </span>
                    <div className="row-inline" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="tiny-btn"
                        title="复制回收价"
                        aria-label="复制回收价"
                        onClick={() => copyPrice(r.type, r.formatted)}
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
