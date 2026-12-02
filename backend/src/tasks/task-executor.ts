import { Injectable } from '@nestjs/common';

/** Identifies a task for the executor. */
export interface TaskRef {
  id: string;
  name: string;
  durationMs: number;
}

/** Context given to the executor when a task starts or resumes. */
export interface TaskContext {
  signal: AbortSignal;
  progress: number;
  onProgress: (progress: number) => void;
}

/**
 * Layer that really runs an optimization task.
 * It must resume from ctx.progress, report progress and stop when ctx.signal is aborted.
 * It may return a short result, shown in the dashboard ("12 fichiers compressés...").
 */
export interface TaskExecutor {
  run(task: TaskRef, ctx: TaskContext): Promise<string | void>;
  /** True when the task is only simulated (no real job behind it). */
  isSimulated?(taskId: string): boolean;
}

/** Injection token of the executor used by TaskQueueService. */
export const TASK_EXECUTOR = Symbol('TASK_EXECUTOR');

/** Delay between two progress steps of the simulated executor. */
export const SIMULATION_STEP_MS = 1000;

/**
 * Fake executor used while the real optimizations do not exist.
 * It moves the progress forward every second until the task duration is reached.
 */
@Injectable()
export class SimulatedTaskExecutor implements TaskExecutor {
  isSimulated(): boolean {
    return true;
  }

  run(task: TaskRef, ctx: TaskContext): Promise<void> {
    return new Promise((resolve, reject) => {
      let progress = ctx.progress;
      const step = (100 * SIMULATION_STEP_MS) / Math.max(task.durationMs, 1);
      const timer = setInterval(() => {
        progress = Math.min(100, progress + step);
        ctx.onProgress(progress);
        if (progress >= 100) {
          clearInterval(timer);
          resolve();
        }
      }, SIMULATION_STEP_MS);
      ctx.signal.addEventListener('abort', () => {
        clearInterval(timer);
        reject(new Error('Task aborted'));
      });
    });
  }
}
