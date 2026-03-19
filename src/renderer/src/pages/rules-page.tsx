import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { ruleUpsertSchema } from '@shared/schemas';
import { RULE_MODE_LABEL } from '@shared/constants';
import type { ReplyRuleRecord } from '@shared/types';
import { useAppStore } from '@renderer/store/app-store';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { DataTable } from '@renderer/components/ui/data-table';
import { Input } from '@renderer/components/ui/input';
import { Textarea } from '@renderer/components/ui/textarea';

type RuleForm = {
  id?: string;
  name: string;
  enabled: boolean;
  accountScope: string[];
  priority: number;
  keywords: string[];
  activeHours: { days: number[]; start: string; end: string } | null;
  replyMode: 'preset' | 'ai' | 'manual_only';
  templateText: string;
};

const emptyRule: RuleForm = {
  name: '',
  enabled: true,
  accountScope: [],
  priority: 100,
  keywords: [''],
  activeHours: null,
  replyMode: 'preset',
  templateText: '你好，已收到你的消息：{{latest_message}}'
};

export function RulesPage() {
  const rules = useAppStore(state => state.rules);
  const refreshRules = useAppStore(state => state.refreshRules);
  const [selected, setSelected] = useState<ReplyRuleRecord | null>(null);
  const form = useForm<RuleForm>({
    resolver: zodResolver(ruleUpsertSchema),
    defaultValues: emptyRule
  });

  useEffect(() => {
    if (selected) {
      form.reset(selected);
    }
  }, [selected, form]);

  const columns = useMemo<ColumnDef<ReplyRuleRecord>[]>(
    () => [
      {
        accessorKey: 'name',
        header: '规则名称',
        cell: info => (
          <button className="font-medium hover:text-app-coral" onClick={() => setSelected(info.row.original)}>
            {info.getValue<string>()}
          </button>
        )
      },
      {
        accessorKey: 'priority',
        header: '优先级'
      },
      {
        accessorKey: 'replyMode',
        header: '模式',
        cell: info => RULE_MODE_LABEL[info.getValue<ReplyRuleRecord['replyMode']>()]
      }
    ],
    []
  );

  const submit = form.handleSubmit(async values => {
    const payload = {
      ...values,
      keywords: values.keywords.filter(Boolean)
    };
    const saved = await window.desktopApi.rules.save(payload);
    setSelected(saved);
    await refreshRules();
  });

  const handleDelete = async () => {
    if (!selected) {
      return;
    }
    await window.desktopApi.rules.delete({ accountId: selected.id });
    setSelected(null);
    form.reset(emptyRule);
    await refreshRules();
  };

  return (
    <div className="grid grid-cols-[0.95fr_1.05fr] gap-6">
      <Card>
        <CardHeader>
          <CardTitle>规则列表</CardTitle>
          <Button variant="secondary" onClick={() => { setSelected(null); form.reset(emptyRule); }}>
            新建规则
          </Button>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={rules} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{selected ? '编辑规则' : '新建规则'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="mb-2 text-sm font-medium">规则名称</div>
                <Input {...form.register('name')} />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">优先级</div>
                <Input type="number" {...form.register('priority', { valueAsNumber: true })} />
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">关键词（逗号分隔）</div>
              <Input
                defaultValue={(selected?.keywords ?? []).join(',')}
                onChange={event => form.setValue('keywords', event.target.value.split(',').map(item => item.trim()))}
                placeholder="发货, 优惠, 地址"
              />
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">回复模式</div>
              <select
                className="h-10 w-full rounded-xl border border-app-line bg-white px-3 text-sm"
                value={form.watch('replyMode')}
                onChange={event => form.setValue('replyMode', event.target.value as RuleForm['replyMode'])}
              >
                <option value="preset">预设回复</option>
                <option value="ai">AI 自动生成</option>
                <option value="manual_only">仅转人工</option>
              </select>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">模板或提示文案</div>
              <Textarea {...form.register('templateText')} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...form.register('enabled')} />
              启用此规则
            </label>
            <div className="flex justify-end gap-2">
              {selected && (
                <Button variant="danger" type="button" onClick={() => void handleDelete()}>
                  删除
                </Button>
              )}
              <Button type="submit">保存规则</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
