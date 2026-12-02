import { Injectable } from '@nestjs/common';
import { TimeSlot } from '../types/schedules.js';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class SchedulerService {
  private readonly logger = new ConsoleLogger('SchedulerService');
  private activeSlots: TimeSlot[] = [
    { start: '08:00', end: '19:00', daysOfWeek: [1, 2, 3, 4, 5] },
  ];

  getSlots(): TimeSlot[] {
    this.logger.log("Get the slots of the schedule");
    return this.activeSlots;
  }

  updateSlots(newSlots: TimeSlot[]): void {
    this.logger.log("Update the slots of the schedule");
    this.activeSlots = newSlots;
  }

  isCurrentlyActive(): boolean {
    this.logger.log("Verification of the activity of the schedule");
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
