import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { TaskQueueService } from './task-queue.service.js';
import type { OptimizationTask } from './tasks.types.js';

/** Routes of the optimization task queue (energy surplus management). */
@Controller('tasks')
export class TaskQueueController {
  constructor(private readonly taskQueueService: TaskQueueService) {}

  /** Every optimization task, sorted by priority. */
  @Get()
  getTasks(): OptimizationTask[] {
    return this.taskQueueService.getTasks();
  }

  /** One optimization task. */
  @Get(':taskId')
  getTask(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.getTask(taskId);
  }

  /** Changes the priority and/or the essential flag of a task. */
  @Post(':taskId/settings')
  @HttpCode(200)
  updateSettings(
    @Param('taskId') taskId: string,
    @Body() body: unknown,
  ): OptimizationTask[] {
    return this.taskQueueService.updateSettings(taskId, body);
  }

  /** Pauses a task. */
  @Post(':taskId/pause')
  @HttpCode(200)
  pause(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.pause(taskId);
  }

  /** Resumes a paused task. */
  @Post(':taskId/resume')
  @HttpCode(200)
  resume(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.resume(taskId);
  }

  /** Runs a finished or failed task again. */
  @Post(':taskId/requeue')
  @HttpCode(200)
  requeue(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.requeue(taskId);
  }
}
