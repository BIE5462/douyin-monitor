export const ACCOUNT_STATUS = ['offline', 'logging_in', 'running', 'expired', 'error'] as const;
export const RULE_REPLY_MODE = ['preset', 'ai', 'manual_only'] as const;
export const TASK_STATUS = ['pending', 'draft_ready', 'sending', 'sent', 'failed', 'skipped'] as const;
export const MESSAGE_DIRECTION = ['inbound', 'outbound'] as const;
export const CONTENT_TYPE = ['text'] as const;

export const ACCOUNT_STATUS_LABEL: Record<(typeof ACCOUNT_STATUS)[number], string> = {
  offline: '未启动',
  logging_in: '登录中',
  running: '运行中',
  expired: '登录失效',
  error: '异常'
};

export const TASK_STATUS_LABEL: Record<(typeof TASK_STATUS)[number], string> = {
  pending: '待处理',
  draft_ready: '草稿已生成',
  sending: '发送中',
  sent: '已发送',
  failed: '发送失败',
  skipped: '已跳过'
};

export const RULE_MODE_LABEL: Record<(typeof RULE_REPLY_MODE)[number], string> = {
  preset: '预设回复',
  ai: 'AI 自动生成',
  manual_only: '仅转人工'
};

export const APP_EVENT_CHANNEL = 'app:event';

export const APP_EVENT = {
  ACCOUNT_STATUS_CHANGED: 'account.statusChanged',
  ACCOUNT_HEARTBEAT: 'account.heartbeat',
  MESSAGE_RECEIVED: 'message.received',
  TASK_UPDATED: 'task.updated',
  WORKER_ERROR: 'worker.error',
  LOG_APPENDED: 'log.appended'
} as const;

export const DOUYIN_URLS = {
  login: 'https://creator.douyin.com/',
  chat: 'https://creator.douyin.com/creator-micro/data/following/chat'
} as const;

export const INPUT_SELECTORS = [
  'textarea',
  'input[type="text"]',
  'input:not([type])',
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[data-slate-editor="true"]'
] as const;

export const SEND_SELECTORS = [
  'button',
  '[role="button"]',
  '[class*="send"]',
  '[aria-label*="发送"]',
  '[title*="发送"]'
] as const;
