import type { TaskDefinition } from './tasks.types.js';

/** Injection token of the initial task list. */
export const TASK_DEFINITIONS = Symbol('TASK_DEFINITIONS');

/** Optimization tasks of the server, in their initial priority order. */
export const TASKS: TaskDefinition[] = [
  {
    id: 'sauvegarde',
    name: 'Sauvegarde de l’état des services',
    description: 'Enregistre l’état des sites pour pouvoir le restaurer.',
    minLevel: 2,
    essential: true,
    durationMs: 2 * 60_000,
  },
  {
    id: 'cache',
    name: 'Génération du cache des pages',
    description: 'Prépare les pages les plus consultées pour les servir vite.',
    minLevel: 4,
    essential: false,
    durationMs: 5 * 60_000,
  },
  {
    id: 'pages-statiques',
    name: 'Pré-calcul des pages statiques',
    description: 'Génère à l’avance les pages qui changent peu.',
    minLevel: 4,
    essential: false,
    durationMs: 8 * 60_000,
  },
  {
    id: 'compression',
    name: 'Compression des images et ressources',
    description: 'Réduit le poids des images, du CSS et du JavaScript.',
    minLevel: 4,
    essential: false,
    durationMs: 10 * 60_000,
  },
  {
    id: 'hors-ligne',
    name: 'Préparation des contenus hors ligne',
    description: 'Prépare les contenus utiles si le serveur doit s’arrêter.',
    minLevel: 4,
    essential: false,
    durationMs: 6 * 60_000,
  },
  {
    id: 'documents',
    name: 'Génération des documents',
    description: 'Produit les documents PDF téléchargeables.',
    minLevel: 4,
    essential: false,
    durationMs: 4 * 60_000,
  },
  {
    id: 'audit',
    name: 'Audit d’écoconception',
    description: 'Mesure le poids et les requêtes des pages avec Playwright.',
    minLevel: 4,
    essential: false,
    durationMs: 3 * 60_000,
  },
  {
    id: 'journaux',
    name: 'Nettoyage des journaux',
    description: 'Supprime les anciens fichiers de suivi des erreurs.',
    minLevel: 3,
    essential: false,
    durationMs: 60_000,
  },
];
