import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { TaskContext } from '../task-executor.js';

/** Throws when the task has been suspended or paused, so the job stops right away. */
export function checkAborted(ctx: TaskContext): void {
  if (ctx.signal.aborted) throw new Error('Task aborted');
}

/** Index to start from when a job resumes, from the progress saved by the queue. */
export function resumeIndex(ctx: TaskContext, total: number): number {
  return Math.min(total, Math.floor((ctx.progress / 100) * total));
}

/** Lists every file under a folder, sorted, skipping hidden entries. */
export async function listFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  const walk = async (folder: string) => {
    const entries = await readdir(folder, { withFileTypes: true }).catch(
      () => [],
    );
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) files.push(path);
    }
  };
  await walk(root);
  return files.sort();
}

/** Formats a size for the dashboard, in French (Ko, Mo). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024)} Ko`;
  return `${formatNumber(bytes / (1024 * 1024))} Mo`;
}

function formatNumber(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}
