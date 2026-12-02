import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import type { TaskContext } from '../task-executor.js';
import type { TasksOptions } from '../tasks.options.js';
import { checkAborted, formatBytes, listFiles } from './job.utils.js';

/** Measures of one page, as written in the audit report. */
export interface PageReport {
  path: string;
  status: number;
  bytes: number;
  requests: number;
  imageBytes: number;
  failed: number;
}

const TIMEOUT_MS = 5000;
const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;

/**
 * Task "audit": loads every page of the sites through nginx, like a visitor would
 * at the current energy level, and adds up the weight and the number of requests
 * (the page and its images, styles, scripts and videos).
 * The pages already measured are kept in `pages`, so a suspended audit resumes.
 */
export async function runAudit(
  options: TasksOptions,
  ctx: TaskContext,
  pages: PageReport[],
): Promise<string> {
  const paths = await listPages(options.sitesRoot);
  for (let i = pages.length; i < paths.length; i++) {
    checkAborted(ctx);
    pages.push(await measurePage(options.baseUrl, paths[i], ctx));
    ctx.onProgress(((i + 1) / paths.length) * 100);
  }
  ctx.onProgress(100);
  if (pages.length === 0) return 'Aucune page à mesurer';

  const savedAt = new Date().toISOString();
  const file = join(
    options.dataDir,
    'audits',
    `audit-${savedAt.replace(/[:.]/g, '-')}.json`,
  );
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ savedAt, pages }, null, 2));

  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const heaviest = pages.reduce((a, b) => (b.bytes > a.bytes ? b : a));
  const unavailable = pages.filter((page) => page.status >= 400).length;
  const parts = [
    `${pages.length} page${pages.length > 1 ? 's' : ''} : ${formatBytes(Math.round(average(pages.map((p) => p.bytes))))} et ${Math.round(average(pages.map((p) => p.requests)))} requêtes en moyenne`,
    `la plus lourde : ${heaviest.path} (${formatBytes(heaviest.bytes)}, ${heaviest.requests} requêtes)`,
  ];
  if (unavailable > 0) {
    parts.push(
      `${unavailable} indisponible${unavailable > 1 ? 's' : ''} au moment de l’audit`,
    );
  }
  return parts.join(', ');
}

/** Every index.html of the sites gives a page; folders starting with _ are shared files. */
export async function listPages(sitesRoot: string): Promise<string[]> {
  return (await listFiles(sitesRoot))
    .filter((file) => file.endsWith(`${sep}index.html`))
    .map((file) => relative(sitesRoot, dirname(file)).split(sep).join('/'))
    .filter((path) => path && !path.split('/').some((p) => p.startsWith('_')))
    .map((path) => `/${path}/`)
    .sort();
}

/** Loads a page and the resources it references, and measures them. */
async function measurePage(
  baseUrl: string,
  path: string,
  ctx: TaskContext,
): Promise<PageReport> {
  const pageUrl = new URL(path, baseUrl);
  const report: PageReport = {
    path,
    status: 0,
    bytes: 0,
    requests: 1,
    imageBytes: 0,
    failed: 0,
  };
  let html = '';
  try {
    const page = await load(pageUrl, ctx, true);
    report.status = page.status;
    report.bytes += page.bytes;
    html = page.text;
  } catch {
    checkAborted(ctx);
    report.failed += 1;
    return report;
  }

  for (const resource of findResources(html, pageUrl)) {
    checkAborted(ctx);
    report.requests += 1;
    if (resource.origin !== pageUrl.origin) continue;
    try {
      const result = await load(resource, ctx, false);
      report.bytes += result.bytes;
      if (IMAGE.test(resource.pathname)) report.imageBytes += result.bytes;
      if (result.status >= 400) report.failed += 1;
    } catch {
      checkAborted(ctx);
      report.failed += 1;
    }
  }
  return report;
}

/**
 * Downloads one URL. The size is the one sent on the network (Content-Length),
 * so a file served compressed by nginx counts for its compressed size.
 */
async function load(
  url: URL,
  ctx: TaskContext,
  readText: boolean,
): Promise<{ status: number; bytes: number; text: string }> {
  const response = await fetch(url, {
    signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    headers: { 'accept-encoding': 'gzip' },
  });
  const length = Number(response.headers.get('content-length'));
  if (!readText && Number.isFinite(length) && length > 0) {
    await response.body?.cancel();
    return { status: response.status, bytes: length, text: '' };
  }
  const body = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    bytes: Number.isFinite(length) && length > 0 ? length : body.length,
    text: readText ? body.toString('utf8') : '',
  };
}

/** Resources loaded by a page: images, scripts, media and stylesheets (not the links). */
export function findResources(html: string, pageUrl: URL): URL[] {
  const found = new Map<string, URL>();
  const tags = html.matchAll(/<(img|script|source|video|audio|link)\b[^>]*>/gi);
  for (const [tag, name] of tags) {
    if (
      name.toLowerCase() === 'link' &&
      !/rel=["'][^"']*(stylesheet|icon|preload)/i.test(tag)
    ) {
      continue;
    }
    for (const [, , value] of tag.matchAll(
      /\s(src|href|poster)=["']([^"'#]+)["']/gi,
    )) {
      try {
        const url = new URL(value, pageUrl);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          found.set(url.href, url);
        }
      } catch {
        continue;
      }
    }
  }
  return [...found.values()];
}
