import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { EnergyLevelService } from '../sites-status/energy-level.service.js';
import { isAllowed } from '../engine/rules.js';
import type { Level } from '../engine/rules.js';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

/**
 * Tests only: put 0 here to simulate level 0.
 * Keep null to use the real battery.
 */
const FORCE_LEVEL = null as Level | null;

/**
 *  How often the battery level is checked (ms)
 */
const CHECK_INTERVAL_MS = 5000;

/**
 * Fake cache, until the real one exists.
 * Each page has its path, its status ("fresh", "to_regenerate"...) and its number of visits.
 * It is saved at shutdown and restored at startup.
 */
export const PAGES: { path: string; status: string; visits: number }[] = [
  { path: '/home', status: 'fresh', visits: 120 },
  { path: '/catalog', status: 'to_regenerate', visits: 80 },
  { path: '/contact', status: 'fresh', visits: 30 },
];

/**
 * Stops the server cleanly when the level reaches 0 (the rules table decides):
 * the cache is written to a file before the process ends, so nothing is lost.
 */
@Injectable()
export class StopService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(StopService.name);
  private stopAsked = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  saveFile = 'data/cache-save.json';

  /**
   * @param energy Gives the level and the battery percentage
   */
  constructor(
    private readonly energy: EnergyLevelService,
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      const pages = this.storage.get(
        'cachePages',
        PAGES as unknown as JsonValue,
      ) as unknown as typeof PAGES;
      PAGES.splice(0, PAGES.length, ...pages);
    }
  }

  /**
   * Runs when the server starts: restores the saved cache, then checks the
   * level every 5 seconds. Does nothing while the battery has not been read yet.
   */
  onApplicationBootstrap() {
    if (!this.storage) this.loadCache();

    this.timer = setInterval(() => {
      const level = FORCE_LEVEL ?? this.energy.getStatus().level;
      if (level === null) return; // battery not read yet
      this.checkLevel(level);
    }, CHECK_INTERVAL_MS);
  }

  /**
   * Asks the server to stop if the rules allow it at this level (level 0 only).
   * Sends SIGTERM to the process, which is the same as Ctrl+C: Nest then calls
   * `onApplicationShutdown`, so the cache is saved before the end.
   * Does nothing if the stop was already asked.
   *
   * @param level The current energy level
   */
  checkLevel(level: Level) {
    if (this.stopAsked) return;
    if (!isAllowed(level, 'stop')) return;

    this.stopAsked = true;
    this.logger.warn('Level 0: clean stop requested');
    process.kill(process.pid, 'SIGTERM'); // same as Ctrl+C
  }

  /**
   * Runs when the server stops (Ctrl+C or SIGTERM): stops the timer and saves the cache.
   *
   * @param signal The signal that stopped the server, for the logs
   */
  onApplicationShutdown(signal?: string) {
    clearInterval(this.timer);
    this.logger.log(`Shutdown requested (${signal ?? 'unknown signal'})`);
    this.saveCache();
    this.logger.log('Clean stop done');
  }

  /**
   * Writes the cache in `saveFile`, with the date and the battery percentage.
   * Creates the folder if it does not exist.
   */
  saveCache() {
    if (this.storage) {
      this.storage.setNow('cachePages', PAGES as unknown as JsonValue);
      this.logger.log(`Cache saved: ${PAGES.length} pages`);
      return;
    }
    mkdirSync(dirname(this.saveFile), { recursive: true });
    const content = {
      date: new Date().toISOString(),
      batteryLevel: this.energy.getStatus().percentage,
      pages: PAGES,
    };
    writeFileSync(this.saveFile, JSON.stringify(content, null, 2));
    this.logger.log(`Cache saved: ${PAGES.length} pages`);
  }

  /**
   * Reads the cache back from `saveFile` when the server starts.
   * No file: the default cache is kept. Unreadable file: it is ignored.
   */
  loadCache() {
    if (!existsSync(this.saveFile)) {
      this.logger.log('No saved cache, starting with the default one');
      return;
    }
    try {
      const content = JSON.parse(readFileSync(this.saveFile, 'utf-8'));
      PAGES.length = 0;
      PAGES.push(...content.pages);
      this.logger.log(`Cache restored: ${PAGES.length} pages`);
    } catch {
      this.logger.warn('Saved cache is unreadable, ignored');
    }
  }
}
