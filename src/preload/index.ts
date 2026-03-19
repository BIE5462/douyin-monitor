import { contextBridge, ipcRenderer } from 'electron';
import { APP_EVENT_CHANNEL, APP_EVENT } from '@shared/constants';

const desktopApi = {
  accounts: {
    list: () => ipcRenderer.invoke('accounts.list'),
    create: (payload: unknown) => ipcRenderer.invoke('accounts.create', payload),
    start: (payload: unknown) => ipcRenderer.invoke('accounts.start', payload),
    stop: (payload: unknown) => ipcRenderer.invoke('accounts.stop', payload),
    relogin: (payload: unknown) => ipcRenderer.invoke('accounts.relogin', payload),
    remove: (payload: unknown) => ipcRenderer.invoke('accounts.remove', payload)
  },
  rules: {
    list: () => ipcRenderer.invoke('rules.list'),
    save: (payload: unknown) => ipcRenderer.invoke('rules.save', payload),
    delete: (payload: unknown) => ipcRenderer.invoke('rules.delete', payload)
  },
  llm: {
    get: () => ipcRenderer.invoke('llm.get'),
    save: (payload: unknown) => ipcRenderer.invoke('llm.save', payload),
    testConnection: (payload: unknown) => ipcRenderer.invoke('llm.testConnection', payload)
  },
  dashboard: {
    summary: () => ipcRenderer.invoke('dashboard.summary')
  },
  messages: {
    list: (payload?: unknown) => ipcRenderer.invoke('messages.list', payload)
  },
  tasks: {
    list: () => ipcRenderer.invoke('tasks.list'),
    generateDraft: (payload: unknown) => ipcRenderer.invoke('tasks.generateDraft', payload),
    sendDraft: (payload: unknown) => ipcRenderer.invoke('tasks.sendDraft', payload)
  },
  logs: {
    list: (payload?: unknown) => ipcRenderer.invoke('logs.list', payload)
  },
  events: {
    subscribe: (listener: (event: { name: keyof typeof APP_EVENT | string; payload: unknown }) => void) => {
      const wrapped = (_event: Electron.IpcRendererEvent, payload: { name: string; payload: unknown }) => listener(payload);
      ipcRenderer.on(APP_EVENT_CHANNEL, wrapped);
      return () => ipcRenderer.removeListener(APP_EVENT_CHANNEL, wrapped);
    }
  }
};

contextBridge.exposeInMainWorld('desktopApi', desktopApi);
