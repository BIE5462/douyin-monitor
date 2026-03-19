import { BrowserWindow, Menu, Tray, app, nativeImage } from 'electron';
import { fileURLToPath } from 'node:url';
import log from 'electron-log';
import { APP_EVENT_CHANNEL } from '@shared/constants';
import { registerIpcHandlers } from '@main/ipc/register-handlers';
import { AccountRuntimeManager } from '@main/services/account-runtime-manager';
import { ensureAppPaths } from '@main/store/app-paths';
import { AppDatabase } from '@main/store/database';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1560,
    height: 980,
    minWidth: 1320,
    minHeight: 860,
    show: true,
    autoHideMenuBar: true,
    backgroundColor: '#F6F4EF',
    webPreferences: {
      preload: fileURLToPath(new URL('../preload/index.cjs', import.meta.url)),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.on('close', event => {
    if (!(app as typeof app & { isQuiting?: boolean }).isQuiting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.on('did-finish-load', () => {
    log.info('主窗口渲染完成');
    mainWindow?.show();
  });
  mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
    log.error('主窗口加载失败', { code, description, url });
    mainWindow?.show();
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    log.error('渲染进程异常退出', details);
    mainWindow?.show();
  });

  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl).catch(error => {
      log.error('加载开发态渲染页面失败', error);
      mainWindow?.show();
    });
  } else {
    void mainWindow.loadFile(fileURLToPath(new URL('../renderer/index.html', import.meta.url))).catch(error => {
      log.error('加载生产态渲染页面失败', error);
      mainWindow?.show();
    });
  }
}

function createTray(runtimeManager: AccountRuntimeManager, db: AppDatabase) {
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('Douyin Auto Reply');

  const rebuildMenu = () => {
    const summary = db.getDashboardSummary();
    const menu = Menu.buildFromTemplate([
      {
        label: '显示主界面',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        }
      },
      { label: `运行账号 ${summary.runningAccounts}/${summary.totalAccounts}`, enabled: false },
      {
        label: '启动全部账号',
        click: () => {
          db.listAccounts().forEach(account => {
            void runtimeManager.startAccount(account.id);
          });
        }
      },
      {
        label: '停止全部账号',
        click: () => {
          db.listAccounts().forEach(account => {
            void runtimeManager.stopAccount(account.id);
          });
        }
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          (app as typeof app & { isQuiting?: boolean }).isQuiting = true;
          app.quit();
        }
      }
    ]);
    tray?.setContextMenu(menu);
  };

  rebuildMenu();
  tray.on('click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
  return rebuildMenu;
}

async function bootstrap() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  app.on('second-instance', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  await app.whenReady();
  const paths = ensureAppPaths();
  const db = await AppDatabase.create(paths.dbFile);
  const emitEvent = (name: string, payload: unknown) => {
    mainWindow?.webContents.send(APP_EVENT_CHANNEL, { name, payload });
  };
  const runtimeManager = new AccountRuntimeManager(db, paths, emitEvent);
  createWindow();
  const rebuildTray = createTray(runtimeManager, db);
  registerIpcHandlers(db, runtimeManager, paths);

  const originalEmit = runtimeManager.emitEvent;
  runtimeManager.emitEvent = (name, payload) => {
    originalEmit(name, payload);
    rebuildTray();
  };

  db.listAccounts()
    .filter(account => account.autoStart)
    .forEach(account => {
      void runtimeManager.startAccount(account.id);
    });
}

void bootstrap().catch(error => {
  log.error('客户端启动失败', error);
  app.quit();
});
