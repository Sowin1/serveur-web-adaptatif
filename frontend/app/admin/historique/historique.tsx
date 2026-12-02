"use client";

import { useMemo, useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  History,
  Search,
  RefreshCw,
  Zap,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Server,
  Activity,
  ShieldAlert,
} from "lucide-react";

type EventType = "optimization" | "incident";

type EventSeverity = "info" | "warning" | "critical" | "success";

interface HistoryEvent {
  id: number;
  type: EventType;
  title: string;
  description: string;
  service: string;
  date: string;
  severity: EventSeverity;
  details?: string;
}

const initialEvents: HistoryEvent[] = [
  {
    id: 1,
    type: "optimization",
    title: "Arrêt automatique du service Node.js",
    description: "Service arrêté pour réduire la consommation énergétique.",
    service: "Node.js",
    date: "2026-11-29T22:30:00",
    severity: "success",
    details: "Économie estimée : 12 W.",
  },
  {
    id: 2,
    type: "optimization",
    title: "Modification de priorité",
    description: "La priorité du service Nginx a été augmentée.",
    service: "Nginx",
    date: "2026-11-29T18:15:00",
    severity: "info",
    details: "Ancienne priorité : Normale. Nouvelle priorité : Critique.",
  },
  {
    id: 3,
    type: "incident",
    title: "Service indisponible",
    description: "Le service PostgreSQL ne répond plus.",
    service: "PostgreSQL",
    date: "2026-11-29T16:42:00",
    severity: "critical",
    details: "Une tentative de redémarrage a été effectuée.",
  },
  {
    id: 4,
    type: "incident",
    title: "Service placé en quarantaine",
    description: "Comportement anormal détecté sur un service.",
    service: "Unknown Service",
    date: "2026-11-29T14:20:00",
    severity: "warning",
    details: "Le service a été isolé en attendant une vérification.",
  },
  {
    id: 5,
    type: "optimization",
    title: "Démarrage automatique",
    description: "Le service Nginx a été démarré selon son calendrier.",
    service: "Nginx",
    date: "2026-11-29T08:00:00",
    severity: "success",
    details: "Démarrage programmé à 08:00.",
  },
  {
    id: 6,
    type: "incident",
    title: "Erreur de connexion",
    description: "Une erreur de communication avec un service a été détectée.",
    service: "API",
    date: "2026-11-28T19:35:00",
    severity: "warning",
    details: "Le service a retrouvé un fonctionnement normal.",
  },
  {
    id: 7,
    type: "optimization",
    title: "Optimisation énergétique",
    description: "Réduction de la consommation des services secondaires.",
    service: "Serveur",
    date: "2026-11-28T15:10:00",
    severity: "success",
    details: "Économie estimée : 8 W.",
  },
];

