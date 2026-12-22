import { CACHE_TTL, HOT_PLATFORM_MAP } from '../config/defaults';
import type {
  HotItem,
  HotPlatformId,
  HotPlatformPayload,
  UserSettings,
} from '../types/models';
import { fetch60sJson } from './apiPool';
import { writeCache } from './cacheStore';

type RawHotRecord = Record<string, unknown>;

function str(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function formatHotNumber(raw: unknown): string | undefined {
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim();
  }
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    return undefined;
  }
  if (num >= 100000000) return `${(num / 100000000).toFixed(1)}亿`;
  if (num >= 10000) return `${(num / 10000).toFixed(1)}w`;
  return String(Math.round(num));
}

function normalizeUrl(raw: unknown): string {
  const s = str(raw);
  return /^https?:\/\//i.test(s) ? s : '';
}

function normalizeHotItem(
  platform: HotPlatformId,
  row: RawHotRecord,
  index: number
): HotItem | null {
  const title = str(row.title) || str(row.word) || str(row.name);
  if (!title) return null;

  const url = normalizeUrl(row.link) || normalizeUrl(row.url);
  const rank =
    typeof row.rank === 'number' && Number.isFinite(row.rank) && row.rank > 0
      ? row.rank
      : index + 1;

  let hotText: string | undefined;
  if (str(row.score_desc)) {
    hotText = str(row.score_desc);
  } else if (row.hot_value !== undefined) {
    hotText = formatHotNumber(row.hot_value);
  } else if (row.score !== undefined) {
    hotText =
      platform === 'hackernews'
        ? `${String(row.score)} pts`
        : formatHotNumber(row.score);
  } else if (typeof row.like_count === 'number' && row.like_count > 0) {
    hotText = formatHotNumber(row.like_count);
  }

  const tag =
    str(row.type_desc) ||
    (platform === 'quark' ? str(row.category) || str(row.source) : '') ||
    (platform === 'hackernews' && str(row.author) ? `by ${str(row.author)}` : '') ||
    undefined;

  const summary = str(row.summary) || str(row.desc) || undefined;
  const rawId = row.id !== undefined ? String(row.id) : `${rank}-${title.slice(0, 16)}`;

  return {
    id: `${platform}:${rawId}`,
    platform,
    rank,
    title,
    hotText,
    tag,
    url,
    summary,
  };
}

export async function fetchHotPlatform(
  platform: HotPlatformId,
  settings: Pick<UserSettings, 'customApiBaseUrl' | 'preferredApiBaseUrl'>
): Promise<HotPlatformPayload> {
  const meta = HOT_PLATFORM_MAP[platform];
  const { data, baseUrl } = await fetch60sJson<unknown>(meta.endpoint, settings, {
    maxAttempts: 4,
    timeoutMs: 7000,
  });

  const rows = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as RawHotRecord).items)
      ? ((data as RawHotRecord).items as unknown[])
      : [];

  const items: HotItem[] = [];
  rows.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = normalizeHotItem(platform, entry as RawHotRecord, idx);
    if (item) items.push(item);
  });

  if (items.length === 0) {
    throw new Error(`${meta.name} 返回列表为空`);
  }

  const payload: HotPlatformPayload = {
    platform,
    items,
    sourceUrl: baseUrl,
    fetchedAt: Date.now(),
  };
  writeCache(`hot_${platform}`, payload, CACHE_TTL.hot);
  return payload;
}
