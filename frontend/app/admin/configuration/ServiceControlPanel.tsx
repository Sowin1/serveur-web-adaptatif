'use client';

import { useState } from 'react';
import { restartService, startService, stopService } from '@/lib/site-api';
import type { ServiceControlAction } from '@/lib/site-api';
import type { Service, Site } from '@/app/dashboard/services/_lib/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, RotateCcw, Square } from 'lucide-react';

const STATUS_LABELS: Record<Service['status'], string> = {
  active: 'En marche',
  stopped: 'Arrêté',
  error: 'En erreur',
  quarantine: 'En quarantaine',
};

export default function ServiceControlPanel({
  sites,
  loading,
  onServiceUpdated,
}: {
  sites: Site[];
  loading: boolean;
  onServiceUpdated: (siteId: string, service: Service) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pendingService, setPendingService] = useState<string | null>(null);

  async function control(
    site: Site,
    service: Service,
    action: ServiceControlAction,
  ) {
    const key = `${site.id}/${service.id}`;
    setPendingService(key);
    setError(null);

    try {
      const updatedService =
        action === 'start'
          ? await startService(site.id, service.id)
          : action === 'stop'
            ? await stopService(site.id, service.id)
            : await restartService(site.id, service.id);

      onServiceUpdated(site.id, updatedService);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'L’action sur le service a échoué.',
      );
    } finally {
      setPendingService(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contrôle des services</CardTitle>
        <CardDescription>
          Démarrez, arrêtez ou redémarrez les services du serveur.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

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
            <section key={site.id} className="rounded-lg border p-4">
              <h3 className="mb-3 font-semibold">{site.name}</h3>
              <div className="divide-y">
                {site.services.map((service) => {
                  const key = `${site.id}/${service.id}`;
                  const busy = pendingService !== null;

                  return (
                    <div
                      key={service.id}
                      className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{service.name}</p>
                        <Badge
                          variant={
                            service.status === 'active'
                              ? 'default'
                              : service.status === 'stopped'
                                ? 'secondary'
                                : 'destructive'
                          }
                        >
                          {STATUS_LABELS[service.status]}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            busy ||
                            service.active ||
                            service.status === 'quarantine'
                          }
                          onClick={() => void control(site, service, 'start')}
                        >
                          <Play className="mr-1.5 h-4 w-4" />
                          Démarrer
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || !service.active}
                          onClick={() => void control(site, service, 'stop')}
                        >
                          <Square className="mr-1.5 h-4 w-4" />
                          Arrêter
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void control(site, service, 'restart')}
                        >
                          <RotateCcw className="mr-1.5 h-4 w-4" />
                          Redémarrer
                        </Button>
                        {pendingService === key && (
                          <span role="status" className="sr-only">
                            Action en cours sur {service.name}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </CardContent>
    </Card>
  );
}
