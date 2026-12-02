import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { ConsoleLogger } from '@nestjs/common';

@Injectable()
export class BatteryAuthService {
  private readonly logger = new ConsoleLogger(BatteryAuthService.name);
  constructor(
    private jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validate(arg: string): Promise<boolean> {
    this.logger.log("Verification of the battery authentification");
    const expectedPass: string | undefined =
      this.configService.get<string>('AUTH_BATTERY_PASS');
    if (!expectedPass || !(await argon2.verify(expectedPass, arg))) {
      throw new UnauthorizedException('Invalid password');
    }
    return true;
  }

  async authenticate(): Promise<{ access_token: string }> {
    this.logger.log("Authenticate the token of the battery");
    return {
      access_token: this.jwtService.sign({
        sub: 'battery-api',
      }),
    };
  }
}
