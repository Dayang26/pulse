import { Copy, ExternalLink, Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { HOT_PLATFORM_MAP } from '../config/defaults';
import type { HotItem, HotPlatformId, HotPlatformPayload } from '../types/models';
import { copyPlainText, openExternalUrl } from '../services/utoolsBridge';

interface HotPanelProps {
  enabledPlatforms: HotPlatformId[];
  activePlatform: HotPlatformId;
  onSelectPlatform: (platform: HotPlatformId) => void;
  data: HotPlatformPayload | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  filterText: string;
  onFilterChange: (text: string) => void;
  showInlineSearch: boolean;
  onToast: (msg: string) => void;
}

function getTagClass(tag?: string): string {
  if (!tag) return 'mini-tag';
  if (tag.includes('热') || tag.includes('爆') || tag.includes('沸')) return 'mini-tag hot';
  if (tag.includes('新')) return 'mini-tag new';
  return 'mini-tag';
}

export function HotPanel({
  enabledPlatforms,
  activePlatform,
  onSelectPlatform,
  data,
  loading,
  error,
  onRetry,
  filterText,
  onFilterChange,
  showInlineSearch,
  onToast,
}: HotPanelProps) {
  const filteredItems = useMemo<HotItem[]>(() => {
    const items = data?.items ?? [];
    const q = filterText.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.summary && item.summary.toLowerCase().includes(q)) ||
        (item.tag && item.tag.toLowerCase().includes(q))
    );
  }, [data, filterText]);

  const meta = HOT_PLATFORM_MAP[activePlatform];

  const handleOpen = (item: HotItem) => {
    if (!item.url) {
      onToast('该条目无外部链接');
      return;
    }
    openExternalUrl(item.url);
  };

  const handleCopy = (item: HotItem) => {
    const content = item.url ? `${item.title} ${item.url}` : item.title;
    if (copyPlainText(content)) {
      onToast('已复制标题与链接');
    }
  };

  return (
    <div className="panel">
      <div className="panel-toolbar">
        <div className="chip-scroll" role="tablist" aria-label="热搜平台">
          {enabledPlatforms.map((id) => {
            const p = HOT_PLATFORM_MAP[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={id === activePlatform}
                className={`chip${id === activePlatform ? ' active' : ''}`}
                onClick={() => onSelectPlatform(id)}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>

        {showInlineSearch && (
          <div className="inline-search">
            <Search size={12} />
            <input
              type="text"
              placeholder={`筛选${meta.shortName}热搜`}
              value={filterText}
              onChange={(e) => onFilterChange(e.target.value)}
            />
            {filterText && (
              <button
                type="button"
                className="tiny-btn"
                aria-label="清空筛选"
                onClick={() => onFilterChange('')}
              >
                <X size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      {error && data && (
        <div className="banner warn">
          <span>{meta.name}刷新失败，已保留上次缓存</span>
          <button type="button" className="banner-action" onClick={onRetry}>
            重试
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="skeleton-list" aria-busy="true">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      ) : error && !data ? (
        <div className="state-box">
          <div>{meta.name}暂时无法获取</div>
          <div className="cell-sub" style={{ maxWidth: 460 }}>
            {error}
          </div>
          <button type="button" className="btn-secondary" onClick={onRetry}>
            重新尝试（自动切换实例）
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="state-box">
          <div>{filterText ? `没有匹配“${filterText}”的热搜` : '暂无数据'}</div>
        </div>
      ) : (
        <div className="hot-list">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="hot-row"
              title={item.summary || item.title}
              onClick={() => handleOpen(item)}
            >
              <span
                className={`hot-rank num${item.rank <= 3 ? ` top-${item.rank}` : ''}`}
              >
                {item.rank}
              </span>

              <div className="hot-title-wrap">
                <span className="hot-title">{item.title}</span>
                {item.tag && <span className={getTagClass(item.tag)}>{item.tag}</span>}
              </div>

              <div className="hot-meta">
                {item.hotText && <span className="hot-score num">{item.hotText}</span>}
                <div className="row-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="tiny-btn"
                    title="复制标题与链接"
                    aria-label="复制标题与链接"
                    onClick={() => handleCopy(item)}
                  >
                    <Copy size={12} />
                  </button>
                  {item.url && (
                    <button
                      type="button"
                      className="tiny-btn"
                      title="浏览器打开"
                      aria-label="浏览器打开"
                      onClick={() => handleOpen(item)}
                    >
                      <ExternalLink size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
