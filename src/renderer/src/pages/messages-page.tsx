import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge } from '@renderer/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { DataTable } from '@renderer/components/ui/data-table';
import { useAppStore } from '@renderer/store/app-store';
import type { MessageWithRelations } from '@shared/types';

export function MessagesPage() {
  const messages = useAppStore(state => state.messages);
  const columns = useMemo<ColumnDef<MessageWithRelations>[]>(
    () => [
      { accessorKey: 'accountName', header: '账号' },
      { accessorKey: 'targetNickname', header: '会话' },
      {
        accessorKey: 'direction',
        header: '方向',
        cell: info => <Badge tone={info.getValue<string>() === 'inbound' ? 'info' : 'success'}>{info.getValue<string>()}</Badge>
      },
      {
        accessorKey: 'content',
        header: '内容',
        cell: info => <div className="max-w-[520px] truncate">{info.getValue<string>()}</div>
      },
      {
        accessorKey: 'createdAt',
        header: '时间',
        cell: info => new Date(info.getValue<number>()).toLocaleString('zh-CN', { hour12: false })
      }
    ],
    []
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>消息日志</CardTitle>
      </CardHeader>
      <CardContent>
        <DataTable columns={columns} data={messages} />
      </CardContent>
    </Card>
  );
}
