'use client';

import { useEffect, useState } from 'react';
import {
  getQuarantine,
  getSitesStatus,
  updateServiceSettings,
} from '@/lib/site-api';
import type {
  QuarantinedService,
  Service,
  Site,
} from '@/app/dashboard/services/_lib/types';
import type { OperatingLevel } from '@/app/dashboard/services/_lib/types';
import ServiceControlPanel from './ServiceControlPanel';
import ServiceSchedulePanel from './ServiceSchedulePanel';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const PRIORITY_OPTIONS: { minLevel: OperatingLevel; label: string }[] = [
  { minLevel: 1, label: 'Priorité haute' },
  { minLevel: 2, label: 'Priorité normale' },
  { minLevel: 3, label: 'Priorité basse' },
  { minLevel: 4, label: 'Priorité très basse' },
];

function getPriorityLabel(minLevel: OperatingLevel): string {
  return (
    PRIORITY_OPTIONS.find((option) => option.minLevel === minLevel)?.label ??
    'Toujours actif'
  );
}

export default function Configuration() {
  const [quarantine, setQuarantine] = useState<QuarantinedService[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [pendingService, setPendingService] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      const results = await Promise.allSettled([
        getSitesStatus(),
        getQuarantine(),
      ]);
      const [sitesResult, quarantineResult] = results;
      const errors: string[] = [];

      if (sitesResult.status === 'fulfilled') {
        if (!cancelled) setSites(sitesResult.value);
      } else {
        errors.push(
          sitesResult.reason instanceof Error
            ? sitesResult.reason.message
            : 'Impossible de charger les services.',
        );
      }

      if (quarantineResult.status === 'fulfilled') {
        if (!cancelled) setQuarantine(quarantineResult.value);
      } else {
        errors.push(
          quarantineResult.reason instanceof Error
            ? quarantineResult.reason.message
            : 'Impossible de charger la quarantaine.',
        );
      }

      if (!cancelled) {
        setLoadError(errors.length > 0 ? errors.join(' ') : null);
        setLoading(false);
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateService(siteId: string, updatedService: Service) {
    setSites((currentSites) =>
      currentSites.map((site) =>
        site.id === siteId
          ? {
              ...site,
              services: site.services.map((service) =>
                service.id === updatedService.id ? updatedService : service,
              ),
            }
          : site,
      ),
    );
  }

  async function setServicePriority(
    siteId: string,
    service: Service,
    minLevel: OperatingLevel,
  ) {
    const key = `${siteId}/${service.id}`;
    setPendingService(key);
    setSettingsError(null);
    try {
      const updatedService = await updateServiceSettings(siteId, service.id, {
        minLevel,
      });
      updateService(siteId, updatedService);
    } catch (error) {
      setSettingsError(
        error instanceof Error
          ? error.message
          : `Impossible de modifier la priorité de ${service.name}.`,
      );
    } finally {
      setPendingService(null);
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Configuration et contrôle</h1>
        <p className="mt-1 text-muted-foreground">
          Gérez les services, leurs priorités et leurs horaires de
          fonctionnement.
        </p>
      </div>

      {loadError && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {loadError}
        </p>
      )}
      {settingsError && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {settingsError}
        </p>
      )}

      <ServiceControlPanel
        sites={sites}
        loading={loading}
        onServiceUpdated={updateService}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Tous les services
          </CardTitle>
          <CardDescription>
            État des services sur chaque site.
            {quarantine.length > 0 &&
              ` ${quarantine.length} service${quarantine.length === 1 ? '' : 's'} en quarantaine.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading && sites.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chargement des services…
            </p>
          ) : sites.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun service disponible.
            </p>
          ) : (
            sites.map((site) => (
              <Card key={site.id} className="mb-4">
                <CardHeader>
                  <CardTitle className="text-red-500">{site.name}</CardTitle>
                </CardHeader>
                <CardContent className="max-h-32 space-y-3 overflow-y-auto">
                  {site.services.map((service) => (
                    <div
                      key={service.id}
                      className="flex items-center justify-between border-b pb-3 last:border-0"
                    >
                      <p className="font-medium">{service.name}</p>

                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          {getPriorityLabel(service.minLevel)}
                        </Badge>

                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Badge
                              variant="secondary"
                              className="cursor-pointer hover:bg-accent"
                            >
                              Modifier
                            </Badge>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {PRIORITY_OPTIONS.map((option) => (
                              <DropdownMenuItem
                                key={option.minLevel}
                                disabled={
                                  pendingService !== null ||
                                  service.minLevel === option.minLevel
                                }
                                onClick={() =>
                                  void setServicePriority(
                                    site.id,
                                    service,
                                    option.minLevel,
                                  )
                                }
                              >
                                {option.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                        {pendingService === `${site.id}/${service.id}` && (
                          <span role="status" className="sr-only">
                            Mise à jour de la priorité de {service.name}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </CardContent>
      </Card>

      <ServiceSchedulePanel
        sites={sites}
        loading={loading}
        onServiceUpdated={updateService}
      />
    </div>
  );
}
