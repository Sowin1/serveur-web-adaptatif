import { Controller, Get } from '@nestjs/common';
import { EngineService } from './engine.service.js';
import { getFeatures, getOfflinePages } from './features.js';
import type { Features } from './features.js';
import type { Service } from './priorities.js';

/**
 * What the frontend reads from the engine.
 * All routes are under `/innovant/energy` (global prefix `innovant`).
 */
@Controller('energy')
export class EnergyController {

  /**
   * @param engine Gives the current level and the services
   */
  constructor(private readonly engine: EngineService) {}

  /**
   * GET /innovant/energy/features
   * What the frontend may show (images, videos, search...).
   * An unknown level is treated as normal (3).
   *
   * @returns The current level and its features
   */
  @Get('features')
  features(): Features & { level: number } {
    const level = this.engine.getLevel() ?? 3; // unknown level = normal
    return { level, ...getFeatures(level) };
  }

  /**
   * GET /innovant/energy/offline
   * Sites the frontend may keep for offline use (level 4 only).
   * An unknown level is treated as normal (3).
   *
   * @returns The level, whether offline mode is on, and the site names to keep
   */
  @Get('offline')
  offline(): { level: number; offline: boolean; pages: string[] } {
    const level = this.engine.getLevel() ?? 3;
    const pages = getOfflinePages(level, this.engine.getServices());
    return { level, offline: pages.length > 0, pages };
  }

  /**
   * GET /innovant/energy/priorities
   * The sites with their priority (chosen in the dashboard) and whether they are online.
   *
   * @returns The services as the engine sees them
   */
  @Get('priorities')
  priorities(): Service[] {
    return this.engine.getServices();
  }
}
