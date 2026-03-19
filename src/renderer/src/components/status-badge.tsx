import { ACCOUNT_STATUS_LABEL, TASK_STATUS_LABEL } from '@shared/constants';
import { Badge } from '@renderer/components/ui/badge';
import type { AccountStatus, TaskStatus } from '@shared/types';

const accountTone: Record<AccountStatus, 'neutral' | 'success' | 'warning' | 'danger' | 'info'> = {
  offline: 'neutral',
  logging_in: 'info',
  running: 'success',
  expired: 'warning',
  error: 'danger'
};

const taskTone: Record<TaskStatus, 'neutral' | 'success' | 'warning' | 'danger' | 'info'> = {
  pending: 'warning',
  draft_ready: 'info',
  sending: 'info',
  sent: 'success',
  failed: 'danger',
  skipped: 'neutral'
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return <Badge tone={accountTone[status]}>{ACCOUNT_STATUS_LABEL[status]}</Badge>;
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={taskTone[status]}>{TASK_STATUS_LABEL[status]}</Badge>;
}
