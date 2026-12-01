"use client";

import { useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
} from "lucide-react";

type Priority = "Critique" | "Haute" | "Normale";

type ServiceStatus = "running" | "stopped";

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
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

export default function Configuration() {
  const [services, setServices] = useState<Service[]>([
    {
      id: 1,
      name: "Nginx",
      description: "Serveur web et reverse proxy",
      status: "running",
      priority: "Critique",
      scheduleEnabled: false,
      startTime: "08:00",
      endTime: "22:00",
      days: [...weekDays],
    },
    {
      id: 2,
      name: "Node.js",
      description: "Environnement d'exécution JavaScript",
      status: "running",
      priority: "Haute",
      scheduleEnabled: true,
      startTime: "09:00",
      endTime: "18:00",
      days: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"],
    },
    {
      id: 3,
      name: "PostgreSQL",
      description: "Base de données relationnelle",
      status: "stopped",
      priority: "Normale",
      scheduleEnabled: true,
      startTime: "10:00",
      endTime: "20:00",
      days: ["Samedi", "Dimanche"],
    },
  ]);

  function updateService(id: number, updates: Partial<Service>) {
    setServices((previous) =>
      previous.map((service) =>
        service.id === id ? { ...service, ...updates } : service
      )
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

  function controlService(id: number, action: "start" | "stop" | "restart") {
    setServices((previous) =>
      previous.map((service) => {
        if (service.id !== id) return service;

        if (action === "start") {
          return { ...service, status: "running" };
        }

        if (action === "stop") {
          return { ...service, status: "stopped" };
        }

        return { ...service, status: "running" };
      })
    );

    // À remplacer par tes appels API :
    // startService(...)
    // stopService(...)
    // restartService(...)
  }

  function saveConfiguration(service: Service) {
    console.log("Configuration à envoyer au backend :", service);

    // À remplacer par ton appel API :
    // updateServiceSettings(...)
  }

  function getPriorityBadge(priority: Priority) {
    switch (priority) {
      case "Critique":
        return <Badge variant="destructive">Critique</Badge>;
      case "Haute":
        return <Badge className="bg-orange-500">Haute</Badge>;
      default:
        return <Badge variant="secondary">Normale</Badge>;
    }
  }

  return (
    <div className="space-y-6 p-6">

      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold">
          Configuration et contrôle
        </h1>
        <p className="text-muted-foreground mt-1">
          Gérez les services, leurs priorités et leurs horaires de fonctionnement.
        </p>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Services configurés
              </p>
              <p className="text-3xl font-bold">{services.length}</p>
            </div>
            <Server className="h-8 w-8 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Services actifs
              </p>
              <p className="text-3xl font-bold">
                {services.filter((s) => s.status === "running").length}
              </p>
            </div>
            <Play className="h-8 w-8 text-green-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Programmations actives
              </p>
              <p className="text-3xl font-bold">
                {services.filter((s) => s.scheduleEnabled).length}
              </p>
            </div>
            <CalendarDays className="h-8 w-8 text-blue-500" />
          </CardContent>
        </Card>
      </div>

      {/* Contrôle des services */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Contrôle des services
          </CardTitle>
          <CardDescription>
            Démarrez, arrêtez ou redémarrez les services.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {services.map((service) => (
            <div
              key={service.id}
              className="flex flex-col gap-4 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{service.name}</h3>
                  <Badge
                    variant={
                      service.status === "running"
                        ? "default"
                        : "destructive"
                    }
                  >
                    {service.status === "running" ? "Actif" : "Arrêté"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {service.description}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => controlService(service.id, "start")}
                  disabled={service.status === "running"}
                >
                  <Play className="mr-2 h-4 w-4" />
                  Démarrer
                </Button>

                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => controlService(service.id, "stop")}
                  disabled={service.status === "stopped"}
                >
                  <Square className="mr-2 h-4 w-4" />
                  Arrêter
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => controlService(service.id, "restart")}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Redémarrer
                </Button>
              </div>
            </div>
          ))}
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
            Définissez l'importance de chaque service pour la gestion énergétique.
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
                  onValueChange={(value: Priority) =>
                    updateService(service.id, { priority: value })
                  }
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
          ))}
        </CardContent>
      </Card>

      {/* Horaires */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Plages horaires et calendriers
          </CardTitle>
          <CardDescription>
            Définissez les périodes pendant lesquelles chaque service doit fonctionner.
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
                        Heure d'arrêt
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
                            variant={selected ? "default" : "outline"}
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
                <Button
                  onClick={() => saveConfiguration(service)}
                  size="sm"
                >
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