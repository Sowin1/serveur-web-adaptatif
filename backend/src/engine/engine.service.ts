import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { EnergyLevelService } from '../sites-status/energy-level.service.js';
import { DeferredJobs } from './deferred-jobs.js';
import { isBatteryDropping } from './drop.js';
import { getFeatures } from './features.js';
import {
  SERVICES,
  cutService,
  isOnline,
  restartOne,
  type Service,
} from './priorities.js';
import type { Level } from './rules.js';

const CHECK_INTERVAL_MS = 5000;
const MAX_SAMPLES = 5; // how many battery values we remember
const RESTORE_STEP_MS = 10000; // one service restarted every 10 seconds
const STABLE_MS = 30000; // the level must stay the same this long first

@Injectable()
export class EngineService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(EngineService.name);
  private services: Service[] = SERVICES.map((s) => ({ ...s }));
  private level: Level | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private restoreTimer: ReturnType<typeof setInterval> | undefined;
  private levelSince = 0; // when the current level started
  private samples: number[] = []; // last battery percentages, oldest first
  private charging = false;

  constructor(
    private readonly energy: EnergyLevelService,
    private readonly deferred: DeferredJobs,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => this.check(), CHECK_INTERVAL_MS);
    this.restoreTimer = setInterval(() => this.restoreNext(), RESTORE_STEP_MS);
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
    clearInterval(this.restoreTimer);
  }

  // Read the level that comes from the battery API
  check() {
    const status = this.energy.getStatus();
    if (status.level === null) return; // battery not read yet
    this.remember(status.percentage, status.charging);
    this.handleLevel(status.level);
  }

  // Keep the last battery values, only when they change
  private remember(percentage: unknown, charging: unknown) {
    this.charging = charging === true;
    if (typeof percentage !== 'number') return;
    if (this.samples[this.samples.length - 1] === percentage) return;
    this.samples.push(percentage);
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
  }

  // Is the battery going down? (used to decide if we pre-generate)
  isDropExpected(): boolean {
    return isBatteryDropping(this.samples, this.charging);
  }

  // Called with the current level. Does something only when the level changes.
  // Going down: services are cut right away (safety first).
  // Going up: nothing now, restoreNext() brings them back one by one.
  handleLevel(level: Level, now = Date.now()): string[] {
    if (level === this.level) return [];

    const previous = this.level;
    this.level = level;
    this.levelSince = now;
    this.logger.log(`Level ${previous ?? 'unknown'} -> ${level}`);

    const goingUp = previous !== null && level > previous;
    const logs = goingUp ? [] : cutService(this.services, level);

    for (const line of logs) this.logger.log(line);
    return logs;
  }

  // Progressive restoration: restart ONE service, the most important first.
  // It waits until the level has been stable for a while (no yo-yo).
  restoreNext(now = Date.now()): string | null {
    if (this.level === null) return null;
    if (now - this.levelSince < STABLE_MS) return null;

    const log = restartOne(this.services, this.level);
    if (log === null) return null;
    this.logger.log(log);

    // Everything is back: run the heavy jobs that were waiting
    if (this.isRestored(this.level) && getFeatures(this.level).heavyJobs) {
      void this.deferred.flush();
    }
    return log;
  }

  // Is every service allowed at this level online again?
  private isRestored(level: Level): boolean {
    return !this.services.some((s) => !s.online && isOnline(level, s.priority));
  }

  // Run a heavy job now if the level allows it, otherwise keep it for later
  async runHeavy(
    name: string,
    run: () => void | Promise<void>,
  ): Promise<'done' | 'deferred'> {
    const level = this.level ?? 3; // unknown level = normal
    if (!getFeatures(level).heavyJobs) {
      this.deferred.defer(name, run);
      return 'deferred';
    }
    await run();
    return 'done';
  }

  getLevel(): Level | null {
    return this.level;
  }

  getServices(): Service[] {
    return this.services;
  }
}
