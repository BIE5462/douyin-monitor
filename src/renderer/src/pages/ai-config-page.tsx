import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { llmConfigSchema } from '@shared/schemas';
import type { LlmConfigRecord } from '@shared/types';
import { useAppStore } from '@renderer/store/app-store';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { Input } from '@renderer/components/ui/input';
import { Textarea } from '@renderer/components/ui/textarea';
import { Badge } from '@renderer/components/ui/badge';

type AiConfigForm = Omit<LlmConfigRecord, 'id' | 'updatedAt'>;

export function AiConfigPage() {
  const config = useAppStore(state => state.llmConfig);
  const refresh = useAppStore(state => state.refreshLlmConfig);
  const [result, setResult] = useState('');
  const form = useForm<AiConfigForm>({
    resolver: zodResolver(llmConfigSchema),
    defaultValues: config ?? {
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      systemPrompt: '你是一个抖音私信客服助手，请用简洁、礼貌、自然的中文回复。',
      temperature: 0.7,
      maxTokens: 512,
      timeoutMs: 20000,
      enabled: false
    }
  });

  useEffect(() => {
    if (config) {
      form.reset({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        systemPrompt: config.systemPrompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        timeoutMs: config.timeoutMs,
        enabled: config.enabled
      });
    }
  }, [config, form]);

  const save = form.handleSubmit(async values => {
    await window.desktopApi.llm.save(values);
    await refresh();
    setResult('配置已保存');
  });

  const testConnection = form.handleSubmit(async values => {
    const response = await window.desktopApi.llm.testConnection(values);
    setResult(response.result);
  });

  return (
    <div className="grid grid-cols-[1fr_360px] gap-6">
      <Card>
        <CardHeader>
          <CardTitle>OpenAI 兼容接口配置</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={save}>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="mb-2 text-sm font-medium">Base URL</div>
                <Input {...form.register('baseUrl')} />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">Model</div>
                <Input {...form.register('model')} />
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">API Key</div>
              <Input type="password" {...form.register('apiKey')} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <div className="mb-2 text-sm font-medium">Temperature</div>
                <Input type="number" step="0.1" {...form.register('temperature', { valueAsNumber: true })} />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">Max Tokens</div>
                <Input type="number" {...form.register('maxTokens', { valueAsNumber: true })} />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">Timeout</div>
                <Input type="number" {...form.register('timeoutMs', { valueAsNumber: true })} />
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">System Prompt</div>
              <Textarea {...form.register('systemPrompt')} className="min-h-[220px]" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...form.register('enabled')} />
              启用 AI 自动回复
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={() => void testConnection()}>
                测试连接
              </Button>
              <Button type="submit">保存配置</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>测试结果</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Badge tone={result ? 'success' : 'neutral'}>{result ? '已返回结果' : '尚未测试'}</Badge>
          <div className="rounded-2xl border border-app-line bg-stone-50 p-4 text-sm leading-6 text-app-text">{result || '点击“测试连接”后显示返回内容。'}</div>
        </CardContent>
      </Card>
    </div>
  );
}
