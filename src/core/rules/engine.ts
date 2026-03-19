import type { AccountRecord, MessageRecord, ReplyRuleRecord } from '@shared/types';

function matchTimeWindow(rule: ReplyRuleRecord): boolean {
  if (!rule.activeHours) {
    return true;
  }

  const now = new Date();
  const day = now.getDay();
  if (!rule.activeHours.days.includes(day)) {
    return false;
  }

  const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return current >= rule.activeHours.start && current <= rule.activeHours.end;
}

function matchKeyword(rule: ReplyRuleRecord, content: string): boolean {
  return rule.keywords.some(keyword => content.includes(keyword));
}

export function matchReplyRule(
  rules: ReplyRuleRecord[],
  account: AccountRecord,
  message: MessageRecord
): ReplyRuleRecord | null {
  const enabled = rules
    .filter(rule => rule.enabled)
    .filter(rule => rule.accountScope.length === 0 || rule.accountScope.includes(account.id))
    .filter(rule => matchTimeWindow(rule))
    .filter(rule => matchKeyword(rule, message.content))
    .sort((left, right) => right.priority - left.priority);

  return enabled[0] ?? null;
}
