import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FxPanel } from './components/FxPanel';
import { GoldPanel } from './components/GoldPanel';
import { HotPanel } from './components/HotPanel';
import { MarketsPanel } from './components/MarketsPanel';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopNav } from './components/TopNav';
import { CACHE_TTL, DEFAULT_INDICES } from './config/defaults';
import { useSwrResource } from './hooks/useSwrResource';
import { clearAllCache, formatRelativeTime } from './services/cacheStore';
import { fetchCryptoMarkets } from './services/cryptoAdapter';
import { fetchExchangeRates } from './services/fxAdapter';
import { fetchGoldData } from './services/goldAdapter';
import { fetchHotPlatform } from './services/hotAdapter';
import { buildMainPushResults } from './services/mainPushService';
import { loadSettings, saveSettings } from './services/settingsStore';
import { fetchStockQuotes } from './services/stockAdapter';
import type { HotPlatformId, StockSymbol, TabId, UserSettings } from './types/models';

let utoolsListenersBound = false;
let latestSettingsRef: UserSettings = loadSettings();
let onEnterTabCallback: ((code: string) => void) | null = null;
let onPluginVisibilityCallback: ((visible: boolean) => void) | null = null;
let onSettingsSyncCallback: ((next: UserSettings) => void) | null = null;

function ensureUtoolsListeners() {
  if (!window.utools || utoolsListenersBound) return;
  utoolsListenersBound = true;

  window.utools.onPluginEnter(({ code }) => {
    onPluginVisibilityCallback?.(true);
    onEnterTabCallback?.(code);
  });

  window.utools.onPluginOut(() => {
    onPluginVisibilityCallback?.(false);
  });

  window.utools.onMainPush(
    (action) => buildMainPushResults(action, latestSettingsRef),
    () => true
  );

  window.utools.onDbPull(() => {
    const synced = loadSettings();
    latestSettingsRef = synced;
    onSettingsSyncCallback?.(synced);
  });
}

function isScheduleDark(startHour: number, endHour: number, now = new Date()): boolean {
  if (startHour === endHour) return false;
  const hour = now.getHours();
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  return hour >= startHour || hour < endHour;
}

function getSystemDark(): boolean {
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return window.utools ? window.utools.isDarkColors() : false;
}

function codeToTab(code: string): TabId {
  if (code === 'pulse-markets') return 'markets';
  if (code === 'pulse-gold') return 'gold';
  if (code === 'pulse-fx') return 'fx';
  return 'hot';
}

