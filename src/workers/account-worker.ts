import { DouyinClient } from '@core/douyin/client';
import type { WorkerSendPayload, WorkerStartPayload } from '@shared/types';

let client: DouyinClient | null = null;
let loopTimer: NodeJS.Timeout | null = null;
let currentConfig: WorkerStartPayload | null = null;
let stopped = false;
let failureCount = 0;

function send(type: string, payload: unknown) {
  process.send?.({ type, payload });
}

function log(level: 'info' | 'warn' | 'error', message: string, meta?: unknown) {
  send('log', { level, message, meta });
}

async function tick() {
  if (stopped || !client || !currentConfig) {
    return;
  }

  try {
    const valid = await client.isSessionValid();
    if (!valid) {
      send('status', { status: 'expired' });
      return;
    }

    send('status', { status: 'running' });
    const sessions = await client.captureSessions();
    send('sessions', { accountId: currentConfig.accountId, sessions });
    send('heartbeat', {
      accountId: currentConfig.accountId,
      detectedCount: sessions.length,
      at: Date.now()
    });
    failureCount = 0;
  } catch (error) {
    failureCount += 1;
    const message = error instanceof Error ? error.message : String(error);
    log('error', '账号轮询失败', { error: message, failureCount });
    if (message.includes('登录态')) {
      send('status', { status: 'expired' });
      return;
    }
    if (failureCount >= 3) {
      send('status', { status: 'error' });
      return;
    }
  } finally {
    if (!stopped && currentConfig) {
      const jitter = 1000 + Math.floor(Math.random() * 2000);
      loopTimer = setTimeout(() => void tick(), currentConfig.pollIntervalSec * 1000 + jitter);
    }
  }
}

async function start(payload: WorkerStartPayload) {
  currentConfig = payload;
  stopped = false;
  client = new DouyinClient({
    profilePath: payload.profilePath,
    screenshotsPath: payload.screenshotsPath,
    onLog: (level, message, meta) => log(level, message, meta)
  });
  await tick();
}

async function stopWorker() {
  stopped = true;
  if (loopTimer) {
    clearTimeout(loopTimer);
    loopTimer = null;
  }
  await client?.close();
  client = null;
  currentConfig = null;
  send('status', { status: 'offline' });
}

async function sendMessage(payload: WorkerSendPayload) {
  if (!client) {
    send('command-result', { commandId: payload.commandId, ok: false, detail: 'Worker 未启动' });
    return;
  }

  try {
    const result = await client.sendMessage(payload.targetNickname, payload.content);
    send('command-result', { commandId: payload.commandId, ok: result.ok, detail: result.detail });
  } catch (error) {
    send('command-result', {
      commandId: payload.commandId,
      ok: false,
      detail: error instanceof Error ? error.message : String(error)
    });
  }
}

process.on('message', async message => {
  const typed = message as { type: string; payload?: unknown };
  switch (typed.type) {
    case 'start':
      await start(typed.payload as WorkerStartPayload);
      break;
    case 'stop':
      await stopWorker();
      process.exit(0);
      break;
    case 'send-message':
      await sendMessage(typed.payload as WorkerSendPayload);
      break;
    default:
      break;
  }
});

process.on('disconnect', async () => {
  await stopWorker();
  process.exit(0);
});
