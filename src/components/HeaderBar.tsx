import { Moon, Plus, RefreshCw, Search, Settings, Sun } from 'lucide-react';
import type { ReactNode } from 'react';

interface HeaderBarProps {
  left: ReactNode;
  showAddStock?: boolean;
  onAddStock?: () => void;
  showQuickSearch?: boolean;
  onQuickSearch?: () => void;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  left,
  showAddStock,
  onAddStock,
  showQuickSearch,
  onQuickSearch,
  resolvedTheme,
  onToggleTheme,
  refreshing,
  onRefresh,
  onOpenSettings,
}: HeaderBarProps) {
  return (
    <header className="workspace-header">
      <div className="header-left">{left}</div>

      <div className="header-right">
        {showQuickSearch && onQuickSearch && (
          <button
            type="button"
            className="hdr-icon-btn"
            title="筛选"
            aria-label="筛选"
            onClick={onQuickSearch}
          >
            <Search size={14} />
          </button>
        )}
        {showAddStock && onAddStock && (
          <button
            type="button"
            className="hdr-icon-btn"
            title="添加自选股"
            aria-label="添加自选股"
            onClick={onAddStock}
          >
            <Plus size={15} />
          </button>
        )}
        <button
          type="button"
          className="hdr-icon-btn"
          title={resolvedTheme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
          aria-label={resolvedTheme === 'dark' ? '切换为浅色模式' : '切换为深色模式'}
          onClick={onToggleTheme}
        >
          {resolvedTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>
        <button
          type="button"
          className="hdr-icon-btn"
          title="强制刷新当前数据"
          aria-label="强制刷新当前数据"
          disabled={refreshing}
          onClick={onRefresh}
        >
          <RefreshCw size={13.5} className={refreshing ? 'spin' : undefined} />
        </button>
        <button
          type="button"
          className="hdr-icon-btn"
          title="设置"
          aria-label="设置"
          onClick={onOpenSettings}
        >
          <Settings size={14} />
        </button>
      </div>
    </header>
  );
}
