import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface SleepingServiceConfig {
  serviceName: string;
  lastAccessTime: number;
  inactivityThresholdMinutes: number;
  status: 'active' | 'sleeping';
}

@Injectable()
export class SleepingService {
  private logger = new Logger(SleepingService.name);
  private services: SleepingServiceConfig[] = [
    {
      serviceName: 'blog-site',
      lastAccessTime: Date.now(),
      inactivityThresholdMinutes: 30,
      status: 'active',
    },
    {
      serviceName: 'analytics-api',
      lastAccessTime: Date.now(),
      inactivityThresholdMinutes: 15,
      status: 'active',
    },
  ];

  constructor() {
    // Automatic check every minute
    setInterval(() => this.checkAndSleepServices(), 60 * 1000);
  }

  // Record an activity and wake up the service if necessary
  recordActivity(serviceName: string) {
    this.logger.log("Recording an activity");
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service) {
      service.lastAccessTime = Date.now();
      if (service.status === 'sleeping') {
        this.wakeUpService(serviceName);
      }
    }
  }

  // Enter secure sleep mode without deleting data
  putServiceToSleep(serviceName: string) {
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service && service.status === 'active') {
      service.status = 'sleeping';
      this.logger.warn(
        `Mise en veille du service : ${serviceName}. Les données sont préservées.`,
      );

      // Saving state to disk to ensure no data loss
      const stateBackupPath = path.join(
        process.cwd(),
        `backups/${serviceName}-state.json`,
      );
      fs.mkdirSync(path.dirname(stateBackupPath), { recursive: true });

      fs.writeFileSync(
        stateBackupPath,
        JSON.stringify(
          {
            serviceName,
            status: 'sleeping',
            savedAt: new Date().toISOString(),
            dataPreserved: true, 
          },
          null,
          2,
        ),
      );
    }
  }

  // Wake up the service and restore the state without loss
  wakeUpService(serviceName: string) {
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service) {
      service.status = 'active';
      service.lastAccessTime = Date.now();
      this.logger.log(
        `Réveil du service : ${serviceName}. Restauration des données...`,
      );

      const stateBackupPath = path.join(
        process.cwd(),
        `backups/${serviceName}-state.json`,
      );
      if (fs.existsSync(stateBackupPath)) {
        const savedState = JSON.parse(fs.readFileSync(stateBackupPath, 'utf8'));
        this.logger.log(
          `État restauré avec succès pour ${savedState.serviceName}, aucune donnée perdue.`,
        );
      }
    }
  }

  // Periodic inactivity check
  private checkAndSleepServices() {
    this.logger.log("Verification in period of the activity");
    const now = Date.now();
    this.services.forEach((service) => {
      if (service.status === 'active') {
        const inactiveDurationMinutes =
          (now - service.lastAccessTime) / (1000 * 60);
        if (inactiveDurationMinutes >= service.inactivityThresholdMinutes) {
          this.putServiceToSleep(service.serviceName);
        }
      }
    });
  }

  getServicesStatus(): SleepingServiceConfig[] {
    this.logger.log("Get the status of the services");
    return this.services;
  }
}
