import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';

export interface AppPaths {
  root: string;
  dbFile: string;
  profilesDir: string;
  screenshotsDir: string;
  logsDir: string;
  exportsDir: string;
}

export function ensureAppPaths(): AppPaths {
  const root = join(app.getPath('userData'), 'workspace');
  const paths: AppPaths = {
    root,
    dbFile: join(root, 'db', 'douyin-auto-reply.db'),
    profilesDir: join(root, 'profiles'),
    screenshotsDir: join(root, 'screenshots'),
    logsDir: join(root, 'logs'),
    exportsDir: join(root, 'exports')
  };

  for (const path of [root, join(root, 'db'), paths.profilesDir, paths.screenshotsDir, paths.logsDir, paths.exportsDir]) {
    mkdirSync(path, { recursive: true });
  }

  return paths;
}
