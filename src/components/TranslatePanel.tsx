import { ArrowLeftRight, Copy, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  COMMON_TRANSLATE_LANG_CODES,
  FALLBACK_TRANSLATE_LANGS,
} from '../config/defaults';
import { formatRelativeTime } from '../services/cacheStore';
import {
  appendTranslateHistory,
  loadTranslateHistory,
  saveTranslateHistory,
  translateText,
} from '../services/translateAdapter';
import { copyPlainText } from '../services/utoolsBridge';
import type {
  TranslateHistoryItem,
  TranslateLang,
  TranslateResult,
  UserSettings,
} from '../types/models';

interface TranslatePanelProps {
  langs: TranslateLang[] | null;
  from: string;
  to: string;
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>;
  refreshSignal: number;
  incomingText?: { text: string; seq: number } | null;
  onChangeLangs: (patch: { translateFrom?: string; translateTo?: string }) => void;
  onToast: (msg: string) => void;
}

export function TranslatePanel({
  langs,
  from,
  to,
  settings,
  refreshSignal,
  incomingText,
  onChangeLangs,
  onToast,
}: TranslatePanelProps) {
  const [inputText, setInputText] = useState(() => incomingText?.text ?? '');
  const [result, setResult] = useState<TranslateResult | null>(null);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<TranslateHistoryItem[]>(() =>
    loadTranslateHistory()
  );

  const reqSeqRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const handledTranslateKeyRef = useRef<string>('');
  const prevIncomingSeqRef = useRef<number>(0);

  const sortedLangs = useMemo(() => {
    const base = langs && langs.length > 0 ? langs : FALLBACK_TRANSLATE_LANGS;
    const commonSet = new Set<string>(COMMON_TRANSLATE_LANG_CODES);
    const common = COMMON_TRANSLATE_LANG_CODES.map((code) =>
      base.find((item) => item.code === code)
    ).filter((item): item is TranslateLang => Boolean(item));
    const rest = base.filter((item) => !commonSet.has(item.code));
    return { common, rest };
  }, [langs]);

  const runTranslate = useCallback(
    async (rawText: string, srcLang: string, tgtLang: string, recordHistory = true) => {
      const clean = rawText.trim();
      if (!clean) {
        reqSeqRef.current += 1;
        setResult(null);
        setError(null);
        setTranslating(false);
        return;
      }

      const seq = ++reqSeqRef.current;
      setTranslating(true);
      setError(null);
      try {
        const res = await translateText(clean, srcLang, tgtLang, settingsRef.current);
        if (seq !== reqSeqRef.current) return;
        setResult(res);
        if (recordHistory) {
          setHistory((prev) => appendTranslateHistory(prev, srcLang, tgtLang, res));
        }
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setError(err instanceof Error ? err.message : '翻译失败，请稍后重试');
      } finally {
        if (seq === reqSeqRef.current) {
          setTranslating(false);
        }
      }
    },
    []
  );

  // 划词 / 粘贴（over 匹配指令）直达时立即填入并翻译，跳过防抖
  useEffect(() => {
    if (!incomingText || incomingText.seq === prevIncomingSeqRef.current) return;
    prevIncomingSeqRef.current = incomingText.seq;
    const clean = incomingText.text.trim();
    if (!clean) return;
    setInputText(clean);
    handledTranslateKeyRef.current = `${from}|${to}|${clean}`;
    void runTranslate(clean, from, to, true);
  }, [incomingText, from, to, runTranslate]);

  // 输入防抖 500ms 自动翻译
  useEffect(() => {
    const clean = inputText.trim();
    if (!clean) {
      handledTranslateKeyRef.current = '';
      reqSeqRef.current += 1;
      setResult(null);
      setError(null);
      setTranslating(false);
      return;
    }
    const currentKey = `${from}|${to}|${clean}`;
    if (handledTranslateKeyRef.current === currentKey) {
      return;
    }
    const timer = window.setTimeout(() => {
      handledTranslateKeyRef.current = currentKey;
      void runTranslate(clean, from, to, true);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [inputText, from, to, runTranslate]);

  // 顶栏刷新按钮触发重译
  const prevSignalRef = useRef(refreshSignal);
  useEffect(() => {
    if (refreshSignal !== prevSignalRef.current) {
      prevSignalRef.current = refreshSignal;
      if (inputText.trim()) {
        void runTranslate(inputText, from, to, false);
      }
    }
  }, [refreshSignal, inputText, from, to, runTranslate]);

  const handleSwap = () => {
    const nextFrom = to === 'auto' ? result?.target.type || 'auto' : to;
    const nextTo = from === 'auto' ? result?.source.type || 'auto' : from;
    onChangeLangs({ translateFrom: nextFrom, translateTo: nextTo });
    if (result?.target.text) {
      setInputText(result.target.text);
    }
  };

  const handleCopyTarget = () => {
    if (!result?.target.text) return;
    if (copyPlainText(result.target.text)) {
      onToast('已复制译文');
    }
  };

  const handleSelectHistory = (item: TranslateHistoryItem) => {
    handledTranslateKeyRef.current = `${item.from}|${item.to}|${item.sourceText.trim()}`;
    onChangeLangs({ translateFrom: item.from, translateTo: item.to });
    setInputText(item.sourceText);
    setError(null);
    setResult({
      source: {
        text: item.sourceText,
        type: item.sourceType,
        typeDesc: item.sourceTypeDesc,
      },
      target: {
        text: item.targetText,
        type: item.targetType,
        typeDesc: item.targetTypeDesc,
      },
      fetchedAt: item.createdAt,
    });
  };

  const handleRemoveHistory = (id: string) => {
    setHistory((prev) => saveTranslateHistory(prev.filter((h) => h.id !== id)));
  };

  const handleClearHistory = () => {
    setHistory(saveTranslateHistory([]));
    onToast('已清空翻译记录');
  };

  const renderLangOptions = (autoLabel: string) => (
    <>
      <option value="auto">{autoLabel}</option>
      <optgroup label="常用语言">
        {sortedLangs.common.map((l) => (
          <option key={`c-${l.code}`} value={l.code}>
            {l.label}
          </option>
        ))}
      </optgroup>
      {sortedLangs.rest.length > 0 && (
        <optgroup label="全部语言">
          {sortedLangs.rest.map((l) => (
            <option key={`a-${l.code}`} value={l.code}>
              {l.label}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <div className="panel">
      <section className="translate-card">
        <div className="translate-lang-bar">
          <select
            aria-label="源语言"
            value={from}
            onChange={(e) => onChangeLangs({ translateFrom: e.target.value })}
          >
            {renderLangOptions('自动检测')}
          </select>

          <button
            type="button"
            className="fx-swap"
            title="互换语言与文本"
            aria-label="互换语言与文本"
            onClick={handleSwap}
          >
            <ArrowLeftRight size={13} />
          </button>

          <select
            aria-label="目标语言"
            value={to}
            onChange={(e) => onChangeLangs({ translateTo: e.target.value })}
          >
            {renderLangOptions('自动（中 ⇄ 英）')}
          </select>
        </div>

        <div className="translate-panes">
          <div className="translate-pane source">
            <textarea
              ref={textareaRef}
              placeholder="输入或粘贴要翻译的文本（自动识别语言）"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  const clean = inputText.trim();
                  handledTranslateKeyRef.current = clean ? `${from}|${to}|${clean}` : '';
                  void runTranslate(inputText, from, to, true);
                }
              }}
            />
            <div className="translate-pane-footer">
              <span className="cell-sub">
                {result?.source.typeDesc
                  ? `识别：${result.source.typeDesc}${result.source.pronounce ? ` · ${result.source.pronounce}` : ''}`
                  : inputText.length > 0
                    ? `${inputText.length} 字符`
                    : 'Cmd/Ctrl + Enter 立即翻译'}
              </span>
              <div className="row-inline">
                {inputText && (
                  <button
                    type="button"
                    className="tiny-btn"
                    title="清空原文"
                    aria-label="清空原文"
                    onClick={() => {
                      handledTranslateKeyRef.current = '';
                      setInputText('');
                      setResult(null);
                      setError(null);
                      textareaRef.current?.focus();
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="translate-pane target">
            {translating && !result ? (
              <div className="translate-placeholder">正在翻译…</div>
            ) : error ? (
              <div className="translate-error">
                <span>{error}</span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void runTranslate(inputText, from, to, true)}
                >
                  重试
                </button>
              </div>
            ) : result ? (
              <div className={`translate-output${translating ? ' is-updating' : ''}`}>
                {result.target.text}
              </div>
            ) : (
              <div className="translate-placeholder">译文将显示在这里</div>
            )}

            <div className="translate-pane-footer">
              <span className="cell-sub">
                {translating && result
                  ? '更新中…'
                  : result?.target.typeDesc
                    ? `${result.target.typeDesc}${result.target.pronounce ? ` · ${result.target.pronounce}` : ''}`
                    : ''}
              </span>
              {result?.target.text && (
                <button
                  type="button"
                  className="btn-secondary row-inline"
                  style={{ padding: '2px 8px', fontSize: 11.5 }}
                  onClick={handleCopyTarget}
                >
                  <Copy size={11.5} />
                  <span>复制</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {history.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <span className="section-title">最近翻译 ({history.length})</span>
            <button
              type="button"
              className="link-hint-btn"
              onClick={handleClearHistory}
            >
              清空
            </button>
          </div>

          <div className="data-table">
            {history.map((item) => (
              <div
                key={item.id}
                className="data-row translate-history-row hoverable-row"
                style={{ cursor: 'pointer' }}
                onClick={() => handleSelectHistory(item)}
              >
                <div className="translate-history-main">
                  <div className="cell-primary">
                    <span className="mini-tag">
                      {item.sourceTypeDesc || item.from} → {item.targetTypeDesc || item.to}
                    </span>
                    <span className="cell-name">{item.sourceText}</span>
                  </div>
                  <div className="cell-sub translate-history-target">
                    {item.targetText}
                  </div>
                </div>
                <span className="cell-sub num text-right">
                  {formatRelativeTime(item.createdAt)}
                </span>
                <div
                  className="row-float-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="tiny-btn"
                    title="复制译文"
                    aria-label="复制译文"
                    onClick={() => {
                      if (copyPlainText(item.targetText)) onToast('已复制译文');
                    }}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    className="tiny-btn danger"
                    title="删除记录"
                    aria-label="删除记录"
                    onClick={() => handleRemoveHistory(item.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
