import { Controller, Get, Put, Body } from '@nestjs/common';
import { CalendarPeriodService } from './calendar-period.service.js';
import { CalendarPeriod } from '../types/calendar-period.js';

@Controller('calendar-periods')
export class CalendarPeriodController {
  constructor(private readonly calendarPeriodService: CalendarPeriodService) {}

  // Retrieve all configured periods
  @Get()
  getPeriods(): CalendarPeriod[] {
    return this.calendarPeriodService.getPeriods();
  }

  // Update the complete list of periods
  @Put()
  updatePeriods(@Body() newPeriods: CalendarPeriod[]) {
    this.calendarPeriodService.updatePeriods(newPeriods);
    return {
      message: 'Liste des périodes mise à jour avec succès.',
      data: newPeriods,
    };
  }

  // Retrieve the active override value for today
  @Get('active-override')
  getActivePeriodOverride() {
    const override = this.calendarPeriodService.getActivePeriodOverride();
    return {
      activeOverride: override,
    };
  }
}
