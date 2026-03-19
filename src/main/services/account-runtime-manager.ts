import { fork, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import log from 'electron-log';
import { generateReply } from '@core/llm/client';
import { matchReplyRule } from '@core/rules/engine';
import { renderTemplate } from '@core/templates/render';
import { APP_EVENT } from '@shared/constants';
import type {
  AccountRecord,
  MessageRecord,
  OperationLogRecord,
  ReplyTaskRecord,
  SessionSnapshot,
  WorkerHeartbeatPayload,
  WorkerSendPayload,
  WorkerStartPayload
} from '@shared/types';
import type { AppPaths } from '@main/store/app-paths';
import { AppDatabase } from '@main/store/database';

type EmitEvent = (name: string, payload: unknown) => void;

interface PendingCommand {
  resolve: (value: { ok: boolean; detail: string }) => void;
  reject: (reason?: unknown) => void;
}

interface WorkerHandle {
  process: ChildProcess;
  pendingCommands: Map<string, PendingCommand>;
}

export class AccountRuntimeManager {
  private readonly workers = new Map<string, WorkerHandle>();

  constructor(
    private readonly db: AppDatabase,
    private readonly paths: AppPaths,
    public emitEvent: EmitEvent
  ) {}

  async startAccount(accountId: string) {
    const account = this.db.getAccount(accountId);
    if (!account || this.workers.has(accountId)) {
      return;
    }

    const workerFile = fileURLToPath(new URL('./workers/account-worker.cjs', import.meta.url));
    const child = fork(workerFile, [], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
    const handle: WorkerHandle = { process: child, pendingCommands: new Map() };
    this.workers.set(accountId, handle);

    child.on('message', message => {
      void this.handleWorkerMessage(accountId, message as { type: string; payload: any }).catch(error => {
        const detail = error instanceof Error ? error.message : String(error);
        log.error('处理 Worker 消息失败', { accountId, detail, rawMessage: message });
        this.writeLog(accountId, 'monitor', 'error', '处理 Worker 消息失败', { detail, rawMessage: message });
        this.emitEvent(APP_EVENT.WORKER_ERROR, { accountId, message: detail });
      });
    });
    child.on('exit', code => {
      this.workers.delete(accountId);
      this.db.updateAccount(accountId, { status: code === 0 ? 'offline' : 'error' });
      this.emitEvent(APP_EVENT.ACCOUNT_STATUS_CHANGED, { accountId, status: code === 0 ? 'offline' : 'error' });
    });

    const payload: WorkerStartPayload = {
      accountId,
      profilePath: account.profilePath,
      pollIntervalSec: account.pollIntervalSec,
      screenshotsPath: this.paths.screenshotsDir
    };
    child.send({ type: 'start', payload });
  }

  async stopAccount(accountId: string) {
    const handle = this.workers.get(accountId);
    if (!handle) {
      this.db.updateAccount(accountId, { status: 'offline' });
      return;
    }

    handle.process.send({ type: 'stop' });
    handle.process.kill();
    this.workers.delete(accountId);
    this.db.updateAccount(accountId, { status: 'offline' });
    this.emitEvent(APP_EVENT.ACCOUNT_STATUS_CHANGED, { accountId, status: 'offline' });
  }

  async sendMessage(accountId: string, targetNickname: string, content: string) {
    if (!this.workers.has(accountId)) {
      await this.startAccount(accountId);
    }
    const handle = this.workers.get(accountId);
    if (!handle) {
      throw new Error('账号 Worker 未就绪');
    }

    const commandId = crypto.randomUUID();
    const payload: WorkerSendPayload = { commandId, targetNickname, content };
    return new Promise<{ ok: boolean; detail: string }>((resolve, reject) => {
      handle.pendingCommands.set(commandId, { resolve, reject });
      handle.process.send({ type: 'send-message', payload });
    });
  }

  private async handleWorkerMessage(accountId: string, message: { type: string; payload: any }) {
    switch (message.type) {
      case 'status':
        this.db.updateAccount(accountId, {
          status: message.payload.status,
          douyinDisplayName: message.payload.displayName ?? null,
          lastLoginAt: message.payload.loggedInAt ?? null
        });
        this.emitEvent(APP_EVENT.ACCOUNT_STATUS_CHANGED, { accountId, ...message.payload });
        return;
      case 'heartbeat':
        this.db.updateAccount(accountId, { lastHeartbeatAt: (message.payload as WorkerHeartbeatPayload).at });
        this.emitEvent(APP_EVENT.ACCOUNT_HEARTBEAT, message.payload);
        return;
      case 'sessions':
        await this.handleSessions(accountId, message.payload.sessions as SessionSnapshot[]);
        return;
      case 'command-result': {
        const payload = message.payload as { commandId: string; ok: boolean; detail: string };
        const handle = this.workers.get(accountId);
        const pending = handle?.pendingCommands.get(payload.commandId);
        if (pending) {
          pending.resolve({ ok: payload.ok, detail: payload.detail });
          handle?.pendingCommands.delete(payload.commandId);
        }
        return;
      }
      case 'log': {
        const payload = message.payload as { level: 'info' | 'warn' | 'error'; message: string; meta?: unknown };
        this.writeLog(accountId, payload.level === 'error' ? 'error' : 'monitor', payload.level, payload.message, payload.meta);
        if (payload.level === 'error') {
          this.emitEvent(APP_EVENT.WORKER_ERROR, { accountId, message: payload.message });
        }
        return;
      }
      default:
        return;
    }
  }

  private async handleSessions(accountId: string, sessions: SessionSnapshot[]) {
    const account = this.db.getAccount(accountId);
    if (!account) {
      return;
    }

    for (const session of sessions) {
      const conversation = this.db.upsertConversation({
        accountId,
        douyinConversationId: session.conversationKey,
        targetNickname: session.targetNickname,
        previewText: session.previewText,
        lastInboundAt: Date.now()
      });
      const dedupeHash = Buffer.from(`${accountId}:${session.conversationKey}:${session.previewText}:${session.timeText}`).toString('base64');
      const inserted = this.db.insertMessageIfNew({
        accountId,
        conversationId: conversation.id,
        externalMessageId: null,
        direction: 'inbound',
        contentType: 'text',
        content: session.previewText,
        dedupeHash,
        sentAt: Date.now()
      });

      if (inserted.created) {
        this.emitEvent(APP_EVENT.MESSAGE_RECEIVED, {
          accountId,
          conversationId: conversation.id,
          nickname: session.targetNickname,
          content: session.previewText
        });
        this.writeLog(accountId, 'monitor', 'info', `检测到新消息：${session.targetNickname} - ${session.previewText}`);
        await this.processInboundMessage(account, conversation, inserted.record);
      }
    }
  }

  private async processInboundMessage(account: AccountRecord, conversation: any, message: MessageRecord) {
    const rules = this.db.listRules();
    const matchedRule = matchReplyRule(rules, account, message);

    if (!matchedRule) {
      const task = this.createTask(account.id, conversation.id, message.id, 'manual_fallback', 'pending', '', '未命中任何规则');
      this.emitEvent(APP_EVENT.TASK_UPDATED, task);
      return;
    }

    if (matchedRule.replyMode === 'manual_only') {
      const task = this.createTask(account.id, conversation.id, message.id, 'manual_fallback', 'pending', '', '规则要求人工处理');
      this.emitEvent(APP_EVENT.TASK_UPDATED, task);
      return;
    }

    if (matchedRule.replyMode === 'preset') {
      const draftReply = renderTemplate(matchedRule.templateText, {
        nickname: conversation.targetNickname,
        latest_message: message.content,
        account_name: account.name
      });
      await this.sendAutomatedReply(account.id, conversation.id, message.id, draftReply, 'rule');
      return;
    }

    try {
      const llmConfig = this.db.getLlmConfig();
      if (!llmConfig.enabled || !llmConfig.apiKey) {
        throw new Error('未启用 AI 配置');
      }

      const recentMessages = this.db.getRecentMessagesForConversation(conversation.id, 5).reverse();
      const draftReply = await generateReply({
        config: llmConfig,
        accountName: account.name,
        nickname: conversation.targetNickname,
        recentMessages,
        currentMessage: message
      });

      await this.sendAutomatedReply(account.id, conversation.id, message.id, draftReply, 'ai');
    } catch (error) {
      const task = this.createTask(
        account.id,
        conversation.id,
        message.id,
        'ai',
        'pending',
        '',
        error instanceof Error ? error.message : 'AI 生成失败'
      );
      this.emitEvent(APP_EVENT.TASK_UPDATED, task);
      this.writeLog(account.id, 'ai', 'warn', 'AI 自动回复失败，已转待处理', {
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  private async sendAutomatedReply(
    accountId: string,
    conversationId: string,
    messageId: string,
    draftReply: string,
    source: ReplyTaskRecord['source']
  ) {
    const conversation = this.db.getConversation(conversationId);
    if (!conversation) {
      return;
    }

    const task = this.createTask(accountId, conversationId, messageId, source, 'sending', draftReply, null);
    this.emitEvent(APP_EVENT.TASK_UPDATED, task);

    try {
      const result = await this.sendMessage(accountId, conversation.targetNickname, draftReply);
      if (!result.ok) {
        throw new Error(result.detail);
      }
      this.db.updateTask(task.id, { status: 'sent', processedAt: Date.now(), failureReason: null });
      this.db.updateMessageProcessed(messageId, true);
      this.db.insertMessageIfNew({
        accountId,
        conversationId,
        externalMessageId: null,
        direction: 'outbound',
        contentType: 'text',
        content: draftReply,
        dedupeHash: Buffer.from(`${accountId}:${conversationId}:out:${draftReply}:${Date.now()}`).toString('base64'),
        sentAt: Date.now(),
        isProcessed: true
      });
      this.emitEvent(APP_EVENT.TASK_UPDATED, { ...task, status: 'sent', processedAt: Date.now() });
      this.writeLog(accountId, 'send', 'info', `已自动发送回复给 ${conversation.targetNickname}`);
    } catch (error) {
      this.db.updateTask(task.id, {
        status: 'failed',
        failureReason: error instanceof Error ? error.message : '发送失败',
        processedAt: Date.now()
      });
      this.emitEvent(APP_EVENT.TASK_UPDATED, { ...task, status: 'failed' });
      this.writeLog(accountId, 'send', 'error', '自动发送失败', {
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  createTask(
    accountId: string,
    conversationId: string,
    messageId: string,
    source: ReplyTaskRecord['source'],
    status: ReplyTaskRecord['status'],
    draftReply: string,
    failureReason: string | null
  ) {
    const task: ReplyTaskRecord = {
      id: crypto.randomUUID(),
      accountId,
      conversationId,
      messageId,
      source,
      status,
      draftReply,
      failureReason,
      processedAt: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    this.db.createTask(task);
    return task;
  }

  writeLog(
    accountId: string | null,
    type: OperationLogRecord['type'],
    level: OperationLogRecord['level'],
    message: string,
    payload?: unknown
  ) {
    log[level](message, payload ?? '');
    const record: OperationLogRecord = {
      id: crypto.randomUUID(),
      accountId,
      type,
      level,
      message,
      payloadJson: payload ? JSON.stringify(payload) : null,
      createdAt: Date.now()
    };
    this.db.addLog(record);
    this.emitEvent(APP_EVENT.LOG_APPENDED, record);
  }
}
