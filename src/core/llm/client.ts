import { renderTemplate } from '@core/templates/render';
import type { LlmConfigRecord, MessageRecord } from '@shared/types';

export interface LlmGenerateInput {
  config: LlmConfigRecord;
  accountName: string;
  nickname: string;
  recentMessages: MessageRecord[];
  currentMessage: MessageRecord;
}

function buildMessages(input: LlmGenerateInput) {
  const systemPrompt = renderTemplate(input.config.systemPrompt, {
    account_name: input.accountName,
    nickname: input.nickname
  });

  const history = input.recentMessages.slice(-5).map(message => ({
    role: message.direction === 'outbound' ? 'assistant' : 'user',
    content: message.content
  }));

  history.push({
    role: input.currentMessage.direction === 'outbound' ? 'assistant' : 'user',
    content: input.currentMessage.content
  });

  return [{ role: 'system', content: systemPrompt }, ...history];
}

export async function generateReply(input: LlmGenerateInput): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.config.timeoutMs);

  try {
    const response = await fetch(`${input.config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: input.config.model,
        messages: buildMessages(input),
        temperature: input.config.temperature,
        max_tokens: input.config.maxTokens,
        stream: false
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`LLM 请求失败: ${response.status}`);
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('LLM 返回空内容');
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

export async function testLlmConnection(config: LlmConfigRecord): Promise<string> {
  return generateReply({
    config,
    accountName: '测试账号',
    nickname: '测试用户',
    recentMessages: [],
    currentMessage: {
      id: crypto.randomUUID(),
      accountId: crypto.randomUUID(),
      conversationId: crypto.randomUUID(),
      externalMessageId: null,
      direction: 'inbound',
      contentType: 'text',
      content: '请只回复 pong',
      dedupeHash: crypto.randomUUID(),
      sentAt: Date.now(),
      isProcessed: false,
      createdAt: Date.now()
    }
  });
}
