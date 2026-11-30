import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { EngineService } from './engine.service.js';
import { sortByPriorities } from './priorities.js';
import { isAllowed } from './rules.js';

export type JobKind = 'regenerate' | 'preGenerate';
export type Job = { page: string; kind: JobKind };

const RUN_EVERY_MS = 10000; // one page every 10 seconds at most
const REFRESH_EVERY_MS = 5 * 60000; // look for pages to refresh every 5 minutes

// Level 3: pages are refreshed in the background, one at a time.
@Injectable()
export class RegenerationService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(RegenerationService.name);
  private queue: Job[] = [];
  private busy = false;
  private runTimer: ReturnType<typeof setInterval> | undefined;
  private refreshTimer: ReturnType<typeof setInterval> | undefined;

  // Does the real work for one page. Replace it with the real call later.
  worker: (job: Job) => void | Promise<void> = (job) => {
    this.logger.log(`${job.kind}: ${job.page}`);
  };

  constructor(private readonly engine: EngineService) {}

  onApplicationBootstrap() {
    this.runTimer = setInterval(() => void this.runNext(), RUN_EVERY_MS);
    this.refreshTimer = setInterval(() => this.refresh(), REFRESH_EVERY_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.runTimer);
    clearInterval(this.refreshTimer);
  }

  get size(): number {
    return this.queue.length;
  }

  // Ask the rules table if this kind of work is allowed right now
  private canRun(kind: JobKind): boolean {
    const level = this.engine.getLevel() ?? 3; // unknown level = normal
    return isAllowed(level, kind, {
      dropedLvlBatt: this.engine.isDropExpected(),
    });
  }

  // Put a page in the waiting line. Returns false if it is refused.
  add(page: string, kind: JobKind = 'regenerate'): boolean {
    if (!this.canRun(kind)) return false;
    if (this.queue.some((j) => j.page === page && j.kind === kind)) {
      return false;
    }
    this.queue.push({ page, kind });
    return true;
  }

  // Fill the line: every online page, most important first.
  // Level 4: pre-generate everything (documents included).
  // Level 3: pre-generate the key pages only when the battery is going down.
  refresh() {
    const pages = sortByPriorities(
      this.engine.getServices().filter((s) => s.online),
    );
    for (const page of pages) this.add(page.name, 'regenerate');

    if (this.engine.getLevel() === 4) {
      for (const page of pages) this.add(page.name, 'preGenerate');
    } else if (this.engine.isDropExpected()) {
      for (const page of pages) {
        if (page.priority === 1) this.add(page.name, 'preGenerate');
      }
    }
  }

  // Do the first job of the line, only one at a time
  async runNext(): Promise<string | null> {
    if (this.busy) return null;

    const job = this.queue[0];
    if (!job) return null;

    // Safety check: the level may have dropped since the job was added
    if (!this.canRun(job.kind)) {
      if (job.kind === 'preGenerate') this.queue.shift(); // reason is gone
      return null; // regeneration waits for the energy to come back
    }

    this.busy = true;
    this.queue.shift();
    try {
      await this.worker(job);
      return `${job.kind} ${job.page}`;
    } catch {
      this.logger.warn(`Job failed: ${job.kind} ${job.page}`);
      return null;
    } finally {
      this.busy = false;
    }
  }
}
