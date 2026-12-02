import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MonitoringServerService } from './monitoring-server.service.js';
import { MonitoringServerController } from './monitoring-server.controller.js';

@Module({
  imports: [HttpModule],
  controllers: [MonitoringServerController],
  providers: [MonitoringServerService],
})
export class MonitoringServerModule {}
