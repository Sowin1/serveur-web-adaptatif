'use client';

import { useState } from 'react';
import { updateServiceSettings } from '@/lib/site-api';
import type {
  ScheduleConfig,
  Service,
  Site,
  TimeSlot,
} from '@/app/dashboard/services/_lib/types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Plus, Save, Trash2 } from 'lucide-react';

const DAYS = [
  { label: 'Lun', value: 1 },
  { label: 'Mar', value: 2 },
  { label: 'Mer', value: 3 },
  { label: 'Jeu', value: 4 },
  { label: 'Ven', value: 5 },
  { label: 'Sam', value: 6 },
  { label: 'Dim', value: 0 },
];

const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5];
const EMPTY_SCHEDULE: ScheduleConfig = { enabled: false, slots: [] };

function scheduleOf(service: Service): ScheduleConfig {
  return service.schedule ?? EMPTY_SCHEDULE;
}

export default function ServiceSchedulePanel({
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
  const [draftSchedules, setDraftSchedules] = useState<
    Record<string, ScheduleConfig>
  >({});

  function changeSchedule(
    siteId: string,
    serviceId: string,
    change: (schedule: ScheduleConfig) => ScheduleConfig,
  ) {
    const key = `${siteId}/${serviceId}`;
    const service = sites
      .find((site) => site.id === siteId)
      ?.services.find((item) => item.id === serviceId);
    if (!service) return;

    setDraftSchedules((current) => ({
      ...current,
      [key]: change(current[key] ?? scheduleOf(service)),
    }));
  }

  function updateSlot(
    siteId: string,
    serviceId: string,
    slotIndex: number,
    update: (slot: TimeSlot) => TimeSlot,
  ) {
    changeSchedule(siteId, serviceId, (schedule) => ({
      ...schedule,
      slots: schedule.slots.map((slot, index) =>
        index === slotIndex ? update(slot) : slot,
      ),
    }));
  }

  async function saveSchedule(
    site: Site,
    service: Service,
    schedule: ScheduleConfig,
  ) {
    const key = `${site.id}/${service.id}`;
    setPendingService(key);
    setError(null);
    try {
      const updatedService = await updateServiceSettings(site.id, service.id, {
        schedule,
      });
      onServiceUpdated(site.id, updatedService);
      setDraftSchedules((current) => {
        const remaining = { ...current };
        delete remaining[key];
        return remaining;
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : `Impossible d’enregistrer les horaires de ${service.name}.`,
      );
    } finally {
      setPendingService(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Horaires de fonctionnement
        </CardTitle>
        <CardDescription>
          Le niveau de batterie reste pris en compte pendant les plages. En
          dehors, le service s’arrête, sauf s’il est protégé.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Les horaires suivent l’heure locale du serveur. Les périodes qui
          traversent minuit sont prises en charge.
        </p>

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
            Chargement des horaires…
          </p>
        ) : sites.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucun service disponible.
          </p>
        ) : (
          sites.map((site) => (
            <section key={site.id} className="space-y-3 rounded-lg border p-4">
              <h3 className="font-semibold">{site.name}</h3>
              {site.services.map((service) => {
                const key = `${site.id}/${service.id}`;
                const schedule = draftSchedules[key] ?? scheduleOf(service);
                const pending = pendingService !== null;

                return (
                  <div
                    key={service.id}
                    className="space-y-4 border-t pt-4 first:border-t-0 first:pt-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{service.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {schedule.enabled
                            ? `${schedule.slots.length} plage${schedule.slots.length === 1 ? '' : 's'} configurée${schedule.slots.length === 1 ? '' : 's'}`
                            : 'Horaires désactivés'}
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <span>Activer la programmation</span>
                        <Switch
                          checked={schedule.enabled}
                          disabled={pending}
                          onCheckedChange={(enabled) =>
                            changeSchedule(site.id, service.id, (current) => ({
                              ...current,
                              enabled,
                            }))
                          }
                        />
                      </label>
                    </div>

                    {schedule.enabled && (
                      <div className="space-y-3">
                        {schedule.slots.length === 0 && (
                          <p className="text-sm text-muted-foreground">
                            Ajoute une plage pour définir quand le service peut
                            tourner.
                          </p>
                        )}
                        {schedule.slots.map((slot, index) => {
                          const selectedDays = slot.daysOfWeek ?? [
                            0, 1, 2, 3, 4, 5, 6,
                          ];

                          return (
                            <div
                              key={`${key}/slot-${index}`}
                              className="space-y-3 rounded-md bg-muted/40 p-3"
                            >
                              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                                <label className="space-y-1 text-sm">
                                  <span>Début</span>
                                  <Input
                                    type="time"
                                    value={slot.start}
                                    disabled={pending}
                                    onChange={(event) =>
                                      updateSlot(
                                        site.id,
                                        service.id,
                                        index,
                                        (current) => ({
                                          ...current,
                                          start: event.target.value,
                                        }),
                                      )
                                    }
                                  />
                                </label>
                                <label className="space-y-1 text-sm">
                                  <span>Fin</span>
                                  <Input
                                    type="time"
                                    value={slot.end}
                                    disabled={pending}
                                    onChange={(event) =>
                                      updateSlot(
                                        site.id,
                                        service.id,
                                        index,
                                        (current) => ({
                                          ...current,
                                          end: event.target.value,
                                        }),
                                      )
                                    }
                                  />
                                </label>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={pending}
                                  onClick={() =>
                                    changeSchedule(
                                      site.id,
                                      service.id,
                                      (current) => ({
                                        ...current,
                                        slots: current.slots.filter(
                                          (_, slotIndex) => slotIndex !== index,
                                        ),
                                      }),
                                    )
                                  }
                                >
                                  <Trash2 className="mr-1.5 h-4 w-4" />
                                  Supprimer
                                </Button>
                              </div>

                              <fieldset className="space-y-2">
                                <legend className="text-sm font-medium">
                                  Jours actifs
                                </legend>
                                <div className="flex flex-wrap gap-2">
                                  {DAYS.map((day) => {
                                    const selected = selectedDays.includes(
                                      day.value,
                                    );
                                    return (
                                      <Button
                                        key={day.value}
                                        type="button"
                                        size="sm"
                                        variant={
                                          selected ? 'default' : 'outline'
                                        }
                                        aria-pressed={selected}
                                        disabled={pending}
                                        onClick={() =>
                                          updateSlot(
                                            site.id,
                                            service.id,
                                            index,
                                            (current) => ({
                                              ...current,
                                              daysOfWeek: selected
                                                ? selectedDays.filter(
                                                    (value) =>
                                                      value !== day.value,
                                                  )
                                                : [
                                                    ...selectedDays,
                                                    day.value,
                                                  ].sort((a, b) => a - b),
                                            }),
                                          )
                                        }
                                      >
                                        {day.label}
                                      </Button>
                                    );
                                  })}
                                </div>
                              </fieldset>
                            </div>
                          );
                        })}

                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={pending}
                            onClick={() =>
                              changeSchedule(
                                site.id,
                                service.id,
                                (current) => ({
                                  ...current,
                                  slots: [
                                    ...current.slots,
                                    {
                                      start: '09:00',
                                      end: '17:00',
                                      daysOfWeek: DEFAULT_WEEKDAYS,
                                    },
                                  ],
                                }),
                              )
                            }
                          >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Ajouter une plage
                          </Button>
                        </div>
                      </div>
                    )}

                    {draftSchedules[key] !== undefined && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            void saveSchedule(site, service, schedule)
                          }
                        >
                          <Save className="mr-1.5 h-4 w-4" />
                          {pendingService === key
                            ? 'Enregistrement…'
                            : 'Enregistrer'}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          ))
        )}
      </CardContent>
    </Card>
  );
}
