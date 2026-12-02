'use client';

<<<<<<< HEAD
import { useEffect, useState } from 'react';

import { login } from '@/lib/battery-api';
import {
  getSitesStatus,
  getQuarantine,
  quarantineService,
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
import {
  Server,
  RefreshCw,
  ShieldAlert,
  CheckCircle,
  XCircle,
  Clock,
  Star,
} from 'lucide-react';

export default function Gestion() {
  const [quarantine, setQuarantine] = useState<string[]>([]);
  const [sites, setSites] = useState<any[]>([]);
  const [servicesByLevel, setServicesByLevel] = useState<Record<string, any[]>>(
    {},
  );
=======
import { useEffect, useState, useCallback } from 'react';

import { getSitesStatus, getQuarantine } from "@/lib/site-api";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

export default function Gestion() {
  const [quarantine, setQuarantine] = useState<string[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [servicesByLevel, setServicesByLevel] = useState<
    Record<string, Service[]>
  >({});
>>>>>>> origin/adminPanel

  const sortedLevels = Object.keys(servicesByLevel).sort((a, b) =>
    a === 'Non défini' ? 1 : b === 'Non défini' ? -1 : Number(a) - Number(b),
  );

  const loadData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        getSitesStatus(),
        getQuarantine(),
      ]);

      if (results[0].status === 'fulfilled') {
<<<<<<< HEAD
        const data = results[0].value;
        setSites(data);

        const grouped = data
          .flatMap((site: any) =>
            site.services.map((service: any) => ({
=======
        const data = results[0].value as Site[];
        setSites(data);

        const grouped = data
          .flatMap((site) =>
            site.services.map((service) => ({
>>>>>>> origin/adminPanel
              ...service,
              siteName: site.name,
            })),
          )
<<<<<<< HEAD
          .reduce((groups: Record<string, any[]>, service: any) => {
=======
          .reduce((groups: Record<string, Service[]>, service) => {
>>>>>>> origin/adminPanel
            const level = String(service.minLevel ?? 'Non défini');
            (groups[level] ??= []).push(service);
            return groups;
          }, {});

        setServicesByLevel(grouped);
      }
<<<<<<< HEAD
      if (results[1].status === 'fulfilled') {
        setQuarantine(results[1].value.map((item: any) => item.serviceName));
=======
      if (results[1].status === "fulfilled") {
        setQuarantine(results[1].value);
>>>>>>> origin/adminPanel
      }
    } catch (error) {
      console.error('Erreur de récupération des données :', error);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Gestion des services</h1>
          <p className="text-muted-foreground">
            Supervision des services exécutés sur la machine.
          </p>
        </div>

        <Button onClick={loadData}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Actualiser
        </Button>
      </div>

      {/* List of all priorities services*/}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Tous les services
          </CardTitle>
          <CardDescription>
            Services classés par niveau de priorité. Plus le niveau est bas,
            plus le service est prioritaire.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {sortedLevels.map((level) => (
            <Card key={level}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">
                  {`Niveau de priorité ${level}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-64 overflow-y-auto">
<<<<<<< HEAD
                {servicesByLevel[level].map((service: any) => (
=======
                {servicesByLevel[level].map((service) => (
>>>>>>> origin/adminPanel
                  <div
                    key={`${service.siteName}-${service.id}`}
                    className="flex items-center justify-between border-b pb-3 last:border-0"
                  >
                    <div className="space-y-1">
                      <p className="font-medium">{service.name}</p>

                      <p className="text-sm text-muted-foreground">
                        Site : {service.siteName}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* List of all services */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Tous les services
          </CardTitle>
          <CardDescription>État des services sur chaque site.</CardDescription>
        </CardHeader>
        <CardContent>
<<<<<<< HEAD
          {sites.map((site: any) => (
=======
          {sites.map((site) => (
>>>>>>> origin/adminPanel
            <Card key={site.id} className="mb-4">
              <CardHeader>
                <CardTitle className="text-red-500">{site.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-32 overflow-y-auto">
<<<<<<< HEAD
                {site.services.map((service: any) => (
=======
                {site.services.map((service) => (
>>>>>>> origin/adminPanel
                  <div
                    key={service.id}
                    className="flex items-center justify-between border-b pb-3 last:border-0"
                  >
                    <p className="font-medium">{service.name}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Service in quarantine */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-500">
<<<<<<< HEAD
            <ShieldAlert className="h-5 w-5" />
            Services en quarantaine
          </CardTitle>
          <CardDescription>
            Services isolés ou placés en quarantaine.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {quarantine.map((name, index) => (
              <p key={index}>{name}</p>
            ))}
          </div>
=======
          Services en quarantaine
        </CardTitle>
        <CardDescription>
          Services isolés ou placés en quarantaine.
        </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 max-h-64 overflow-y-auto">
          {quarantine.map((service: any, index: number) => (
            <div key={index} className="flex items-center justify-between border-b pb-3 last:border-0">
              <div className="space-y-1">
                <p className="font-medium">
                  {service.serviceName}
                </p>
                <p className="text-sm text-muted-foreground">
                  Site : {service.siteName}
                </p>
              </div>
            </div>
          ))}
>>>>>>> origin/adminPanel
        </CardContent>
      </Card>
    </div>
  );
}
