import { Logger } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { promisify } from 'node:util';
import type { SitesStateSink } from '../sites-status/sites-state-sink.js';
import type { Site } from '../sites-status/sites.types.js';
import { renderNginxConfig } from './nginx-config.js';
import type { NginxOptions } from './nginx.options.js';

const run = promisify(execFile);

/**
 * Writes the generated nginx configuration and reloads nginx after every
 * change of the sites. The new file is checked with `nginx -t` first: if nginx
 * refuses it, the previous file is put back, so nginx never breaks.
 * Publishes are applied one after the other, and an unchanged file is skipped.
 */
export class NginxConfigWriter implements SitesStateSink {
  private readonly logger = new Logger(NginxConfigWriter.name);
  private queue: Promise<void> = Promise.resolve();
  private applied: string | null = null;

  constructor(private readonly options: NginxOptions) {}

  publish(sites: Site[]): Promise<void> {
    const config = renderNginxConfig(sites, this.options.sitesRoot);
    const next = this.queue.then(() => this.apply(config));
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Writes, checks and reloads, or restores the previous file. */
  private async apply(config: string): Promise<void> {
    if (config === this.applied) return;
    const path = this.options.configPath;
    await mkdir(dirname(path), { recursive: true });
    const previous = await readFile(path, 'utf8').catch(() => null);
    await writeFile(path, config);
    try {
      await run(this.options.nginxBin, ['-t']);
    } catch (error) {
      if (previous === null) await rm(path, { force: true });
      else await writeFile(path, previous);
      throw new Error(
        `nginx refused the generated configuration: ${detail(error)}`,
      );
    }
    try {
      await run(this.options.nginxBin, ['-s', 'reload']);
    } catch (error) {
      throw new Error(`nginx could not be reloaded: ${detail(error)}`);
    }
    this.applied = config;
    this.logger.log(`nginx configuration applied (${path})`);
  }
}

/** Best message of a failed command: its stderr when there is one. */
function detail(error: unknown): string {
  const stderr = (error as { stderr?: string }).stderr;
  if (stderr && stderr.trim())
    return stderr.trim().split('\n').slice(-2).join(' ');
  return error instanceof Error ? error.message : String(error);
}
