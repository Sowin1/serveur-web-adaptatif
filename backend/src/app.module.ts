import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { AppService } from './app.service.js';
import { BatteryModule } from './battery/battery.module.js';
import { BatteryAuthModule } from './battery-auth/battery-auth.module.js';
import { SitesStatusModule } from './sites-status/sites-status.module.js';
import { EngineService } from './engine/engine.service.js';
import { StopService } from './stop/stop.service.js';
import { APP_GUARD } from '@nestjs/core';
import { SurvivalGuard } from './engine/survival.guard.js';
import { DeferredJobs } from './engine/deferred-jobs.js';
import { FeaturesController } from './engine/features.controller.js';
import { RegenerationService } from './engine/regeneration.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
    }),
    AuthModule,
    HttpModule,
    BatteryModule,
    BatteryAuthModule,
    SitesStatusModule,
  ],
  controllers: [AppController, FeaturesController],
  providers: [
    AppService,
    EngineService,
    DeferredJobs,
    RegenerationService,
    StopService,
    { provide: APP_GUARD, useClass: SurvivalGuard },
  ],
})
export class AppModule {}
