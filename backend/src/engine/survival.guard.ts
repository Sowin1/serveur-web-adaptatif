import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { EngineService } from './engine.service.js';
import { isEssential } from './essential-routes.js';

/**
 * Value of the `Retry-After` header: seconds before the client should try again
 */
const RETRY_AFTER_SECONDS = '60';


/**
 * Protects the server in survival mode: at level 1 (or 0), only the essential
 * routes answer. All the others get a 503 (temporarily unavailable) with a
 * Retry-After header.
 */
@Injectable()
export class SurvivalGuard implements CanActivate {

  /**
   * @param engine Gives the current energy level
   */
  constructor(private readonly engine: EngineService) {}

  /**
   * Decides if a request may go through
   * An unknown level or a level above 1 means normal behaviour: everything passes
   *
   * @param context The current request, used to read its URL and set the response header
   * @returns True if the request may continue
   * @throws ServiceUnavailableException (503) if the level is 0 or 1 and the route is not essential
   */
  canActivate(context: ExecutionContext): boolean {
    const level = this.engine.getLevel();
    if (level === null || level > 1) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    if (isEssential(request.url)) return true;

    http.getResponse<FastifyReply>().header('Retry-After', RETRY_AFTER_SECONDS);
    throw new ServiceUnavailableException(
      'Energy level 1: essential services only, try again later',
    );
  }
}
