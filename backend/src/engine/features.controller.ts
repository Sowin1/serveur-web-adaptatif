import { Controller, Get } from '@nestjs/common';
import { EngineService } from './engine.service.js';
import { getFeatures } from './features.js';
import type { Features } from './features.js';
import { getOfflinePages } from './offline.js';

// The frontend reads this to know what it may show (images, videos, search...)
@Controller('energy')
export class FeaturesController {
  constructor(private readonly engine: EngineService) {}

  @Get('features')
  features(): Features & { level: number } {
    const level = this.engine.getLevel() ?? 3; // unknown level = normal
    return { level, ...getFeatures(level) };
  }

  // Pages the frontend may keep for offline use (level 4 only)
  @Get('offline')
  offline(): { level: number; offline: boolean; pages: string[] } {
    const level = this.engine.getLevel() ?? 3;
    const pages = getOfflinePages(level, this.engine.getServices());
    return { level, offline: pages.length > 0, pages };
  }
}
