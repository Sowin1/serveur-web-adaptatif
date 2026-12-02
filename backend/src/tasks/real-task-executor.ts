import type { StateBackupService } from './state-backup.service.js';
import { SimulatedTaskExecutor } from './task-executor.js';
import type { TaskContext, TaskExecutor, TaskRef } from './task-executor.js';
import type { TasksOptions } from './tasks.options.js';
import { runAudit } from './jobs/audit.job.js';
import type { PageReport } from './jobs/audit.job.js';
import { runBackup } from './jobs/backup.job.js';
import { runCompression } from './jobs/compression.job.js';
import { runLogsCleanup } from './jobs/logs.job.js';

type Job = (ctx: TaskContext) => Promise<string>;

/**
 * Executor used on the server (SERVICE_RUNNER=nginx): the backup, compression,
 * log cleaning and audit tasks really run; the other tasks stay simulated.
 */
export class RealTaskExecutor implements TaskExecutor {
  private readonly simulation = new SimulatedTaskExecutor();
  private readonly jobs = new Map<string, Job>();
  private auditPages: PageReport[] = [];

  constructor(options: TasksOptions, backup: StateBackupService) {
    this.jobs.set('sauvegarde', (ctx) => runBackup(backup, ctx));
    this.jobs.set('compression', (ctx) =>
      runCompression(options.sitesRoot, ctx),
    );
    this.jobs.set('journaux', (ctx) => runLogsCleanup(options, ctx));
    this.jobs.set('audit', (ctx) => {
      if (ctx.progress === 0) this.auditPages = [];
      return runAudit(options, ctx, this.auditPages);
    });
  }

  /** Tasks without a real job are simulated, the dashboard says so. */
  isSimulated(taskId: string): boolean {
    return !this.jobs.has(taskId);
  }

  run(task: TaskRef, ctx: TaskContext): Promise<string | void> {
    const job = this.jobs.get(task.id);
    return job ? job(ctx) : this.simulation.run(task, ctx);
  }
}
