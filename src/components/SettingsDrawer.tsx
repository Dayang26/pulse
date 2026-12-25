import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { HOT_PLATFORMS } from '../config/defaults';
import { probeAllInstances } from '../services/apiPool';
import type { HotPlatformId, ThemeMode, UserSettings } from '../types/models';

interface ProbeSummary {
  total: number;
  okCount: number;
  bestLatencyMs?: number;
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'system', label: '跟随系统' },
  { id: 'schedule', label: '按时间' },
  { id: 'light', label: '浅色' },
  { id: 'dark', label: '深色' },
];

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function fmtHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

interface SettingsDrawerProps {
  open: boolean;
  settings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onClearCache: () => void;
  onToast: (msg: string) => void;
}

export function SettingsDrawer({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onClearCache,
  onToast,
}: SettingsDrawerProps) {
  const [probing, setProbing] = useState(false);
  const [probeSummary, setProbeSummary] = useState<ProbeSummary | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleProbe = async () => {
    setProbing(true);
    try {
      const results = await probeAllInstances(settings.customApiBaseUrl);
      const okList = results
        .filter((r) => r.ok)
        .sort((a, b) => a.latencyMs - b.latencyMs);
      const fastest = okList[0];
      setProbeSummary({
        total: results.length,
        okCount: okList.length,
        bestLatencyMs: fastest?.latencyMs,
      });
      if (fastest) {
        onUpdateSettings({ preferredApiBaseUrl: fastest.baseUrl });
        onToast(`连接正常，已选用最快线路（${fastest.latencyMs}ms）`);
      } else {
        onToast('当前数据源暂时不可用，请检查网络');
      }
    } finally {
      setProbing(false);
    }
  };

  const orderedPlatforms = [
    ...settings.enabledPlatforms
      .map((id) => HOT_PLATFORMS.find((p) => p.id === id))
      .filter((p): p is (typeof HOT_PLATFORMS)[number] => Boolean(p)),
    ...HOT_PLATFORMS.filter((p) => !settings.enabledPlatforms.includes(p.id)),
  ];

  const togglePlatform = (id: HotPlatformId) => {
    const enabled = settings.enabledPlatforms.includes(id);
    if (enabled) {
      if (settings.enabledPlatforms.length <= 1) {
        onToast('至少保留一个热搜平台');
        return;
      }
      onUpdateSettings({
        enabledPlatforms: settings.enabledPlatforms.filter((p) => p !== id),
      });
    } else {
      onUpdateSettings({
        enabledPlatforms: [...settings.enabledPlatforms, id],
      });
    }
  };

  const movePlatform = (id: HotPlatformId, dir: -1 | 1) => {
    const list = [...settings.enabledPlatforms];
    const idx = list.indexOf(id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    onUpdateSettings({ enabledPlatforms: list });
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer"
        aria-label="设置"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <span>设置</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="关闭设置"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="drawer-body">
          <section className="setting-section">
            <div className="setting-title">数据源测试</div>
            <p className="setting-desc">
              异常或加载较慢时，可一键检测并自动切换至最快的可用线路。
            </p>
            <div className="row-inline" style={{ justifyContent: 'space-between' }}>
              <div className="row-inline">
                {probeSummary ? (
                  <>
                    <span
                      className={`muted-dot ${probeSummary.okCount > 0 ? 'ok' : 'err'}`}
                    />
                    <span className="cell-sub num">
                      {probeSummary.okCount > 0
                        ? `连接正常 · ${probeSummary.okCount}/${probeSummary.total} 可用 · ${probeSummary.bestLatencyMs}ms`
                        : '当前不可用，请检查网络'}
                    </span>
                  </>
                ) : (
                  <span className="cell-sub">尚未检测</span>
                )}
              </div>
              <button
                type="button"
                className="btn-secondary"
                disabled={probing}
                onClick={() => void handleProbe()}
              >
                {probing ? '检测中…' : '立即测试'}
              </button>
            </div>
          </section>

          <section className="setting-section">
            <div className="setting-title">外观主题</div>
            <div className="row-inline" style={{ flexWrap: 'wrap' }}>
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    settings.themeMode === opt.id ? 'btn-primary' : 'btn-secondary'
                  }
                  onClick={() => onUpdateSettings({ themeMode: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {settings.themeMode === 'schedule' && (
              <div
                className="row-inline"
                style={{ fontSize: 12, color: 'var(--text-secondary)', flexWrap: 'wrap' }}
              >
                <span>深色时段</span>
                <select
                  aria-label="深色开始时间"
                  value={settings.darkStartHour}
                  onChange={(e) =>
                    onUpdateSettings({ darkStartHour: Number(e.target.value) })
                  }
                  style={{
                    height: 26,
                    padding: '0 6px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {fmtHour(h)}
                    </option>
                  ))}
                </select>
                <span>至</span>
                <select
                  aria-label="深色结束时间"
                  value={settings.darkEndHour}
                  onChange={(e) =>
                    onUpdateSettings({ darkEndHour: Number(e.target.value) })
                  }
                  style={{
                    height: 26,
                    padding: '0 6px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {fmtHour(h)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <p className="setting-desc">
              {settings.themeMode === 'system'
                ? '跟随操作系统深浅色外观自动切换。'
                : settings.themeMode === 'schedule'
                  ? `按本机时间自动切换（${fmtHour(settings.darkStartHour)} - ${fmtHour(settings.darkEndHour)} 为深色）。`
                  : settings.themeMode === 'dark'
                    ? '已固定为深色模式。'
                    : '已固定为浅色模式。'}
            </p>
          </section>

          <section className="setting-section">
            <div className="setting-title">涨跌配色习惯</div>
            <div className="row-inline">
              <button
                type="button"
                className={
                  settings.colorScheme === 'cn' ? 'btn-primary' : 'btn-secondary'
                }
                onClick={() => onUpdateSettings({ colorScheme: 'cn' })}
              >
                红涨绿跌（国内）
              </button>
              <button
                type="button"
                className={
                  settings.colorScheme === 'intl' ? 'btn-primary' : 'btn-secondary'
                }
                onClick={() => onUpdateSettings({ colorScheme: 'intl' })}
              >
                绿涨红跌（国际）
              </button>
            </div>
          </section>

          <section className="setting-section">
            <div className="row-inline" style={{ justifyContent: 'space-between' }}>
              <div className="setting-title">热搜平台与排序</div>
              <button
                type="button"
                className="link-hint-btn"
                onClick={() => {
                  onUpdateSettings({
                    enabledPlatforms: HOT_PLATFORMS.filter((p) => p.defaultEnabled).map(
                      (p) => p.id
                    ),
                  });
                  onToast('已恢复全部开启并按默认热度排序');
                }}
              >
                恢复默认
              </button>
            </div>
            <p className="setting-desc">
              默认全部开启并按平台流量从高到低排列，可勾选或使用箭头微调。
            </p>
            <div className="pool-list">
              {orderedPlatforms.map((p) => {
                const idx = settings.enabledPlatforms.indexOf(p.id);
                const enabled = idx >= 0;
                return (
                  <div key={p.id} className="platform-row">
                    <label
                      className="row-inline"
                      style={{ cursor: 'pointer', minWidth: 0 }}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => togglePlatform(p.id)}
                      />
                      <span>{p.name}</span>
                      {p.note && <span className="cell-sub">{p.note}</span>}
                    </label>
                    {enabled && (
                      <div className="row-inline">
                        <button
                          type="button"
                          className="tiny-btn"
                          disabled={idx === 0}
                          aria-label="上移"
                          onClick={() => movePlatform(p.id, -1)}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className="tiny-btn"
                          disabled={idx === settings.enabledPlatforms.length - 1}
                          aria-label="下移"
                          onClick={() => movePlatform(p.id, 1)}
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="setting-section">
            <div className="setting-title">本地缓存</div>
            <p className="setting-desc">
              接口缓存保存在当前设备本地目录，不参与 uTools 云同步。
            </p>
            <div>
              <button
                type="button"
                className="btn-secondary row-inline"
                onClick={onClearCache}
              >
                <Trash2 size={12} />
                <span>清空本地缓存并重新拉取</span>
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
