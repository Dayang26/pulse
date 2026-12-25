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

const MAX_HOT_ITEMS = 50;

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

function extractArtistNames(val: unknown): string {
  if (!Array.isArray(val)) return '';
  return val
    .map((item) =>
      item && typeof item === 'object' ? str((item as RawHotRecord).name) : ''
    )
    .filter(Boolean)
    .slice(0, 2)
    .join(' / ');
}

function extractAlbumName(val: unknown): string {
  if (val && typeof val === 'object') {
    return str((val as RawHotRecord).name);
  }
  return '';
}

function extractDoubanTag(row: RawHotRecord): string | undefined {
  const trend = str(row.trend);
  const change = typeof row.rank_change === 'number' ? row.rank_change : 0;
  if (trend === 'up' && change > 0) return `↑${change}`;
  if (trend === 'down' && change > 0) return `↓${change}`;
  if (trend === 'new') return '新';
  return undefined;
}

function normalizeHotItem(
  platform: HotPlatformId,
  row: RawHotRecord,
  index: number
): HotItem | null {
  let title = str(row.title) || str(row.movie_name) || str(row.word) || str(row.name);
  if (!title) return null;

  const isNcm = platform === 'ncm';
  const artistNames = isNcm ? extractArtistNames(row.artist) : '';
  if (isNcm && artistNames) {
    title = `${title} - ${artistNames}`;
  }

  let url = normalizeUrl(row.link) || normalizeUrl(row.url);
  if (!url && (platform === 'maoyan-all' || platform === 'maoyan-realtime')) {
    const maoyanId = row.maoyan_id ?? row.movie_id;
    if (maoyanId !== undefined && String(maoyanId).trim()) {
      url = `https://www.maoyan.com/films/${encodeURIComponent(String(maoyanId).trim())}`;
    }
  }

  const rank =
    typeof row.rank === 'number' && Number.isFinite(row.rank) && row.rank > 0
      ? row.rank
      : index + 1;

  let hotText: string | undefined;
  if (str(row.score_desc)) {
    hotText = str(row.score_desc);
  } else if (str(row.hot_value_desc)) {
    hotText = str(row.hot_value_desc);
  } else if (str(row.box_office_desc)) {
    hotText = str(row.box_office_desc);
  } else if (
    (platform === 'douban-movie' || platform === 'douban-tv') &&
    typeof row.rating === 'number' &&
    row.rating > 0
  ) {
    hotText = `${row.rating.toFixed(1)}分`;
  } else if (row.hot_value !== undefined) {
    hotText = formatHotNumber(row.hot_value);
  } else if (row.score !== undefined && !isNcm) {
    hotText =
      platform === 'hackernews'
        ? `${String(row.score)} pts`
        : formatHotNumber(row.score);
  } else if (isNcm) {
    hotText =
      str(row.duration_desc) ||
      (typeof row.popularity === 'number' && row.popularity > 0
        ? `热度 ${Math.round(row.popularity)}`
        : undefined);
  } else if (typeof row.like_count === 'number' && row.like_count > 0) {
    hotText = formatHotNumber(row.like_count);
  }

  let tag: string | undefined =
    str(row.type_desc) ||
    str(row.word_type) ||
    (platform === 'quark' ? str(row.category) || str(row.source) : '') ||
    (platform === 'hackernews' && str(row.author) ? `by ${str(row.author)}` : '') ||
    undefined;

  if (!tag && (platform === 'douban-movie' || platform === 'douban-tv')) {
    tag = extractDoubanTag(row);
  }
  if (!tag && platform === 'maoyan-all' && row.release_year !== undefined) {
    tag = str(String(row.release_year)) || undefined;
  }
  if (!tag && platform === 'maoyan-realtime') {
    tag = str(row.release_info) || undefined;
  }

  const albumName = isNcm ? extractAlbumName(row.album) : '';
  const summary =
    str(row.summary) ||
    str(row.desc) ||
    str(row.abstract) ||
    str(row.detail) ||
    str(row.card_subtitle) ||
    str(row.description) ||
    (albumName ? `专辑：${albumName}` : '') ||
    undefined;

  const rawId =
    row.id !== undefined
      ? String(row.id)
      : row.maoyan_id !== undefined
        ? String(row.maoyan_id)
        : `${rank}-${title.slice(0, 16)}`;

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
    maxAttempts: 6,
    timeoutMs: 7000,
  });

  let rows: unknown[] = [];
  if (Array.isArray(data)) {
    rows = data;
  } else if (data && typeof data === 'object') {
    const obj = data as RawHotRecord;
    if (Array.isArray(obj.items)) {
      rows = obj.items;
    } else if (Array.isArray(obj.list)) {
      rows = obj.list;
    }
  }

  const items: HotItem[] = [];
  rows.slice(0, MAX_HOT_ITEMS).forEach((entry, idx) => {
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
