import type { ReactNode } from 'react';
import { BellDot, CircleDot, Zap } from 'lucide-react';
import { cn } from '@renderer/lib/cn';
import { Button } from '@renderer/components/ui/button';
import { Card } from '@renderer/components/ui/card';
import type { PageKey } from '@renderer/store/app-store';

export function AppShell({
  navItems,
  currentPage,
  onSelectPage,
  title,
  loading,
  runningAccounts,
  totalAccounts,
  pendingTasks,
  eventHint,
  children
}: {
  navItems: Array<{ key: PageKey; label: string; icon: React.ComponentType<{ className?: string }> }>;
  currentPage: PageKey;
  onSelectPage: (page: PageKey) => void;
  title: string;
  loading: boolean;
  runningAccounts: number;
  totalAccounts: number;
  pendingTasks: number;
  eventHint: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen grid-cols-[220px_minmax(0,1fr)] bg-transparent">
      <aside className="border-r border-app-line/80 bg-white/85 px-4 py-5 backdrop-blur-xl">
        <div className="mb-5 rounded-2xl border border-app-line bg-app-panel p-4 shadow-panel">
          <div className="font-display text-lg font-bold text-app-text">Douyin Auto Reply</div>
          <div className="mt-1 text-xs text-app-muted">Windows 多账号自动回复客户端</div>
        </div>
        <nav className="space-y-2">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = item.key === currentPage;
            return (
              <button
                key={item.key}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left text-sm transition',
                  active
                    ? 'border-app-coral bg-app-coral text-white shadow-lg shadow-app-coral/20'
                    : 'border-transparent bg-transparent text-app-text hover:border-app-line hover:bg-white'
                )}
                onClick={() => onSelectPage(item.key)}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <Card className="mt-5 overflow-hidden bg-gradient-to-br from-app-coral to-[#ff8b6b] text-white">
          <div className="p-4">
            <div className="text-xs uppercase tracking-[0.24em] text-white/75">运行快照</div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="text-3xl font-bold">{runningAccounts}</div>
                <div className="text-xs text-white/70">运行中账号 / 共 {totalAccounts}</div>
              </div>
              <CircleDot className="h-8 w-8" />
            </div>
            <div className="mt-4 text-sm text-white/85">待处理任务 {pendingTasks} 条</div>
          </div>
        </Card>
      </aside>

      <main className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-app-line/80 bg-[#f6f4ef]/90 px-6 backdrop-blur-xl">
          <div>
            <div className="font-display text-lg font-semibold">{title}</div>
            <div className="text-xs text-app-muted">{eventHint}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-app-line bg-white px-3 py-2 text-xs text-app-muted">
              <Zap className="h-3.5 w-3.5 text-app-coral" />
              {loading ? '正在刷新数据' : '数据已同步'}
            </div>
            <Button variant="secondary" size="sm">
              <BellDot className="h-4 w-4" />
              本机模式
            </Button>
          </div>
        </header>
        <div className="grid-surface min-h-[calc(100vh-56px)] p-6">{children}</div>
      </main>
    </div>
  );
}
