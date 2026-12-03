import { Injectable, OnModuleInit } from '@nestjs/common';
import { Mutex } from 'async-mutex';
import fs from 'node:fs';
import path from 'node:path';

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

type FileContent = { [key: string]: JsonValue };

/** Durable source of truth for the mutable application state. */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly filePath = path.resolve(
    process.env.STORAGE_FILE_PATH ??
      path.join(process.cwd(), '..', 'projetNeeds.json'),
  );
  private readonly mutex = new Mutex();
  private fileContent: FileContent = {};

  constructor() {
    // Providers which depend on storage read their state in their constructor.
    this.load();
  }

  async onModuleInit(): Promise<void> {
    await this.filePrevention();
  }

  /** Returns a detached value, or stores and returns the supplied default. */
  get<T extends JsonValue>(key: string, defaultValue: T): T {
    const stored = this.fileContent[key];
    if (stored === undefined) {
      this.setNow(key, defaultValue);
      return structuredClone(defaultValue);
    }
    return structuredClone(stored) as T;
  }

  /** Atomically persists a top-level application state immediately */
  setNow(key: string, value: JsonValue): void {
    this.fileContent[key] = structuredClone(value);
    this.writeNow();
  }

  /** Async variant used when the caller can wait for durable persistence */
  async set(key: string, value: JsonValue): Promise<void> {
    await this.mutex.runExclusive(async () => {
      this.fileContent[key] = structuredClone(value);
      await this.writeAtomic();
    });
  }

  /** Creates the storage file if it does not exist */
  async filePrevention(): Promise<void> {
    await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      await fs.promises.writeFile(this.filePath, '{}\n', {
        flag: 'wx',
        mode: 0o600,
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }

  /** Writes the complete in-memory representation atomically */
  async fileWriting(): Promise<void> {
    await this.mutex.runExclusive(() => this.writeAtomic());
  }

  /** Backwards-compatible recursive update. Prefer set() for new code */
  async writingCrData(
    key: string,
    value: JsonValue,
    data: FileContent = this.fileContent,
  ): Promise<void> {
    await this.mutex.runExclusive(async () => {
      if (!this.writingData(key, value, data)) data[key] = value;
      await this.writeAtomic();
    });
  }

  /** Backwards-compatible recursive lookup. */
  async retrieveData(
    key: string,
    data: FileContent = this.fileContent,
  ): Promise<JsonValue | undefined> {
    const result = this.findData(key, data);
    return result === undefined ? undefined : structuredClone(result);
  }

  private writingData(key: string, value: JsonValue, data: JsonValue): boolean {
    if (Array.isArray(data)) {
      return data.some((entry) => this.writingData(key, value, entry));
    }
    if (!this.isObject(data)) return false;
    for (const [currentKey, currentValue] of Object.entries(data)) {
      if (currentKey === key) {
        data[currentKey] = structuredClone(value);
        return true;
      }
      if (this.writingData(key, value, currentValue)) {
        return true;
      }
    }
    return false;
  }

  private findData(key: string, data: JsonValue): JsonValue | undefined {
    if (Array.isArray(data)) {
      for (const entry of data) {
        const result = this.findData(key, entry);
        if (result !== undefined) return result;
      }
      return undefined;
    }
    if (!this.isObject(data)) return undefined;
    for (const [currentKey, value] of Object.entries(data)) {
      if (currentKey === key) return value;
      const result = this.findData(key, value);
      if (result !== undefined) return result;
    }
    return undefined;
  }

  private isObject(value: JsonValue): value is FileContent {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private load(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      this.writeNow();
      return;
    }
    const content = fs.readFileSync(this.filePath, 'utf8');
    if (!content.trim()) {
      this.writeNow();
      return;
    }
    const parsed: unknown = JSON.parse(content);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error('Storage file must contain a JSON object');
    }
    this.fileContent = parsed as FileContent;
  }

  private writeNow(): void {
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, this.serialize(), { mode: 0o600 });
    fs.renameSync(temporary, this.filePath);
  }

  private async writeAtomic(): Promise<void> {
    await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    await fs.promises.writeFile(temporary, this.serialize(), { mode: 0o600 });
    await fs.promises.rename(temporary, this.filePath);
  }

  private serialize(): string {
    return `${JSON.stringify(this.fileContent, null, 2)}\n`;
  }

  async addHistory(message: string): Promise<void> {
    const history = this.get<Array<{ date: string; message: string }>>(
      'history',
      [],
    );
    history.push({
      date: new Date().toISOString(),
      message,
    });
    await this.set('history', history.slice(-500));
  }
}
