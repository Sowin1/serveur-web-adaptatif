import { readFileSync } from "node:fs";

export type Level = 0 | 1 | 2 | 3 | 4;

export type Action =
  | 'serveCache'
  | 'generateRequest'
  | 'regenerate'
  | 'preGenerate'
  | 'compressionMax'
  | 'offline'
  | 'stop';

/** 
 * Answer of the rules table for one level and one action. 
 */
export type Permission = 'yes' | 'no' | 'priority' | 'dropedLvlBatt';

/** 
 * The whole rules table: one row per level, one column per action. 
 */
export type Rules = Record<Level, Record<Action, Permission>>;

/** Used to check every cell of the rules file. */
const LEVELS: Level[] = [0, 1, 2, 3, 4];
const ACTIONS: Action[] = [
  'serveCache',
  'generateRequest',
  'regenerate',
  'preGenerate',
  'compressionMax',
  'offline',
  'stop',
];
const PERMISSIONS: Permission[] = ['yes', 'no', 'priority', 'dropedLvlBatt'];

/** Where the rules table is, relative to the folder the server is started from. */
export const RULES_FILE = 'rules.json';

/** The rules currently used, null until they are loaded. */
let rules: Rules | null = null;

/**
 * Reads what each level allows from rules.json, one row per level and
 * one column per action, checks every cell, and uses it from now on.
 *
 * Permission values:
 * - yes : always allowed
 * - no : never allowed
 * - priority : allowed for priority pages only
 * - dropedLvlBatt : allowed only if a battery drop is expected
 *
 * To change a behaviour, edit one cell in the JSON file: no code has to change.
 * Strict on purpose: a typo stops the server at startup with a clear message.
 *
 * @param file Path of the rules file (default: `rules.json`)
 * @returns The rules table
 * @throws Error if the file is missing, is not JSON, or has a cell that is
 * missing or not one of the allowed values
 */
export function loadRules(file = RULES_FILE): Rules {
  let saved: Record<string, Record<string, unknown> | undefined> | null;
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(
      `Cannot read the rules file ${file} (start the server from the backend folder): ${String(error)}`,
    );
  }

  const problems: string[] = [];
  for (const level of LEVELS) {
    for (const action of ACTIONS) {
      const value = saved?.[level]?.[action];
      if (!PERMISSIONS.includes(value as Permission)) {
        problems.push(
          `level ${level} / ${action}: "${String(value)}" is not one of ${PERMISSIONS.join(', ')}`,
        );
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`Invalid rules file ${file}:\n${problems.join('\n')}`);
  }

  rules = saved as unknown as Rules;
  return rules;
}

/**
 * Gives the rules currently used, loading the file the first time.
 *
 * @returns the rules table
 */
export function getRules(): Rules {
  return rules ?? loadRules();
}

/**
 * Replaces the rules in use (for tests).
 *
 * @param next - a complete rules table
 */
export function setRules(next: Rules): void {
  rules = next;
}


/**
 * Tells if an action is allowed at given battery level.
 * 
 * @param level Current energy level (0 to 4)
 * @param action The action to check 
 * @param context Extra facts needed by priority and dropedLvlBatt rules 
 * @returns True if the action  is allowed
 */
export function isAllowed(
  level: Level,
  action: Action,
  context: { dropedLvlBatt?: boolean; priority?: boolean } = {},
): boolean {
  const permission = getRules()[level][action];
  if (permission === 'yes') return true;
  if (permission === 'dropedLvlBatt') return context.dropedLvlBatt === true;
  if (permission === 'priority') return context.priority === true;
  return false;
}