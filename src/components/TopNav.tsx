import { createLiquidTabs, type LiquidTabs } from 'liquid-glass-surfaces/glass';
import 'liquid-glass-surfaces/glass.css';
import {
  Activity,
  ArrowLeftRight,
  CandlestickChart,
  Coins,
  Flame,
  Moon,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { TabId } from '../types/models';

interface TopNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  refreshing: boolean;
  onRefresh: () => void;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  scrollContainerRef: RefObject<HTMLElement | null>;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof Flame }> = [
  { id: 'hot', label: '热搜', icon: Flame },
  { id: 'markets', label: '行情', icon: CandlestickChart },
  { id: 'gold', label: '金价', icon: Coins },
  { id: 'fx', label: '汇率', icon: ArrowLeftRight },
];

const BAR_HEIGHT = 56;
const TAB_WIDTH = 78;
const ACCENT_HEX = '#2f7cf6';

// 24x24 简洁几何图标（配合 drawIcon 直接在 Canvas 渲染，支持 WebGL2 折射与色散）
const FLAME_PATH = new Path2D(
  'M12.3 2.4c.3 2.6-.7 4.7-2.2 6.3-1.1 1.2-1.9 2.6-1.9 4.3a3.8 3.8 0 0 0 7.6 0c0-1.1-.4-2.1-1-3 .8 1 2 2.7 2 4.9a5.8 5.8 0 0 1-11.6 0c0-3.4 2.1-5.8 3.9-7.9 1.5-1.7 2.8-3 3.2-4.6Z'
);

const ARROW_PATHS = [
  new Path2D('M6.5 9.2h10.2l-2.6-2.6a.9.9 0 1 1 1.27-1.27l4.1 4.1a.9.9 0 0 1 0 1.27l-4.1 4.1a.9.9 0 1 1-1.27-1.27l2.6-2.6H6.5a.9.9 0 1 1 0-1.8Z'),
  new Path2D('M17.5 14.8H7.3l2.6 2.6a.9.9 0 1 1-1.27 1.27l-4.1-4.1a.9.9 0 0 1 0-1.27l4.1-4.1a.9.9 0 1 1 1.27 1.27l-2.6 2.6h10.2a.9.9 0 1 1 0 1.8Z'),
];

