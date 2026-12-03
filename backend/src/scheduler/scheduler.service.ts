import { Inject, Injectable, Optional } from '@nestjs/common';
import { TimeSlot } from '../types/schedules.js';
import { ConsoleLogger } from '@nestjs/common';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

@Injectable()
export class SchedulerService {
  private readonly logger = new ConsoleLogger('SchedulerService');
  private activeSlots: TimeSlot[] = [
    { start: '08:00', end: '19:00', daysOfWeek: [1, 2, 3, 4, 5] },
  ];

  constructor(
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      this.activeSlots = this.storage.get(
        'schedulerSlots',
        this.activeSlots as unknown as JsonValue,
      ) as unknown as TimeSlot[];
    }
  }

  getSlots(): TimeSlot[] {
    return structuredClone(this.activeSlots);
  }

  updateSlots(newSlots: TimeSlot[]): void {
    this.activeSlots = structuredClone(newSlots);
    this.storage?.setNow(
      'schedulerSlots',
      this.activeSlots as unknown as JsonValue,
    );
  }

  isCurrentlyActive(): boolean {
    this.logger.log('Verification of the activity of the schedule');
    const now = new Date();
    const currentDay = now.getDay();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    return this.activeSlots.some((slot) => {
      if (slot.daysOfWeek && !slot.daysOfWeek.includes(currentDay))
        return false;
      const [sH, sM] = slot.start.split(':').map(Number);
      const [eH, eM] = slot.end.split(':').map(Number);
      const startMin = sH * 60 + sM;
      const endMin = eH * 60 + eM;

      return currentMinutes >= startMin && currentMinutes <= endMin;
    });
  }
}
