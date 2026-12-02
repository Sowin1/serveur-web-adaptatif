import { existsSync } from 'node:fs';
import { readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { promisify } from 'node:util';
import { gzip as gzipCallback } from 'node:zlib';
import type { TaskContext } from '../task-executor.js';
import { checkAborted, formatBytes, listFiles } from './job.utils.js';

const gzip = promisify(gzipCallback);

/** Text files worth compressing; images and videos are already compressed. */
export const COMPRESSIBLE = new Set([
  '.html',
  '.css',
  '.js',
  '.mjs',
  '.svg',
  '.json',
  '.txt',
  '.xml',
]);

/** Smaller files are not worth it (nginx uses the same limit by default). */
export const MIN_SIZE = 256;

/**
 * Task "compression": writes a .gz copy next to every text file of the sites, so
 * nginx (gzip_static on) sends it already compressed instead of compressing at each visit.
 * Files whose .gz is newer are skipped, so a resumed or repeated run is cheap.
 */
export async function runCompression(
  sitesRoot: string,
  ctx: TaskContext,
): Promise<string> {
  const files = await listFiles(sitesRoot);
  for (const file of files) {
    if (file.endsWith('.gz') && !existsSync(file.slice(0, -3))) {
      await rm(file, { force: true });
    }
  }
  const sources = files.filter((file) =>
    COMPRESSIBLE.has(extname(file).toLowerCase()),
  );

  let compressed = 0;
  let upToDate = 0;
  let before = 0;
  let after = 0;
  for (let i = 0; i < sources.length; i++) {
    checkAborted(ctx);
    const file = sources[i];
    const info = await stat(file);
    const target = `${file}.gz`;
    if (info.size >= MIN_SIZE) {
      const existing = await stat(target).catch(() => null);
      if (existing && existing.mtimeMs >= info.mtimeMs - 1) {
        upToDate += 1;
        before += info.size;
        after += existing.size;
      } else {
        const data = await gzip(await readFile(file), { level: 9 });
        if (data.length < info.size) {
          await writeFile(target, data);
          await utimes(target, info.atime, info.mtime);
          compressed += 1;
          before += info.size;
          after += data.length;
        } else {
          await rm(target, { force: true });
        }
      }
    }
    ctx.onProgress(((i + 1) / sources.length) * 100);
  }
  ctx.onProgress(100);

  if (compressed + upToDate === 0) return 'Aucun fichier à compresser';
  const saved = before > 0 ? Math.round((1 - after / before) * 100) : 0;
  const parts = [
    `${compressed} fichier${compressed > 1 ? 's' : ''} compressé${compressed > 1 ? 's' : ''}`,
  ];
  if (upToDate > 0) parts.push(`${upToDate} déjà à jour`);
  return `${parts.join(', ')} : ${formatBytes(before)} → ${formatBytes(after)} (−${saved} %)`;
}
