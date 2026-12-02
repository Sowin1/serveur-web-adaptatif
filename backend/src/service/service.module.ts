import { Module } from '@nestjs/common';
import { SleepingController } from './service.controller.js';
import { SleepingService } from './sleeping-service.js';

@Module({
  controllers: [SleepingController],
  providers: [SleepingService],
})
export class SleepingModule {}
