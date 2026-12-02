import type { ConfigService } from '@nestjs/config';

/** Where the nginx integration reads and writes its files. */
export interface NginxOptions {
  configPath: string;
  sitesRoot: string;
  nginxBin: string;
  baseUrl: string;
}

/** True when the .env asks for the real nginx integration (SERVICE_RUNNER=nginx). */
export function isNginxMode(config: ConfigService): boolean {
  return config.get<string>('SERVICE_RUNNER') === 'nginx';
}

/** Reads the nginx options from the .env, with the defaults used on the server. */
export function nginxOptionsFrom(config: ConfigService): NginxOptions {
  return {
    configPath:
      config.get<string>('NGINX_ADAPTIVE_CONF') ||
      '/etc/nginx/adaptive/sites.conf',
    sitesRoot: config.get<string>('ADAPTIVE_SITES_ROOT') || '/var/www/adaptive',
    nginxBin: config.get<string>('NGINX_BIN') || 'nginx',
    baseUrl: config.get<string>('NGINX_BASE_URL') || 'http://127.0.0.1',
  };
}
