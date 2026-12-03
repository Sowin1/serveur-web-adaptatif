export type ServiceStatus = 'active' | 'stopped' | 'error' | 'quarantine';

export type StopSource = 'admin' | 'auto';

export type QuarantineCause = 'start' | 'stop' | 'health' | 'manual';

export interface QuarantineInfo {
  cause: QuarantineCause;
  detail: string | null;
  failures: number;
  since: string;
}

export interface TimeSlot {
  start: string;
  end: string;
  daysOfWeek?: number[];
}

export interface ScheduleConfig {
  enabled: boolean;
  slots: TimeSlot[];
}

export type OperatingLevel = 0 | 1 | 2 | 3 | 4;

export interface Service {
  id: string;
  name: string;
  route: string | null;
  status: ServiceStatus;
  active: boolean;
  priority: boolean;
  neverAutoStop: boolean;
  failures: number;
  minLevel: OperatingLevel;
  quarantine: QuarantineInfo | null;
  schedule?: ScheduleConfig;
}

export interface Feature {
  id: string;
  name: string;
  enabled: boolean;
  minLevel: OperatingLevel;
}

export type SitePriority = 1 | 2 | 3 | 4;

export const SITE_PRIORITIES: SitePriority[] = [1, 2, 3, 4];

export const DEFAULT_SITE_PRIORITY: SitePriority = 2;

export interface Site {
  id: string;
  name: string;
  priority: SitePriority;
  alwaysOn: boolean;
  active: boolean;
  services: Service[];
  features: Feature[];
}

export interface QuarantinedService extends QuarantineInfo {
  siteId: string;
  siteName: string;
  serviceId: string;
  serviceName: string;
}

export interface EnergyStatus {
  level: OperatingLevel | null;
  label: string | null;
  percentage: number | null;
  charging: boolean | null;
  batteryId: string | null;
  updatedAt: string | null;
  error: string | null;
}

export interface SiteSettings {
  priority?: SitePriority;
  alwaysOn?: boolean;
}

export interface ServiceSettings {
  priority?: boolean;
  neverAutoStop?: boolean;
  minLevel?: OperatingLevel;
  schedule?: ScheduleConfig;
}

export type TaskStatus =
  'pending' | 'running' | 'suspended' | 'paused' | 'done' | 'failed';

export interface TaskDefinition {
  id: string;
  name: string;
  description: string;
  minLevel: OperatingLevel;
  essential: boolean;
  durationMs: number;
  intervalMs: number | null;
}

export interface OptimizationTask extends TaskDefinition {
  priority: number;
  heavy: boolean;
  status: TaskStatus;
  progress: number;
  runs: number;
  startedAt: string | null;
  finishedAt: string | null;
  lastError: string | null;
  lastResult: string | null;
  forced: boolean;
  simulated: boolean;
  nextRunAt: string | null;
}

export interface TaskSettings {
  priority?: number;
  essential?: boolean;
}
