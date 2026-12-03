import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { STATE_BACKUP } from './state-backup.service.js';
import type { StateBackupService } from './state-backup.service.js';
import { TASK_EXECUTOR } from './task-executor.js';
import type { TaskExecutor } from './task-executor.js';
import { TASK_DEFINITIONS } from './tasks.data.js';
import type { OperatingLevel } from '../sites-status/sites.types.js';
import type {
  OptimizationTask,
  TaskDefinition,
  TaskSettings,
  TaskStatus,
} from './tasks.types.js';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

/** Number of tasks that may run at the same time, by operating level. */
export const MAX_RUNNING: Record<OperatingLevel, number> = {
  0: 0,
  1: 1,
  2: 1,
  3: 1,
  4: 2,
};

/** What the backup keeps of a task. */
interface SavedTask {
  id: string;
  priority: number;
  essential: boolean;
  status: TaskStatus;
  progress: number;
  runs: number;
  finishedAt: string | null;
  lastError: string | null;
  lastResult: string | null;
  startedAt: string | null;
  nextRunAt: string | null;
  forced: boolean;
}

interface SavedTasksState {
  level: OperatingLevel | null;
  tasks: SavedTask[];
}

/**
 * Queue of the optimization tasks (cache, compression, static pages...).
 * Heavy tasks run when there is surplus energy (level 4), the most important first.
 * When the level drops, the tasks that are not essential are suspended and resume later.
 * The admin can force a task to start now, whatever the level (except level 0).
 * Repeated tasks (intervalMs) go back to the queue after their interval.
 */
@Injectable()
export class TaskQueueService implements OnApplicationShutdown {
  private readonly logger = new Logger(TaskQueueService.name);
  private readonly tasks: OptimizationTask[];
  private readonly controllers = new Map<string, AbortController>();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private level: OperatingLevel | null = null;

  constructor(
    @Inject(TASK_EXECUTOR) private readonly executor: TaskExecutor,
    @Inject(TASK_DEFINITIONS) definitions: TaskDefinition[],
    @Optional()
    @Inject(STATE_BACKUP)
    backup: StateBackupService | null = null,
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    this.tasks = definitions.map((definition, index) =>
      this.createTask(definition, index + 1),
    );
    backup?.register('tasks', {
      snapshot: () => this.snapshot(),
      restore: (data) => this.restore(data),
    });
    if (this.storage) {
      const saved = this.storage.get('tasks', {
        level: this.level,
        tasks: this.snapshot(),
      } as unknown as JsonValue) as unknown as SavedTasksState | SavedTask[];
      if (Array.isArray(saved)) {
        this.restore(saved);
      } else {
        if (
          saved.level === null ||
          [0, 1, 2, 3, 4].includes(saved.level as OperatingLevel)
        ) {
          this.level = saved.level;
        }
        this.restore(saved.tasks);
      }
    }
  }

