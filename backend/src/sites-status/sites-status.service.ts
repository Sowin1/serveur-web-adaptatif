import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { SERVICE_RUNNER } from './service-runner.js';
import { SITES_STATE_SINK } from './sites-state-sink.js';
import type { SitesStateSink } from './sites-state-sink.js';
import type { ServiceRef, ServiceRunner } from './service-runner.js';
import { SITE_DEFINITIONS } from './sites.data.js';
import { STATE_BACKUP } from '../tasks/state-backup.service.js';
import type { StateBackupService } from '../tasks/state-backup.service.js';
import { StorageService, type JsonValue } from '../storage/storage.service.js';
import type { ScheduleConfig, TimeSlot } from '../types/schedules.js';
import { DEFAULT_SITE_PRIORITY, SITE_PRIORITIES } from './sites.types.js';
import type {
  Feature,
  OperatingLevel,
  QuarantineCause,
  QuarantineInfo,
  QuarantinedService,
  Service,
  ServiceDefinition,
  ServiceSettings,
  Site,
  SiteDefinition,
  SitePriority,
  SiteSettings,
  StopSource,
} from './sites.types.js';

/** Values accepted for the minLevel of a service. */
const OPERATING_LEVELS: OperatingLevel[] = [0, 1, 2, 3, 4];

/** Number of failures in a row that puts a service in quarantine. */
export const MAX_FAILURES = 3;

interface ServiceState extends ServiceDefinition {
  schedule: ScheduleConfig;
  failures: number;
  manual: boolean;
  /** When the service was last started (ms), to skip its first health checks. */
  startedAt: number | null;
  lastError: string | null;
  failureCause: QuarantineCause | null;
  quarantine: QuarantineInfo | null;
}

/** What the backup keeps of a site: the admin settings and the quarantines. */
interface SavedSite {
  id: string;
  priority: SitePriority;
  alwaysOn: boolean;
  features?: Feature[];
  services: {
    id: string;
    priority: boolean;
    neverAutoStop: boolean;
    minLevel: OperatingLevel;
    schedule?: ScheduleConfig;
    failures: number;
    quarantine: QuarantineInfo | null;
    status?: ServiceDefinition['status'];
    manual?: boolean;
    startedAt?: number | null;
    lastError?: string | null;
    failureCause?: QuarantineCause | null;
  }[];
}

interface SavedSitesState {
  level: OperatingLevel | null;
  sites: SavedSite[];
}

interface SiteState {
  id: string;
  name: string;
  priority: SitePriority;
  alwaysOn: boolean;
  services: ServiceState[];
  features: Feature[];
}

/**
 * Keeps the state of the sites and services in memory and handles every
 * action on them: start, stop, priority, energy level and quarantine.
 */