function drawTabIcon(ctx: CanvasRenderingContext2D, index: number, size: number) {
  ctx.save();
  ctx.scale(size / 24, size / 24);
  if (index === 0) {
    // 热搜：圆润火焰
    ctx.fill(FLAME_PATH);
  } else if (index === 1) {
    // 行情：三柱走势
    ctx.beginPath();
    ctx.roundRect(4.5, 11.5, 3.6, 8, 1.4);
    ctx.roundRect(10.2, 5.5, 3.6, 14, 1.4);
    ctx.roundRect(15.9, 8.8, 3.6, 10.7, 1.4);
    ctx.fill();
  } else if (index === 2) {
    // 金价：叠层圆币 + 菱心
    ctx.beginPath();
    ctx.arc(12, 12, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(12, 7.6);
    ctx.lineTo(16.2, 12);
    ctx.lineTo(12, 16.4);
    ctx.lineTo(7.8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(12, 12, 1.65, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 汇率：双向箭头
    ctx.fill(ARROW_PATHS[0]);
    ctx.fill(ARROW_PATHS[1]);
  }
  ctx.restore();
}

function paintBackdrop(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  theme: 'light' | 'dark',
  tabIndex: number,
  scrollY: number
) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dark = theme === 'dark';
  ctx.clearRect(0, 0, width, height);

  // 基础背景底色，与页面背景自然融合
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (dark) {
    baseGrad.addColorStop(0, '#101217');
    baseGrad.addColorStop(1, '#121316');
  } else {
    baseGrad.addColorStop(0, '#eef2f9');
    baseGrad.addColorStop(1, '#f6f7f9');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // 随 Tab 和滚动偏移的柔和色彩光斑，供 WebGL2 玻璃边缘产生真实折射与色散
  const parallaxX = Math.sin(scrollY * 0.008) * (width * 0.06);
  const parallaxY = Math.cos(scrollY * 0.006) * (height * 0.14);
  const tabShift = (tabIndex - 1.5) * (width * 0.12);

  const blobs: Array<{ x: number; y: number; r: number; color: string }> = dark
    ? [
        {
          x: width * 0.28 + tabShift * 0.5 + parallaxX,
          y: height * 0.42 + parallaxY,
          r: Math.max(width * 0.24, height * 1.9),
          color: tabIndex === 2 ? 'rgba(251, 191, 36, 0.34)' : 'rgba(59, 130, 246, 0.38)',
        },
        {
          x: width * 0.55 - tabShift * 0.35 - parallaxX * 0.8,
          y: height * 0.62 - parallaxY * 0.5,
          r: Math.max(width * 0.2, height * 1.6),
          color: tabIndex === 0 ? 'rgba(248, 113, 113, 0.28)' : 'rgba(34, 197, 94, 0.22)',
        },
        {
          x: width * 0.74 + parallaxX * 0.4,
          y: height * 0.3 + parallaxY * 0.7,
          r: Math.max(width * 0.22, height * 1.7),
          color: tabIndex === 3 ? 'rgba(56, 189, 248, 0.32)' : 'rgba(245, 158, 11, 0.26)',
        },
      ]
    : [
        {
          x: width * 0.28 + tabShift * 0.5 + parallaxX,
          y: height * 0.38 + parallaxY,
          r: Math.max(width * 0.26, height * 1.9),
          color: tabIndex === 2 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(37, 99, 235, 0.26)',
        },
        {
          x: width * 0.54 - tabShift * 0.35 - parallaxX * 0.8,
          y: height * 0.65 - parallaxY * 0.5,
          r: Math.max(width * 0.22, height * 1.6),
          color: tabIndex === 0 ? 'rgba(239, 68, 68, 0.22)' : 'rgba(16, 185, 129, 0.2)',
        },
        {
          x: width * 0.74 + parallaxX * 0.4,
          y: height * 0.3 + parallaxY * 0.7,
          r: Math.max(width * 0.22, height * 1.7),
          color: tabIndex === 3 ? 'rgba(14, 165, 233, 0.24)' : 'rgba(251, 191, 36, 0.24)',
        },
      ];

  for (const blob of blobs) {
    const g = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
    g.addColorStop(0, blob.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // 极淡高光条带，增强玻璃边缘折弯纹理
  const stripeOffset = (-scrollY * 0.28) % 28;
  ctx.save();
  ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.04)';
  ctx.lineWidth = Math.max(1, width / 900);
  for (let x = -height + stripeOffset; x < width + height; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + height * 0.45, height);
    ctx.stroke();
  }
  ctx.restore();
}

export function TopNav({
  activeTab,
  onChangeTab,
  refreshing,
  onRefresh,
  resolvedTheme,
  onToggleTheme,
  onOpenSettings,
  scrollContainerRef,
}: TopNavProps) {
  const sceneRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<LiquidTabs | null>(null);

  const onChangeTabRef = useRef(onChangeTab);
  onChangeTabRef.current = onChangeTab;
  const themeRef = useRef(resolvedTheme);
  themeRef.current = resolvedTheme;
  const tabIdxRef = useRef(
    Math.max(0, TABS.findIndex((t) => t.id === activeTab))
  );
  tabIdxRef.current = Math.max(0, TABS.findIndex((t) => t.id === activeTab));
  const scrollYRef = useRef(0);

  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const scene = sceneRef.current;
    const backdropCanvas = backdropRef.current;
    const mount = mountRef.current;
    if (!scene || !backdropCanvas || !mount) return;

    let instance: LiquidTabs | null = null;
    try {
      instance = createLiquidTabs({
        host: mount,
        labels: TABS.map((t) => t.label),
        selected: tabIdxRef.current,
        theme: themeRef.current,
        height: BAR_HEIGHT,
        tabWidth: TAB_WIDTH,
        resolution: 2,
        frost: 0.72,
        contourOpacity: 0.14,
        accentColor: ACCENT_HEX,
        label: '主导航',
        drawIcon: drawTabIcon,
        onSelect(index) {
          const next = TABS[index];
          if (next) {
            tabIdxRef.current = index;
            onChangeTabRef.current(next.id);
          }
        },
        backdrop: {
          element: scene,
          render(width, height) {
            paintBackdrop(
              backdropCanvas,
              width,
              height,
              themeRef.current,
              tabIdxRef.current,
              scrollYRef.current
            );
            return backdropCanvas;
          },
        },
      });
      tabsRef.current = instance;
      setFallback(false);
    } catch {
      // 无 WebGL2 环境时降级为纯 CSS 玻璃栏，确保功能可用
      setFallback(true);
    }

    return () => {
      tabsRef.current = null;
      instance?.destroy();
    };
  }, []);

  useEffect(() => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (idx < 0) return;
    tabIdxRef.current = idx;
    tabsRef.current?.select(idx, { animate: true });
    tabsRef.current?.refresh();
  }, [activeTab]);

  useEffect(() => {
    if (!tabsRef.current) return;
    tabsRef.current.setTheme(resolvedTheme);
    tabsRef.current.refresh();
  }, [resolvedTheme]);

  // 滚动时微幅驱动光晕视差并刷新 WebGL2 玻璃折射采样
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    let rafId = 0;
    const onScroll = () => {
      scrollYRef.current = el.scrollTop;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        tabsRef.current?.refresh();
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scrollContainerRef]);

  return (
    <header ref={sceneRef} className="top-nav-scene">
      <canvas ref={backdropRef} className="top-nav-backdrop" aria-hidden="true" />

      <div className="top-nav-inner">
        <div className="glass-island brand-island">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Activity size={13} strokeWidth={2.5} />
            </span>
            <span>Pulse</span>
          </div>
        </div>

        <div className="liquid-tabs-host" ref={mountRef}>
          {fallback && (
            <nav className="glass-island tab-group" role="tablist" aria-label="主导航">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`tab-btn${activeTab === id ? ' active' : ''}`}
                  onClick={() => onChangeTab(id)}
                >
                  <Icon size={13} strokeWidth={2.1} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}
        </div>

        <div className="glass-island nav-right">
          <button
            type="button"
            className="icon-btn"
            title={resolvedTheme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
            aria-label={resolvedTheme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
            onClick={onToggleTheme}
          >
            {resolvedTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            title="强制刷新当前面板"
            aria-label="强制刷新当前面板"
            disabled={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : undefined} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="设置"
            aria-label="设置"
            onClick={onOpenSettings}
          >
            <Settings size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
