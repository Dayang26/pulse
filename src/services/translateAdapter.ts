import { CACHE_TTL } from '../config/defaults';
import type {
  TranslateHistoryItem,
  TranslateLang,
  TranslateResult,
  UserSettings,
} from '../types/models';
import { fetch60sJson } from './apiPool';
import { readCache, writeCache } from './cacheStore';

const HISTORY_KEY = 'translate_history';
const HISTORY_TTL = 365 * 24 * 60 * 60 * 1000;
const MAX_HISTORY = 12;

interface RawTranslateResponse {
  source?: {
    text?: string;
    type?: string;
    type_desc?: string;
    pronounce?: string;
  };
  target?: {
    text?: string;
    type?: string;
    type_desc?: string;
    pronounce?: string;
  };
}

export async function fetchTranslateLangs(
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>
): Promise<TranslateLang[]> {
  const { data } = await fetch60sJson<unknown[]>('/v2/fanyi/langs', settings, {
    maxAttempts: 6,
    timeoutMs: 7000,
  });

  if (!Array.isArray(data)) {
    throw new Error('语言列表格式异常');
  }

  const langs: TranslateLang[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<TranslateLang>;
    if (typeof obj.code === 'string' && typeof obj.label === 'string') {
      langs.push({
        code: obj.code.trim(),
        label: obj.label.trim(),
        alphabet: typeof obj.alphabet === 'string' ? obj.alphabet.trim() : '',
      });
    }
  }

  if (langs.length === 0) {
    throw new Error('语言列表为空');
  }

  writeCache('translate_langs', langs, CACHE_TTL.translateLangs);
  return langs;
}

export async function translateText(
  text: string,
  from: string,
  to: string,
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>
): Promise<TranslateResult> {
  const cleanText = text.trim();
  if (!cleanText) {
    throw new Error('请输入要翻译的内容');
  }

  const { data } = await fetch60sJson<RawTranslateResponse>('/v2/fanyi', settings, {
    query: {
      text: cleanText,
      from: from || 'auto',
      to: to || 'auto',
    },
    maxAttempts: 6,
    timeoutMs: 8000,
  });

  const src = data.source;
  const tgt = data.target;
  if (!tgt || typeof tgt.text !== 'string' || !tgt.text) {
    throw new Error('翻译结果为空，请稍后重试');
  }

  return {
    source: {
      text: src?.text ?? cleanText,
      type: src?.type ?? from,
      typeDesc: src?.type_desc ?? '',
      pronounce: src?.pronounce?.trim() || undefined,
    },
    target: {
      text: tgt.text,
      type: tgt.type ?? to,
      typeDesc: tgt.type_desc ?? '',
      pronounce: tgt.pronounce?.trim() || undefined,
    },
    fetchedAt: Date.now(),
  };
}

export function loadTranslateHistory(): TranslateHistoryItem[] {
  const env = readCache<TranslateHistoryItem[]>(HISTORY_KEY);
  return Array.isArray(env?.data) ? env.data : [];
}

export function saveTranslateHistory(
  next: TranslateHistoryItem[]
): TranslateHistoryItem[] {
  const trimmed = next.slice(0, MAX_HISTORY);
  writeCache(HISTORY_KEY, trimmed, HISTORY_TTL);
  return trimmed;
}

export function appendTranslateHistory(
  current: TranslateHistoryItem[],
  from: string,
  to: string,
  result: TranslateResult
): TranslateHistoryItem[] {
  const srcText = result.source.text.trim();
  const tgtText = result.target.text.trim();
  if (!srcText || !tgtText) return current;

  const deduped = current.filter(
    (item) => !(item.sourceText === srcText && item.targetType === result.target.type)
  );
  const entry: TranslateHistoryItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    from,
    to,
    sourceText: srcText,
    sourceType: result.source.type,
    sourceTypeDesc: result.source.typeDesc,
    targetText: tgtText,
    targetType: result.target.type,
    targetTypeDesc: result.target.typeDesc,
    createdAt: Date.now(),
  };
  return saveTranslateHistory([entry, ...deduped]);
}
