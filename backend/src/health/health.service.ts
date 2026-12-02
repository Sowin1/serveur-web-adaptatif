import { Injectable } from '@nestjs/common';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class HealthService {
  private readonly logger = new ConsoleLogger('HealthService');
  getHealthStatus() {
    this.logger.log(HealthService);
    return {
      status: 'ok',
      uptime: process.uptime(), // Time the server has been running
      timestamp: new Date().toISOString(),
      memoryUsage: process.memoryUsage(),
    };
  }
}
