import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { SleepingService, SleepingServiceConfig } from './sleeping-service.js';

@Controller('sleeping-services')
export class SleepingController {
  constructor(private readonly sleepingService: SleepingService) {}

  // Retrieve the status of all services
  @Get()
  getAllServices(): SleepingServiceConfig[] {
    return this.sleepingService.getServicesStatus();
  }

  // Register an activity for a service (waking it up if it is asleep)
  @Post(':name/activity')
  recordActivity(@Param('name') name: string) {
    this.sleepingService.recordActivity(name);
    return {
      message: `Activité enregistrée pour le service : ${name}`,
      timestamp: Date.now(),
    };
  }

  // Force a service into sleep mode
  @Post(':name/sleep')
  putToSleep(@Param('name') name: string) {
    this.sleepingService.putServiceToSleep(name);
    return {
      message: `Service ${name} mis en veille avec succès.`,
    };
  }

  // Force a service to wake up
  @Post(':name/wake')
  wakeUp(@Param('name') name: string) {
    this.sleepingService.wakeUpService(name);
    return {
      message: `Service ${name} réveillé avec succès.`,
    };
  }
}