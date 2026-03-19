import { create } from 'zustand';
import type {
  AccountRecord,
  DashboardSummary,
  LlmConfigRecord,
  MessageWithRelations,
  OperationLogRecord,
  ReplyRuleRecord,
  TaskWithRelations
} from '@shared/types';

export type PageKey = 'dashboard' | 'accounts' | 'rules' | 'ai' | 'tasks' | 'messages' | 'logs';

interface AppState {
  currentPage: PageKey;
  isBootstrapped: boolean;
  summary: DashboardSummary | null;
  accounts: AccountRecord[];
  rules: ReplyRuleRecord[];
  llmConfig: LlmConfigRecord | null;
  tasks: TaskWithRelations[];
  messages: MessageWithRelations[];
  logs: OperationLogRecord[];
  loading: boolean;
  setCurrentPage: (page: PageKey) => void;
  refreshAll: () => Promise<void>;
  refreshSummary: () => Promise<void>;
  refreshAccounts: () => Promise<void>;
  refreshRules: () => Promise<void>;
  refreshLlmConfig: () => Promise<void>;
  refreshTasks: () => Promise<void>;
  refreshMessages: () => Promise<void>;
  refreshLogs: () => Promise<void>;
  bootstrap: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  currentPage: 'dashboard',
  isBootstrapped: false,
  summary: null,
  accounts: [],
  rules: [],
  llmConfig: null,
  tasks: [],
  messages: [],
  logs: [],
  loading: false,
  setCurrentPage: page => set({ currentPage: page }),
  refreshSummary: async () => {
    const summary = await window.desktopApi.dashboard.summary();
    set({ summary });
  },
  refreshAccounts: async () => {
    const accounts = await window.desktopApi.accounts.list();
    set({ accounts });
  },
  refreshRules: async () => {
    const rules = await window.desktopApi.rules.list();
    set({ rules });
  },
  refreshLlmConfig: async () => {
    const llmConfig = await window.desktopApi.llm.get();
    set({ llmConfig });
  },
  refreshTasks: async () => {
    const tasks = await window.desktopApi.tasks.list();
    set({ tasks });
  },
  refreshMessages: async () => {
    const messages = await window.desktopApi.messages.list({ limit: 150 });
    set({ messages });
  },
  refreshLogs: async () => {
    const logs = await window.desktopApi.logs.list({ limit: 150 });
    set({ logs });
  },
  refreshAll: async () => {
    set({ loading: true });
    await Promise.all([
      get().refreshSummary(),
      get().refreshAccounts(),
      get().refreshRules(),
      get().refreshLlmConfig(),
      get().refreshTasks(),
      get().refreshMessages(),
      get().refreshLogs()
    ]);
    set({ loading: false });
  },
  bootstrap: async () => {
    if (get().isBootstrapped) {
      return;
    }
    await get().refreshAll();
    set({ isBootstrapped: true });
  }
}));
