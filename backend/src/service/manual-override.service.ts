import { Injectable, Logger } from '@nestjs/common';
import { ManualOverrideConfig } from '../types/manual-override.js';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class ManualOverrideService {
  private readonly loggers = new ConsoleLogger('ManualOverrideService');
  private logger = new Logger(ManualOverrideService.name);
  private overrideState: ManualOverrideConfig = {
    isOverridden: false,
    forcedMode: null,
    expiresAt: null,
    reason: '',
  };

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
    this.loggers.log(ManualOverrideService);
    this.logger.warn(
      `Activation manuelle exceptionnelle déclenchée ! Mode forcé : ${forcedMode} (Raison : ${reason})`,
    );
  }

  // Retrieve the current state (with automatic expiration check)
  getOverrideStatus(): ManualOverrideConfig {
    this.loggers.log(ManualOverrideService);
    if (this.overrideState.isOverridden && this.overrideState.expiresAt) {
      if (Date.now() > this.overrideState.expiresAt) {
        this.logger.log(
          "L'activation exceptionnelle a expirée. Retour au mode automatique.",
        );
        this.resetOverride();
      }
    }
    return this.overrideState;
  }

  resetOverride() {
    this.loggers.log(ManualOverrideService);
    this.overrideState = {
      isOverridden: false,
      forcedMode: null,
      expiresAt: null,
      reason: '',
    };
  }
}
