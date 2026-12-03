import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import {
  DocumentBuilder,
  SwaggerModule,
  type SwaggerCustomOptions,
} from '@nestjs/swagger';
import { AppModule } from '../app.module.js';

export function setupCoreSwagger(app: NestFastifyApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Core API Documentation')
    .setVersion('1.0')
    .build();

  const options: SwaggerCustomOptions = { ui: true, raw: ['json'] };
  const documentFactory = () =>
    SwaggerModule.createDocument(app, config, {
      include: [AppModule],
    });

  SwaggerModule.setup('innovant/docs/core', app, documentFactory, options);
}
