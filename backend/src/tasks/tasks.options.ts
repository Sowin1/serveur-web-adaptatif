import type { ConfigService } from '@nestjs/config';
import { join } from 'node:path';
import { isNginxMode, nginxOptionsFrom } from '../nginx/nginx.options.js';

/** Where the real optimization tasks read and write their files. */
export interface TasksOptions {
  sitesRoot: string;
  baseUrl: string;
  dataDir: string;
  journalctlBin: string;
  retentionDays: number;
}

/** True when the tasks really run: same switch as nginx (SERVICE_RUNNER=nginx). */
export function isRealTasksMode(config: ConfigService): boolean {
  return isNginxMode(config);
}

/** Reads the task options from the .env, with the defaults used on the server. */
export function tasksOptionsFrom(config: ConfigService): TasksOptions {
  const nginx = nginxOptionsFrom(config);
  const days = Number(config.get<string>('ADAPTIVE_RETENTION_DAYS'));
  return {
    sitesRoot: nginx.sitesRoot,
    baseUrl: nginx.baseUrl,
    dataDir: config.get<string>('ADAPTIVE_DATA_DIR') || '/var/lib/adaptive',
    journalctlBin: config.get<string>('JOURNALCTL_BIN') || 'journalctl',
    retentionDays: Number.isInteger(days) && days > 0 ? days : 7,
  };
}

/** Path of the state file kept by the backup task. */
export function stateFilePath(options: TasksOptions): string {
  return join(options.dataDir, 'state.json');
}
