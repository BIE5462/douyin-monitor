import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { accountCreateSchema } from '@shared/schemas';
import type { AccountRecord } from '@shared/types';
import { useAppStore } from '@renderer/store/app-store';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { DataTable } from '@renderer/components/ui/data-table';
import { Input } from '@renderer/components/ui/input';
import { Modal } from '@renderer/components/ui/modal';
import { AccountStatusBadge } from '@renderer/components/status-badge';

type AccountFormInput = {
  name: string;
  pollIntervalSec: number;
  autoStart: boolean;
};

export function AccountsPage() {
  const accounts = useAppStore(state => state.accounts);
  const refreshAccounts = useAppStore(state => state.refreshAccounts);
  const refreshSummary = useAppStore(state => state.refreshSummary);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AccountRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const form = useForm<AccountFormInput>({
    resolver: zodResolver(accountCreateSchema),
    defaultValues: {
      name: '',
      pollIntervalSec: 20,
      autoStart: true
    }
  });

  useEffect(() => {
    if (accounts.length === 0) {
      if (selected) {
        setSelected(null);
      }
      return;
    }

    if (!selected) {
      if (accounts.length === 1) {
        setSelected(accounts[0]);
      }
      return;
    }

    const nextSelected = accounts.find(account => account.id === selected.id);
    if (!nextSelected) {
      setSelected(accounts[0]);
      return;
    }

    if (nextSelected !== selected) {
      setSelected(nextSelected);
    }
  }, [accounts, selected]);

  const columns = useMemo<ColumnDef<AccountRecord>[]>(
    () => [
      {
        accessorKey: 'name',
        header: '账号名称',
        cell: info => (
          <button className="font-medium text-app-text hover:text-app-coral" onClick={() => setSelected(info.row.original)}>
            {info.getValue<string>()}
          </button>
        )
      },
      {
        accessorKey: 'douyinDisplayName',
        header: '抖音展示名',
        cell: info => info.getValue<string>() || '未登录'
      },
      {
        accessorKey: 'pollIntervalSec',
        header: '轮询',
        cell: info => `${info.getValue<number>()} 秒`
      },
      {
        accessorKey: 'status',
        header: '状态',
        cell: info => <AccountStatusBadge status={info.getValue<AccountRecord['status']>()} />
      },
      {
        id: 'actions',
        header: '快捷操作',
        cell: info => {
          const account = info.row.original;
          const isRunning = account.status === 'running';
          const reloginKey = `relogin:${account.id}`;
          const toggleKey = `${isRunning ? 'stop' : 'start'}:${account.id}`;

          return (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={busyAction === reloginKey}
                onClick={() => {
                  setSelected(account);
                  void runAction('relogin', account.id);
                }}
              >
                {busyAction === reloginKey ? '登录中...' : '扫码登录'}
              </Button>
              <Button
                size="sm"
                disabled={busyAction === toggleKey}
                onClick={() => {
                  setSelected(account);
                  void runAction(isRunning ? 'stop' : 'start', account.id);
                }}
              >
                {busyAction === toggleKey ? '处理中...' : isRunning ? '停止监控' : '启动监控'}
              </Button>
            </div>
          );
        }
      }
    ],
    [busyAction]
  );

  const handleCreate = form.handleSubmit(async values => {
    setActionError(null);
    setBusyAction('create');
    try {
      await window.desktopApi.accounts.create(values);
      await refreshAccounts();
      await refreshSummary();
      form.reset();
      setOpen(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '创建账号失败');
    } finally {
      setBusyAction(null);
    }
  });

  const runAction = async (action: 'start' | 'stop' | 'relogin' | 'remove', accountId: string) => {
    setActionError(null);
    setBusyAction(`${action}:${accountId}`);
    try {
      await window.desktopApi.accounts[action]({ accountId });
      await refreshAccounts();
      await refreshSummary();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '账号操作失败');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="grid grid-cols-[1.4fr_0.8fr] gap-6">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle>账号列表</CardTitle>
              <div className="text-sm text-app-muted">先新增账号，再直接在表格右侧执行扫码登录或启动监控。</div>
            </div>
            <Button onClick={() => setOpen(true)}>新增账号</Button>
          </div>
        </CardHeader>
        <CardContent>
          {actionError ? (
            <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{actionError}</div>
          ) : null}
          {accounts.length > 0 ? (
            <DataTable columns={columns} data={accounts} />
          ) : (
            <div className="rounded-2xl border border-dashed border-app-line bg-stone-50 p-8">
              <div className="text-lg font-semibold text-app-text">还没有抖音账号</div>
              <div className="mt-2 max-w-xl text-sm leading-6 text-app-muted">
                第一步先创建账号条目，第二步扫码登录抖音，第三步启动监控。登录态会保存在本机独立 profile 中。
              </div>
              <div className="mt-5">
                <Button onClick={() => setOpen(true)}>新增第一个账号</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>账号详情</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {selected ? (
            <>
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-[0.24em] text-app-muted">展示</div>
                <div className="text-2xl font-semibold">{selected.name}</div>
                <div className="text-sm text-app-muted">{selected.douyinDisplayName || '请先扫码登录'}</div>
              </div>
              <div className="flex items-center gap-2">
                <AccountStatusBadge status={selected.status} />
                <span className="text-xs text-app-muted">轮询 {selected.pollIntervalSec}s</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  disabled={busyAction === `relogin:${selected.id}`}
                  onClick={() => void runAction('relogin', selected.id)}
                >
                  {busyAction === `relogin:${selected.id}` ? '登录中...' : '扫码登录'}
                </Button>
                <Button disabled={busyAction === `start:${selected.id}`} onClick={() => void runAction('start', selected.id)}>
                  {busyAction === `start:${selected.id}` ? '启动中...' : '启动监控'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={busyAction === `stop:${selected.id}`}
                  onClick={() => void runAction('stop', selected.id)}
                >
                  {busyAction === `stop:${selected.id}` ? '停止中...' : '停止监控'}
                </Button>
                <Button
                  variant="danger"
                  disabled={busyAction === `remove:${selected.id}`}
                  onClick={() => void runAction('remove', selected.id)}
                >
                  {busyAction === `remove:${selected.id}` ? '删除中...' : '删除账号'}
                </Button>
              </div>
              <div className="rounded-2xl border border-app-line bg-stone-50 p-4 text-sm text-app-muted">
                该账号使用独立 Playwright profile 存储登录态。首次登录会拉起真实浏览器扫码。
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-app-line p-8 text-center text-sm text-app-muted">
              {accounts.length > 0 ? '点击左侧账号名称查看详情，或直接使用表格中的快捷操作。' : '请先新增账号，然后再扫码登录并启动监控。'}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={open} title="新增抖音账号" onClose={() => setOpen(false)}>
        <form className="space-y-4" onSubmit={handleCreate}>
          <div>
            <div className="mb-2 text-sm font-medium">账号名称</div>
            <Input placeholder="例如：服饰店-客服1" {...form.register('name')} />
          </div>
          <div>
            <div className="mb-2 text-sm font-medium">轮询间隔（秒）</div>
            <Input type="number" min={15} max={30} {...form.register('pollIntervalSec', { valueAsNumber: true })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register('autoStart')} />
            自动启动监控
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              取消
            </Button>
            <Button disabled={busyAction === 'create'} type="submit">
              {busyAction === 'create' ? '创建中...' : '创建账号'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
