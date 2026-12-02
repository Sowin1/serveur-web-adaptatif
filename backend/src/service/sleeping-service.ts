import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

export interface SleepingServiceConfig {
  serviceName: string;
  lastAccessTime: number;
  inactivityThresholdMinutes: number;
  status: 'active' | 'sleeping';
}

@Injectable()
export class SleepingService implements OnApplicationShutdown {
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
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(
    @Optional() private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      this.services = this.storage.get(
        'sleepingServices',
        this.services as unknown as JsonValue,
      ) as unknown as SleepingServiceConfig[];
    }
    // Vérification automatique toutes les minutes
    this.timer = setInterval(() => this.checkAndSleepServices(), 60 * 1000);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  // Enregistrer une activité et réveiller le service si besoin
  recordActivity(serviceName: string) {
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service) {
      service.lastAccessTime = Date.now();
      if (service.status === 'sleeping') {
        this.wakeUpService(serviceName);
      } else {
        this.persist();
      }
    }
  }

  // Mettre en veille sécurisée SANS supprimer les données
  putServiceToSleep(serviceName: string) {
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service && service.status === 'active') {
      service.status = 'sleeping';
      this.logger.warn(
        `Mise en veille du service : ${serviceName}. Les données sont préservées.`,
      );

      this.persist();
    }
  }

  // Réveiller le service et restaurer l'état sans perte
  wakeUpService(serviceName: string) {
    const service = this.services.find((s) => s.serviceName === serviceName);
    if (service) {
      service.status = 'active';
      service.lastAccessTime = Date.now();
      this.logger.log(
        `Réveil du service : ${serviceName}. Restauration des données...`,
      );

      this.persist();
    }
  }

  // Vérification périodique de l'inactivité
  private checkAndSleepServices() {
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
    return structuredClone(this.services);
  }

  private persist(): void {
    this.storage?.setNow(
      'sleepingServices',
      this.services as unknown as JsonValue,
    );
  }
}
