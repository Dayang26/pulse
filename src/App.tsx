import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddStockModal } from './components/AddStockModal';
import { BottomDock } from './components/BottomDock';
import { FxPanel } from './components/FxPanel';
import { HeaderBar } from './components/HeaderBar';
import { HotPanel } from './components/HotPanel';
import { MarketsPanel, type MarketFilter } from './components/MarketsPanel';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TranslatePanel } from './components/TranslatePanel';
import { CACHE_TTL, DEFAULT_INDICES, HOT_PLATFORM_MAP } from './config/defaults';
import { useSwrResource } from './hooks/useSwrResource';
import { clearAllCache, formatRelativeTime } from './services/cacheStore';
import { fetchCryptoMarkets } from './services/cryptoAdapter';
import { fetchExchangeRates } from './services/fxAdapter';
import { fetchGoldData } from './services/goldAdapter';
import { fetchHotPlatform } from './services/hotAdapter';
import { buildMainPushResults } from './services/mainPushService';
import { loadSettings, saveSettings } from './services/settingsStore';
import { fetchStockQuotes } from './services/stockAdapter';
import { fetchTranslateLangs } from './services/translateAdapter';
import type { HotPlatformId, StockSymbol, TabId, UserSettings } from './types/models';
import type { PluginEnterAction } from './types/utools';

let utoolsListenersBound = false;
let latestSettingsRef: UserSettings = loadSettings();
let onEnterTabCallback: ((action: PluginEnterAction) => void) | null = null;
let onPluginVisibilityCallback: ((visible: boolean) => void) | null = null;
let onSettingsSyncCallback: ((next: UserSettings) => void) | null = null;

