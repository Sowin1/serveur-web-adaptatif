import type { StateBackupService } from '../state-backup.service.js';
import type { TaskContext } from '../task-executor.js';
import { checkAborted, formatBytes } from './job.utils.js';

/** Task "sauvegarde": writes the state of the sites and the tasks to the state file. */
export async function runBackup(
  backup: StateBackupService,
  ctx: TaskContext,
): Promise<string> {
  checkAborted(ctx);
  ctx.onProgress(10);
  const result = await backup.save();
  ctx.onProgress(100);
  return `État des sites et des tâches enregistré (${formatBytes(result.bytes)})`;
}
