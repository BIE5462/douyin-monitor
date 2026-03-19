import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { TaskWithRelations } from '@shared/types';
import { useAppStore } from '@renderer/store/app-store';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { DataTable } from '@renderer/components/ui/data-table';
import { TaskStatusBadge } from '@renderer/components/status-badge';

export function TasksPage() {
  const tasks = useAppStore(state => state.tasks);
  const refresh = useAppStore(state => state.refreshTasks);
  const [selected, setSelected] = useState<TaskWithRelations | null>(null);

  const columns = useMemo<ColumnDef<TaskWithRelations>[]>(
    () => [
      {
        accessorKey: 'accountName',
        header: '账号'
      },
      {
        accessorKey: 'targetNickname',
        header: '会话',
        cell: info => (
          <button className="font-medium hover:text-app-coral" onClick={() => setSelected(info.row.original)}>
            {info.getValue<string>()}
          </button>
        )
      },
      {
        accessorKey: 'messageContent',
        header: '原消息',
        cell: info => <div className="max-w-[380px] truncate">{info.getValue<string>()}</div>
      },
      {
        accessorKey: 'status',
        header: '状态',
        cell: info => <TaskStatusBadge status={info.getValue<TaskWithRelations['status']>()} />
      }
    ],
    []
  );

  const generateDraft = async () => {
    if (!selected) {
      return;
    }
    await window.desktopApi.tasks.generateDraft({ taskId: selected.id });
    await refresh();
  };

  const sendDraft = async () => {
    if (!selected) {
      return;
    }
    await window.desktopApi.tasks.sendDraft({ taskId: selected.id });
    await refresh();
  };

  return (
    <div className="grid grid-cols-[1.1fr_0.9fr] gap-6">
      <Card>
        <CardHeader>
          <CardTitle>待处理与发送任务</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={tasks} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>任务详情</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {selected ? (
            <>
              <TaskStatusBadge status={selected.status} />
              <div>
                <div className="text-xs uppercase tracking-[0.24em] text-app-muted">原消息</div>
                <div className="mt-2 rounded-2xl border border-app-line bg-stone-50 p-4 text-sm">{selected.messageContent}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.24em] text-app-muted">建议回复</div>
                <div className="mt-2 rounded-2xl border border-app-line bg-white p-4 text-sm">{selected.draftReply || '尚未生成 AI 草稿'}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => void generateDraft()}>
                  生成 AI 草稿
                </Button>
                <Button onClick={() => void sendDraft()}>一键发送</Button>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-app-line p-8 text-center text-sm text-app-muted">点击左侧会话查看任务详情</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
