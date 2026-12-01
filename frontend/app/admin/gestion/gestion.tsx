"use client";

import { useEffect, useState } from "react";

import { login } from "@/lib/battery-api";
import { getSitesStatus, getQuarantine, quarantineService } from "@/lib/site-api";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Server, RefreshCw, ShieldAlert, CheckCircle, XCircle, Clock, Star } from "lucide-react";

export default function Gestion() {
  const [quarantine, setQuarantine] = useState<String[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [sitesDictionary, setSitesDictionary] = useState<Record<string, any[]>>({});

  async function loadData() {
    try {

      // Get all data
      const results = await Promise.allSettled([
        getSitesStatus(), 
        getQuarantine(),
      ]);
      if (results[0].status === "fulfilled") {
        const data = results[0].value;
        setSites(data); 

        const dictionary = Object.fromEntries(data.map((site: any) => [site.name,site.services,]));

        setSitesDictionary(dictionary);
      }
      if (results[1].status === "fulfilled") {
        const data = results[1].value;
        setQuarantine(data.map((quarantine) => quarantine.serviceName));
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

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Gestion des services
          </h1>
          <p className="text-muted-foreground">
            Supervision des services exécutés sur la machine.
          </p>
        </div>

        <Button onClick={loadData}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Actualiser
        </Button>
      </div>

      {/* priorities services */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-yellow-500" />
            Services prioritaires
          </CardTitle>

          <CardDescription>
            Services qui doivent être préservés en priorité.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
        </CardContent>
      </Card>

      {/* List of all services */}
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
          {Object.entries(sitesDictionary).map(([siteName, services]) => (
            <Card key={siteName} className="mb-4">
              <CardHeader>
                  <CardTitle className="text-red-500">
                    {siteName}
                  </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-32 overflow-y-auto space-y-1">
                {services.map((service: any) => (
                  <div key={service.id} className="flex items-center justify-between border-b pb-3 last:border-0">
                      <p className="font-medium">
                        {service.name}
                      </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Quarantine */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-500">
            <ShieldAlert className="h-5 w-5" />
            Services en quarantaine
          </CardTitle>
          <CardDescription>
            Services isolés ou placés en quarantaine.
          </CardDescription>
        </CardHeader>          
        <CardContent>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {quarantine.map((name, index) => (<p key={index}>{name}</p>))}
            </div>
        </CardContent>
      </Card>

    </div>
  );
}