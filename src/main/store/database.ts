import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic } from 'sql.js';
import { decryptString, encryptString } from '@main/store/secret';
import type {
  AccountRecord,
  ConversationRecord,
  DashboardSummary,
  LlmConfigRecord,
  MessageRecord,
  MessageWithRelations,
  OperationLogRecord,
  ReplyRuleRecord,
  ReplyTaskRecord,
  TaskWithRelations
} from '@shared/types';

const now = () => Date.now();

function toBool(value: unknown) {
  return value === 1 || value === true;
}

function normalizeAccount(row: Record<string, any>): AccountRecord {
  return {
    id: row.id,
    name: row.name,
    douyinDisplayName: row.douyin_display_name ?? null,
    status: row.status,
    profilePath: row.profile_path,
    pollIntervalSec: Number(row.poll_interval_sec),
    autoStart: toBool(row.auto_start),
    lastLoginAt: row.last_login_at ?? null,
    lastHeartbeatAt: row.last_heartbeat_at ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function normalizeConversation(row: Record<string, any>): ConversationRecord {
  return {
    id: row.id,
    accountId: row.account_id,
    douyinConversationId: row.douyin_conversation_id,
    targetNickname: row.target_nickname,
    lastInboundAt: row.last_inbound_at ?? null,
    lastMessagePreview: row.last_message_preview ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function normalizeMessage(row: Record<string, any>): MessageRecord {
  return {
    id: row.id,
    accountId: row.account_id,
    conversationId: row.conversation_id,
    externalMessageId: row.external_message_id ?? null,
    direction: row.direction,
    contentType: row.content_type,
    content: row.content,
    dedupeHash: row.dedupe_hash,
    sentAt: Number(row.sent_at),
    isProcessed: toBool(row.is_processed),
    createdAt: Number(row.created_at)
  };
}

export class AppDatabase {
  private sql!: SqlJsStatic;
  private sqlite!: SqlJsDatabase;

  private constructor(private readonly filePath: string) {}

  static async create(filePath: string) {
    const database = new AppDatabase(filePath);
    await database.initialize();
    return database;
  }

  private async initialize() {
    const require = createRequire(import.meta.url);
    const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
    this.sql = await initSqlJs({
      locateFile: () => wasmPath
    });
    const file = existsSync(this.filePath) ? readFileSync(this.filePath) : undefined;
    this.sqlite = file ? new this.sql.Database(file) : new this.sql.Database();
    this.bootstrap();
    this.persist();
  }

  private bootstrap() {
    this.sqlite.run(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        douyin_display_name TEXT,
        status TEXT NOT NULL,
        profile_path TEXT NOT NULL,
        poll_interval_sec INTEGER NOT NULL,
        auto_start INTEGER NOT NULL,
        last_login_at INTEGER,
        last_heartbeat_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        douyin_conversation_id TEXT NOT NULL,
        target_nickname TEXT NOT NULL,
        last_inbound_at INTEGER,
        last_message_preview TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        UNIQUE(account_id, douyin_conversation_id)
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        external_message_id TEXT,
        direction TEXT NOT NULL,
        content_type TEXT NOT NULL,
        content TEXT NOT NULL,
        dedupe_hash TEXT NOT NULL UNIQUE,
        sent_at INTEGER NOT NULL,
        is_processed INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reply_rules (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        enabled INTEGER NOT NULL,
        account_scope_json TEXT NOT NULL,
        priority INTEGER NOT NULL,
        keyword_mode TEXT NOT NULL,
        keywords_json TEXT NOT NULL,
        active_hours_json TEXT,
        reply_mode TEXT NOT NULL,
        template_text TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS llm_config (
        id TEXT PRIMARY KEY,
        base_url TEXT NOT NULL,
        api_key_ciphertext TEXT NOT NULL,
        model TEXT NOT NULL,
        system_prompt TEXT NOT NULL,
        temperature_milli INTEGER NOT NULL,
        max_tokens INTEGER NOT NULL,
        timeout_ms INTEGER NOT NULL,
        enabled INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reply_tasks (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        message_id TEXT NOT NULL,
        source TEXT NOT NULL,
        status TEXT NOT NULL,
        draft_reply TEXT NOT NULL,
        failure_reason TEXT,
        processed_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS operation_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT,
        type TEXT NOT NULL,
        level TEXT NOT NULL,
        message TEXT NOT NULL,
        payload_json TEXT,
        created_at INTEGER NOT NULL
      );
    `);
  }

  private persist() {
    writeFileSync(this.filePath, Buffer.from(this.sqlite.export()));
  }

  private normalizeParams(params: any[] = []) {
    return params.map(param => (param === undefined ? null : param));
  }

  private run(query: string, params: any[] = []) {
    this.sqlite.run(query, this.normalizeParams(params));
    this.persist();
  }

  private all<T extends Record<string, any>>(query: string, params: any[] = []): T[] {
    const stmt = this.sqlite.prepare(query, this.normalizeParams(params));
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    stmt.free();
    return rows;
  }

  private get<T extends Record<string, any>>(query: string, params: any[] = []): T | null {
    return this.all<T>(query, params)[0] ?? null;
  }

  listAccounts(): AccountRecord[] {
    return this.all<Record<string, any>>(`SELECT * FROM accounts ORDER BY updated_at DESC`).map(normalizeAccount);
  }

  getAccount(accountId: string): AccountRecord | null {
    const row = this.get<Record<string, any>>(`SELECT * FROM accounts WHERE id = ?`, [accountId]);
    return row ? normalizeAccount(row) : null;
  }

  createAccount(input: Pick<AccountRecord, 'id' | 'name' | 'profilePath' | 'pollIntervalSec' | 'autoStart'>): AccountRecord {
    const timestamp = now();
    this.run(
      `
        INSERT INTO accounts (
          id, name, douyin_display_name, status, profile_path, poll_interval_sec, auto_start, last_login_at, last_heartbeat_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [input.id, input.name, null, 'offline', input.profilePath, input.pollIntervalSec, input.autoStart ? 1 : 0, null, null, timestamp, timestamp]
    );
    return this.getAccount(input.id)!;
  }

  updateAccount(accountId: string, patch: Partial<AccountRecord>) {
    const existing = this.getAccount(accountId);
    if (!existing) {
      return;
    }
    const next: AccountRecord = { ...existing, ...patch, updatedAt: now() };
    this.run(
      `
        UPDATE accounts SET
          name = ?, douyin_display_name = ?, status = ?, profile_path = ?, poll_interval_sec = ?, auto_start = ?,
          last_login_at = ?, last_heartbeat_at = ?, updated_at = ?
        WHERE id = ?
      `,
      [
        next.name,
        next.douyinDisplayName,
        next.status,
        next.profilePath,
        next.pollIntervalSec,
        next.autoStart ? 1 : 0,
        next.lastLoginAt,
        next.lastHeartbeatAt,
        next.updatedAt,
        accountId
      ]
    );
  }

  removeAccount(accountId: string) {
    this.run(`DELETE FROM accounts WHERE id = ?`, [accountId]);
  }

  upsertConversation(payload: {
    accountId: string;
    douyinConversationId: string;
    targetNickname: string;
    previewText: string;
    lastInboundAt: number;
  }): ConversationRecord {
    const existing = this.get<Record<string, any>>(
      `SELECT * FROM conversations WHERE account_id = ? AND douyin_conversation_id = ?`,
      [payload.accountId, payload.douyinConversationId]
    );

    if (existing) {
      this.run(
        `
          UPDATE conversations SET
            target_nickname = ?, last_message_preview = ?, last_inbound_at = ?, updated_at = ?
          WHERE id = ?
        `,
        [payload.targetNickname, payload.previewText, payload.lastInboundAt, now(), existing.id]
      );
      return normalizeConversation(this.get<Record<string, any>>(`SELECT * FROM conversations WHERE id = ?`, [existing.id])!);
    }

    const id = crypto.randomUUID();
    const timestamp = now();
    this.run(
      `
        INSERT INTO conversations (
          id, account_id, douyin_conversation_id, target_nickname, last_inbound_at, last_message_preview, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [id, payload.accountId, payload.douyinConversationId, payload.targetNickname, payload.lastInboundAt, payload.previewText, timestamp, timestamp]
    );
    return normalizeConversation(this.get<Record<string, any>>(`SELECT * FROM conversations WHERE id = ?`, [id])!);
  }

  insertMessageIfNew(payload: Omit<MessageRecord, 'id' | 'createdAt' | 'isProcessed'> & { isProcessed?: boolean }) {
    const existing = this.get<Record<string, any>>(`SELECT * FROM messages WHERE dedupe_hash = ?`, [payload.dedupeHash]);
    if (existing) {
      return { created: false, record: normalizeMessage(existing) };
    }

    const id = crypto.randomUUID();
    this.run(
      `
        INSERT INTO messages (
          id, account_id, conversation_id, external_message_id, direction, content_type, content, dedupe_hash, sent_at, is_processed, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        id,
        payload.accountId,
        payload.conversationId,
        payload.externalMessageId,
        payload.direction,
        payload.contentType,
        payload.content,
        payload.dedupeHash,
        payload.sentAt,
        payload.isProcessed ? 1 : 0,
        now()
      ]
    );
    return { created: true, record: normalizeMessage(this.get<Record<string, any>>(`SELECT * FROM messages WHERE id = ?`, [id])!) };
  }

  updateMessageProcessed(messageId: string, isProcessed: boolean) {
    this.run(`UPDATE messages SET is_processed = ? WHERE id = ?`, [isProcessed ? 1 : 0, messageId]);
  }

  listMessages(accountId?: string, limit = 100): MessageWithRelations[] {
    const rows = accountId
      ? this.all<Record<string, any>>(
          `
            SELECT m.*, a.name AS accountName, c.target_nickname AS targetNickname
            FROM messages m
            JOIN accounts a ON a.id = m.account_id
            JOIN conversations c ON c.id = m.conversation_id
            WHERE m.account_id = ?
            ORDER BY m.created_at DESC
            LIMIT ?
          `,
          [accountId, limit]
        )
      : this.all<Record<string, any>>(
          `
            SELECT m.*, a.name AS accountName, c.target_nickname AS targetNickname
            FROM messages m
            JOIN accounts a ON a.id = m.account_id
            JOIN conversations c ON c.id = m.conversation_id
            ORDER BY m.created_at DESC
            LIMIT ?
          `,
          [limit]
        );

    return rows.map(row => ({
      ...normalizeMessage(row),
      accountName: row.accountName,
      targetNickname: row.targetNickname
    }));
  }

  listRules(): ReplyRuleRecord[] {
    return this.all<Record<string, any>>(`SELECT * FROM reply_rules ORDER BY priority DESC`).map(row => ({
      id: row.id,
      name: row.name,
      enabled: toBool(row.enabled),
      accountScope: JSON.parse(row.account_scope_json),
      priority: Number(row.priority),
      keywordMode: 'contains',
      keywords: JSON.parse(row.keywords_json),
      activeHours: row.active_hours_json ? JSON.parse(row.active_hours_json) : null,
      replyMode: row.reply_mode,
      templateText: row.template_text,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at)
    }));
  }

  upsertRule(rule: ReplyRuleRecord): ReplyRuleRecord {
    const exists = this.get<Record<string, any>>(`SELECT id FROM reply_rules WHERE id = ?`, [rule.id]);
    const updatedAt = now();
    if (exists) {
      this.run(
        `
          UPDATE reply_rules SET
            name = ?, enabled = ?, account_scope_json = ?, priority = ?, keyword_mode = ?, keywords_json = ?, active_hours_json = ?,
            reply_mode = ?, template_text = ?, updated_at = ?
          WHERE id = ?
        `,
        [
          rule.name,
          rule.enabled ? 1 : 0,
          JSON.stringify(rule.accountScope),
          rule.priority,
          'contains',
          JSON.stringify(rule.keywords),
          rule.activeHours ? JSON.stringify(rule.activeHours) : null,
          rule.replyMode,
          rule.templateText,
          updatedAt,
          rule.id
        ]
      );
    } else {
      this.run(
        `
          INSERT INTO reply_rules (
            id, name, enabled, account_scope_json, priority, keyword_mode, keywords_json, active_hours_json, reply_mode, template_text, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          rule.id,
          rule.name,
          rule.enabled ? 1 : 0,
          JSON.stringify(rule.accountScope),
          rule.priority,
          'contains',
          JSON.stringify(rule.keywords),
          rule.activeHours ? JSON.stringify(rule.activeHours) : null,
          rule.replyMode,
          rule.templateText,
          rule.createdAt,
          updatedAt
        ]
      );
    }
    return { ...rule, updatedAt };
  }

  deleteRule(ruleId: string) {
    this.run(`DELETE FROM reply_rules WHERE id = ?`, [ruleId]);
  }

  getLlmConfig(): LlmConfigRecord {
    const row = this.get<Record<string, any>>(`SELECT * FROM llm_config WHERE id = 'global'`);
    if (!row) {
      return {
        id: 'global',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-4o-mini',
        systemPrompt: '你是一个抖音私信客服助手，请用简洁、礼貌、自然的中文回复。',
        temperature: 0.7,
        maxTokens: 512,
        timeoutMs: 20000,
        enabled: false,
        updatedAt: now()
      };
    }

    return {
      id: row.id,
      baseUrl: row.base_url,
      apiKey: decryptString(row.api_key_ciphertext),
      model: row.model,
      systemPrompt: row.system_prompt,
      temperature: Number(row.temperature_milli) / 1000,
      maxTokens: Number(row.max_tokens),
      timeoutMs: Number(row.timeout_ms),
      enabled: toBool(row.enabled),
      updatedAt: Number(row.updated_at)
    };
  }

  saveLlmConfig(config: LlmConfigRecord): LlmConfigRecord {
    const exists = this.get<Record<string, any>>(`SELECT id FROM llm_config WHERE id = 'global'`);
    const updatedAt = now();
    const params = [
      'global',
      config.baseUrl,
      encryptString(config.apiKey),
      config.model,
      config.systemPrompt,
      Math.round(config.temperature * 1000),
      config.maxTokens,
      config.timeoutMs,
      config.enabled ? 1 : 0,
      updatedAt
    ];

    if (exists) {
      this.run(
        `
          UPDATE llm_config SET
            base_url = ?, api_key_ciphertext = ?, model = ?, system_prompt = ?, temperature_milli = ?, max_tokens = ?, timeout_ms = ?, enabled = ?, updated_at = ?
          WHERE id = ?
        `,
        [config.baseUrl, encryptString(config.apiKey), config.model, config.systemPrompt, Math.round(config.temperature * 1000), config.maxTokens, config.timeoutMs, config.enabled ? 1 : 0, updatedAt, 'global']
      );
    } else {
      this.run(
        `
          INSERT INTO llm_config (
            id, base_url, api_key_ciphertext, model, system_prompt, temperature_milli, max_tokens, timeout_ms, enabled, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        params
      );
    }

    return { ...config, id: 'global', updatedAt };
  }

  createTask(task: ReplyTaskRecord) {
    this.run(
      `
        INSERT INTO reply_tasks (
          id, account_id, conversation_id, message_id, source, status, draft_reply, failure_reason, processed_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        task.id,
        task.accountId,
        task.conversationId,
        task.messageId,
        task.source,
        task.status,
        task.draftReply,
        task.failureReason,
        task.processedAt,
        task.createdAt,
        task.updatedAt
      ]
    );
    return task;
  }

  getTask(taskId: string): ReplyTaskRecord | null {
    const row = this.get<Record<string, any>>(`SELECT * FROM reply_tasks WHERE id = ?`, [taskId]);
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      accountId: row.account_id,
      conversationId: row.conversation_id,
      messageId: row.message_id,
      source: row.source,
      status: row.status,
      draftReply: row.draft_reply,
      failureReason: row.failure_reason ?? null,
      processedAt: row.processed_at ?? null,
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at)
    };
  }

  updateTask(taskId: string, patch: Partial<ReplyTaskRecord>) {
    const existing = this.getTask(taskId);
    if (!existing) {
      return;
    }
    const next = { ...existing, ...patch, updatedAt: now() };
    this.run(
      `
        UPDATE reply_tasks SET
          account_id = ?, conversation_id = ?, message_id = ?, source = ?, status = ?, draft_reply = ?, failure_reason = ?, processed_at = ?, updated_at = ?
        WHERE id = ?
      `,
      [next.accountId, next.conversationId, next.messageId, next.source, next.status, next.draftReply, next.failureReason, next.processedAt, next.updatedAt, taskId]
    );
  }

  listTasks(): TaskWithRelations[] {
    return this.all<Record<string, any>>(
      `
        SELECT
          t.*,
          a.name AS accountName,
          c.target_nickname AS targetNickname,
          m.content AS messageContent
        FROM reply_tasks t
        JOIN accounts a ON a.id = t.account_id
        JOIN conversations c ON c.id = t.conversation_id
        JOIN messages m ON m.id = t.message_id
        ORDER BY t.updated_at DESC
        LIMIT 200
      `
    ).map(row => ({
      ...(this.getTask(row.id) as ReplyTaskRecord),
      accountName: row.accountName,
      targetNickname: row.targetNickname,
      messageContent: row.messageContent
    }));
  }

  addLog(entry: OperationLogRecord) {
    this.run(
      `INSERT INTO operation_logs (id, account_id, type, level, message, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [entry.id, entry.accountId, entry.type, entry.level, entry.message, entry.payloadJson, entry.createdAt]
    );
  }

  listLogs(limit = 150): OperationLogRecord[] {
    return this.all<Record<string, any>>(`SELECT * FROM operation_logs ORDER BY created_at DESC LIMIT ?`, [limit]).map(row => ({
      id: row.id,
      accountId: row.account_id ?? null,
      type: row.type,
      level: row.level,
      message: row.message,
      payloadJson: row.payload_json ?? null,
      createdAt: Number(row.created_at)
    }));
  }

  getRecentMessagesForConversation(conversationId: string, limit = 5): MessageRecord[] {
    return this.all<Record<string, any>>(
      `SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?`,
      [conversationId, limit]
    ).map(normalizeMessage);
  }

  getConversation(conversationId: string): ConversationRecord | null {
    const row = this.get<Record<string, any>>(`SELECT * FROM conversations WHERE id = ?`, [conversationId]);
    return row ? normalizeConversation(row) : null;
  }

  getDashboardSummary(): DashboardSummary {
    const count = (query: string, params: any[] = []) => Number(this.get<Record<string, any>>(query, params)?.count ?? 0);
    const summary: DashboardSummary = {
      totalAccounts: count(`SELECT COUNT(*) as count FROM accounts`),
      runningAccounts: count(`SELECT COUNT(*) as count FROM accounts WHERE status = 'running'`),
      expiredAccounts: count(`SELECT COUNT(*) as count FROM accounts WHERE status = 'expired'`),
      pendingTasks: count(`SELECT COUNT(*) as count FROM reply_tasks WHERE status IN ('pending', 'draft_ready')`),
      sentTasks: count(`SELECT COUNT(*) as count FROM reply_tasks WHERE status = 'sent'`),
      failedTasks: count(`SELECT COUNT(*) as count FROM reply_tasks WHERE status = 'failed'`),
      messages24h: count(`SELECT COUNT(*) as count FROM messages WHERE created_at >= ?`, [now() - 86400000]),
      chart: []
    };

    summary.chart = Array.from({ length: 24 }, (_, index) => {
      const start = now() - (23 - index) * 3600000;
      const end = start + 3600000;
      return {
        hour: `${String(new Date(start).getHours()).padStart(2, '0')}:00`,
        inbound: count(`SELECT COUNT(*) as count FROM messages WHERE direction = 'inbound' AND created_at >= ? AND created_at < ?`, [start, end]),
        outbound: count(`SELECT COUNT(*) as count FROM messages WHERE direction = 'outbound' AND created_at >= ? AND created_at < ?`, [start, end])
      };
    });

    return summary;
  }
}
