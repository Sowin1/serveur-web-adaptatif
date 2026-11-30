import { Controller, Get } from '@nestjs/common';
import { EngineService } from './engine.service.js';
import { getFeatures, getOfflinePages } from './features.js';
import type { Features } from './features.js';
import type { Service } from './priorities.js';

// What the frontend reads from the engine.
@Controller('energy')
export class EnergyController {
  constructor(private readonly engine: EngineService) {}

  // What the frontend may show (images, videos, search...)
  @Get('features')
  features(): Features & { level: number } {
    const level = this.engine.getLevel() ?? 3; // unknown level = normal
    return { level, ...getFeatures(level) };
  }

  // Sites the frontend may keep for offline use (level 4 only)
  @Get('offline')
  offline(): { level: number; offline: boolean; pages: string[] } {
    const level = this.engine.getLevel() ?? 3;
    const pages = getOfflinePages(level, this.engine.getServices());
    return { level, offline: pages.length > 0, pages };
  }

  // The sites with their priority (chosen in the dashboard) and if they are online
  @Get('priorities')
  priorities(): Service[] {
    return this.engine.getServices();
  }
}
