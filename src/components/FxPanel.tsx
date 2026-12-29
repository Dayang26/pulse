import { ArrowLeftRight, Copy, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CURRENCY_NAMES } from '../config/defaults';
import { buildRateMap, convertCurrency } from '../services/fxAdapter';
import { copyPlainText } from '../services/utoolsBridge';
import type { ExchangeRateData } from '../types/models';

const AMOUNT_PERSIST_DELAY_MS = 300;

function sanitizeAmountInput(raw: string): string | null {
  const cleaned = raw.replace(/[\s,]/g, '');
  if (cleaned === '') return '';
  return /^\d*(\.\d*)?$/.test(cleaned) ? cleaned : null;
}

function isPersistableAmount(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '.') return false;
  return Number.isFinite(Number(trimmed));
}

interface FxPanelProps {
  data: ExchangeRateData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  amount: string;
  from: string;
  to: string;
  favoriteCurrencies: string[];
  onChangeConverter: (patch: {
    fxBaseAmount?: string;
    fxFrom?: string;
    fxTo?: string;
  }) => void;
  onToggleFavoriteCurrency: (code: string) => void;
  onToast: (msg: string) => void;
}

function formatRate(val: number): string {
  if (val >= 100) return val.toFixed(2);
  if (val >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

export function FxPanel({
  data,
  loading,
  error,
  onRetry,
  amount,
  from,
  to,
  favoriteCurrencies,
  onChangeConverter,
  onToggleFavoriteCurrency,
  onToast,
}: FxPanelProps) {
  const rateMap = useMemo(() => buildRateMap(data), [data]);

  const [draftAmount, setDraftAmount] = useState<string>(amount);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastPersistedRef = useRef<string>(amount);
  const onChangeConverterRef = useRef(onChangeConverter);
  onChangeConverterRef.current = onChangeConverter;

  // 仅当外部存储值发生真实变化（如跨设备同步）时更新草稿，避免打断本地输入
  useEffect(() => {
    if (amount !== lastPersistedRef.current) {
      lastPersistedRef.current = amount;
      setDraftAmount(amount);
    }
  }, [amount]);

  const persistAmount = (raw: string) => {
    const trimmed = raw.trim();
    if (!isPersistableAmount(trimmed) || trimmed === lastPersistedRef.current) {
      return;
    }
    lastPersistedRef.current = trimmed;
    onChangeConverterRef.current({ fxBaseAmount: trimmed });
  };

  useEffect(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const trimmed = draftAmount.trim();
    if (!isPersistableAmount(trimmed) || trimmed === lastPersistedRef.current) {
      return;
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      persistAmount(trimmed);
    }, AMOUNT_PERSIST_DELAY_MS);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [draftAmount]);

  const handleAmountChange = (raw: string) => {
    const next = sanitizeAmountInput(raw);
    if (next === null) return;
    setDraftAmount(next);
  };

  const handleClearAmount = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setDraftAmount('');
    inputRef.current?.focus();
  };

  const handleAmountBlur = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    persistAmount(draftAmount);
  };

  const allCodes = useMemo(() => {
    const codes = (data?.rates ?? []).map((r) => r.currency);
    const favSet = new Set(favoriteCurrencies);
    const favs = favoriteCurrencies.filter((c) => codes.includes(c));
    const rest = codes.filter((c) => !favSet.has(c)).sort();
    return [...favs, ...rest];
  }, [data, favoriteCurrencies]);

  const trimmedDraft = draftAmount.trim();
  const parsedAmount =
    trimmedDraft && trimmedDraft !== '.' ? Number(trimmedDraft) : Number.NaN;
  const converted = Number.isFinite(parsedAmount)
    ? convertCurrency(parsedAmount, from, to, rateMap)
    : null;
  const unitRate = convertCurrency(1, from, to, rateMap);

  const nonFavorites = useMemo(
    () =>
      (data?.rates ?? [])
        .map((r) => r.currency)
        .filter((c) => !favoriteCurrencies.includes(c))
        .sort(),
    [data, favoriteCurrencies]
  );

  const tableRows = useMemo(() => {
    return allCodes
      .filter((code) => code !== from && favoriteCurrencies.includes(code))
      .map((code) => ({
        code,
        name: CURRENCY_NAMES[code] || code,
        rate: convertCurrency(1, from, code, rateMap),
        sample:
          Number.isFinite(parsedAmount) && parsedAmount > 0
            ? convertCurrency(parsedAmount, from, code, rateMap)
            : null,
      }))
      .filter((row) => row.rate !== null);
  }, [allCodes, from, favoriteCurrencies, rateMap, parsedAmount]);

  const swap = () => {
    onChangeConverter({ fxFrom: to, fxTo: from });
  };

  return (
    <div className="panel">
      {error && data && (
        <div className="banner warn">
          <span>汇率刷新失败，已保留缓存</span>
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
          <div>汇率数据获取失败</div>
          <div className="cell-sub" style={{ maxWidth: 460 }}>
            {error}
          </div>
          <button type="button" className="btn-secondary" onClick={onRetry}>
            重试
          </button>
        </div>
      ) : !data ? null : (
        <>
          <section className="fx-converter">
            <div className="fx-controls">
              <div className="field">
                <label htmlFor="fx-amount">金额</label>
                <div className="input-with-clear">
                  <input
                    ref={inputRef}
                    id="fx-amount"
                    className="num"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="输入金额"
                    value={draftAmount}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    onBlur={handleAmountBlur}
                  />
                  {draftAmount.length > 0 && (
                    <button
                      type="button"
                      className="input-clear-btn"
                      title="清空金额"
                      aria-label="清空金额"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleClearAmount}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="field">
                <label htmlFor="fx-from">源货币</label>
                <select
                  id="fx-from"
                  value={from}
                  onChange={(e) => onChangeConverter({ fxFrom: e.target.value })}
                >
                  {allCodes.map((code) => (
                    <option key={code} value={code}>
                      {code} · {CURRENCY_NAMES[code] || code}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="fx-swap"
                title="互换币种"
                aria-label="互换币种"
                onClick={swap}
              >
                <ArrowLeftRight size={14} />
              </button>

              <div className="field">
                <label htmlFor="fx-to">目标货币</label>
                <select
                  id="fx-to"
                  value={to}
                  onChange={(e) => onChangeConverter({ fxTo: e.target.value })}
                >
                  {allCodes.map((code) => (
                    <option key={code} value={code}>
                      {code} · {CURRENCY_NAMES[code] || code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="fx-result-bar">
              <div>
                <div className="fx-result-main num">
                  {converted !== null
                    ? `${converted.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 4,
                      })} ${to}`
                    : '--'}
                </div>
                <div className="fx-result-rate num">
                  {unitRate !== null
                    ? `1 ${from} = ${formatRate(unitRate)} ${to}`
                    : '请输入有效金额'}
                  {data.updated ? ` · 日更基准：${data.updated}` : ''}
                </div>
              </div>

              {converted !== null && (
                <button
                  type="button"
                  className="btn-secondary row-inline"
                  onClick={() => {
                    const text = `${trimmedDraft} ${from} = ${converted.toFixed(2)} ${to}`;
                    if (copyPlainText(text)) onToast('已复制换算结果');
                  }}
                >
                  <Copy size={12} />
                  <span>复制</span>
                </button>
              )}
            </div>
          </section>

          <section className="section-block">
            <div className="section-header">
              <span className="section-title">常用货币对照（1 {from} 兑换）</span>
              <div className="row-inline">
                <span className="section-hint">点击行设为目标货币</span>
                {nonFavorites.length > 0 && (
                  <select
                    aria-label="添加常用币种"
                    value=""
                    onChange={(e) => {
                      const code = e.target.value;
                      if (code) {
                        onToggleFavoriteCurrency(code);
                        onToast(`已添加常用币种 ${code}`);
                      }
                    }}
                    style={{
                      height: 22,
                      padding: '0 6px',
                      fontSize: 11,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <option value="">+ 添加常用</option>
                    {nonFavorites.map((code) => (
                      <option key={code} value={code}>
                        {code} · {CURRENCY_NAMES[code] || code}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            <div className="data-table">
              <div className="data-row header fx-cols">
                <span>代码</span>
                <span>货币</span>
                <span className="text-right">汇率</span>
                <span className="text-right">常用</span>
              </div>
              {tableRows.map((row) => (
                <div
                  key={row.code}
                  className="data-row fx-cols"
                  style={{ cursor: 'pointer' }}
                  onClick={() => onChangeConverter({ fxTo: row.code })}
                >
                  <span className="cell-name num">{row.code}</span>
                  <span className="cell-sub">{row.name}</span>
                  <span className="text-right num" style={{ fontWeight: 600 }}>
                    {row.rate !== null ? formatRate(row.rate) : '--'}
                  </span>
                  <div
                    className="row-inline"
                    style={{ justifyContent: 'flex-end' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="tiny-btn pinned"
                      title="移出常用"
                      aria-label="移出常用"
                      onClick={() => onToggleFavoriteCurrency(row.code)}
                    >
                      <Star size={12} fill="currentColor" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
