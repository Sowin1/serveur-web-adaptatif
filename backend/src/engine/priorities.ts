import type { Level } from './rules.js';

// Priority scale: 1 = high, 2 = normal, 3 = low, minimal
// high: never cut, except at level 0
// normal: cut from level 1 (so online at levels 2, 3, 4)
// low: cut from level 2 (so online at levels 3, 4)
export type Priority = 1 | 2 | 3;

export type Service = {
  name: string;
  priority: Priority;
  visited: number;
  online: boolean;
};

// Single source of truth (hard-coded for now)
export const SERVICES: Service[] = [
  { name: '/home', priority: 1, visited: 120, online: true },
  { name: '/catalog', priority: 2, visited: 80, online: true },
  { name: '/contact', priority: 2, visited: 30, online: true },
  { name: '/monthly-report.pdf', priority: 3, visited: 5, online: true },
];

// Is a service with this priority online at this level?
export function isOnline(level: Level, priority: Priority): boolean {
  if (level === 0) return false;
  if (priority === 1) return true;
  if (priority === 2) return level >= 2;
  return level >= 3;
}

// Highest priority first, then most visited first
export function sortByPriorities(services: Service[]): Service[] {
  return [...services].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return b.visited - a.visited;
  });
}

// Cut services from the least important to the most important
export function cutService(services: Service[], level: Level): string[] {
  const logs: string[] = [];
  for (const s of sortByPriorities(services).reverse()) {
    if (s.online && !isOnline(level, s.priority)) {
      s.online = false;
      logs.push(`${s.name} cut (priority ${s.priority})`);
    }
  }
  return logs;
}

// Restart services from the most important to the least important
export function restartService(services: Service[], level: Level): string[] {
  const logs: string[] = [];
  for (const s of sortByPriorities(services)) {
    if (!s.online && isOnline(level, s.priority)) {
      s.online = true;
      logs.push(`${s.name} restarted (priority ${s.priority})`);
    }
  }
  return logs;
}

// Restart only ONE service: the most important one that is offline
// and allowed at this level. Returns the log, or null if nothing to restart.
export function restartOne(services: Service[], level: Level): string | null {
  for (const s of sortByPriorities(services)) {
    if (!s.online && isOnline(level, s.priority)) {
      s.online = true;
      return `${s.name} restarted (priority ${s.priority})`;
    }
  }
  return null;
}

// Work order for regenerating or pre-generating (levels 3 and 4):
// online services only, most important first
export function productionOrder(services: Service[]): Service[] {
  return sortByPriorities(services.filter((s) => s.online));
}
