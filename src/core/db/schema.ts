import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const accountsTable = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  douyinDisplayName: text('douyin_display_name'),
  status: text('status').notNull(),
  profilePath: text('profile_path').notNull(),
  pollIntervalSec: integer('poll_interval_sec').notNull(),
  autoStart: integer('auto_start', { mode: 'boolean' }).notNull(),
  lastLoginAt: integer('last_login_at'),
  lastHeartbeatAt: integer('last_heartbeat_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const conversationsTable = sqliteTable('conversations', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  douyinConversationId: text('douyin_conversation_id').notNull(),
  targetNickname: text('target_nickname').notNull(),
  lastInboundAt: integer('last_inbound_at'),
  lastMessagePreview: text('last_message_preview'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const messagesTable = sqliteTable('messages', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  conversationId: text('conversation_id').notNull(),
  externalMessageId: text('external_message_id'),
  direction: text('direction').notNull(),
  contentType: text('content_type').notNull(),
  content: text('content').notNull(),
  dedupeHash: text('dedupe_hash').notNull().unique(),
  sentAt: integer('sent_at').notNull(),
  isProcessed: integer('is_processed', { mode: 'boolean' }).notNull(),
  createdAt: integer('created_at').notNull()
});

export const replyRulesTable = sqliteTable('reply_rules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull(),
  accountScopeJson: text('account_scope_json').notNull(),
  priority: integer('priority').notNull(),
  keywordMode: text('keyword_mode').notNull(),
  keywordsJson: text('keywords_json').notNull(),
  activeHoursJson: text('active_hours_json'),
  replyMode: text('reply_mode').notNull(),
  templateText: text('template_text').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const llmConfigTable = sqliteTable('llm_config', {
  id: text('id').primaryKey(),
  baseUrl: text('base_url').notNull(),
  apiKeyCiphertext: text('api_key_ciphertext').notNull(),
  model: text('model').notNull(),
  systemPrompt: text('system_prompt').notNull(),
  temperatureMilli: integer('temperature_milli').notNull(),
  maxTokens: integer('max_tokens').notNull(),
  timeoutMs: integer('timeout_ms').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const replyTasksTable = sqliteTable('reply_tasks', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  conversationId: text('conversation_id').notNull(),
  messageId: text('message_id').notNull(),
  source: text('source').notNull(),
  status: text('status').notNull(),
  draftReply: text('draft_reply').notNull(),
  failureReason: text('failure_reason'),
  processedAt: integer('processed_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const operationLogsTable = sqliteTable('operation_logs', {
  id: text('id').primaryKey(),
  accountId: text('account_id'),
  type: text('type').notNull(),
  level: text('level').notNull(),
  message: text('message').notNull(),
  payloadJson: text('payload_json'),
  createdAt: integer('created_at').notNull()
});
