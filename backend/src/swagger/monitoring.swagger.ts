import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  DocumentBuilder,
  SwaggerModule,
  type SwaggerCustomOptions,
} from '@nestjs/swagger';
import { MonitoringServerModule } from '../monitoring-server/monitoring-server.module.js';

export function setupMonitoringSwagger(app: NestFastifyApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Monitoring API Documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const options: SwaggerCustomOptions = { ui: true, raw: ['json'] };
  const documentFactory = () =>
    SwaggerModule.createDocument(app, config, {
      include: [MonitoringServerModule],
    });

  SwaggerModule.setup(
    'innovant/docs/monitoring',
    app,
    documentFactory,
    options,
  );
}
