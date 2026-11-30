import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { EngineService } from './engine.service.js';
import { isEssential } from './essential-routes.js';

const RETRY_AFTER_SECONDS = '60';

// At level 1 (or 0), only the essential routes answer.
// All the others get 503 (temporarily unavailable) with a Retry-After header.
@Injectable()
export class SurvivalGuard implements CanActivate {
  constructor(private readonly engine: EngineService) {}

  canActivate(context: ExecutionContext): boolean {
    const level = this.engine.getLevel();
    if (level === null || level > 1) return true; // normal behaviour

    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    if (isEssential(request.url)) return true;

    http.getResponse<FastifyReply>().header('Retry-After', RETRY_AFTER_SECONDS);
    throw new ServiceUnavailableException(
      'Energy level 1: essential services only, try again later',
    );
  }
}
