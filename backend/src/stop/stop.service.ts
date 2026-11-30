import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { EnergyLevelService } from '../sites-status/energy-level.service.js';
import { isAllowed } from '../engine/rules.js';
import type { Level } from '../engine/rules.js';

// Tests only: put 0 here to simulate level 0. Keep null to use the real battery.
const FORCE_LEVEL = null as Level | null;

const CHECK_INTERVAL_MS = 5000;

// Fake cache, until the real one exists
export const PAGES: { path: string; status: string; visits: number }[] = [
  { path: '/home', status: 'fresh', visits: 120 },
  { path: '/catalog', status: 'to_regenerate', visits: 80 },
  { path: '/contact', status: 'fresh', visits: 30 },
];

@Injectable()
export class StopService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private logger = new Logger(StopService.name);
  private stopAsked = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  // Where the cache is saved (relative to the folder the server is started from)
  saveFile = 'data/cache-save.json';

  constructor(private readonly energy: EnergyLevelService) {}

  // Runs when the server starts
  onApplicationBootstrap() {
    this.loadCache();

    // Every 5 seconds, look at the level that comes from the battery API
    this.timer = setInterval(() => {
      const level = FORCE_LEVEL ?? this.energy.getStatus().level;
      if (level === null) return; // battery not read yet
      this.checkLevel(level);
    }, CHECK_INTERVAL_MS);
  }

  // Level 0 = ask the server to stop
  checkLevel(level: Level) {
    if (this.stopAsked) return; // already asked, do nothing
    if (!isAllowed(level, 'stop')) return; // not level 0, do nothing

    this.stopAsked = true;
    this.logger.warn('Level 0: clean stop requested');
    process.kill(process.pid, 'SIGTERM'); // same as Ctrl+C
  }

  // Runs when the server stops (Ctrl+C or SIGTERM)
  onApplicationShutdown(signal?: string) {
    clearInterval(this.timer);
    this.logger.log(`Shutdown requested (${signal ?? 'unknown signal'})`);
    this.saveCache();
    this.logger.log('Clean stop done');
  }

  // Write the cache in a file
  saveCache() {
    mkdirSync(dirname(this.saveFile), { recursive: true });
    const content = {
      date: new Date().toISOString(),
      batteryLevel: this.energy.getStatus().percentage,
      pages: PAGES,
    };
    writeFileSync(this.saveFile, JSON.stringify(content, null, 2));
    this.logger.log(`Cache saved: ${PAGES.length} pages`);
  }

  // Read the file back when the server starts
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