@Injectable()
export class SitesStatusService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(SitesStatusService.name);
  private readonly sites: SiteState[];
  private level: OperatingLevel | null = null;
  private scheduleTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(SERVICE_RUNNER) private readonly runner: ServiceRunner,
    @Inject(SITE_DEFINITIONS) definitions: SiteDefinition[],
    @Optional()
    @Inject(SITES_STATE_SINK)
    private readonly sink: SitesStateSink | null = null,
    @Optional()
    @Inject(STATE_BACKUP)
    backup: StateBackupService | null = null,
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    this.sites = structuredClone(definitions).map((site) => ({
      ...site,
      priority: site.priority ?? DEFAULT_SITE_PRIORITY,
      alwaysOn: false,
      services: site.services.map((service) => ({
        ...service,
        schedule: { enabled: false, slots: [] },
        failures: 0,
        manual: false,
        startedAt: service.status === 'active' ? Date.now() : null,
        lastError: null,
        failureCause: null,
        quarantine: null,
      })),
    }));
    backup?.register('sites', {
      snapshot: () => this.snapshot(),
      restore: (data) => this.restore(data),
    });
    if (this.storage) {
      const saved = this.storage.get('sites', {
        level: this.level,
        sites: this.snapshot(),
      } as unknown as JsonValue) as unknown as SavedSitesState;
      this.level = OPERATING_LEVELS.includes(saved?.level as OperatingLevel)
        ? saved.level
        : null;
      this.restore(saved?.sites);
    }
  }

  /** Applies the initial state (the nginx configuration, when enabled) at startup. */
  async onApplicationBootstrap(): Promise<void> {
    await this.sync();
    await this.applySchedules();
    this.scheduleTimer = setInterval(() => void this.applySchedules(), 60_000);
    this.scheduleTimer.unref();
  }

  onApplicationShutdown(): void {
    if (this.scheduleTimer) clearInterval(this.scheduleTimer);
    this.scheduleTimer = null;
  }

  /** Returns every site, sorted by priority (1 first, 4 last). */
  getSites(): Site[] {
    this.logger.log('Every sites by priorities');
    return [...this.sites]
      .sort((a, b) => a.priority - b.priority)
      .map((site) => this.toSite(site));
  }

  /** Returns one service. Throws 404 if the site or the service does not exist. */
  getService(siteId: string, serviceId: string): Service {
    this.logger.log('Returning one service');
    const { service } = this.find(siteId, serviceId);
    return this.toService(service);
  }

  /** Returns the last operating level applied, or null if none yet. */
  getLevel(): OperatingLevel | null {
    this.logger.log('Returning the last operating level applied');
    return this.level;
  }

  /**
   * Applies an operating level to every site: starts the allowed services,
   * stops the others and enables or disables the features.
   * Admin decisions are kept until the level changes.
   */
  async applyLevel(level: OperatingLevel): Promise<Site[]> {
    this.logger.log('Applying an operating level to every site');
    if (level !== this.level) {
      for (const site of this.sites) {
        for (const service of site.services) service.manual = false;
      }
    }
    this.level = level;
    for (const site of this.sites) await this.applyLevelToSite(site, level);
    await this.sync();
    return this.getSites();
  }

  /** Returns one site. Throws 404 if it does not exist. */
  getSite(siteId: string): Site {
    this.logger.log('Returning the website');
    return this.toSite(this.findSite(siteId));
  }

  /**
   * Changes the priority and/or the alwaysOn setting of a site.
   * @param body { priority?: 1 | 2 | 3 | 4, alwaysOn?: boolean }
   */
  async updateSite(siteId: string, body: unknown): Promise<Site[]> {
    this.logger.log('Priority changes');
    const site = this.findSite(siteId);
    const settings = this.parseSiteSettings(body);
    if (settings.alwaysOn !== undefined) {
      site.alwaysOn = settings.alwaysOn;
      if (site.alwaysOn && this.level !== null) {
        await this.applyLevelToSite(site, this.level);
      }
    }
    if (settings.priority !== undefined) site.priority = settings.priority;
    await this.sync();
    return this.getSites();
  }

  /** Starts every service of a site, except the ones in quarantine. */
  async startSite(siteId: string): Promise<Site> {
    this.logger.log('Starting every service of the site');
    const site = this.findSite(siteId);
    for (const service of site.services) {
      if (service.status === 'quarantine') continue;
      service.manual = true;
      if (service.status !== 'active') await this.launch(site, service);
    }
    await this.sync();
    return this.toSite(site);
  }

  /** Stops every service of a site, protected ones included (admin action). */
  async stopSite(siteId: string): Promise<Site> {
    this.logger.log('Stopping every service of a site');
    const site = this.findSite(siteId);
    for (const service of site.services) {
      service.manual = true;
      await this.halt(site, service);
    }
    await this.sync();
    return this.toSite(site);
  }

  /** Restarts every service of a site, quarantined ones included. */
  async restartSite(siteId: string): Promise<Site> {
    this.logger.log('Restart every service of a site');
    const site = this.findSite(siteId);
    for (const service of site.services) {
      await this.relaunch(site, service);
    }
    await this.sync();
    return this.toSite(site);
  }

  /**
   * Runs a health check on running services (and on services in error after
   * a failed check). A service that answers again goes back to active.
   */
  async refreshStatuses(): Promise<Site[]> {
    this.logger.log('Runs on running services');
    for (const site of this.sites) {
      for (const service of site.services) {
        const watched =
          service.status === 'active' ||
          (service.status === 'error' && service.failureCause === 'health');
        if (!watched || this.isStarting(service)) continue;
        let failure: unknown = null;
        const healthy = await this.runner
          .isHealthy(this.ref(site, service))
          .catch((error: unknown) => {
            failure = error;
            return false;
          });
        if (!healthy) {
          await this.recordFailure(site, service, 'health', failure);
        } else if (service.status === 'error') {
          service.status = 'active';
          this.clearQuarantine(service);
        }
      }
    }
    await this.sync();
    return this.getSites();
  }

  /** Starts a service. Throws 409 if it is in quarantine. */
  async startService(siteId: string, serviceId: string): Promise<Service> {
    this.logger.log('Start a service');
    const { site, service } = this.find(siteId, serviceId);
    if (service.status === 'quarantine') {
      throw new ConflictException(
        `Service ${serviceId} is in quarantine, restart it to try again`,
      );
    }
    service.manual = true;
    if (service.status !== 'active') await this.launch(site, service);
    await this.sync();
    return this.toService(service);
  }

  /**
   * Stops a service.
   * @param source 'auto' is refused (409) on protected services and alwaysOn sites
   */
  async stopService(
    siteId: string,
    serviceId: string,
    source: StopSource = 'admin',
  ): Promise<Service> {
    this.logger.log('Stopping a service');
    const { site, service } = this.find(siteId, serviceId);
    if (source === 'auto' && (service.neverAutoStop || site.alwaysOn)) {
      throw new ConflictException(
        `Service ${serviceId} must never be stopped automatically`,
      );
    }
    if (source === 'admin') service.manual = true;
    await this.halt(site, service);
    await this.sync();
    return this.toService(service);
  }

  /** Restarts a service and takes it out of quarantine. */
  async restartService(siteId: string, serviceId: string): Promise<Service> {
    this.logger.log('Restart a service');
    const { site, service } = this.find(siteId, serviceId);
    await this.relaunch(site, service);
    await this.sync();
    return this.toService(service);
  }

  /** Lists every service currently in quarantine, with the reason. */
  getQuarantine(): QuarantinedService[] {
    this.logger.log('List of every sites in quarantine');
    return this.sites.flatMap((site) =>
      site.services
        .filter((service) => service.quarantine !== null)
        .map((service) => ({
          siteId: site.id,
          siteName: site.name,
          serviceId: service.id,
          serviceName: service.name,
          ...(service.quarantine as QuarantineInfo),
        })),
    );
  }

  /**
   * Puts a service in quarantine by hand and stops it.
   * @param body { reason?: string } (200 characters max)
   */
  async quarantineService(
    siteId: string,
    serviceId: string,
    body?: unknown,
  ): Promise<Service> {
    this.logger.log('Puts a service in quarantine');
    const { site, service } = this.find(siteId, serviceId);
    const reason = this.parseReason(body);
    if (service.status === 'quarantine') {
      throw new ConflictException(
        `Service ${serviceId} is already in quarantine`,
      );
    }
    await this.putInQuarantine(site, service, 'manual', reason);
    await this.sync();
    return this.toService(service);
  }

  /**
   * Puts every service of a site in quarantine by hand.
   * @param body { reason?: string } (200 characters max)
   */
  async quarantineSite(siteId: string, body?: unknown): Promise<Site> {
    this.logger.log('Put every service of a site in quarantine');
    const site = this.findSite(siteId);
    const reason = this.parseReason(body);
    const targets = site.services.filter((s) => s.status !== 'quarantine');
    if (targets.length === 0) {
      throw new ConflictException(
        `Every service of site ${siteId} is already in quarantine`,
      );
    }
    for (const service of targets) {
      await this.putInQuarantine(site, service, 'manual', reason);
    }
    await this.sync();
    return this.toSite(site);
  }

  /** Takes every quarantined service of a site out of quarantine. */
  releaseSite(siteId: string): Site {
    this.logger.log('Brings quarantined service out of this');
    const site = this.findSite(siteId);
    const targets = site.services.filter((s) => s.status === 'quarantine');
    if (targets.length === 0) {
      throw new ConflictException(
        `No service of site ${siteId} is in quarantine`,
      );
    }
    for (const service of targets) this.releaseService(site.id, service.id);
    void this.sync();
    return this.toSite(site);
  }

  /**
   * Takes a service out of quarantine. It stays stopped until the admin
   * starts it or the energy level changes.
   */
  releaseService(siteId: string, serviceId: string): Service {
    const { site, service } = this.find(siteId, serviceId);
    if (service.status !== 'quarantine') {
      throw new ConflictException(`Service ${serviceId} is not in quarantine`);
    }
    this.clearQuarantine(service);
    service.status = 'stopped';
    service.manual = true;
    this.logger.log(
      `Service ${service.id} of site ${site.id} released from quarantine`,
    );
    void this.sync();
    return this.toService(service);
  }

  /**
   * Changes the priority, neverAutoStop and/or minLevel of a service.
   * A new minLevel is applied right away with the current energy level:
   * the service starts or stops if needed (a protected service is not stopped).
   * @param settings { priority?: boolean, neverAutoStop?: boolean, minLevel?: 0 | 1 | 2 | 3 | 4 }
   */
  async updateSettings(
    siteId: string,
    serviceId: string,
    settings: unknown,
  ): Promise<Service> {
    this.logger.log('Priority changes');
    const { site, service } = this.find(siteId, serviceId);
    const parsed = this.parseSettings(settings);
    if (parsed.priority !== undefined) service.priority = parsed.priority;
    if (parsed.neverAutoStop !== undefined) {
      service.neverAutoStop = parsed.neverAutoStop;
    }
    if (parsed.minLevel !== undefined) {
      service.minLevel = parsed.minLevel;
      service.manual = false;
    }
    if (parsed.schedule !== undefined) {
      service.schedule = parsed.schedule;
      service.manual = false;
    }
    if (
      this.level !== null &&
      (parsed.minLevel !== undefined || parsed.schedule !== undefined)
    ) {
      await this.applyLevelToService(site, service, this.level);
    } else if (
      parsed.schedule !== undefined &&
      service.schedule.enabled &&
      !this.isScheduleActive(service.schedule) &&
      !service.neverAutoStop &&
      !site.alwaysOn
    ) {
      await this.halt(site, service);
    }
    await this.sync();
    return this.toService(service);
  }

  /** Applies configured schedules regularly, including across time boundaries. */
  private async applySchedules(): Promise<void> {
    let hasEnabledSchedule = false;
    for (const site of this.sites) {
      for (const service of site.services) {
        if (!service.schedule.enabled) continue;
        hasEnabledSchedule = true;

        if (!this.isScheduleActive(service.schedule)) {
          if (!service.neverAutoStop && !site.alwaysOn) {
            service.manual = false;
            await this.halt(site, service);
          }
          continue;
        }

        if (!service.manual && this.level !== null) {
          await this.applyLevelToService(site, service, this.level);
        }
      }
    }
    if (hasEnabledSchedule) await this.sync();
  }

  /** Tests a weekly schedule using the server's local time and weekday. */
  private isScheduleActive(
    schedule: ScheduleConfig,
    now: Date = new Date(),
  ): boolean {
    if (!schedule.enabled) return true;

    const currentDay = now.getDay();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    return schedule.slots.some((slot) => {
      const start = this.timeToMinutes(slot.start);
      const end = this.timeToMinutes(slot.end);
      const days = slot.daysOfWeek;
      const appliesOn = (day: number) =>
        days === undefined || days.includes(day);

      if (start < end) {
        return (
          appliesOn(currentDay) &&
          currentMinutes >= start &&
          currentMinutes < end
        );
      }

      const previousDay = (currentDay + 6) % 7;
      return (
        (appliesOn(currentDay) && currentMinutes >= start) ||
        (appliesOn(previousDay) && currentMinutes < end)
      );
    });
  }

  private timeToMinutes(value: string): number {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /** Pushes the current state to the sink (the nginx configuration) when there is one. */
  private async sync(): Promise<void> {
    this.persist();
    if (!this.sink) return;
    try {
      await this.sink.publish(this.servedSites());
    } catch (error) {
      this.logger.error(
        `Cannot apply the state of the sites: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** True during the grace time after a start, when health checks are skipped. */
  private isStarting(service: ServiceState): boolean {
    const grace = this.runner.startupGraceMs ?? 0;
    return (
      grace > 0 &&
      service.status === 'active' &&
      service.startedAt !== null &&
      Date.now() - service.startedAt < grace
    );
  }

  /**
   * Sites as nginx must serve them. A service that only failed a health check
   * stays open: if nginx closed it, every next check would get a 503 and the
   * service would end in quarantine even when it is fine again.
   */
  private servedSites(): Site[] {
    return this.getSites().map((site) => {
      const state = this.findSite(site.id);
      return {
        ...site,
        services: site.services.map((service) => {
          const internal = state.services.find((s) => s.id === service.id);
          return service.status === 'error' &&
            internal?.failureCause === 'health'
            ? { ...service, active: true }
            : service;
        }),
      };
    });
  }

  /** Starts a service through the runner and records a failure if it fails. */
  private async launch(
    site: SiteState,
    service: ServiceState,
  ): Promise<Service> {
    this.logger.log('Forcing start of the service');
    try {
      await this.runner.start(this.ref(site, service));
      service.status = 'active';
      service.startedAt = Date.now();
      this.clearQuarantine(service);
    } catch (error) {
      await this.recordFailure(site, service, 'start', error);
    }
    return this.toService(service);
  }

  /** Stops a service through the runner and records a failure if it fails. */
  private async halt(site: SiteState, service: ServiceState): Promise<Service> {
    this.logger.log('Forcing stop of the service');
    if (service.status === 'stopped' || service.status === 'quarantine') {
      return this.toService(service);
    }
    try {
      await this.runner.stop(this.ref(site, service));
      service.status = 'stopped';
    } catch (error) {
      await this.recordFailure(site, service, 'stop', error);
    }
    return this.toService(service);
  }

  /** Stops (if needed) then starts a service, clearing its quarantine first. */
  private async relaunch(
    site: SiteState,
    service: ServiceState,
  ): Promise<Service> {
    this.logger.log('Stopping and restarting the service');
    if (service.status === 'active' || service.status === 'error') {
      await this.runner.stop(this.ref(site, service)).catch(() => undefined);
    }
    this.clearQuarantine(service);
    service.manual = true;
    return this.launch(site, service);
  }

  /** Applies an operating level to a single site (see applyLevel). */
  private async applyLevelToSite(
    site: SiteState,
    level: OperatingLevel,
  ): Promise<void> {
    this.logger.log('Apllying the operating level to a single site');
    for (const feature of site.features) {
      feature.enabled = level >= feature.minLevel;
    }
    for (const service of site.services) {
      if (service.manual) continue;
      await this.applyLevelToService(site, service, level);
    }
  }

  /**
   * Starts a service that the level allows, or stops one that it no longer
   * allows (unless it is protected). Quarantined services are never touched.
   */
  private async applyLevelToService(
    site: SiteState,
    service: ServiceState,
    level: OperatingLevel,
  ): Promise<void> {
    if (service.schedule.enabled && !this.isScheduleActive(service.schedule)) {
      if (!service.neverAutoStop && !site.alwaysOn) {
        await this.halt(site, service);
      }
      return;
    }
    const allowed = site.alwaysOn || level >= service.minLevel;
    if (
      allowed &&
      (service.status === 'stopped' || service.status === 'error')
    ) {
      await this.launch(site, service);
    } else if (!allowed && !service.neverAutoStop) {
      await this.halt(site, service);
    }
  }

  /** State kept by the backup task. */
  private snapshot(): SavedSite[] {
    return this.sites.map((site) => ({
      id: site.id,
      priority: site.priority,
      alwaysOn: site.alwaysOn,
      features: site.features.map((feature) => ({ ...feature })),
      services: site.services.map((service) => ({
        id: service.id,
        priority: service.priority,
        neverAutoStop: service.neverAutoStop,
        minLevel: service.minLevel,
        schedule: service.schedule,
        failures: service.failures,
        quarantine: service.quarantine,
        status: service.status,
        manual: service.manual,
        startedAt: service.startedAt,
        lastError: service.lastError,
        failureCause: service.failureCause,
      })),
    }));
  }

  /**
   * Gives back the saved settings and quarantines at startup.
   * Running or stopped services are not restored: the energy level decides.
   * Unknown sites or services and invalid values are ignored.
   */
  private restore(data: unknown): void {
    if (!Array.isArray(data)) return;
    for (const saved of data as Partial<SavedSite>[]) {
      const site = this.sites.find((s) => s.id === saved?.id);
      if (!site) continue;
      if (SITE_PRIORITIES.includes(saved.priority as SitePriority)) {
        site.priority = saved.priority as SitePriority;
      }
      if (typeof saved.alwaysOn === 'boolean') site.alwaysOn = saved.alwaysOn;
      if (Array.isArray(saved.features)) site.features = saved.features;
      for (const entry of Array.isArray(saved.services) ? saved.services : []) {
        const service = site.services.find((s) => s.id === entry?.id);
        if (!service) continue;
        if (typeof entry.priority === 'boolean')
          service.priority = entry.priority;
        if (typeof entry.neverAutoStop === 'boolean') {
          service.neverAutoStop = entry.neverAutoStop;
        }
        if (OPERATING_LEVELS.includes(entry.minLevel)) {
          service.minLevel = entry.minLevel;
        }
        if (this.isValidSchedule(entry.schedule)) {
          service.schedule = structuredClone(entry.schedule);
        }
        if (Number.isInteger(entry.failures) && entry.failures >= 0) {
          service.failures = entry.failures;
        }
        if (
          entry.status === 'active' ||
          entry.status === 'stopped' ||
          entry.status === 'error' ||
          entry.status === 'quarantine'
        ) {
          service.status = entry.status;
        }
        if (typeof entry.manual === 'boolean') service.manual = entry.manual;
        if (typeof entry.startedAt === 'number' || entry.startedAt === null) {
          service.startedAt = entry.startedAt;
        }
        if (typeof entry.lastError === 'string' || entry.lastError === null) {
          service.lastError = entry.lastError;
        }
        if (
          entry.failureCause === 'start' ||
          entry.failureCause === 'stop' ||
          entry.failureCause === 'health' ||
          entry.failureCause === 'manual' ||
          entry.failureCause === null
        ) {
          service.failureCause = entry.failureCause;
        }
        const quarantine = entry.quarantine;
        if (
          quarantine &&
          typeof quarantine.cause === 'string' &&
          typeof quarantine.since === 'string'
        ) {
          service.quarantine = {
            cause: quarantine.cause,
            detail: quarantine.detail ?? null,
            failures: Number(quarantine.failures) || 0,
            since: quarantine.since,
          };
          service.failures = Number(entry.failures) || 0;
          service.status = 'quarantine';
        }
      }
    }
  }

  private persist(): void {
    this.storage?.setNow('sites', {
      level: this.level,
      sites: this.snapshot(),
    } as unknown as JsonValue);
  }

  /** Validates the body of updateSite. Throws 400 if it is invalid. */
  private parseSiteSettings(body: unknown): SiteSettings {
    this.logger.log('Validate the update');
    if (typeof body !== 'object' || body === null) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const { priority, alwaysOn } = body as Record<string, unknown>;
    if (priority === undefined && alwaysOn === undefined) {
      throw new BadRequestException('Body must contain priority or alwaysOn');
    }
    if (
      priority !== undefined &&
      !SITE_PRIORITIES.includes(priority as SitePriority)
    ) {
      throw new BadRequestException(
        `priority must be one of ${SITE_PRIORITIES.join(', ')}`,
      );
    }
    if (alwaysOn !== undefined && typeof alwaysOn !== 'boolean') {
      throw new BadRequestException('alwaysOn must be a boolean');
    }
    return { priority: priority as SitePriority | undefined, alwaysOn };
  }

  /**
   * Counts a failure: the service goes to error, then to quarantine
   * after MAX_FAILURES failures in a row.
   */
  private async recordFailure(
    site: SiteState,
    service: ServiceState,
    cause: QuarantineCause,
    error: unknown,
  ): Promise<void> {
    this.logger.log('If failure the site go to quarantine');
    service.failures += 1;
    service.failureCause = cause;
    service.lastError =
      error instanceof Error ? error.message : error ? String(error) : null;
    if (service.failures < MAX_FAILURES) {
      service.status = 'error';
      return;
    }
    await this.putInQuarantine(site, service, cause, service.lastError);
  }

  /** Puts a service in quarantine, saves the reason, stops it and logs a warning. */
  private async putInQuarantine(
    site: SiteState,
    service: ServiceState,
    cause: QuarantineCause,
    detail: string | null,
  ): Promise<void> {
    service.status = 'quarantine';
    service.quarantine = {
      cause,
      detail,
      failures: service.failures,
      since: new Date().toISOString(),
    };
    await this.runner.stop(this.ref(site, service)).catch(() => undefined);
    const why =
      cause === 'manual'
        ? 'by the administrator'
        : `after ${service.failures} failed ${cause} attempts`;
    this.logger.warn(
      `Service ${service.id} of site ${site.id} put in quarantine ${why}` +
        (detail ? `: ${detail}` : ''),
    );
  }

  /** Reads the optional quarantine reason. Throws 400 if it is invalid. */
  private parseReason(body: unknown): string | null {
    this.logger.log('Quarantine reason');
    if (body === undefined || body === null || body === '') return null;
    if (typeof body !== 'object') {
      throw new BadRequestException('Body must be a JSON object');
    }
    const { reason } = body as Record<string, unknown>;
    if (reason === undefined || reason === null) return null;
    if (typeof reason !== 'string' || reason.length > 200) {
      throw new BadRequestException(
        'reason must be a string of at most 200 characters',
      );
    }
    return reason.trim() || null;
  }

  /** Resets the failure count and removes the quarantine information. */
  private clearQuarantine(service: ServiceState): void {
    this.logger.log('Failure reseted');
    service.failures = 0;
    service.lastError = null;
    service.failureCause = null;
    service.quarantine = null;
  }

  /** Validates the body of updateSettings. Throws 400 if it is invalid. */
  private parseSettings(settings: unknown): ServiceSettings {
    this.logger.log('Validate the body');
    if (typeof settings !== 'object' || settings === null) {
      throw new BadRequestException('Body must be a JSON object');
    }
    const { priority, neverAutoStop, minLevel, schedule } = settings as Record<
      string,
      unknown
    >;
    if (
      priority === undefined &&
      neverAutoStop === undefined &&
      minLevel === undefined &&
      schedule === undefined
    ) {
      throw new BadRequestException(
        'Body must contain priority, neverAutoStop, minLevel or schedule',
      );
    }
    if (priority !== undefined && typeof priority !== 'boolean') {
      throw new BadRequestException('priority must be a boolean');
    }
    if (neverAutoStop !== undefined && typeof neverAutoStop !== 'boolean') {
      throw new BadRequestException('neverAutoStop must be a boolean');
    }
    if (
      minLevel !== undefined &&
      !OPERATING_LEVELS.includes(minLevel as OperatingLevel)
    ) {
      throw new BadRequestException('minLevel must be 0, 1, 2, 3 or 4');
    }
    const parsedSchedule =
      schedule === undefined ? undefined : this.parseSchedule(schedule);
    return {
      priority,
      neverAutoStop,
      minLevel: minLevel as OperatingLevel | undefined,
      schedule: parsedSchedule,
    };
  }

  private parseSchedule(value: unknown): ScheduleConfig {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new BadRequestException('schedule must be an object');
    }

    const schedule = value as Record<string, unknown>;
    if (typeof schedule.enabled !== 'boolean') {
      throw new BadRequestException('schedule.enabled must be a boolean');
    }
    if (!Array.isArray(schedule.slots)) {
      throw new BadRequestException('schedule.slots must be an array');
    }

    const slots = schedule.slots.map((value): TimeSlot => {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new BadRequestException('Each schedule slot must be an object');
      }
      const slot = value as Record<string, unknown>;
      if (
        typeof slot.start !== 'string' ||
        !this.isValidTime(slot.start) ||
        typeof slot.end !== 'string' ||
        !this.isValidTime(slot.end) ||
        slot.start === slot.end
      ) {
        throw new BadRequestException(
          'Each schedule slot needs different valid start and end times',
        );
      }
      if (
        slot.daysOfWeek !== undefined &&
        (!Array.isArray(slot.daysOfWeek) ||
          slot.daysOfWeek.some(
            (day) =>
              !Number.isInteger(day) ||
              (day as number) < 0 ||
              (day as number) > 6,
          ))
      ) {
        throw new BadRequestException(
          'schedule slot daysOfWeek must contain weekday numbers from 0 to 6',
        );
      }

      return {
        start: slot.start,
        end: slot.end,
        daysOfWeek:
          slot.daysOfWeek === undefined
            ? undefined
            : [...new Set(slot.daysOfWeek as number[])].sort((a, b) => a - b),
      };
    });

    return { enabled: schedule.enabled, slots };
  }

  private isValidTime(value: string): boolean {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    return match !== null;
  }

  private isValidSchedule(value: unknown): value is ScheduleConfig {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return false;
    }
    const schedule = value as Record<string, unknown>;
    if (
      typeof schedule.enabled !== 'boolean' ||
      !Array.isArray(schedule.slots)
    ) {
      return false;
    }
    return schedule.slots.every((slot) => {
      if (typeof slot !== 'object' || slot === null || Array.isArray(slot)) {
        return false;
      }
      const timeSlot = slot as Record<string, unknown>;
      return (
        typeof timeSlot.start === 'string' &&
        this.isValidTime(timeSlot.start) &&
        typeof timeSlot.end === 'string' &&
        this.isValidTime(timeSlot.end) &&
        timeSlot.start !== timeSlot.end &&
        (timeSlot.daysOfWeek === undefined ||
          (Array.isArray(timeSlot.daysOfWeek) &&
            timeSlot.daysOfWeek.every(
              (day) => Number.isInteger(day) && day >= 0 && day <= 6,
            )))
      );
    });
  }

  /** Finds a site or throws 404. */
  private findSite(siteId: string): SiteState {
    this.logger.log('Finding a site');
    const site = this.sites.find((s) => s.id === siteId);
    if (!site) throw new NotFoundException(`Site ${siteId} not found`);
    return site;
  }

  /** Finds a service of a site or throws 404. */
  private find(
    siteId: string,
    serviceId: string,
  ): { site: SiteState; service: ServiceState } {
    this.logger.log('Finding a service of the site');
    const site = this.findSite(siteId);
    const service = site.services.find((s) => s.id === serviceId);
    if (!service) {
      throw new NotFoundException(
        `Service ${serviceId} not found on site ${siteId}`,
      );
    }
    return { site, service };
  }

  private ref(site: SiteState, service: ServiceState): ServiceRef {
    return { siteId: site.id, serviceId: service.id, route: service.route };
  }

  /** Converts the internal state to the API format (hides internal fields). */
  private toService(service: ServiceState): Service {
    this.logger.log('Convert the state to the API format');
    const {
      manual: _manual,
      startedAt: _startedAt,
      lastError: _lastError,
      failureCause: _failureCause,
      ...rest
    } = service;
    return { ...rest, active: service.status === 'active' };
  }

  /** Converts a site to the API format. A site is active if one service runs. */
  private toSite(site: SiteState): Site {
    this.logger.log('Convert a site to the API format');
    const services = site.services.map((service) => this.toService(service));
    return {
      id: site.id,
      name: site.name,
      priority: site.priority,
      alwaysOn: site.alwaysOn,
      active: services.some((service) => service.active),
      services,
      features: site.features.map((feature) => ({ ...feature })),
    };
  }
}
