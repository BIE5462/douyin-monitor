import type {
  ACCOUNT_STATUS,
  CONTENT_TYPE,
  MESSAGE_DIRECTION,
  RULE_REPLY_MODE,
  TASK_STATUS
} from '@shared/constants';

export type AccountStatus = (typeof ACCOUNT_STATUS)[number];
export type RuleReplyMode = (typeof RULE_REPLY_MODE)[number];
export type TaskStatus = (typeof TASK_STATUS)[number];
export type MessageDirection = (typeof MESSAGE_DIRECTION)[number];
export type ContentType = (typeof CONTENT_TYPE)[number];

export interface TimeWindow {
  days: number[];
  start: string;
  end: string;
}

export interface AccountRecord {
  id: string;
  name: string;
  douyinDisplayName: string | null;
  status: AccountStatus;
  profilePath: string;
  pollIntervalSec: number;
  autoStart: boolean;
  lastLoginAt: number | null;
  lastHeartbeatAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ConversationRecord {
  id: string;
  accountId: string;
  douyinConversationId: string;
  targetNickname: string;
  lastInboundAt: number | null;
  lastMessagePreview: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MessageRecord {
  id: string;
  accountId: string;
  conversationId: string;
  externalMessageId: string | null;
  direction: MessageDirection;
  contentType: ContentType;
  content: string;
  dedupeHash: string;
  sentAt: number;
  isProcessed: boolean;
  createdAt: number;
}

export interface ReplyRuleRecord {
  id: string;
  name: string;
  enabled: boolean;
  accountScope: string[];
  priority: number;
  keywordMode: 'contains';
  keywords: string[];
  activeHours: TimeWindow | null;
  replyMode: RuleReplyMode;
  templateText: string;
  createdAt: number;
  updatedAt: number;
}

export interface LlmConfigRecord {
  id: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  enabled: boolean;
  updatedAt: number;
}

export interface ReplyTaskRecord {
  id: string;
  accountId: string;
  conversationId: string;
  messageId: string;
  source: 'rule' | 'ai' | 'manual_fallback';
  status: TaskStatus;
  draftReply: string;
  failureReason: string | null;
  processedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface OperationLogRecord {
  id: string;
  accountId: string | null;
  type: 'login' | 'send' | 'monitor' | 'ai' | 'error' | 'system';
  level: 'info' | 'warn' | 'error';
  message: string;
  payloadJson: string | null;
  createdAt: number;
}

export interface SessionSnapshot {
  conversationKey: string;
  targetNickname: string;
  previewText: string;
  timeText: string;
  rawText: string;
}

export interface WorkerHeartbeatPayload {
  accountId: string;
  detectedCount: number;
  lastError?: string;
  at: number;
}

export interface DashboardSummary {
  totalAccounts: number;
  runningAccounts: number;
  expiredAccounts: number;
  pendingTasks: number;
  sentTasks: number;
  failedTasks: number;
  messages24h: number;
  chart: Array<{ hour: string; inbound: number; outbound: number }>;
}

export interface TaskWithRelations extends ReplyTaskRecord {
  accountName: string;
  targetNickname: string;
  messageContent: string;
}

export interface MessageWithRelations extends MessageRecord {
  accountName: string;
  targetNickname: string;
}

export interface WorkerStartPayload {
  accountId: string;
  profilePath: string;
  pollIntervalSec: number;
  screenshotsPath: string;
}

export interface WorkerSendPayload {
  commandId: string;
  targetNickname: string;
  content: string;
}
