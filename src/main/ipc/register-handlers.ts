import { join } from 'node:path';
import { ipcMain } from 'electron';
import { generateReply, testLlmConnection } from '@core/llm/client';
import {
  accountCreateSchema,
  accountIdSchema,
  llmConfigSchema,
  paginationSchema,
  ruleUpsertSchema,
  taskGenerateSchema,
  taskSendSchema
} from '@shared/schemas';
import type { AppPaths } from '@main/store/app-paths';
import { AppDatabase } from '@main/store/database';
import { AccountRuntimeManager } from '@main/services/account-runtime-manager';

export function registerIpcHandlers(db: AppDatabase, runtimeManager: AccountRuntimeManager, paths: AppPaths) {
  ipcMain.handle('accounts.list', () => db.listAccounts());
  ipcMain.handle('accounts.create', (_, payload) => {
    const input = accountCreateSchema.parse(payload);
    const id = crypto.randomUUID();
    return db.createAccount({
      id,
      name: input.name,
      profilePath: join(paths.profilesDir, id),
      pollIntervalSec: input.pollIntervalSec,
      autoStart: input.autoStart
    });
  });
  ipcMain.handle('accounts.start', async (_, payload) => {
    const { accountId } = accountIdSchema.parse(payload);
    await runtimeManager.startAccount(accountId);
    return { ok: true };
  });
  ipcMain.handle('accounts.stop', async (_, payload) => {
    const { accountId } = accountIdSchema.parse(payload);
    await runtimeManager.stopAccount(accountId);
    return { ok: true };
  });
  ipcMain.handle('accounts.relogin', async (_, payload) => {
    const { accountId } = accountIdSchema.parse(payload);
    const account = db.getAccount(accountId);
    if (!account) {
      throw new Error('账号不存在');
    }
    db.updateAccount(accountId, { status: 'logging_in' });
    const { DouyinClient } = await import('@core/douyin/client');
    const client = new DouyinClient({
      profilePath: account.profilePath,
      screenshotsPath: paths.screenshotsDir
    });
    const result = await client.login();
    db.updateAccount(accountId, {
      status: 'offline',
      douyinDisplayName: result.displayName,
      lastLoginAt: Date.now()
    });
    await client.close();
    return { ok: true, displayName: result.displayName };
  });
  ipcMain.handle('accounts.remove', async (_, payload) => {
    const { accountId } = accountIdSchema.parse(payload);
    await runtimeManager.stopAccount(accountId);
    db.removeAccount(accountId);
    return { ok: true };
  });

  ipcMain.handle('rules.list', () => db.listRules());
  ipcMain.handle('rules.save', (_, payload) => {
    const input = ruleUpsertSchema.parse(payload);
    const timestamp = Date.now();
    return db.upsertRule({
      id: input.id ?? crypto.randomUUID(),
      name: input.name,
      enabled: input.enabled,
      accountScope: input.accountScope,
      priority: input.priority,
      keywordMode: 'contains',
      keywords: input.keywords,
      activeHours: input.activeHours,
      replyMode: input.replyMode,
      templateText: input.templateText,
      createdAt: timestamp,
      updatedAt: timestamp
    });
  });
  ipcMain.handle('rules.delete', (_, payload) => {
    const { accountId: ruleId } = accountIdSchema.parse(payload);
    db.deleteRule(ruleId);
    return { ok: true };
  });

  ipcMain.handle('llm.get', () => db.getLlmConfig());
  ipcMain.handle('llm.save', (_, payload) => {
    const input = llmConfigSchema.parse(payload);
    return db.saveLlmConfig({ id: 'global', ...input, updatedAt: Date.now() });
  });
  ipcMain.handle('llm.testConnection', async (_, payload) => {
    const input = llmConfigSchema.parse(payload);
    const result = await testLlmConnection({ id: 'global', ...input, updatedAt: Date.now() });
    return { ok: true, result };
  });

  ipcMain.handle('messages.list', (_, payload) => {
    const parsed = paginationSchema.parse(payload ?? {});
    return db.listMessages(parsed.accountId, parsed.limit);
  });
  ipcMain.handle('tasks.list', () => db.listTasks());
  ipcMain.handle('logs.list', (_, payload) => {
    const parsed = paginationSchema.parse(payload ?? {});
    return db.listLogs(parsed.limit);
  });
  ipcMain.handle('dashboard.summary', () => db.getDashboardSummary());

  ipcMain.handle('tasks.generateDraft', async (_, payload) => {
    const { taskId } = taskGenerateSchema.parse(payload);
    const task = db.getTask(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    const account = db.getAccount(task.accountId);
    const conversation = db.getConversation(task.conversationId);
    const message = db.listMessages(undefined, 500).find(item => item.id === task.messageId);
    if (!account || !conversation || !message) {
      throw new Error('任务关联数据不完整');
    }

    const llmConfig = db.getLlmConfig();
    if (!llmConfig.enabled || !llmConfig.apiKey) {
      throw new Error('当前未启用 AI 配置');
    }

    const recentMessages = db.getRecentMessagesForConversation(task.conversationId, 5).reverse();
    const nextDraft = await generateReply({
      config: llmConfig,
      accountName: account.name,
      nickname: conversation.targetNickname,
      recentMessages,
      currentMessage: {
        id: message.id,
        accountId: message.accountId,
        conversationId: message.conversationId,
        externalMessageId: message.externalMessageId,
        direction: message.direction,
        contentType: message.contentType,
        content: message.content,
        dedupeHash: message.dedupeHash,
        sentAt: message.sentAt,
        isProcessed: message.isProcessed,
        createdAt: message.createdAt
      }
    });

    db.updateTask(taskId, { draftReply: nextDraft, status: 'draft_ready' });
    return { ok: true, draftReply: nextDraft };
  });

  ipcMain.handle('tasks.sendDraft', async (_, payload) => {
    const { taskId } = taskSendSchema.parse(payload);
    const task = db.getTask(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }
    const account = db.getAccount(task.accountId);
    const conversation = db.getConversation(task.conversationId);
    if (!account || !conversation) {
      throw new Error('任务关联账号或会话不存在');
    }

    db.updateTask(taskId, { status: 'sending' });
    const result = await runtimeManager.sendMessage(account.id, conversation.targetNickname, task.draftReply);
    if (!result.ok) {
      db.updateTask(taskId, { status: 'failed', failureReason: result.detail, processedAt: Date.now() });
      throw new Error(result.detail);
    }
    db.updateTask(taskId, { status: 'sent', processedAt: Date.now(), failureReason: null });
    return { ok: true };
  });
}
