import { Injectable, Logger } from '@nestjs/common';

/**
 * A heavy job waiting for the energy to come back
 */
type Job = { name: string; run: () => void | Promise<void> };

/**
 * Heavy jobs that could not run (level 2 or lower) wait here,
 * then run one at a time when the energy comes back.
 */
@Injectable()
export class DeferredJobs {
  private logger = new Logger(DeferredJobs.name);
  private queue: Job[] = [];

  get size(): number {
    return this.queue.length;
  }

  /**
   * Puts a heavy job in the waiting line.
   * 
   * @param name Job name, used in the logs
   * @param run The job itself, called later by flush()
   */
  defer(name: string, run: Job['run']) {
    this.queue.push({ name, run });
    this.logger.log(`Heavy job deferred: ${name}`);
  }
  
  /**
   * Runs every waiting job, one at a time, in the order they were added.
   * The line is emptied first, so a job added during the flush waits for the next one.
   * A job that fails is logged and skipped: the others still run.
   *
   * @returns the names of the jobs that worked
   */
  async flush(): Promise<string[]> {
    const jobs = this.queue.splice(0);
    const done: string[] = [];
    for (const job of jobs) {
      try {
        await job.run();
        done.push(job.name);
        this.logger.log(`Deferred job done: ${job.name}`);
      } catch {
        this.logger.warn(`Deferred job failed: ${job.name}`);
      }
    }
    return done;
  }
}
