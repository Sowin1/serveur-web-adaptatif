"use client";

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
    }
  
    useEffect(() => {
      loadData();
    }, []);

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

      {/* Services control */}


      {/* Priorities change */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Tous les services
          </CardTitle>
          <CardDescription>
        État des services sur chaque site.
          </CardDescription>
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
          ))}
        </CardContent>
      </Card>

      {/* Horaires */}
    </div>
  )
}