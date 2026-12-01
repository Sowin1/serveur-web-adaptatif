import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { TaskQueueService } from './task-queue.service.js';
import type { OptimizationTask } from './tasks.types.js';

/**
 * Routes of the optimization task queue (energy surplus management).
 * Protected by a project JWT (Authorization: Bearer).
 */
@Controller('tasks')
export class TaskQueueController {
  constructor(private readonly taskQueueService: TaskQueueService) {}

  /** Every optimization task, sorted by priority. */
  @UseGuards(AuthGuard('project'))
  @Get()
  getTasks(): OptimizationTask[] {
    return this.taskQueueService.getTasks();
  }

  /** One optimization task. */
  @UseGuards(AuthGuard('project'))
  @Get(':taskId')
  getTask(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.getTask(taskId);
  }

  /** Changes the priority and/or the essential flag of a task. */
  @UseGuards(AuthGuard('project'))
  @Post(':taskId/settings')
  @HttpCode(200)
  updateSettings(
    @Param('taskId') taskId: string,
    @Body() body: unknown,
  ): OptimizationTask[] {
    return this.taskQueueService.updateSettings(taskId, body);
  }

  /** Starts a task now, even if the battery is not abundant (refused at level 0). */
  @UseGuards(AuthGuard('project'))
  @Post(':taskId/force')
  @HttpCode(200)
  force(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.force(taskId);
  }

  /** Pauses a task. */
  @UseGuards(AuthGuard('project'))
  @Post(':taskId/pause')
  @HttpCode(200)
  pause(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.pause(taskId);
  }

  /** Resumes a paused task. */
  @UseGuards(AuthGuard('project'))
  @Post(':taskId/resume')
  @HttpCode(200)
  resume(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.resume(taskId);
  }

  /** Runs a finished or failed task again. */
  @UseGuards(AuthGuard('project'))
  @Post(':taskId/requeue')
  @HttpCode(200)
  requeue(@Param('taskId') taskId: string): OptimizationTask {
    return this.taskQueueService.requeue(taskId);
  }
}
