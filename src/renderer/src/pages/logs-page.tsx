import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { Badge } from '@renderer/components/ui/badge';
import { useAppStore } from '@renderer/store/app-store';

export function LogsPage() {
  const logs = useAppStore(state => state.logs);

  return (
    <Card>
      <CardHeader>
        <CardTitle>运行日志</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {logs.map(item => (
          <div key={item.id} className="rounded-2xl border border-app-line bg-white px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge tone={item.level === 'error' ? 'danger' : item.level === 'warn' ? 'warning' : 'neutral'}>{item.level}</Badge>
                <Badge tone="info">{item.type}</Badge>
              </div>
              <div className="text-xs text-app-muted">{new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}</div>
            </div>
            <div className="mt-3 text-sm leading-6">{item.message}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
