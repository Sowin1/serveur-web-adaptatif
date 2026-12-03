'use client';

import { useCallback, useEffect, useState } from 'react';

import type { Service, Site } from '@/app/dashboard/services/_lib/types';
import { getSitesStatus } from '@/lib/site-api';
import ServiceSchedulePanel from './ServiceSchedulePanel';

export default function ServiceSchedulePage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setSites(await getSitesStatus());
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Impossible de charger les services.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = setTimeout(() => {
      void loadSites();
    }, 0);

    return () => clearTimeout(initialLoad);
  }, [loadSites]);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Planification des services</h1>
        <p className="mt-1 text-muted-foreground">
          Définissez les jours et les heures de fonctionnement de chaque
          service.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <button
            type="button"
            className="font-medium underline underline-offset-4"
            onClick={() => void loadSites()}
          >
            Réessayer
          </button>
        </div>
      )}

      <ServiceSchedulePanel
        sites={sites}
        loading={loading}
        onServiceUpdated={updateService}
      />
    </div>
  );
}
