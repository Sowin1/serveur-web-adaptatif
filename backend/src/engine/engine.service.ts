import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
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
import { StorageService, type JsonValue } from '../storage/storage.service.js';

interface SavedEngineState {
  services: Service[];
  level: Level | null;
  levelSince: number;
  samples: number[];
  charging: boolean;
}

/**
 * How often the battery level is read (ms).
 */
const CHECK_INTERVAL_MS = 5000;

/**
 * How many battery values we remember
 */
const MAX_SAMPLES = 5;

/**
 * One service restarted every 10 seconds
 */
const RESTORE_STEP_MS = 10000;

/**
 * The level must stay the same this long first
 */
const STABLE_MS = 30000;

/**
 * The energy decision engine: reads the level, cuts services when the energy
 * goes down and brings them back one by one when it goes up.
 */
@Injectable()
export class EngineService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(EngineService.name);
  private services: Service[] = SERVICES.map((s) => ({ ...s }));
  private level: Level | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private restoreTimer: ReturnType<typeof setInterval> | undefined;
  private levelSince = 0;
  private samples: number[] = [];
  private charging = false;

  /**
   * @param energy Gives the level and percentage read from the battery
   * @param deferred Queue of heavy jobs postponed until the energy comes back
   */
  constructor(
    private readonly energy: EnergyLevelService,
    private readonly deferred: DeferredJobs,
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      const saved = this.storage.get(
        'engine',
        this.snapshot() as unknown as JsonValue,
      ) as unknown as SavedEngineState;
      if (Array.isArray(saved.services)) this.services = saved.services;
      if (saved.level === null || [0, 1, 2, 3, 4].includes(saved.level)) {
        this.level = saved.level;
      }
      if (typeof saved.levelSince === 'number')
        this.levelSince = saved.levelSince;
      if (Array.isArray(saved.samples)) this.samples = saved.samples;
      if (typeof saved.charging === 'boolean') this.charging = saved.charging;
    }
  }

  /**
   * Starts the two timers (check and restore)
   */
  onApplicationBootstrap() {
    this.timer = setInterval(() => this.check(), CHECK_INTERVAL_MS);
    this.restoreTimer = setInterval(() => this.restoreNext(), RESTORE_STEP_MS);
  }

  /**
   * Stops the two timers
   */
  onApplicationShutdown() {
    clearInterval(this.timer);
    clearInterval(this.restoreTimer);
  }

  /**
   * Reads the level that comes from the battery API and applies it.
   * Does nothing if the battery has not been read yet (level is null).
   */
  check() {
    const status = this.energy.getStatus();
    if (status.level === null) return;
    this.remember(status.percentage, status.charging);
    this.handleLevel(status.level);
  }

  /**
   * Keeps the last battery values, only when they change.
   * Ignores a percentage that is not a number.
   *
   * @param percentage Battery percentage as given by the status
   * @param charging True if the battery is charging
   */
  private remember(percentage: unknown, charging: unknown) {
    this.charging = charging === true;
    this.persist();
    if (typeof percentage !== 'number') return;
    if (this.samples[this.samples.length - 1] === percentage) return;
    this.samples.push(percentage);
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
    this.persist();
  }

  /**
   * Tells if the battery is going down. Used to decide if pages are pre-generated.
   *
   * @returns true if a battery drop is expected
   */
  isDropExpected(): boolean {
    return isBatteryDropping(this.samples, this.charging);
  }

  /**
   * Called with the current level. Does something only when the level changes.
   * Going down: services are cut right away (safety first).
   * Going up: nothing now, restoreNext() brings them back one by one.
   *
   * @param level The level just read
   * @param now Current time in ms (default: `Date.now()`, injected in tests)
   * @returns The log lines of the services cut (empty if nothing happened)
   */
  handleLevel(level: Level, now = Date.now()): string[] {
    if (level === this.level) return [];

    const previous = this.level;
    this.level = level;
    this.levelSince = now;
    this.logger.log(`Level ${previous ?? 'unknown'} -> ${level}`);

    const goingUp = previous !== null && level > previous;
    const logs = goingUp ? [] : cutService(this.services, level);

    for (const line of logs) this.logger.log(line);
    this.persist();
    return logs;
  }

  /**
   * Progressive restoration: restarts ONE service, the most important first.
   * Waits until the level has been stable for STABLE_MS (no yo-yo effect).
   * When every allowed service is back and heavy jobs are allowed,
   * runs the jobs that were waiting.
   *
   * @param now Current time in ms (default: Date.now(), injected in tests)
   * @returns The log line of the restarted service, or null if nothing was restarted
   */
  restoreNext(now = Date.now()): string | null {
    if (this.level === null) return null;
    if (now - this.levelSince < STABLE_MS) return null;

    const log = restartOne(this.services, this.level);
    if (log === null) return null;
    this.logger.log(log);

    if (this.isRestored(this.level) && getFeatures(this.level).heavyJobs) {
      void this.deferred.flush();
    }
    this.persist();
    return log;
  }

  /**
   * Tells if every service allowed at this level is online again.
   *
   * @param level The level to check
   * @returns True if nothing is left to restart
   */
  private isRestored(level: Level): boolean {
    return !this.services.some((s) => !s.online && isOnline(level, s.priority));
  }

  /**
   * Runs a heavy job now if the level allows it, otherwise keeps it for later.
   * An unknown level is treated as normal (3).
   *
   * @param name Job name, used in the logs
   * @param run The job itself
   * @returns "done" if it ran now, "deferred" if it was postponed
   */
  async runHeavy(
    name: string,
    run: () => void | Promise<void>,
  ): Promise<'done' | 'deferred'> {
    const level = this.level ?? 3;
    if (!getFeatures(level).heavyJobs) {
      this.deferred.defer(name, run);
      return 'deferred';
    }
    await run();
    return 'done';
  }

  /**
   * The current level, or null before the first battery reading
   */
  getLevel(): Level | null {
    return this.level;
  }

  /**
   * @returns The services with their current "online" state
   */
  getServices(): Service[] {
    return structuredClone(this.services);
  }

  private snapshot(): SavedEngineState {
    return {
      services: this.services,
      level: this.level,
      levelSince: this.levelSince,
      samples: this.samples,
      charging: this.charging,
    };
  }

  private persist(): void {
    this.storage?.setNow('engine', this.snapshot() as unknown as JsonValue);
  }
}
