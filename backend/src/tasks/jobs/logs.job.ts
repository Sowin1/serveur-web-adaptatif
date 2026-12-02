import { execFile } from 'node:child_process';
import { rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { TaskContext } from '../task-executor.js';
import type { TasksOptions } from '../tasks.options.js';
import { checkAborted, listFiles } from './job.utils.js';

const execFileAsync = promisify(execFile);

/** Folders of dataDir cleaned by the task; the newest file of each is always kept. */
export const CLEANED_FOLDERS = ['backups', 'audits'];

/**
 * Task "journaux": asks journald to forget the system logs older than the
 * retention, then deletes the old backups and audit reports.
 * A failure of journalctl is reported but does not fail the task.
 */
export async function runLogsCleanup(
  options: TasksOptions,
  ctx: TaskContext,
): Promise<string> {
  const days = options.retentionDays;
  const parts: string[] = [];
  ctx.onProgress(5);

  try {
    const { stdout, stderr } = await execFileAsync(
      options.journalctlBin,
      [`--vacuum-time=${days}d`],
      { signal: ctx.signal, timeout: 60_000 },
    );
    const freed = /freed (\S+)/i.exec(`${stdout}\n${stderr}`)?.[1];
    parts.push(
      freed
        ? `journaux système de plus de ${days} jours supprimés (${freed} libérés)`
        : `journaux système de plus de ${days} jours supprimés`,
    );
  } catch (error) {
    checkAborted(ctx);
    const message = error instanceof Error ? error.message : String(error);
    parts.push(`journaux système non nettoyés (${message.split('\n')[0]})`);
  }
  checkAborted(ctx);
  ctx.onProgress(50);

  const limit = Date.now() - days * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const folder of CLEANED_FOLDERS) {
    const files = await listFiles(join(options.dataDir, folder));
    const dated = await Promise.all(
      files.map(async (file) => ({ file, time: (await stat(file)).mtimeMs })),
    );
    dated.sort((a, b) => b.time - a.time);
    for (const { file, time } of dated.slice(1)) {
      checkAborted(ctx);
      if (time < limit) {
        await rm(file, { force: true });
        removed += 1;
      }
    }
  }
  ctx.onProgress(100);
  parts.push(
    removed > 0
      ? `${removed} ancien${removed > 1 ? 's' : ''} fichier${removed > 1 ? 's' : ''} supprimé${removed > 1 ? 's' : ''}`
      : 'aucun ancien fichier à supprimer',
  );
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
