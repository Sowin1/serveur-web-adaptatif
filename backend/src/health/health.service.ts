import { Injectable } from '@nestjs/common';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class HealthService {
  private readonly logger = new ConsoleLogger(HealthService.name);
  getHealthStatus() {
    this.logger.log("Get the statut of the website");
    return {
      status: 'ok',
      uptime: process.uptime(), // Time the server has been running
      timestamp: new Date().toISOString(),
      memoryUsage: process.memoryUsage(),
    };
  }
}
