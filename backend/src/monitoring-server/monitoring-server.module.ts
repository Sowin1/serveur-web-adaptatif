import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import {} from './monitoring-server.controller.js';
import { MonitoringServerService } from './monitoring-server.service.js';
import { MonitoringServerController } from './monitoring-server.controller.js';
import { ProjectAuthModule } from '../project-auth/project-auth.module.js';

@Module({
  imports: [HttpModule, ProjectAuthModule],
  controllers: [MonitoringServerController],
  providers: [MonitoringServerService],
})
export class MonitoringServerModule {}
