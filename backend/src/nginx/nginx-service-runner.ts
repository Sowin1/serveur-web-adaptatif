import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  ServiceRef,
  ServiceRunner,
} from '../sites-status/service-runner.js';
import { serviceUrl } from './nginx-config.js';
import type { NginxOptions } from './nginx.options.js';

/** Delay before a health check is considered failed. */
export const HEALTH_TIMEOUT_MS = 3000;

/**
 * Real runner for the sites served by nginx. Starting a service checks that
 * its content exists; opening and closing its route is done by the nginx
 * configuration (NginxConfigWriter). The health check is a real HTTP request
 * through nginx: a 2xx or 3xx answer means the service is up; a 404 (content
 * gone) or a 5xx fails, and the status code becomes the failure detail.
 */
export class NginxServiceRunner implements ServiceRunner {
  constructor(private readonly options: NginxOptions) {}

  async start(ref: ServiceRef): Promise<void> {
    const file = this.contentPath(ref);
    try {
      await access(file);
    } catch {
      throw new Error(
        `No content for ${serviceUrl(ref.siteId, ref.route)} (${file} is missing)`,
      );
    }
  }

  async stop(): Promise<void> {
    return undefined;
  }

  async isHealthy(ref: ServiceRef): Promise<boolean> {
    const url = serviceUrl(ref.siteId, ref.route);
    const response = await fetch(`${this.options.baseUrl}${url}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (response.status >= 400) {
      throw new Error(`${url} answered ${response.status}`);
    }
    return true;
  }

  /** The index.html that nginx serves for this service. */
  private contentPath(ref: ServiceRef): string {
    const route = !ref.route || ref.route === '/' ? '' : ref.route;
    return join(this.options.sitesRoot, ref.siteId, route, 'index.html');
  }
}
