import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class BatteryAuthService {
  private readonly logger = new ConsoleLogger('BatteryAuthService');
  constructor(
    private jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.logger.log(BatteryAuthService);
  }

  async validate(arg: string): Promise<boolean> {
    this.logger.log(BatteryAuthService);
    const expectedPass: string | undefined =
      this.configService.get<string>('AUTH_BATTERY_PASS');
    if (!expectedPass || !(await argon2.verify(expectedPass, arg))) {
      throw new UnauthorizedException('Invalid password');
    }
    return true;
  }

  async authenticate(): Promise<{ access_token: string }> {
    this.logger.log(BatteryAuthService);
    return {
      access_token: this.jwtService.sign({
        sub: 'battery-api',
      }),
    };
  }
}
