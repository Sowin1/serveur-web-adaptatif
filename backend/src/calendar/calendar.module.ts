import { Module } from '@nestjs/common';
import { CalendarPeriodController } from './calendar.controller.js';
import { CalendarPeriodService } from './calendar-period.service.js';

@Module({
  controllers: [CalendarPeriodController],
  providers: [CalendarPeriodService],
  exports: [CalendarPeriodService],
})
export class CalendarPeriodModule {}
