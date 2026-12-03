import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { EngineService } from './engine.service.js';
import { sortByPriorities } from './priorities.js';
import { isAllowed } from './rules.js';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

/**
 * "regenerate" refreshes a page, "preGenerate" prepares it in advance.
 */
export type JobKind = 'regenerate' | 'preGenerate';

/**
 * One page waiting to be processed.
 */
export type Job = { page: string; kind: JobKind };

/**
 * One page every 10 seconds at most.
 */
const RUN_EVERY_MS = 10000;

/**
 * Look for pages to refresh every 5 minutes
 */
const REFRESH_EVERY_MS = 5 * 60000;

/**
 * Refreshes pages in the background, one at a time, when the rules allow it.
 * Regeneration runs at level 4; pre-generation runs at level 4,
 * or at level 3 when a battery drop is expected.
 */
@Injectable()
export class RegenerationService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(RegenerationService.name);
  private queue: Job[] = [];
  private busy = false;
  private runTimer: ReturnType<typeof setInterval> | undefined;
  private refreshTimer: ReturnType<typeof setInterval> | undefined;

  /**
   * Does the real work for one page.
   * Only logs for now: replace it with the real call later.
   *
   * @param job The page and the kind of work to do
   */
  worker: (job: Job) => void | Promise<void> = (job) => {
    this.logger.log(`${job.kind}: ${job.page}`);
  };

  /**
   * @param engine Gives the current level, the services and the battery drop
   */
  constructor(
    private readonly engine: EngineService,
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      this.queue = this.storage.get(
        'regenerationQueue',
        this.queue as unknown as JsonValue,
      ) as unknown as Job[];
    }
  }

  /**
   * Starts the two timers (run and refresh)
   */
  onApplicationBootstrap() {
    this.runTimer = setInterval(() => void this.runNext(), RUN_EVERY_MS);
    this.refreshTimer = setInterval(() => this.refresh(), REFRESH_EVERY_MS);
  }

  /**
   * Stops the two timers
   */
  onApplicationShutdown() {
    clearInterval(this.runTimer);
    clearInterval(this.refreshTimer);
  }

  /**
   * Number of jobs waiting
   */
  get size(): number {
    return this.queue.length;
  }

  /**
   * Ask the rules table if this kind of work is allowed right now
   *
   * @param kind The kind of work to check
   * @returns True if the work is allowed
   */
  private canRun(kind: JobKind): boolean {
    const level = this.engine.getLevel() ?? 3;
    return isAllowed(level, kind, {
      dropedLvlBatt: this.engine.isDropExpected(),
    });
  }

  /**
   * Put a page in the waiting line. Returns false if it is refused
   *
   * @param page The page name
   * @param kind The kind of work (default : regenerate)
   * @returns True if the job was added, false if it was refused
   */
  add(page: string, kind: JobKind = 'regenerate'): boolean {
    if (!this.canRun(kind)) return false;
    if (this.queue.some((j) => j.page === page && j.kind === kind)) {
      return false;
    }
    this.queue.push({ page, kind });
    this.persist();
    return true;
  }

  /**
   * Fills the line with every online page, most important first.
   * Level 4: also pre-generates everything (documents included).
   * Otherwise, when the battery is going down: pre-generates the priority 1 pages only.
   * The rules table still has the last word, so refused jobs are simply not added.
   */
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

  /**
   * Does the first job of the line, only one at a time.
   * Checks the rules again first, because the level may have dropped since the job was added:
   * a preGenerate job is then removed (its reason is gone),
   * a regenerate job stays and waits for the energy to come back.
   *
   * @returns "<kind> <page>" if a job was done, null otherwise
   */
  async runNext(): Promise<string | null> {
    if (this.busy) return null;

    const job = this.queue[0];
    if (!job) return null;

    if (!this.canRun(job.kind)) {
      if (job.kind === 'preGenerate') this.queue.shift();
      this.persist();
      return null;
    }

    this.busy = true;
    this.queue.shift();
    this.persist();
    try {
      await this.worker(job);
      return `${job.kind} ${job.page}`;
    } catch {
      this.logger.warn(`Job failed: ${job.kind} ${job.page}`);
      return null;
    } finally {
      this.busy = false;
      this.persist();
    }
  }

  private persist(): void {
    this.storage?.setNow(
      'regenerationQueue',
      this.queue as unknown as JsonValue,
    );
  }
}
