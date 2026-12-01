import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SimulatedTaskExecutor, TASK_EXECUTOR } from './task-executor.js';
import { RealTaskExecutor } from './real-task-executor.js';
import { STATE_BACKUP, StateBackupService } from './state-backup.service.js';
import { TaskQueueController } from './task-queue.controller.js';
import { TaskQueueService } from './task-queue.service.js';
import { TASK_DEFINITIONS, TASKS } from './tasks.data.js';
import {
  isRealTasksMode,
  stateFilePath,
  tasksOptionsFrom,
} from './tasks.options.js';
import { ProjectAuthModule } from '../project-auth/project-auth.module.js';

/**
 * Optimization tasks module (energy surplus management).
 * Imported by SitesStatusModule, whose EnergyLevelService gives it the energy level.
 */
@Module({
  imports: [ProjectAuthModule],
  controllers: [TaskQueueController],
  providers: [
    TaskQueueService,
    {
      provide: STATE_BACKUP,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new StateBackupService(
          isRealTasksMode(config)
            ? stateFilePath(tasksOptionsFrom(config))
            : null,
        ),
    },
    {
      provide: TASK_EXECUTOR,
      inject: [ConfigService, STATE_BACKUP],
      useFactory: (config: ConfigService, backup: StateBackupService) =>
        isRealTasksMode(config)
          ? new RealTaskExecutor(tasksOptionsFrom(config), backup)
          : new SimulatedTaskExecutor(),
    },
    { provide: TASK_DEFINITIONS, useValue: TASKS },
  ],
  exports: [TaskQueueService, STATE_BACKUP],
})
export class TasksModule {}
