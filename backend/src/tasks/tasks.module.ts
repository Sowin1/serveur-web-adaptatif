import { Module } from '@nestjs/common';
import { SimulatedTaskExecutor, TASK_EXECUTOR } from './task-executor.js';
import { TaskQueueController } from './task-queue.controller.js';
import { TaskQueueService } from './task-queue.service.js';
import { TASK_DEFINITIONS, TASKS } from './tasks.data.js';

/**
 * Optimization tasks module (energy surplus management).
 * Imported by SitesStatusModule, whose EnergyLevelService gives it the energy level.
 */
@Module({
  controllers: [TaskQueueController],
  providers: [
    TaskQueueService,
    { provide: TASK_EXECUTOR, useClass: SimulatedTaskExecutor },
    { provide: TASK_DEFINITIONS, useValue: TASKS },
  ],
  exports: [TaskQueueService],
})
export class TasksModule {}