export function App() {
  const [settings, setSettings] = useState<UserSettings>(() => {
    const loaded = loadSettings();
    latestSettingsRef = loaded;
    return loaded;
  });
  const [activeTab, setActiveTab] = useState<TabId>('hot');
  const [activePlatform, setActivePlatform] = useState<HotPlatformId>(
    () => settings.enabledPlatforms[0] ?? 'baidu'
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pluginVisible, setPluginVisible] = useState(true);
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [filterText, setFilterText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mainContentRef = useRef<HTMLElement | null>(null);

  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    if (settings.themeMode === 'dark') return 'dark';
    if (settings.themeMode === 'light') return 'light';
    if (settings.themeMode === 'schedule') {
      void clockTick;
      return isScheduleDark(settings.darkStartHour, settings.darkEndHour) ? 'dark' : 'light';
    }
    return systemDark ? 'dark' : 'light';
  }, [settings.themeMode, settings.darkStartHour, settings.darkEndHour, systemDark, clockTick]);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (settings.themeMode !== 'schedule') return;
    setClockTick(Date.now());
    const id = window.setInterval(() => setClockTick(Date.now()), 60 * 1000);
    return () => window.clearInterval(id);
  }, [settings.themeMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => {
      const next = saveSettings({ ...prev, ...patch });
      latestSettingsRef = next;
      return next;
    });
  }, []);

  useEffect(() => {
    latestSettingsRef = settings;
    if (!settings.enabledPlatforms.includes(activePlatform)) {
      setActivePlatform(settings.enabledPlatforms[0] ?? 'baidu');
    }
  }, [settings, activePlatform]);

  useEffect(() => {
    onEnterTabCallback = (code: string) => {
      const tab = codeToTab(code);
      setActiveTab(tab);
      setSettingsOpen(false);
      setFilterText('');
      setClockTick(Date.now());
      setSystemDark(getSystemDark());
    };
    onPluginVisibilityCallback = (visible: boolean) => setPluginVisible(visible);
    onSettingsSyncCallback = (next) => setSettings(next);
    ensureUtoolsListeners();
    return () => {
      onEnterTabCallback = null;
      onPluginVisibilityCallback = null;
      onSettingsSyncCallback = null;
    };
  }, []);

  // 根据当前 Tab 动态管理 uTools 子输入框
  useEffect(() => {
    if (!window.utools) return;
    if (activeTab === 'fx' || settingsOpen) {
      window.utools.removeSubInput();
      return;
    }
    const placeholder =
      activeTab === 'hot'
        ? '筛选当前热搜标题'
        : activeTab === 'markets'
          ? '筛选自选股 / 加密货币'
          : '筛选金店 / 银行 / 品种';
    window.utools.setSubInput(({ text }) => setFilterText(text), placeholder, false);
    window.utools.setSubInputValue(filterText);
    return () => {
      // 仅在切换时由下一轮效果重设或移除
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, settingsOpen]);

  const allSymbols = useMemo(
    () => [...DEFAULT_INDICES, ...settings.watchlist],
    [settings.watchlist]
  );

  const hotRes = useSwrResource(
    `hot_${activePlatform}`,
    () => fetchHotPlatform(activePlatform, settings),
    { enabled: activeTab === 'hot' }
  );

  const stockRes = useSwrResource(
    'stock_quotes',
    () => fetchStockQuotes(allSymbols),
    {
      enabled: activeTab === 'markets' && pluginVisible,
      autoRefreshMs: pluginVisible ? CACHE_TTL.stocks : undefined,
    }
  );

  const cryptoRes = useSwrResource(
    'crypto_markets',
    () => fetchCryptoMarkets(),
    {
      enabled: activeTab === 'markets' && pluginVisible,
      autoRefreshMs: pluginVisible ? CACHE_TTL.crypto : undefined,
    }
  );

  const goldRes = useSwrResource(
    'gold_price',
    () => fetchGoldData(settings),
    { enabled: activeTab === 'gold' }
  );

  // 汇率在 Markets（用于 BTC CNY 折算）和 Fx Tab 都需要
  const fxRes = useSwrResource(
    'fx_cny',
    () => fetchExchangeRates(settings),
    { enabled: activeTab === 'fx' || activeTab === 'markets' }
  );

  // 自选股增删后立即强制重拉行情
  const watchlistKey = settings.watchlist.map((w) => w.secid).join(',');
  const prevWatchlistRef = useRef(watchlistKey);
  const refreshStocks = stockRes.refresh;
  useEffect(() => {
    if (prevWatchlistRef.current !== watchlistKey) {
      prevWatchlistRef.current = watchlistKey;
      void refreshStocks(true);
    }
  }, [watchlistKey, refreshStocks]);

  const handleRefresh = useCallback(() => {
    if (activeTab === 'hot') {
      void hotRes.refresh(true);
    } else if (activeTab === 'markets') {
      void stockRes.refresh(true);
      void cryptoRes.refresh(true);
      void fxRes.refresh(false);
    } else if (activeTab === 'gold') {
      void goldRes.refresh(true);
    } else {
      void fxRes.refresh(true);
    }
  }, [activeTab, hotRes, stockRes, cryptoRes, goldRes, fxRes]);

  const isRefreshing =
    (activeTab === 'hot' && (hotRes.loading || hotRes.refreshing)) ||
    (activeTab === 'markets' &&
      (stockRes.loading || stockRes.refreshing || cryptoRes.loading || cryptoRes.refreshing)) ||
    (activeTab === 'gold' && (goldRes.loading || goldRes.refreshing)) ||
    (activeTab === 'fx' && (fxRes.loading || fxRes.refreshing));

  const statusText = useMemo(() => {
    if (activeTab === 'hot') {
      const host = hotRes.data?.sourceUrl?.replace(/^https?:\/\//, '');
      const t = hotRes.savedAt ? formatRelativeTime(hotRes.savedAt) : '';
      return host ? `${host} · ${t}` : '60s 公共实例池';
    }
    if (activeTab === 'markets') {
      const parts: string[] = [];
      if (stockRes.data?.[0]) parts.push(stockRes.data[0].source);
      if (cryptoRes.data?.[0]) parts.push(cryptoRes.data[0].source);
      const t = stockRes.savedAt ? formatRelativeTime(stockRes.savedAt) : '';
      return `${parts.join(' / ') || '行情源'}${t ? ` · ${t}` : ''}`;
    }
    if (activeTab === 'gold') {
      const host = goldRes.data?.sourceUrl?.replace(/^https?:\/\//, '');
      const t = goldRes.savedAt ? formatRelativeTime(goldRes.savedAt) : '';
      return host ? `${host} · ${t}` : '60s 公共实例池';
    }
    const host = fxRes.data?.sourceUrl?.replace(/^https?:\/\//, '');
    const t = fxRes.savedAt ? formatRelativeTime(fxRes.savedAt) : '';
    return host ? `${host} · ${t}` : '60s / open.er-api.com';
  }, [activeTab, hotRes.data, hotRes.savedAt, stockRes.data, stockRes.savedAt, cryptoRes.data, goldRes.data, goldRes.savedAt, fxRes.data, fxRes.savedAt]);

  const handleAddStock = (sym: StockSymbol) => {
    if (settings.watchlist.some((w) => w.secid === sym.secid)) return;
    updateSettings({ watchlist: [...settings.watchlist, sym] });
  };

  const handleRemoveStock = (secid: string) => {
    updateSettings({ watchlist: settings.watchlist.filter((w) => w.secid !== secid) });
    showToast('已移除自选');
  };

  const handleTogglePinCrypto = (id: string) => {
    const exists = settings.pinnedCryptoIds.includes(id);
    updateSettings({
      pinnedCryptoIds: exists
        ? settings.pinnedCryptoIds.filter((x) => x !== id)
        : [...settings.pinnedCryptoIds, id],
    });
  };

  const handleTogglePinBrand = (brand: string) => {
    const exists = settings.pinnedGoldBrands.includes(brand);
    updateSettings({
      pinnedGoldBrands: exists
        ? settings.pinnedGoldBrands.filter((x) => x !== brand)
        : [...settings.pinnedGoldBrands, brand],
    });
  };

  const handleToggleFavoriteCurrency = (code: string) => {
    const exists = settings.favoriteCurrencies.includes(code);
    if (exists && settings.favoriteCurrencies.length <= 2) {
      showToast('至少保留 2 个常用币种');
      return;
    }
    updateSettings({
      favoriteCurrencies: exists
        ? settings.favoriteCurrencies.filter((x) => x !== code)
        : [...settings.favoriteCurrencies, code],
    });
  };

  const handleClearCache = () => {
    clearAllCache();
    showToast('本地缓存已清空');
    handleRefresh();
  };

  return (
    <div className="app-shell" data-color-scheme={settings.colorScheme}>
      <TopNav
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          setFilterText('');
        }}
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
        resolvedTheme={resolvedTheme}
        onToggleTheme={() => {
          const next = resolvedTheme === 'dark' ? 'light' : 'dark';
          updateSettings({ themeMode: next });
          showToast(next === 'dark' ? '已切换为深色模式' : '已切换为浅色模式');
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        scrollContainerRef={mainContentRef}
      />

      <main ref={mainContentRef} className="main-content">
        {activeTab === 'hot' && (
          <HotPanel
            enabledPlatforms={settings.enabledPlatforms}
            activePlatform={activePlatform}
            onSelectPlatform={setActivePlatform}
            data={hotRes.data}
            loading={hotRes.loading}
            error={hotRes.error}
            onRetry={() => void hotRes.refresh(true)}
            filterText={filterText}
            onFilterChange={setFilterText}
            showInlineSearch={!window.utools}
            onToast={showToast}
          />
        )}

        {activeTab === 'markets' && (
          <MarketsPanel
            quotes={stockRes.data}
            quotesLoading={stockRes.loading}
            quotesError={stockRes.error}
            onRetryQuotes={() => void stockRes.refresh(true)}
            cryptos={cryptoRes.data}
            cryptosLoading={cryptoRes.loading}
            cryptosError={cryptoRes.error}
            onRetryCryptos={() => void cryptoRes.refresh(true)}
            watchlist={settings.watchlist}
            onAddStock={handleAddStock}
            onRemoveStock={handleRemoveStock}
            pinnedCryptoIds={settings.pinnedCryptoIds}
            onTogglePinCrypto={handleTogglePinCrypto}
            filterText={filterText}
            onToast={showToast}
          />
        )}

        {activeTab === 'gold' && (
          <GoldPanel
            data={goldRes.data}
            loading={goldRes.loading}
            error={goldRes.error}
            onRetry={() => void goldRes.refresh(true)}
            pinnedBrands={settings.pinnedGoldBrands}
            onTogglePinBrand={handleTogglePinBrand}
            filterText={filterText}
            onToast={showToast}
          />
        )}

        {activeTab === 'fx' && (
          <FxPanel
            data={fxRes.data}
            loading={fxRes.loading}
            error={fxRes.error}
            onRetry={() => void fxRes.refresh(true)}
            amount={settings.fxBaseAmount}
            from={settings.fxFrom}
            to={settings.fxTo}
            favoriteCurrencies={settings.favoriteCurrencies}
            onChangeConverter={(patch) => updateSettings(patch)}
            onToggleFavoriteCurrency={handleToggleFavoriteCurrency}
            onToast={showToast}
          />
        )}
      </main>

      <footer className="status-bar">
        {toast ? (
          <span className="status-toast">{toast}</span>
        ) : (
          <span className="num">{statusText}</span>
        )}
        <span>数据仅供参考，不构成投资建议</span>
      </footer>

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onClearCache={handleClearCache}
        onToast={showToast}
      />
    </div>
  );
}
