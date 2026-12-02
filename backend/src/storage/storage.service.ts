import { Injectable, OnModuleInit } from '@nestjs/common';
import { Mutex } from 'async-mutex';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type FileContent = {
  [key: string]: string | number | boolean | null | FileContent;
};

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly filePath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../projetNeeds.json',
  );
  private readonly mutex = new Mutex();
  private fileContent: FileContent = {};

  async onModuleInit(): Promise<void> {
    await this.filePrevention();

    const content = await fs.promises.readFile(this.filePath, 'utf8');
    if (!content.trim()) {
      this.fileContent = {};
      await this.fileWriting();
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

  /**
   * Verification method to avoid that a file is not created
   */
  async filePrevention(): Promise<void> {
    try {
      await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
      await fs.promises.writeFile(this.filePath, '{}', { flag: 'wx' });
    } catch (error: any) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Write JSON file
   */
  async fileWriting(): Promise<void> {
    await this.mutex.runExclusive(async () => {
      await this.filePrevention();
      try {
        await fs.promises.writeFile(
          this.filePath,
          JSON.stringify(this.fileContent),
          'utf8',
        );
      } catch (e) {
        throw new Error('Cannot write file' + e);
      }
    });
  }

  /**
   * Search the specified key into the JSON object to update his value.
   * If the key is not found create a new one.
   * @param key The key of the object
   * @param value Value of the key objet
   * @param data Data of the object
   */
  private async writingData(
    key: string,
    value: string,
    data: FileContent = this.fileContent,
  ): Promise<boolean> {
    for (const [keyObj, valueObj] of Object.entries(data)) {
      if (keyObj === key) {
        data[keyObj] = value;
        return true;
      }

      if (typeof valueObj === 'object' && valueObj !== null) {
        if (await this.writingData(key, value, valueObj)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Updates a key recursively or creates it if not found
   * @param key The key to update or create.
   * @param value The new value.
   * @param data The JSON object to search in.
   */
  async writingCrData(
    key: string,
    value: string,
    data: FileContent = this.fileContent,
  ) {
    await this.mutex.runExclusive(async () => {
      const find = await this.writingData(key, value, data);
      if (!find) data[key] = value;
    });
  }

  /**
   * Searches for a specified key in the JSON object
   * and returns its associated value.
   * @param key The key to search for.
   * @param data The object to search in.
   * @returns The associated value, or undefined if not found.
   */
  async retrieveData(
    key: string,
    data: FileContent = this.fileContent,
  ): Promise<string | number | boolean | null | FileContent | undefined> {
    for (const [keyObj, valueObj] of Object.entries(data)) {
      if (keyObj === key) {
        return valueObj;
      }
      if (typeof valueObj === 'object' && valueObj !== null) {
        const result = await this.retrieveData(key, valueObj);
        if (result !== undefined) {
          return result;
        }
      }
    }
    return undefined;
  }
}
