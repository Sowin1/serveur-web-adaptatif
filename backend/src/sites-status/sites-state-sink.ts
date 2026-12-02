import type { Site } from './sites.types.js';

/**
 * Receives the full state of the sites after every change, to apply it
 * somewhere real (the nginx configuration, for example).
 */
export interface SitesStateSink {
  publish(sites: Site[]): Promise<void>;
}

/** Injection token of the optional sink used by SitesStatusService. */
export const SITES_STATE_SINK = Symbol('SITES_STATE_SINK');
