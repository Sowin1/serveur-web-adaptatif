import { Injectable, Logger } from '@nestjs/common';

type Job = { name: string; run: () => void | Promise<void> };

// Heavy jobs that could not run (level 2 or lower) wait here,
// then run one at a time when the energy comes back.
@Injectable()
export class DeferredJobs {
  private logger = new Logger(DeferredJobs.name);
  private queue: Job[] = [];

  get size(): number {
    return this.queue.length;
  }

  defer(name: string, run: Job['run']) {
    this.queue.push({ name, run });
    this.logger.log(`Heavy job deferred: ${name}`);
  }

  // Run every waiting job, one at a time. Returns the names of the jobs that worked.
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
