import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { Badge } from '@renderer/components/ui/badge';
import { useAppStore } from '@renderer/store/app-store';
import { AccountStatusBadge, TaskStatusBadge } from '@renderer/components/status-badge';

function StatCard({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs uppercase tracking-[0.22em] text-app-muted">{label}</div>
        <div className="mt-3 font-display text-4xl font-bold">{value}</div>
        <div className="mt-2 text-sm text-app-muted">{hint}</div>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const summary = useAppStore(state => state.summary);
  const accounts = useAppStore(state => state.accounts);
  const tasks = useAppStore(state => state.tasks);
  const logs = useAppStore(state => state.logs);

  if (!summary) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="运行账号" value={summary.runningAccounts} hint={`共 ${summary.totalAccounts} 个账号`} />
        <StatCard label="24h 消息" value={summary.messages24h} hint="检测到的新入站消息" />
        <StatCard label="待处理" value={summary.pendingTasks} hint="规则未命中 / AI 失败" />
        <StatCard label="失败发送" value={summary.failedTasks} hint="需要人工复核的异常发送" />
      </div>

      <div className="grid grid-cols-[1.5fr_1fr] gap-6">
        <Card>
          <CardHeader>
            <CardTitle>24 小时消息趋势</CardTitle>
            <Badge tone="info">高密度运营视图</Badge>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.chart}>
                <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="inbound" stroke="#FF5A4F" strokeWidth={3} dot={false} />
                <Line type="monotone" dataKey="outbound" stroke="#2563EB" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>账号状态</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {accounts.slice(0, 6).map(account => (
              <div key={account.id} className="flex items-center justify-between rounded-xl border border-app-line px-3 py-3">
                <div>
                  <div className="font-medium">{account.name}</div>
                  <div className="text-xs text-app-muted">{account.douyinDisplayName || '未绑定展示名称'}</div>
                </div>
                <AccountStatusBadge status={account.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-[1.2fr_0.8fr] gap-6">
        <Card>
          <CardHeader>
            <CardTitle>待处理任务</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tasks.slice(0, 8).map(task => (
              <div key={task.id} className="grid grid-cols-[160px_1fr_120px] items-center gap-3 rounded-xl border border-app-line px-3 py-3">
                <div>
                  <div className="font-medium">{task.accountName}</div>
                  <div className="text-xs text-app-muted">{task.targetNickname}</div>
                </div>
                <div className="truncate text-sm text-app-text">{task.messageContent}</div>
                <div className="justify-self-end">
                  <TaskStatusBadge status={task.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>最近日志</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {logs.slice(0, 8).map(item => (
              <div key={item.id} className="rounded-xl border border-app-line px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <Badge tone={item.level === 'error' ? 'danger' : item.level === 'warn' ? 'warning' : 'neutral'}>{item.type}</Badge>
                  <span className="text-xs text-app-muted">{new Date(item.createdAt).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                </div>
                <div className="mt-2 text-sm">{item.message}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
