import { SITE_PRIORITIES } from '../_lib/types';
import type { Site, SitePriority } from '../_lib/types';
import {
  Checkbox,
  describeSite,
  ExternalLink,
  PRIORITY_GROUPS,
  PRIORITY_LABELS,
  SiteActions,
  siteUrl,
} from './ui';
import type { SiteAction } from './ui';

export function SitesTab({
  sites,
  disabled,
  onOpen,
  onPriority,
  onAlwaysOn,
  onAction,
}: {
  sites: Site[];
  disabled: boolean;
  onOpen: (siteId: string) => void;
  onPriority: (siteId: string, priority: SitePriority) => void;
  onAlwaysOn: (siteId: string, alwaysOn: boolean) => void;
  onAction: (siteId: string, action: SiteAction) => void;
}) {
  if (sites.length === 0) {
    return (
      <p className="mt-8 text-neutral-500">
        Aucun site sur ce serveur pour le moment.
      </p>
    );
  }

  return (
    <>
      <p className="mt-8 text-sm text-neutral-500">
        Chaque site a une priorité : prioritaire, normale, basse ou très basse.
        Les sites prioritaires sont listés en premier.
      </p>
      {SITE_PRIORITIES.map((level) => {
        const group = sites.filter((site) => site.priority === level);
        if (group.length === 0) return null;
        return (
          <section key={level} className="mt-8">
            <h2 className="text-sm font-medium text-neutral-500">
              {PRIORITY_GROUPS[level]}
            </h2>
            <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
              {group.map((site) => {
                const issues = site.services.filter(
                  (s) => s.status === 'error' || s.status === 'quarantine',
                ).length;

                return (
                  <li
                    key={site.id}
                    data-testid={`site-${site.id}`}
                    className="flex flex-wrap items-start gap-x-6 gap-y-4 py-5"
                  >
                    <div className="min-w-56 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-3">
                        <button
                          type="button"
                          onClick={() => onOpen(site.id)}
                          className="text-left text-lg font-medium text-neutral-900 underline-offset-4 hover:underline"
                        >
                          {site.name}
                        </button>
                        <ExternalLink
                          href={siteUrl(site.id)}
                          label={`Ouvrir le site ${site.name} dans un nouvel onglet`}
                        >
                          Voir le site ↗
                        </ExternalLink>
                      </div>
                      <p className="mt-0.5 text-sm text-neutral-500">
                        {describeSite(site)}
                        {issues > 0 && (
                          <span className="text-amber-700">
                            {' '}
                            · {issues} à surveiller
                          </span>
                        )}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                        <label className="inline-flex items-center gap-2 text-sm text-neutral-600">
                          Priorité
                          <select
                            value={site.priority}
                            disabled={disabled}
                            onChange={(e) =>
                              onPriority(
                                site.id,
                                Number(e.target.value) as SitePriority,
                              )
                            }
                            className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm text-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {SITE_PRIORITIES.map((option) => (
                              <option key={option} value={option}>
                                {PRIORITY_LABELS[option]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Checkbox
                          checked={site.alwaysOn}
                          disabled={disabled}
                          onChange={(checked) => onAlwaysOn(site.id, checked)}
                        >
                          Garder en marche batterie faible
                        </Checkbox>
                      </div>
                    </div>

                    <SiteActions
                      site={site}
                      disabled={disabled}
                      onAction={(action) => onAction(site.id, action)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
