import { createLiquidTabs, type LiquidTabs } from 'liquid-glass-surfaces/glass';
import 'liquid-glass-surfaces/glass.css';
import { ArrowLeftRight, CandlestickChart, Flame, Languages } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { TabId } from '../types/models';

interface BottomDockProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  resolvedTheme: 'light' | 'dark';
  scrollContainerRef: RefObject<HTMLElement | null>;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof Flame }> = [
  { id: 'hot', label: '热搜', icon: Flame },
  { id: 'markets', label: '行情', icon: CandlestickChart },
  { id: 'fx', label: '汇率', icon: ArrowLeftRight },
  { id: 'translate', label: '翻译', icon: Languages },
];

const BAR_HEIGHT = 54;
const TAB_WIDTH = 78;
const ACCENT_HEX = '#2f7cf6';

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
    ctx.fill(FLAME_PATH);
  } else if (index === 1) {
    ctx.beginPath();
    ctx.roundRect(4.5, 11.5, 3.6, 8, 1.4);
    ctx.roundRect(10.2, 5.5, 3.6, 14, 1.4);
    ctx.roundRect(15.9, 8.8, 3.6, 10.7, 1.4);
    ctx.fill();
  } else if (index === 2) {
    ctx.fill(ARROW_PATHS[0]);
    ctx.fill(ARROW_PATHS[1]);
  } else {
    // 翻译：圆润双字形 “A/文” 符号
    ctx.font = '700 13.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('文', 8.5, 9.8);
    ctx.globalAlpha = 0.85;
    ctx.font = '700 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('A', 16.4, 16.2);
  }
  ctx.restore();
}

function paintDockBackdrop(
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

  ctx.fillStyle = dark ? '#16181e' : '#edf1f7';
  ctx.fillRect(0, 0, width, height);

  const px = Math.sin(scrollY * 0.01) * (width * 0.08);
  const py = Math.cos(scrollY * 0.008) * (height * 0.14);
  const shift = (tabIndex - 1.5) * (width * 0.14);

  const blobs = dark
    ? [
        {
          x: width * 0.34 + shift * 0.4 + px,
          y: height * 0.44 + py,
          r: Math.max(width * 0.36, height * 1.15),
          color: tabIndex === 0 ? 'rgba(248, 113, 113, 0.28)' : 'rgba(59, 130, 246, 0.34)',
        },
        {
          x: width * 0.68 - shift * 0.35 - px * 0.6,
          y: height * 0.56 - py * 0.6,
          r: Math.max(width * 0.32, height * 1.05),
          color:
            tabIndex === 1
              ? 'rgba(251, 191, 36, 0.26)'
              : tabIndex === 3
                ? 'rgba(139, 92, 246, 0.26)'
                : 'rgba(34, 197, 94, 0.22)',
        },
        {
          x: width * 0.52 + px * 0.4,
          y: height * 0.2 + py * 0.5,
          r: Math.max(width * 0.28, height * 0.9),
          color: tabIndex === 2 ? 'rgba(56, 189, 248, 0.26)' : 'rgba(148, 163, 184, 0.18)',
        },
      ]
    : [
        {
          x: width * 0.34 + shift * 0.4 + px,
          y: height * 0.42 + py,
          r: Math.max(width * 0.36, height * 1.2),
          color: tabIndex === 0 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(37, 99, 235, 0.24)',
        },
        {
          x: width * 0.68 - shift * 0.35 - px * 0.6,
          y: height * 0.58 - py * 0.6,
          r: Math.max(width * 0.32, height * 1.05),
          color:
            tabIndex === 1
              ? 'rgba(245, 158, 11, 0.24)'
              : tabIndex === 3
                ? 'rgba(124, 58, 237, 0.18)'
                : 'rgba(16, 185, 129, 0.18)',
        },
        {
          x: width * 0.52 + px * 0.4,
          y: height * 0.15 + py * 0.5,
          r: Math.max(width * 0.28, height * 0.9),
          color: 'rgba(255, 255, 255, 0.55)',
        },
      ];

  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
}

export function BottomDock({
  activeTab,
  onChangeTab,
  resolvedTheme,
  scrollContainerRef,
}: BottomDockProps) {
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<LiquidTabs | null>(null);

  const onChangeTabRef = useRef(onChangeTab);
  onChangeTabRef.current = onChangeTab;
  const themeRef = useRef(resolvedTheme);
  themeRef.current = resolvedTheme;
  const tabIdxRef = useRef(Math.max(0, TABS.findIndex((t) => t.id === activeTab)));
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
        contourOpacity: 0.16,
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
            paintDockBackdrop(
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
    <div className="bottom-dock-layer">
      <div className="dock-fade" aria-hidden="true" />

      <div ref={sceneRef} className="dock-scene">
        <canvas ref={backdropRef} className="dock-backdrop" aria-hidden="true" />
        <div ref={mountRef} className="liquid-tabs-host">
          {fallback && (
            <nav className="dock-fallback" role="tablist" aria-label="主导航">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`dock-fallback-btn${activeTab === id ? ' active' : ''}`}
                  onClick={() => onChangeTab(id)}
                >
                  <Icon size={15} strokeWidth={2} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>

      <span className="dock-disclaimer">仅供参考</span>
    </div>
  );
}