function ensureUtoolsListeners() {
  if (!window.utools || utoolsListenersBound) return;
  utoolsListenersBound = true;

  window.utools.onPluginEnter((action) => {
    onPluginVisibilityCallback?.(true);
    onEnterTabCallback?.(action);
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

function codeToTab(code: string): { tab: TabId; marketFilter?: MarketFilter } {
  if (code === 'pulse-markets') return { tab: 'markets', marketFilter: 'all' };
  if (code === 'pulse-gold') return { tab: 'markets', marketFilter: 'gold' };
  if (code === 'pulse-fx') return { tab: 'fx' };
  if (code === 'pulse-translate') return { tab: 'translate' };
  return { tab: 'hot' };
}

const MARKET_FILTERS: Array<[MarketFilter, string]> = [
  ['all', '全部'],
  ['A', 'A股'],
  ['HK', '港股'],
  ['US', '美股'],
  ['gold', '金价'],
  ['crypto', '加密'],
];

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
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addStockOpen, setAddStockOpen] = useState(false);
  const [pluginVisible, setPluginVisible] = useState(true);
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [filterText, setFilterText] = useState('');
  const [translateRefreshSeq, setTranslateRefreshSeq] = useState(0);
  const [incomingTranslate, setIncomingTranslate] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const incomingTranslateSeqRef = useRef(0);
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
    onEnterTabCallback = (action: PluginEnterAction) => {
      const target = codeToTab(action.code);
      setActiveTab(target.tab);
      if (target.marketFilter) {
        setMarketFilter(target.marketFilter);
      }
      if (
        action.code === 'pulse-translate' &&
        action.type === 'over' &&
        typeof action.payload === 'string' &&
        action.payload.trim()
      ) {
        incomingTranslateSeqRef.current += 1;
        setIncomingTranslate({
          text: action.payload.trim(),
          seq: incomingTranslateSeqRef.current,
        });
      } else {
        setIncomingTranslate(null);
      }
      setSettingsOpen(false);
      setAddStockOpen(false);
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

  useEffect(() => {
    if (!window.utools) return;
    if (activeTab === 'fx' || activeTab === 'translate' || settingsOpen || addStockOpen) {
      window.utools.removeSubInput();
      return;
    }
    const placeholder =
      activeTab === 'hot'
        ? '筛选当前热搜标题'
        : '筛选股票 / 金价 / 加密货币';
    window.utools.setSubInput(({ text }) => setFilterText(text), placeholder, false);
    window.utools.setSubInputValue(filterText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, settingsOpen, addStockOpen]);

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
    { enabled: activeTab === 'markets' && pluginVisible }
  );

  const fxRes = useSwrResource(
    'fx_cny',
    () => fetchExchangeRates(settings),
    { enabled: activeTab === 'fx' || activeTab === 'markets' }
  );

  const langsRes = useSwrResource(
    'translate_langs',
    () => fetchTranslateLangs(settings),
    { enabled: activeTab === 'translate' }
  );

  const watchlistKey = settings.watchlist.map((w) => w.secid).join(',');
  const prevWatchlistRef = useRef(watchlistKey);
  const refreshStocks = stockRes.refresh;
  useEffect(() => {
    if (prevWatchlistRef.current !== watchlistKey) {
      prevWatchlistRef.current = watchlistKey;
      void refreshStocks(true);
    }
  }, [watchlistKey, refreshStocks]);

  const handleTabChange = useCallback((tab: TabId) => {
    setActiveTab(tab);
    setIncomingTranslate(null);
    setFilterText('');
    mainContentRef.current?.scrollTo({ top: 0 });
  }, []);

  const handleRefresh = useCallback(() => {
    if (activeTab === 'hot') {
      void hotRes.refresh(true);
    } else if (activeTab === 'markets') {
      void stockRes.refresh(true);
      void goldRes.refresh(true);
      void cryptoRes.refresh(true);
      void fxRes.refresh(false);
    } else if (activeTab === 'fx') {
      void fxRes.refresh(true);
    } else {
      void langsRes.refresh(true);
      setTranslateRefreshSeq((n) => n + 1);
    }
  }, [activeTab, hotRes, stockRes, goldRes, cryptoRes, fxRes, langsRes]);

  const isRefreshing =
    (activeTab === 'hot' && (hotRes.loading || hotRes.refreshing)) ||
    (activeTab === 'markets' &&
      (stockRes.loading ||
        stockRes.refreshing ||
        goldRes.loading ||
        goldRes.refreshing ||
        cryptoRes.loading ||
        cryptoRes.refreshing)) ||
    (activeTab === 'fx' && (fxRes.loading || fxRes.refreshing)) ||
    (activeTab === 'translate' && (langsRes.loading || langsRes.refreshing));

  const headerLeft = useMemo(() => {
    if (activeTab === 'hot') {
      return (
        <div
          className="chip-scroll"
          role="tablist"
          aria-label="热搜平台"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
        >
          {settings.enabledPlatforms.map((id) => {
            const p = HOT_PLATFORM_MAP[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={id === activePlatform}
                className={`chip${id === activePlatform ? ' active' : ''}`}
                onClick={() => setActivePlatform(id)}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
      );
    }

    if (activeTab === 'markets') {
      return (
        <div className="chip-scroll" role="tablist" aria-label="市场筛选">
          {MARKET_FILTERS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={marketFilter === id}
              className={`chip${id === 'gold' ? ' gold' : ''}${marketFilter === id ? ' active' : ''}`}
              onClick={() => setMarketFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      );
    }

    if (activeTab === 'translate') {
      return (
        <div className="row-inline">
          <span className="header-plain-title">在线翻译</span>
          <span className="section-hint num">
            {langsRes.data?.length ? `支持 ${langsRes.data.length} 种语言` : '支持多语言互译'}
          </span>
        </div>
      );
    }

    const fxTime = fxRes.savedAt ? `更新于 ${formatRelativeTime(fxRes.savedAt)}` : '';
    return (
      <div className="row-inline">
        <span className="header-plain-title">汇率换算</span>
        {fxTime && <span className="section-hint num">{fxTime}</span>}
      </div>
    );
  }, [
    activeTab,
    settings.enabledPlatforms,
    activePlatform,
    marketFilter,
    fxRes.savedAt,
    langsRes.data?.length,
  ]);

  const handleAddStock = (sym: StockSymbol) => {
    if (settings.watchlist.some((w) => w.secid === sym.secid)) return;
    updateSettings({ watchlist: [...settings.watchlist, sym] });
    showToast(`已添加 ${sym.name}`);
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
      <HeaderBar
        left={headerLeft}
        showAddStock={activeTab === 'markets'}
        onAddStock={() => setAddStockOpen(true)}
        resolvedTheme={resolvedTheme}
        onToggleTheme={() => {
          const next = resolvedTheme === 'dark' ? 'light' : 'dark';
          updateSettings({ themeMode: next });
          showToast(next === 'dark' ? '已切换为深色模式' : '已切换为浅色模式');
        }}
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main ref={mainContentRef} className="main-content">
        {activeTab === 'hot' && (
          <HotPanel
            activePlatform={activePlatform}
            data={hotRes.data}
            savedAt={hotRes.savedAt}
            loading={hotRes.loading}
            error={hotRes.error}
            onRetry={() => void hotRes.refresh(true)}
            filterText={filterText}
            onToast={showToast}
          />
        )}

        {activeTab === 'markets' && (
          <MarketsPanel
            regionFilter={marketFilter}
            quotes={stockRes.data}
            quotesSavedAt={stockRes.savedAt}
            quotesLoading={stockRes.loading}
            quotesError={stockRes.error}
            onRetryQuotes={() => void stockRes.refresh(true)}
            gold={goldRes.data}
            goldSavedAt={goldRes.savedAt}
            goldLoading={goldRes.loading}
            goldError={goldRes.error}
            onRetryGold={() => void goldRes.refresh(true)}
            pinnedGoldBrands={settings.pinnedGoldBrands}
            onTogglePinGoldBrand={handleTogglePinBrand}
            cryptos={cryptoRes.data}
            cryptosSavedAt={cryptoRes.savedAt}
            cryptosLoading={cryptoRes.loading}
            cryptosError={cryptoRes.error}
            onRetryCryptos={() => void cryptoRes.refresh(true)}
            onRemoveStock={handleRemoveStock}
            pinnedCryptoIds={settings.pinnedCryptoIds}
            onTogglePinCrypto={handleTogglePinCrypto}
            onOpenAddStock={() => setAddStockOpen(true)}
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

        {activeTab === 'translate' && (
          <TranslatePanel
            langs={langsRes.data}
            from={settings.translateFrom}
            to={settings.translateTo}
            settings={settings}
            refreshSignal={translateRefreshSeq}
            incomingText={incomingTranslate}
            onChangeLangs={(patch) => updateSettings(patch)}
            onToast={showToast}
          />
        )}
      </main>

      {toast && (
        <div className="floating-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <BottomDock
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        resolvedTheme={resolvedTheme}
        scrollContainerRef={mainContentRef}
      />

      <AddStockModal
        open={addStockOpen}
        watchlist={settings.watchlist}
        onAdd={handleAddStock}
        onClose={() => setAddStockOpen(false)}
      />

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
