import type { OperatingLevel } from '../sites-status/sites.types.js';

/**
 * State of an optimization task.
 * 'suspended' = stopped by the energy management, 'paused' = stopped by the admin.
 */
export type TaskStatus =
  'pending' | 'running' | 'suspended' | 'paused' | 'done' | 'failed';

/** Initial definition of an optimization task, used in tasks.data.ts. */
export interface TaskDefinition {
  id: string;
  name: string;
  description: string;
  minLevel: OperatingLevel;
  essential: boolean;
  durationMs: number;
}

/**
 * An optimization task as returned by the API.
 * priority 1 runs first, heavy tasks only start at level 4,
 * essential tasks are not suspended when the energy level drops.
 */
export interface OptimizationTask extends TaskDefinition {
  priority: number;
  heavy: boolean;
  status: TaskStatus;
  progress: number;
  runs: number;
  startedAt: string | null;
  finishedAt: string | null;
  lastError: string | null;
}

/** Body accepted by POST /tasks/:taskId/settings. */
export interface TaskSettings {
  priority?: number;
  essential?: boolean;
}