export default function Historique() {
  const [events, setEvents] = useState<HistoryEvent[]>(initialEvents);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");


  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesSearch =
        event.title.toLowerCase().includes(search.toLowerCase()) ||
        event.service.toLowerCase().includes(search.toLowerCase()) ||
        event.description.toLowerCase().includes(search.toLowerCase());

      const matchesType =
        typeFilter === "all" || event.type === typeFilter;

      const matchesSeverity =
        severityFilter === "all" || event.severity === severityFilter;

      return matchesSearch && matchesType && matchesSeverity;
    });
  }, [events, search, typeFilter, severityFilter]);

  const optimizations = events.filter(
    (event) => event.type === "optimization"
  );

  const incidents = events.filter(
    (event) => event.type === "incident"
  );

  const criticalIncidents = incidents.filter(
    (event) => event.severity === "critical"
  );

  function formatDate(date: string) {
    return new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getSeverityBadge(severity: EventSeverity) {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critique</Badge>;

      case "warning":
        return <Badge className="bg-orange-500">Attention</Badge>;

      case "success":
        return <Badge className="bg-green-600">Réussi</Badge>;

      default:
        return <Badge variant="secondary">Information</Badge>;
    }
  }

  function getEventIcon(event: HistoryEvent) {
    if (event.type === "optimization") {
      return <Zap className="h-5 w-5 text-yellow-500" />;
    }

    if (event.severity === "critical") {
      return <XCircle className="h-5 w-5 text-red-500" />;
    }

    if (event.severity === "warning") {
      return <AlertTriangle className="h-5 w-5 text-orange-500" />;
    }

    return <ShieldAlert className="h-5 w-5 text-muted-foreground" />;
  }

  function refreshHistory() {
    // À remplacer par ton appel API de récupération de l'historique.
    console.log("Actualisation de l'historique");
  }

  return (
    <div className="space-y-6 p-6">

      {/* En-tête */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold">
            Historique et événements
          </h1>
          <p className="text-muted-foreground mt-1">
            Consultez les optimisations et les incidents passés du serveur.
          </p>
        </div>

        <Button onClick={refreshHistory} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          Actualiser
        </Button>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Total événements
              </p>
              <p className="text-3xl font-bold">{events.length}</p>
            </div>
            <History className="h-8 w-8 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Optimisations
              </p>
              <p className="text-3xl font-bold">{optimizations.length}</p>
            </div>
            <Zap className="h-8 w-8 text-yellow-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Incidents
              </p>
              <p className="text-3xl font-bold">{incidents.length}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-orange-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-6">
            <div>
              <p className="text-sm text-muted-foreground">
                Incidents critiques
              </p>
              <p className="text-3xl font-bold">{criticalIncidents.length}</p>
            </div>
            <XCircle className="h-8 w-8 text-red-500" />
          </CardContent>
        </Card>

      </div>

      {/* Historique des optimisations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-yellow-500" />
            Historique des optimisations
          </CardTitle>
          <CardDescription>
            Actions automatiques et modifications effectuées sur les services.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {optimizations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune optimisation enregistrée.
            </p>
          ) : (
            optimizations.map((event) => (
              <div
                key={event.id}
                className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex gap-3">
                  {getEventIcon(event)}

                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {event.description}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <Server className="mr-1 inline h-3 w-3" />
                      {event.service}
                    </p>
                    {event.details && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {event.details}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                  {getSeverityBadge(event.severity)}
                  <span className="text-xs text-muted-foreground">
                    {formatDate(event.date)}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Historique des incidents */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            Historique des incidents
          </CardTitle>
          <CardDescription>
            Erreurs, pannes et événements nécessitant une intervention.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {incidents.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle className="h-4 w-4 text-green-500" />
              Aucun incident enregistré.
            </div>
          ) : (
            incidents.map((event) => (
              <div
                key={event.id}
                className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex gap-3">
                  {getEventIcon(event)}

                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {event.description}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <Server className="mr-1 inline h-3 w-3" />
                      {event.service}
                    </p>
                    {event.details && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {event.details}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                  {getSeverityBadge(event.severity)}
                  <span className="text-xs text-muted-foreground">
                    {formatDate(event.date)}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Recherche et filtres */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Journal complet des événements
          </CardTitle>
          <CardDescription>
            Recherchez et filtrez l'ensemble des événements enregistrés.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un service ou un événement..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Type d'événement" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les événements</SelectItem>
                <SelectItem value="optimization">Optimisations</SelectItem>
                <SelectItem value="incident">Incidents</SelectItem>
              </SelectContent>
            </Select>

            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Gravité" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les gravités</SelectItem>
                <SelectItem value="success">Réussi</SelectItem>
                <SelectItem value="info">Information</SelectItem>
                <SelectItem value="warning">Attention</SelectItem>
                <SelectItem value="critical">Critique</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {filteredEvents.length} événement(s) trouvé(s)
            </span>
            <span>
              {events.length} au total
            </span>
          </div>

          <div className="max-h-[500px] space-y-3 overflow-y-auto pr-2">
            {filteredEvents.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Aucun événement correspondant à ta recherche.
              </p>
            ) : (
              filteredEvents
                .slice()
                .sort(
                  (a, b) =>
                    new Date(b.date).getTime() -
                    new Date(a.date).getTime()
                )
                .map((event) => (
                  <div
                    key={event.id}
                    className="flex items-start gap-3 rounded-lg border p-3"
                  >
                    {getEventIcon(event)}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{event.title}</p>
                        {getSeverityBadge(event.severity)}
                      </div>

                      <p className="text-sm text-muted-foreground">
                        {event.description}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>{event.service}</span>
                        <span>
                          <Clock className="mr-1 inline h-3 w-3" />
                          {formatDate(event.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </CardContent>
      </Card>

    </div>
  );
}