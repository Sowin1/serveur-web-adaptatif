import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationShutdown,
} from '@nestjs/common';
import { TASK_EXECUTOR } from './task-executor.js';
import type { TaskExecutor } from './task-executor.js';
import { TASK_DEFINITIONS } from './tasks.data.js';
import type { OperatingLevel } from '../sites-status/sites.types.js';
import { ConsoleLogger } from '@nestjs/common';
import type {
  OptimizationTask,
  TaskDefinition,
  TaskSettings,
} from './tasks.types.js';

/** Number of tasks that may run at the same time, by operating level. */
export const MAX_RUNNING: Record<OperatingLevel, number> = {
  0: 0,
  1: 1,
  2: 1,
  3: 1,
  4: 2,
};

/**
 * Queue of the optimization tasks (cache, compression, static pages...).
 * Heavy tasks run when there is surplus energy (level 4), the most important first.
 * When the level drops, the tasks that are not essential are suspended and resume later.
 */
@Injectable()
export class TaskQueueService implements OnApplicationShutdown {
  private readonly loggers = new ConsoleLogger('TaskQueueService');
  private readonly logger = new Logger(TaskQueueService.name);
  private readonly tasks: OptimizationTask[];
  private readonly controllers = new Map<string, AbortController>();
  private level: OperatingLevel | null = null;

  constructor(
    @Inject(TASK_EXECUTOR) private readonly executor: TaskExecutor,
    @Inject(TASK_DEFINITIONS) definitions: TaskDefinition[],
  ) {
    this.loggers.log(TaskQueueService);
    this.tasks = definitions.map((definition, index) =>
      this.createTask(definition, index + 1),
    );
  }

  /** Stops the running tasks when the application closes. */
  onApplicationShutdown(): void {
    this.loggers.log(TaskQueueService);
    for (const controller of this.controllers.values()) controller.abort();
    this.controllers.clear();
  }

  /** Returns every task, sorted by priority. */
  getTasks(): OptimizationTask[] {
    this.loggers.log(TaskQueueService);
    return this.tasks.map((task) => ({ ...task }));
  }

  /** Returns one task. Throws 404 if it does not exist. */
  getTask(taskId: string): OptimizationTask {
    this.loggers.log(TaskQueueService);
    return { ...this.find(taskId) };
  }

  /**
   * Adds a task at the end of the queue, so other modules can plug their own work.
   * Throws 409 if a task with the same id already exists.
   */
  register(definition: TaskDefinition): OptimizationTask {
    this.loggers.log(TaskQueueService);
    if (this.tasks.some((task) => task.id === definition.id)) {
      throw new ConflictException(`Task ${definition.id} already exists`);
    }
    const task = this.createTask(definition, this.tasks.length + 1);
    this.tasks.push(task);
    this.schedule();
    return { ...task };
  }

  /** Applies a new operating level, then starts or suspends tasks. */
  applyLevel(level: OperatingLevel): OptimizationTask[] {
    this.loggers.log(TaskQueueService);
    this.level = level;
    this.schedule();
    return this.getTasks();
  }

  /**
   * Changes the priority and/or the essential flag of a task.
   * @param body { priority?: number, essential?: boolean }
   */
  updateSettings(taskId: string, body: unknown): OptimizationTask[] {
    this.loggers.log(TaskQueueService);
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
    return this.getTasks();
  }

  /** Pauses a task (stops it if it runs). It will not restart until resumed. */
  pause(taskId: string): OptimizationTask {
    this.loggers.log(TaskQueueService);
    const task = this.find(taskId);
    if (['paused', 'done', 'failed'].includes(task.status)) {
      throw new ConflictException(`Task ${taskId} cannot be paused`);
    }
    this.abort(task);
    task.status = 'paused';
    this.schedule();
    return { ...task };
  }

  /** Puts a paused task back in the queue, where it resumes from its progress. */
  resume(taskId: string): OptimizationTask {
    this.loggers.log(TaskQueueService);
    const task = this.find(taskId);
    if (task.status !== 'paused') {
      throw new ConflictException(`Task ${taskId} is not paused`);
    }
    task.status = task.progress > 0 ? 'suspended' : 'pending';
    this.schedule();
    return { ...task };
  }

  /** Puts a finished or failed task back in the queue, from the start. */
  requeue(taskId: string): OptimizationTask {
    this.loggers.log(TaskQueueService);
    const task = this.find(taskId);
    if (task.status !== 'done' && task.status !== 'failed') {
      throw new ConflictException(`Task ${taskId} is not finished`);
    }
    task.status = 'pending';
    task.progress = 0;
    task.lastError = null;
    task.finishedAt = null;
    this.schedule();
    return { ...task };
  }

  /**
   * Core of the queue: suspends the running tasks that the energy level no longer
   * allows, then starts the waiting tasks by priority, up to MAX_RUNNING.
   */
  private schedule(): void {
    this.loggers.log(TaskQueueService);
    if (this.level === null) return;
    const level = this.level;
    for (const task of this.tasks) {
      if (task.status === 'running' && !this.canKeepRunning(task, level)) {
        this.abort(task);
        task.status = 'suspended';
        this.logger.log(`Task ${task.id} suspended (energy level ${level})`);
      }
    }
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

  /** A running task continues if its level is reached, or if it is essential. */
  private canKeepRunning(
    task: OptimizationTask,
    level: OperatingLevel,
  ): boolean {
    this.loggers.log(TaskQueueService);
    if (level === 0) return false;
    return task.essential || level >= task.minLevel;
  }

  /** Starts (or resumes) a task through the executor. */
  private start(task: OptimizationTask): void {
    this.loggers.log(TaskQueueService);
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
            }
          },
        },
      )
      .then(() => {
        if (controller.signal.aborted) return;
        task.status = 'done';
        task.progress = 100;
        task.runs += 1;
        task.finishedAt = new Date().toISOString();
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        task.status = 'failed';
        task.lastError = error instanceof Error ? error.message : String(error);
        task.finishedAt = new Date().toISOString();
        this.logger.warn(`Task ${task.id} failed: ${task.lastError}`);
      })
      .finally(() => {
        if (this.controllers.get(task.id) === controller) {
          this.controllers.delete(task.id);
          this.schedule();
        }
      });
  }

  /** Stops the executor of a running task, keeping its progress. */
  private abort(task: OptimizationTask): void {
    this.loggers.log(TaskQueueService);
    this.controllers.get(task.id)?.abort();
    this.controllers.delete(task.id);
  }

  /** Builds the API state of a task from its definition. */
  private createTask(
    definition: TaskDefinition,
    priority: number,
  ): OptimizationTask {
    this.loggers.log(TaskQueueService);
    return {
      ...definition,
      priority,
      heavy: definition.minLevel >= 4,
      status: 'pending',
      progress: 0,
      runs: 0,
      startedAt: null,
      finishedAt: null,
      lastError: null,
    };
  }

  /** Validates the body of updateSettings. Throws 400 if it is invalid. */
  private parseSettings(body: unknown): TaskSettings {
    this.loggers.log(TaskQueueService);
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
    this.loggers.log(TaskQueueService);
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) throw new NotFoundException(`Task ${taskId} not found`);
    return task;
  }
}
