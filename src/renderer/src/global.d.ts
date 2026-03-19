import type { APP_EVENT } from '@shared/constants';

declare global {
  interface Window {
    desktopApi: {
      accounts: {
        list: () => Promise<any>;
        create: (payload: unknown) => Promise<any>;
        start: (payload: unknown) => Promise<any>;
        stop: (payload: unknown) => Promise<any>;
        relogin: (payload: unknown) => Promise<any>;
        remove: (payload: unknown) => Promise<any>;
      };
      rules: {
        list: () => Promise<any>;
        save: (payload: unknown) => Promise<any>;
        delete: (payload: unknown) => Promise<any>;
      };
      llm: {
        get: () => Promise<any>;
        save: (payload: unknown) => Promise<any>;
        testConnection: (payload: unknown) => Promise<any>;
      };
      dashboard: {
        summary: () => Promise<any>;
      };
      messages: {
        list: (payload?: unknown) => Promise<any>;
      };
      tasks: {
        list: () => Promise<any>;
        generateDraft: (payload: unknown) => Promise<any>;
        sendDraft: (payload: unknown) => Promise<any>;
      };
      logs: {
        list: (payload?: unknown) => Promise<any>;
      };
      events: {
        subscribe: (listener: (event: { name: keyof typeof APP_EVENT | string; payload: unknown }) => void) => () => void;
      };
    };
  }
}

export {};
