import type { TaskDefinition } from './tasks.types.js';

/** Injection token of the initial task list. */
export const TASK_DEFINITIONS = Symbol('TASK_DEFINITIONS');

export const TASKS: TaskDefinition[] = [
  {
    id: 'sauvegarde',
    name: 'Sauvegarde de l’état des services',
    description:
      'Enregistre l’état des sites et des tâches, rechargé au redémarrage du serveur.',
    minLevel: 2,
    essential: true,
    durationMs: 2 * 60_000,
    intervalMs: 15 * 60_000,
  },
  {
    id: 'compression',
    name: 'Compression des pages et ressources',
    description:
      'Pré-compresse le HTML, le CSS, le JavaScript et le SVG des sites pour que nginx les envoie déjà compressés.',
    minLevel: 4,
    essential: false,
    durationMs: 10 * 60_000,
    intervalMs: 6 * 60 * 60_000,
  },
  {
    id: 'audit',
    name: 'Audit d’écoconception',
    description:
      'Mesure le poids et le nombre de requêtes de chaque page des sites.',
    minLevel: 4,
    essential: false,
    durationMs: 3 * 60_000,
    intervalMs: 24 * 60 * 60_000,
  },
  {
    id: 'journaux',
    name: 'Nettoyage des journaux',
    description:
      'Supprime les journaux système, les sauvegardes et les rapports de plus de 7 jours.',
    minLevel: 3,
    essential: false,
    durationMs: 60_000,
    intervalMs: 24 * 60 * 60_000,
  },
];