  /** Stops the running tasks and the planned runs when the application closes. */
  onApplicationShutdown(): void {
    this.logger.log('Stopping running tasks');
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  /** Returns every task, sorted by priority. */
  getTasks(): OptimizationTask[] {
    this.logger.log('Get every task');
    return this.tasks.map((task) => ({ ...task }));
  }

  /** Returns one task. Throws 404 if it does not exist. */
  getTask(taskId: string): OptimizationTask {
    this.logger.log('Get a task');
    return { ...this.find(taskId) };
  }

  /**
   * Adds a task at the end of the queue, so other modules can plug their own work.
   * Throws 409 if a task with the same id already exists.
   */
  register(definition: TaskDefinition): OptimizationTask {
    this.logger.log('Adding task to the queue');
    if (this.tasks.some((task) => task.id === definition.id)) {
      throw new ConflictException(`Task ${definition.id} already exists`);
    }
    const task = this.createTask(definition, this.tasks.length + 1);
    this.tasks.push(task);
    this.schedule();
    this.persist();
    return { ...task };
  }

  /** Applies a new operating level, then starts or suspends tasks. */
  applyLevel(level: OperatingLevel): OptimizationTask[] {
    this.logger.log('Applying new operating level');
    this.level = level;
    this.schedule();
    this.persist();
    return this.getTasks();
  }

  /**
   * Changes the priority and/or the essential flag of a task.
   * @param body { priority?: number, essential?: boolean }
   */
  updateSettings(taskId: string, body: unknown): OptimizationTask[] {
    this.logger.log('Priority changes');
    const task = this.find(taskId);
    const settings = this.parseSettings(body);
    if (settings.essential !== undefined) task.essential = settings.essential;
    if (settings.priority !== undefined) {
      const others = this.tasks.filter((t) => t.id !== taskId);
      others.splice(settings.priority - 1, 0, task);
      others.forEach((t, index) => (t.priority = index + 1));
      this.tasks.splice(0, this.tasks.length, ...others);
    }
    this.schedule();
    this.persist();
    return this.getTasks();
  }

  /**
   * Starts a task now, whatever the energy level and the number of running tasks.
   * It keeps running until it ends, unless the level drops to 0 or the admin pauses it.
   * A finished task starts again from 0, a suspended or paused one resumes.
   * Throws 409 if it already runs or if the battery is almost empty (level 0).
   */
  force(taskId: string): OptimizationTask {
    const task = this.find(taskId);
    if (task.status === 'running') {
      throw new ConflictException(`Task ${taskId} is already running`);
    }
    if (this.level === 0) {
      throw new ConflictException(
        'The battery is almost empty: no task can be forced at level 0',
      );
    }
    this.clearTimer(task);
    if (task.status === 'done' || task.status === 'failed') {
      task.progress = 0;
      task.finishedAt = null;
    }
    task.forced = true;
    this.start(task);
    this.persist();
    return { ...task };
  }

  /** Pauses a task (stops it if it runs). It will not restart until resumed. */
  pause(taskId: string): OptimizationTask {
    this.logger.log('Pause the task');
    const task = this.find(taskId);
    if (['paused', 'done', 'failed'].includes(task.status)) {
      throw new ConflictException(`Task ${taskId} cannot be paused`);
    }
    this.abort(task);
    task.forced = false;
    task.status = 'paused';
    this.schedule();
    this.persist();
    return { ...task };
  }

  /** Puts a paused task back in the queue, where it resumes from its progress. */
  resume(taskId: string): OptimizationTask {
    this.logger.log('Task back to the queue');
    const task = this.find(taskId);
    if (task.status !== 'paused') {
      throw new ConflictException(`Task ${taskId} is not paused`);
    }
    task.status = task.progress > 0 ? 'suspended' : 'pending';
    this.schedule();
    this.persist();
    return { ...task };
  }

  /** Puts a finished or failed task back in the queue, from the start. */
  requeue(taskId: string): OptimizationTask {
    this.logger.log('Back into the queue');
    const task = this.find(taskId);
    if (task.status !== 'done' && task.status !== 'failed') {
      throw new ConflictException(`Task ${taskId} is not finished`);
    }
    this.clearTimer(task);
    task.status = 'pending';
    task.progress = 0;
    task.lastError = null;
    task.finishedAt = null;
    this.schedule();
    this.persist();
    return { ...task };
  }

  /**
   * Core of the queue: suspends the running tasks that the energy level no longer
   * allows, then starts the waiting tasks by priority, up to MAX_RUNNING.
   */
  private schedule(): void {
    if (this.level === null) {
      this.persist();
      return;
    }
    const level = this.level;
    for (const task of this.tasks) {
      if (task.status === 'running' && !this.canKeepRunning(task, level)) {
        this.abort(task);
        task.forced = false;
        task.status = 'suspended';
        this.logger.log(`Task ${task.id} suspended (energy level ${level})`);
      }
    }
    this.persist();
    let free =
      MAX_RUNNING[level] -
      this.tasks.filter((t) => t.status === 'running').length;
    for (const task of this.tasks) {
      if (free <= 0) break;
      const waiting = task.status === 'pending' || task.status === 'suspended';
      if (waiting && level >= task.minLevel) {
        this.start(task);
        free -= 1;
      }
    }
  }

  /** A running task continues if its level is reached, or if it is essential or forced. */
  private canKeepRunning(
    task: OptimizationTask,
    level: OperatingLevel,
  ): boolean {
    this.logger.log('Verification of reaching level');
    if (level === 0) return false;
    return task.forced || task.essential || level >= task.minLevel;
  }

  /** Starts (or resumes) a task through the executor. */
  private start(task: OptimizationTask): void {
    this.logger.log('Force starts of a task');
    const controller = new AbortController();
    this.controllers.set(task.id, controller);
    task.status = 'running';
    task.startedAt = new Date().toISOString();
    task.lastError = null;
    this.executor
      .run(
        { id: task.id, name: task.name, durationMs: task.durationMs },
        {
          signal: controller.signal,
          progress: task.progress,
          onProgress: (progress) => {
            if (!controller.signal.aborted) {
              task.progress = Math.round(Math.min(100, Math.max(0, progress)));
              this.persist();
            }
          },
        },
      )
      .then((result) => {
        if (controller.signal.aborted) return;
        task.status = 'done';
        task.progress = 100;
        task.runs += 1;
        task.forced = false;
        task.lastResult = typeof result === 'string' ? result : null;
        task.finishedAt = new Date().toISOString();
        this.planNextRun(task);
        this.persist();
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        task.status = 'failed';
        task.forced = false;
        task.lastError = error instanceof Error ? error.message : String(error);
        task.finishedAt = new Date().toISOString();
        this.logger.warn(`Task ${task.id} failed: ${task.lastError}`);
        this.planNextRun(task);
        this.persist();
      })
      .finally(() => {
        if (this.controllers.get(task.id) === controller) {
          this.controllers.delete(task.id);
          this.schedule();
        }
      });
  }

  /**
   * For a repeated task, puts it back in the queue intervalMs after its end
   * (counted from `from`, used when the state is restored at startup).
   */
  private planNextRun(task: OptimizationTask, from = Date.now()): void {
    this.clearTimer(task);
    if (!task.intervalMs) return;
    const at = from + task.intervalMs;
    task.nextRunAt = new Date(at).toISOString();
    const timer = setTimeout(
      () => {
        this.timers.delete(task.id);
        task.nextRunAt = null;
        if (task.status !== 'done' && task.status !== 'failed') return;
        task.status = 'pending';
        task.progress = 0;
        this.schedule();
        this.persist();
      },
      Math.max(0, at - Date.now()),
    );
    timer.unref();
    this.timers.set(task.id, timer);
  }

  /** Cancels the planned run of a task. */
  private clearTimer(task: OptimizationTask): void {
    const timer = this.timers.get(task.id);
    if (timer) clearTimeout(timer);
    this.timers.delete(task.id);
    task.nextRunAt = null;
  }

  /** State kept by the backup task, in priority order. */
  private snapshot(): SavedTask[] {
    return this.tasks.map((task) => ({
      id: task.id,
      priority: task.priority,
      essential: task.essential,
      status: task.status,
      progress: task.progress,
      runs: task.runs,
      finishedAt: task.finishedAt,
      lastError: task.lastError,
      lastResult: task.lastResult,
      startedAt: task.startedAt,
      nextRunAt: task.nextRunAt,
      forced: task.forced,
    }));
  }

  /**
   * Gives back the saved state at startup: order, essential flags, progress and results.
   * A task that was running resumes later; unknown or invalid entries are ignored.
   */
  private restore(data: unknown): void {
    if (!Array.isArray(data)) return;
    const saved = data.filter(
      (entry): entry is SavedTask =>
        typeof entry === 'object' &&
        entry !== null &&
        this.tasks.some((task) => task.id === (entry as SavedTask).id),
    );
    const order = saved.map((entry) => entry.id);
    this.tasks.sort((a, b) => {
      const x = order.indexOf(a.id);
      const y = order.indexOf(b.id);
      return (x === -1 ? order.length : x) - (y === -1 ? order.length : y);
    });
    this.tasks.forEach((task, index) => (task.priority = index + 1));

    for (const entry of saved) {
      const task = this.find(entry.id);
      if (typeof entry.essential === 'boolean')
        task.essential = entry.essential;
      if (Number.isInteger(entry.runs)) task.runs = entry.runs;
      if (typeof entry.progress === 'number') {
        task.progress = Math.min(100, Math.max(0, Math.round(entry.progress)));
      }
      if (typeof entry.lastResult === 'string')
        task.lastResult = entry.lastResult;
      if (typeof entry.lastError === 'string') task.lastError = entry.lastError;
      if (typeof entry.finishedAt === 'string')
        task.finishedAt = entry.finishedAt;
      if (typeof entry.startedAt === 'string') task.startedAt = entry.startedAt;
      if (typeof entry.forced === 'boolean') task.forced = entry.forced;
      if (entry.status === 'paused') task.status = 'paused';
      else if (entry.status === 'done' || entry.status === 'failed') {
        task.status = entry.status;
        const end = Date.parse(task.finishedAt ?? '');
        if (task.intervalMs) {
          this.planNextRun(task, Number.isNaN(end) ? Date.now() : end);
        }
      } else task.status = task.progress > 0 ? 'suspended' : 'pending';
    }
  }

  private persist(): void {
    this.storage?.setNow('tasks', {
      level: this.level,
      tasks: this.snapshot(),
    } as unknown as JsonValue);
  }

  /** Stops the executor of a running task, keeping its progress. */
  private abort(task: OptimizationTask): void {
    this.logger.log('Stopping the task');
    this.controllers.get(task.id)?.abort();
    this.controllers.delete(task.id);
  }

  /** Builds the API state of a task from its definition. */
  private createTask(
    definition: TaskDefinition,
    priority: number,
  ): OptimizationTask {
    this.logger.log('API state building');
    return {
      ...definition,
      priority,
      intervalMs: definition.intervalMs ?? null,
      heavy: definition.minLevel >= 4,
      status: 'pending',
      progress: 0,
      runs: 0,
      startedAt: null,
      finishedAt: null,
      lastError: null,
      lastResult: null,
      forced: false,
      simulated: this.executor.isSimulated?.(definition.id) ?? false,
      nextRunAt: null,
    };
  }

  /** Validates the body of updateSettings. Throws 400 if it is invalid. */
  private parseSettings(body: unknown): TaskSettings {
    this.logger.log('Verification of the body');
    if (typeof body !== 'object' || body === null) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const { priority, essential } = body as Record<string, unknown>;
    if (priority === undefined && essential === undefined) {
      throw new BadRequestException('Body must contain priority or essential');
    }
    if (
      priority !== undefined &&
      (typeof priority !== 'number' ||
        !Number.isInteger(priority) ||
        priority < 1 ||
        priority > this.tasks.length)
    ) {
      throw new BadRequestException(
        `priority must be an integer between 1 and ${this.tasks.length}`,
      );
    }
    if (essential !== undefined && typeof essential !== 'boolean') {
      throw new BadRequestException('essential must be a boolean');
    }
    return { priority, essential };
  }

  /** Finds a task or throws 404. */
  private find(taskId: string): OptimizationTask {
    this.logger.log('Finding a task');
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);
    return task;
  }
}
