import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { BatteryService } from '../battery/battery.service.js';
import { EnergyLevelService } from './energy-level.service.js';
import { BatteryEnergySource, ENERGY_SOURCE } from './energy-source.js';
import { SERVICE_RUNNER, SimulatedServiceRunner } from './service-runner.js';
import { SitesStatusController } from './sites-status.controller.js';
import { SitesStatusService } from './sites-status.service.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { SITE_DEFINITIONS, SITES } from './sites.data.js';
import { SITES_STATE_SINK } from './sites-state-sink.js';
import { NginxConfigWriter } from '../nginx/nginx-config.writer.js';
import { NginxServiceRunner } from '../nginx/nginx-service-runner.js';
import { isNginxMode, nginxOptionsFrom } from '../nginx/nginx.options.js';

/**
 * Sites and services module. Exports SitesStatusService and EnergyLevelService
 * so other modules (arbitration, cache...) can use them. Imports TasksModule
 * so the energy level is also applied to the optimization tasks.
 * With SERVICE_RUNNER=nginx in the .env, services are opened and closed for
 * real through the nginx configuration; otherwise they are simulated.
 */
@Module({
  imports: [HttpModule, TasksModule],
  controllers: [SitesStatusController],
  providers: [
    SitesStatusService,
    EnergyLevelService,
    BatteryService,
    { provide: ENERGY_SOURCE, useClass: BatteryEnergySource },
    {
      provide: SERVICE_RUNNER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        isNginxMode(config)
          ? new NginxServiceRunner(nginxOptionsFrom(config))
          : new SimulatedServiceRunner(),
    },
    {
      provide: SITES_STATE_SINK,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        isNginxMode(config)
          ? new NginxConfigWriter(nginxOptionsFrom(config))
          : null,
    },
    { provide: SITE_DEFINITIONS, useValue: SITES },
  ],
  exports: [SitesStatusService, EnergyLevelService],
})
export class SitesStatusModule {}
