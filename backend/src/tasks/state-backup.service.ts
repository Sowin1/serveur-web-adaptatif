import { Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** Injection token of the state backup shared by the sites and the tasks. */
export const STATE_BACKUP = Symbol('STATE_BACKUP');

/** A part of the application that can be saved and restored (the sites, the tasks). */
export interface BackupPart {
  snapshot(): unknown;
  restore(data: unknown): void;
}

/** Result of a backup, shown in the dashboard. */
export interface BackupResult {
  path: string;
  bytes: number;
  parts: string[];
}

interface BackupFile {
  version: 1;
  savedAt: string;
  parts: Record<string, unknown>;
}

/**
 * Saves the state of the registered parts in a JSON file, and gives it back to
 * them when they register at startup. Without a file path (simulation), it does nothing.
 */
export class StateBackupService {
  private readonly logger = new Logger(StateBackupService.name);
  private readonly parts = new Map<string, BackupPart>();
  private loaded: BackupFile | null | undefined;

  constructor(readonly filePath: string | null) {}

  /** Registers a part and restores its saved state right away, if there is one. */
  register(name: string, part: BackupPart): void {
    this.parts.set(name, part);
    const data = this.read()?.parts[name];
    if (data === undefined) return;
    try {
      part.restore(data);
      this.logger.log(`State of ${name} restored from ${this.filePath}`);
    } catch (error) {
      this.logger.warn(
        `Cannot restore the state of ${name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Writes the state of every part in the file (through a temporary file, so a
   * crash never leaves a half-written file), plus a dated copy in backups/.
   */
  async save(): Promise<BackupResult> {
    if (!this.filePath) throw new Error('No backup file configured');
    const file: BackupFile = {
      version: 1,
      savedAt: new Date().toISOString(),
      parts: {},
    };
    for (const [name, part] of this.parts) file.parts[name] = part.snapshot();
    const text = JSON.stringify(file, null, 2);
    const folder = dirname(this.filePath);
    await mkdir(join(folder, 'backups'), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    await writeFile(temporary, text, { mode: 0o600 });
    await rename(temporary, this.filePath);
    const stamp = file.savedAt.replace(/[:.]/g, '-');
    await copyFile(
      this.filePath,
      join(folder, 'backups', `state-${stamp}.json`),
    );
    this.loaded = file;
    return {
      path: this.filePath,
      bytes: Buffer.byteLength(text),
      parts: [...this.parts.keys()],
    };
  }

  /** Reads the backup file once. A missing or broken file means no saved state. */
  private read(): BackupFile | null {
    if (this.loaded !== undefined) return this.loaded;
    this.loaded = null;
    if (!this.filePath) return null;
    try {
      const data = JSON.parse(
        readFileSync(this.filePath, 'utf8'),
      ) as BackupFile;
      if (data && typeof data === 'object' && data.parts) this.loaded = data;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Cannot read ${this.filePath}, starting from scratch`);
      }
    }
    return this.loaded;
  }
}
