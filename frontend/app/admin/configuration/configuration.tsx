'use client';

import { useEffect, useState } from 'react';

import {
  getSitesStatus,
  updateServiceSettings,
  startService,
  stopService,
  restartService,
  quarantineSite,
  addHistory,
} from '@/lib/site-api';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  OperatingLevel,
  Service,
  Site,
} from '@/app/dashboard/services/_lib/types';

export default function Configuration() {
  const [sites, setSites] = useState<Site[]>([]);
  const [currentAction, setCurrentAction] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  /**
   * Get all datas
   */
  async function loadData() {
    try {
      const data = await getSitesStatus();
      setSites(data);
    } catch (error) {
      console.error('Erreur de récupération des sites :', error);
    } finally {
      setLoading(false);
    }
  }

  /**
   * Change the priority of a service
   */
  async function changePriority(
    siteId: string,
    serviceId: string,
    minLevel: OperatingLevel,
  ) {
    try {
      await updateServiceSettings(siteId, serviceId, { minLevel });
      const priorities: Record<number, string> = {
        1: 'Haute',
        2: 'Normale',
        3: 'Basse',
        4: 'Très basse',
      };
      await addHistory(
        `La priorité du service ${serviceId} sur le site ${siteId} a été modifiée : ${priorities[minLevel] ?? minLevel}.`,
      );
      await loadData();
    } catch (error) {
      console.error('Erreur lors du changement de minLevel :', error);
    }
  }

  /**
   * Turn on, off, restart a service
   */
  async function handleServiceAction(
    siteId: string,
    serviceId: string,
    action: 'start' | 'stop' | 'restart',
  ) {
    const actionKey = `${siteId}-${serviceId}`;
    try {
      setCurrentAction(actionKey);
      if (action === 'start') {
        await startService(siteId, serviceId);
      } else if (action === 'stop') {
        await stopService(siteId, serviceId);
      } else {
        await restartService(siteId, serviceId);
      }

      const messages = {
        start: 'a été démarré',
        stop: 'a été arrêté',
        restart: 'a été redémarré',
      };
      await addHistory(
        `Le service ${serviceId} du site ${siteId} ${messages[action]}.`,
      );
      await loadData();
    } catch (error) {
      console.error("Erreur lors de l'action sur le service :", error);
    } finally {
      setCurrentAction(null);
    }
  }

  /**
   * Put a website in quarantine
   */
  async function handleQuarantine(siteId: string) {
    try {
      setCurrentAction(siteId);
      await quarantineSite(siteId, {});
      await addHistory(`Le site ${siteId} a été mis en quarantaine.`);
      await loadData();
    } catch (error) {
      console.error('Erreur lors de la mise en quarantaine :', error);
    } finally {
      setCurrentAction(null);
    }
  }

  // Chargement initial et actualisation toutes les 5 secondes
  useEffect(() => {
    const initialLoad = setTimeout(() => {
      void loadData();
    }, 0);

    const interval = setInterval(() => {
      void loadData();
    }, 5000);

    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="space-y-6 p-6">
      {/* Headers */}
      <div>
        <h1 className="text-3xl font-bold">Configuration et contrôle</h1>

        <p className="text-muted-foreground mt-1">
          Gérez les services, leurs priorités et leurs horaires de
          fonctionnement.
        </p>
      </div>

      {/* Turn on, off panel */}
      <Card>
        <CardHeader>
          <CardTitle>Contrôle des services et des sites</CardTitle>

          <CardDescription>
            Vous pouvez démarrer, arrêter ou redémarrer les services et mettre
            un site en quarantaine.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sites.map((site: Site) => (
            <Card key={site.id} className="mb-4">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{site.name}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    {site.active ? 'Site actif' : 'Site inactif'}
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={currentAction === site.id}
                  onClick={() => handleQuarantine(site.id)}
                >
                  {currentAction === site.id
                    ? 'En cours...'
                    : 'Mettre en quarantaine'}
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {site.services?.map((service: Service) => {
                  const isLoading =
                    currentAction === `${site.id}-${service.id}`;
                  return (
                    <div
                      key={service.id}
                      className="flex flex-col gap-3 border-b pb-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-medium">{service.name}</p>
                        <Badge
                          variant={
                            service.status === 'active'
                              ? 'default'
                              : 'secondary'
                          }
                          className="mt-1"
                        >
                          {service.status}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={isLoading}
                          onClick={() =>
                            handleServiceAction(site.id, service.id, 'start')
                          }
                        >
                          Allumer
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={isLoading}
                          onClick={() =>
                            handleServiceAction(site.id, service.id, 'stop')
                          }
                        >
                          Éteindre
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isLoading}
                          onClick={() =>
                            handleServiceAction(site.id, service.id, 'restart')
                          }
                        >
                          Redémarrer
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Modifie priorities */}
      <Card>
        <CardHeader>
          <CardTitle>Changement des priorités des sites</CardTitle>

          <CardDescription>
            Vous pouvez modifier le niveau de chaque service : 1 étant le plus
            important et 4 le moins important.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p>Chargement des sites...</p>
          ) : sites.length === 0 ? (
            <p className="text-muted-foreground"> Aucun site disponible.</p>
          ) : (
            sites.map((site: Site) => (
              <Card key={site.id} className="mb-4">
                <CardHeader>
                  <CardTitle className="text-red-500">{site.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 max-h-64 overflow-y-auto">
                  {site.services?.map((service: Service) => (
                    <div
                      key={service.id}
                      className="flex items-center justify-between border-b pb-3 last:border-0"
                    >
                      <p className="font-medium">{service.name}</p>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          Niveau {service.minLevel ?? 'Non défini'}
                        </Badge>
                        <select
                          defaultValue=""
                          className="rounded-md border bg-background px-3 py-2 text-sm"
                          onChange={(event) => {
                            const minLevel = Number(event.target.value);
                            if (minLevel >= 1 && minLevel <= 4) {
                              changePriority(
                                site.id,
                                service.id,
                                minLevel as OperatingLevel,
                              );
                            }
                            event.target.value = '';
                          }}
                        >
                          <option value="" disabled>
                            Modifier
                          </option>
                          <option value="1">Priorité haute</option>
                          <option value="2">Priorité normale</option>
                          <option value="3">Priorité basse</option>
                          <option value="4">Priorité très basse</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
