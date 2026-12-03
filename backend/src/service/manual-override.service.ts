import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ManualOverrideConfig } from '../types/manual-override.js';
import { StorageService, type JsonValue } from '../storage/storage.service.js';

@Injectable()
export class ManualOverrideService {
  private logger = new Logger(ManualOverrideService.name);
  private overrideState: ManualOverrideConfig = {
    isOverridden: false,
    forcedMode: null,
    expiresAt: null,
    reason: '',
  };

  constructor(
    @Optional()
    @Inject(StorageService)
    private readonly storage: StorageService | null = null,
  ) {
    if (this.storage) {
      this.overrideState = this.storage.get(
        'manualOverride',
        this.overrideState as unknown as JsonValue,
      ) as unknown as ManualOverrideConfig;
    }
  }

  setOverride(
    isOverridden: boolean,
    forcedMode: number,
    durationMinutes: number,
    reason: string,
  ) {
    const expiresAt =
      durationMinutes > 0 ? Date.now() + durationMinutes * 60 * 1000 : null;
    this.overrideState = {
      isOverridden,
      forcedMode,
      expiresAt,
      reason,
    };
    this.persist();
    this.logger.warn(
      `Activation manuelle exceptionnelle déclenchée ! Mode forcé : ${forcedMode} (Raison : ${reason})`,
    );
  }

  // Retrieve the current state (with automatic expiration check)
  getOverrideStatus(): ManualOverrideConfig {
    if (this.overrideState.isOverridden && this.overrideState.expiresAt) {
      if (Date.now() > this.overrideState.expiresAt) {
        this.logger.log(
          "L'activation exceptionnelle a expirée. Retour au mode automatique.",
        );
        this.resetOverride();
      }
    }
    return structuredClone(this.overrideState);
  }

  resetOverride() {
    this.logger.log('reset the service override');
    this.overrideState = {
      isOverridden: false,
      forcedMode: null,
      expiresAt: null,
      reason: '',
    };
    this.persist();
  }

  private persist(): void {
    this.storage?.setNow(
      'manualOverride',
      this.overrideState as unknown as JsonValue,
    );
  }
}
