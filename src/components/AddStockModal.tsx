import { Plus, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { searchStocks } from '../services/stockAdapter';
import type { StockSearchResult, StockSymbol } from '../types/models';

interface AddStockModalProps {
  open: boolean;
  initialQuery?: string;
  watchlist: StockSymbol[];
  onAdd: (sym: StockSymbol) => void;
  onClose: () => void;
}

export function AddStockModal({
  open,
  initialQuery = '',
  watchlist,
  onAdd,
  onClose,
}: AddStockModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setResults([]);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, initialQuery, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      searchStocks(trimmed)
        .then((res) => {
          if (!cancelled) setResults(res);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const existing = new Set(watchlist.map((w) => w.secid));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="add-stock-modal"
        role="dialog"
        aria-modal="true"
        aria-label="添加自选股"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-search-row">
          <Search size={14} className="cell-sub" />
          <input
            ref={inputRef}
            type="text"
            placeholder="输入代码、名称或拼音（如 600519 / 腾讯 / AAPL）"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="tiny-btn"
              aria-label="清空"
              onClick={() => setQuery('')}
            >
              <X size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="tiny-btn"
              aria-label="关闭"
              onClick={onClose}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="modal-results">
          {!query.trim() ? (
            <div className="modal-empty">支持 A 股、港股、美股代码与中文名称联想</div>
          ) : loading ? (
            <div className="modal-empty">搜索中…</div>
          ) : results.length === 0 ? (
            <div className="modal-empty">未找到匹配标的</div>
          ) : (
            results.map((item) => {
              const added = existing.has(item.secid);
              return (
                <button
                  key={item.secid}
                  type="button"
                  className="search-item"
                  disabled={added}
                  onClick={() => {
                    onAdd({
                      secid: item.secid,
                      tencentCode: item.tencentCode,
                      code: item.code,
                      name: item.name,
                      region: item.region,
                      isIndex: false,
                    });
                    onClose();
                  }}
                >
                  <div className="cell-primary">
                    <span className={`region-badge ${item.region.toLowerCase()}`}>
                      {item.marketLabel}
                    </span>
                    <span className="cell-name">{item.name}</span>
                    <span className="cell-sub num">{item.code}</span>
                  </div>
                  {added ? <span className="cell-sub">已关注</span> : <Plus size={14} />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
