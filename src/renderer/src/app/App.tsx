import { useEffect, useMemo, useState } from 'react';
import { Bot, Cpu, LayoutDashboard, ListChecks, Logs, MessageSquareMore, Users } from 'lucide-react';
import { AppShell } from '@renderer/app/layout-shell';
import { DashboardPage } from '@renderer/pages/dashboard-page';
import { AccountsPage } from '@renderer/pages/accounts-page';
import { RulesPage } from '@renderer/pages/rules-page';
import { AiConfigPage } from '@renderer/pages/ai-config-page';
import { TasksPage } from '@renderer/pages/tasks-page';
import { MessagesPage } from '@renderer/pages/messages-page';
import { LogsPage } from '@renderer/pages/logs-page';
import { useAppStore, type PageKey } from '@renderer/store/app-store';

const navItems: Array<{ key: PageKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'dashboard', label: '总览', icon: LayoutDashboard },
  { key: 'accounts', label: '账号管理', icon: Users },
  { key: 'rules', label: '规则管理', icon: ListChecks },
  { key: 'ai', label: 'AI 配置', icon: Bot },
  { key: 'tasks', label: '待处理列表', icon: Cpu },
  { key: 'messages', label: '消息日志', icon: MessageSquareMore },
  { key: 'logs', label: '运行日志', icon: Logs }
];

export function App() {
  const [eventHint, setEventHint] = useState('客户端已就绪');
  const currentPage = useAppStore(state => state.currentPage);
  const setCurrentPage = useAppStore(state => state.setCurrentPage);
  const summary = useAppStore(state => state.summary);
  const loading = useAppStore(state => state.loading);
  const bootstrap = useAppStore(state => state.bootstrap);
  const refreshAll = useAppStore(state => state.refreshAll);

  useEffect(() => {
    void bootstrap();
    const unsubscribe = window.desktopApi.events.subscribe(event => {
      setEventHint(`${event.name} @ ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`);
      void refreshAll();
    });
    return unsubscribe;
  }, [bootstrap, refreshAll]);

  const title = useMemo(() => navItems.find(item => item.key === currentPage)?.label ?? '总览', [currentPage]);

  return (
    <AppShell
      navItems={navItems}
      currentPage={currentPage}
      onSelectPage={setCurrentPage}
      title={title}
      loading={loading}
      runningAccounts={summary?.runningAccounts ?? 0}
      totalAccounts={summary?.totalAccounts ?? 0}
      pendingTasks={summary?.pendingTasks ?? 0}
      eventHint={eventHint}
    >
      {currentPage === 'dashboard' && <DashboardPage />}
      {currentPage === 'accounts' && <AccountsPage />}
      {currentPage === 'rules' && <RulesPage />}
      {currentPage === 'ai' && <AiConfigPage />}
      {currentPage === 'tasks' && <TasksPage />}
      {currentPage === 'messages' && <MessagesPage />}
      {currentPage === 'logs' && <LogsPage />}
    </AppShell>
  );
}
