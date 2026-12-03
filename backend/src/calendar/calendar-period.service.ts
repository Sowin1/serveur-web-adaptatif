import { Inject, Injectable, Optional } from '@nestjs/common';
import { CalendarPeriod } from '../types/calendar-period.js';
import { ConsoleLogger } from '@nestjs/common';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

@Injectable()
export class CalendarPeriodService {
  private readonly logger = new ConsoleLogger(CalendarPeriodService.name);
  private periods: CalendarPeriod[] = [
    {
      name: 'Mode Hiver / Économie renforcée',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      modeOverride: 2,
    },
  ];

  constructor(
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      this.periods = this.storage.get(
        'calendarPeriods',
        this.periods as unknown as JsonValue,
      ) as unknown as CalendarPeriod[];
    }
  }

  getPeriods(): CalendarPeriod[] {
    return structuredClone(this.periods);
  }

  updatePeriods(newPeriods: CalendarPeriod[]): void {
    this.periods = structuredClone(newPeriods);
    this.storage?.setNow(
      'calendarPeriods',
      this.periods as unknown as JsonValue,
    );
  }

  getActivePeriodOverride(): number | null {
    this.logger.log('Get the activ period');
    const today = new Date().toISOString().split('T')[0]; // "YYYY-MM-DD"

    const activePeriod = this.periods.find((period) => {
      return today >= period.startDate && today <= period.endDate;
    });

    return activePeriod ? activePeriod.modeOverride : null;
  }
}
