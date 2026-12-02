'use client';

<<<<<<< HEAD
import { useEffect, useState } from 'react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import {
  Play,
  Square,
  RotateCcw,
  Clock,
  Settings,
  CalendarDays,
  ShieldCheck,
  Save,
  Server,
  RefreshCw,
} from 'lucide-react';
import {
  getSitesStatus,
  restartService,
  startService,
  stopService,
} from '@/lib/site-api';
import type {
  ManagedService,
  ManagedSite,
  ServiceControlAction,
} from '@/lib/site-api';

type Priority = 'Critique' | 'Haute' | 'Normale';

type ServiceStatus = 'running' | 'stopped';

interface Service {
  id: number;
  name: string;
  description: string;
  status: ServiceStatus;
  priority: Priority;
  scheduleEnabled: boolean;
  startTime: string;
  endTime: string;
  days: string[];
}

const weekDays = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
];

export default function Configuration() {
  const [managedSites, setManagedSites] = useState<ManagedSite[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [pendingService, setPendingService] = useState<string | null>(null);

  /** Reloads the sites and service status currently known by the backend. */
  async function loadManagedSites() {
    setServicesLoading(true);
    setServicesError(null);
    try {
      setManagedSites(await getSitesStatus());
    } catch (error) {
      setServicesError(
        error instanceof Error
          ? error.message
          : 'Impossible de charger les services.',
      );
    } finally {
      setServicesLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    getSitesStatus()
      .then((sites) => {
        if (!cancelled) setManagedSites(sites);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setServicesError(
            error instanceof Error
              ? error.message
              : 'Impossible de charger les services.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setServicesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** Runs an action and replaces the local state with the API response. */
  async function controlManagedService(
    site: ManagedSite,
    service: ManagedService,
    action: ServiceControlAction,
  ) {
    const key = `${site.id}/${service.id}`;
    setPendingService(key);
    setServicesError(null);
    try {
      const updatedService =
        action === 'start'
          ? await startService(site.id, service.id)
          : action === 'stop'
            ? await stopService(site.id, service.id)
            : await restartService(site.id, service.id);

      setManagedSites((current) =>
        current.map((currentSite) =>
          currentSite.id === site.id
            ? {
                ...currentSite,
                services: currentSite.services.map((currentService) =>
                  currentService.id === service.id
                    ? updatedService
                    : currentService,
                ),
              }
            : currentSite,
        ),
      );
    } catch (error) {
      setServicesError(
        error instanceof Error
          ? error.message
          : 'L’action sur le service a échoué.',
      );
    } finally {
      setPendingService(null);
    }
  }

  const [services, setServices] = useState<Service[]>([
    {
      id: 1,
      name: 'Nginx',
      description: 'Serveur web et reverse proxy',
      status: 'running',
      priority: 'Critique',
      scheduleEnabled: false,
      startTime: '08:00',
      endTime: '22:00',
      days: [...weekDays],
    },
    {
      id: 2,
      name: 'Node.js',
      description: "Environnement d'exécution JavaScript",
      status: 'running',
      priority: 'Haute',
      scheduleEnabled: true,
      startTime: '09:00',
      endTime: '18:00',
      days: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'],
    },
    {
      id: 3,
      name: 'PostgreSQL',
      description: 'Base de données relationnelle',
      status: 'stopped',
      priority: 'Normale',
      scheduleEnabled: true,
      startTime: '10:00',
      endTime: '20:00',
      days: ['Samedi', 'Dimanche'],
    },
  ]);

  function updateService(id: number, updates: Partial<Service>) {
    setServices((previous) =>
      previous.map((service) =>
        service.id === id ? { ...service, ...updates } : service,
      ),
    );
  }

  function toggleDay(id: number, day: string) {
    const service = services.find((item) => item.id === id);
    if (!service) return;

    const days = service.days.includes(day)
      ? service.days.filter((item) => item !== day)
      : [...service.days, day];

    updateService(id, { days });
  }

  function saveConfiguration(service: Service) {
    console.log('Configuration à envoyer au backend :', service);

    // À remplacer par ton appel API :
    // updateServiceSettings(...)
  }

  function getPriorityBadge(priority: Priority) {
    switch (priority) {
      case 'Critique':
        return <Badge variant="destructive">Critique</Badge>;
      case 'Haute':
        return <Badge className="bg-orange-500">Haute</Badge>;
      default:
        return <Badge variant="secondary">Normale</Badge>;
=======
import { useEffect, useState } from "react";

import { getSitesStatus, getQuarantine } from "@/lib/site-api";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Play, Square, RotateCcw, Clock, Settings, CalendarDays, ShieldCheck, Save, Server } from "lucide-react";

export default function Configuration() {
  const [quarantine, setQuarantine] = useState<String[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [servicesByLevel, setServicesByLevel] = useState<Record<string, any[]>>({});


    const sortedLevels = Object.keys(servicesByLevel).sort((a, b) =>
      a === "Non défini" ? 1 : b === "Non défini" ? -1 : Number(a) - Number(b)
    );
  
    async function loadData() {
      try {
        const results = await Promise.allSettled([
          getSitesStatus(),
          getQuarantine(),
       ]);
  
        if (results[0].status === "fulfilled") {
          const data = results[0].value;
          setSites(data);
  
          const grouped = data.flatMap((site: any) =>site.services.map((service: any) => ({...service,siteName: site.name,})))
              .reduce((groups: Record<string, any[]>, service: any) => {
                const level = String(service.minLevel ?? "Non défini");
                (groups[level] ??= []).push(service);
                return groups;
              }, {});
  
          setServicesByLevel(grouped);
        }
        if (results[1].status === "fulfilled") {
          setQuarantine(results[1].value);
        }
      } catch (error) {
        console.error("Erreur de récupération des données :", error);
      }

>>>>>>> origin/adminPanel
    }
  
    useEffect(() => {
      loadData();
    }, []);

  return (
    <div className="space-y-6 p-6">
      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold">Configuration et contrôle</h1>
        <p className="text-muted-foreground mt-1">
          Gérez les services, leurs priorités et leurs horaires de
          fonctionnement.
        </p>
      </div>

<<<<<<< HEAD
      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Services configurés
              </p>
              <p className="text-3xl font-bold">
                {managedSites.reduce(
                  (count, site) => count + site.services.length,
                  0,
                )}
              </p>
            </div>
            <Server className="h-8 w-8 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">Services actifs</p>
              <p className="text-3xl font-bold">
                {managedSites.reduce(
                  (count, site) =>
                    count +
                    site.services.filter((service) => service.active).length,
                  0,
                )}
              </p>
            </div>
            <Play className="h-8 w-8 text-green-500" />
          </CardContent>
        </Card>
=======
      {/* Services control */}

>>>>>>> origin/adminPanel

      {/* Priorities change */}
      <Card>
        <CardHeader>
<<<<<<< HEAD
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Contrôle des services
              </CardTitle>
              <CardDescription>
                État actuel et commandes des services disponibles.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadManagedSites()}
              disabled={servicesLoading || pendingService !== null}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Actualiser
            </Button>
          </div>
=======
          <CardTitle className="flex items-center gap-2">
            Tous les services
          </CardTitle>
          <CardDescription>
        État des services sur chaque site.
          </CardDescription>
>>>>>>> origin/adminPanel
        </CardHeader>
        <CardContent>
          {sites.map((site: any) => (
          <Card key={site.id} className="mb-4">
            <CardHeader>
              <CardTitle className="text-red-500">
                {site.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 max-h-32 overflow-y-auto">
              {site.services.map((service: any) => (
  <div
    key={service.id}
    className="flex items-center justify-between border-b pb-3 last:border-0"
  >
    <p className="font-medium">
      {service.name}
    </p>

<<<<<<< HEAD
        <CardContent className="space-y-4">
          {servicesError && (
            <p role="alert" className="text-sm text-destructive">
              {servicesError}
            </p>
          )}
          {servicesLoading ? (
            <p className="py-4 text-sm text-muted-foreground">
              Chargement des services…
            </p>
          ) : managedSites.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              Aucun service disponible.
            </p>
          ) : (
            managedSites.flatMap((site) =>
              site.services.map((service) => {
                const key = `${site.id}/${service.id}`;
                const isPending = pendingService === key;
                const statusLabel =
                  service.status === 'active'
                    ? 'En marche'
                    : service.status === 'stopped'
                      ? 'Arrêté'
                      : service.status === 'quarantine'
                        ? 'En quarantaine'
                        : 'En erreur';

                return (
                  <div
                    key={key}
                    className="flex flex-col gap-3 border-b pb-4 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{service.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {site.name} · {statusLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void controlManagedService(site, service, 'start')
                        }
                        disabled={
                          pendingService !== null ||
                          service.active ||
                          service.status === 'quarantine'
                        }
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Démarrer
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void controlManagedService(site, service, 'stop')
                        }
                        disabled={pendingService !== null || !service.active}
                      >
                        <Square className="mr-2 h-4 w-4" />
                        Arrêter
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void controlManagedService(site, service, 'restart')
                        }
                        disabled={pendingService !== null}
                      >
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Redémarrer
                      </Button>
                      {isPending && (
                        <span className="sr-only" role="status">
                          Action en cours sur {service.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }),
            )
          )}
        </CardContent>
      </Card>

      {/* Priorités */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Gestion des priorités
          </CardTitle>
          <CardDescription>
            Définissez l&apos;importance de chaque service pour la gestion
            énergétique.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {services.map((service) => (
            <div
              key={service.id}
              className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <p className="font-medium">{service.name}</p>
                <p className="text-sm text-muted-foreground">
                  Niveau actuel : {service.priority}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {getPriorityBadge(service.priority)}

                <Select
                  value={service.priority}
                  onValueChange={(value) => {
                    if (value) updateService(service.id, { priority: value });
                  }}
                >
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Critique">Critique</SelectItem>
                    <SelectItem value="Haute">Haute</SelectItem>
                    <SelectItem value="Normale">Normale</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
=======
    <div className="flex items-center gap-2">
      {/* Niveau de priorité actuel */}
      <Badge variant="outline">
        Niveau {service.minLevel ?? "Non défini"}
      </Badge>

  {/* Menu de modification */}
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
      <DropdownMenuItem>
        🔴 Priorité haute
      </DropdownMenuItem>

      <DropdownMenuItem>
        🟠 Priorité normale
      </DropdownMenuItem>

      <DropdownMenuItem>
        🟡 Priorité basse
      </DropdownMenuItem>

      <DropdownMenuItem>
        🟢 Priorité très basse
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</div>
    </div>
))}
            </CardContent>
          </Card>
>>>>>>> origin/adminPanel
          ))}
        </CardContent>
      </Card>

      {/* Horaires */}
<<<<<<< HEAD
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Plages horaires et calendriers
          </CardTitle>
          <CardDescription>
            Définissez les périodes pendant lesquelles chaque service doit
            fonctionner.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {services.map((service) => (
            <div key={service.id} className="space-y-4 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">{service.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    Programmer les horaires de fonctionnement
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    Programmation
                  </span>
                  <Switch
                    checked={service.scheduleEnabled}
                    onCheckedChange={(checked) =>
                      updateService(service.id, {
                        scheduleEnabled: checked,
                      })
                    }
                  />
                </div>
              </div>

              {service.scheduleEnabled && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Heure de démarrage
                      </label>
                      <Input
                        type="time"
                        value={service.startTime}
                        onChange={(e) =>
                          updateService(service.id, {
                            startTime: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Heure d&apos;arrêt
                      </label>
                      <Input
                        type="time"
                        value={service.endTime}
                        onChange={(e) =>
                          updateService(service.id, {
                            endTime: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium">
                      Jours de fonctionnement
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {weekDays.map((day) => {
                        const selected = service.days.includes(day);

                        return (
                          <Button
                            key={day}
                            type="button"
                            size="sm"
                            variant={selected ? 'default' : 'outline'}
                            onClick={() => toggleDay(service.id, day)}
                          >
                            {day}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end border-t pt-3">
                <Button onClick={() => saveConfiguration(service)} size="sm">
                  <Save className="mr-2 h-4 w-4" />
                  Enregistrer
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
=======
    </div>
  )
}

>>>>>>> origin/adminPanel
